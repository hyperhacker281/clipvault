# ClipVault Share

An optional, isolated share box for explicitly published clips and visitor drops. It is off by default. While off, application routes return 404 and nothing is stored; `/healthz` and the signed status route remain available for administration.

The private ClipVault server calls `/_in/*` with timestamped HMAC-SHA256 signatures, body hashes, and replay protection. The share service never calls the private server. Visitors use a password session with an HttpOnly, Secure, SameSite=Strict cookie and a separate CSRF token. Published items expire; turning sharing off wipes items and sessions.

## Configure locally

Requires Node 24+ and no npm dependencies.

```bash
# Choose a unique local test password and pipe it to the generator.
printf '%s' 'replace-this-local-password' | node tools/hash.js
```

Copy the generated hash into your process environment as `SHARE_PASSWORD_HASH`. Independently generate `SHARE_SECRET` (at least 32 characters) with:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Then run, replacing the placeholder values in your own environment rather than committing them:

```bash
DATA_DIR="$(mktemp -d)"
PORT=8081 DATA_DIR="$DATA_DIR" ALLOWED_HOSTS=localhost,127.0.0.1 \
SHARE_PASSWORD_HASH='your-generated-scrypt-hash' \
SHARE_SECRET='your-independent-random-secret' \
node server.js
```

To allow the private server to administer it, set its `SHARE_URL` to this service's HTTPS origin and its `SHARE_SECRET` to the same value. The share page itself must be enabled through the signed internal route/private UI; its route being configured does not mean content is public immediately.

Use separate storage and network policy from the private app. In production, HTTPS and a correctly configured trusted proxy are necessary. Review `ipOf()` before changing the proxy topology: forwarding headers must only be trusted from your proxy.

## Security scope

- Item blobs are encrypted at rest using a key derived from `SHARE_SECRET`; this is **not visitor-to-owner E2EE**.
- One item is limited to 25 MiB, aggregate storage to 500 MiB, and maximum item lifetime to seven days.
- Inline rendering is restricted to common image formats. Other downloads are attachments with a sandbox CSP.
- Keep `SHARE_SECRET` and the password hash out of source control and logs.

## Test

```bash
npm test
```

The integration suite uses generated test-only values, a loopback port, and a temporary directory. It checks signed administration, replay rejection, login/CSRF, lockouts, downloads, size limits, and wipe-on-disable. It does not test an internet-facing proxy deployment.
