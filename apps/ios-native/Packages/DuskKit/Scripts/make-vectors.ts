// Test vectors for DuskKit's relay, pairing-code and push-preview crypto, made by running the TypeScript and Node code
// the phone app, the link agent and the server use. DuskKit's tests must reproduce them byte for byte.
//   node --import ./apps/ios-native/Packages/DuskKit/Scripts/register-ts.mjs --experimental-strip-types \
//     apps/ios-native/Packages/DuskKit/Scripts/make-vectors.ts > apps/ios-native/Packages/DuskKit/Tests/DuskKitTests/Resources/vectors.json
import { generateKeyPairSync } from "node:crypto";

import { createRelaySecrets, deviceChannelKey, base64url, hkdf, hex, sealRaw, sha256hex, unbase64, utf8 } from "../../../../../src/mobile/transport/link-crypto.ts";
import { sealFrame as phoneSealFrame } from "../../../../../src/mobile/transport/relay.ts";
import { sealKeyOf, sealBytes, sealFrame as agentSealFrame, x25519Pair } from "../../../../../electron/vps-link-protocol.mjs";
import { lookupKeys, sealLookup } from "../../../../../server/mobile/lookup.ts";
import { sealToPhone } from "../../../../../server/mobile/turn-activity.ts";
import { MOBILE_LOOKUP_SALT } from "../../../../../shared/mobile-link.ts";
import { PUSH_PREVIEW_SEAL, TURN_LINE_SEAL } from "../../../../../shared/phone-activity.ts";

const NOW = 1_796_653_866_000;
Date.now = () => NOW;

// webcrypto's AES-GCM iv comes from getRandomValues: a queued value makes a seal reproducible
const queued: Uint8Array[] = [];
const random = crypto.getRandomValues.bind(crypto);
crypto.getRandomValues = (<T extends ArrayBufferView | null>(array: T): T => {
  const next = queued.shift();
  if (next && array && array.byteLength === next.length) { new Uint8Array(array.buffer, array.byteOffset, array.byteLength).set(next); return array; }
  return random(array as never) as T;
}) as typeof crypto.getRandomValues;
const iv = (seed: number) => Uint8Array.from({ length: 12 }, (_, index) => (seed * 31 + index * 7) & 255);

const sha = await Promise.all(["", "token", "Q2xhdWRlIHdyb3RlIHRoaXM"].map(async (input) => ({ input, hex: await sha256hex(input) })));

const codeKeys = await Promise.all(["ABCD-EFGH-JKLM", "x7k2 9pqr m3tv", "ZZZZZZZZZZZZ"].map(async (code) => {
  const normalized = code.replace(/[-\s]/g, "").toUpperCase();
  const lookupId = hex(await hkdf(utf8(normalized), MOBILE_LOOKUP_SALT, "lookup", 16));
  const key = base64url(await hkdf(utf8(normalized), MOBILE_LOOKUP_SALT, "seal", 32));
  if (lookupKeys(code).id !== lookupId) throw new Error("server and phone disagree on the lookup id");
  return { code, lookupId, key };
}));

const payload = {
  v: 2, workspace: { name: "MacBook-Pro", environmentId: "env_vectors", kind: "vps" },
  grant: { id: "6f1c2b8e-0000-4000-8000-000000000001", secret: "omb_pair_vectorsecret", expiresAt: NOW + 600_000, issuedAt: NOW },
  via: [{ kind: "relay", base: "https://link.dusk.bot", channel: "abcdefghij", token: "dG9rZW4", key: base64url(new Uint8Array(32).fill(7)) }],
};
const lookup = { code: "ABCD-EFGH-JKLM", ...sealLookup("ABCD-EFGH-JKLM", payload), payload };

