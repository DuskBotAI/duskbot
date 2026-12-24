export class UnsupportedCryptoError extends Error {
  constructor() { super("mobile.pair.unsupported"); }
}

export function subtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) throw new UnsupportedCryptoError();
  return crypto.subtle;
}

export function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function unbase64(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}

export const utf8 = (value: string) => new TextEncoder().encode(value);
export const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
export const randomToken = () => { subtle(); return base64url(crypto.getRandomValues(new Uint8Array(32))); };
export const sha256hex = async (value: string) => hex(new Uint8Array(await subtle().digest("SHA-256", utf8(value))));

export async function hkdf(ikm: Uint8Array, salt: string, info: string, length: number): Promise<Uint8Array<ArrayBuffer>> {
  const key = await subtle().importKey("raw", new Uint8Array(ikm), "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await subtle().deriveBits({ name: "HKDF", hash: "SHA-256", salt: utf8(salt), info: utf8(info) }, key, length * 8));
}

// one imported AES key per channel key, so a busy direct path does not import it again for every frame
const aesKeys = new WeakMap<Uint8Array, Promise<CryptoKey>>();
function aesKey(key: Uint8Array): Promise<CryptoKey> {
  let found = aesKeys.get(key);
  if (!found) {
    found = subtle().importKey("raw", new Uint8Array(key), "AES-GCM", false, ["encrypt", "decrypt"]);
    found.catch(() => aesKeys.delete(key));
    aesKeys.set(key, found);
  }
  return found;
}

/** iv, ciphertext, tag as bytes (the direct path); `seal` is the same as base64url (the relay's json) */
export async function sealRaw(key: Uint8Array, aad: string, plain: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv, additionalData: utf8(aad) }, await aesKey(key), new Uint8Array(plain)));
  const bytes = new Uint8Array(iv.length + encrypted.length);
  bytes.set(iv);
  bytes.set(encrypted, iv.length);
  return bytes;
}

export async function seal(key: Uint8Array, aad: string, plain: Uint8Array): Promise<string> {
  return base64url(await sealRaw(key, aad, plain));
}

export async function unsealRaw(key: Uint8Array, aad: string, raw: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  if (raw.length < 29) throw new Error("invalid sealed value");
  return new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: utf8(aad) }, await aesKey(key), raw.slice(12)));
}

export async function unseal(key: Uint8Array, aad: string, sealed: string): Promise<Uint8Array<ArrayBuffer>> {
  return unsealRaw(key, aad, unbase64(sealed));
}

export type RelaySecrets = { priv: string; pub: string; token: string };

/** Saved relay keys, or null when what was saved is damaged. */
export function parseRelaySecrets(raw: string): RelaySecrets | null {
  try {
    const keys: unknown = JSON.parse(raw);
    if (!keys || typeof keys !== "object") return null;
    const { priv, pub, token } = keys as Record<string, unknown>;
    return typeof priv === "string" && typeof pub === "string" && typeof token === "string" ? { priv, pub, token } : null;
  } catch { return null; }
}

/** WebCrypto X25519 shipped in Chromium 133; older and vendor-locked Android web views get the same keys from
 * @noble/curves. A private key is kept as RFC 8410 PKCS#8 (this prefix, then the 32-byte key), as WebCrypto exports it. */
const X25519_PKCS8_PREFIX = Uint8Array.from([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x04, 0x22, 0x04, 0x20]);
const nobleX25519 = async () => (await import("@noble/curves/ed25519.js")).x25519;

function x25519Pkcs8(key: Uint8Array): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(X25519_PKCS8_PREFIX.length + key.length);
  bytes.set(X25519_PKCS8_PREFIX);
  bytes.set(key, X25519_PKCS8_PREFIX.length);
  return bytes;
}

function x25519PrivateKey(pkcs8: Uint8Array): Uint8Array {
  if (pkcs8.length !== X25519_PKCS8_PREFIX.length + 32 || X25519_PKCS8_PREFIX.some((byte, index) => pkcs8[index] !== byte)) throw new UnsupportedCryptoError();
  return pkcs8.slice(X25519_PKCS8_PREFIX.length);
}

async function x25519KeyPair(): Promise<{ priv: Uint8Array; pub: Uint8Array }> {
  try {
    const keys = await subtle().generateKey({ name: "X25519" }, true, ["deriveBits"]) as CryptoKeyPair;
    return { priv: new Uint8Array(await subtle().exportKey("pkcs8", keys.privateKey)), pub: new Uint8Array(await subtle().exportKey("raw", keys.publicKey)) };
  } catch (error) {
    if (error instanceof UnsupportedCryptoError) throw error;
  }
  try {
    const x25519 = await nobleX25519();
    const key = x25519.utils.randomSecretKey();
    return { priv: x25519Pkcs8(key), pub: x25519.getPublicKey(key) };
  } catch { throw new UnsupportedCryptoError(); }
}

async function x25519SharedSecret(priv: Uint8Array<ArrayBuffer>, pub: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  let privateKey: CryptoKey | undefined, publicKey: CryptoKey | undefined;
  try {
    privateKey = await subtle().importKey("pkcs8", priv, { name: "X25519" }, false, ["deriveBits"]);
    publicKey = await subtle().importKey("raw", pub, { name: "X25519" }, false, []);
  } catch (error) {
    if (error instanceof UnsupportedCryptoError) throw error;
  }
  if (privateKey && publicKey) return new Uint8Array(await subtle().deriveBits({ name: "X25519", public: publicKey }, privateKey, 256));
  const key = x25519PrivateKey(priv);
  let x25519: Awaited<ReturnType<typeof nobleX25519>>;
  try { x25519 = await nobleX25519(); } catch { throw new UnsupportedCryptoError(); }
  return x25519.getSharedSecret(key, pub);
}

export async function createRelaySecrets(): Promise<RelaySecrets> {
  const { priv, pub } = await x25519KeyPair();
  return { priv: base64url(priv), pub: base64url(pub), token: randomToken() };
}

export async function deviceChannelKey(priv: string, agentPub: string, channel: string): Promise<Uint8Array<ArrayBuffer>> {
  const shared = await x25519SharedSecret(unbase64(priv), unbase64(agentPub));
  return hkdf(shared, `omb-link-v1|${channel}`, "seal", 32);
}
