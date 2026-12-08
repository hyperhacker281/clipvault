# ClipVault

**A private clipboard, file handoff, and client-encrypted vault for your own devices.**

ClipVault is a self-hosted alternative to emailing yourself links, moving screenshots through chat apps, or trusting a third-party clipboard history. A dependency-free Node 24 server stores short-lived clips and streams changes to connected clients. Native companions integrate with Android, iOS/iPadOS, Windows, macOS, and Linux clipboard workflows.

[Try the interactive demo](https://clipvault-demo-git-demo-hypers-projects-e55131ba.vercel.app) · [Run it locally](#quick-start-local-credential-free) · [Source map](#source-map) · [Security model](#security-and-limitations)

![ClipVault demo: shared clip history, device handoff, vault and native-client overview](demo-app/docs/demo-preview.png)

> This repository is a sanitized source snapshot for review and self-hosting. It has no hosted account, production data, signing material, or preconfigured private infrastructure. The separate `demo` branch is a static, synthetic product tour; it is not connected to this server.

## Try the demo

The hosted demo is a static React build served from the `demo` branch. It never contacts the ClipVault API, reads your real clipboard, or requests an external resource. Its clipboard history and vault are seeded with synthetic data and disappear when the tab closes. The vault demonstration does run the real WebCrypto operations in your browser.

1. **Send between four visible devices.** Choose **Text** on the phone, laptop, MacBook or iPad, or **Attach file** on any of them. The clip propagates to every device screen with a receive animation and appears once in the shared history. File contents stay local; the simulation uses only the file's name, type and size.
2. **Filter and search.** Narrow the history by text, images or files, then search for a phrase.
3. **Pin, copy and delete.** A pinned clip stays at the top and loses its expiry timer. Copy writes to this browser's clipboard; delete removes the card. Press send twice: a repeat guard keeps a duplicate card from stacking.
4. **Seal a vault entry.** Create a vault with a ten-character password, seal the sample secret, and inspect the payload. Only salt, IV and ciphertext are shown. Lock and unlock it to watch the password requirement in practice.

Run the same build locally:

```bash
cd demo-app
npm ci
npm run dev
```

Create and validate the production build:

```bash
npm run build
npx playwright install chromium   # once
npm test
```

The seven Playwright tests cover the synthetic-tour disclosure, the duplicate-submit guard, filters and search, pin/copy/delete, vault encrypt/lock/unlock behaviour, and a phone-sized layout with no horizontal overflow. They also fail on any external request or browser console error. Screenshots land in `demo-app/docs/`.

The deployment uses the repository root `vercel.json`: it installs and builds only `demo-app/`, serves `demo-app/dist`, and deploys the `demo` branch rather than `main`.

## Why ClipVault

- **Copy here, paste there.** Text, images, individual files, multi-file groups, and zipped folders appear in a searchable live history.
- **Short-lived by default.** Pick a TTL, pin what matters, and let retention limits clear the rest.
- **Useful files, not opaque blobs.** Preview common media and documents, inspect archives, download ranges, and upload large files in resumable chunks.
- **A separate vault boundary.** Vault entries are encrypted in the browser with a key derived from the master password. The server stores ciphertext, not the master password or decrypted entries.
- **Native where the browser stops.** Background clipboard integration, share sheets, quick actions, biometric unlock, and received-file handling live in the native clients.

## Capabilities

| Area | Source implementation |
| --- | --- |
| Clipboard | Text and image paste, duplicate/echo suppression, live Server-Sent Events, searchable history, per-device labels |
| Files | Single files, multi-file bundles, folder ZIPs, chunked uploads, media/document previews, range downloads |
| Lifecycle | Per-clip TTL, pinning, automatic retention/pruning, upload and orphan-file sweeps |
| Vault | PBKDF2-SHA256 + AES-256-GCM in the browser, lock/unlock, encrypted backup, per-entry ciphertext storage |
| Web security | Host allowlist, same-origin mutation guard, custom CSRF header, restrictive CSP, sandboxed raw-file responses |
| Android | Kotlin WebView app, foreground sync, Quick Settings tile, share target, received files, biometric vault unlock |
| Apple | SwiftUI/UIKit app, share extension, widgets and controls, pasteboard integration, biometric vault unlock |
| Desktop | Windows .NET/WebView2 tray app plus shell/PowerShell helpers for other desktop platforms |
| Optional sharing | Separate password-protected, expiring share box with HMAC-signed server-to-server calls |
| Experimental extras | Opt-in Web Push and local secret broker; both are disabled by default and are not needed for core use |

## Architecture

```text
Browser / Android / iOS / Windows / shell helpers
                    |
          HTTPS + trusted proxy auth*
                    |
          Node 24 server (`server/`)
       SQLite metadata + filesystem blobs
         |                         |
  live SSE + REST API       ciphertext-only vault API
         |
  optional outbound HMAC client (`server/sharelink.js`)
         |
  isolated share service (`share/`) with its own data store
```

\* ClipVault does not implement end-user accounts for the private server. Put it behind an authenticated reverse proxy and/or a private overlay network, and allow access only to trusted devices. HTTPS protects transport; the proxy or VPN authenticates access. **Clipboard contents are not end-to-end encrypted.** The private server and anyone controlling it can read clipboard history and files. Only the vault API is designed around client-side entry encryption.

The optional public share service is deliberately separate. It has its own password sessions, rate limits, expiring encrypted-at-rest blobs, and HMAC-authenticated internal routes. It cannot initiate a connection back to the private server. Leaving share variables empty disables the integration.

## Quick start (local, credential-free)

Requirements: **Node.js 24 or newer**. No npm install is required for either service; both use Node built-ins, including `node:sqlite`.

```bash
cd server
cp .env.example .env.local
# Export the values yourself, or run with the explicit environment below.
DATA_DIR="$(mktemp -d)"
PORT=8080 \
DATA_DIR="$DATA_DIR" \
ALLOWED_HOSTS=localhost,127.0.0.1 \
PUBLIC_ORIGIN=http://localhost:8080 \
node server.js
```

Open <http://localhost:8080>. Health check: <http://localhost:8080/healthz>. Node does not automatically load `.env.local`; it is a reference file, not an auto-loaded secret store. Use your process manager or `node --env-file=.env.local server.js` if desired.

To run with Docker instead:

```bash
cd server
docker build -t clipvault-local .
docker run --rm -p 127.0.0.1:8080:8080 \
  -e ALLOWED_HOSTS=localhost,127.0.0.1 \
  -e PUBLIC_ORIGIN=http://localhost:8080 \
  -v clipvault-local-data:/data \
  clipvault-local
```

`docker-compose.yml` is also provided. Review its environment and host mappings before using it beyond loopback.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP listen port |
| `DATA_DIR` | `/data` | SQLite DB, blobs, upload pieces, and optional runtime keys |
| `ALLOWED_HOSTS` | empty | Comma-separated host allowlist; loopback is always accepted |
| `PUBLIC_ORIGIN` | first allowed host or `clipvault.example.com` | Deployment origin used by optional push configuration; set your real public origin when enabling push |
| `CLIP_RETENTION_DAYS` | `7` | Maximum age of unpinned clips |
| `CLIP_TTL_HOURS` | `24` | Default unpinned TTL |
| `CLIP_MAX` | `500` | History cap |
| `MAX_UPLOAD_MB` | `2048` | Per-file upload limit |
| `MAX_BUNDLE_MB` | `2048` | Per-group upload limit |
| `ENABLE_PUSH` | unset/off | Generate runtime VAPID keys and enable Web Push endpoints when `1` |
| `ENABLE_BROKER` | unset/off | Enable the experimental local secret broker when `1`; review its code and trust limitations first |
| `SHARE_URL` | empty | HTTPS base URL of optional isolated share service |
| `SHARE_SECRET` | empty | At least 32 random characters shared with the share service |
| `SHARE_VIA` | empty | Optional `host:port` HTTP egress proxy for share calls |

Do not expose the private API directly to the public internet. There is no built-in login for it. Do not reuse the share password or HMAC secret elsewhere. Runtime keys under `DATA_DIR` are sensitive even though none are committed here.

## Source map

```text
server/
  server.js             HTTP API, SQLite, retention, SSE, vault ciphertext
  preview.js            content detection and document preview extraction
  public/               dependency-free browser application and helpers
  broker.js             experimental opt-in secret broker
  push.js               optional standards-based Web Push
  sharelink.js          optional outbound HMAC share client
  cli/cvkeys            optional broker CLI, not required for ClipVault
  test/                 isolated Node integration checks
share/
  server.js             independent expiring share box
  public/               password-protected share UI
  tools/hash.js         scrypt password-hash generator
  test/share.test.mjs   isolated integration suite
android/                Kotlin Android application
ios/                    XcodeGen specification and Swift app/extensions
windows/                .NET Windows tray application
demo-app/               static React product tour used by the demo branch
  src/                  sync bench, vault, synthetic data, crypto helpers
  tests/                seven Playwright checks plus screenshot capture
```

## Native builds and configuration

No signed binaries, signing identities, device provisioning data, or release workflows are included.

### Android

- JDK 17
- Android SDK with Platform 36 and build tools
- Gradle compatible with the Android Gradle Plugin declared in `android/build.gradle.kts` (a wrapper is not included)
- Kotlin plugin version declared in the same file

Set the server URL in the app settings. `https://clipvault.example.com` is a reserved placeholder and must be replaced for a working deployment. Package `com.example.clipvault` is intentionally generic; choose your own namespace and update the manifest/source consistently before distribution.

```bash
cd android
gradle :app:assembleDebug
```

Release signing is intentionally not automated. Supply your own signing config outside version control. **The debug build was not run in the sanitized portfolio environment.**

### iOS and iPadOS

- macOS with a current Xcode version supporting the selected iOS 17+ targets
- [XcodeGen](https://github.com/yonaskolb/XcodeGen) to generate the project
- Your own Apple bundle IDs, development team, entitlements, and signing configuration

```bash
cd ios
xcodegen generate
xcodebuild -project Clipvault.xcodeproj -scheme Clipvault -sdk iphonesimulator build
```

Replace the reserved server URL in `ios/Shared/Api.swift` and generic `com.example.clipvault` identifiers. Face ID, share extensions, widgets, and device pasteboard behavior need real-device testing; none is claimed here.

### Windows

- Windows 10/11
- .NET SDK supporting `net10.0-windows10.0.19041.0`
- WebView2 runtime

```powershell
cd windows
dotnet build -c Release
```

Set the placeholder server URL in `windows/Program.cs`. Native Windows builds were not run on Linux.

### Shell helpers

`server/public/helper/` contains Windows PowerShell installers and a POSIX shell two-way text sync helper. Read them before execution and set `CLIPVAULT_URL` to your own service. They contact the configured server and access the local clipboard by design.

## Tests

With Node 24:

```bash
cd server && npm test               # 4 tests
cd ../share && npm test             # 5 tests
cd ../demo-app && npm test            # 7 browser tests
```

Tests spawn isolated loopback servers with temporary data directories. The core test covers startup, health, CSP/MIME headers, CSRF enforcement, clip creation/listing, and ciphertext-only vault storage. The share suite covers its off-by-default behavior, signing/replay checks, login/CSRF, upload/download rules, lockouts, deletion, and wipe-on-disable. The demo suite drives the built page in headless Chromium against a loopback static server.

These tests do **not** prove production readiness, native integration, encryption correctness under independent audit, proxy behavior, large-upload performance, or real-device clipboard behavior. See `server/README.md` and `share/README.md` for service-specific operation.

## Security and limitations

- Treat clipboard history and files as plaintext at the application layer. Use TLS, restricted network ingress, disk protection, backups, and an authenticating proxy.
- Browser vault encryption uses PBKDF2-SHA256 and AES-256-GCM. A forgotten master password is unrecoverable. The design has not been independently audited.
- The server-facing relay for copied vault secrets keeps values in memory temporarily and sends them to connected clients. It is not E2EE and should be disabled or avoided on an untrusted server.
- Uploaded raw content is served with sandboxing and attachment rules, but defense in depth still matters. Keep the service updated and use restrictive proxy/body-size/resource policies.
- Optional share data is encrypted at rest by the share service key, not end-to-end encrypted from visitors to the owner.
- The experimental broker can decrypt explicitly approved values on the server. It is disabled by default and is outside the core vault ciphertext-only boundary.
- This portfolio copy contains no production verification artifacts and makes no claim of current deployments, user counts, third-party audits, or signed native releases.
