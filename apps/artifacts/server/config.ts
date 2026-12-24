import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { parseVerifyKeys, type VerifyKey } from "./auth/tokens.ts";

export interface ArtifactsConfig {
  port: number;
  host: string;
  /** the shell and API origin, e.g. https://artifacts.dusk.bot */
  publicUrl: string;
  usercontentOrigin: string;
  usercontentMode: "site" | "opaque";
  /** the account service, e.g. https://dusk.bot: the sign-in handoff and the internal account calls */
  accountUrl: string | null;
  internalSecret: string | null;
  sessionSecret: string;
  verifyKeys: VerifyKey[];
  mongo: { uri: string; db: string } | null;
  dataDir: string;
  store: { kind: "fs"; dir: string } | { kind: "s3"; endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string };
  reportEmails: string[];
  adminEmails: string[];
  publicViewing: boolean;
  /** `DUSK_ARTIFACTS_LINK_EDIT=1`: a doc's link may let anyone edit it (off unless set) */
  linkEdit: boolean;
  /** DUSK_ARTIFACTS_MODERATION=0 stops the automatic scan; DUSK_ARTIFACTS_AUTO_HOLD=1 lets it hold, off by default (flags and mails only) */
  moderation: boolean;
  autoHold: boolean;
  staticDir: string | null;
  trustProxy: boolean;
  /** loopback only: POST /auth/dev-sign-in makes a session without the account service */
  devSignIn: boolean;
  dev: boolean;
}

const emails = (value: string | undefined) => (value ?? "").split(",").map(item => item.trim().toLowerCase()).filter(item => /^[^\s@]+@[^\s@]+$/.test(item));

export function isLoopbackUrl(value: string): boolean {
  const url = new URL(value);
  return url.protocol === "http:" && (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || url.hostname.endsWith(".localhost"));
}

/** Every setting the service reads. Off loopback it refuses to start without the secrets, the account service and MongoDB. */
export function configFromEnv(env: NodeJS.ProcessEnv, defaults: { staticDir?: string } = {}): ArtifactsConfig {
  const port = Number(env.DUSK_ARTIFACTS_PORT ?? 5410);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid DUSK_ARTIFACTS_PORT.");
  const publicUrl = new URL(env.DUSK_ARTIFACTS_PUBLIC_URL ?? `http://artifacts.localhost:${port}`).origin;
  const dev = isLoopbackUrl(publicUrl);
  const usercontentOrigin = new URL(env.DUSK_ARTIFACTS_USERCONTENT_ORIGIN ?? `http://usercontent.localhost:${port}`).origin;
  const mode = env.DUSK_ARTIFACTS_USERCONTENT_MODE ?? "opaque";
  if (mode !== "site" && mode !== "opaque") throw new Error("DUSK_ARTIFACTS_USERCONTENT_MODE is site or opaque.");
  if (usercontentOrigin === publicUrl) throw new Error("DUSK_ARTIFACTS_USERCONTENT_ORIGIN must differ from DUSK_ARTIFACTS_PUBLIC_URL.");
  const missing = dev ? [] : ["MONGODB_URI", "DUSK_ARTIFACTS_ACCOUNT_URL", "DUSK_ARTIFACTS_INTERNAL_SECRET", "DUSK_ARTIFACTS_SECRET", "DUSK_ARTIFACTS_VERIFY_KEYS"].filter(name => !env[name]?.trim());
  if (missing.length) throw new Error(`The artifacts service needs ${missing.join(", ")} off loopback.`);
  for (const name of ["DUSK_ARTIFACTS_INTERNAL_SECRET", "DUSK_ARTIFACTS_SECRET"]) {
    const value = env[name]?.trim();
    if (value && value.length < 32) throw new Error(`${name} must be at least 32 characters.`);
  }
  const devSignIn = env.DUSK_ARTIFACTS_DEV_SIGN_IN === "1";
  if (devSignIn && !dev) throw new Error("DUSK_ARTIFACTS_DEV_SIGN_IN works on a loopback DUSK_ARTIFACTS_PUBLIC_URL only.");
  const home = env.HOME ?? env.USERPROFILE ?? ".";
  const dataDir = env.DUSK_ARTIFACTS_DATA ?? `${home}/.duskbot-artifacts`;
  const storeKind = env.DUSK_ARTIFACTS_STORE ?? "fs";
  if (storeKind !== "fs" && storeKind !== "s3") throw new Error("DUSK_ARTIFACTS_STORE is fs or s3.");
  let store: ArtifactsConfig["store"] = { kind: "fs", dir: `${dataDir}/objects` };
  if (storeKind === "s3") {
    const names = ["ENDPOINT", "REGION", "BUCKET", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY"].map(name => `DUSK_ARTIFACTS_S3_${name}`);
    const absent = names.filter(name => !env[name]?.trim());
    if (absent.length) throw new Error(`DUSK_ARTIFACTS_STORE=s3 needs ${absent.join(", ")}.`);
    store = { kind: "s3", endpoint: env.DUSK_ARTIFACTS_S3_ENDPOINT!, region: env.DUSK_ARTIFACTS_S3_REGION!, bucket: env.DUSK_ARTIFACTS_S3_BUCKET!,
      accessKeyId: env.DUSK_ARTIFACTS_S3_ACCESS_KEY_ID!, secretAccessKey: env.DUSK_ARTIFACTS_S3_SECRET_ACCESS_KEY! };
  }
  const staticDir = env.DUSK_ARTIFACTS_STATIC ?? (defaults.staticDir && existsSync(defaults.staticDir) ? defaults.staticDir : null);
  // development without a secret still signs with one that is stable per checkout, never shared with any deployment
  const sessionSecret = env.DUSK_ARTIFACTS_SECRET?.trim() || createHash("sha256").update(`dusk-artifacts-dev:${publicUrl}:${home}`).digest("base64url");
  return {
    port, host: env.DUSK_ARTIFACTS_HOST ?? "127.0.0.1", publicUrl, usercontentOrigin, usercontentMode: mode,
    accountUrl: env.DUSK_ARTIFACTS_ACCOUNT_URL ? new URL(env.DUSK_ARTIFACTS_ACCOUNT_URL).origin : null,
    internalSecret: env.DUSK_ARTIFACTS_INTERNAL_SECRET?.trim() || null, sessionSecret,
    verifyKeys: parseVerifyKeys(env.DUSK_ARTIFACTS_VERIFY_KEYS),
    mongo: env.MONGODB_URI ? { uri: env.MONGODB_URI, db: env.MONGODB_DB || "dusk_artifacts" } : null,
    dataDir, store,
    reportEmails: emails(env.DUSK_ARTIFACTS_REPORT_EMAILS), adminEmails: emails(env.DUSK_ARTIFACTS_ADMIN_EMAILS),
    publicViewing: env.DUSK_ARTIFACTS_PUBLIC_VIEWING !== "0", linkEdit: env.DUSK_ARTIFACTS_LINK_EDIT === "1", moderation: env.DUSK_ARTIFACTS_MODERATION !== "0", autoHold: env.DUSK_ARTIFACTS_AUTO_HOLD === "1", staticDir, trustProxy: env.DUSK_TRUST_PROXY === "1", devSignIn, dev,
  };
}
