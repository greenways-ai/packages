export interface Env {
  ARTIFACTS: R2Bucket;
  METADATA: Fetcher;
}

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "public, max-age=60, stale-while-revalidate=300",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function metadataPath(pathname: string): string | null {
  if (pathname === "/v1/root") return "/root.json";
  if (pathname === "/v1/targets") return "/targets.json";
  if (pathname === "/v1/catalog") return "/catalog.json";

  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 6 && parts[0] === "v1" && parts[1] === "releases") {
    const safe = parts.slice(2).every((part) => /^[a-z0-9][a-z0-9._-]*$/.test(part));
    if (!safe) return null;
    return "/releases/" + parts.slice(2).join("/") + "/release.json";
  }
  return null;
}

async function serveMetadata(request: Request, env: Env, path: string): Promise<Response> {
  const url = new URL(request.url);
  url.pathname = path;
  const response = await env.METADATA.fetch(new Request(url, request));
  if (response.status === 404) return json({ error: "not_found" }, 404);
  const headers = new Headers(response.headers);
  headers.set("cache-control", JSON_HEADERS["cache-control"]);
  headers.set("x-content-type-options", "nosniff");
  return new Response(response.body, { status: response.status, headers });
}

async function serveArtifact(env: Env, digest: string): Promise<Response> {
  if (!/^[a-f0-9]{64}$/.test(digest)) return json({ error: "invalid_digest" }, 400);
  const object = await env.ARTIFACTS.get("sha256/" + digest);
  if (object === null) return json({ error: "not_found" }, 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("content-type", "application/vnd.greenways.harp");
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
}

export async function handle(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "read_only", message: "The tap has no network mutation API." }, 405);
  }

  const url = new URL(request.url);
  if (url.pathname === "/health") {
    return json({ ok: true, service: "greenways-tap", authority: "git", artifacts: "r2" });
  }

  const artifact = url.pathname.match(/^\/sha256\/([^/]+)$/);
  let response: Response;
  if (artifact) {
    response = await serveArtifact(env, artifact[1]);
  } else {
    const path = metadataPath(url.pathname);
    response = path ? await serveMetadata(request, env, path) : json({ error: "not_found" }, 404);
  }

  if (request.method === "HEAD") {
    return new Response(null, { status: response.status, headers: response.headers });
  }
  return response;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env);
  },
} satisfies ExportedHandler<Env>;
