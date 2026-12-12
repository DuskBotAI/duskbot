import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import * as Y from "yjs";
import { docText } from "../../../shared/artifacts-doc-markdown.ts";
import { DOC_FRAGMENT } from "../../../shared/artifacts-doc-schema.ts";
import { markdownToDoc } from "../../../shared/artifacts-doc-markdown.ts";
import { cleanGuestName, linkEdits, nameKey, type ArtifactKind, type ArtifactState, type LinkRole, type ShareLevel } from "../../../shared/artifacts.ts";
import { liveIp } from "./app.ts";
import { GUEST_HISTORY } from "./artifacts/service.ts";
import { createLiveTokens } from "./auth/live-token.ts";
import { docJson } from "./live/persistence.ts";
import type { LiveNote } from "./live/types.ts";
import { client, PUBLIC_URL, startFixture, type Fixture } from "./test-harness.ts";

const DAY = 86_400_000;
const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) await fn();
});

async function fixture(options: Parameters<typeof startFixture>[0] = {}): Promise<Fixture> {
  const f = await startFixture({ live: true, liveDebounceMs: 30, env: { DUSK_TRUST_PROXY: "1", ...options.env }, ...options });
  cleanups.push(() => f.close());
  return f;
}

async function until(cond: () => boolean | Promise<boolean>, ms = 4000, what = "condition"): Promise<void> {
  const end = Date.now() + ms;
  while (!(await cond())) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise(r => setTimeout(r, 15));
  }
}
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));

/** the owner, signed in, with a doc shared by a link that edits */
async function ownerWithDoc(f: Fixture, share: { level?: ShareLevel; linkRole?: LinkRole } = { level: "link", linkRole: "edit" }) {
  const owner = client(f);
  await owner.signIn("acct_owner", { email: "owner@qa.dusk.test", name: "Olive Owner", createdAt: Date.now() - 7 * DAY });
  const id: string = (await owner.call("POST", "/v1/artifacts", { body: { title: "Trip plan", kind: "doc", format: "pm", content: "# Trip\n\nDay one.\n" } })).body.artifact.id;
  const shared = await owner.call("PUT", `/v1/artifacts/${id}/share`, { body: share });
  expect(shared.status).toBe(200);
  return { owner, id };
}

interface Live { doc: Y.Doc; provider: HocuspocusProvider; socket: HocuspocusProviderWebsocket; notes: LiveNote[]; failed: string[] }

/** a browser's live connection, from the address `ip` (the fixture trusts the proxy header, as production does) */
function connect(f: Fixture, id: string, token: string, ip = "198.51.100.7", opts: { target?: "doc" | "room"; cookie?: string } = {}): Live {
  class ProxiedSocket extends WebSocket {
    constructor(url: string, protocols?: string | string[]) {
      super(url, protocols, { origin: PUBLIC_URL, headers: { "x-forwarded-for": ip, ...(opts.cookie ? { cookie: opts.cookie } : {}) } });
    }
  }
  const socket = new HocuspocusProviderWebsocket({ url: `${f.url.replace("http:", "ws:")}/v1/live`, WebSocketPolyfill: ProxiedSocket, maxAttempts: 1, delay: 50, minDelay: 50 });
  const doc = new Y.Doc();
  const live: Live = { doc, socket, notes: [], failed: [], provider: null as unknown as HocuspocusProvider };
  live.provider = new HocuspocusProvider({ websocketProvider: socket, name: `${opts.target ?? "doc"}:${id}`, token, document: doc,
    onStateless: ({ payload }) => live.notes.push(JSON.parse(payload) as LiveNote), onAuthenticationFailed: ({ reason }) => live.failed.push(reason) });
  live.provider.attach();
  cleanups.push(() => { live.provider.destroy(); socket.destroy(); });
  return live;
}

async function tokenFor(f: Fixture, id: string, who = client(f), body: Record<string, unknown> = { name: "Bright Otter", color: "#30A46C" }) {
  const answer = await who.call("POST", `/v1/artifacts/${id}/live-token`, { body });
  expect(answer.status).toBe(200);
  return answer.body.token as string;
}