const phone = await createRelaySecrets();
const agent = x25519Pair();
const channel = "mnopqrstuv";
const phoneKey = await deviceChannelKey(phone.priv, agent.pub, channel);
const agentKey = sealKeyOf(agent.priv, agent.pub, phone.pub, channel);
if (base64url(phoneKey) !== agentKey.toString("base64url")) throw new Error("phone and agent derive different channel keys");
const deviceKey = { phonePriv: phone.priv, phonePub: phone.pub, phoneToken: phone.token, verifier: await sha256hex(phone.token), agentPub: agent.pub, channel, key: base64url(phoneKey) };

const seals = [];
for (const [index, plain] of ["", "hello", "{\"t\":\"req\"}", "ünïcødé ✓ \u0000 end"].entries()) {
  const nonce = iv(index + 1);
  queued.push(nonce);
  const aad = index % 2 ? `${channel}|to-vps` : `${channel}|to-app`;
  const sealed = await sealRaw(phoneKey, aad, utf8(plain));
  seals.push({ key: base64url(phoneKey), aad, iv: base64url(nonce), plain: base64url(utf8(plain)), sealed: base64url(sealed) });
}

const outgoing = [
  { t: "req", r: "abcdefghijkl", method: "GET", path: "/api/auth/session", headers: { authorization: "Bearer dusk_sess_x", "x-dusk-background": "1" }, end: true },
  { t: "req", r: "bcdefghijklm", method: "POST", path: "/api/bots/b1/messages?x=1", headers: { authorization: "Bearer dusk_sess_x", "content-type": "application/json" }, end: false },
  { t: "body", r: "bcdefghijklm", d: base64url(utf8("{\"text\":\"hi \\\"there\\\" / ünï ✓\\n\"}")), end: true },
  { t: "cancel", r: "cdefghijklmn" },
  { t: "ctl", r: "defghijklmno", op: "direct-rtc", data: { offer: { type: "offer", sdp: "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n" } } },
];
const toVps = [];
for (const [index, frame] of outgoing.entries()) {
  const nonce = iv(index + 20);
  queued.push(nonce);
  const sealed = await phoneSealFrame(phoneKey, channel, "to-vps", frame);
  toVps.push({ frame, iv: base64url(nonce), plain: JSON.stringify({ ...frame, ts: NOW }), sealed });
}

const incoming = [
  { t: "head", r: "abcdefghijkl", status: 200, headers: { "content-type": "application/json", "x-dusk-cloud-power": "awake" }, since: NOW - 5000 },
  { t: "data", r: "abcdefghijkl", d: base64url(utf8("{\"ok\":true}")) },
  { t: "end", r: "abcdefghijkl", n: 11 },
  { t: "err", r: "bcdefghijklm", message: "upstream closed" },
  { t: "ctl", r: "defghijklmno", ok: true, data: { type: "answer", sdp: "v=0\r\n" } },
];
const toApp = incoming.map((frame) => ({ frame: { ...frame, ts: NOW }, sealed: agentSealFrame(agentKey, channel, "to-app", frame) }));
const bytes = Buffer.from("data: {\"kind\":\"ping\"}\n\n", "utf8");
toApp.push({ frame: { t: "bytes", r: "efghijklmnop", ts: NOW, b: bytes.toString("base64url") } as never, sealed: sealBytes(agentKey, channel, "to-app", "efghijklmnop", bytes) });

const pushKey = generateKeyPairSync("x25519");
const pushPriv = pushKey.privateKey.export({ format: "jwk" }).d!;
const pushPub = pushKey.publicKey.export({ format: "jwk" }).x!;
const preview = { priv: pushPriv, pub: pushPub, text: "Nova: the build passed ✓", sealed: sealToPhone(pushPub, "Nova: the build passed ✓", PUSH_PREVIEW_SEAL), turnLine: sealToPhone(pushPub, "Done, 3 files changed", TURN_LINE_SEAL), turnLineText: "Done, 3 files changed" };

const pkcs8 = { priv: phone.priv, raw: base64url(unbase64(phone.priv).slice(16)) };

process.stdout.write(`${JSON.stringify({ now: NOW, sha256: sha, codeKeys, lookup, deviceKey, seals, toVps, toApp, preview, pkcs8 }, null, 2)}\n`);
