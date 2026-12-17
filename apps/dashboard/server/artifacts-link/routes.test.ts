import { createPublicKey, verify } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { artifactsHomeHeaders } from "../../../../server/artifacts/access.ts";
import { ARTIFACT_TOKEN, ARTIFACT_TOKEN_REQUEST } from "../../../../shared/artifacts.ts";
import { generateEntitlementSigner, parseEntitlementSigner } from "../../../../shared/entitlement.ts";
import type { StoredCloud } from "../clouds/types.ts";
import { artifactInviteEmail, emailConfig } from "../email/templates.ts";
import { verifyBotToken } from "../../../artifacts/server/auth/tokens.ts";
import { createArtifactsLinkRoutes } from "./routes.ts";
import { INVITE_MAILS_PER_ADDRESS, SERVER_GRANTS_PER_ACCOUNT, artifactsLinkFromEnv, createArtifactsLink, type ArtifactsInviteMail } from "./service.ts";

const SECRET = "i".repeat(40), HOME_SECRET = "h".repeat(43), ART = "https://artifacts.test", ID = `a${"b".repeat(21)}`;
const signerEnv = generateEntitlementSigner("art-test").env;
const signer = parseEntitlementSigner(signerEnv);
const cloud = (over: Partial<StoredCloud> = {}) => ({ id: "cl_1", accountId: "acct-home", status: "ready", ended: false, suspended: null, destroyAt: null, bootstrapSecret: `plain.${HOME_SECRET}`, ...over }) as unknown as StoredCloud;

