import { createPrivateKey, createPublicKey } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRelaySecrets, deviceChannelKey, unbase64 } from "./link-crypto";

const protocolPath = "../../../electron/vps-link-protocol.mjs";
const protocol = await import(protocolPath);
const channel = "abcdefghij";
const PKCS8_PREFIX = "302e020100300506032b656e04220420";
afterEach(() => { vi.restoreAllMocks(); });

/** a web view older than Chromium 133: WebCrypto refuses X25519, everything else still works */
function withoutWebCryptoX25519() {
  const subtle = globalThis.crypto.subtle;
  const x25519 = (algorithm: unknown) => (typeof algorithm === "string" ? algorithm : (algorithm as { name?: string } | undefined)?.name) === "X25519";
  let refused = 0;
  const refuse = () => { refused += 1; return Promise.reject(new DOMException("Algorithm: Unrecognized name", "NotSupportedError")); };
  const generateKey = subtle.generateKey.bind(subtle) as (...args: unknown[]) => Promise<unknown>;
  const importKey = subtle.importKey.bind(subtle) as (...args: unknown[]) => Promise<unknown>;
  const deriveBits = subtle.deriveBits.bind(subtle) as (...args: unknown[]) => Promise<unknown>;
  const spies = [
    vi.spyOn(subtle, "generateKey").mockImplementation(((...args: unknown[]) => x25519(args[0]) ? refuse() : generateKey(...args)) as never),
    vi.spyOn(subtle, "importKey").mockImplementation(((...args: unknown[]) => x25519(args[2]) ? refuse() : importKey(...args)) as never),
    vi.spyOn(subtle, "deriveBits").mockImplementation(((...args: unknown[]) => x25519(args[0]) ? refuse() : deriveBits(...args)) as never),
  ];
  return () => { spies.forEach((spy) => spy.mockRestore()); return refused; };
}

const nodePublicKey = (priv: string) => createPublicKey(createPrivateKey({ key: Buffer.from(unbase64(priv)), format: "der", type: "pkcs8" })).export({ format: "jwk" }).x;

describe("X25519 without WebCrypto support", () => {
  it("makes keys in the same encoding WebCrypto exports, which Node reads back to the same public key", async () => {
    const native = await createRelaySecrets();
    const restore = withoutWebCryptoX25519();
    const fallback = await createRelaySecrets();
    expect(restore()).toBe(1);
    for (const keys of [native, fallback]) {
      expect(Buffer.from(unbase64(keys.priv)).toString("hex")).toMatch(new RegExp(`^${PKCS8_PREFIX}[0-9a-f]{64}$`));
      expect(unbase64(keys.pub)).toHaveLength(32);
      expect(nodePublicKey(keys.priv)).toBe(keys.pub);
    }
  });

  it("derives the agent's channel key with the fallback's own keys, both ways round and through native WebCrypto too", async () => {
    const restore = withoutWebCryptoX25519();
    const phone = await createRelaySecrets();
    const agent = protocol.x25519Pair();
    const fallbackKey = Buffer.from(await deviceChannelKey(phone.priv, agent.pub, channel));
    expect(restore()).toBe(2);
    const phoneD = createPrivateKey({ key: Buffer.from(unbase64(phone.priv)), format: "der", type: "pkcs8" }).export({ format: "jwk" }).d;
    expect(fallbackKey).toEqual(protocol.sealKeyOf(phoneD, phone.pub, agent.pub, channel));
    expect(fallbackKey).toEqual(protocol.sealKeyOf(agent.priv, agent.pub, phone.pub, channel));
    expect(Buffer.from(await deviceChannelKey(phone.priv, agent.pub, channel))).toEqual(fallbackKey);
  });

  it("keeps working with keys WebCrypto made before the web view lost it", async () => {
    const phone = await createRelaySecrets();
    const agent = protocol.x25519Pair();
    const native = Buffer.from(await deviceChannelKey(phone.priv, agent.pub, channel));
    const restore = withoutWebCryptoX25519();
    const fallback = Buffer.from(await deviceChannelKey(phone.priv, agent.pub, channel));
    expect(restore()).toBe(1);
    expect(fallback).toEqual(native);
    expect(native).toEqual(protocol.sealKeyOf(agent.priv, agent.pub, phone.pub, channel));
  });

  it("refuses a private key in a shape it cannot read as unsupported", async () => {
    const restore = withoutWebCryptoX25519();
    const agent = protocol.x25519Pair();
    await expect(deviceChannelKey(Buffer.alloc(40, 1).toString("base64url"), agent.pub, channel)).rejects.toMatchObject({ message: "mobile.pair.unsupported" });
    restore();
  });
});
