// What a typed message points at with @ (another chat, a document or artifact made in this chat, a file on this
// computer), checked against what the sender may read and handed to the bot as records under its message.
import type { Dirent } from "node:fs";
import { readdir, realpath, stat } from "node:fs/promises";
import { extname, join, posix, win32 } from "node:path";
import { z } from "zod";

import { ARTIFACT_ID } from "../shared/artifacts.ts";
import { fileRefLabel, MESSAGE_REFS_MAX, messageRefKey, type MessageRef, type ReferenceFile } from "../shared/references.ts";
import { ATTACHED_TEXT_MAX_CHARS, DOCUMENT_INLINE_CHARS } from "./attached-documents.ts";
import { SCRIPT_EXTENSIONS } from "./attachments.ts";
import { DOCUMENT_EXTENSIONS, documentText, DocumentTextError } from "./document-text.ts";
import { openMessageFile } from "./message-file.ts";
import { clean, recordsText } from "./records-block.ts";
import { inSecretFolder } from "./secret-folder.ts";
import { BotDocuments } from "./bot-documents.ts";
import type { RequestAuth } from "./request-auth.ts";
import type { Message, Store } from "./store.ts";

const THREAD_ID = /^[\w-]{1,128}$/;
const DOCUMENT_ID = /^d_[0-9a-f]{12}$/;
const THREAD_CHARS = 12_000;
const THREAD_MESSAGES = 40;

const refSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("thread"), threadId: z.string().regex(THREAD_ID) }).strict(),
  z.object({ kind: z.literal("document"), id: z.string().regex(DOCUMENT_ID), botId: z.string().regex(THREAD_ID).optional() }).strict(),
  z.object({ kind: z.literal("artifact"), id: z.string().regex(ARTIFACT_ID) }).strict(),
  z.object({ kind: z.literal("file"), path: z.string().min(1).max(4096).refine((path) => !path.includes("\0")) }).strict(),
]);
const refsSchema = z.array(refSchema).min(1).max(MESSAGE_REFS_MAX);

export interface ReferenceSources {
  /** The conversation the message is sent in. */
  threadId: string;
  /** Bots whose documents this conversation may point at: a chat's own bot, or a room's members. */
  documentOwners: readonly string[];
  /** Whether the sender may read that conversation. */
  readsThread(threadId: string): boolean;
  threadTitle(threadId: string): string | null;
  threadMessages(threadId: string): readonly Message[];
  /** The bot of a one-to-one chat, whose messages carry no name of their own. */
  threadBotName?(threadId: string): string | null;
  document(botId: string, id: string): { title: string; content: string } | null;
  /** Folders a referenced file must sit in. */
  fileRoots: readonly string[];
}

export type CheckedRefs = { ok: true; refs: MessageRef[] } | { ok: false; status: 400 | 403 | 404; error: string };

const BAD = `refs must list 1 to ${MESSAGE_REFS_MAX} chats, documents, artifacts or files.`;

/** Security invariant: every ref is checked here against what the sender may read before a turn sees it. null when
 * the message points at nothing. */
export async function checkRefs(value: unknown, sources: ReferenceSources): Promise<CheckedRefs | null> {
  if (value === undefined || value === null) return null;
  const parsed = refsSchema.safeParse(value);
  if (!parsed.success) return { ok: false, status: 400, error: BAD };
  const refs: MessageRef[] = [];
  for (const ref of parsed.data) {
    if (ref.kind === "thread") {
      const title = ref.threadId === sources.threadId || !sources.readsThread(ref.threadId) ? null : sources.threadTitle(ref.threadId);
      if (title === null) return { ok: false, status: 404, error: "That chat is not one you can point at." };
      refs.push({ kind: "thread", threadId: ref.threadId, label: title });
    } else if (ref.kind === "document") {
      const owner = ref.botId ?? sources.documentOwners[0];
      const document = owner && sources.documentOwners.includes(owner) ? sources.document(owner, ref.id) : null;
      if (!document) return { ok: false, status: 404, error: "That document is not one this chat can point at." };
      refs.push({ kind: "document", id: ref.id, botId: owner, label: document.title });
    } else if (ref.kind === "artifact") {
      const card = sources.threadMessages(sources.threadId).findLast((message) => message.artifact?.id === ref.id)?.artifact;
      if (!card) return { ok: false, status: 404, error: "That artifact was not made in this chat." };
      refs.push({ kind: "artifact", id: ref.id, label: card.title });
    } else {
      const target = await fileRefTarget(ref.path, sources.fileRoots);
      const file = target ? await openMessageFile(target, sources.fileRoots).catch(() => null) : null;
      await file?.handle.close().catch(() => undefined);
      // one answer whether the file is missing, hidden or outside, so a sender cannot probe which paths exist
      if (!target || !file) return { ok: false, status: 403, error: FILE_REFUSED };
      refs.push({ kind: "file", path: target, label: file.name });
    }
  }
  return { ok: true, refs };
}

