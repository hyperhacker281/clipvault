import { useState, type FormEvent } from "react";
import {
  createVault,
  decryptEntries,
  seal,
  unlockVault,
  type CipherEntry,
  type PlainEntry,
  type VaultMeta,
} from "./crypto";

type Status = "setup" | "locked" | "unlocked";

async function copyPlainText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (!copied) throw new Error("copy failed");
  }
}

export function Vault({ notify }: { notify: (message: string) => void }) {
  const [status, setStatus] = useState<Status>("setup");
  const [meta, setMeta] = useState<VaultMeta | null>(null);
  const [cipherEntries, setCipherEntries] = useState<CipherEntry[]>([]);
  const [entries, setEntries] = useState<PlainEntry[]>([]);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [title, setTitle] = useState("");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function resetPasswordFields() {
    setPassword("");
    setRepeat("");
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 10) {
      setError("Use at least 10 characters.");
      return;
    }
    if (password !== repeat) {
      setError("The two passwords differ.");
      return;
    }
    setBusy(true);
    try {
      const created = await createVault(password);
      setMeta(created.meta);
      setKey(created.key);
      setCipherEntries([]);
      setEntries([]);
      setStatus("unlocked");
      resetPasswordFields();
      notify("Vault created. The password never left this tab.");
    } catch {
      setError("This browser could not create the vault.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlock(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!meta) return;
    setBusy(true);
    try {
      const opened = await unlockVault(password, meta);
      const decrypted = await decryptEntries(opened, cipherEntries);
      setKey(opened);
      setEntries(decrypted);
      setStatus("unlocked");
      resetPasswordFields();
      notify("Vault unlocked in this tab.");
    } catch {
      setError("That password does not open this vault.");
    } finally {
      setBusy(false);
    }
  }

  function lockVault() {
    setKey(null);
    setEntries([]);
    setTitle("");
    setValue("");
    setError("");
    resetPasswordFields();
    setStatus("locked");
    notify("Vault locked. Plaintext and the key were cleared from this tab.");
  }

  async function addEntry(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!key) return;
    if (!title.trim() || !value.trim()) {
      setError("Give the secret a name and a value.");
      return;
    }
    setBusy(true);
    try {
      const sealed = await seal(
        key,
        JSON.stringify({ title: title.trim(), value: value.trim() }),
      );
      const id = crypto.randomUUID();
      const updated_at = new Date().toISOString();
      setCipherEntries((current) => [{ id, ...sealed, updated_at }, ...current]);
      setEntries((current) => [
        { id, title: title.trim(), value: value.trim(), updated_at },
        ...current,
      ]);
      setTitle("");
      setValue("");
      notify("Secret sealed. Only the ciphertext is in the payload below.");
    } catch {
      setError("The secret could not be sealed.");
    } finally {
      setBusy(false);
    }
  }

  function useSample() {
    setTitle("Staging API token");
    setValue("demo-token-9f2a-not-real");
  }

  async function copyValue(entry: PlainEntry) {
    try {
      await copyPlainText(entry.value);
      notify("Secret copied from the unlocked vault.");
    } catch {
      notify("This browser blocked the clipboard.");
    }
  }

  const payload = JSON.stringify(
    meta ? { meta, entries: cipherEntries } : { vault: null },
    null,
    2,
  );

  return (
    <div className="vault-panel">
      <div className="vault-head">
        <div>
          <span className="vault-kicker">Local vault</span>
          <strong>
            {status === "setup" && "Not created"}
            {status === "locked" && "Locked"}
            {status === "unlocked" && "Open in this tab"}
          </strong>
        </div>
        <span className={`vault-state vault-state-${status}`}>
          <span aria-hidden="true" />
          {status === "unlocked" ? "key in memory" : "ciphertext only"}
        </span>
      </div>

      {status === "setup" && (
        <form className="vault-form" onSubmit={handleCreate}>
          <p className="vault-copy">
            Choose a password for this demo vault. It derives the key here and
            is not stored by the page.
          </p>
          <label className="field" htmlFor="vault-password">
            <span>Master password</span>
            <input
              id="vault-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 10 characters"
            />
          </label>
          <label className="field" htmlFor="vault-repeat">
            <span>Repeat password</span>
            <input
              id="vault-repeat"
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(event) => setRepeat(event.target.value)}
              placeholder="Same password"
            />
          </label>
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? "Deriving key…" : "Create vault"}
          </button>
        </form>
      )}

      {status === "locked" && (
        <form className="vault-form" onSubmit={handleUnlock}>
          <p className="vault-copy">
            The payload below is still readable; it is only salts, IVs and
            ciphertext. A wrong password cannot decrypt it.
          </p>
          <label className="field" htmlFor="unlock-password">
            <span>Master password</span>
            <input
              id="unlock-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Unlock this demo vault"
            />
          </label>
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? "Deriving key…" : "Unlock vault"}
          </button>
        </form>
      )}

      {status === "unlocked" && (
        <>
          <div className="vault-entries">
            {entries.length === 0 && (
              <p className="vault-copy">
                The vault is open and empty. Seal a secret to see what changes
                in the server payload.
              </p>
            )}
            {entries.map((entry) => (
              <div className="secret" key={entry.id} data-testid="secret">
                <div className="secret-head">
                  <strong>{entry.title}</strong>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => copyValue(entry)}
                  >
                    Copy
                  </button>
                </div>
                <code>{entry.value}</code>
              </div>
            ))}
          </div>

          <form className="vault-form add-secret" onSubmit={addEntry}>
            <div className="composer-title">
              <h3>Seal a secret</h3>
              <button type="button" className="text-button" onClick={useSample}>
                Use a sample
              </button>
            </div>
            <label className="field" htmlFor="secret-title">
              <span>Secret name</span>
              <input
                id="secret-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Staging API token"
              />
            </label>
            <label className="field" htmlFor="secret-value">
              <span>Secret value</span>
              <input
                id="secret-value"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="The value to encrypt"
              />
            </label>
            <div className="vault-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={busy}
              >
                {busy ? "Sealing…" : "Seal secret"}
              </button>
              <button type="button" className="button button-quiet" onClick={lockVault}>
                Lock vault
              </button>
            </div>
          </form>
        </>
      )}

      <p className="form-error" role="alert">
        {error}
      </p>

      <details className="payload">
        <summary>
          What the server would store
          <span>{cipherEntries.length} sealed {cipherEntries.length === 1 ? "entry" : "entries"}</span>
        </summary>
        <pre data-testid="payload">{payload}</pre>
      </details>
    </div>
  );
}
