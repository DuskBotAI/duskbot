import type { Document, Extension, Hocuspocus } from "@hocuspocus/server";
import { yXmlFragmentToProsemirrorJSON } from "@tiptap/y-tiptap";
import type { JSONContent } from "@tiptap/core";
import { Binary, type Db } from "mongodb";
import * as Y from "yjs";
import { ARTIFACT_LIMITS } from "../../../../shared/artifacts.ts";
import { docToMarkdown } from "../../../../shared/artifacts-doc-markdown.ts";
import { cleanDoc, DOC_FRAGMENT, EMPTY_DOC, isSafeImageSrc } from "../../../../shared/artifacts-doc-schema.ts";
import type { DocAuthor, DocMeta, DocVersionInput, DocVersionSink, LiveDocRepo, LiveNote } from "./types.ts";
import type { LiveContext } from "./hocuspocus.ts";

export const SNAPSHOT_EVERY_MS = 10 * 60 * 1000;

export function memoryDocRepo(): LiveDocRepo & { states: Map<string, Uint8Array>; metas: Map<string, DocMeta> } {
  const states = new Map<string, Uint8Array>();
  const metas = new Map<string, DocMeta>();
  return {
    states,
    metas,
    load: async (name) => states.get(name) ?? null,
    store: async (name, state, meta) => {
      states.set(name, state.slice());
      if (meta) metas.set(name, structuredClone(meta));
    },
    remove: async (name) => { states.delete(name); metas.delete(name); },
    loadMeta: async (name) => (metas.has(name) ? structuredClone(metas.get(name)!) : null),
  };
}

interface DocRow {
  _id: string;
  state: Binary;
  bytes: number;
  updatedAt: Date;
  meta?: DocMeta;
}

export function mongoDocRepo(db: Db): LiveDocRepo {
  const docs = db.collection<DocRow>("artifact_docs");
  return {
    async load(name) {
      const row = await docs.findOne({ _id: name }, { projection: { state: 1 } });
      return row ? new Uint8Array(row.state.buffer) : null;
    },
    async store(name, state, meta) {
      await docs.replaceOne({ _id: name }, { state: new Binary(state), bytes: state.byteLength, updatedAt: new Date(), ...(meta ? { meta } : {}) }, { upsert: true });
    },
    async loadMeta(name) {
      const row = await docs.findOne({ _id: name }, { projection: { meta: 1 } });
      return row?.meta ?? null;
    },
    async remove(name) {
      await docs.deleteOne({ _id: name });
    },
  };
}

export function memoryVersionSink(): DocVersionSink & { versions: Map<string, DocVersionInput[]> } {
  const versions = new Map<string, DocVersionInput[]>();
  return {
    versions,
    async cutDocVersion(artifactId, version) {
      const list = versions.get(artifactId) ?? [];
      list.push(version);
      versions.set(artifactId, list);
      return list.length;
    },
  };
}

export function docJson(doc: Y.Doc): JSONContent {
  const json = yXmlFragmentToProsemirrorJSON(doc.getXmlFragment(DOC_FRAGMENT)) as JSONContent;
  return json.content?.length ? cleanDoc(json) : EMPTY_DOC;
}

const SERVER_CLEAN = "dusk-clean";

/** Security: an editor's socket writes Yjs updates straight into the document, past cleanDoc, so every image it adds
 * or changes is checked here and one cleanDoc would refuse is removed, for everyone, in the next transaction. */
export function guardImages(doc: Y.Doc): void {
  const fragment = doc.getXmlFragment(DOC_FRAGMENT);
  const unsafe = (nodes: Iterable<unknown>) => {
    const found: Y.XmlElement[] = [];
    const visit = (node: unknown) => {
      if (!(node instanceof Y.XmlElement)) return;
      if (node.nodeName === "image" && !isSafeImageSrc(node.getAttribute("src"))) found.push(node);
      else for (const child of node.toArray()) visit(child);
    };
    for (const node of nodes) visit(node);
    return found;
  };
  const drop = (nodes: Y.XmlElement[]) => {
    if (!nodes.length) return;
    doc.transact(() => {
      for (const node of nodes) {
        const parent = node.parent as Y.XmlElement | Y.XmlFragment | null;
        const at = parent ? parent.toArray().indexOf(node) : -1;
        if (parent && at >= 0) parent.delete(at, 1);
      }
    }, SERVER_CLEAN);
  };
  drop(unsafe(fragment.toArray()));
  fragment.observeDeep((events) => {
    const touched: unknown[] = [];
    for (const event of events) {
      if (event.target instanceof Y.XmlElement && (event as Y.YXmlEvent).attributesChanged?.size) touched.push(event.target);
      for (const item of event.changes.added) touched.push(...item.content.getContent());
    }
    drop(unsafe(touched));
  });
}

