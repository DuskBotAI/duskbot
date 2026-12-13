import { createServer } from "node:http";
import type { Db } from "mongodb";
import { existsSync, readFileSync } from "node:fs";
import { createErrorReporter, reportProcessErrors } from "../../../electron/error-report.mjs";
import { createFsObjectStore, createS3ObjectStore } from "../../dashboard/server/pages/object-store.ts";
import { mailerFromEnv } from "../../dashboard/server/auth/mail.ts";
import { gracefulStop, listenWhenFree } from "../../dashboard/server/serve.ts";
import { createArtifactsApp, type ArtifactsApp } from "./app.ts";
import { OBJECT_MAX_BYTES } from "./artifacts/service.ts";
import { createAccountClient } from "./auth/account-client.ts";
import { configFromEnv } from "./config.ts";
import { createMemoryRepo } from "./db/memory.ts";
import { openMongoRepo } from "./db/mongo.ts";
import { createLive } from "./live/hocuspocus.ts";
import { memoryDocRepo, mongoDocRepo } from "./live/persistence.ts";
import type { CreateUsercontentHandler } from "./mounts.ts";
import { watchDocStores } from "./moderation/hooks.ts";
import { threadRunner } from "./moderation/runner.ts";
import { createMongoModerationStore } from "./moderation/store.ts";

const config = configFromEnv(process.env, { staticDir: decodeURIComponent(new URL("../web/dist", import.meta.url).pathname) });
const version = (JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { version: string }).version;
const environment = process.env.DUSK_ENVIRONMENT ?? (config.dev ? "development" : "production");
const reporter = createErrorReporter({ dsn: process.env.DUSK_ERROR_DSN, component: "server", release: version, environment });
reportProcessErrors(reporter);
const log = (line: string) => console.warn(line);

if (!config.mongo && !config.dev) throw new Error("MONGODB_URI is required off loopback (docs/mongodb.md).");
const repo = config.mongo ? await openMongoRepo(config.mongo) : createMemoryRepo();
console.log(`artifacts: store ${config.mongo ? `mongodb (${config.mongo.db})` : "memory (development)"}`);
const objects = config.store.kind === "s3" ? createS3ObjectStore({ ...config.store, maxBytes: OBJECT_MAX_BYTES }) : createFsObjectStore(config.store.dir);
console.log(`artifacts: objects ${config.store.kind}`);
const accounts = config.accountUrl && config.internalSecret ? createAccountClient({ accountUrl: config.accountUrl, secret: config.internalSecret }) : null;
if (!accounts) console.log("artifacts: no account service; sign-in is off");
// preview sends no mail: without a provider and a moderation inbox, reports and takedown notices are logged only
const mail = process.env.DUSK_MAIL_PROVIDER || config.reportEmails.length ? mailerFromEnv(process.env, { dev: config.dev }) : null;

let app: ArtifactsApp | null = null;
const live = createLive({
  verifyLiveToken: token => app!.verifyLiveToken(token),
  // a token minted before a share change, takedown or member removal must not outlive it
  currentRole: async grant => {
    const record = await repo.getArtifact(grant.artifactId);
    if (!record) return "none";
    const account = grant.accountId ? await repo.getAccount(grant.accountId) : null;
    return (await app!.service.roleOf(record, { accountId: grant.accountId, email: account?.email || null, kind: grant.accountId ? "person" : "anon", ipHash: "" })).role;
  },
  allowedOrigins: [config.publicUrl],
  repo: watchDocStores("db" in repo ? mongoDocRepo(repo.db as Db) : memoryDocRepo(), name => app?.moderation.docStored(name)),
  sink: { cutDocVersion: (id, version) => app!.service.cutDocVersion(id, version) },
  log,
});
let usercontent = null;
const usercontentModule = new URL("./usercontent.ts", import.meta.url);
if (config.dev && existsSync(usercontentModule)) {
  const { createUsercontentHandler } = await import(usercontentModule.href) as { createUsercontentHandler?: CreateUsercontentHandler };
  usercontent = createUsercontentHandler?.({ env: process.env, origin: config.usercontentOrigin, mode: config.usercontentMode }) ?? null;
}

const moderationStore = "db" in repo ? await createMongoModerationStore(repo.db as Db) : undefined;
app = createArtifactsApp({ config, repo, objects, docs: () => live.docStore, accounts, mail, usercontent, version, log, onError: error => reporter.capture(error),
  moderation: { store: moderationStore, runner: threadRunner() },
  live: { closeArtifact: id => live.closeArtifact(id), purgeArtifact: id => live.purgeArtifact(id), upgrade: (req, socket, head) => { if (!live.handleUpgrade(req, socket, head)) socket.destroy(); } } });
const server = createServer((req, res) => app!.handle(req, res));
server.on("upgrade", (req, socket, head) => app!.upgrade(req, socket, head));
app.moderation.start();
console.log(`artifacts: automatic check ${config.moderation ? `on, auto-hold ${config.autoHold ? "on" : "off"}` : "off (DUSK_ARTIFACTS_MODERATION=0)"}`);
const sweep = setInterval(() => void app!.sweep().catch(error => log(`sweep failed: ${(error as Error).message}`)), 60 * 60_000);
sweep.unref();

let stopping = false;
async function stop(why: string) {
  if (stopping) return;
  stopping = true;
  console.log(`artifacts service stopping (${why})`);
  clearInterval(sweep);
  await app?.moderation.close().catch(() => {});
  const how = await gracefulStop({ server, closeApp: () => void live.destroy(), closeDatabase: () => repo.close(), hardMs: 4_500, log });
  process.exit(how === "clean" ? 0 : 1);
}
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => void stop(signal));
await listenWhenFree(server, { port: config.port, host: config.host, log });
console.log(`artifacts service listening on http://${config.host}:${config.port} for ${config.publicUrl}`);
