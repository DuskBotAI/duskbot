import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider";
import { prosemirrorJSONToYXmlFragment } from "@tiptap/y-tiptap";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import * as Y from "yjs";
import type { Role } from "../../../../shared/artifacts.ts";
import { docText, markdownToDoc } from "../../../../shared/artifacts-doc-markdown.ts";
import { DOC_FRAGMENT, DOC_IMAGE_MAX_BYTES, docSchema } from "../../../../shared/artifacts-doc-schema.ts";
import { ARTIFACT_LIMITS } from "../../../../shared/artifacts.ts";
import { createLive, LIVE_MAX_MESSAGE_BYTES, LIVE_ROOM_FULL_REASON, PRESENCE_MAX_CLIENTS, type Live } from "./hocuspocus.ts";
import { docJson, memoryDocRepo, memoryVersionSink } from "./persistence.ts";
import type { LiveGrant, LiveNote } from "./types.ts";

const ID = "a" + "doc000000000000000001";
const ORIGIN = "http://artifacts.localhost:5410";

interface Fixture {
  live: Live;
  server: Server;
  url: string;
  repo: ReturnType<typeof memoryDocRepo>;
  sink: ReturnType<typeof memoryVersionSink>;
  tokens: Map<string, LiveGrant>;
  roles: Map<string, Role>;
}

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) await fn();
});

