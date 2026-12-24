import type { JSONContent } from "@tiptap/core";
import { docToMarkdown } from "../../../shared/artifacts-doc-markdown.ts";
import { cleanDoc, EMPTY_DOC } from "../../../shared/artifacts-doc-schema.ts";
import type { DocStore, DocVersionSink } from "./live/types.ts";

export type { ApplyOptions, DocAuthor, DocStore, DocVersionInput, DocVersionSink } from "./live/types.ts";
export { DocTooLargeError } from "./live/types.ts";

/**
 * Docs kept in this process, for tests and runs without the live documents service: the same contract, with versions
 * cut through the same sink, and no Yjs state.
 */
export function createMemoryDocStore(sink: () => DocVersionSink): DocStore {
  const docs = new Map<string, JSONContent>();
  const dirty = new Set<string>();
  const last = new Map<string, number>();
  const read = (id: string) => structuredClone(docs.get(id) ?? EMPTY_DOC);
  async function cut(id: string, input: { via: "bot" | "editor" | "restore" | "snapshot"; author: { accountId: string | null; botName?: string }; note?: string; name?: string }) {
    const pm = read(id);
    const n = await sink().cutDocVersion(id, { ...input, pm, markdown: docToMarkdown(pm), ydoc: new Uint8Array() });
    dirty.delete(id);
    last.set(id, n);
    return n;
  }
  return {
    async readPm(id) { return read(id); },
    async readMarkdown(id) { return docToMarkdown(read(id)); },
    async checkout(id, author) {
      const version = !dirty.has(id) && last.has(id) ? last.get(id)! : await cut(id, { via: "snapshot", author });
      const pm = read(id);
      return { version, pm, markdown: docToMarkdown(pm), base: new Uint8Array() };
    },
    async applyPm(id, pm, author, options = {}) {
      if (docs.has(id) && dirty.has(id)) await cut(id, { via: "snapshot", author });
      docs.set(id, cleanDoc(pm));
      const version = await cut(id, { via: options.via ?? "bot", author, note: options.note });
      return { version, pm: read(id) };
    },
    async snapshot(id, author, name) { return cut(id, { via: "snapshot", author, name: name?.slice(0, 200) }); },
  };
}
