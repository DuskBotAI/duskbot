// Writes the relay crypto vectors the Kotlin tests check against, made by the phone app's own TypeScript
// (src/mobile/transport/link-crypto.ts) and the place's link agent half (electron/vps-link-protocol.mjs).
//   node apps/android-native/core/vectors/relay-vectors.mjs   (from the repo root, node 23.6+)
import { createPrivateKey, createPublicKey } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { base64url, deviceChannelKey, hkdf, seal, sha256hex, unbase64, utf8 } from "../../../../src/mobile/transport/link-crypto.ts";
import { frameGuard, openFrame, sealBytes, sealFrame, sealKeyOf } from "../../../../electron/vps-link-protocol.mjs";
import { fcmMessage } from "../../../../server/mobile/push.ts";
import { sealToPhone } from "../../../../server/mobile/turn-activity.ts";
import { PUSH_PREVIEW_SEAL } from "../../../../shared/phone-activity.ts";

const bytes = (start) => Uint8Array.from({ length: 32 }, (_, i) => (start + i) & 0xff);
const pkcs8 = (priv) => Uint8Array.from([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e, 0x04, 0x22, 0x04, 0x20, ...priv]);
const publicOf = (priv) => createPublicKey(createPrivateKey({ key: Buffer.from(pkcs8(priv)), format: "der", type: "pkcs8" })).export({ format: "jwk" }).x;

async function sealWithIv(key, aad, plain, iv) {
  const imported = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]);
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: utf8(aad) }, imported, plain));
  return base64url(Uint8Array.from([...iv, ...out]));
}

const phonePriv = bytes(1), agentPriv = bytes(0x41);
const phonePub = publicOf(phonePriv), agentPub = publicOf(agentPriv);
const channel = "abcdefgh23";
const phoneKey = await deviceChannelKey(base64url(pkcs8(phonePriv)), agentPub, channel);
const agentKey = sealKeyOf(base64url(agentPriv), agentPub, phonePub, channel);
if (base64url(phoneKey) !== agentKey.toString("base64url")) throw new Error("phone and agent disagree on the channel key");

const iv = Uint8Array.from({ length: 12 }, (_, i) => i + 1);
const ts = 1796653866000;
const req = { t: "req", r: "abcdefghijkl", method: "POST", path: "/api/mobile/redeem?x=1&y=%C3%A9", headers: { authorization: "Bearer dusk_sess_x", "content-type": "application/json" }, end: false };
const body = { t: "body", r: "abcdefghijkl", d: base64url(utf8('{"secret":"omb_pair_é"}')), end: true };
const cancel = { t: "cancel", r: "abcdefghijkl" };
const plainOf = (frame) => JSON.stringify({ ...frame, ts });

const toApp = [
  { t: "head", r: "mnopqrstuvwx", status: 200, headers: { "content-type": "text/event-stream", "x-dusk": "1" }, since: 1796653000000 },
  { t: "data", r: "mnopqrstuvwx", d: base64url(utf8("data: {\"kind\":\"hello\"}\n\n")) },
  { t: "end", r: "mnopqrstuvwx", n: 26 },
  { t: "err", r: "mnopqrstuvwx", message: "upstream closed" },
].map((frame) => ({ frame, sealed: sealFrame(agentKey, channel, "to-app", frame) }));
const binary = sealBytes(agentKey, channel, "to-app", "mnopqrstuvwx", Buffer.from([0, 1, 2, 250, 255]));
const binaryOpen = openFrame(agentKey, channel, "to-app", binary, frameGuard());
const opened = toApp.map(({ sealed }) => openFrame(agentKey, channel, "to-app", sealed, frameGuard()));

const vectors = {
  x25519: { phonePriv: base64url(phonePriv), phonePub, agentPriv: base64url(agentPriv), agentPub, phonePkcs8: base64url(pkcs8(phonePriv)), channel, channelKey: base64url(phoneKey) },
  hkdf: { ikm: base64url(utf8("ABCD2345EFGH")), salt: "omb-mobile-v1", info: "lookup", length: 16, okm: base64url(await hkdf(utf8("ABCD2345EFGH"), "omb-mobile-v1", "lookup", 16)) },
  sha256hex: { input: "phone-relay-token", hex: await sha256hex("phone-relay-token") },
  sealFixedIv: {
    iv: base64url(iv), ts, aad: `${channel}|to-vps`,
    req: { plain: plainOf(req), sealed: await sealWithIv(phoneKey, `${channel}|to-vps`, utf8(plainOf(req)), iv) },
    body: { plain: plainOf(body), sealed: await sealWithIv(phoneKey, `${channel}|to-vps`, utf8(plainOf(body)), iv) },
    cancel: { plain: plainOf(cancel), sealed: await sealWithIv(phoneKey, `${channel}|to-vps`, utf8(plainOf(cancel)), iv) },
  },
  phoneSeal: { aad: `${channel}|to-vps`, plain: "hello relay", sealed: await seal(phoneKey, `${channel}|to-vps`, utf8("hello relay")) },
  toApp: toApp.map(({ sealed }, i) => ({ sealed, ts: opened[i].ts, frame: { ...opened[i], ts: undefined } })),
  toAppBytes: { sealed: binary, ts: binaryOpen.ts, r: binaryOpen.r, bytes: base64url(binaryOpen.b) },
  pushPreview: {
    phonePriv: base64url(phonePriv), phonePub,
    text: "Here is the plan for Friday ✓",
    sealed: sealToPhone(phonePub, "Here is the plan for Friday ✓", PUSH_PREVIEW_SEAL),
  },
  fcm: {
    message: fcmMessage({ service: "fcm", token: "fcm-token-1", draws: true }, { kind: "approval", botId: "b1", botName: "Nova", threadId: "t1", id: "m1", environmentId: "env1", requestId: "req1", sealed: "abc", badge: 3 }),
    read: fcmMessage({ service: "fcm", token: "fcm-token-1", draws: true }, { kind: "read", botId: "b1", botName: "Nova", threadId: "t1", id: "m2" }),
  },
};
if (unbase64(vectors.phoneSeal.sealed).length !== 12 + 11 + 16) throw new Error("unexpected seal length");
const out = fileURLToPath(new URL("../src/test/resources/relay/vectors.json", import.meta.url));
writeFileSync(out, `${JSON.stringify(vectors, null, 2)}\n`);
console.log(`wrote ${out}`);
