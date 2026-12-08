import { useEffect, useRef, useState } from "react";
import { SyncBench } from "./SyncBench";
import { Vault } from "./Vault";

const REPO = "https://github.com/hyperhacker281/clipvault";

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="currentColor" />
      <path
        d="M9 8.5h14a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 24V10A1.5 1.5 0 0 1 9 8.5Z"
        fill="none"
        stroke="#f4f7fb"
        strokeWidth="2"
      />
      <rect x="12" y="6" width="8" height="5" rx="2" fill="#d9f06b" />
      <circle cx="16" cy="19" r="2.6" fill="#f4f7fb" />
    </svg>
  );
}

function scrollToSection(id: string, focusId?: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  if (focusId) {
    window.setTimeout(
      () => document.getElementById(focusId)?.focus({ preventScroll: true }),
      reduce ? 0 : 420,
    );
  }
}

const LEDGER = [
  {
    term: "Text and links",
    detail:
      "A searchable history with duplicate suppression, source labels and a per-clip timer.",
  },
  {
    term: "Images and files",
    detail:
      "Paste a screenshot, drop a document or send a folder. Large files arrive in resumable pieces.",
  },
  {
    term: "Retention",
    detail:
      "Every clip expires after 24 hours by default. Pin the important ones, or cap the whole history.",
  },
  {
    term: "Vault",
    detail:
      "PBKDF2-SHA256 with 600,000 rounds derives an AES-256-GCM key in the browser. The server stores salts, IVs and ciphertext.",
  },
  {
    term: "Sharing",
    detail:
      "An optional, separate share box accepts passwords and expires items on its own clock.",
  },
  {
    term: "Web security",
    detail:
      "Host allowlist, same-origin mutation guard, a custom CSRF header, strict CSP and sandboxed raw files.",
  },
];

const CLIENTS = [
  {
    platform: "Browser",
    included: "The web app",
    adds: "Nothing to install. Copy, search, pin and download from any modern browser.",
  },
  {
    platform: "Android",
    included: "Kotlin app",
    adds: "Background clipboard sync, a Quick Settings tile and a share target.",
  },
  {
    platform: "iOS and iPadOS",
    included: "Swift app and extensions",
    adds: "Share sheet, widgets, pasteboard integration and biometric unlock.",
  },
  {
    platform: "Windows",
    included: ".NET tray app",
    adds: "Tray presence, global shortcuts and received-file handling.",
  },
];

