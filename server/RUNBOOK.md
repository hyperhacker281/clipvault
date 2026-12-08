# Generic self-hosting runbook

This is an example operations checklist, not a record of a live deployment.

## Before exposure

1. Use Node 24 or build the included Docker image.
2. Put persistent storage at `DATA_DIR`; restrict filesystem access and include it in your backup policy.
3. Set `ALLOWED_HOSTS` to your own hostname(s) and `PUBLIC_ORIGIN` to the canonical external origin.
4. Terminate HTTPS at a reverse proxy and require authentication or private-network membership. The private server has no end-user account system.
5. Configure proxy request, timeout, upload-size, and rate-limit policies appropriate to the server limits.
6. Keep sharing, Web Push, and the experimental broker off unless you specifically need them.

## Health and recovery

Check `/healthz` for process health. For recovery testing, use an isolated copy of the data directory rather than your live volume. Back up the SQLite database consistently (for example with SQLite backup APIs or while the service is stopped) together with `DATA_DIR/blobs/` and any runtime keys you intend to retain. Vault ciphertext still requires the user's master password after restore.

Clipboard history is intentionally ephemeral; decide whether it belongs in backups at all. Do not back up `.env` files or runtime private keys into a public artifact.

## Updates

Build and test a new image, run `npm test`, back up persistent data, then roll out using your own infrastructure. No deployment workflow or hosting provider is prescribed. Inspect the source diff before enabling optional integrations.

## Optional share service

Deploy `share/` separately, with its own volume and no access to private server storage. Generate a random HMAC secret and an scrypt password hash as described in `share/README.md`. The private service initiates signed requests to the share service; do not grant the share service inbound access to the private API.
