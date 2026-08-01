import { createPublicKey, verify } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value !== null && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function verifyEnvelope(envelope, key, role) {
  const bytes = Buffer.from(canonical(envelope.signed));
  const valid = envelope.signatures.filter((signature) =>
    role.keyids.includes(signature.keyid) &&
    verify(null, bytes, key(signature.keyid), Buffer.from(signature.sig, "base64url"))
  );
  if (new Set(valid.map((entry) => entry.keyid)).size < role.threshold) {
    throw new Error("signature threshold not met for " + envelope.signed._type);
  }
}

const metadata = new URL("../metadata/", import.meta.url);
const rootEnvelope = JSON.parse(await fs.readFile(new URL("root.json", metadata), "utf8"));
const keys = (keyid) => createPublicKey({ key: rootEnvelope.signed.keys[keyid].keyval, format: "jwk" });
verifyEnvelope(rootEnvelope, keys, rootEnvelope.signed.roles.root);

const targetsEnvelope = JSON.parse(await fs.readFile(new URL("targets.json", metadata), "utf8"));
verifyEnvelope(targetsEnvelope, keys, rootEnvelope.signed.roles.targets);

for (const [relative, expected] of Object.entries(targetsEnvelope.signed.targets)) {
  const bytes = await fs.readFile(path.join(new URL(".", metadata).pathname, relative));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const actual = Buffer.from(digest).toString("hex");
  if (actual !== expected.sha256 || bytes.length !== expected.length) {
    throw new Error("target mismatch: " + relative);
  }
}
console.log("metadata: root and " + Object.keys(targetsEnvelope.signed.targets).length + " targets verified");
