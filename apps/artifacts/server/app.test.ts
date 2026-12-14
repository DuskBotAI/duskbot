import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider";
import { MongoClient } from "mongodb";
import WebSocket from "ws";
import * as Y from "yjs";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { ARTIFACT_ID } from "../../../shared/artifacts.ts";
import { newArtifactId } from "./artifacts/service.ts";
import { createMemoryRepo } from "./db/memory.ts";
import { openMongoRepo } from "./db/mongo.ts";
import type { ArtifactsRepo } from "./db/types.ts";
import { SHELL_ROBOTS_TXT, shellCsp } from "./security/headers.ts";
import { client, startFixture, unzip, type Fixture, PUBLIC_URL } from "./test-harness.ts";
import { RATE_LIMITS } from "./rate.ts";

const DAY = 86_400_000;
const HTML = "<!doctype html><h1>One</h1>";
// needs a MongoDB whose user may drop DUSK_TEST_MONGODB_DB (default dusk_artifacts_test)
const mongoUri = process.env.DUSK_TEST_MONGODB_URI;
const mongoDb = process.env.DUSK_TEST_MONGODB_DB || "dusk_artifacts_test";
let mongo: MongoClient | null = null;
afterAll(async () => { await mongo?.close(); });

const stores: Array<[string, () => Promise<ArtifactsRepo>]> = [["memory", async () => createMemoryRepo()]];
if (mongoUri) stores.push(["mongodb", async () => {
  mongo ??= await new MongoClient(mongoUri).connect();
  await mongo.db(mongoDb).dropDatabase();
  return openMongoRepo({ uri: mongoUri, db: mongoDb, client: mongo });
}]);

describe("artifact ids", () => {
  it("are an a and 21 base36 characters, a valid DNS label", () => {
    const ids = new Set(Array.from({ length: 2000 }, newArtifactId));
    expect(ids.size).toBe(2000);
    for (const id of ids) expect(id).toMatch(ARTIFACT_ID);
  });
});

describe("shell headers", () => {
  it("frames only the user-content origin, allows no inline script and is never framed", () => {
    expect(shellCsp({ publicUrl: "https://artifacts.dusk.bot", usercontentOrigin: "https://usercontent.dusk.bot" })).toBe(
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://dusk.bot https://lh3.googleusercontent.com; font-src 'self'; "
      + "connect-src 'self' wss://artifacts.dusk.bot; frame-src https://usercontent.dusk.bot; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; "
      + "form-action 'self' https://dusk.bot; frame-ancestors 'none'; upgrade-insecure-requests");
  });
});