export const FILE_REFUSED = "That file is not one this chat can point at.";

/** Security invariant: the one gate for a file ref, at send and again when the turn reads it. An absolute path only
 * (a relative one would resolve against the server's own folder), followed through links to where it really is, inside
 * a root, never in a hidden (.env, .ssh) or secret folder. The canonical path, or null. */
export async function fileRefTarget(path: string, roots: readonly string[], platform: NodeJS.Platform = process.platform): Promise<string | null> {
  const tops = (await Promise.all(roots.map((root) => realpath(root).catch(() => null)))).filter((top): top is string => Boolean(top));
  if (!fileRefShapeAllowed(path, [...roots, ...tops], platform)) return null;
  const target = await realpath(path).catch(() => null);
  if (!target) return null;
  const top = tops.find((one) => insideRoot(one, target, platform));
  return top && !hiddenOrSecret(top, target, platform) ? target : null;
}

const pathsFor = (platform: NodeJS.Platform) => (platform === "win32" ? win32 : posix);

/** `candidate` is below `root`: not `root` itself, not up and out, not on another drive (where `relative` answers with
 * an absolute path). Windows compares without case, as its file system does. */
export function insideRoot(root: string, candidate: string, platform: NodeJS.Platform = process.platform): boolean {
  const paths = pathsFor(platform);
  const suffix = paths.relative(root, candidate);
  return suffix !== "" && suffix !== ".." && !suffix.startsWith(`..${paths.sep}`) && !paths.isAbsolute(suffix);
}

/** Security invariant: checked on the text alone, before any file system call, so a ref never makes this computer
 * reach out (a Windows UNC path opens an SMB connection that hands over the account's credentials) or look outside the
 * roots. An absolute path only (Windows `C:foo` is relative to that drive's folder), no UNC or device path, no
 * alternate data stream (`file.txt:stream`), and lexically inside one of `roots`. */
export function fileRefShapeAllowed(path: string, roots: readonly string[], platform: NodeJS.Platform = process.platform): boolean {
  const paths = pathsFor(platform);
  if (!path || path.includes("\0") || !paths.isAbsolute(path)) return false;
  if (platform === "win32" && (/^[\\/]{2}/.test(path) || path.slice(/^[a-z]:/i.test(path) ? 2 : 0).includes(":"))) return false;
  const resolved = paths.resolve(path);
  return roots.some((root) => insideRoot(paths.resolve(root), resolved, platform));
}

/** A hidden (.env, .ssh) or secret folder or file between `root` and `target`, matched as each OS names files. */
export function hiddenOrSecret(root: string, target: string, platform: NodeJS.Platform = process.platform): boolean {
  const paths = pathsFor(platform);
  return inSecretFolder(target, platform) || paths.relative(root, target).split(/[\\/]/).some((part) => part.startsWith("."));
}

const TEXT_EXTENSIONS: ReadonlySet<string> = new Set([".txt", ".md", ".markdown", ".csv", ".tsv", ".json", ".html", ".htm", ...SCRIPT_EXTENSIONS]);

async function fileText(path: string, roots: readonly string[]): Promise<{ text: string } | { problem: string }> {
  let file: Awaited<ReturnType<typeof openMessageFile>>;
  try {
    const target = await fileRefTarget(path, roots);
    if (!target) return { problem: "it is no longer one this chat can read" };
    file = await openMessageFile(target, roots);
  } catch {
    return { problem: "it could not be opened" };
  }
  try {
    const extension = extname(file.name).toLowerCase();
    if (!TEXT_EXTENSIONS.has(extension) && !DOCUMENT_EXTENSIONS.has(extension)) return { problem: "it is not a text or office file; read it with your own tools" };
    const bytes = await file.handle.readFile();
    if (DOCUMENT_EXTENSIONS.has(extension)) return { text: await documentText(bytes, extension) };
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text.includes("\0") ? { problem: "it is not text" } : { text };
  } catch (error) {
    return { problem: error instanceof DocumentTextError ? error.message : "its text could not be read" };
  } finally {
    await file.handle.close().catch(() => undefined);
  }
}