export default function App() {
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  function notify(message: string) {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3000);
  }

  return (
    <>
      <a className="skip-link" href="#bench">
        Skip to the sync bench
      </a>

      <header className="topbar">
        <div className="shell topbar-inner">
          <a className="brand" href="#top" aria-label="ClipVault home">
            <Mark />
            <span>ClipVault</span>
          </a>
          <span className="demo-badge">Synthetic demo</span>
          <nav className="topnav" aria-label="Sections">
            <a href="#bench">Sync bench</a>
            <a href="#vault">Vault</a>
            <a href={REPO} target="_blank" rel="noreferrer">
              Source
            </a>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="shell hero-grid">
            <div className="hero-copy">
              <h1>
                Copy on one device.
                <span>Paste on another.</span>
              </h1>
              <p className="lede">
                ClipVault is a private clipboard history for the devices you
                own. Send text, screenshots and files, pin what matters, and
                keep secrets in a vault the server cannot read.
              </p>
              <div className="hero-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => scrollToSection("bench", "clip-text")}
                >
                  Send a clip
                </button>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => scrollToSection("vault")}
                >
                  Open the vault
                </button>
              </div>
              <p className="hero-note">
                Self-hosted on Node 24. No account, no third-party clipboard
                service, no analytics.
              </p>
            </div>

            <aside className="handoff" aria-hidden="true">
              <div className="handoff-top">
                <span className="live-dot" />
                <span>In transit</span>
                <span className="handoff-badge">24 h</span>
              </div>
              <div className="handoff-clip">
                <div className="handoff-meta">
                  <span className="device-mark device-laptop" />
                  From Laptop
                  <span>just now</span>
                </div>
                <p>Design review moved to 14:30. The Zoom link is in the invite.</p>
              </div>
              <div className="handoff-targets">
                <div>
                  <span className="device-mark device-phone" />
                  <strong>Phone</strong>
                  <small>received</small>
                </div>
                <div>
                  <span className="device-mark device-tablet" />
                  <strong>Tablet</strong>
                  <small>received</small>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section id="bench" className="section" aria-labelledby="bench-title">
          <div className="shell">
            <div className="section-head">
              <h2 id="bench-title">One history, every device.</h2>
              <p>
                Send something from one device. It lands in the shared history
                for the other devices to paste. Everything on this page is
                local and synthetic, so try the buttons.
              </p>
            </div>
            <SyncBench notify={notify} />
          </div>
        </section>

        <section
          id="vault"
          className="section section-vault"
          aria-labelledby="vault-title"
        >
          <div className="shell vault-grid">
            <div className="vault-intro">
              <h2 id="vault-title">The server only gets ciphertext.</h2>
              <p className="lede">
                Your master password derives a key inside this tab. The page
                runs the same WebCrypto operations as the real vault, so you can
                watch a secret turn into a payload that means nothing without
                the password.
              </p>
              <ol className="crypto-steps">
                <li>
                  <strong>Derive</strong>
                  <span>
                    PBKDF2-SHA256, 600,000 rounds, from your password and a
                    random 16-byte salt.
                  </span>
                </li>
                <li>
                  <strong>Seal</strong>
                  <span>
                    AES-256-GCM encrypts each entry with a fresh 12-byte IV.
                  </span>
                </li>
                <li>
                  <strong>Store</strong>
                  <span>
                    Only salt, IV and ciphertext reach the server. A forgotten
                    password has no recovery path.
                  </span>
                </li>
              </ol>
            </div>
            <Vault notify={notify} />
          </div>
        </section>

        <section className="section" aria-labelledby="built-title">
          <div className="shell">
            <div className="section-head">
              <h2 id="built-title">Built for the small, annoying handoffs.</h2>
              <p>
                A link from your phone to a laptop. A screenshot from a tablet
                to a slide deck. A file that should not sit in a chat app for
                the next three years.
              </p>
            </div>
            <dl className="ledger">
              {LEDGER.map((row) => (
                <div className="ledger-row" key={row.term}>
                  <dt>{row.term}</dt>
                  <dd>{row.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="section" aria-labelledby="yours-title">
          <div className="shell">
            <div className="section-head">
              <h2 id="yours-title">Yours, end to end.</h2>
              <p>
                One Node process, one SQLite file, and a browser that does the
                vault encryption. No third-party service owns the clipboard.
              </p>
            </div>
            <div className="flow">
              <div className="flow-card">
                <span className="flow-label">Your devices</span>
                <h3>Clipboard at the edges</h3>
                <p>
                  Browser, Android, iOS and Windows clients read and write the
                  local clipboard, then talk to your server over HTTPS.
                </p>
              </div>
              <span className="flow-arrow" aria-hidden="true">
                →
              </span>
              <div className="flow-card">
                <span className="flow-label">Your server</span>
                <h3>Node 24 and SQLite</h3>
                <p>
                  Stores clips, files and ciphertext, and streams changes to
                  connected devices. No dependencies beyond Node built-ins.
                </p>
              </div>
              <span className="flow-arrow" aria-hidden="true">
                →
              </span>
              <div className="flow-card">
                <span className="flow-label">Your vault</span>
                <h3>Key stays in the tab</h3>
                <p>
                  The browser derives the key and seals each entry. The server
                  never receives the master password or plaintext.
                </p>
              </div>
            </div>
            <p className="deploy-note">
              The private API has no built-in login. Run it behind TLS and an
              authenticating proxy, or keep it on a private network. HTTPS
              protects transport; the vault is the separate encrypted
              boundary.
            </p>
          </div>
        </section>

        <section className="section section-clients" aria-labelledby="clients-title">
          <div className="shell">
            <div className="section-head">
              <h2 id="clients-title">Native where the browser stops.</h2>
              <p>
                The web app is enough on a desktop. The native clients add the
                clipboard access a browser cannot provide.
              </p>
            </div>
            <div className="clients" role="table" aria-label="Native clients">
              <div className="clients-row clients-head" role="row">
                <span role="columnheader">Platform</span>
                <span role="columnheader">Included</span>
                <span role="columnheader">What it adds</span>
              </div>
              {CLIENTS.map((client) => (
                <div className="clients-row" role="row" key={client.platform}>
                  <span className="client-platform" role="cell">
                    {client.platform}
                  </span>
                  <span role="cell">{client.included}</span>
                  <span role="cell">{client.adds}</span>
                </div>
              ))}
            </div>
            <p className="deploy-note">
              Client source is included in the repository. Native builds were
              not run in this portfolio environment; you supply bundle IDs,
              signing identities and device provisioning.
            </p>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="shell footer-grid">
          <div className="footer-brand">
            <Mark />
            <div>
              <strong>ClipVault</strong>
              <p>
                This page is a synthetic product tour. It does not contact a
                server, read your real clipboard, or keep anything after you
                close the tab.
              </p>
            </div>
          </div>
          <nav className="footer-links" aria-label="Project links">
            <a href={REPO} target="_blank" rel="noreferrer">
              Source and setup guide
            </a>
            <a href="#bench">Try the sync bench</a>
            <a href="#vault">Open the vault</a>
          </nav>
        </div>
        <div className="shell fineprint">
          <span>Self-hosted clipboard history and client-encrypted vault.</span>
          <span>The vault demonstration uses the real WebCrypto API.</span>
        </div>
      </footer>

      <div className="toast" role="status" aria-live="polite" aria-atomic="true">
        {toast && <span>{toast}</span>}
      </div>
    </>
  );
}
