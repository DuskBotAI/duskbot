// Every engine reads an attached document, with or without a shell or a helper model: the text of each PDF, Word,
// Excel, PowerPoint, OpenDocument, plain text or code upload the person attached rides in the turn right under its tag. Only the app's own
// uploads are read (a uuid name straight inside the attachments folder, no link), so a tag typed into prose never opens
// another file.
import { lstat, mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, resolve } from "node:path";

import { ATTACHMENTS_DIR, SCRIPT_EXTENSIONS } from "./attachments.ts";
import type { TurnImageInput } from "./contracts.ts";
import { DOCUMENT_EXTENSIONS, DOCUMENT_TEXT_MAX_BYTES, documentText, DocumentTextError, pdfPagePictures } from "./document-text.ts";
import { headOf, outlineOf } from "./document-excerpts.ts";
import { decodeAttachmentAttribute } from "./message-file.ts";
import { unpackAttachedZip, zipBlock, ZipUnpackError } from "./attached-zip.ts";
import { HEIF_EXTENSIONS, heifAsJpeg, VIDEO_EXTENSIONS, videoNote } from "./attached-media.ts";

/** Characters of document text one turn carries; past it the bot is told to read the rest with extract. */
export const ATTACHED_TEXT_MAX_CHARS = 60_000;
/** A document up to this many characters goes in whole; a longer one as its first pages and an outline. */
export const DOCUMENT_INLINE_CHARS = 20_000;
const HEAD_CHARS = 12_000;
/** Document text a replayed conversation carries again, over its last few messages with files. */
export const REPLAYED_TEXT_MAX_CHARS = 20_000;
const REPLAYED_MESSAGES = 2;
const DOCUMENTS_PER_TURN = 6;
const SCANNED_PAGES = 4;

const TEXT_EXTENSIONS: ReadonlySet<string> = new Set([".txt", ".md", ".csv", ".tsv", ".json", ...SCRIPT_EXTENSIONS]);
const UNOPENABLE: Readonly<Record<string, string>> = {
  ".doc": "an old Word file; ask for it as .docx or PDF",
  ".xls": "an old Excel file; ask for it as .xlsx or CSV",
  ".ppt": "an old PowerPoint file; ask for it as .pptx or PDF",
  ".rtf": "a rich text file; ask for it as .docx, PDF or plain text",
};
const readable = (extension: string) => DOCUMENT_EXTENSIONS.has(extension) || TEXT_EXTENSIONS.has(extension) || extension in UNOPENABLE
  || extension === ".zip" || VIDEO_EXTENSIONS.has(extension) || HEIF_EXTENSIONS.has(extension);

const FILE_TAG = /^<attached-file[\t ]+path="([^"\r\n]*)"(?:[\t ]+name="([^"\r\n]*)")?[\t ]*\/>[\t ]*$/gm;
const OWNED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.[a-z]+$/;

type Read = { text: string } | { scanned: true } | { problem: string } | { unopenable: string };

async function ownedDocument(path: string, attachmentsDir: string): Promise<string | null> {
  const name = basename(path);
  if (!OWNED_NAME.test(name) || !readable(extname(name)) || resolve(path) !== resolve(attachmentsDir, name)) return null;
  try {
    const entry = await lstat(resolve(attachmentsDir, name));
    if (!entry.isFile() || entry.isSymbolicLink()) return null;
    return dirname(await realpath(resolve(attachmentsDir, name))) === await realpath(attachmentsDir) ? resolve(attachmentsDir, name) : null;
  } catch {
    return null;
  }
}

async function plainText(path: string): Promise<Read> {
  const bytes = await readFile(path).catch(() => null);
  if (!bytes) return { problem: "That file could not be read." };
  if (bytes.length > DOCUMENT_TEXT_MAX_BYTES) return { unopenable: "it is too large to read here; ask for the part that matters" };
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (text.includes("\0")) throw new Error("binary");
    return { text };
  } catch {
    return { unopenable: "its text is not UTF-8; ask for it saved as UTF-8 text" };
  }
}