function threadTranscript(messages: readonly Message[], botName: string): string {
  const lines: string[] = [];
  let used = 0;
  for (const message of [...messages].reverse()) {
    if (lines.length >= THREAD_MESSAGES || message.kind !== "text" || !message.text?.trim()) continue;
    const speaker = message.role === "user" ? "person" : message.from?.name ?? botName;
    const line = `${speaker}: ${message.text.trim()}`;
    if (used + line.length > THREAD_CHARS) break;
    lines.unshift(line);
    used += line.length;
  }
  return lines.join("\n\n");
}

const shownPart = (text: string, room: number, rest: string): { text: string; note: string } => text.length <= room
  ? { text, note: "" }
  : { text: text.slice(0, room), note: ` Only its first ${room.toLocaleString("en-US")} of ${text.length.toLocaleString("en-US")} characters are shown; ${rest}.` };

/** The refs the person's lines of one turn carry, each once. */
export function refsOfTurn(lines: ReadonlyArray<Pick<Message, "refs"> | undefined>): MessageRef[] {
  const seen = new Map<string, MessageRef>();
  for (const ref of lines.flatMap((line) => line?.refs ?? [])) seen.set(messageRefKey(ref), ref);
  return [...seen.values()];
}

/** The block a turn carries for refs `checkRefs` let through when they were sent, checked again now: a ref whose chat,
 * document, artifact or file is gone or out of reach is named without its content. Security invariant: every word read
 * from a chat, document or file reaches the model only inside a records block. */
export async function referenceContext(refs: readonly MessageRef[], sources: Omit<ReferenceSources, "readsThread">): Promise<string> {
  if (!refs.length) return "";
  let room = ATTACHED_TEXT_MAX_CHARS;
  const blocks: string[] = [];
  for (const ref of refs) {
    const label = clean(ref.label, 120);
    const gone = ref.kind === "thread" ? sources.threadTitle(ref.threadId) === null
      : ref.kind === "document" ? !ref.botId || !sources.documentOwners.includes(ref.botId)
        : ref.kind === "artifact" ? !sources.threadMessages(sources.threadId).some((message) => message.artifact?.id === ref.id) : false;
    if (gone) {
      blocks.push(`@${label} pointed at something this chat can no longer reach, so it is not here.`);
      continue;
    }
    if (ref.kind === "artifact") {
      blocks.push(`@${label} is the artifact "${label}" (id ${ref.id}) made in this chat. Read it with list_artifacts {"id": "${ref.id}"} before you answer about it.`);
      continue;
    }
    if (ref.kind === "thread") {
      const transcript = threadTranscript(sources.threadMessages(ref.threadId), sources.threadBotName?.(ref.threadId) ?? "bot");
      blocks.push(`@${label} is another chat of the person's, "${label}". Its latest messages:`,
        recordsText(`the chat "${label}"`, transcript || "(no messages yet)", THREAD_CHARS));
      room -= Math.min(transcript.length, THREAD_CHARS);
      continue;
    }
    const share = Math.max(0, Math.min(DOCUMENT_INLINE_CHARS, room));
    if (ref.kind === "document") {
      const document = ref.botId ? sources.document(ref.botId, ref.id) : null;
      if (!document) {
        blocks.push(`@${label} is the document "${label}" (id ${ref.id}), which was deleted.`);
        continue;
      }
      const part = shownPart(document.content, share, `call list_documents with id ${ref.id} for the whole`);
      blocks.push(`@${label} is the document "${label}" (id ${ref.id}) made in this chat.${part.note}`, recordsText(`the document "${label}"`, part.text, share + 1));
      room -= part.text.length;
      continue;
    }
    const read = await fileText(ref.path, sources.fileRoots);
    if ("problem" in read) {
      blocks.push(`@${label} is the file ${clean(ref.path, 600)}; its text is not here because ${read.problem}.`);
      continue;
    }
    const part = shownPart(read.text, share, "read the rest from the file itself");
    blocks.push(`@${label} is the file ${clean(ref.path, 600)} on this computer.${part.note}`, recordsText(`the file "${label}"`, part.text, share + 1));
    room -= part.text.length;
  }
  return `The person's message points at these with @:\n${blocks.join("\n")}\n\n`;
}

export const REFERENCE_FILES_LISTED = 8;
const SCAN_DEPTH = 4;
const SCAN_ENTRIES = 4_000;
const SKIPPED_FOLDERS: ReadonlySet<string> = new Set([
  "node_modules", "Library", "Applications", "System", "__pycache__", "venv", "dist", "build", "target", "proc", "sys", "dev",
]);


/** Files under `roots` whose name holds every word of `query` (newest first when there is no query). Never follows a
 * link, and skips hidden, secret and tool folders. */