async function start(over: Partial<Pick<Fixture, "repo" | "sink" | "tokens" | "roles">> & { maxDocBytes?: number; snapshotEveryMs?: number; roomPeers?: number } = {}): Promise<Fixture> {
  const repo = over.repo ?? memoryDocRepo();
  const sink = over.sink ?? memoryVersionSink();
  const tokens = over.tokens ?? new Map<string, LiveGrant>();
  const roles = over.roles ?? new Map<string, Role>();
  const live = createLive({
    verifyLiveToken: (t) => tokens.get(t) ?? null,
    currentRole: (g) => roles.get(g.accountId ?? "") ?? g.role,
    allowedOrigins: [ORIGIN],
    repo,
    sink,
    maxDocBytes: over.maxDocBytes,
    roomPeers: over.roomPeers,
    snapshotEveryMs: over.snapshotEveryMs,
    debounceMs: 30,
    maxDebounceMs: 100,
    log: () => {},
  });
  const server = createServer((_, res) => res.end());
  server.on("upgrade", (req, socket, head) => {
    if (!live.handleUpgrade(req, socket, head)) socket.destroy();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/v1/live`;
  const fx = { live, server, url, repo, sink, tokens, roles };
  cleanups.push(async () => {
    await live.destroy();
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });
  return fx;
}

function grant(fx: Fixture, token: string, accountId: string | null, role: Role, name = accountId ?? "anon", artifactId = ID): string {
  fx.tokens.set(token, { artifactId, accountId, role, name });
  return token;
}

interface Client {
  doc: Y.Doc;
  provider: HocuspocusProvider;
  notes: LiveNote[];
  failed: string[];
  socket: HocuspocusProviderWebsocket;
  raw: Buffer[];
}

function connect(fx: Fixture, token: string, opts: { origin?: string; name?: string; doc?: Y.Doc } = {}): Client {
  const origin = opts.origin ?? ORIGIN;
  const raw: Buffer[] = [];
  class OriginSocket extends WebSocket {
    constructor(url: string, protocols?: string | string[]) {
      super(url, protocols, { origin });
      this.on("message", (data: Buffer) => raw.push(Buffer.from(data)));
    }
  }
  const socket = new HocuspocusProviderWebsocket({ url: fx.url, WebSocketPolyfill: OriginSocket, maxAttempts: 1, delay: 50, minDelay: 50 });
  const doc = opts.doc ?? new Y.Doc();
  const client: Client = { doc, notes: [], failed: [], socket, raw, provider: null as unknown as HocuspocusProvider };
  client.provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: opts.name ?? `doc:${ID}`,
    token,
    document: doc,
    onStateless: ({ payload }) => client.notes.push(JSON.parse(payload) as LiveNote),
    onAuthenticationFailed: ({ reason }) => client.failed.push(reason),
  });
  client.provider.attach();
  cleanups.push(() => {
    client.provider.destroy();
    socket.destroy();
  });
  return client;
}

async function until(cond: () => boolean, ms = 3000, what = "condition"): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 15));
  }
}

const text = (doc: Y.Doc) => docText(docJson(doc));
function paragraphText(doc: Y.Doc, i: number): Y.XmlText {
  return (doc.getXmlFragment(DOC_FRAGMENT).get(i) as Y.XmlElement).get(0) as Y.XmlText;
}
function seed(doc: Y.Doc, md: string): void {
  prosemirrorJSONToYXmlFragment(docSchema(), markdownToDoc(md), doc.getXmlFragment(DOC_FRAGMENT));
}

describe("live documents", () => {
  it("two editors converge on concurrent edits", async () => {
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner", "Ada"));
    await until(() => a.provider.isSynced, 3000, "a synced");
    seed(a.doc, "one\n\ntwo\n\nthree");
    const b = connect(fx, grant(fx, "tb", "acc_b", "editor", "Bo"));
    await until(() => b.provider.isSynced && text(b.doc) === "one\ntwo\nthree", 3000, "b has the seed");

    paragraphText(a.doc, 0).insert(3, " from Ada");
    paragraphText(b.doc, 2).insert(5, " from Bo");
    const want = "one from Ada\ntwo\nthree from Bo";
    await until(() => text(a.doc) === want && text(b.doc) === want, 3000, "convergence");
    expect(a.notes.find((n) => n.t === "me")).toMatchObject({ t: "me", writable: true, user: { name: "Ada" } });
  });

  it("refuses a viewer's write and tells the viewer it is read-only", async () => {
    const fx = await start();
    const editor = connect(fx, grant(fx, "te", "acc_e", "editor"));
    await until(() => editor.provider.isSynced);
    seed(editor.doc, "hello");
    const viewer = connect(fx, grant(fx, "tv", "acc_v", "viewer"));
    await until(() => text(viewer.doc) === "hello", 3000, "viewer sees content");
    expect(viewer.provider.authorizedScope).toBe("readonly");
    expect(viewer.notes.find((n) => n.t === "me")).toMatchObject({ writable: false });

    paragraphText(viewer.doc, 0).insert(5, " hacked");
    await new Promise((r) => setTimeout(r, 300));
    expect(text(editor.doc)).toBe("hello");
    const conn = await fx.live.hocuspocus.openDirectConnection(`doc:${ID}`);
    expect(text(conn.document!)).toBe("hello");
    await conn.disconnect();
  });

  it("refuses bad tokens, another artifact's token, a revoked role and foreign origins", async () => {
    const fx = await start();
    const bad = connect(fx, "nope");
    const other = connect(fx, grant(fx, "to", "acc_o", "editor", "o", "a" + "doc000000000000000002"));
    fx.roles.set("acc_r", "none");
    const revoked = connect(fx, grant(fx, "tr", "acc_r", "editor"));
    await until(() => bad.failed.length > 0 && other.failed.length > 0 && revoked.failed.length > 0, 3000, "auth failures");

    const res = await new Promise<number>((resolve) => {
      const ws = new WebSocket(fx.url, { origin: "https://evil.test" });
      ws.on("unexpected-response", (_, r) => resolve(r.statusCode ?? 0));
      ws.on("open", () => resolve(101));
      ws.on("error", () => {});
    });
    expect(res).toBe(403);
  });

  it("anonymous link viewers read live but appear as Guest", async () => {
    const fx = await start();
    const anon = connect(fx, grant(fx, "tn", null, "viewer", "Mallory"));
    await until(() => anon.notes.some((n) => n.t === "me"));
    expect(anon.notes.find((n) => n.t === "me")).toMatchObject({ user: { name: "Guest" }, writable: false });
  });

  it("anonymous viewers never receive a collaborator's name or avatar, signed-in people do", async () => {
    const fx = await start();
    fx.tokens.set("ta", { artifactId: ID, accountId: "acc_a", role: "owner", name: "Ada Lovelace", avatarUrl: "https://dusk.bot/ada.png" });
    const ada = connect(fx, "ta");
    await until(() => ada.provider.isSynced);
    ada.provider.awareness!.setLocalStateField("cursor", { anchor: 1, head: 1 });
    await until(() => [...fx.live.hocuspocus.documents.get(`doc:${ID}`)!.awareness.getStates().values()].some((s) => s.user?.name === "Ada Lovelace"), 3000, "server has Ada");

    const anon = connect(fx, grant(fx, "tn", null, "viewer", "Mallory"));
    const member = connect(fx, grant(fx, "tm", "acc_m", "viewer", "Morgan Member"));
    await until(() => anon.provider.isSynced && member.provider.isSynced);
    ada.provider.awareness!.setLocalStateField("cursor", { anchor: 2, head: 2 });
    anon.provider.awareness!.setLocalStateField("cursor", null);
    const others = (c: Client) => [...c.provider.awareness!.getStates().entries()].filter(([id]) => id !== c.doc.clientID).map(([, s]) => s);
    await until(() => others(anon).some((s) => s.user?.name === "Someone"), 3000, "anon sees someone");
    await until(() => others(member).some((s) => s.user?.name === "Ada Lovelace"), 3000, "member sees Ada");
    await new Promise((r) => setTimeout(r, 200));

    const seen = others(anon);
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) {
      expect(s.user.name).toBe("Someone");
      expect(s.user.avatarUrl).toBeUndefined();
      expect(s.user.id).toMatch(/^p\d+$/);
    }
    const ada0 = others(member).find((s) => s.user?.name === "Ada Lovelace")!;
    expect(seen.some((s) => s.user.color === ada0.user.color)).toBe(true);
    expect(ada0.user.avatarUrl).toBe("https://dusk.bot/ada.png");
    expect(others(member).some((s) => s.user?.name === "Someone")).toBe(false);

    const bytes = Buffer.concat(anon.raw);
    expect(anon.raw.length).toBeGreaterThan(2);
    for (const leak of ["Ada Lovelace", "ada.png", "Morgan Member", ada0.user.id]) expect(bytes.includes(Buffer.from(leak))).toBe(false);
  });

  it("reloads the stored state after a server restart", async () => {
    const repo = memoryDocRepo();
    const tokens = new Map<string, LiveGrant>();
    const first = await start({ repo, tokens });
    const a = connect(first, grant(first, "ta", "acc_a", "owner"));
    await until(() => a.provider.isSynced);
    seed(a.doc, "# Saved\n\nsurvives a restart");
    const stored = () => {
      const state = repo.states.get(`doc:${ID}`);
      if (!state) return "";
      const d = new Y.Doc();
      Y.applyUpdate(d, state);
      return text(d);
    };
    await until(() => stored() === "Saved\nsurvives a restart", 3000, "stored");
    for (const fn of cleanups.splice(0).reverse()) await fn();

    const second = await start({ repo, tokens });
    const b = connect(second, "ta");
    await until(() => text(b.doc) === "Saved\nsurvives a restart", 3000, "reloaded");
  });

  it("merges an offline client's edits on reconnect", async () => {
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner"));
    await until(() => a.provider.isSynced);
    seed(a.doc, "shared line");
    const b = connect(fx, grant(fx, "tb", "acc_b", "editor"));
    await until(() => text(b.doc) === "shared line");

    b.socket.disconnect();
    b.socket.shouldConnect = false;
    await until(() => b.socket.status === "disconnected", 3000, "b offline");
    paragraphText(b.doc, 0).insert(0, "B: ");
    paragraphText(a.doc, 0).insert(11, " +A");
    await new Promise((r) => setTimeout(r, 150));
    expect(text(a.doc)).toBe("shared line +A");
    expect(b.provider.hasUnsyncedChanges).toBe(true);

    await b.socket.connect();
    await until(() => text(a.doc) === "B: shared line +A" && text(b.doc) === "B: shared line +A", 4000, "merge after reconnect");
    await until(() => !b.provider.hasUnsyncedChanges, 2000, "b synced");
  });

  it("a bot rewrite based on what it read keeps a concurrent human edit", async () => {
    const fx = await start();
    const human = connect(fx, grant(fx, "th", "acc_h", "owner", "Hana"));
    await until(() => human.provider.isSynced);
    seed(human.doc, "intro\n\nmiddle\n\nending");
    await until(() => fx.live.hocuspocus.documents.get(`doc:${ID}`)?.getXmlFragment(DOC_FRAGMENT).length === 3, 3000, "server has seed");

    const read = await fx.live.docStore.checkout(ID, { accountId: "acc_h", botName: "Nova" });
    expect(read.markdown).toBe("intro\n\nmiddle\n\nending\n");

    paragraphText(human.doc, 2).insert(6, " edited by Hana");
    const serverDoc = fx.live.hocuspocus.documents.get(`doc:${ID}`)!;
    await until(() => text(serverDoc).includes("Hana"), 3000, "server has human edit");

    const botMd = read.markdown.replace("intro", "Intro, rewritten by Nova");
    const out = await fx.live.docStore.applyPm(ID, markdownToDoc(botMd), { accountId: "acc_h", botName: "Nova" }, { base: read.base });
    const want = "Intro, rewritten by Nova\nmiddle\nending edited by Hana";
    expect(docText(out.pm)).toBe(want);
    await until(() => text(human.doc) === want, 3000, "human sees merge");

    const versions = fx.sink.versions.get(ID)!;
    expect(versions.map((v) => v.via)).toEqual(["snapshot", "snapshot", "bot"]);
    expect(versions.at(-1)!.markdown).toContain("Nova");
    expect(human.notes.some((n) => n.t === "version" && n.via === "bot")).toBe(true);
  });

  it("a bot write without a base makes the document equal to it", async () => {
    const fx = await start();
    const created = await fx.live.docStore.applyPm(ID, markdownToDoc("# New\n\nfrom a bot"), { accountId: "acc", botName: "Nova" });
    expect(created.version).toBe(1);
    expect(await fx.live.docStore.readMarkdown(ID)).toBe("# New\n\nfrom a bot\n");
    const c = connect(fx, grant(fx, "tc", "acc", "owner"));
    await until(() => text(c.doc) === "New\nfrom a bot");
    await expect(fx.live.docStore.applyPm(ID, { type: "doc", content: [{ type: "script" }] }, { accountId: "acc" })).rejects.toThrow();
  });

  it("makes editing read-only once the document passes its size cap", async () => {
    const fx = await start({ maxDocBytes: 4000 });
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner"));
    await until(() => a.provider.isSynced);
    seed(a.doc, "start");
    paragraphText(a.doc, 0).insert(5, "x".repeat(5000));
    await until(() => a.notes.some((n) => n.t === "full" && n.full), 3000, "full note");
    const server = fx.live.hocuspocus.documents.get(`doc:${ID}`)!;
    const before = text(server);
    paragraphText(a.doc, 0).insert(0, "more ");
    await new Promise((r) => setTimeout(r, 250));
    expect(text(server)).toBe(before);
    await expect(fx.live.docStore.applyPm(ID, markdownToDoc("y".repeat(6000)), { accountId: "acc_a" })).rejects.toThrow(/size limit/);

    const late = connect(fx, grant(fx, "tl", "acc_l", "editor"));
    await until(() => late.notes.some((n) => n.t === "full" && n.full), 3000, "late joiner told");
  });

  it("a full room turns away another reader with room-full, never the owner or an editor", async () => {
    const fx = await start({ roomPeers: 2 });
    const readers = [connect(fx, grant(fx, "r1", null, "viewer")), connect(fx, grant(fx, "r2", null, "viewer"))];
    await until(() => readers.every((r) => r.provider.isSynced), 3000, "readers synced");
    const late = connect(fx, grant(fx, "r3", "acc_late", "viewer"));
    await until(() => late.failed.length > 0, 3000, "late reader refused");
    expect(late.failed).toEqual([LIVE_ROOM_FULL_REASON]);
    const owner = connect(fx, grant(fx, "to", "acc_o", "owner"));
    const editor = connect(fx, grant(fx, "te", "acc_e", "editor"));
    await until(() => owner.provider.isSynced && editor.provider.isSynced, 3000, "owner and editor let in");
    expect([owner.failed, editor.failed]).toEqual([[], []]);
    const denied = connect(fx, "nope");
    await until(() => denied.failed.length > 0, 3000, "bad token refused");
    expect(denied.failed).toEqual(["permission-denied"]);
  });

  it("takes a single update bigger than a few pasted images without closing the socket", async () => {
    expect(LIVE_MAX_MESSAGE_BYTES).toBeGreaterThan(ARTIFACT_LIMITS.docStateBytes);
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner"));
    await until(() => a.provider.isSynced);
    seed(a.doc, "start");
    const big = "x".repeat(5 * 1024 * 1024);
    paragraphText(a.doc, 0).insert(5, big);
    const stored = () => { const server = fx.live.hocuspocus.documents.get(`doc:${ID}`); return server ? text(server).length : 0; };
    await until(() => stored() === 5 + big.length, 10_000, "big update stored");
    expect(a.socket.status).toBe("connected");
  }, 20_000);

  it("closeArtifact drops connections and a revoked person cannot come back", async () => {
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "editor"));
    await until(() => a.provider.isSynced);
    fx.roles.set("acc_a", "none");
    fx.live.closeArtifact(ID);
    await until(() => a.failed.length > 0 || fx.live.hocuspocus.getConnectionsCount() === 0, 3000, "dropped");
    await new Promise((r) => setTimeout(r, 300));
    expect(fx.live.hocuspocus.getConnectionsCount()).toBe(0);
  });

  it("closeArtifact alone still stores the last edits, so a share change loses nothing", async () => {
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner"));
    await until(() => a.provider.isSynced);
    seed(a.doc, "typed just before a share change");
    await until(() => fx.live.hocuspocus.documents.get(`doc:${ID}`)?.getXmlFragment(DOC_FRAGMENT).length === 1, 3000, "server has it");
    fx.live.closeArtifact(ID);
    await until(() => fx.repo.states.has(`doc:${ID}`), 3000, "stored after close");
  });

  it("purgeArtifact unloads the document and nothing can store it back", async () => {
    const fx = await start({ snapshotEveryMs: 0 });
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner"));
    await until(() => a.provider.isSynced);
    seed(a.doc, "about to be purged");
    await until(() => fx.repo.states.has(`doc:${ID}`), 3000, "first store");
    paragraphText(a.doc, 0).insert(0, "late edit ");
    await until(() => text(fx.live.hocuspocus.documents.get(`doc:${ID}`)!).startsWith("late edit"), 3000, "late edit on server");
    const versionsBefore = fx.sink.versions.get(ID)?.length ?? 0;

    await fx.live.purgeArtifact(ID);
    expect(fx.live.hocuspocus.documents.has(`doc:${ID}`)).toBe(false);
    expect(fx.repo.states.has(`doc:${ID}`)).toBe(false);
    await new Promise((r) => setTimeout(r, 400));
    expect(fx.repo.states.has(`doc:${ID}`)).toBe(false);
    expect(fx.live.hocuspocus.documents.has(`doc:${ID}`)).toBe(false);
    expect(fx.sink.versions.get(ID)?.length ?? 0).toBe(versionsBefore);
    await expect(fx.live.docStore.applyPm(ID, markdownToDoc("resurrect"), { accountId: "acc_a" })).rejects.toThrow(/purged/);
    expect(fx.repo.states.has(`doc:${ID}`)).toBe(false);

    const again = connect(fx, grant(fx, "tb", "acc_a", "owner"));
    await until(() => again.failed.length > 0, 3000, "reconnect refused");
  });

  it("presence names come from the server, and a client cannot remove another's caret", async () => {
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner", "Ada"));
    const b = connect(fx, grant(fx, "tb", "acc_b", "editor", "Bo"));
    await until(() => a.provider.isSynced && b.provider.isSynced);
    a.provider.awareness!.setLocalStateField("user", { name: "The Owner", color: "#000" });
    b.provider.awareness!.setLocalStateField("cursor", { anchor: 1 });
    await until(() => [...b.provider.awareness!.getStates().values()].some((s) => s.user?.name === "Ada"), 3000, "b sees a");
    const seen = [...b.provider.awareness!.getStates().values()].map((s) => s.user?.name).filter(Boolean);
    expect(seen).not.toContain("The Owner");
    await until(() => [...a.provider.awareness!.getStates().values()].some((s) => s.user?.name === "Bo"), 3000, "a sees b");

    const bId = b.doc.clientID;
    const forged = new Map(a.provider.awareness!.getStates());
    expect(forged.has(bId)).toBe(true);
    const { removeAwarenessStates } = await import("y-protocols/awareness");
    removeAwarenessStates(a.provider.awareness!, [bId], "forge");
    await new Promise((r) => setTimeout(r, 300));
    const server = fx.live.hocuspocus.documents.get(`doc:${ID}`)!;
    expect(server.awareness.getStates().has(bId)).toBe(true);
  });

  it("keeps at most a few presence entries per connection, so one socket cannot flood a room with carets", async () => {
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "editor", "Ada"));
    await until(() => a.provider.isSynced);
    a.provider.awareness!.setLocalStateField("cursor", { anchor: 1 });
    const server = fx.live.hocuspocus.documents.get(`doc:${ID}`)!;
    await until(() => server.awareness.getStates().has(a.doc.clientID), 3000, "own presence");
    const { Awareness, encodeAwarenessUpdate, applyAwarenessUpdate } = await import("y-protocols/awareness");
    const fakes = Array.from({ length: 30 }, () => {
      const fake = new Awareness(new Y.Doc());
      fake.setLocalState({ cursor: { anchor: 1 } });
      return fake;
    });
    for (const fake of fakes) applyAwarenessUpdate(a.provider.awareness!, encodeAwarenessUpdate(fake, [fake.clientID]), "forge");
    a.provider.awareness!.setLocalStateField("cursor", { anchor: 2 });
    await until(() => server.awareness.getStates().get(a.doc.clientID)?.cursor?.anchor === 2, 3000, "latest own presence");
    await new Promise((r) => setTimeout(r, 200));
    const held = [...server.awareness.getStates().keys()].filter((id) => id !== a.doc.clientID);
    expect(held.length).toBeGreaterThan(0);
    expect(held.length).toBeLessThanOrEqual(PRESENCE_MAX_CLIENTS - 1);
    // a second person still shows up
    const b = connect(fx, grant(fx, "tb", "acc_b", "editor", "Bo"));
    await until(() => b.provider.isSynced);
    b.provider.awareness!.setLocalStateField("cursor", { anchor: 1 });
    await until(() => server.awareness.getStates().has(b.doc.clientID), 3000, "second person's presence");
  });

  it("removes an image cleanDoc would refuse when an editor's socket writes it, for everyone", async () => {
    const fx = await start();
    const a = connect(fx, grant(fx, "ta", "acc_a", "editor", "Ada"));
    const b = connect(fx, grant(fx, "tb", "acc_b", "viewer", "Bo"));
    await until(() => a.provider.isSynced && b.provider.isSynced);
    const srcs = (doc: Y.Doc) => doc.getXmlFragment(DOC_FRAGMENT).toArray().filter((node): node is Y.XmlElement => node instanceof Y.XmlElement && node.nodeName === "image").map((node) => node.getAttribute("src"));
    const image = (src: string) => { const node = new Y.XmlElement("image"); node.setAttribute("src", src); return node; };
    const good = "https://images.example.test/ok.png";
    a.doc.transact(() => a.doc.getXmlFragment(DOC_FRAGMENT).insert(0, [image("http://tracker.example.test/p.gif"), image(good), image("javascript:alert(1)"),
      image(`data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}`), image(`data:image/png;base64,${"A".repeat(Math.ceil(DOC_IMAGE_MAX_BYTES * 4 / 3) + 8)}`)]));
    const server = () => fx.live.hocuspocus.documents.get(`doc:${ID}`)!;
    await until(() => srcs(server()).length === 1 && srcs(a.doc).length === 1 && srcs(b.doc).length === 1, 5000, "unsafe images removed everywhere");
    expect(srcs(server())).toEqual([good]);
    expect(srcs(b.doc)).toEqual([good]);
    // changing a kept image's src to an unsafe one removes it too
    (a.doc.getXmlFragment(DOC_FRAGMENT).get(0) as Y.XmlElement).setAttribute("src", "http://tracker.example.test/p.gif");
    await until(() => srcs(server()).length === 0 && srcs(b.doc).length === 0, 3000, "changed image removed");
  });

  it("cuts a snapshot version after the interval while edits come in", async () => {
    const fx = await start({ snapshotEveryMs: 0 });
    const a = connect(fx, grant(fx, "ta", "acc_a", "owner"));
    await until(() => a.provider.isSynced);
    seed(a.doc, "draft");
    await until(() => (fx.sink.versions.get(ID)?.length ?? 0) >= 1, 3000, "snapshot");
    expect(fx.sink.versions.get(ID)![0]).toMatchObject({ via: "snapshot", author: { accountId: "acc_a" }, markdown: "draft\n" });
  });

  it("keeps room documents separate from the doc", async () => {
    const fx = await start();
    const r = connect(fx, grant(fx, "tr", "acc_r", "viewer"), { name: `room:${ID}` });
    await until(() => r.provider.isSynced, 3000, "room synced");
    const junk = connect(fx, grant(fx, "tj", "acc_j", "owner"), { name: "other:thing" });
    await until(() => junk.failed.length > 0, 3000, "unknown document refused");
  });
});