export function artifactOf(name: string): { kind: "doc" | "room"; id: string } | null {
  const m = /^(doc|room):(a[a-z0-9]{21})$/.exec(name);
  return m ? { kind: m[1] as "doc" | "room", id: m[2] } : null;
}

interface DocTrack {
  lastCutAt: number;
  lastVersion?: number;
  dirty: boolean;
  author: DocAuthor;
  full: boolean;
  /** guests who changed the document since the last version */
  guests: Set<string>;
  /** a member (or this server) changed the document since the last version */
  memberDirty: boolean;
  /** the last member to change it, the author of a version cut to keep members' work */
  memberAuthor: DocAuthor;
  /** the state vector when the last version was cut: what is below it is in a version */
  cutSv: Map<number, number>;
  /** Yjs client ids that members or this server wrote with; a guest may never write as one */
  memberClients: Set<number>;
  guestClients: Set<number>;
  lastGuardAt: number;
  guarding?: Promise<void>;
}

/** Security: at most one guard version per document in this time; meanwhile a guest's write that would need another
 * waits (the page is told to slow down), so one guest cannot fill the history or the storage bound with them. */
export const GUARD_EVERY_MS = 60_000;
/** guest client ids kept with a document; a guest id past this is forgotten and treated as unknown (a member's) */
const GUEST_IDS_KEPT = 5000;

/** What a guest's write would do: go ahead; be refused because it writes as a member's client; or wait `ms` because a
 * guard version was cut too recently to cut another. */
export type GuestWrite = "ok" | "forbidden" | { wait: number };

const clientsOf = (update: Uint8Array) => new Set(Y.decodeUpdate(update).structs.map((struct) => struct.id.client));
const vectorOf = (doc: Y.Doc) => Y.decodeStateVector(Y.encodeStateVector(doc));

const GUESTS_PER_VERSION = 20;

/** Loads and stores compacted state, holds the size cap and cuts a snapshot version every 10 minutes of editing. */
export class LivePersistence implements Extension {
  extensionName = "dusk-persistence";
  private readonly repo: LiveDocRepo;
  private readonly sink: DocVersionSink;
  readonly maxBytes: number;
  private readonly snapshotEveryMs: number;
  private readonly now: () => number;
  private readonly tracks = new Map<string, DocTrack>();
  /** Documents of purged artifacts: never loaded, stored or versioned again by this process. */
  private readonly purged = new Set<string>();
  instance: Hocuspocus | null = null;

  constructor(opts: { repo: LiveDocRepo; sink: DocVersionSink; maxBytes?: number; snapshotEveryMs?: number; now?: () => number }) {
    this.repo = opts.repo;
    this.sink = opts.sink;
    this.maxBytes = opts.maxBytes ?? ARTIFACT_LIMITS.docStateBytes;
    this.snapshotEveryMs = opts.snapshotEveryMs ?? SNAPSHOT_EVERY_MS;
    this.now = opts.now ?? Date.now;
  }

  private track(name: string): DocTrack {
    let t = this.tracks.get(name);
    if (!t) {
      t = { lastCutAt: this.now(), dirty: false, author: { accountId: null }, full: false, guests: new Set(), memberDirty: false, memberAuthor: { accountId: null },
        cutSv: new Map(), memberClients: new Set(), guestClients: new Set(), lastGuardAt: 0 };
      this.tracks.set(name, t);
    }
    return t;
  }

  forget(artifactId: string): void {
    this.purged.add(`doc:${artifactId}`);
    this.purged.add(`room:${artifactId}`);
  }