let server: Server | null = null;
const dirs: string[] = [];
const dataDir = () => { const dir = mkdtempSync(join(tmpdir(), "dusk-artifacts-link-")); dirs.push(dir); return dir; };
afterEach(async () => {
  await new Promise<void>((resolve) => server ? server.close(() => resolve()) : resolve()); server = null;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

async function setup(options: { off?: boolean; clouds?: Record<string, StoredCloud>; fetch?: typeof fetch; now?: () => number; dataDir?: string } = {}) {
  let clock = Date.now();
  const now = options.now ?? (() => clock);
  const mailed: ArtifactsInviteMail[] = [];
  const liveSessions = new Set(["acct-1:ses_web"]);
  const link = options.off ? null : createArtifactsLink({ url: ART, internalSecret: SECRET, signer, dataDir: options.dataDir ?? dataDir(), timer: false, clouds: { get: (id) => (options.clouds ?? { cl_1: cloud() })[id] ?? null },
    unseal: (v) => v.slice(6), account: (id) => id === "acct-1" ? { id, email: "sid@example.test", name: "Sid", avatarUrl: null, createdAt: 1_700_000_000_000 } : null, plan: () => "paid", now,
    accountByEmail: (email) => email === "sid@example.test" ? { id: "acct-1", email, name: "Sid", createdAt: 1_700_000_000_000 } : null, inviteMail: (message) => { mailed.push(message); },
    sessionLive: (id, accountId) => liveSessions.has(`${accountId}:${id}`),
    ...(options.fetch ? { fetch: options.fetch } : {}), log: () => {} });
  const routes = createArtifactsLinkRoutes(link, { pageBase: "/dashboard", pagesUrl: "https://dusk.test/dashboard",
    fromBearer: (req: IncomingMessage) => req.headers.authorization === `Bearer omc_${"o".repeat(43)}` ? { id: "acct-1" } as never : null,
    fromCookie: (req: IncomingMessage) => req.headers.cookie === "signed=in" ? { id: "acct-1" } as never : null,
    webSessionOf: (req: IncomingMessage) => req.headers.cookie === "signed=in" ? "ses_web" : null });
  server = createServer(async (req, res) => { if (!(await routes.handle(req, res, new URL(req.url!, "http://x")))) { res.writeHead(418); res.end(); } });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
  const go = (path: string, init: RequestInit = {}) => fetch(`${base}${path}`, { redirect: "manual", ...init });
  return { go, link: link!, mailed, liveSessions, tick: (ms: number) => { clock += ms; } };
}

const payloadOf = (token: string) => JSON.parse(Buffer.from(token.slice(8, token.indexOf(".")), "base64url").toString("utf8"));
const verifies = (token: string) => verify(null, Buffer.from(token.slice(8, token.indexOf("."))), createPublicKey(signer.privateKey), Buffer.from(token.slice(token.indexOf(".") + 1), "base64url"));

describe("artifacts link: bot tokens", () => {
  it("is off (404) without the three env names", async () => {
    expect(artifactsLinkFromEnv({ DUSK_ARTIFACTS_URL: ART, DUSK_ARTIFACTS_INTERNAL_SECRET: SECRET }, {} as never)).toBeNull();
    const f = await setup({ off: true });
    expect((await f.go("/api/cloud/desktop/services/artifacts", { method: "POST" })).status).toBe(404);
    expect((await f.go("/api/elsewhere")).status).toBe(418);
  });

  it("refuses a loose secret and a non-https address", () => {
    expect(() => artifactsLinkFromEnv({ DUSK_ARTIFACTS_URL: ART, DUSK_ARTIFACTS_INTERNAL_SECRET: "short", DUSK_ARTIFACTS_SIGNING_KEY: signerEnv }, {} as never)).toThrow();
    expect(artifactsLinkFromEnv({ DUSK_ARTIFACTS_URL: "http://artifacts.example", DUSK_ARTIFACTS_INTERNAL_SECRET: SECRET, DUSK_ARTIFACTS_SIGNING_KEY: signerEnv }, {} as never)).toBeNull();
  });

  it("gives a signed-in app a one-hour token for its own account, signed with the artifacts key", async () => {
    const f = await setup();
    const res = await f.go("/api/cloud/desktop/services/artifacts", { method: "POST", headers: { authorization: `Bearer omc_${"o".repeat(43)}` } });
    expect(res.status).toBe(200);
    const body = await res.json() as { cloudContractVersion: number; url: string; token: string; expiresAt: number };
    expect(body).toMatchObject({ cloudContractVersion: 1, url: ART });
    expect(body.token).toMatch(ARTIFACT_TOKEN);
    expect(verifies(body.token)).toBe(true);
    expect(verifyBotToken(body.token, [{ kid: "art-test", key: createPublicKey(signer.privateKey) }])).toMatchObject({ ok: true, payload: { sub: "acct-1" } });
    expect(verifyBotToken(body.token, [{ kid: "other", key: createPublicKey(signer.privateKey) }])).toEqual({ ok: false, reason: "unknown_kid" });
    const payload = payloadOf(body.token);
    // an app that does not declare share_artifact gets a token that cannot change sharing
    expect(payload).toMatchObject({ v: 1, kid: "art-test", sub: "acct-1", aud: "artifacts", scope: ["bot:write"], src: "desktop" });
    expect(payload.exp - payload.iat).toBe(3600);
    expect(body.expiresAt).toBe(payload.exp * 1000);
    expect((await f.go("/api/cloud/desktop/services/artifacts", { method: "POST", headers: { authorization: "Bearer omc_nope" } })).status).toBe(401);
  });

  it("adds bot:share only for a harness that declares share_artifact", async () => {
    const f = await setup();
    const desktop = await f.go("/api/cloud/desktop/services/artifacts", { method: "POST", headers: { authorization: `Bearer omc_${"o".repeat(43)}`, "content-type": "application/json" }, body: JSON.stringify(ARTIFACT_TOKEN_REQUEST) });
    expect(payloadOf((await desktop.json() as { token: string }).token).scope).toEqual(["bot:write", "bot:share"]);
    const garbled = await f.go("/api/cloud/desktop/services/artifacts", { method: "POST", headers: { authorization: `Bearer omc_${"o".repeat(43)}` }, body: "{not json" });
    expect(payloadOf((await garbled.json() as { token: string }).token).scope).toEqual(["bot:write"]);
    const body = JSON.stringify(ARTIFACT_TOKEN_REQUEST);
    const home = await f.go("/api/cloud/artifacts/token", { method: "POST", headers: artifactsHomeHeaders({ machineId: "cl_1", secret: HOME_SECRET }, body), body });
    expect(payloadOf((await home.json() as { token: string }).token)).toMatchObject({ sub: "acct-home", scope: ["bot:write", "bot:share"] });
    const old = await f.go("/api/cloud/artifacts/token", { method: "POST", headers: artifactsHomeHeaders({ machineId: "cl_1", secret: HOME_SECRET }, "{}"), body: "{}" });
    expect(payloadOf((await old.json() as { token: string }).token).scope).toEqual(["bot:write"]);
  });

  it("gives a Cloud home a token for its account only with a fresh signed request, never twice for one nonce", async () => {
    const f = await setup();
    const headers = artifactsHomeHeaders({ machineId: "cl_1", secret: HOME_SECRET }, "{}");
    const first = await f.go("/api/cloud/artifacts/token", { method: "POST", headers, body: "{}" });
    expect(first.status).toBe(200);
    expect(payloadOf((await first.json() as { token: string }).token)).toMatchObject({ sub: "acct-home", src: "cloud:cl_1" });
    expect((await f.go("/api/cloud/artifacts/token", { method: "POST", headers, body: "{}" })).status).toBe(401);
    const forged = artifactsHomeHeaders({ machineId: "cl_1", secret: "x".repeat(43) }, "{}");
    expect((await f.go("/api/cloud/artifacts/token", { method: "POST", headers: forged, body: "{}" })).status).toBe(401);
    const otherBody = artifactsHomeHeaders({ machineId: "cl_1", secret: HOME_SECRET }, "{}");
    expect((await f.go("/api/cloud/artifacts/token", { method: "POST", headers: otherBody, body: "{\"x\":1}" })).status).toBe(401);
  });

  it("refuses a suspended Cloud", async () => {
    const f = await setup({ clouds: { cl_1: cloud({ status: "suspended" as never }) } });
    const res = await f.go("/api/cloud/artifacts/token", { method: "POST", headers: artifactsHomeHeaders({ machineId: "cl_1", secret: HOME_SECRET }, "{}"), body: "{}" });
    expect(res.status).toBe(401);
  });
});

describe("artifacts link: web sign-in handoff", () => {
  const state = "s".repeat(24);

  it("sends a signed-out browser to sign in, coming back to the artifact", async () => {
    const f = await setup();
    const res = await f.go(`/v1/artifacts/handoff?state=${state}&next=/a/${ID}`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`https://dusk.test/dashboard/sign-in?next=${encodeURIComponent(`/artifacts?artifact=${ID}`)}`);
  });

  it("asked to switch, shows a signed-in browser its account on the sign-in page instead of minting a code", async () => {
    const f = await setup();
    const back = `https://dusk.test/dashboard/sign-in?next=${encodeURIComponent(`/artifacts?artifact=${ID}`)}`;
    const signedIn = await f.go(`/v1/artifacts/handoff?state=${state}&next=/a/${ID}&switch=1`, { headers: { cookie: "signed=in" } });
    expect(signedIn.status).toBe(302);
    expect(signedIn.headers.get("location")).toBe(`${back}&switch=1`);
    const signedOut = await f.go(`/v1/artifacts/handoff?state=${state}&next=/a/${ID}&switch=1`);
    expect(signedOut.headers.get("location")).toBe(back);
    expect((await f.go(`/v1/artifacts/handoff?state=${state}&next=//evil.test&switch=1`, { headers: { cookie: "signed=in" } })).status).toBe(400);
  });

  it("refuses a next that isn't an artifacts path, and a missing state", async () => {
    const f = await setup();
    expect((await f.go(`/v1/artifacts/handoff?state=${state}&next=//evil.test`)).status).toBe(400);
    expect((await f.go(`/v1/artifacts/handoff?state=${state}&next=https://evil.test`)).status).toBe(400);
    expect((await f.go(`/v1/artifacts/handoff?next=/`)).status).toBe(400);
  });

  it("gives a signed-in browser a single-use code bound to its state, redeemed only with the internal secret", async () => {
    const f = await setup();
    const res = await f.go(`/v1/artifacts/handoff?state=${state}&next=/`, { headers: { cookie: "signed=in" } });
    expect(res.status).toBe(302);
    const to = new URL(res.headers.get("location")!);
    expect(to.origin + to.pathname).toBe(`${ART}/auth/callback`);
    expect(to.searchParams.get("state")).toBe(state);
    const code = to.searchParams.get("code")!;
    const redeem = (secret: string, body: unknown) => f.go("/v1/internal/artifacts/redeem", { method: "POST", headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, body: JSON.stringify(body) });
    expect((await redeem("wrong", { code, state })).status).toBe(401);
    expect((await redeem(SECRET, { code, state: "t".repeat(24) })).status).toBe(410);
    // a code redeemed with no state at all is refused too, and is spent
    const bare = f.link.mintCode("acct-1", state)!;
    expect((await redeem(SECRET, { code: bare })).status).toBe(410);
    expect((await redeem(SECRET, { code: bare, state })).status).toBe(410);
    expect((await redeem(SECRET, { code: f.link.mintCode("acct-1", state)!, state })).status).toBe(200);
  });

  it("binds the code to the browser's web sign-in, and says when that sign-in has signed out", async () => {
    const f = await setup();
    const res = await f.go(`/v1/artifacts/handoff?state=${state}&next=/`, { headers: { cookie: "signed=in" } });
    const code = new URL(res.headers.get("location")!).searchParams.get("code")!;
    const redeemed = await f.go("/v1/internal/artifacts/redeem", { method: "POST", headers: { authorization: `Bearer ${SECRET}` }, body: JSON.stringify({ code, state }) });
    const accountOf = async (answer: Response) => ((await answer.json()) as { account: Record<string, unknown> }).account;
    expect(await accountOf(redeemed)).toMatchObject({ id: "acct-1", session: "ses_web" });
    const ask = async (query: string, auth = SECRET) => f.go(`/v1/internal/artifacts/accounts/acct-1${query}`, { headers: { authorization: `Bearer ${auth}` } });
    expect(await accountOf(await ask("?session=ses_web"))).not.toHaveProperty("signedOut");
    expect(await accountOf(await ask(""))).not.toHaveProperty("signedOut");
    f.liveSessions.delete("acct-1:ses_web");
    expect(await accountOf(await ask("?session=ses_web"))).toMatchObject({ id: "acct-1", signedOut: true });
    // another account's live sign-in id says nothing about this one
    f.liveSessions.add("acct-2:ses_web");
    expect((await accountOf(await ask("?session=ses_web"))).signedOut).toBe(true);
    expect((await ask("?session=ses_web", "wrong")).status).toBe(401);
  });

  it("redeems a code once, and not after a minute", async () => {
    const f = await setup();
    const fresh = () => f.link.mintCode("acct-1", state)!;
    const redeem = (code: string) => f.go("/v1/internal/artifacts/redeem", { method: "POST", headers: { authorization: `Bearer ${SECRET}` }, body: JSON.stringify({ code, state }) });
    const code = fresh();
    const ok = await redeem(code);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ account: { id: "acct-1", email: "sid@example.test", name: "Sid", createdAt: 1_700_000_000_000, plan: "paid" } });
    expect((await redeem(code)).status).toBe(410);
    const late = fresh();
    f.tick(61_000);
    expect((await redeem(late)).status).toBe(410);
  });

  it("lands an app's handoff on the artifacts sign-in for the artifact", async () => {
    const f = await setup();
    const res = await f.go(`/dashboard/artifacts?artifact=${ID}`);
    expect(res.headers.get("location")).toBe(`${ART}/auth/sign-in?next=${encodeURIComponent(`/a/${ID}`)}`);
    expect((await f.go("/dashboard/artifacts?artifact=../x")).headers.get("location")).toBe(`${ART}/auth/sign-in?next=%2F`);
  });

  it("answers an account re-check with the secret only", async () => {
    const f = await setup();
    expect((await f.go("/v1/internal/artifacts/accounts/acct-1", { headers: { authorization: `Bearer ${SECRET}` } })).status).toBe(200);
    expect((await f.go("/v1/internal/artifacts/accounts/acct-2", { headers: { authorization: `Bearer ${SECRET}` } })).status).toBe(404);
    expect((await f.go("/v1/internal/artifacts/accounts/acct-1")).status).toBe(401);
  });
});

