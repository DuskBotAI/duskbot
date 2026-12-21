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
  { id: "bot.dusk.mobile", name: "dusk bot", caps: ["PUSH_NOTIFICATIONS", "APPLE_ID_AUTH", "ASSOCIATED_DOMAINS", "APP_GROUPS"] }, // the app group itself and Communication Notifications have no API: Xcode account signing creates them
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

/** the demo account and contact from dusk.env, the notes from store/app-store.json (same as asc.mjs, never printed) */
function reviewDetail(notes) {
  const email = env("DUSK_REVIEW_EMAIL"), code = env("DUSK_REVIEW_CODE"), phone = env("APP_REVIEW_CONTACT_PHONE");
  if (!email || !code || !phone) throw new Error("dusk.env needs DUSK_REVIEW_EMAIL, DUSK_REVIEW_CODE and APP_REVIEW_CONTACT_PHONE");
  return { notes: notes.replaceAll("[REVIEW EMAIL]", email).replaceAll("[REVIEW CODE, 8 digits, fixed for this account; no email is sent]", code), demoAccountRequired: true, demoAccountName: email, demoAccountPassword: code,
    contactFirstName: env("APP_REVIEW_CONTACT_FIRST_NAME") || "Siddharth", contactLastName: env("APP_REVIEW_CONTACT_LAST_NAME") || "Meena",
    contactEmail: env("APP_REVIEW_CONTACT_EMAIL") || "hello@dusk.bot", contactPhone: phone };
}

/** internal "dusk team" + external "duo testers" get the build, the tester is invited, Beta App Review gets the build */
async function beta(buildNumber, email) {
  if (!buildNumber || !email) throw new Error("beta needs <build number> <tester email>");
  const want = JSON.parse(readFileSync(new URL("../../mobile/store/app-store.json", import.meta.url), "utf8"));
  const review = reviewDetail(want.reviewNotes);
  const { data: builds } = await call("GET", `/v1/builds?filter[app]=${APP_ID}&filter[version]=${buildNumber}&limit=1`);
  const build = builds[0];
  if (!build || build.attributes.processingState !== "VALID") throw new Error(`build ${buildNumber} is ${build?.attributes.processingState ?? "not there yet"}`);
  // what testers read, and where feedback goes
  const listing = { feedbackEmail: review.contactEmail, description: want.version.description.slice(0, 3900), marketingUrl: want.version.marketingUrl, privacyPolicyUrl: want.appInfo.privacyPolicyUrl };
  const { data: locs } = await call("GET", `/v1/apps/${APP_ID}/betaAppLocalizations?limit=50`);
  const en = locs.find((l) => l.attributes.locale === "en-US");
  if (en) await call("PATCH", `/v1/betaAppLocalizations/${en.id}`, { data: { type: "betaAppLocalizations", id: en.id, attributes: listing } });
  else await call("POST", "/v1/betaAppLocalizations", { data: { type: "betaAppLocalizations", attributes: { locale: "en-US", ...listing }, relationships: { app: { data: { type: "apps", id: APP_ID } } } } });
  await call("PATCH", `/v1/betaAppReviewDetails/${APP_ID}`, { data: { type: "betaAppReviewDetails", id: APP_ID, attributes: review } });
  // what to test, per build
  const testNotes = "The new native dusk bot app for iPhone with its Apple Watch app. Pair it or sign in, open a bot, send a message, and try the share sheet, widgets and the watch app. Please also try it on an iPhone Duo (open and closed). Feedback to hello@dusk.bot.";
  const { data: bl } = await call("GET", `/v1/builds/${build.id}/betaBuildLocalizations`);
  const bEn = bl.find((l) => l.attributes.locale === "en-US");
  if (bEn) await call("PATCH", `/v1/betaBuildLocalizations/${bEn.id}`, { data: { type: "betaBuildLocalizations", id: bEn.id, attributes: { whatsNew: testNotes } } });
  else await call("POST", "/v1/betaBuildLocalizations", { data: { type: "betaBuildLocalizations", attributes: { locale: "en-US", whatsNew: testNotes }, relationships: { build: { data: { type: "builds", id: build.id } } } } });
  console.log("beta listing, review contact, demo account and test notes set");
  const { data: groups } = await call("GET", `/v1/apps/${APP_ID}/betaGroups?limit=50`);
  const team = groups.find((g) => g.attributes.isInternalGroup && g.attributes.name === "dusk team");
  if (!team) throw new Error('no internal group "dusk team"');
  await call("POST", `/v1/betaGroups/${team.id}/relationships/builds`, { data: [{ type: "builds", id: build.id }] }).catch((e) => console.log(`dusk team: ${e.message}`));
  let duo = groups.find((g) => !g.attributes.isInternalGroup && g.attributes.name === "duo testers");
  if (!duo) ({ data: duo } = await call("POST", "/v1/betaGroups", { data: { type: "betaGroups", attributes: { name: "duo testers", isInternalGroup: false, publicLinkEnabled: false, feedbackEnabled: true }, relationships: { app: { data: { type: "apps", id: APP_ID } } } } }));
  await call("POST", `/v1/betaGroups/${duo.id}/relationships/builds`, { data: [{ type: "builds", id: build.id }] });
  const { data: found } = await call("GET", `/v1/betaTesters?filter[email]=${encodeURIComponent(email)}&limit=5`);
  if (found.length) await call("POST", `/v1/betaGroups/${duo.id}/relationships/betaTesters`, { data: [{ type: "betaTesters", id: found[0].id }] }).catch((e) => { if (!/ 409 /.test(e.message)) throw e; });
  else await call("POST", "/v1/betaTesters", { data: { type: "betaTesters", attributes: { email }, relationships: { betaGroups: { data: [{ type: "betaGroups", id: duo.id }] } } } });
  console.log(`"duo testers" has build ${buildNumber} and ${email}`);
  const sub = await call("POST", "/v1/betaAppReviewSubmissions", { data: { type: "betaAppReviewSubmissions", relationships: { build: { data: { type: "builds", id: build.id } } } } })
    .then((r) => r.data.attributes.betaReviewState).catch((e) => `not submitted: ${e.message}`);
  console.log(`beta app review: ${sub}`);
}

async function betaState(buildNumber) {
  const { data: builds } = await call("GET", `/v1/builds?filter[app]=${APP_ID}&filter[version]=${buildNumber}&limit=1`);
  const id = builds[0].id;
  const d = (await call("GET", `/v1/builds/${id}/buildBetaDetail`)).data.attributes;
  const r = await call("GET", `/v1/builds/${id}/betaAppReviewSubmission`).then((x) => x.data.attributes.betaReviewState).catch(() => "none");
  console.log(`build ${buildNumber}: processing ${builds[0].attributes.processingState}, internal ${d.internalBuildState}, external ${d.externalBuildState}, beta review ${r}`);
}

const [verb, ...rest] = process.argv.slice(2);
const run = { ids, profiles: () => profiles(rest[0]), status, beta: () => beta(rest[0], rest[1]), state: () => betaState(rest[0]), get: async () => console.log(JSON.stringify(await call("GET", rest[0]), null, 1)) }[verb];
if (!run) { console.error("usage: testflight.mjs ids | profiles <outdir> | status | beta <build> <email> | state <build> | get <path>"); process.exit(2); }
run().catch((error) => { console.error(`error: ${error.message}`); process.exit(1); });