describe.each(stores)("the artifacts service on %s", (_name, makeRepo) => {
  let f: Fixture;
  beforeEach(async () => { f = await startFixture({ repo: await makeRepo(), env: { DUSK_TRUST_PROXY: "1" } }); });
  afterEach(async () => { await f.close(); });

  async function owner(id = "acct_owner", extra: Parameters<ReturnType<typeof client>["signIn"]>[1] = {}) {
    const person = client(f);
    await person.signIn(id, { email: `${id}@qa.dusk.test`, name: id, ...extra });
    return person;
  }
  async function makeApp(person: ReturnType<typeof client>, content = HTML) {
    const made = await person.call("POST", "/v1/artifacts", { body: { title: "Site", kind: "app", format: "html", content } });
    expect(made.status).toBe(201);
    return made.body.artifact.id as string;
  }

  it("answers health and robots without a session, and marks every response noindex", async () => {
    const anon = client(f);
    const health = await anon.call("GET", "/v1/health");
    expect(health.body).toMatchObject({ ok: true });
    const robots = await anon.call("GET", "/robots.txt");
    expect(robots.body).toBe(SHELL_ROBOTS_TXT);
    expect(robots.headers["x-robots-tag"]).toBe("noindex, nofollow, noarchive");
    expect((await anon.call("GET", "/v1/me")).body).toEqual({ account: null });
  });

  it("creates, versions, refuses a stale save with 409, and restores by copying forward", async () => {
    const person = await owner();
    const id = await makeApp(person);
    const one = await person.call("GET", `/v1/artifacts/${id}`);
    expect(one.body).toMatchObject({ version: { n: 1, via: "editor", author: { name: "acct_owner" } }, content: HTML, artifact: { id, head: 1, role: "owner", share: { level: "private" }, owner: { name: "acct_owner" } } });
    expect(one.body.viewer.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const v2 = await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "<h1>Two</h1>", baseVersion: 1, note: "second" } });
    expect(v2.status).toBe(201);
    expect(v2.body.version).toMatchObject({ n: 2, note: "second" });
    const stale = await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "<h1>Lost</h1>", baseVersion: 1 } });
    expect(stale.status).toBe(409);
    expect(stale.body).toMatchObject({ error: "conflict", head: 2 });
    const restored = await person.call("POST", `/v1/artifacts/${id}/versions/1/restore`);
    expect(restored.body.version).toMatchObject({ n: 3, via: "restore", note: "Restored v1" });
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.content).toBe(HTML);
    const versions = await person.call("GET", `/v1/artifacts/${id}/versions`);
    expect(versions.body.versions.map((item: { n: number; via: string }) => [item.n, item.via])).toEqual([[3, "restore"], [2, "editor"], [1, "editor"]]);
    expect(versions.body.versions[1].note).toBe("second");
    expect((await person.call("GET", `/v1/artifacts/${id}/versions/2`)).body.content).toBe("<h1>Two</h1>");
  });

  it("two saves on the same base never both win", async () => {
    const person = await owner();
    const id = await makeApp(person);
    const results = await Promise.all([1, 2, 3, 4].map(i => person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: `<p>${i}</p>`, baseVersion: 1 } })));
    expect(results.filter(item => item.status === 201)).toHaveLength(1);
    expect(results.filter(item => item.status === 409)).toHaveLength(3);
  });

  it("refuses JSX that cannot compile, with the line, and oversize source", async () => {
    const person = await owner();
    const bad = await person.call("POST", "/v1/artifacts", { body: { kind: "app", format: "jsx", content: "export default function A() {\n  return <div>\n}" } });
    expect(bad.status).toBe(422);
    expect(bad.body.message).toMatch(/^jsx: line \d+/);
    const big = await person.call("POST", "/v1/artifacts", { body: { kind: "app", format: "html", content: "x".repeat(2 * 1024 * 1024 + 1) } });
    expect(big.status).toBe(413);
  });

  it("needs this site's Origin, JSON and the CSRF header on every cookie mutation", async () => {
    const person = await owner();
    expect((await person.call("POST", "/v1/artifacts", { body: { kind: "doc" }, origin: "https://evil.test" })).status).toBe(403);
    expect((await person.call("POST", "/v1/artifacts", { body: { kind: "doc" }, csrf: null })).body.error).toBe("csrf");
    expect((await person.call("POST", "/v1/artifacts", { body: { kind: "doc" }, csrf: "x".repeat(43) })).body.error).toBe("csrf");
    expect((await client(f).call("POST", "/v1/artifacts", { body: { kind: "doc" } })).status).toBe(401);
  });

  it("an anonymous read is 404 when private, 200 with a link, and 404 again after going private", async () => {
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    const anon = client(f);
    expect((await anon.call("GET", `/v1/artifacts/${id}`)).status).toBe(404);
    expect((await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link" } })).status).toBe(200);
    const open = await anon.call("GET", `/v1/artifacts/${id}`);
    expect(open.status).toBe(200);
    expect(open.body.artifact).toMatchObject({ role: "viewer", owner: null, viewCount: 0 });
    expect(open.body.viewer.id).toBeNull();
    f.closed.length = 0;
    await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "private" } });
    expect(f.closed).toContain(id);
    expect((await anon.call("GET", `/v1/artifacts/${id}`)).status).toBe(404);
  });

  it("opens link and public sharing only for accounts at least a day old, and never to bots", async () => {
    const young = await owner("acct_young", { createdAt: Date.now() - 3_600_000 });
    const id = await makeApp(young);
    const refused = await young.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "public" } });
    expect(refused.status).toBe(403);
    expect(refused.body.error).toBe("share_gate");
    expect(refused.body.until).toBeGreaterThan(Date.now());
    expect((await young.call("GET", "/v1/me")).body.shareGate.until).toBeGreaterThan(Date.now());
    expect((await young.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "invited" } })).status).toBe(200);
    const bot = await client(f).call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "public" }, headers: { authorization: `Bearer ${f.keys.token("acct_young")}` } });
    expect(bot.status).toBe(401);
  });

  const known = (id: string, name = id, email = `${id.replace(/^acct_/, "")}@qa.dusk.test`) => f.accounts.set(id, { id, name, email, createdAt: Date.now() - 7 * DAY, plan: "free" });

  it("invites a dusk bot account by email, and once they accept it opens the artifact under shared", async () => {
    known("acct_friend", "Friend");
    const person = await owner();
    const id = await makeApp(person);
    const invited = await person.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "Friend@qa.dusk.test", role: "editor" } });
    expect(invited.status).toBe(201);
    expect(invited.body).toMatchObject({ status: "added", member: { email: "friend@qa.dusk.test", role: "editor", accepted: false, name: "Friend" } });
    expect(invited.body.members).toEqual([expect.objectContaining({ email: "friend@qa.dusk.test", role: "editor", accepted: false })]);
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.artifact.share.level).toBe("invited");
    expect(f.invites).toEqual([]);
    const friend = client(f);
    await friend.signIn("acct_friend", { email: "friend@qa.dusk.test", name: "Friend" });
    expect((await friend.call("GET", `/v1/artifacts/${id}`)).status).toBe(404);
    expect((await friend.call("GET", "/v1/artifacts?tab=all")).body.artifacts).toEqual([]);
    expect((await friend.call("GET", "/v1/artifact-invites")).body.invites).toEqual([
      expect.objectContaining({ id, title: "Site", kind: "app", role: "editor", owner: { name: "acct_owner" }, invitedBy: { name: "acct_owner" } })]);
    expect((await friend.call("POST", `/v1/artifacts/${id}/invite/accept`, { body: {} })).body.artifact).toMatchObject({ id, role: "editor" });
    expect((await friend.call("GET", "/v1/artifact-invites")).body.invites).toEqual([]);
    expect((await person.call("GET", `/v1/artifacts/${id}/members`)).body.members[0]).toMatchObject({ accepted: true, name: "Friend" });
    const shared = await friend.call("GET", "/v1/artifacts?tab=shared");
    expect(shared.body.artifacts.map((item: { id: string }) => item.id)).toEqual([id]);
    const read = await friend.call("GET", `/v1/artifacts/${id}`);
    expect(read.body.artifact).toMatchObject({ role: "editor", owner: { name: "acct_owner" } });
    expect((await friend.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "<p>by friend</p>", baseVersion: 1 } })).status).toBe(201);
    expect((await friend.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "invited" } })).status).toBe(403);
    await person.call("PATCH", `/v1/artifacts/${id}/members/${encodeURIComponent("friend@qa.dusk.test")}`, { body: { role: "viewer" } });
    expect((await friend.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "<p>no</p>", baseVersion: 2 } })).status).toBe(403);
    await person.call("DELETE", `/v1/artifacts/${id}/members/${encodeURIComponent("friend@qa.dusk.test")}`);
    expect((await friend.call("GET", `/v1/artifacts/${id}`)).status).toBe(404);
  });

  it("adds nobody for an address with no dusk bot account, and the sign-up invite keeps a place its sign-up claims", async () => {
    const person = await owner();
    const id = await makeApp(person);
    const refused = await person.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "Stranger@qa.dusk.test", role: "commenter" } });
    expect(refused.status).toBe(200);
    expect(refused.body).toEqual({ status: "not_a_user", email: "stranger@qa.dusk.test" });
    expect(await f.repo.listMembers(id)).toEqual([]);
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.artifact.share.level).toBe("private");

    const invited = await person.call("POST", `/v1/artifacts/${id}/members/invite`, { body: { email: "stranger@qa.dusk.test", role: "commenter" } });
    expect(invited.status).toBe(201);
    expect(invited.body).toMatchObject({ status: "invited", mailed: true, member: { email: "stranger@qa.dusk.test", role: "commenter", accepted: false } });
    expect(f.invites).toEqual([{ email: "stranger@qa.dusk.test", from: "acct_owner", title: "Site", artifactId: id }]);
    // a second press within the week keeps the place and sends nothing
    const again = await person.call("POST", `/v1/artifacts/${id}/members/invite`, { body: { email: "stranger@qa.dusk.test", role: "viewer" } });
    expect(again.body).toMatchObject({ status: "invited", mailed: false, member: { role: "viewer" } });
    expect(f.invites).toHaveLength(1);
    const stranger = client(f);
    expect((await stranger.call("GET", `/v1/artifacts/${id}`)).status).toBe(404);

    known("acct_stranger", "Stranger");
    await stranger.signIn("acct_stranger", { email: "stranger@qa.dusk.test", name: "Stranger" });
    expect((await stranger.call("GET", "/v1/artifacts?tab=shared")).body.artifacts).toEqual([]);
    expect((await stranger.call("POST", `/v1/artifacts/${id}/invite/accept`, { body: {} })).status).toBe(200);
    expect((await stranger.call("GET", "/v1/artifacts?tab=shared")).body.artifacts.map((item: { id: string }) => item.id)).toEqual([id]);
    expect((await stranger.call("GET", `/v1/artifacts/${id}`)).body.artifact.role).toBe("viewer");
    // once they have an account, the invite route adds them like any account
    const later = await person.call("POST", `/v1/artifacts/${id}/members/invite`, { body: { email: "stranger@qa.dusk.test", role: "editor" } });
    expect(later.body).toMatchObject({ status: "added", member: { role: "editor", accepted: true } });
    expect(f.invites).toHaveLength(1);
  });

  it("sends sign-up invites only from accounts a day old, and at most ten a day, counted in the store", async () => {
    const young = await owner("acct_young", { createdAt: Date.now() - 3_600_000 });
    const youngApp = await makeApp(young);
    const gated = await young.call("POST", `/v1/artifacts/${youngApp}/members/invite`, { body: { email: "stranger@qa.dusk.test" } });
    expect(gated.status).toBe(403);
    expect(gated.body.error).toBe("share_gate");
    expect(gated.body.until).toBeGreaterThan(Date.now());
    expect(f.invites).toEqual([]);
    expect(await f.repo.listMembers(youngApp)).toEqual([]);
    // an address that has an account is added at once, whatever the account's age
    known("acct_friend", "Friend");
    expect((await young.call("POST", `/v1/artifacts/${youngApp}/members/invite`, { body: { email: "friend@qa.dusk.test" } })).body.status).toBe("added");

    const person = await owner();
    const id = await makeApp(person);
    const invite = (email: string) => person.call("POST", `/v1/artifacts/${id}/members/invite`, { body: { email } });
    for (let i = 0; i < 10; i++) expect((await invite(`s${i}@qa.dusk.test`)).status).toBe(201);
    const capped = await invite("s10@qa.dusk.test");
    expect(capped.status).toBe(429);
    expect(capped.body.message).toContain("10 invite emails a day");
    expect(f.invites).toHaveLength(10);
    expect((await f.repo.listMembers(id)).map(item => item.email)).not.toContain("s10@qa.dusk.test");
    // a later press for an address already mailed this week sends nothing and so is not capped
    expect((await invite("s0@qa.dusk.test")).body).toMatchObject({ status: "invited", mailed: false });
    // the count lives in the store, so a new process on it still refuses
    expect(await f.repo.claimUsage("acct_owner", new Date(f.clock.now).toISOString().slice(0, 10), "signupMails", 10)).toBe(false);
    known("acct_owner", "acct_owner", "acct_owner@qa.dusk.test");
    f.clock.now += DAY;
    expect((await invite("s10@qa.dusk.test")).body).toMatchObject({ status: "invited", mailed: true });
  });

  it("lets only the owner and editors look an address up, rate-limited, and only the owner invite", async () => {
    known("acct_friend", "Friend");
    known("acct_ed", "Ed");
    known("acct_vee", "Vee");
    const person = await owner();
    const id = await makeApp(person);
    const look = (who: ReturnType<typeof client>, email: string) => who.call("POST", `/v1/artifacts/${id}/members/lookup`, { body: { email } });
    expect((await look(person, "friend@qa.dusk.test")).body).toEqual({ status: "user", name: "Friend" });
    expect((await look(person, "nobody@qa.dusk.test")).body).toEqual({ status: "not_a_user" });
    expect((await look(person, "not an address")).status).toBe(400);
    await person.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "ed@qa.dusk.test", role: "editor" } });
    await person.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "vee@qa.dusk.test", role: "viewer" } });
    const ed = await owner("acct_ed", { email: "ed@qa.dusk.test" }), vee = await owner("acct_vee", { email: "vee@qa.dusk.test" }), outsider = await owner("acct_out");
    for (const who of [ed, vee]) expect((await who.call("POST", `/v1/artifacts/${id}/invite/accept`, { body: {} })).status).toBe(200);
    expect((await look(ed, "friend@qa.dusk.test")).body.status).toBe("user");
    expect((await look(vee, "friend@qa.dusk.test")).status).toBe(403);
    expect((await look(outsider, "friend@qa.dusk.test")).status).toBe(404);
    expect((await client(f).call("POST", `/v1/artifacts/${id}/members/lookup`, { body: { email: "friend@qa.dusk.test" } })).status).toBeGreaterThanOrEqual(401);
    expect((await ed.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "friend@qa.dusk.test" } })).status).toBe(403);
    expect((await ed.call("POST", `/v1/artifacts/${id}/members/invite`, { body: { email: "x@qa.dusk.test" } })).status).toBe(403);
    // inviting looks up too, so it shares the limit
    let last = 0;
    for (let i = 0; i < 60; i++) last = (await look(person, `n${i}@qa.dusk.test`)).status;
    expect(last).toBe(429);
    expect((await person.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "friend@qa.dusk.test" } })).status).toBe(429);
  });

  it("keeps rate limits in the store, so a restarted service still refuses", async () => {
    known("acct_friend", "Friend");
    const person = await owner();
    const id = await makeApp(person);
    const look = (who: ReturnType<typeof client>) => who.call("POST", `/v1/artifacts/${id}/members/lookup`, { body: { email: "friend@qa.dusk.test" } });
    for (let i = 0; i < 60; i++) expect((await look(person)).status).toBe(200);
    expect((await look(person)).status).toBe(429);
    const restarted = await startFixture({ repo: f.repo, env: { DUSK_TRUST_PROXY: "1" } });
    try {
      const again = client(restarted);
      await again.signIn("acct_owner", { email: "acct_owner@qa.dusk.test", name: "acct_owner" });
      restarted.accounts.set("acct_friend", f.accounts.get("acct_friend")!);
      // the first hit after a restart goes by memory while the store answers; from then on the store's count holds
      expect((await look(again)).status).toBe(200);
      expect((await look(again)).status).toBe(429);
    } finally { await restarted.close(); }
  });

  it("adds nobody and says so plainly while the account service cannot answer", async () => {
    known("acct_friend", "Friend");
    const person = await owner();
    const id = await makeApp(person);
    f.accountsDown.value = true;
    const down = await person.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "friend@qa.dusk.test" } });
    expect(down.status).toBe(503);
    expect(down.body.message).toBe("Couldn't check that address right now. Try again in a moment.");
    expect(await f.repo.listMembers(id)).toEqual([]);
  });

  it("keeps link and public sharing read-only", async () => {
    const person = await owner();
    const id = await makeApp(person);
    expect((await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link", linkRole: "comment" } })).status).toBe(400);
    expect((await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link" } })).body.share).toMatchObject({ level: "link", linkRole: "view" });
    const visitor = await owner("acct_visitor");
    expect((await visitor.call("GET", `/v1/artifacts/${id}`)).body.artifact.role).toBe("viewer");
    expect((await visitor.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "<p>x</p>", baseVersion: 1 } })).status).toBe(403);
  });

  it("moves to the trash, comes back, and is purged with its content after 30 days", async () => {
    const person = await owner();
    const id = await makeApp(person);
    await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "<p>2</p>", baseVersion: 1 } });
    expect((await person.call("DELETE", `/v1/artifacts/${id}`)).body.artifact.state).toBe("trashed");
    expect((await person.call("GET", "/v1/artifacts?tab=trash")).body.artifacts).toHaveLength(1);
    expect((await person.call("GET", "/v1/artifacts?tab=mine")).body.artifacts).toHaveLength(0);
    expect((await person.call("PATCH", `/v1/artifacts/${id}`, { body: { trashed: false } })).body.artifact.state).toBe("active");
    await person.call("DELETE", `/v1/artifacts/${id}`);
    f.clock.now += 29 * DAY;
    expect(await f.app.sweep()).toBe(0);
    f.clock.now += 2 * DAY;
    expect(await f.app.sweep()).toBe(1);
    expect(await f.repo.getArtifact(id)).toBeNull();
    expect(await f.repo.versionsOf(id)).toEqual([]);
  });

  it("holds a link artifact for review after three day-old reporters on different networks in a day, and mails the inbox and the owner", async () => {
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link" } });
    const report = async (who: ReturnType<typeof client>, ip: string) => {
      const sent = await who.call("POST", `/v1/artifacts/${id}/report`, { body: { reason: "phishing", details: `from ${ip}` }, headers: { "x-forwarded-for": ip } });
      expect(sent.status).toBe(201);
    };
    const state = async () => (await person.call("GET", `/v1/artifacts/${id}`)).body.artifact.state;
    // fresh accounts, each on its own network, never hold it
    for (const [i, ip] of ["198.51.1.7", "198.51.2.7", "198.51.3.7"].entries()) await report(await owner(`acct_new${i}`, { createdAt: Date.now() - 3_600_000 }), ip);
    // day-old accounts sharing one /24 count once, and so do those sharing one IPv6 /48
    for (const [i, ip] of ["203.0.113.4", "203.0.113.5", "203.0.113.6"].entries()) await report(await owner(`acct_v4_${i}`), ip);
    for (const [i, ip] of ["2001:db8:7::1", "2001:db8:7:1::1"].entries()) await report(await owner(`acct_v6_${i}`), ip);
    // anonymous reports do not count
    await report(client(f), "192.0.2.10");
    expect(await state()).toBe("active");
    expect(f.closed).not.toContain(id);
    expect(f.mail.at(-1)!.text).toContain("counted toward the hold (accounts a day old, different networks): 2");
    expect(f.mail.filter(item => item.to === "acct_owner@qa.dusk.test")).toEqual([]);
    await report(await owner("acct_far"), "192.0.2.20");
    expect(f.mail.filter(item => item.to === "mod@qa.dusk.test")).toHaveLength(10);
    expect(f.mail.filter(item => item.to === "mod@qa.dusk.test").at(-1)!.subject).toContain("held for review");
    expect(f.closed).toContain(id);
    const toOwner = f.mail.filter(item => item.to === "acct_owner@qa.dusk.test");
    expect(toOwner).toHaveLength(1);
    expect(toOwner[0]!.subject).toBe("Your dusk bot artifact is hidden while it is reviewed");
    expect(toOwner[0]!.text).toContain('Several people reported your artifact "Site"');
    const anon = await client(f).call("GET", `/v1/artifacts/${id}`);
    expect(anon.status).toBe(403);
    expect(anon.body.error).toBe("under_review");
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.artifact.state).toBe("under_review");
    expect((await client(f).call("POST", `/v1/artifacts/${id}/report`, { body: { reason: "nope" } })).status).toBe(403);
  });

  it("takes an artifact down for admins only, closes live connections and tells the owner", async () => {
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "public" } });
    expect((await person.call("POST", `/v1/admin/artifacts/${id}/takedown`, { body: { reason: "phishing" } })).status).toBe(403);
    const admin = client(f);
    await admin.signIn("acct_admin", { email: "admin@qa.dusk.test" });
    f.closed.length = 0;
    expect((await admin.call("POST", `/v1/admin/artifacts/${id}/takedown`, { body: { reason: "phishing page" } })).status).toBe(200);
    expect(f.closed).toEqual([id]);
    expect(f.mail.find(item => item.to === "acct_owner@qa.dusk.test")?.subject).toBe("Your dusk bot artifact was removed");
    const anon = await client(f).call("GET", `/v1/artifacts/${id}`);
    expect(anon.status).toBe(410);
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.artifact).toMatchObject({ state: "taken_down", role: "owner" });
    expect((await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "x", baseVersion: 1 } })).status).toBe(409);
    await admin.call("POST", `/v1/admin/artifacts/${id}/restore`, { body: {} });
    expect((await client(f).call("GET", `/v1/artifacts/${id}`)).status).toBe(200);
  });

  it("takes an artifact down from the CLI's internal route with the internal secret only", async () => {
    const person = await owner();
    const id = await makeApp(person);
    const cli = (auth: string, body: unknown) => client(f).call("POST", `/v1/internal/artifacts/${id}/takedown`, { headers: { authorization: auth }, body, origin: null });
    expect((await cli("Bearer nope", { reason: "x" })).status).toBe(401);
    expect((await cli(`Bearer ${"i".repeat(40)}`, {})).status).toBe(400);
    expect((await cli(`Bearer ${"i".repeat(40)}`, { reason: "malware" })).status).toBe(200);
    expect(f.closed).toContain(id);
    expect((await f.repo.getArtifact(id))!.takedown).toMatchObject({ reason: "malware", by: "cli" });
    expect((await cli(`Bearer ${"i".repeat(40)}`, { restore: true })).status).toBe(200);
    expect((await f.repo.getArtifact(id))!.state).toBe("active");
  });

  it("turns every non-member view off with the kill switch", async () => {
    await f.close();
    f = await startFixture({ repo: await makeRepo(), env: { DUSK_ARTIFACTS_PUBLIC_VIEWING: "0" } });
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "public" } });
    expect((await client(f).call("GET", `/v1/artifacts/${id}`)).status).toBe(404);
    expect((await person.call("GET", `/v1/artifacts/${id}`)).status).toBe(200);
  });

  it("removes the person's artifacts, sessions and memberships when the account service says the account is gone", async () => {
    const person = await owner();
    const id = await makeApp(person);
    const other = await owner("acct_other");
    const theirs = await makeApp(other);
    known("acct_owner", "acct_owner", "acct_owner@qa.dusk.test");
    await other.call("POST", `/v1/artifacts/${theirs}/members`, { body: { email: "acct_owner@qa.dusk.test", role: "viewer" } });
    const hook = (auth: string) => client(f).call("POST", "/v1/internal/accounts/acct_owner/deleted", { headers: { authorization: auth }, origin: null });
    expect((await hook("Bearer wrong")).status).toBe(401);
    expect((await hook(`Bearer ${"i".repeat(40)}`)).status).toBe(200);
    expect((await hook(`Bearer ${"i".repeat(40)}`)).status).toBe(200);
    expect(await f.repo.getArtifact(id)).toBeNull();
    expect(await f.repo.listMembers(theirs)).toEqual([]);
    expect((await person.call("GET", "/v1/me")).body.account).toBeNull();
    const bot = await client(f).call("POST", "/v1/bot/artifacts", { body: { title: "x", kind: "doc", content: "# x" }, headers: { authorization: `Bearer ${f.keys.token("acct_owner")}` } });
    expect(bot.status).toBe(401);
  });

  it("lets a bot create and update with its token only, cuts a doc version per write, and exports", async () => {
    const auth = { authorization: `Bearer ${f.keys.token("acct_owner")}` };
    const bot = client(f);
    const made = await bot.call("POST", "/v1/bot/artifacts", { body: { title: "Notes", kind: "doc", format: "markdown", content: "# Notes\n\n- one\n- two\n", botName: "Nova" }, headers: auth, origin: null });
    expect(made.status).toBe(201);
    expect(made.body.artifact).toMatchObject({ kind: "doc", format: "pm", head: 1, createdBy: { kind: "bot", botName: "Nova" } });
    const id = made.body.artifact.id;
    const updated = await bot.call("PUT", `/v1/bot/artifacts/${id}`, { body: { content: "# Notes\n\n- one\n- two\n- three\n", botName: "Nova", note: "added three" }, headers: auth, origin: null });
    expect(updated.body.version).toBe(2);
    const read = await bot.call("GET", `/v1/bot/artifacts/${id}?export=docx`, { headers: auth });
    expect(read.body.content).toBe("# Notes\n\n- one\n- two\n- three\n");
    expect(unzip(Buffer.from(read.body.file.data, "base64")).get("word/document.xml")!.toString()).toContain("three");
    const person = await owner();
    const versions = await person.call("GET", `/v1/artifacts/${id}/versions`);
    expect(versions.body.versions.map((item: { via: string; author: { bot?: string } }) => [item.via, item.author.bot])).toEqual([["bot", "Nova"], ["bot", "Nova"]]);
    const listed = (await person.call("GET", "/v1/artifacts?tab=bots")).body.artifacts[0];
    expect(listed).toMatchObject({ id, lastEditedBy: { name: "acct_owner", bot: "Nova" }, lines: ["Notes", "one", "two", "three"] });
    const md = await person.call("GET", `/v1/artifacts/${id}/export?as=md`);
    expect(md.headers["content-disposition"]).toBe(`attachment; filename="Notes.md"; filename*=UTF-8''Notes.md`);
    expect(md.raw.toString()).toContain("- three");
    expect((await bot.call("GET", "/v1/bot/artifacts", { headers: auth })).body.artifacts.map((item: { id: string }) => item.id)).toEqual([id]);
    expect((await bot.call("PUT", `/v1/bot/artifacts/${id}`, { body: { content: "x" }, headers: { authorization: `Bearer ${f.keys.token("acct_owner", { exp: 1 })}` } })).status).toBe(401);
    expect((await bot.call("PUT", `/v1/bot/artifacts/${id}`, { body: { content: "x" }, headers: { authorization: `Bearer ${f.keys.token("acct_stranger")}` } })).status).toBe(404);
    expect((await bot.call("GET", `/v1/artifacts/${id}`, { headers: auth })).status).toBe(404);
  });

  it("lets a bot change sharing only with bot:share, on its own account's artifact, to private, link or public, when the person asked", async () => {
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    const bot = client(f);
    const as = (sub: string, scope = ["bot:write", "bot:share"]) => ({ authorization: `Bearer ${f.keys.token(sub, { scope })}` });
    const share = (body: unknown, headers = as("acct_owner")) => bot.call("PUT", `/v1/bot/artifacts/${id}/share`, { body, headers, origin: null });
    expect((await share({ level: "public", personAsked: true }, as("acct_owner", ["bot:write"]))).status).toBe(403);
    expect((await share({ level: "public" })).body.error).toBe("not_asked");
    expect((await share({ level: "invited", personAsked: true })).status).toBe(400);
    expect((await share({ level: "public", personAsked: true }, as("acct_stranger"))).status).toBe(404);
    expect((await f.repo.getArtifact(id))!.share.level).toBe("private");

    const opened = await share({ level: "public", personAsked: true, botName: "Nova", chat: "thread-1", askHash: "h".repeat(32) });
    expect(opened.status).toBe(200);
    if ("audit" in f.repo) expect((f.repo.audit as Array<{ action: string; detail?: Record<string, unknown> }>).filter((row) => row.action === "share").at(-1)!.detail)
      .toMatchObject({ level: "public", bot: "Nova", chat: "thread-1", askHash: "h".repeat(32) });
    expect(opened.body.artifact).toMatchObject({ id, share: { level: "public" }, url: `${PUBLIC_URL}/a/${id}` });
    expect((await client(f).call("GET", `/v1/artifacts/${id}`)).status).toBe(200);
    expect((await share({ level: "private", personAsked: true })).body.artifact.share.level).toBe("private");
    expect((await client(f).call("GET", `/v1/artifacts/${id}`)).status).toBe(404);

    // another account's artifact the bot can open by its link stays theirs
    await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link" } });
    const theirs = await share({ level: "public", personAsked: true }, as("acct_reader"));
    expect(theirs).toMatchObject({ status: 403, body: { error: "not_owner" } });
    expect((await f.repo.getArtifact(id))!.share.level).toBe("link");

    const young = await owner("acct_young", { createdAt: Date.now() - 3_600_000 });
    const youngId = await makeApp(young);
    const gated = await bot.call("PUT", `/v1/bot/artifacts/${youngId}/share`, { body: { level: "link", personAsked: true }, headers: as("acct_young"), origin: null });
    expect(gated).toMatchObject({ status: 403, body: { error: "share_gate" } });
  });

  it("counts a bot's sharing changes in a bucket of their own, so they never use up the person's Share button", async () => {
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    const headers = { authorization: `Bearer ${f.keys.token("acct_owner", { scope: ["bot:write", "bot:share"] })}` };
    const bot = client(f);
    for (let i = 0; i < RATE_LIMITS.botShareChanges.max; i++) {
      expect((await bot.call("PUT", `/v1/bot/artifacts/${id}/share`, { body: { level: i % 2 ? "private" : "link", personAsked: true }, headers, origin: null })).status).toBe(200);
    }
    expect((await bot.call("PUT", `/v1/bot/artifacts/${id}/share`, { body: { level: "public", personAsked: true }, headers, origin: null })).status).toBe(429);
    expect((await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "public" } })).status).toBe(200);
  });

  it("shows people who only view a pinned app that version alone", async () => {
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "<p>draft</p>", baseVersion: 1 } });
    await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link", pinnedVersion: 1 } });
    const anon = client(f);
    expect((await anon.call("GET", `/v1/artifacts/${id}`)).body).toMatchObject({ version: { n: 1 }, content: HTML });
    expect((await anon.call("GET", `/v1/artifacts/${id}/versions/2`)).status).toBe(404);
    expect((await anon.call("GET", `/v1/artifacts/${id}/versions`)).body.versions.map((item: { n: number }) => item.n)).toEqual([1]);
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.version.n).toBe(2);
  });

  it("counts a visitor once a day and shows the count to the owner only", async () => {
    const person = await owner("acct_owner", { createdAt: Date.now() - 2 * DAY });
    const id = await makeApp(person);
    await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "public" } });
    const anon = client(f);
    for (let i = 0; i < 3; i++) expect((await anon.call("POST", `/v1/artifacts/${id}/view`, { body: {} })).status).toBe(200);
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.artifact.viewCount).toBe(1);
    expect((await anon.call("GET", `/v1/artifacts/${id}`)).body.artifact.viewCount).toBe(0);
  });

  it("gives a live token bound to the artifact and the viewer's role", async () => {
    const person = await owner();
    const made = await person.call("POST", "/v1/artifacts", { body: { kind: "doc", title: "Doc", content: "hello" } });
    const id = made.body.artifact.id;
    const live = await person.call("POST", `/v1/artifacts/${id}/live-token`, { body: {} });
    expect(live.body.token).toMatch(/^dusk_lt_/);
    expect(f.app.verifyLiveToken(live.body.token, id)).toMatchObject({ role: "owner", accountId: "acct_owner" });
    expect((await client(f).call("POST", `/v1/artifacts/${id}/live-token`, { body: {} })).status).toBe(404);
  });

  it("signs in through the account service's one-time code and the state cookie", async () => {
    const id = newArtifactId();
    const browser = client(f);
    const start = await browser.call("GET", `/auth/sign-in?next=/a/${id}`);
    expect(start.status).toBe(302);
    const location = new URL(String(start.headers.location));
    expect(location.origin + location.pathname).toBe("http://account.localhost:1/v1/artifacts/handoff");
    expect(location.searchParams.get("next")).toBe(`/a/${id}`);
    f.codes.set("c".repeat(43), { id: "acct_web", email: "web@qa.dusk.test", name: "Web", createdAt: Date.now() - 3 * DAY, plan: "free" });
    const wrong = client(f);
    expect((await wrong.call("GET", `/auth/callback?code=${"c".repeat(43)}&state=${location.searchParams.get("state")}`)).headers.location).toBe("/auth/error?reason=expired");
    const back = await browser.call("GET", `/auth/callback?code=${"c".repeat(43)}&state=${location.searchParams.get("state")}`);
    expect(back.headers.location).toBe(`/a/${id}`);
    const me = await browser.call("GET", "/v1/me");
    expect(me.body).toMatchObject({ account: { id: "acct_web", email: "web@qa.dusk.test" }, shareGate: null });
    expect(me.body.csrf).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // a deleted account ends it through the account service's deletion notice, never through a re-check's 404
    f.clock.now += 11 * 60_000;
    expect((await browser.call("GET", "/v1/me")).body.account).toMatchObject({ id: "acct_web" });
    expect((await client(f).call("POST", "/v1/internal/accounts/acct_web/deleted", { headers: { authorization: `Bearer ${"i".repeat(40)}` }, origin: null })).status).toBe(200);
    expect((await browser.call("GET", "/v1/me")).body.account).toBeNull();
  });

  it("sends every failed sign-in to the web app's notice with a reason it reads and the artifact it was going to", async () => {
    const id = newArtifactId();
    const notice = (reason: string) => `/auth/error?reason=${reason}&next=%2Fa%2F${id}`;
    const begin = async (browser: ReturnType<typeof client>) => new URL(String((await browser.call("GET", `/auth/sign-in?next=/a/${id}`)).headers.location)).searchParams.get("state")!;

    const used = client(f);
    const usedState = await begin(used);
    expect((await used.call("GET", `/auth/callback?code=${"u".repeat(43)}&state=${usedState}`)).headers.location).toBe(notice("expired"));

    const otherTab = client(f);
    await begin(otherTab);
    expect((await otherTab.call("GET", `/auth/callback?code=${"u".repeat(43)}&state=${"x".repeat(32)}`)).headers.location).toBe(notice("state"));

    const down = client(f);
    const downState = await begin(down);
    f.accountsDown.value = true;
    expect((await down.call("GET", `/auth/callback?code=${"u".repeat(43)}&state=${downState}`)).headers.location).toBe(notice("unavailable"));
    f.accountsDown.value = false;

    const busy = client(f);
    const headers = { "x-forwarded-for": "203.0.113.9" };
    let last;
    for (let i = 0; i <= 30; i++) last = await busy.call("GET", `/auth/sign-in?next=/a/${id}`, { headers });
    expect(last!.status).toBe(302);
    expect(last!.headers.location).toBe(notice("rate_limited"));

    // a next that is not the list or an artifact is dropped, never echoed
    expect((await client(f).call("GET", `/auth/callback?code=${"u".repeat(43)}&state=${"x".repeat(32)}&next=https://evil.test`)).headers.location).toBe("/auth/error?reason=expired");
  });

  it("answers a sign-in with the web app's notice when this server has no account service", async () => {
    const bare = await startFixture({ env: { DUSK_ARTIFACTS_ACCOUNT_URL: "" } });
    try {
      const answer = await client(bare).call("GET", "/auth/sign-in?next=/trash");
      expect(answer.status).toBe(302);
      expect(answer.headers.location).toBe("/auth/error?reason=unavailable");
    } finally { await bare.close(); }
  });

  it("ends an artifacts session at its re-check once the dusk bot sign-in it came from signed out, and only that one", async () => {
    const profile = { id: "acct_web", email: "web@qa.dusk.test", name: "Web", createdAt: Date.now() - 3 * DAY, plan: "free" as const };
    f.accounts.set("acct_web", profile);
    const signIn = async (code: string, session: string) => {
      const browser = client(f);
      const start = await browser.call("GET", "/auth/sign-in");
      f.codes.set(code, { ...profile, session });
      await browser.call("GET", `/auth/callback?code=${code}&state=${new URL(String(start.headers.location)).searchParams.get("state")}`);
      expect((await browser.call("GET", "/v1/me")).body.account).toMatchObject({ id: "acct_web" });
      return browser;
    };
    const laptop = await signIn("e".repeat(43), "ses_laptop"), phone = await signIn("g".repeat(43), "ses_phone");
    f.signedOut.add("ses_laptop");
    expect((await laptop.call("GET", "/v1/me")).body.account).toMatchObject({ id: "acct_web" });
    f.clock.now += 11 * 60_000;
    expect((await laptop.call("GET", "/v1/me")).body.account).toBeNull();
    expect((await phone.call("GET", "/v1/me")).body.account).toMatchObject({ id: "acct_web" });
    expect((await f.repo.getAccount("acct_web"))?.deletedAt ?? null).toBeNull();
  });

  it("keeps the session when the account service is away during a re-check", async () => {
    const browser = client(f);
    f.codes.set("d".repeat(43), { id: "acct_web", email: "web@qa.dusk.test", name: "Web", createdAt: 0, plan: "free" });
    const start = await browser.call("GET", "/auth/sign-in");
    await browser.call("GET", `/auth/callback?code=${"d".repeat(43)}&state=${new URL(String(start.headers.location)).searchParams.get("state")}`);
    f.accountsDown.value = true;
    f.clock.now += 11 * 60_000;
    expect((await browser.call("GET", "/v1/me")).body.account).toMatchObject({ id: "acct_web" });
    f.accountsDown.value = false;
    f.accounts.set("acct_web", { id: "acct_web", email: "web@qa.dusk.test", name: "Renamed", createdAt: 0, plan: "paid" });
    // a failed re-check holds off the next one for a minute
    expect((await browser.call("GET", "/v1/me")).body.account).toMatchObject({ name: "Web" });
    f.clock.now += 60_000;
    expect((await browser.call("GET", "/v1/me")).body.account).toMatchObject({ name: "Renamed", plan: "paid" });
  });

  it("refuses the 101st artifact on the free plan", async () => {
    const person = await owner();
    const repo = f.repo;
    for (let i = 0; i < 100; i++) {
      await repo.insertArtifact({ _id: newArtifactId(), ownerId: "acct_owner", title: `t${i}`, kind: "app", format: "html", state: "active", share: { level: "private", linkRole: "view", pinnedVersion: null },
        head: 0, bytes: 0, createdBy: { kind: "person", accountId: "acct_owner" }, lastEditedBy: { kind: "person", accountId: "acct_owner" }, createdAt: new Date(), updatedAt: new Date(), viewCount: 0 });
    }
    const refused = await person.call("POST", "/v1/artifacts", { body: { kind: "app", format: "html", content: "x" } });
    expect(refused.status).toBe(403);
    expect(refused.body.error).toBe("quota_exceeded");
    const page = await person.call("GET", "/v1/artifacts?tab=mine&limit=60");
    expect(page.body.artifacts).toHaveLength(60);
    const rest = await person.call("GET", `/v1/artifacts?tab=mine&limit=60&cursor=${page.body.next}`);
    expect(rest.body.artifacts).toHaveLength(40);
    expect(rest.body.next).toBeNull();
    expect(new Set([...page.body.artifacts, ...rest.body.artifacts].map((item: { id: string }) => item.id)).size).toBe(100);
  });

  it("serves the user-content host nothing but its robots file", async () => {
    const res = await client(f).call("GET", "/robots.txt", { headers: { host: "usercontent.localhost:5410" } });
    expect(res.body).toBe("User-agent: *\nDisallow: /\n");
    expect(PUBLIC_URL).toBe(f.config.publicUrl);
  });
});

