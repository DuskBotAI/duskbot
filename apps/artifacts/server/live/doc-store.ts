import type { Hocuspocus } from "@hocuspocus/server";
import { prosemirrorJSONToYDoc, updateYFragment } from "@tiptap/y-tiptap";
import * as Y from "yjs";
import { docToMarkdown } from "../../../../shared/artifacts-doc-markdown.ts";
import { cleanDoc, DOC_FRAGMENT, docSchema, liveDocName } from "../../../../shared/artifacts-doc-schema.ts";
import { docJson, type LivePersistence } from "./persistence.ts";
import { DocTooLargeError, type DocStore } from "./types.ts";

/** True when every change in `base` is already in the live document, so a diff made on top of it applies cleanly. */
function descendsFrom(document: Y.Doc, base: Uint8Array): boolean {
  try {
    const have = Y.encodeStateVector(document);
    const live = Y.decodeStateVector(have);
    for (const [client, clock] of Y.decodeStateVector(Y.encodeStateVectorFromUpdate(base))) if ((live.get(client) ?? 0) < clock) return false;
    return true;
  } catch {
    return false;
  }
}

export function createDocStore(hocuspocus: Hocuspocus, persistence: LivePersistence, maxBytes?: number): DocStore {
  const chains = new Map<string, Promise<unknown>>();

  /** One write at a time per document, in arrival order. */
  function serial<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const prev = chains.get(name) ?? Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    chains.set(name, next);
    void next.finally(() => {
      if (chains.get(name) === next) chains.delete(name);
    }).catch(() => {});
    return next;
  }

  async function withDoc<T>(id: string, fn: (conn: Awaited<ReturnType<Hocuspocus["openDirectConnection"]>>) => Promise<T>): Promise<T> {
    const conn = await hocuspocus.openDirectConnection(liveDocName("doc", id));
    try {
      return await fn(conn);
    } finally {
      await conn.disconnect();
    }
  }

  const store: DocStore = {
    async readPm(id) {
      return withDoc(id, async (conn) => docJson(conn.document!));
    },

    checkout(id, author) {
      const name = liveDocName("doc", id);
      return serial(name, () =>
        withDoc(id, async (conn) => {
          const document = conn.document!;
          const version = await persistence.currentVersion(name, document, author);
          const pm = docJson(document);
          return { version, pm, markdown: docToMarkdown(pm), base: Y.encodeStateAsUpdate(document) };
        }),
      );
    },

    async readMarkdown(id) {
      return docToMarkdown(await store.readPm(id));
    },

    async applyPm(id, pm, author, options = {}) {
      const clean = cleanDoc(pm);
      const limit = maxBytes ?? persistence.maxBytes;
      if (Y.encodeStateAsUpdate(prosemirrorJSONToYDoc(docSchema(), clean, DOC_FRAGMENT)).byteLength > limit) {
        throw new DocTooLargeError("This document is at its size limit");
      }
      const name = liveDocName("doc", id);
      return serial(name, () =>
        withDoc(id, async (conn) => {
          const document = conn.document!;
          if (document.getXmlFragment(DOC_FRAGMENT).length > 0) await persistence.cutIfDirty(name, document, author);
          const target = docSchema().nodeFromJSON(clean);
          const base = options.base && descendsFrom(document, options.base) ? options.base : null;
          await conn.transact((doc) => {
            if (!base) {
              updateYFragment(doc, doc.getXmlFragment(DOC_FRAGMENT), target, { mapping: new Map(), isOMark: new Map() });
              return;
            }
            const fork = new Y.Doc();
            Y.applyUpdate(fork, base);
            updateYFragment(fork, fork.getXmlFragment(DOC_FRAGMENT), target, { mapping: new Map(), isOMark: new Map() });
            Y.applyUpdate(doc, Y.encodeStateAsUpdate(fork, Y.encodeStateVectorFromUpdate(base)));
            fork.destroy();
          });
          await persistence.storeNow(name, document);
          const version = await persistence.cut(name, document, { via: options.via ?? "bot", author, note: options.note });
          return { version, pm: docJson(document) };
        }),
      );
    },

    snapshot(id, author, versionName) {
      const name = liveDocName("doc", id);
      return serial(name, () =>
        withDoc(id, async (conn) => {
          await persistence.storeNow(name, conn.document!);
          return persistence.cut(name, conn.document!, { via: "snapshot", author, name: versionName?.slice(0, 200) });
        }),
      );
    },
  };
  return store;
}