  isPurged(name: string): boolean {
    return this.purged.has(name);
  }

  isFull(name: string): boolean {
    return this.tracks.get(name)?.full ?? false;
  }

  async onLoadDocument({ document, documentName }: { document: Document; documentName: string }): Promise<void> {
    if (this.purged.has(documentName)) return;
    const state = await this.repo.load(documentName);
    if (state) Y.applyUpdate(document, state);
    if (artifactOf(documentName)?.kind === "doc") guardImages(document);
    const t = this.track(documentName);
    t.full = (state?.byteLength ?? 0) > this.maxBytes;
    const meta = await this.repo.loadMeta?.(documentName) ?? null;
    const vector = vectorOf(document);
    if (meta) {
      t.memberClients = new Set(meta.members);
      t.guestClients = new Set(meta.guests);
      t.cutSv = new Map(meta.cutSv);
      t.lastGuardAt = meta.lastGuardAt ?? 0;
    } else {
      // a row from before this was kept: every writer counts as a member (a guest refused for it starts afresh with a
      // new client id), and what the newest version holds is kept
      for (const client of vector.keys()) t.memberClients.add(client);
      const id = artifactOf(documentName)?.id;
      t.cutSv = (id && await this.sink.latestVector?.(id).catch(() => null)) || new Map();
    }
    t.memberDirty = [...vector].some(([client, clock]) => !t.guestClients.has(client) && clock > (t.cutSv.get(client) ?? 0));
  }

  private metaOf(name: string): DocMeta | undefined {
    const t = this.tracks.get(name);
    if (!t || artifactOf(name)?.kind !== "doc") return undefined;
    return { members: [...t.memberClients], guests: [...t.guestClients].slice(-GUEST_IDS_KEPT), cutSv: [...t.cutSv], lastGuardAt: t.lastGuardAt };
  }

  async onChange({ documentName, transactionOrigin, update }: { documentName: string; transactionOrigin: unknown; update: Uint8Array }): Promise<void> {
    const origin = transactionOrigin as { source?: string; connection?: { context?: LiveContext } } | undefined;
    const t = this.track(documentName);
    const ctx = origin?.source === "connection" ? origin.connection?.context : undefined;
    if (ctx?.viaLink) {
      t.dirty = true;
      if (ctx.grant.accountId !== null) t.author = { accountId: ctx.grant.accountId };
      else {
        t.author = { accountId: null, guest: ctx.user.name };
        if (t.guests.size < GUESTS_PER_VERSION) t.guests.add(ctx.user.name);
      }
      return;
    }
    // a member's socket, or this server (a REST or bot write)
    for (const client of clientsOf(update)) t.memberClients.add(client);
    t.memberDirty = true;
    if (origin?.source !== "connection") return;
    t.dirty = true;
    if (ctx) t.author = t.memberAuthor = { accountId: ctx.grant.accountId };
  }

  /**
   * Security invariant: whatever a member wrote stays recoverable from a member's version, whatever guests do after.
   * Before a guest's update is applied: refused when it writes as a member's Yjs client; and when it deletes or
   * replaces anything a member wrote that no version holds yet, a member-class version ("guard") is cut first.
   */
  async guardGuestWrite(name: string, document: Document, update: Uint8Array): Promise<GuestWrite> {
    const t = this.track(name);
    let decoded: ReturnType<typeof Y.decodeUpdate>;
    try { decoded = Y.decodeUpdate(update); } catch { return "forbidden"; }
    for (const struct of decoded.structs) if (t.memberClients.has(struct.id.client)) return "forbidden";
    for (const struct of decoded.structs) t.guestClients.add(struct.id.client);
    await t.guarding;
    if (t.guestClients.size > GUEST_IDS_KEPT * 2) t.guestClients = new Set([...t.guestClients].slice(-GUEST_IDS_KEPT));
    let losesMemberWork = false;
    for (const [client, deletes] of decoded.ds.clients) {
      if (t.guestClients.has(client) && !t.memberClients.has(client)) continue;
      const kept = t.cutSv.get(client) ?? 0;
      if (deletes.some((item) => item.clock + item.len > kept)) { losesMemberWork = true; break; }
    }
    if (losesMemberWork) {
      const wait = t.lastGuardAt + GUARD_EVERY_MS - this.now();
      if (wait > 0) return { wait };
      t.lastGuardAt = this.now();
      t.guarding ??= this.cut(name, document, { via: "snapshot", author: t.memberAuthor, cls: "guard" }).then(() => undefined).finally(() => { t.guarding = undefined; });
      await t.guarding;
    }
    return "ok";
  }