export async function listReferenceFiles(roots: readonly string[], query: string): Promise<ReferenceFile[]> {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found: Array<ReferenceFile & { at: number; score: number }> = [];
  let scanned = 0;
  for (const root of roots) {
    const top = await realpath(root).catch(() => null);
    if (!top || inSecretFolder(top)) continue;
    let level: string[] = [top];
    for (let depth = 0; depth < SCAN_DEPTH && level.length && scanned < SCAN_ENTRIES; depth++) {
      const next: string[] = [];
      for (const folder of level) {
        const entries: Dirent[] = await readdir(folder, { withFileTypes: true }).catch(() => []);
        for (const entry of entries) {
          if (++scanned > SCAN_ENTRIES) break;
          if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
          const path = join(folder, entry.name);
          if (!insideRoot(top, path) || inSecretFolder(path)) continue;
          if (entry.isDirectory()) {
            if (!SKIPPED_FOLDERS.has(entry.name)) next.push(path);
            continue;
          }
          if (!entry.isFile()) continue;
          const name = entry.name.toLowerCase();
          if (!words.every((word) => name.includes(word))) continue;
          const info = await stat(path).catch(() => null);
          if (!info) continue;
          const score = words.length && name.startsWith(words[0]!) ? 1 : 0;
          found.push({ path, name: entry.name, folder: fileRefLabel(folder), at: info.mtimeMs, score });
        }
      }
      level = next;
    }
  }
  const unique = [...new Map(found.map((file) => [file.path, file])).values()];
  return unique.sort((a, b) => b.score - a.score || b.at - a.at).slice(0, REFERENCE_FILES_LISTED)
    .map(({ path, name, folder }) => ({ path, name, folder }));
}

/** What @ may reach on this server: `sources` for one send, `fileRoots` for the picker's file list. */
export function createReferences(deps: {
  store: Pick<Store, "botByThread" | "taskByThread" | "groupByThread" | "groupTaskByThread" | "activePath">;
  documentsDir: string;
  /** The folders a bot's message in that conversation may link files from. */
  messageFileRoots(botId: string, threadId: string): string[];
  attachmentsDir: string;
  /** A guest's chat on someone's Cloud. Security invariant: it reaches none of the owner's files through @. */
  guestChat(threadId: string): boolean;
  readsThread(auth: RequestAuth, threadId: string): boolean;
  /** Security invariant: only the server's owner or an admin reaches the bot's folders through @, as with its shell. */
  filesAllowed(auth: RequestAuth): boolean;
}) {
  const { store } = deps;
  const documents = new BotDocuments(deps.documentsDir);
  const fileRoots = (threadId: string, botIds: readonly string[]): string[] => deps.guestChat(threadId) ? []
    : [...new Set(botIds.flatMap((botId) => deps.messageFileRoots(botId, threadId)))].filter((root) => root !== deps.attachmentsDir);
  /** `files`: the sender is the server's owner or an admin. Security invariant: nobody else reaches the bot's folders. */
  const sources = (threadId: string, documentOwners: readonly string[], readsThread: (threadId: string) => boolean, files: boolean): ReferenceSources => ({
    threadId, documentOwners, readsThread,
    threadTitle: (id) => {
      const bot = store.botByThread(id);
      if (bot) return store.taskByThread(bot.id, id)?.title || bot.name;
      const group = store.groupByThread(id);
      return group ? store.groupTaskByThread(group.id, id)?.title || group.name : null;
    },
    threadMessages: (id) => store.activePath(id),
    threadBotName: (id) => store.botByThread(id)?.name ?? null,
    document: (botId, id) => documents.get(botId, id),
    fileRoots: files ? fileRoots(threadId, documentOwners) : [],
  });
  return {
    sources,
    /** What the person sending as `auth` may point at. */
    forSend: (auth: RequestAuth, threadId: string, owners: readonly string[]) => sources(threadId, owners, (id) => deps.readsThread(auth, id), deps.filesAllowed(auth)),
    /** The block for the refs `lines` carry, checked again now; files only when `sender` is no member. */
    turnContext: (threadId: string, owners: readonly string[], lines: ReadonlyArray<Pick<Message, "refs"> | undefined>, sender?: { member?: true }): Promise<string> => {
      const refs = refsOfTurn(lines);
      return refs.length ? referenceContext(refs, sources(threadId, owners, () => false, !sender?.member)) : Promise.resolve("");
    },
    /** The picker's folders, or null when `auth` may not see the bot's files. */
    listRoots: (auth: RequestAuth, threadId: string, botIds: readonly string[]) => deps.filesAllowed(auth) ? fileRoots(threadId, botIds) : null,
  };
}