describe("artifacts link: sharing with dusk bot accounts", () => {
  const post = (f: Awaited<ReturnType<typeof setup>>, path: string, body: unknown, auth = `Bearer ${SECRET}`) =>
    f.go(path, { method: "POST", headers: { authorization: auth, "content-type": "application/json" }, body: JSON.stringify(body) });

  it("says whether an address is an account, to the secret's holder only", async () => {
    const f = await setup();
    const user = await post(f, "/v1/internal/artifacts/lookup", { email: " Sid@Example.TEST " });
    expect(await user.json()).toEqual({ status: "user", account: { id: "acct-1", email: "sid@example.test", name: "Sid", createdAt: 1_700_000_000_000, plan: "paid" } });
    expect(await (await post(f, "/v1/internal/artifacts/lookup", { email: "new@example.test" })).json()).toEqual({ status: "not_a_user" });
    expect((await post(f, "/v1/internal/artifacts/lookup", { email: "not an address" })).status).toBe(400);
    expect((await post(f, "/v1/internal/artifacts/lookup", { email: "sid@example.test" }, "Bearer wrong")).status).toBe(401);
    expect((await f.go("/v1/internal/artifacts/lookup", { method: "POST", headers: { authorization: `Bearer ${SECRET}` }, body: "{" })).status).toBe(400);
  });

  it("sends the sign-up invite to an address without an account, a few a day at most, and none to an account", async () => {
    const f = await setup();
    const invite = (email: string, auth?: string) => post(f, "/v1/internal/artifacts/invites", { email, from: "Sid **R**", title: "Plan", artifactId: ID }, auth);
    expect((await invite("new@qa.dusk.test", "Bearer wrong")).status).toBe(401);
    expect(f.mailed).toEqual([]);
    expect(await (await invite("New@QA.dusk.test")).json()).toEqual({ status: "sent" });
    expect(f.mailed).toEqual([{ to: "new@qa.dusk.test", from: "Sid **R**", title: "Plan", artifactId: ID }]);
    for (let i = 1; i < INVITE_MAILS_PER_ADDRESS; i++) await invite("new@qa.dusk.test");
    expect(await (await invite("new@qa.dusk.test")).json()).toEqual({ status: "limited" });
    expect(f.mailed).toHaveLength(INVITE_MAILS_PER_ADDRESS);
    f.tick(86_400_001);
    expect(await (await invite("new@qa.dusk.test")).json()).toEqual({ status: "sent" });
    expect(await (await invite("sid@example.test")).json()).toEqual({ status: "user" });
    expect((await post(f, "/v1/internal/artifacts/invites", { email: "x@qa.dusk.test", from: "Sid", title: "Plan", artifactId: "../x" })).status).toBe(400);
    expect(f.mailed).toHaveLength(INVITE_MAILS_PER_ADDRESS + 1);
  });

  it("keeps each address's invite count across a restart", () => {
    const dir = dataDir(), sent: ArtifactsInviteMail[] = [];
    const start = () => createArtifactsLink({ url: ART, internalSecret: SECRET, signer, dataDir: dir, timer: false, clouds: { get: () => null }, unseal: (v) => v,
      account: () => null, accountByEmail: () => null, inviteMail: (message) => { sent.push(message); }, log: () => {} });
    const invite = (link: ReturnType<typeof start>) => link.sendInvite(SECRET, { email: "new@qa.dusk.test", from: "Sid", title: "Plan", artifactId: ID });
    const before = start();
    for (let i = 0; i < INVITE_MAILS_PER_ADDRESS; i++) expect(invite(before)).toEqual({ status: "sent" });
    before.close();
    const after = start();
    expect(invite(after)).toEqual({ status: "limited" });
    expect(after.sendInvite(SECRET, { email: "other@qa.dusk.test", from: "Sid", title: "Plan", artifactId: ID })).toEqual({ status: "sent" });
    after.close();
    expect(sent).toHaveLength(INVITE_MAILS_PER_ADDRESS + 1);
  });

  it("renders the invite email with the owner's words as plain text and the sign-up link", () => {
    const email = artifactInviteEmail(emailConfig({}, { publicUrl: "https://preview.dusk.bot", pageBase: "/dashboard" }),
      { from: "Sid **<b>R</b>**", title: "Launch [plan](https://evil.test)", link: "https://preview.dusk.bot/dashboard/sign-in?next=%2Fartifacts%3Fartifact%3Dabc" });
    expect(email.subject).toBe('Sid bR/b shared "Launch" with you on dusk bot');
    expect(email.html).toContain('href="https://preview.dusk.bot/dashboard/sign-in?next=%2Fartifacts%3Fartifact%3Dabc"');
    expect(email.html).not.toContain("<b>R</b>");
    expect(email.transactional).toBe(true);
  });
});

