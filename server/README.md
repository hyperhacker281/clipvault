# ClipVault server

A dependency-free Node 24 HTTP server and browser client for clipboard history, file handoff, and a browser-encrypted vault. See the repository root README for setup and native build instructions.

## Storage and lifecycle

`DATA_DIR` contains `clipvault.db`, `blobs/`, and `uploads/`. SQLite stores clip metadata and vault ciphertext; files use randomized filesystem names. Unpinned clips expire according to their selected TTL and global retention/count limits. Pinning removes the expiry. Periodic pruning also removes stale upload pieces and unreferenced blobs.

The server supports direct and chunked uploads, multi-file bundles, browsable ZIP entries, common document/media previews, and byte-range downloads. Limits are configurable through the variables in `.env.example`.

## API examples

All state-changing requests need `X-Clipvault: 1`; browser requests also pass a same-origin check. These examples are for a trusted local deployment only.

```bash
curl -s http://localhost:8080/healthz

curl -s http://localhost:8080/api/clips \
  -H 'Content-Type: application/json' \
  -H 'X-Clipvault: 1' \
  -H 'X-Device: example-laptop' \
  --data '{"text":"Hello from the local API","ttl":3600}'

curl -s http://localhost:8080/api/clips
curl -s http://localhost:8080/api/clips/latest.txt
```

Other core routes include `PATCH`/`DELETE /api/clips/:id`, bundle and chunk routes under `/api/clips` and `/api/uploads`, `GET /api/events` for SSE, and `/api/vault/*` for ciphertext setup, rekey, and entry updates.

## Browser vault

The browser derives a key with PBKDF2-SHA256 (600,000 iterations in the current client), then encrypts entries with AES-256-GCM. The API stores salt, verification ciphertext, and per-entry ciphertext. Losing the master password means losing access. Exported vault backups remain encrypted. This implementation has not been independently audited.

This does **not** make clipboard traffic end-to-end encrypted. Clipboard text/files are readable by the server. Use HTTPS and an authenticated private ingress.

## Optional modules

- `ENABLE_PUSH=1` initializes VAPID keys under `DATA_DIR/push/` and enables subscriptions to a fixed allowlist of browser push providers. This can create outbound requests after a user subscribes.
- `ENABLE_BROKER=1` initializes the experimental broker key under `DATA_DIR/broker/`. Explicitly approved values can be decrypted on the server. Review `broker.js` before enabling; do not treat this as part of the vault ciphertext-only guarantee.
- `SHARE_URL` and `SHARE_SECRET` enable outbound calls to the separate share service. Empty values keep sharing disabled.

No credentials for these modules are included or required for the core app.

## Local checks

```bash
npm test
```

The integration test uses a temporary data directory and loopback server. It is not a production deployment test.