const text = (doc: Y.Doc) => docText(docJson(doc));
const cookieOf = (who: ReturnType<typeof client>) => [...who.jar].map(([k, v]) => `${k}=${v}`).join("; ");
const lastMe = (live: Live) => [...live.notes].reverse().find((n): n is Extract<LiveNote, { t: "me" }> => n.t === "me");
function append(doc: Y.Doc, words: string) {
  const fragment = doc.getXmlFragment(DOC_FRAGMENT);
  const paragraph = new Y.XmlElement("paragraph");
  paragraph.insert(0, [new Y.XmlText(words)]);
  fragment.insert(fragment.length, [paragraph]);
}
async function serverText(f: Fixture, id: string) { return docText(await f.live!.docStore.readPm(id)); }

describe("the role decision", () => {
  const art = (kind: ArtifactKind, state: ArtifactState, level: ShareLevel, linkRole: LinkRole) => ({ kind, state, share: { level, linkRole } });

  it("lets the link edit only an active doc shared by link with edit", () => {
    expect(linkEdits(art("doc", "active", "link", "edit"))).toBe(true);
    for (const state of ["trashed", "under_review", "taken_down"] as const) expect(linkEdits(art("doc", state, "link", "edit"))).toBe(false);
    for (const level of ["private", "invited", "public"] as const) expect(linkEdits(art("doc", "active", level, "edit"))).toBe(false);
    for (const role of ["view", "comment"] as const) expect(linkEdits(art("doc", "active", "link", role))).toBe(false);
    expect(linkEdits(art("app", "active", "link", "edit"))).toBe(false);
  });

  it("cleans a guest's name of direction and invisible characters and caps it", () => {
    expect(cleanGuestName("  Bright \n Otter ")).toBe("Bright Otter");
    expect(cleanGuestName("Eve‮renwo​")).toBe("Everenwo");
    expect(cleanGuestName("​⁦")).toBeNull();
    expect(cleanGuestName(42)).toBeNull();
    expect(Array.from(cleanGuestName("x".repeat(200))!)).toHaveLength(32);
  });
});

describe("live token scope", () => {
  const tokens = createLiveTokens("s".repeat(40));
  const A = "a" + "doc000000000000000001", B = "a" + "doc000000000000000002";

  it("binds a token to one artifact and refuses a forged role", () => {
    const { token } = tokens.mint({ artifactId: A, accountId: null, role: "viewer", guest: { name: "Bright Otter" } });
    expect(tokens.verify(token, A)).toMatchObject({ artifactId: A, accountId: null, role: "viewer", guest: { name: "Bright Otter" } });
    expect(tokens.verify(token, B)).toBeNull();
    const [body, sig] = token.slice("dusk_lt_".length).split(".");
    const claims = JSON.parse(Buffer.from(body!, "base64url").toString());
    const forged = Buffer.from(JSON.stringify({ ...claims, r: "owner", u: "acct_owner" })).toString("base64url");
    expect(tokens.verify(`dusk_lt_${forged}.${sig}`)).toBeNull();
  });

  it("carries a guest name only for someone not signed in, and only a palette colour", () => {
    const signedIn = tokens.verify(tokens.mint({ artifactId: A, accountId: "acct_x", role: "viewer", name: "Xavi", guest: { name: "Fake Owner" } }).token);
    expect(signedIn?.guest).toBeUndefined();
    const odd = tokens.verify(tokens.mint({ artifactId: A, accountId: null, role: "viewer", guest: { name: "Pip", color: "red; background:url(x)" } }).token);
    expect(odd?.guest).toEqual({ name: "Pip" });
  });

  it("expires after five minutes", () => {
    let now = Date.now();
    const clocked = createLiveTokens("s".repeat(40), () => now);
    const { token } = clocked.mint({ artifactId: A, accountId: null, role: "viewer" });
    now += 5 * 60_000 + 1;
    expect(clocked.verify(token)).toBeNull();
  });
});