describe("artifacts link: self-hosted servers", () => {
  const APP = { authorization: `Bearer omc_${"o".repeat(43)}`, "content-type": "application/json" };
  const linkServer = (f: Awaited<ReturnType<typeof setup>>, server = "srv_0123456789abcdef", headers: Record<string, string> = APP) =>
    f.go("/api/cloud/desktop/services/artifacts/server", { method: "POST", headers, body: JSON.stringify({ server, name: "My VPS" }) });
  const mint = (f: Awaited<ReturnType<typeof setup>>, grant: string) =>
    f.go("/api/cloud/artifacts/server-token", { method: "POST", headers: { authorization: `Bearer ${grant}`, "content-type": "application/json" }, body: JSON.stringify(ARTIFACT_TOKEN_REQUEST) });

  it("gives a signed-in app a grant for its server, which the server trades for its own account's token", async () => {
    const f = await setup();
    const res = await linkServer(f);
    expect(res.status).toBe(200);
    const body = await res.json() as { cloudContractVersion: number; grant: string; account: string };
    expect(body).toMatchObject({ cloudContractVersion: 1, account: "acct-1" });
    expect(body.grant).toMatch(/^dusk_ag_[A-Za-z0-9_-]{43}$/);
    const token = await mint(f, body.grant);
    expect(token.status).toBe(200);
    const answer = await token.json() as { url: string; token: string };
    expect(answer.url).toBe(ART);
    expect(verifyBotToken(answer.token, [{ kid: "art-test", key: createPublicKey(signer.privateKey) }])).toMatchObject({ ok: true, payload: { sub: "acct-1" } });
    expect(payloadOf(answer.token)).toMatchObject({ scope: ["bot:write", "bot:share"], src: expect.stringMatching(/^server:sg_/) });
  });

  it("refuses without the app's sign-in, a bad server key, and a grant it does not hold", async () => {
    const f = await setup();
    expect((await linkServer(f, "srv_0123456789abcdef", { "content-type": "application/json" })).status).toBe(401);
    expect((await linkServer(f, "short")).status).toBe(400);
    expect((await mint(f, `dusk_ag_${"x".repeat(43)}`)).status).toBe(401);
    expect((await mint(f, "not-a-grant")).status).toBe(401);
  });

  it("linking the same server again replaces its grant; each account keeps its newest servers", async () => {
    const f = await setup();
    const first = (await (await linkServer(f)).json() as { grant: string }).grant;
    const second = (await (await linkServer(f)).json() as { grant: string }).grant;
    expect((await mint(f, first)).status).toBe(401);
    expect((await mint(f, second)).status).toBe(200);
    const grants: string[] = [];
    for (let i = 0; i < SERVER_GRANTS_PER_ACCOUNT + 2; i++) {
      f.tick(1000);
      grants.push((await (await linkServer(f, `srv_more_${String(i).padStart(8, "0")}`)).json() as { grant: string }).grant);
    }
    expect((await mint(f, grants.at(-1)!)).status).toBe(200);
    expect((await mint(f, grants[0]!)).status).toBe(401);
  });

  it("a deleted account's servers lose their grants", async () => {
    const f = await setup();
    const grant = (await (await linkServer(f)).json() as { grant: string }).grant;
    await f.link.accountDeleted("acct-1");
    expect((await mint(f, grant)).status).toBe(401);
  });

  it("keeps the grants across a restart, as digests only", async () => {
    const dir = dataDir();
    const f = await setup({ dataDir: dir });
    const grant = (await (await linkServer(f)).json() as { grant: string }).grant;
    f.link.close();
    const { readFileSync } = await import("node:fs");
    expect(readFileSync(join(dir, "artifacts-servers.json"), "utf8")).not.toContain(grant.slice(8));
    await new Promise<void>((resolve) => server ? server.close(() => resolve()) : resolve()); server = null;
    const again = await setup({ dataDir: dir });
    expect((await mint(again, grant)).status).toBe(200);
  });
});

