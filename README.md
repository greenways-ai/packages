# Greenways Tap

The Greenways tap is the public, Git-authoritative package index for open Hara
packages. It publishes signed trust metadata and immutable HARP artifacts.

The network service is deliberately read-only:

- Git reviews define releases and trust metadata.
- An offline root delegates a short-lived targets key.
- Cloudflare Worker serves metadata.
- R2 stores content-addressed HARP objects as a derived cache.
- The Worker has no Git credentials and no publication endpoint.

## Local verification

```sh
npm ci
npm run verify
npx wrangler dev
```

Routes include `/v1/root`, `/v1/targets`, `/v1/catalog`,
`/v1/releases/{publisher}/{domain}/{name}/{version}`, and
`/sha256/{digest}`.

The committed root is explicitly a staging trust anchor. A production root
must be created in an offline ceremony following
[docs/root-ceremony.md](docs/root-ceremony.md); staging keys must never be
promoted.