describe("sharing a doc's link for editing", () => {
  it("allows edit only on a doc's link, keeps it while the link stays, and still refuses comment", async () => {
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f, { level: "link", linkRole: "view" });
    const share = (body: Record<string, unknown>) => owner.call("PUT", `/v1/artifacts/${id}/share`, { body });
    expect((await share({ linkRole: "edit" })).body.share).toMatchObject({ level: "link", linkRole: "edit" });
    expect((await share({ level: "link" })).body.share.linkRole).toBe("edit");
    expect((await share({ level: "public", linkRole: "edit" })).status).toBe(400);
    expect((await share({ level: "link", linkRole: "comment" })).status).toBe(400);
    expect((await share({ level: "public" })).body.share).toMatchObject({ level: "public", linkRole: "view" });
    expect((await share({ level: "link" })).body.share.linkRole).toBe("view");
    const app = (await owner.call("POST", "/v1/artifacts", { body: { title: "Tool", kind: "app", format: "html", content: "<p>hi</p>" } })).body.artifact.id;
    expect((await owner.call("PUT", `/v1/artifacts/${app}/share`, { body: { level: "link", linkRole: "edit" } })).status).toBe(400);
  });

  it("keeps a guest at viewer on every REST route: no sharing, members, title, restore, history, delete or snapshot", async () => {
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f);
    await owner.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "# Trip\n\nDay two.\n" } });
    const guest = client(f);
    const read = await guest.call("GET", `/v1/artifacts/${id}`);
    expect(read.status).toBe(200);
    expect(read.body.artifact.role).toBe("viewer");
    expect(read.body.artifact.owner).toBeNull();
    for (const [method, path, body] of [
      ["PUT", `/v1/artifacts/${id}/share`, { level: "public" }], ["PATCH", `/v1/artifacts/${id}`, { title: "Pwned" }], ["DELETE", `/v1/artifacts/${id}`, undefined],
      ["POST", `/v1/artifacts/${id}/versions/1/restore`, undefined], ["POST", `/v1/artifacts/${id}/snapshots`, { name: "x" }], ["POST", `/v1/artifacts/${id}/versions`, { content: "x" }],
      ["POST", `/v1/artifacts/${id}/members`, { email: "a@qa.dusk.test" }], ["PATCH", `/v1/artifacts/${id}/members/a@qa.dusk.test`, { role: "editor" }],
    ] as const) {
      expect((await guest.call(method, path, { body })).status, `${method} ${path}`).toBe(401);
    }
    expect((await guest.call("GET", `/v1/artifacts/${id}/members`)).status).toBe(403);
    expect((await guest.call("GET", `/v1/artifacts/${id}/versions`)).body.versions).toHaveLength(1);
    expect((await guest.call("GET", `/v1/artifacts/${id}/versions/1`)).status).toBe(404);
    expect((await guest.call("GET", `/v1/artifacts/${id}/export?as=md&n=1`)).raw.toString()).toContain("Day two.");
    expect((await guest.call("POST", `/v1/artifacts/${id}/report`, { body: { reason: "spam" } })).status).toBe(400);
    expect((await guest.call("POST", `/v1/artifacts/${id}/report`, { body: { reason: "scam", details: "x" } })).status).toBe(201);
  });
});