describe("artifacts link: account deletion", () => {
  const recorder = (answers: Array<number | "down">) => {
    const calls: Array<{ url: string; auth: string | null }> = [];
    const fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, auth: new Headers(init.headers).get("authorization") });
      const next = answers.shift() ?? 200;
      if (next === "down") throw new Error("connection refused");
      return new Response("{}", { status: next });
    }) as never;
    return { calls, fetch };
  };

  it("tells the artifacts service with the secret and forgets the notice once it confirms", async () => {
    const r = recorder([200]);
    const f = await setup({ fetch: r.fetch });
    expect(await f.link.accountDeleted("acct-1")).toBe(true);
    expect(r.calls).toEqual([{ url: `${ART}/v1/internal/accounts/acct-1/deleted`, auth: `Bearer ${SECRET}` }]);
    expect(f.link.pendingDeletions()).toEqual([]);
  });

  it("keeps a notice the service didn't take through a restart, and sends it when the new process starts", async () => {
    const dir = dataDir();
    let clock = Date.now();
    const first = recorder(["down"]);
    const before = createArtifactsLink({ url: ART, internalSecret: SECRET, signer, dataDir: dir, timer: false, clouds: { get: () => null }, unseal: (v) => v,
      account: () => null, fetch: first.fetch, now: () => clock, log: () => {} });
    expect(await before.accountDeleted("acct-gone")).toBe(false);
    expect(before.pendingDeletions()).toMatchObject([{ accountId: "acct-gone", tries: 1 }]);
    before.close();

    clock += 120_000;
    const second = recorder([503, 200]);
    const after = createArtifactsLink({ url: ART, internalSecret: SECRET, signer, dataDir: dir, timer: false, clouds: { get: () => null }, unseal: (v) => v,
      account: () => null, fetch: second.fetch, now: () => clock, log: () => {} });
    expect(after.pendingDeletions()).toMatchObject([{ accountId: "acct-gone" }]);
    await after.retryDue();
    expect(after.pendingDeletions()).toMatchObject([{ accountId: "acct-gone", tries: 2 }]);
    await after.retryDue();
    expect(second.calls).toHaveLength(1);
    clock += 3_600_000;
    await after.retryDue();
    expect(second.calls).toHaveLength(2);
    expect(after.pendingDeletions()).toEqual([]);
    after.close();
  });

  it("drops a notice the service refuses outright, and never queues one account twice", async () => {
    const r = recorder(["down", 400]);
    const f = await setup({ fetch: r.fetch });
    await f.link.accountDeleted("acct-1");
    await f.link.accountDeleted("acct-1");
    expect(f.link.pendingDeletions()).toHaveLength(0);
    expect(r.calls).toHaveLength(2);
  });
});