describe("docs through the live documents service", () => {
  let f: Fixture;
  beforeEach(async () => { f = await startFixture({ live: true }); });
  afterEach(async () => { await f.close(); });

  it("opening, reading and leaving a doc with no edits adds no version", async () => {
    const owner = client(f);
    await owner.signIn("acct_owner", { email: "owner@qa.dusk.test", name: "Owner" });
    const id = (await owner.call("POST", "/v1/artifacts", { body: { title: "Plan", kind: "doc", format: "pm", content: "# Plan\n\nDraft.\n" } })).body.artifact.id;
    const head = async () => (await owner.call("GET", `/v1/artifacts/${id}/versions`)).body.versions.map((v: { n: number }) => v.n);
    const before = await head();
    const bearer = { authorization: `Bearer ${f.keys.token("acct_owner")}` };
    for (let i = 0; i < 3; i++) {
      expect((await owner.call("GET", `/v1/artifacts/${id}`)).status).toBe(200);
      expect((await owner.call("POST", `/v1/artifacts/${id}/live-token`, { body: {} })).status).toBe(200);
      expect((await client(f).call("GET", `/v1/bot/artifacts/${id}`, { headers: bearer })).status).toBe(200);
      // the document leaves memory between opens, as it does once the last tab closes
      const loaded = f.live!.hocuspocus.documents.get(`doc:${id}`);
      if (loaded) await f.live!.hocuspocus.unloadDocument(loaded);
    }
    expect(await head()).toEqual(before);
    expect((await owner.call("GET", `/v1/artifacts/${id}`)).body.artifact.head).toBe(before[0]);
  });

  it("keeps what a person typed after the bot read the doc when the bot writes on that read", async () => {
    const auth = { authorization: `Bearer ${f.keys.token("acct_owner")}` };
    const bot = client(f);
    const made = await bot.call("POST", "/v1/bot/artifacts", { body: { title: "Plan", kind: "doc", content: "# Plan\n\nAlpha.\n\nBeta.\n", botName: "Nova" }, headers: auth, origin: null });
    const id = made.body.artifact.id;
    const read = await bot.call("GET", `/v1/bot/artifacts/${id}`, { headers: auth });
    expect(read.body.content).toContain("Alpha.");
    // a person types a new line in the live editor after the bot's read
    const human = await f.live!.docStore.readPm(id);
    human.content = [...(human.content ?? []), { type: "paragraph", content: [{ type: "text", text: "Human line." }] }];
    await f.live!.docStore.applyPm(id, human, { accountId: "acct_friend" }, { via: "editor" });
    const wrote = await bot.call("PUT", `/v1/bot/artifacts/${id}`, { body: { content: "# Plan\n\nAlpha edited by bot.\n\nBeta.\n", baseVersion: read.body.version, botName: "Nova" }, headers: auth, origin: null });
    expect(wrote.status).toBe(200);
    const after = await f.live!.docStore.readMarkdown(id);
    expect(after).toContain("Alpha edited by bot.");
    expect(after).toContain("Human line.");
    expect(after).not.toMatch(/^Alpha\.$/m);
  });

  it("people signed in with access see each other's names live and on versions; an anonymous link viewer sees only Someone", async () => {
    const sid = client(f);
    await sid.signIn("acct_sid", { name: "Sid Meena", email: "sid@qa.dusk.test" });
    const made = await sid.call("POST", "/v1/artifacts", { body: { title: "Plan", kind: "doc", format: "pm", content: "# Plan\n\nDraft.\n" } });
    expect(made.status).toBe(201);
    const id = made.body.artifact.id;
    f.accounts.set("acct_maya", { id: "acct_maya", name: "Maya Rao", email: "maya@qa.dusk.test", createdAt: Date.now() - 7 * DAY, plan: "free" });
    expect((await sid.call("POST", `/v1/artifacts/${id}/members`, { body: { email: "maya@qa.dusk.test", role: "editor" } })).status).toBe(201);
    expect((await sid.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link" } })).status).toBe(200);
    const maya = client(f);
    await maya.signIn("acct_maya", { name: "Maya Rao", email: "maya@qa.dusk.test" });
    expect((await maya.call("POST", `/v1/artifacts/${id}/invite/accept`, { body: {} })).status).toBe(200);
    const anon = client(f);

    const providers: { provider: HocuspocusProvider; socket: HocuspocusProviderWebsocket }[] = [];
    const join = async (who: ReturnType<typeof client>) => {
      const minted = await who.call("POST", `/v1/artifacts/${id}/live-token`, { body: {} });
      expect(minted.status).toBe(200);
      const raw: Buffer[] = [];
      class OriginSocket extends WebSocket {
        constructor(url: string, protocols?: string | string[]) {
          super(url, protocols, { origin: PUBLIC_URL });
          this.on("message", (data: Buffer) => raw.push(Buffer.from(data)));
        }
      }
      const socket = new HocuspocusProviderWebsocket({ url: `${f.url.replace("http", "ws")}/v1/live`, WebSocketPolyfill: OriginSocket, maxAttempts: 1 });
      const doc = new Y.Doc();
      const provider = new HocuspocusProvider({ websocketProvider: socket, name: `doc:${id}`, token: minted.body.token, document: doc });
      provider.attach();
      providers.push({ provider, socket });
      return { provider, doc, raw };
    };
    const others = (c: { provider: HocuspocusProvider; doc: Y.Doc }) =>
      [...c.provider.awareness!.getStates().entries()].filter(([clientId]) => clientId !== c.doc.clientID).map(([, state]) => state.user?.name as string | undefined);
    const until = async (cond: () => boolean, what: string) => {
      const end = Date.now() + 4000;
      while (!cond()) { if (Date.now() > end) throw new Error(`timed out: ${what}`); await new Promise(r => setTimeout(r, 20)); }
    };
    try {
      const s = await join(sid);
      const m = await join(maya);
      const a = await join(anon);
      await until(() => s.provider.isSynced && m.provider.isSynced && a.provider.isSynced, "synced");
      for (const c of [s, m, a]) c.provider.awareness!.setLocalStateField("cursor", { anchor: 1, head: 1 });
      await until(() => others(s).includes("Maya Rao"), "Sid sees Maya");
      await until(() => others(m).includes("Sid Meena"), "Maya sees Sid");
      await until(() => others(a).filter(n => n === "Someone").length >= 2, "anon sees two people");
      expect(others(s)).not.toContain("Someone");
      expect(others(a).every(n => n === "Someone")).toBe(true);
      for (const leak of ["Sid Meena", "Maya Rao", "sid@qa", "maya@qa", "acct_sid", "acct_maya"]) expect(Buffer.concat(a.raw).includes(Buffer.from(leak))).toBe(false);
    } finally {
      for (const p of providers) { p.provider.destroy(); p.socket.destroy(); }
    }

    const saved = await maya.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "# Plan\n\nMaya's edit.\n" } });
    expect(saved.status).toBe(201);
    expect(saved.body.version.author.name).toBe("Maya Rao");
    const asSid = await sid.call("GET", `/v1/artifacts/${id}/versions`);
    expect(asSid.body.versions[0]).toMatchObject({ via: "editor", author: { name: "Maya Rao" } });
    const asAnon = await anon.call("GET", `/v1/artifacts/${id}/versions`);
    expect(asAnon.status).toBe(200);
    expect(asAnon.body.versions.every((v: { author: { name: string } }) => v.author.name === "Someone")).toBe(true);
    expect(JSON.stringify(asAnon.body)).not.toMatch(/Maya Rao|Sid Meena/);
  });

  it("purges a doc so a late store cannot bring it back", async () => {
    const auth = { authorization: `Bearer ${f.keys.token("acct_owner")}` };
    const bot = client(f);
    const made = await bot.call("POST", "/v1/bot/artifacts", { body: { title: "Gone", kind: "doc", content: "# Gone\n", botName: "Nova" }, headers: auth, origin: null });
    const id = made.body.artifact.id;
    const person = client(f);
    await person.signIn("acct_owner");
    await person.call("DELETE", `/v1/artifacts/${id}`);
    expect((await person.call("DELETE", `/v1/artifacts/${id}`)).body).toEqual({ purged: true });
    expect(await f.repo.getArtifact(id)).toBeNull();
    expect(f.purged).toEqual([id]);
  });

  it("stores every version the live doc store cuts, restores one, and refuses a document past its size limit", async () => {
    const auth = { authorization: `Bearer ${f.keys.token("acct_owner")}` };
    const bot = client(f);
    const made = await bot.call("POST", "/v1/bot/artifacts", { body: { title: "Plan", kind: "doc", content: "# Plan\n\nFirst draft.\n", botName: "Nova" }, headers: auth, origin: null });
    expect(made.status).toBe(201);
    const id = made.body.artifact.id;
    expect(made.body.version).toBe(1);
    const second = await bot.call("PUT", `/v1/bot/artifacts/${id}`, { body: { content: "# Plan\n\nSecond draft.\n", botName: "Nova" }, headers: auth, origin: null });
    expect(second.body.version).toBe(2);
    const v1 = await f.repo.getVersion(id, 1);
    expect(v1).toMatchObject({ via: "bot", author: { accountId: "acct_owner", botName: "Nova" } });
    const person = client(f);
    await person.signIn("acct_owner");
    expect((await person.call("GET", `/v1/artifacts/${id}/versions/1`)).body.content).toContain("First draft.");
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.content).toContain("Second draft.");
    const restored = await person.call("POST", `/v1/artifacts/${id}/versions/1/restore`, { body: {} });
    expect(restored.status).toBe(201);
    expect((await person.call("GET", `/v1/artifacts/${id}`)).body.content).toContain("First draft.");
    const named = await person.call("POST", `/v1/artifacts/${id}/snapshots`, { body: { name: "Before launch" } });
    expect(named.body.version).toMatchObject({ via: "snapshot", name: "Before launch" });
    const huge = await bot.call("PUT", `/v1/bot/artifacts/${id}`, { body: { content: `# Big\n\n${"word ".repeat(40_000)}\n` }, headers: auth, origin: null });
    expect(huge.status).toBe(413);
    const docx = await person.call("GET", `/v1/artifacts/${id}/export?format=docx`);
    expect(unzip(docx.raw).get("word/document.xml")!.toString()).toContain("First draft.");
  });
});