describe("two strangers editing one doc live", () => {
  it("lets a guest type at once, shows them as a guest, and keeps the owner's prior text as a version", async () => {
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f);
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5");
    await until(() => mine.provider.isSynced, 4000, "owner synced");
    append(mine.doc, "Owner line.");
    await until(async () => (await serverText(f, id)).includes("Owner line."), 4000, "owner text stored");

    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => guest.provider.isSynced && text(guest.doc).includes("Owner line."), 4000, "guest synced");
    expect(lastMe(guest)).toMatchObject({ writable: true, linkEdit: true, user: { name: "Bright Otter", color: "#30A46C", guest: true } });
    append(guest.doc, "Guest line.");
    await until(() => text(mine.doc).includes("Guest line."), 4000, "owner sees the guest's text");

    // the owner sees the guest by the name they picked; the guest sees the owner as Someone
    guest.provider.awareness!.setLocalStateField("cursor", { anchor: 1, head: 1 });
    mine.provider.awareness!.setLocalStateField("cursor", { anchor: 2, head: 2 });
    const others = (live: Live) => [...live.provider.awareness!.getStates().entries()].filter(([c]) => c !== live.doc.clientID).map(([, s]) => s.user);
    await until(() => others(mine).some(u => u?.name === "Bright Otter" && u.guest === true), 4000, "owner sees the guest");
    await until(() => others(guest).some(u => u?.name === "Someone"), 4000, "guest sees someone");
    expect(JSON.stringify(others(guest))).not.toContain("Olive");

    // a guest renames themselves; everyone sees the new name, and nobody can claim an account through it
    guest.provider.sendStateless(JSON.stringify({ t: "name", name: "Captain‮ Kidd", color: "#0090FF" }));
    await until(() => lastMe(guest)?.user.name === "Captain Kidd", 4000, "rename");
    guest.provider.awareness!.setLocalStateField("user", { name: "Olive Owner", guest: false, id: "x" });
    await until(() => others(mine).some(u => u?.name === "Captain Kidd" && u.color === "#0090FF" && u.guest === true), 4000, "owner sees the new name");

    const versions = async () => (await owner.call("GET", `/v1/artifacts/${id}/versions`)).body.versions as Array<{ n: number; author: { name: string; guest?: true }; guests?: string[] }>;
    const before = await versions();
    expect(before.some(v => v.author.name === "Olive Owner")).toBe(true);
    const restorable = before.find(v => v.author.name === "Olive Owner")!;
    const kept = await owner.call("GET", `/v1/artifacts/${id}/versions/${restorable.n}`);
    expect(kept.body.content).toContain("Owner line.");
    expect(kept.body.content).not.toContain("Guest line.");
    expect((await owner.call("POST", `/v1/artifacts/${id}/snapshots`, { body: { name: "After the guest" } })).status).toBe(201);
    const after = await versions();
    expect(after[0]!.guests).toEqual(expect.arrayContaining(["Bright Otter"]));
    expect((await client(f).call("GET", `/v1/artifacts/${id}/versions`)).body.versions[0].guests).toBeUndefined();
  });

  it("drops a guest to read-only the moment the owner turns link editing off, and back on", async () => {
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f);
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5");
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => mine.provider.isSynced && guest.provider.isSynced, 4000, "both synced");
    append(guest.doc, "Before off.");
    await until(async () => (await serverText(f, id)).includes("Before off."), 4000, "guest write stored");

    expect((await owner.call("PUT", `/v1/artifacts/${id}/share`, { body: { linkRole: "view" } })).status).toBe(200);
    await until(() => lastMe(guest)?.writable === false, 2000, "guest told read-only");
    expect(lastMe(mine)).toMatchObject({ writable: true, linkEdit: false });
    append(guest.doc, "After off.");
    await pause(300);
    expect(await serverText(f, id)).not.toContain("After off.");
    expect(text(mine.doc)).not.toContain("After off.");

    expect((await owner.call("PUT", `/v1/artifacts/${id}/share`, { body: { linkRole: "edit" } })).status).toBe(200);
    await until(() => lastMe(guest)?.writable === true, 2000, "guest writable again");

    expect((await owner.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "private" } })).status).toBe(200);
    await until(() => guest.failed.length > 0 || !guest.provider.isAuthenticated, 4000, "guest dropped when the link closes");
    append(guest.doc, "After private.");
    await pause(300);
    expect(await serverText(f, id)).not.toContain("After private.");
  });

  it("refuses guest writes once the doc is under review, even when nothing closed the socket", async () => {
    const f = await fixture({ guestLimits: { recheckMs: 0 } });
    const { id } = await ownerWithDoc(f);
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => guest.provider.isSynced, 4000, "guest synced");
    await f.repo.updateArtifact(id, { state: "under_review" });
    append(guest.doc, "Held edit.");
    await pause(400);
    expect(await serverText(f, id)).not.toContain("Held edit.");
    const again = connect(f, id, await tokenFor(f, id).catch(() => "none"), "198.51.100.8");
    await until(() => again.failed.length > 0, 4000, "new guest refused");
  });

  it("re-derives the role on connect: a forged owner token is read-only, another artifact's token is refused", async () => {
    const f = await fixture();
    const { id } = await ownerWithDoc(f, { level: "link", linkRole: "view" });
    const { id: other } = await ownerWithDoc(f);
    const forged = f.app.liveTokens.mint({ artifactId: id, accountId: null, role: "owner" }).token;
    const reader = connect(f, id, forged);
    await until(() => !!lastMe(reader), 4000, "forged token connected");
    expect(lastMe(reader)).toMatchObject({ writable: false });
    const elsewhere = connect(f, id, await tokenFor(f, other), "198.51.100.9");
    await until(() => elsewhere.failed.length > 0, 4000, "cross-artifact token refused");
  });

  it("stops guest writes from one address past its message budget and refuses it until the window ends", async () => {
    const f = await fixture({ guestLimits: { messagesPerClient: 25, windowMs: 60_000 } });
    const { owner, id } = await ownerWithDoc(f);
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5");
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => mine.provider.isSynced && guest.provider.isSynced, 4000, "both synced");
    for (let i = 0; i < 60; i++) { append(guest.doc, `spam ${i}`); await pause(2); }
    await pause(500);
    const stored = await serverText(f, id);
    expect(stored).toContain("spam 0");
    expect(stored).not.toContain("spam 59");
    const retry = connect(f, id, await tokenFor(f, id));
    await until(() => retry.failed.length > 0, 4000, "same address refused");
    expect(retry.failed[0]).toBe("rate-limited");
    // the owner is not a link writer and keeps writing
    append(mine.doc, "Owner still writes.");
    await until(async () => (await serverText(f, id)).includes("Owner still writes."), 4000, "owner write");
    const elsewhere = connect(f, id, await tokenFor(f, id), "198.51.100.200");
    await until(() => elsewhere.provider.isSynced, 4000, "another address still edits");
  });

  it("caps concurrent link writers per address and lets the room limit hold for guests but not members", async () => {
    const f = await fixture({ guestLimits: { connectionsPerClient: 2 }, roomPeers: 3 });
    const { owner, id } = await ownerWithDoc(f);
    const a = connect(f, id, await tokenFor(f, id));
    const b = connect(f, id, await tokenFor(f, id));
    await until(() => a.provider.isSynced && b.provider.isSynced, 4000, "two guests");
    const c = connect(f, id, await tokenFor(f, id));
    await until(() => c.failed.length > 0, 4000, "third from one address refused");
    expect(c.failed[0]).toBe("rate-limited");
    const d = connect(f, id, await tokenFor(f, id), "198.51.100.30");
    await until(() => d.provider.isSynced, 4000, "fourth from another address");
    const e = connect(f, id, await tokenFor(f, id), "198.51.100.31");
    await until(() => e.failed.length > 0, 4000, "room full for guests");
    expect(e.failed[0]).toBe("room-full");
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5");
    await until(() => mine.provider.isSynced, 4000, "owner still gets in");
  });

  it("closes a guest that sends an oversized update and keeps the document as it was", async () => {
    const f = await fixture({ guestLimits: { messageBytes: 16 * 1024 } });
    const { id } = await ownerWithDoc(f);
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => guest.provider.isSynced, 4000, "guest synced");
    append(guest.doc, "x".repeat(40 * 1024));
    await pause(500);
    expect(await serverText(f, id)).not.toContain("xxxxxxxxxx");
  });

  it("holds the document size cap for guests: a full document turns read-only for them", async () => {
    const f = await fixture({ maxDocBytes: 8 * 1024 });
    const { id } = await ownerWithDoc(f);
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => guest.provider.isSynced, 4000, "guest synced");
    append(guest.doc, "y".repeat(12 * 1024));
    await until(() => guest.notes.some(n => n.t === "full" && n.full), 4000, "document full");
    append(guest.doc, "After full.");
    await pause(300);
    expect(await serverText(f, id)).not.toContain("After full.");
  });

  it("removes a script image a guest writes straight into the document", async () => {
    const f = await fixture();
    const { id } = await ownerWithDoc(f);
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => guest.provider.isSynced, 4000, "guest synced");
    guest.doc.transact(() => {
      const image = new Y.XmlElement("image");
      image.setAttribute("src", "javascript:alert(document.cookie)");
      guest.doc.getXmlFragment(DOC_FRAGMENT).insert(0, [image]);
    });
    await pause(400);
    const pm = await f.live!.docStore.readPm(id);
    expect(JSON.stringify(pm)).not.toContain("javascript:");
  });
});

