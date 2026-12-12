import type { Document, Extension, Hocuspocus } from "@hocuspocus/server";
import { yXmlFragmentToProsemirrorJSON } from "@tiptap/y-tiptap";
import type { JSONContent } from "@tiptap/core";
import { Binary, type Db } from "mongodb";
import * as Y from "yjs";
import { ARTIFACT_LIMITS } from "../../../../shared/artifacts.ts";
import { docToMarkdown } from "../../../../shared/artifacts-doc-markdown.ts";
import { cleanDoc, DOC_FRAGMENT, EMPTY_DOC, isSafeImageSrc } from "../../../../shared/artifacts-doc-schema.ts";
import type { DocAuthor, DocVersionInput, DocVersionSink, LiveDocRepo, LiveNote } from "./types.ts";
import type { LiveContext } from "./hocuspocus.ts";

export const SNAPSHOT_EVERY_MS = 10 * 60 * 1000;

export function memoryDocRepo(): LiveDocRepo & { states: Map<string, Uint8Array> } {
  const states = new Map<string, Uint8Array>();
  return {
    states,
    load: async (name) => states.get(name) ?? null,
    store: async (name, state) => void states.set(name, state.slice()),
    remove: async (name) => void states.delete(name),
  };
}

interface DocRow {
  _id: string;
  state: Binary;
  bytes: number;
  updatedAt: Date;
}

export function mongoDocRepo(db: Db): LiveDocRepo {
  const docs = db.collection<DocRow>("artifact_docs");
  return {
    async load(name) {
      const row = await docs.findOne({ _id: name }, { projection: { state: 1 } });
      return row ? new Uint8Array(row.state.buffer) : null;
    },
    async store(name, state) {
      await docs.replaceOne({ _id: name }, { state: new Binary(state), bytes: state.byteLength, updatedAt: new Date() }, { upsert: true });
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
  /** the state link writers start from is in a version; false again once someone else changes it */
  keptForGuests: boolean;
  lastBaseAt?: number;
  keeping?: Promise<void>;
}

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
      t = { lastCutAt: this.now(), dirty: false, author: { accountId: null }, full: false, guests: new Set(), keptForGuests: false };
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
  }

  async onChange({ documentName, transactionOrigin }: { documentName: string; transactionOrigin: unknown }): Promise<void> {
    const origin = transactionOrigin as { source?: string; connection?: { context?: LiveContext } } | undefined;
    if (origin?.source !== "connection") return;
    const t = this.track(documentName);
    t.dirty = true;
    const ctx = origin.connection?.context;
    if (!ctx) return;
    if (ctx.grant.accountId === null) {
      t.author = { accountId: null, guest: ctx.user.name };
      if (t.guests.size < GUESTS_PER_VERSION) t.guests.add(ctx.user.name);
    } else t.author = { accountId: ctx.grant.accountId };
    if (!ctx.viaLink) t.keptForGuests = false;
  }

  /**
   * Makes sure the document as it is now is a version before a link writer changes it: cuts one (a "base" version, kept
   * apart from both members' and guests' history) when it changed since the last version. Security: at most one per
   * `snapshotEveryMs` per document, and none while only link writers have changed it since the last.
   */
  async keepBeforeGuests(name: string, document: Document): Promise<void> {
    const t = this.track(name);
    if (t.keptForGuests || (t.lastBaseAt !== undefined && this.now() - t.lastBaseAt < this.snapshotEveryMs)) return;
    t.keeping ??= (async () => {
      if (t.dirty || t.lastVersion === undefined) await this.cut(name, document, { via: "snapshot", author: t.author, base: true });
      t.keptForGuests = true;
      t.lastBaseAt = this.now();
    })().finally(() => { t.keeping = undefined; });
    await t.keeping;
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
    await this.repo.store(name, state);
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

  async cut(name: string, document: Document, v: Pick<DocVersionInput, "via" | "author" | "note" | "name" | "base">): Promise<number> {
    const artifact = artifactOf(name);
    if (!artifact) throw new Error(`not an artifact document: ${name}`);
    if (this.purged.has(name)) throw new Error(`purged: ${name}`);
    const pm = docJson(document);
    const t = this.track(name);
    const guests = [...t.guests];
    const n = await this.sink.cutDocVersion(artifact.id, { ...v, ...(guests.length ? { guests } : {}), pm, markdown: docToMarkdown(pm), ydoc: Y.encodeStateAsUpdate(document) });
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
