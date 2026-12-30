#!/usr/bin/env node
// Seals a reply preview to the simulator app's push preview key and writes an APNs payload for `xcrun simctl push`.
// The key comes from the app launched with `-duskExportPreviewKey YES` (Documents/preview-key.txt). Nothing leaves the Mac.
//
// usage: node sealed-push.mjs --key <base64url | file> --text "reply" [--bot <id>] [--thread <id>] [--name <bot name>]
//                             [--category dusk.message] [--out payload.apns]
import { createCipheriv, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, arg, i, all) => {
  if (arg.startsWith("--")) pairs.push([arg.slice(2), all[i + 1]]);
  return pairs;
}, []));
if (!args.key || !args.text) {
  console.error("usage: sealed-push.mjs --key <base64url|file> --text <reply> [--bot id] [--thread id] [--name bot] [--category c] [--out file]");
  process.exit(2);
}
const b64url = (buf) => Buffer.from(buf).toString("base64url");
const keyText = existsSync(args.key) ? readFileSync(args.key, "utf8").trim() : args.key;
const phone = createPublicKey({ key: { kty: "OKP", crv: "X25519", x: keyText }, format: "jwk" });

// shared/phone-activity.ts: ephPub(32) | iv(12) | ciphertext | tag(16); key = HKDF-SHA256(X25519, salt, info "seal", 32)
export function seal(text, salt = "dusk-push-preview-v1") {
  const { publicKey, privateKey } = generateKeyPairSync("x25519");
  const shared = diffieHellman({ privateKey, publicKey: phone });
  const key = Buffer.from(hkdfSync("sha256", shared, Buffer.from(salt), Buffer.from("seal"), 32));
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const eph = Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url");
  return b64url(Buffer.concat([eph, iv, body, cipher.getAuthTag()]));
}

const threadId = args.thread ?? "thread-test";
const payload = {
  "Simulator Target Bundle": "bot.dusk.mobile",
  aps: { alert: { title: args.name ?? "Nova", body: "New message" }, sound: "default", "thread-id": threadId, "mutable-content": 1,
         category: args.category ?? "dusk.message" },
  dusk: { kind: "done", botId: args.bot ?? "bot-test", threadId, id: `m-${Date.now()}`, sealed: seal(args.text) },
};
const out = JSON.stringify(payload, null, 2);
if (args.out) writeFileSync(args.out, out + "\n"); else console.log(out);
