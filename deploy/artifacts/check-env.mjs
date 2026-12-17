// Refuses an artifacts or usercontent env file that would start a service pointed at the wrong place: the public
// origins must be the hosts being deployed, and the artifacts service must never write an account database.
// Prints names and reasons only, never values.
//
//   node deploy/artifacts/check-env.mjs <artifacts|usercontent> <preview|production> <env file> <artifacts host> <usercontent host>
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// the deploy CLI's own parser (~/.local/bin/deploy parseEnvFile), so the check sees what the server gets
export function parseEnv(text) {
  const env = {};
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"') && v.length >= 2) || (v.startsWith("'") && v.endsWith("'") && v.length >= 2)) {
      const dq = v.startsWith('"');
      v = v.slice(1, -1);
      if (dq) v = v.replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    } else {
      v = v.replace(/\s+#.*$/, "");
    }
    env[m[1]] = v;
  }
  return env;
}

export const DATABASES = { preview: "dusk_artifacts_preview", production: "dusk_artifacts" };
const BUILT_IN_PARENT = "artifacts.dusk.bot";
// the account services' own databases (docs/mongodb.md): their writer lease and blast radius stay untouched
const ACCOUNT_DATABASES = new Set(["dusk", "dusk_prod"]);
const SECRET_NAMES = /^(MONGODB_URI|DUSK_ARTIFACTS_(INTERNAL_SECRET|SECRET|SIGNING_KEY|S3_SECRET_ACCESS_KEY|S3_ACCESS_KEY_ID)|DUSK_(BREVO|RESEND)_API_KEY)$/;

/** the problems with env for app on stage, as plain sentences without values */
export function problems(app, stage, env, artifactsHost, usercontentHost) {
  const out = [];
  const need = (name) => {
    if (!env[name]) out.push(`${name} is not set`);
    return env[name] ?? "";
  };
  if (!DATABASES[stage]) return [`unknown stage ${stage}`];
  const publicUrl = need("DUSK_ARTIFACTS_PUBLIC_URL");
  if (publicUrl && publicUrl !== `https://${artifactsHost}`) out.push(`DUSK_ARTIFACTS_PUBLIC_URL is not https://${artifactsHost}`);
  const origin = need("DUSK_ARTIFACTS_USERCONTENT_ORIGIN");
  if (origin && origin !== `https://${usercontentHost}`) out.push(`DUSK_ARTIFACTS_USERCONTENT_ORIGIN is not https://${usercontentHost}`);
  const mode = need("DUSK_ARTIFACTS_USERCONTENT_MODE");
  if (mode && mode !== "site" && mode !== "opaque") out.push("DUSK_ARTIFACTS_USERCONTENT_MODE is not site or opaque");
  const site = (host) => host.split(".").slice(-2).join(".");
  if (mode === "site" && [artifactsHost, "dusk.bot"].some((h) => site(h) === site(usercontentHost))) out.push("DUSK_ARTIFACTS_USERCONTENT_MODE=site needs its own registrable domain, apart from the shell's and dusk.bot");
  const parents = env.DUSK_ARTIFACTS_PARENT_ORIGINS;
  if (parents && !parents.split(",").map((s) => s.trim()).includes(`https://${artifactsHost}`)) out.push(`DUSK_ARTIFACTS_PARENT_ORIGINS leaves out https://${artifactsHost}`);
  // the shim's built-in parent list holds only the production shell, so any other shell host has to be named
  if (!parents && artifactsHost !== BUILT_IN_PARENT) out.push(`DUSK_ARTIFACTS_PARENT_ORIGINS must name https://${artifactsHost}`);
  if (app === "artifacts") {
    if (!need("MONGODB_URI").startsWith("mongodb") && env.MONGODB_URI) out.push("MONGODB_URI is not a mongodb URI");
    const db = need("MONGODB_DB");
    if (ACCOUNT_DATABASES.has(db)) out.push(`MONGODB_DB is an account database; artifacts use ${DATABASES[stage]}`);
    else if (db && db !== DATABASES[stage]) out.push(`MONGODB_DB is not ${DATABASES[stage]}`);
    need("DUSK_ARTIFACTS_DATA");
    need("DUSK_ARTIFACTS_ACCOUNT_URL");
    need("DUSK_ARTIFACTS_VERIFY_KEYS");
    if (env.DUSK_TRUST_PROXY !== "1") out.push("DUSK_TRUST_PROXY is not 1: behind nginx every visitor would share one address for per-IP limits");
    for (const name of ["DUSK_ARTIFACTS_INTERNAL_SECRET", "DUSK_ARTIFACTS_SECRET"]) if (need(name) && env[name].trim().length < 32) out.push(`${name} is shorter than 32 characters`);
    if (stage === "production") {
      if (env.DUSK_ARTIFACTS_STORE !== "s3") out.push("DUSK_ARTIFACTS_STORE is not s3: production blobs live in R2");
      else for (const name of ["ENDPOINT", "REGION", "BUCKET", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY"]) need(`DUSK_ARTIFACTS_S3_${name}`);
    }
  } else if (app === "usercontent") {
    for (const name of Object.keys(env)) if (SECRET_NAMES.test(name)) out.push(`${name} must not reach the usercontent host`);
  } else {
    return [`unknown app ${app}`];
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [app, stage, file, artifactsHost, usercontentHost] = process.argv.slice(2);
  if (!usercontentHost) {
    console.error("usage: check-env.mjs <artifacts|usercontent> <preview|production> <env file> <artifacts host> <usercontent host>");
    process.exit(2);
  }
  const bad = problems(app, stage, parseEnv(readFileSync(file, "utf8")), artifactsHost, usercontentHost);
  for (const line of bad) console.error(`${app} env: ${line}`);
  if (bad.length) process.exit(1);
  console.log(`${app} env: ${Object.keys(parseEnv(readFileSync(file, "utf8"))).length} names, origins match ${artifactsHost} and ${usercontentHost}`);
}
