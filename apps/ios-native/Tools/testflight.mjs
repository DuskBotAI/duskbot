// App Store Connect helper for the native iPhone + Watch app: App IDs and capabilities, App Store profiles for every
// target, and the TestFlight groups. Auth is the same API key as apps/mobile/scripts/asc.mjs (dusk.env, never printed).
//
//   node apps/ios-native/Tools/testflight.mjs ids                 register missing App IDs, enable capabilities (idempotent)
//   node apps/ios-native/Tools/testflight.mjs profiles <outdir>   (re)make the App Store profile of every target
//   node apps/ios-native/Tools/testflight.mjs status              builds and their processing state
//   node apps/ios-native/Tools/testflight.mjs beta <build> <email>  both groups, listing, review contact, Beta App Review
import { createPrivateKey, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const API = "https://api.appstoreconnect.apple.com";
const APP_ID = "6834725640";
const CERT_ID = "XF67DLXJYQ"; // Apple Distribution, key and certificate in ~/.config/duskbot/apple
const TARGETS = [
  { id: "bot.dusk.mobile", name: "dusk bot", caps: ["PUSH_NOTIFICATIONS", "APPLE_ID_AUTH", "ASSOCIATED_DOMAINS", "APP_GROUPS"] } // plus Communication Notifications and the app group itself: developer.apple.com only (no API),
  { id: "bot.dusk.mobile.widgets", name: "dusk bot Widgets", caps: [] },
  { id: "bot.dusk.mobile.share", name: "dusk bot Share", caps: ["APP_GROUPS"] },
  { id: "bot.dusk.mobile.notifications", name: "dusk bot Notifications", caps: [] },
  { id: "bot.dusk.mobile.watchkitapp", name: "dusk bot Watch", caps: [] },
  { id: "bot.dusk.mobile.watchkitapp.complications", name: "dusk bot Watch Complications", caps: [] },
];

function env(name) {
  if (process.env[name]) return process.env[name];
  const file = process.env.DUSK_ENV_FILE ?? join(homedir(), ".config/duskbot/dusk.env");
  if (!existsSync(file)) return "";
  const line = readFileSync(file, "utf8").split("\n").find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).trim().replace(/^(["'])(.*)\1$/, "$2") : "";
}

function token() {
  const kid = env("APPLE_API_KEY_ID"), iss = env("APPLE_API_ISSUER"), path = env("APPLE_API_KEY_PATH");
  if (!kid || !iss || !existsSync(path)) throw new Error("missing APPLE_API_KEY_ID, APPLE_API_ISSUER or APPLE_API_KEY_PATH");
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: "ES256", kid, typ: "JWT" })}.${b64({ iss, iat: now, exp: now + 1200, aud: "appstoreconnect-v1" })}`;
  const sig = sign("sha256", Buffer.from(head), { key: createPrivateKey(readFileSync(path)), dsaEncoding: "ieee-p1363" });
  return `${head}.${sig.toString("base64url")}`;
}

let bearer;
async function call(method, path, body) {
  bearer ??= token();
  const res = await fetch(`${API}${path}`, { method, headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  const why = (e) => [e.detail ?? e.title, ...Object.values(e.meta?.associatedErrors ?? {}).flat().map((a) => a.detail ?? a.title)].join(": ");
  if (!res.ok) throw new Error(`${method} ${path.split("?")[0]}: ${res.status} ${json.errors?.map(why).join("; ") ?? text.slice(0, 200)}`);
  return json;
}

async function ids() {
  for (const target of TARGETS) {
    const { data } = await call("GET", `/v1/bundleIds?filter[identifier]=${target.id}&limit=20`);
    let one = data.find((b) => b.attributes.identifier === target.id);
    if (!one) {
      ({ data: one } = await call("POST", "/v1/bundleIds", { data: { type: "bundleIds", attributes: { identifier: target.id, name: target.name, platform: "IOS" } } }));
      console.log(`registered ${target.id}`);
    }
    const have = (await call("GET", `/v1/bundleIds/${one.id}/bundleIdCapabilities`)).data.map((c) => c.attributes.capabilityType);
    for (const cap of target.caps.filter((c) => !have.includes(c))) {
      await call("POST", "/v1/bundleIdCapabilities", { data: { type: "bundleIdCapabilities", attributes: { capabilityType: cap }, relationships: { bundleId: { data: { type: "bundleIds", id: one.id } } } } })
        .then(() => console.log(`${target.id}: enabled ${cap}`))
        .catch((error) => console.error(`${target.id}: ${cap}: ${error.message}`));
    }
    console.log(`${target.id}: ok (${[...new Set([...have, ...target.caps])].join(", ") || "no capabilities"})`);
  }
}

async function profiles(outDir) {
  if (!outDir) throw new Error("profiles needs <outdir>");
  mkdirSync(outDir, { recursive: true, mode: 0o700 });
  for (const target of TARGETS) {
    const { data: ids } = await call("GET", `/v1/bundleIds?filter[identifier]=${target.id}&limit=20`);
    const bundle = ids.find((b) => b.attributes.identifier === target.id);
    if (!bundle) throw new Error(`no App ID ${target.id}: run ids first`);
    const name = `dusk native ${target.id.replace("bot.dusk.mobile", "app").replace(/^app\./, "")} App Store`;
    const { data: old } = await call("GET", `/v1/profiles?filter[name]=${encodeURIComponent(name)}&limit=10`);
    for (const p of old) await call("DELETE", `/v1/profiles/${p.id}`);
    const { data } = await call("POST", "/v1/profiles", { data: { type: "profiles", attributes: { name, profileType: "IOS_APP_STORE" }, relationships: {
      bundleId: { data: { type: "bundleIds", id: bundle.id } }, certificates: { data: [{ type: "certificates", id: CERT_ID }] } } } });
    writeFileSync(join(outDir, `${target.id}.mobileprovision`), Buffer.from(data.attributes.profileContent, "base64"), { mode: 0o600 });
    console.log(`profile "${name}" for ${target.id}, expires ${data.attributes.expirationDate}`);
  }
}

async function status() {
  const { data } = await call("GET", `/v1/builds?filter[app]=${APP_ID}&sort=-uploadedDate&limit=5&fields[builds]=version,processingState,uploadedDate,expired`);
  for (const b of data) console.log(`build ${b.attributes.version}: ${b.attributes.processingState}${b.attributes.expired ? " (expired)" : ""}, uploaded ${b.attributes.uploadedDate}`);
}

const [verb, ...rest] = process.argv.slice(2);
const run = { ids, profiles: () => profiles(rest[0]), status, get: async () => console.log(JSON.stringify(await call("GET", rest[0]), null, 1)) }[verb];
if (!run) { console.error("usage: testflight.mjs ids | profiles <outdir> | status | get <path>"); process.exit(2); }
run().catch((error) => { console.error(`error: ${error.message}`); process.exit(1); });
