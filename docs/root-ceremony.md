# Production root ceremony

Production uses a 2-of-3 offline Ed25519 root. Each custodian generates and
keeps one key on an independently controlled, encrypted device. No production
private root key is committed, uploaded to CI, or exposed to the Worker.

1. Review the exact canonical root payload on an offline machine.
2. Record three root public keys and one independently operated targets key.
3. Require two root signatures, verify them on a second offline machine, and
   publish only the envelope.
4. Store sealed recovery material in separate jurisdictions and operators.
5. Keep the online targets key short-lived and scoped to release records.
6. Rotate or revoke targets from an offline root ceremony after compromise.
7. Publish the Git commit, signed metadata hashes, and transparency checkpoint.

The repository's staging root is a protocol fixture with discarded private
keys. It cannot authorize production.