describe("artifacts link: health", () => {
  it("reads the artifacts service's health with the secret, and a service that fails or does not answer is unhealthy", async () => {
    const calls: Array<{ url: string; auth: string | null }> = [];
    const answers: Array<Response | "down"> = [
      new Response(JSON.stringify({ ok: false, problems: ["scanner_stuck: the oldest due scan has waited 20 min"], queue: { pending: 3, overdue: 3, oldestOverdueMs: 1_200_000, dead: 0 } }), { status: 200 }),
      new Response("nope", { status: 401 }), "down"];
    const f = await setup({ fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, auth: new Headers(init.headers).get("authorization") });
      const next = answers.shift()!;
      if (next === "down") throw new Error("connection refused");
      return next;
    }) as never });
    expect(await f.link.moderationHealth()).toMatchObject({ ok: false, problems: ["scanner_stuck: the oldest due scan has waited 20 min"], queue: { pending: 3 } });
    expect(calls[0]).toEqual({ url: `${ART}/v1/internal/moderation/health`, auth: `Bearer ${SECRET}` });
    expect(await f.link.moderationHealth()).toEqual({ ok: false, problems: ["artifacts: the service answered 401"] });
    expect(await f.link.moderationHealth()).toEqual({ ok: false, problems: ["artifacts: the service did not answer"] });
  });
});
