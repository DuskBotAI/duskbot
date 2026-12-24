import { generateKeyPairSync, sign, randomBytes } from "node:crypto";
import { request, createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { inflateRawSync } from "node:zlib";
import { createMemoryObjectStore, type ObjectStore } from "../../dashboard/server/pages/object-store.ts";
import { createArtifactsApp, type AppOptions } from "./app.ts";
import type { AccountClient, AccountProfile } from "./auth/account-client.ts";
import { configFromEnv, type ArtifactsConfig } from "./config.ts";
import { createMemoryRepo } from "./db/memory.ts";
import type { ArtifactsRepo } from "./db/types.ts";
import { createMemoryDocStore } from "./doc-store.ts";
import { createLive, type GuestLimits } from "./live/hocuspocus.ts";
import { memoryDocRepo } from "./live/persistence.ts";

export const PUBLIC_URL = "http://artifacts.localhost:5410";

/** an Ed25519 key pair as the account service holds it, and a bot token minted with it */
export function botKeys(kid = "art-test") {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const x = String(publicKey.export({ format: "jwk" }).x);
  const mint = (payload: Record<string, unknown>) => {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `dusk_ar_${body}.${sign(null, Buffer.from(body), privateKey).toString("base64url")}`;
  };
  const token = (sub: string, extra: Record<string, unknown> = {}, nowMs = Date.now()) => {
    const iat = Math.floor(nowMs / 1000);
    return mint({ v: 1, sub, aud: "artifacts", scope: ["bot:write"], src: "desktop", iat, exp: iat + 3600, jti: randomBytes(8).toString("hex"), kid, ...extra });
  };
  return { kid, x, env: `${kid}:${x}`, mint, token, privateKey, publicKey };
}

export interface Fixture {
  url: string;
  repo: ArtifactsRepo;
  config: ArtifactsConfig;
  app: ReturnType<typeof createArtifactsApp>;
  keys: ReturnType<typeof botKeys>;
  clock: { now: number };
  closed: string[];
  purged: string[];
  mail: Array<{ to: string; subject: string; text: string }>;
  accounts: Map<string, AccountProfile | null>;
  /** while true, the account service is unreachable */
  accountsDown: { value: boolean };
  codes: Map<string, AccountProfile>;
  /** the dusk bot web sign-ins that have signed out */
  signedOut: Set<string>;
  /** the sign-up invites the account service was asked to send */
  invites: Array<{ email: string; from: string; title: string; artifactId: string }>;
  /** the in-process live documents service, when started with `live` */
  live: ReturnType<typeof createLive> | null;
  close(): Promise<void>;
}

/** `live`: docs go through the live documents service in this process instead of the in-memory doc store */
export async function startFixture(options: { repo?: ArtifactsRepo; objects?: ObjectStore; env?: Record<string, string>; live?: boolean; staticDir?: string; moderation?: AppOptions["moderation"];
  maxDocBytes?: number; guestLimits?: Partial<GuestLimits>; liveDebounceMs?: number; roomPeers?: number; snapshotEveryMs?: number } = {}): Promise<Fixture> {
  const keys = botKeys();
  const clock = { now: Date.now() };
  const config = configFromEnv({ HOME: "/nonexistent", DUSK_ARTIFACTS_PUBLIC_URL: PUBLIC_URL, DUSK_ARTIFACTS_SECRET: "s".repeat(40), DUSK_ARTIFACTS_INTERNAL_SECRET: "i".repeat(40),
    DUSK_ARTIFACTS_VERIFY_KEYS: keys.env, DUSK_ARTIFACTS_ADMIN_EMAILS: "admin@qa.dusk.test", DUSK_ARTIFACTS_REPORT_EMAILS: "mod@qa.dusk.test", DUSK_ARTIFACTS_DEV_SIGN_IN: "1",
    DUSK_ARTIFACTS_ACCOUNT_URL: "http://account.localhost:1", ...(options.staticDir ? { DUSK_ARTIFACTS_STATIC: options.staticDir } : {}), ...options.env });
  const repo = options.repo ?? createMemoryRepo();
  const closed: string[] = [];
  const purged: string[] = [];
  const mail: Fixture["mail"] = [];
  const accounts = new Map<string, AccountProfile | null>();
  const codes = new Map<string, AccountProfile>();
  const accountsDown = { value: false };
  const signedOut = new Set<string>();
  const invites: Fixture["invites"] = [];
  const client: AccountClient = {
    async redeem(code) { if (accountsDown.value) throw new Error("account service unreachable"); const found = codes.get(code) ?? null; codes.delete(code); return found; },
    async account(id, session) {
      if (accountsDown.value) throw new Error("account service unreachable");
      const found = accounts.get(id);
      if (!found) throw new Error("account service answered 404");
      return session && signedOut.has(session) ? { ...found, signedOut: true } : found;
    },
    async findByEmail(email) { if (accountsDown.value) throw new Error("account service unreachable"); return [...accounts.values()].find(item => item?.email === email) ?? null; },
    async sendInvite(input) {
      if (accountsDown.value) throw new Error("account service unreachable");
      if ([...accounts.values()].some(item => item?.email === input.email)) return "user";
      if (invites.filter(item => item.email === input.email).length >= 3) return "limited";
      invites.push(input);
      return "sent";
    },
  };
  let app: ReturnType<typeof createArtifactsApp> | null = null;
  const live = options.live ? createLive({ verifyLiveToken: token => app!.verifyLiveToken(token), currentRole: grant => app!.liveAccess(grant), clientKey: req => app!.liveClientKey(req),
    signedIn: req => app!.liveSignedIn(req), snapshotEveryMs: options.snapshotEveryMs, allowedOrigins: [PUBLIC_URL], repo: memoryDocRepo(), sink: { cutDocVersion: (id, version) => app!.service.cutDocVersion(id, version), latestVector: id => app!.service.latestVector(id) }, maxDocBytes: options.maxDocBytes ?? 64 * 1024,
    guestLimits: options.guestLimits, roomPeers: options.roomPeers, debounceMs: options.liveDebounceMs, maxDebounceMs: options.liveDebounceMs ? options.liveDebounceMs * 3 : undefined }) : null;
  app = createArtifactsApp({ config, repo, objects: options.objects ?? createMemoryObjectStore(), docs: sink => live?.docStore ?? createMemoryDocStore(() => sink), accounts: client, now: () => clock.now, log: () => {},
    mail: { async send(message) { mail.push(message); } }, moderation: { probeUsercontent: async () => ({ ok: true, status: 200 }), ...options.moderation }, live: { closeArtifact: id => { closed.push(id); live?.closeArtifact(id); }, ...(live ? { refreshArtifact: (id: string) => live.refreshArtifact(id) } : {}), purgeArtifact: async id => { purged.push(id); await live?.purgeArtifact(id); } } });
  const server: Server = createServer((req, res) => app!.handle(req, res));
  if (live) server.on("upgrade", (req, socket, head) => { if (!live.handleUpgrade(req, socket, head)) socket.destroy(); });
  await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { url, repo, config, app: app!, live, keys, clock, closed, purged, mail, accounts, accountsDown, codes, signedOut, invites, async close() { await live?.destroy(); server.closeAllConnections(); await new Promise(done => server.close(done)); } };
}

export interface Answer { status: number; headers: Record<string, string | string[] | undefined>; body: any; raw: Buffer }

/** One browser: a cookie jar, this site's Origin, and the CSRF value from sign-in. */
export function client(fixture: Fixture) {
  const jar = new Map<string, string>();
  let csrf = "";
  async function call(method: string, path: string, options: { body?: unknown; headers?: Record<string, string>; origin?: string | null; csrf?: string | null } = {}): Promise<Answer> {
    const headers: Record<string, string> = { host: "artifacts.localhost:5410", ...options.headers };
    if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    if (method !== "GET") {
      if (options.origin !== null) headers.origin = options.origin ?? PUBLIC_URL;
      if ((options.csrf ?? csrf) && options.csrf !== null) headers["x-dusk-art-csrf"] = options.csrf ?? csrf;
    }
    let data: Buffer | undefined;
    if (options.body !== undefined) { data = Buffer.from(JSON.stringify(options.body)); headers["content-type"] = "application/json"; }
    return new Promise((resolve, reject) => {
      const req = request(`${fixture.url}${path}`, { method, headers }, res => {
        const chunks: Buffer[] = [];
        res.on("data", chunk => chunks.push(chunk));
        res.on("end", () => {
          for (const cookie of [res.headers["set-cookie"] ?? []].flat()) {
            const [pair] = cookie.split(";");
            const at = pair!.indexOf("=");
            const name = pair!.slice(0, at), value = pair!.slice(at + 1);
            if (/Max-Age=0/.test(cookie)) jar.delete(name); else jar.set(name, value);
          }
          const raw = Buffer.concat(chunks);
          let body: unknown = null;
          try { body = JSON.parse(raw.toString("utf8")); } catch { body = raw.toString("utf8"); }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body, raw });
        });
      });
      req.on("error", reject);
      req.end(data);
    });
  }
  return {
    call, jar,
    async signIn(id: string, extra: { email?: string; name?: string; createdAt?: number; plan?: string } = {}) {
      const answer = await call("POST", "/auth/dev-sign-in", { body: { id, ...extra }, csrf: null });
      csrf = answer.body.csrf;
      return answer;
    },
    setCsrf(value: string) { csrf = value; },
    get csrf() { return csrf; },
  };
}

/** the files of a zip archive, read through its central directory */
export function unzip(data: Buffer): Map<string, Buffer> {
  const end = data.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = data.readUInt16LE(end + 10);
  let at = data.readUInt32LE(end + 16);
  const files = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    const size = data.readUInt32LE(at + 20), nameLength = data.readUInt16LE(at + 28), extra = data.readUInt16LE(at + 30), comment = data.readUInt16LE(at + 32);
    const offset = data.readUInt32LE(at + 42), name = data.subarray(at + 46, at + 46 + nameLength).toString();
    const start = offset + 30 + data.readUInt16LE(offset + 26) + data.readUInt16LE(offset + 28);
    files.set(name, inflateRawSync(data.subarray(start, start + size)));
    at += 46 + nameLength + extra + comment;
  }
  return files;
}