describe("the kill switch", () => {
  it("stops guest editing with every other non-member view", async () => {
    const f = await fixture({ env: { DUSK_ARTIFACTS_PUBLIC_VIEWING: "0" } });
    const { owner, id } = await ownerWithDoc(f);
    expect((await client(f).call("POST", `/v1/artifacts/${id}/live-token`, { body: {} })).status).toBe(404);
    const forged = f.app.liveTokens.mint({ artifactId: id, accountId: null, role: "viewer" }).token;
    const guest = connect(f, id, forged);
    await until(() => guest.failed.length > 0, 4000, "guest refused");
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5");
    await until(() => mine.provider.isSynced, 4000, "owner keeps access");
    expect(lastMe(mine)).toMatchObject({ writable: true, linkEdit: false });
  });
});

describe("review fixes", () => {
  const versionsOf = async (owner: ReturnType<typeof client>, id: string) =>
    (await owner.call("GET", `/v1/artifacts/${id}/versions?limit=100`)).body.versions as Array<{ n: number; author: { name: string; guest?: true }; guests?: string[] }>;

  it("cuts no version for guest presence while the owner types, and at most one before-guests version", async () => {
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f);
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5", { cookie: cookieOf(owner) });
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => mine.provider.isSynced && guest.provider.isSynced, 4000, "both synced");
    const before = (await versionsOf(owner, id)).length;
    for (let i = 0; i < 30; i++) {
      append(mine.doc, `owner ${i}`);
      await pause(20);
      guest.provider.awareness!.setLocalStateField("cursor", { anchor: i, head: i });
      if (i % 3 === 0) append(guest.doc, `guest ${i}`);
      await pause(30);
    }
    await pause(400);
    expect(await serverText(f, id)).toContain("guest 27");
    expect((await versionsOf(owner, id)).length).toBeLessThanOrEqual(before + 1);
  });

  it("never lets guest history push members' versions out, and keeps guest and before-guests history to their caps", async () => {
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f);
    for (let i = 0; i < 6; i++) expect((await owner.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: `# Trip\n\nMember draft ${i}.\n` } })).status).toBe(201);
    const memberVersions = (await versionsOf(owner, id)).map(v => v.n);
    const cut = (i: number, extra: object) => f.app.service.cutDocVersion(id, { via: "snapshot", author: { accountId: null, guest: "Pip" }, ...extra,
      pm: markdownToDoc(`guest edit ${i}`), markdown: `guest edit ${i}`, ydoc: new Uint8Array() });
    for (let i = 0; i < GUEST_HISTORY.guestVersions + 120; i++) await cut(i, { guests: ["Pip"] });
    for (let i = 0; i < GUEST_HISTORY.baseVersions + 4; i++) await cut(1000 + i, { base: true });
    const all = await f.repo.versionsOf(id);
    for (const n of memberVersions) expect(all.some(v => v.n === n), `member version ${n}`).toBe(true);
    expect(all.filter(v => v.class === "guest").length).toBe(GUEST_HISTORY.guestVersions);
    const bases = all.filter(v => v.class === "base").sort((a, b) => b.n - a.n);
    expect(bases.length).toBe(GUEST_HISTORY.baseVersions);
    expect(bases[0]!.n).toBe(Math.max(...all.map(v => v.n)));
  });

  it("gives a guest nothing on a live room, while a signed-in viewer only reads it", async () => {
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f);
    const guest = connect(f, id, await tokenFor(f, id), "198.51.100.40", { target: "room" });
    await until(() => guest.failed.length > 0, 4000, "guest refused on the room");
    const viewer = client(f);
    await viewer.signIn("acct_viewer", { email: "viewer@qa.dusk.test", name: "Vic" });
    const reader = connect(f, id, await tokenFor(f, id, viewer, {}), "198.51.100.41", { target: "room", cookie: cookieOf(viewer) });
    await until(() => reader.provider.isSynced, 4000, "viewer reads the room");
    expect(lastMe(reader)?.writable).toBe(false);
    reader.doc.getMap("m").set("blob", "z".repeat(1000));
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5", { target: "room", cookie: cookieOf(owner) });
    await until(() => mine.provider.isSynced, 4000, "owner on the room");
    mine.doc.getMap("m").set("ok", 1);
    await pause(300);
    const room = f.live!.hocuspocus.documents.get(`room:${id}`)!;
    expect(room.getMap("m").get("blob")).toBeUndefined();
    expect(room.getMap("m").get("ok")).toBe(1);
    // on the doc itself the signed-in non-member writes through the link, the guest too
    const onDoc = connect(f, id, await tokenFor(f, id, viewer, {}), "198.51.100.41", { cookie: cookieOf(viewer) });
    await until(() => lastMe(onDoc)?.writable === true, 4000, "viewer writes the doc through the link");
  });

  it("stops a presence flood from one address before it reaches the document, and others carry on", async () => {
    const f = await fixture({ guestLimits: { messagesPerClient: 60 } });
    const { owner, id } = await ownerWithDoc(f);
    const flood = connect(f, id, await tokenFor(f, id), "198.51.100.50");
    await until(() => flood.provider.isSynced, 4000, "flooder synced");
    const mine = connect(f, id, await tokenFor(f, id, owner), "203.0.113.5", { cookie: cookieOf(owner) });
    await until(() => mine.provider.isSynced, 4000, "owner synced");
    let reached = 0;
    f.live!.hocuspocus.documents.get(`doc:${id}`)!.awareness.on("update", ({ updated }: { updated: number[] }) => { if (updated.includes(flood.doc.clientID)) reached++; });
    for (let i = 0; i < 400; i++) { flood.provider.awareness!.setLocalStateField("cursor", { anchor: i, head: i }); if (i % 20 === 0) await pause(5); }
    await pause(600);
    expect(reached).toBeLessThan(80);
    const other = connect(f, id, await tokenFor(f, id), "198.51.100.51");
    await until(() => other.provider.isSynced, 4000, "another address still connects");
    append(other.doc, "Still here.");
    await until(async () => (await serverText(f, id)).includes("Still here."), 4000, "another address still writes");
  });

  it("when an artifact's budget runs out, stops the heavy senders and not a light one", async () => {
    const f = await fixture({ guestLimits: { messagesPerArtifact: 120, messagesPerClient: 10_000 } });
    const { id } = await ownerWithDoc(f);
    const light = connect(f, id, await tokenFor(f, id), "198.51.100.60");
    await until(() => light.provider.isSynced, 4000, "light guest synced");
    const heavy = await Promise.all([1, 2, 3, 4].map(async i => connect(f, id, await tokenFor(f, id), `2001:db8:${i}00::1`)));
    await until(() => heavy.every(h => h.provider.isSynced), 4000, "heavy guests synced");
    for (let i = 0; i < 60; i++) for (const h of heavy) { append(h.doc, `heavy ${i}`); await pause(1); }
    await pause(400);
    append(light.doc, "Light still writes.");
    await until(async () => (await serverText(f, id)).includes("Light still writes."), 4000, "light guest still writes");
    expect(await serverText(f, id)).not.toContain("heavy 59");
  });

  it("caps the sockets one address holds open without a session", async () => {
    const f = await fixture({ guestLimits: { socketsPerClient: 3 } });
    const { id } = await ownerWithDoc(f);
    const open = (ip: string) => new Promise<number | "open">((resolve) => {
      const ws = new WebSocket(`${f.url.replace("http:", "ws:")}/v1/live`, { origin: PUBLIC_URL, headers: { "x-forwarded-for": ip } });
      cleanups.push(() => ws.terminate());
      let opened = false;
      ws.on("open", () => { opened = true; setTimeout(() => resolve("open"), 150); });
      ws.on("close", (code) => resolve(opened ? code : 0));
      ws.on("error", () => {});
    });
    expect(await Promise.all([1, 2, 3].map(() => open("198.51.100.80")))).toEqual(["open", "open", "open"]);
    expect(await open("198.51.100.80")).toBe(4429);
    expect(await open("198.51.100.81")).toBe("open");
    void id;
  });

  it("keys IPv6 guests on their /56", () => {
    expect(liveIp("2001:db8:1:ab12::1")).toBe(liveIp("2001:db8:1:abff:ffff::9"));
    expect(liveIp("2001:db8:1:ab12::1")).not.toBe(liveIp("2001:db8:1:ac00::1"));
    expect(liveIp("203.0.113.5")).toBe("203.0.113.5");
  });

  it("lets only a link writer pick a name, never one a member goes by, and rate-limits renames", async () => {
    expect(nameKey("Olive Owner")).toBe(nameKey("  0LIVE  owner "));
    expect(nameKey("Olive Owner")).toBe(nameKey("\u041elive \u041ewner"));
    expect(nameKey("Olive Owner")).toBe(nameKey("Ｏｌｉｖｅ Ｏｗｎｅｒ"));
    const f = await fixture();
    const { owner, id } = await ownerWithDoc(f);
    const fake = connect(f, id, await tokenFor(f, id, client(f), { name: "olive 0wner" }));
    await until(() => !!lastMe(fake), 4000, "impostor connected");
    expect(lastMe(fake)!.user.name).toBe("Guest");
    const guest = connect(f, id, await tokenFor(f, id), "198.51.100.70");
    await until(() => lastMe(guest)?.user.name === "Bright Otter", 4000, "guest named");
    guest.provider.sendStateless(JSON.stringify({ t: "name", name: "Оlive Owner" }));
    await pause(200);
    expect(lastMe(guest)!.user.name).toBe("Bright Otter");
    for (let i = 0; i < 15; i++) guest.provider.sendStateless(JSON.stringify({ t: "name", name: `Name ${i}` }));
    await pause(400);
    // the lookalike attempt was the first of ten renames this minute
    expect(lastMe(guest)!.user.name).toBe("Name 8");
    expect((await owner.call("PUT", `/v1/artifacts/${id}/share`, { body: { linkRole: "view" } })).status).toBe(200);
    const viewer = connect(f, id, await tokenFor(f, id, client(f), { name: "Pretty Name" }), "198.51.100.71");
    await until(() => !!lastMe(viewer), 4000, "view-link visitor connected");
    expect(lastMe(viewer)!.user.name).toBe("Guest");
    await until(() => lastMe(guest)?.user.name === "Guest", 4000, "guest loses the picked name with link editing");
  });

  it("marks a guest's version as a guest's in history", async () => {
    const f = await fixture({ snapshotEveryMs: 50 });
    const { owner, id } = await ownerWithDoc(f);
    const guest = connect(f, id, await tokenFor(f, id));
    await until(() => guest.provider.isSynced, 4000, "guest synced");
    await pause(100);
    append(guest.doc, "Guest wrote this.");
    await pause(150);
    append(guest.doc, "And this, a little later.");
    await until(async () => (await versionsOf(owner, id)).some(v => v.author.guest), 4000, "a guest version");
    expect((await versionsOf(owner, id)).find(v => v.author.guest)).toMatchObject({ author: { name: "Bright Otter", guest: true }, guests: ["Bright Otter"] });
  });

  for (const state of ["taken_down", "under_review"] as const) {
    it(`stops a guest writing within recheckMs once the doc is ${state}, with nothing closing the socket`, async () => {
      const f = await fixture({ guestLimits: { recheckMs: 300 } });
      const { id } = await ownerWithDoc(f);
      const guest = connect(f, id, await tokenFor(f, id));
      await until(() => guest.provider.isSynced, 4000, "guest synced");
      append(guest.doc, "Before.");
      await until(async () => (await serverText(f, id)).includes("Before."), 4000, "first write");
      await f.repo.updateArtifact(id, { state });
      await pause(350);
      append(guest.doc, "After the hold.");
      await pause(400);
      expect(await serverText(f, id)).not.toContain("After the hold.");
    });
  }
});