  async onStoreDocument({ document, documentName }: { document: Document; documentName: string }): Promise<void> {
    if (this.purged.has(documentName)) return;
    await this.storeNow(documentName, document);
    const t = this.track(documentName);
    const artifact = artifactOf(documentName);
    if (artifact?.kind === "doc" && t.dirty && this.now() - t.lastCutAt >= this.snapshotEveryMs) {
      await this.cut(documentName, document, { via: "snapshot", author: t.author });
    }
  }

  async afterUnloadDocument({ documentName }: { documentName: string }): Promise<void> {
    this.tracks.delete(documentName);
  }

  async storeNow(name: string, document: Document): Promise<number> {
    if (this.purged.has(name)) throw new Error(`purged: ${name}`);
    const state = Y.encodeStateAsUpdate(document);
    await this.repo.store(name, state, this.metaOf(name));
    this.setFull(name, document, state.byteLength > this.maxBytes);
    return state.byteLength;
  }

  /** The version that holds the live state now, cutting one when the document changed since the last. */
  async currentVersion(name: string, document: Document, author: DocAuthor): Promise<number> {
    const t = this.track(name);
    return !t.dirty && t.lastVersion !== undefined ? t.lastVersion : this.cut(name, document, { via: "snapshot", author });
  }

  /** Cuts a version only when the document changed since the last one. */
  async cutIfDirty(name: string, document: Document, author: DocAuthor): Promise<number | null> {
    return this.track(name).dirty ? this.cut(name, document, { via: "snapshot", author }) : null;
  }

  /** `cls`: "guard" for a version cut to keep members' work from a guest's write; otherwise a version holding members'
   * changes since the last is a member's, and one holding guests' changes only is a guest's */
  async cut(name: string, document: Document, v: Pick<DocVersionInput, "via" | "author" | "note" | "name" | "cls">): Promise<number> {
    const artifact = artifactOf(name);
    if (!artifact) throw new Error(`not an artifact document: ${name}`);
    if (this.purged.has(name)) throw new Error(`purged: ${name}`);
    const pm = docJson(document);
    const t = this.track(name);
    const guests = [...t.guests];
    const cls = v.cls ?? (!t.memberDirty && guests.length ? "guest" : undefined);
    const ydoc = Y.encodeStateAsUpdate(document);
    // what is encoded now is what the version holds, so later changes stay unkept even while this cut is written
    const before = { memberDirty: t.memberDirty, cutSv: t.cutSv };
    t.memberDirty = false;
    t.cutSv = vectorOf(document);
    let n: number;
    try {
      n = await this.sink.cutDocVersion(artifact.id, { ...v, ...(cls ? { cls } : {}), ...(guests.length ? { guests } : {}), pm, markdown: docToMarkdown(pm), ydoc });
    } catch (error) {
      t.memberDirty ||= before.memberDirty;
      t.cutSv = before.cutSv;
      throw error;
    }
    for (const guest of guests) t.guests.delete(guest);
    t.dirty = false;
    t.lastCutAt = this.now();
    t.lastVersion = n;
    broadcast(document, { t: "version", n, via: v.via });
    return n;
  }

  private setFull(name: string, document: Document, full: boolean): void {
    const t = this.track(name);
    if (t.full === full) return;
    t.full = full;
    for (const connection of document.connections.keys()) {
      const ctx = connection.context as LiveContext | undefined;
      connection.readOnly = full || !ctx?.writable;
    }
    broadcast(document, { t: "full", full });
  }
}

export function broadcast(document: Document, note: LiveNote): void {
  document.broadcastStateless(JSON.stringify(note));
}
