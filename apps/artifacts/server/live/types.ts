import type { JSONContent } from "@tiptap/core";
import type { ArtifactVersionMeta, Role } from "../../../../shared/artifacts.ts";

/** What a verified live token grants: one artifact, one account (null for an anonymous viewer), one role. `guest`: the
 * name and caret colour an anonymous visitor picked, shown as a guest and never as an account. */
export interface LiveGrant {
  artifactId: string;
  accountId: string | null;
  role: Role;
  name?: string;
  avatarUrl?: string;
  guest?: { name: string; color?: string };
}

/** What a live connection may do now: its role, and `linkEdit` when it writes only because the link edits. */
export interface LiveAccess {
  role: Role;
  linkEdit: boolean;
}

/** A person as the other people in a document see them. The server sets it; a client cannot claim another name. */
export interface LivePeer {
  id: string;
  name: string;
  color: string;
  avatarUrl?: string;
  /** someone without a dusk bot account (or not signed in); the name is one they picked */
  guest?: true;
}

/** Messages the server sends on the live socket as Hocuspocus stateless payloads (JSON). */
export type LiveNote =
  | { t: "me"; user: LivePeer; writable: boolean; linkEdit: boolean }
  | { t: "full"; full: boolean }
  | { t: "version"; n: number; via: ArtifactVersionMeta["via"] }
  | { t: "slow"; ms: number }
  | { t: "refused" };

/**
 * What the live service knows about who wrote a document, kept with its state so a reload or deploy does not forget it:
 * the Yjs client ids members and guests wrote with, the state vector of the last version, and when the last guard
 * version was cut. A row stored before these existed has none.
 */
export interface DocMeta {
  members: number[];
  guests: number[];
  cutSv: Array<[number, number]>;
  lastGuardAt?: number;
}

/** The compacted Yjs state of each live document (`artifact_docs`). */
export interface LiveDocRepo {
  load(name: string): Promise<Uint8Array | null>;
  store(name: string, state: Uint8Array, meta?: DocMeta): Promise<void>;
  remove(name: string): Promise<void>;
  loadMeta?(name: string): Promise<DocMeta | null>;
}

export interface DocVersionInput {
  via: ArtifactVersionMeta["via"];
  author: DocAuthor;
  /** the names of guests who edited since the last version */
  guests?: string[];
  /** which history the version is kept in: "guard" keeps members' work from a guest's write, "guest" holds guests'
   * changes only; absent, a member's version */
  cls?: "guest" | "guard";
  note?: string;
  name?: string;
  pm: JSONContent;
  markdown: string;
  ydoc: Uint8Array;
}

/** Where cut versions go (`artifact_versions` plus the object store); returns the new version number. */
export interface DocVersionSink {
  cutDocVersion(artifactId: string, version: DocVersionInput): Promise<number>;
  /** the Yjs state vector of the newest version, or null when there is none or it holds no Yjs state */
  latestVector?(artifactId: string): Promise<Map<number, number> | null>;
}

export interface DocAuthor {
  accountId: string | null;
  botName?: string;
  /** a guest's picked name, when the author has no account */
  guest?: string;
}

export interface ApplyOptions {
  via?: "bot" | "editor" | "restore";
  note?: string;
  /**
   * The Yjs state the new content was derived from (the `ydoc` of the version `checkout` returned). With it, only what
   * changed between that state and `pm` is merged in; without it, the live document is made equal to `pm`.
   */
  base?: Uint8Array;
}

/** Doc content reads and writes for the REST and bot routes; none of them need Yjs. */
export interface DocStore {
  readMarkdown(id: string): Promise<string>;
  readPm(id: string): Promise<JSONContent>;
  /** Reads the document for an edit: cuts a version of the live state when needed and returns it as the base. */
  checkout(id: string, author: DocAuthor): Promise<{ version: number; pm: JSONContent; markdown: string; base: Uint8Array }>;
  /** Rewrites the live document to `pm` as one structural diff, so edits people make elsewhere meanwhile survive. */
  applyPm(id: string, pm: unknown, author: DocAuthor, options?: ApplyOptions): Promise<{ version: number; pm: JSONContent }>;
  /** Cuts a version of the live document now ("Name this version"). */
  snapshot(id: string, author: DocAuthor, name?: string): Promise<number>;
}

export class DocTooLargeError extends Error {
  readonly code = "too_large";
}