/** Uploads never change under their name, so a document's text is read once and kept beside the uploads. */
async function readOnce(path: string, cacheDir: string): Promise<Read> {
  const extension = extname(path);
  if (extension in UNOPENABLE) return { unopenable: `it is ${UNOPENABLE[extension]}` };
  if (TEXT_EXTENSIONS.has(extension)) return plainText(path);
  const cached = join(cacheDir, `${basename(path)}.txt`);
  const kept = await readFile(cached, "utf8").catch(() => null);
  if (kept !== null) return { text: kept };
  try {
    const text = await documentText(await readFile(path), extname(path));
    await mkdir(cacheDir, { recursive: true, mode: 0o700 });
    const partial = `${cached}.${process.pid}.partial`;
    await writeFile(partial, text, { mode: 0o600 });
    await rename(partial, cached);
    return { text };
  } catch (error) {
    if (error instanceof DocumentTextError) return error.scanned ? { scanned: true } : { problem: error.message };
    return { problem: "That file could not be read." };
  }
}

const quoteName = (name: string) => name.replace(/["<>\r\n]/g, "").slice(0, 200) || "document";
/** A document cannot close its own block early and pose as the person's words. */
const fenced = (text: string) => text.replace(/<\/?attached-file-text\b/gi, (tag) => tag.replace("<", "&lt;"));

export interface AttachedDocumentsOptions {
  /** The engine takes images: a scanned PDF's first pages go along as pictures. */
  vision: boolean;
  /** Pictures the turn already carries, so pages never push it past its image count. */
  imageRoom: number;
  attachmentsDir?: string;
  cacheDir?: string;
  /** Characters of document text these documents may take together; the turn's budget when left out. */
  budget?: number;
}

function textBlock(name: string, text: string, room: number): string {
  if (text.length <= Math.min(DOCUMENT_INLINE_CHARS, room)) return `<attached-file-text name="${name}">\n${fenced(text)}\n</attached-file-text>`;
  const outline = outlineOf(text);
  const head = headOf(text, Math.max(0, Math.min(HEAD_CHARS, room - outline.join("\n").length)));
  const part = head.pages ? `pages 1 to ${head.pages.shown} of ${head.pages.total}` : `the first ${head.text.length.toLocaleString("en-US")} of ${text.length.toLocaleString("en-US")} characters`;
  return (head.text ? `<attached-file-text name="${name}" shown="${part}">\n${fenced(head.text)}\n</attached-file-text>\n` : "")
    + (outline.length ? `<attached-file-outline name="${name}">\n${fenced(outline.join("\n"))}\n</attached-file-outline>\n` : "")
    + `[${name} is long: ${head.text ? `only ${part} are shown` : "none of it fits here"}${outline.length ? ", with an outline of the whole" : ""}. For anything past that, call the extract tool with this file and the fields you need; it reads the whole file.]`;
}

async function zipFiles(path: string, name: string, cacheDir: string): Promise<string> {
  try {
    return zipBlock(name, await unpackAttachedZip(path, cacheDir));
  } catch (error) {
    return `[${name} could not be unpacked: ${error instanceof ZipUnpackError ? error.message : "it could not be read"}.]`;
  }
}

export interface AttachedDocuments {
  /** The text with each document's block right under its tag, or at the end when the tag is not in it. */
  apply(text: string): string;
  images: TurnImageInput[];
}

/** Reads the documents tagged in `source`; `apply` then places them into whatever text the turn is built from. */
export async function prepareAttachedDocuments(source: string, options: AttachedDocumentsOptions): Promise<AttachedDocuments> {
  const images: TurnImageInput[] = [];
  if (!source.includes("<attached-file")) return { apply: (text) => text, images };
  const attachmentsDir = options.attachmentsDir ?? ATTACHMENTS_DIR;
  const cacheDir = options.cacheDir ?? join(dirname(attachmentsDir), "attachment-text");
  const blocks: Array<{ tag: string; block: string }> = [];
  let budget = options.budget ?? ATTACHED_TEXT_MAX_CHARS;
  const owned: Array<{ tag: RegExpExecArray; path: string; name: string }> = [];
  for (const tag of source.matchAll(FILE_TAG)) {
    const path = await ownedDocument(decodeAttachmentAttribute(tag[1]!), attachmentsDir);
    if (!path || owned.some((item) => item.path === path)) continue;
    owned.push({ tag, path, name: quoteName(decodeAttachmentAttribute(tag[2] ?? basename(path))) });
  }
  for (const { tag, name } of owned.slice(DOCUMENTS_PER_TURN)) {
    blocks.push({ tag: tag[0].trim(), block: `[${name} was not read: only the first ${DOCUMENTS_PER_TURN} files of a message are read. Say so, and ask for it in a message of its own.]` });
  }
  const reading = owned.slice(0, DOCUMENTS_PER_TURN);
  for (const [index, { tag, path, name }] of reading.entries()) {
    if (extname(path) === ".zip") {
      blocks.push({ tag: tag[0].trim(), block: await zipFiles(path, name, cacheDir) });
      continue;
    }
    if (VIDEO_EXTENSIONS.has(extname(path))) {
      blocks.push({ tag: tag[0].trim(), block: videoNote(name, (await lstat(path)).size) });
      continue;
    }
    if (HEIF_EXTENSIONS.has(extname(path))) {
      const jpeg = options.vision && images.length < options.imageRoom ? await heifAsJpeg(path, cacheDir) : null;
      if (jpeg) images.push({ path: jpeg, mime: "image/jpeg", bytes: (await lstat(jpeg)).size });
      blocks.push({ tag: tag[0].trim(), block: jpeg
        ? `[${name} is an iPhone photo, attached as a picture.]`
        : `[${name} is an iPhone (HEIC) photo that can't be shown as a picture here; its file is at the path above.]` });
      continue;
    }
    const read = await readOnce(path, cacheDir);
    let block: string;
    if ("text" in read) {
      block = textBlock(name, read.text, Math.floor(budget / (reading.length - index)));
      budget -= block.length;
    } else if ("scanned" in read) {
      const room = Math.min(SCANNED_PAGES, options.imageRoom - images.length);
      const pages = options.vision && room > 0 ? await pdfPagePictures(path, join(cacheDir, `${basename(path)}-pages`), room) : [];
      for (const page of pages) images.push({ path: page, mime: "image/png", bytes: (await lstat(page)).size });
      block = pages.length
        ? `[${name} is a scanned PDF with no text layer: ${pages.length === 1 ? "its first page is attached as a picture" : `its first ${pages.length} pages are attached as pictures`}.]`
        : `[${name} is a scanned PDF with no text layer, so its words cannot be read here. Ask for a text PDF or photos of the pages.]`;
    } else if ("unopenable" in read) {
      block = `[${name} could not be opened here: ${read.unopenable}. Say so plainly; never answer from its name.]`;
    } else {
      block = `[${name} could not be read: ${read.problem}]`;
    }
    blocks.push({ tag: tag[0].trim(), block });
  }
  return {
    images,
    apply(text) {
      let out = text;
      for (const { tag, block } of blocks) {
        const at = out.lastIndexOf(tag);
        out = at < 0 ? `${out}\n\n${block}` : `${out.slice(0, at + tag.length)}\n${block}${out.slice(at + tag.length)}`;
      }
      return out;
    },
  };
}

export async function withAttachedDocuments(text: string, options: AttachedDocumentsOptions): Promise<{ text: string; images: TurnImageInput[] }> {
  const documents = await prepareAttachedDocuments(text, options);
  return { text: documents.apply(text), images: documents.images };
}

/** The files of the last messages that had any, read again into a conversation replayed to an engine that never saw them. */
export async function withReplayedDocuments<T extends { role: "user" | "assistant"; text: string }>(
  transcript: readonly T[],
  options: Pick<AttachedDocumentsOptions, "attachmentsDir" | "cacheDir"> = {},
): Promise<T[]> {
  const replayed = [...transcript];
  const withFiles = replayed.flatMap((entry, index) => entry.role === "user" && entry.text.includes("<attached-file") ? [index] : []).slice(-REPLAYED_MESSAGES);
  for (const index of withFiles) {
    const entry = replayed[index]!;
    const documents = await prepareAttachedDocuments(entry.text, { ...options, vision: false, imageRoom: 0, budget: Math.floor(REPLAYED_TEXT_MAX_CHARS / withFiles.length) });
    replayed[index] = { ...entry, text: documents.apply(entry.text) };
  }
  return replayed;
}