describe("the served shell", () => {
  it("tells the web app the configured user-content mode and origin, with the shell's headers", async () => {
    const dir = mkdtempSync(join(tmpdir(), "artifacts-shell-"));
    writeFileSync(join(dir, "index.html"), `<!doctype html><meta name="dusk-usercontent" content="__DUSK_USERCONTENT__"><div id="root"></div>`);
    const f = await startFixture({ staticDir: dir, env: { DUSK_ARTIFACTS_USERCONTENT_MODE: "site", DUSK_ARTIFACTS_USERCONTENT_ORIGIN: "https://dusk-usercontent.test" } });
    try {
      for (const path of ["/", "/a/abcdefghijklmnopqrstuv"]) {
        const page = await client(f).call("GET", path);
        expect(page.status).toBe(200);
        expect(page.raw.toString()).toContain(`<meta name="dusk-usercontent" content="site https://dusk-usercontent.test">`);
        expect(page.headers["content-security-policy"]).toContain("frame-src https://dusk-usercontent.test");
        expect(page.headers["x-robots-tag"]).toBe("noindex, nofollow, noarchive");
      }
    } finally { await f.close(); }
  });

  it("answers a path with a broken percent escape with not found, never a server error", async () => {
    const dir = mkdtempSync(join(tmpdir(), "artifacts-shell-"));
    writeFileSync(join(dir, "index.html"), "<!doctype html><div id=\"root\"></div>");
    const f = await startFixture({ staticDir: dir });
    try {
      for (const path of ["/assets/%E0%A4%A.js", "/%", "/a/%zz"]) {
        const answer = await client(f).call("GET", path);
        expect(answer.status, path).toBeLessThan(500);
        expect(answer.status, path).toBe(404);
      }
    } finally { await f.close(); }
  });
});
