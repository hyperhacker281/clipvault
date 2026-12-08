/**
 * The same shape as ClipVault's real vault: PBKDF2-SHA256 derives an
 * AES-256-GCM key in the browser, and only salt, IV and ciphertext leave it.
 * This tour runs the cryptography for real; there is no server behind it.
 */
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const ITERATIONS = 600_000;
const CHECK_TEXT = "clipvault-demo-vault-check";

export type VaultMeta = {
  salt: string;
  iterations: number;
  check_iv: string;
  check_ct: string;
  updated_at: string;
};

export type CipherEntry = {
  id: string;
  iv: string;
  ct: string;
  updated_at: string;
};

export type PlainEntry = {
  id: string;
  title: string;
  value: string;
  updated_at: string;
};

/** WebCrypto's BufferSource requires a view backed by a plain ArrayBuffer. */
export type Bytes = Uint8Array<ArrayBuffer>;

export const toBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export const fromBase64 = (value: string): Bytes =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

export const randomBytes = (length: number): Bytes =>
  crypto.getRandomValues(new Uint8Array(length));

export async function deriveKey(
  password: string,
  salt: Bytes,
  iterations = ITERATIONS,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function seal(
  key: CryptoKey,
  value: string,
): Promise<{ iv: string; ct: string }> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(value),
  );
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(ct)) };
}

export async function open(
  key: CryptoKey,
  iv: string,
  ct: string,
): Promise<string> {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(iv) },
    key,
    fromBase64(ct),
  );
  return decoder.decode(plain);
}

export async function createVault(password: string): Promise<{
  key: CryptoKey;
  meta: VaultMeta;
}> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  const check = await seal(key, CHECK_TEXT);
  return {
    key,
    meta: {
      salt: toBase64(salt),
      iterations: ITERATIONS,
      check_iv: check.iv,
      check_ct: check.ct,
      updated_at: new Date().toISOString(),
    },
  };
}

/** Throws if the password does not decrypt the vault's check value. */
export async function unlockVault(
  password: string,
  meta: VaultMeta,
): Promise<CryptoKey> {
  const key = await deriveKey(password, fromBase64(meta.salt), meta.iterations);
  await open(key, meta.check_iv, meta.check_ct);
  return key;
}

export async function decryptEntries(
  key: CryptoKey,
  entries: CipherEntry[],
): Promise<PlainEntry[]> {
  return Promise.all(
    entries.map(async (entry) => {
      const parsed = JSON.parse(await open(key, entry.iv, entry.ct)) as {
        title?: unknown;
        value?: unknown;
      };
      return {
        id: entry.id,
        title: typeof parsed.title === "string" ? parsed.title : "Untitled",
        value: typeof parsed.value === "string" ? parsed.value : "",
        updated_at: entry.updated_at,
      };
    }),
  );
}
