import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/index.ts";

function environment() {
  const bytes = new TextEncoder().encode("harp");
  return {
    METADATA: {
      fetch(request) {
        const path = new URL(request.url).pathname;
        if (path === "/root.json") return Promise.resolve(new Response('{"signed":{}}', { headers: { "content-type": "application/json" } }));
        if (path.endsWith("/release.json")) return Promise.resolve(new Response('{"coordinate":"greenways:music/spec"}'));
        return Promise.resolve(new Response("missing", { status: 404 }));
      },
    },
    ARTIFACTS: {
      get(key) {
        if (key !== "sha256/" + "a".repeat(64)) return Promise.resolve(null);
        return Promise.resolve({
          body: new Response(bytes).body,
          httpEtag: '"fixture"',
          writeHttpMetadata() {},
        });
      },
    },
  };
}

test("tap exposes metadata and immutable artifacts without mutation routes", async () => {
  const env = environment();
  const root = await handle(new Request("https://tap.test/v1/root"), env);
  assert.equal(root.status, 200);

  const release = await handle(new Request("https://tap.test/v1/releases/greenways/music/spec/0.1.0"), env);
  assert.equal(release.status, 200);

  const artifact = await handle(new Request("https://tap.test/sha256/" + "a".repeat(64)), env);
  assert.equal(artifact.status, 200);
  assert.equal(artifact.headers.get("cache-control"), "public, max-age=31536000, immutable");
  assert.equal(await artifact.text(), "harp");

  const write = await handle(new Request("https://tap.test/v1/releases", { method: "POST" }), env);
  assert.equal(write.status, 405);
  assert.match(await write.text(), /read_only/);
});

test("tap rejects malformed content addresses", async () => {
  const response = await handle(new Request("https://tap.test/sha256/not-a-digest"), environment());
  assert.equal(response.status, 400);
});
