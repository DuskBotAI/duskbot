import { noteMediaSizes, type MediaSize } from "./media-sizes.ts";
import { randomUuid } from "./random-uuid.ts";
import { sendUpload, type UploadProgress } from "./upload-request.ts";
import { FILE_MAX_BYTES } from "../../shared/upload-limits.ts";
export { FILE_MAX_BYTES };
export { dataContextFor, type DataContext, type DataViewContext } from "../../shared/data-context.ts";

export type PasteAttachment = {
  kind: "paste";
  id: string;
  text: string;
  size: number;
  lines: number;
};

export type FileAttachment = {
  kind: "file";
  id: string;
  path: string;
  name: string;
  size: number;
  /** Placed while its bytes are sent; path stays empty until the server answers. */
  uploading?: boolean;
  failed?: boolean;
};

export type ImageAttachment = {
  kind: "image";
  id: string;
  path: string;
  name: string;
  size: number;
  mime: string;
  previewUrl?: string;
  uploading?: boolean;
  failed?: boolean;
};

/** An upload the composer is still sending: an optimistic tile, or one whose send failed and can be retried. */
export function attachmentUnsent(attachment: Attachment): boolean {
  return attachment.kind !== "paste" && Boolean(attachment.uploading || attachment.failed);
}

/** The last attachment, for a Backspace at the very start of the message box; a held Backspace stops at the text. */
export function attachmentBackspaced(
  event: { key: string; repeat: boolean; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean },
  field: { selectionStart: number | null; selectionEnd: number | null },
  attachments: readonly Attachment[],
): Attachment | undefined {
  if (event.key !== "Backspace" || event.repeat || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return undefined;
  if (field.selectionStart !== 0 || field.selectionEnd !== 0) return undefined;
  return attachments.at(-1);
}

export type UploadTransfer = { signal?: AbortSignal; onProgress?: UploadProgress };

export type Attachment = PasteAttachment | FileAttachment | ImageAttachment;

export function isAttachment(value: unknown): value is Attachment {
  if (!value || typeof value !== "object") return false;
  const attachment = value as Record<string, unknown>;
  if (typeof attachment.id !== "string" || !validSize(attachment.size)) return false;
  if (attachment.kind === "paste") {
    return (
      typeof attachment.text === "string" &&
      typeof attachment.lines === "number" &&
      Number.isInteger(attachment.lines) &&
      attachment.lines >= 1
    );
  }
  if (attachment.kind === "file") {
    return (
      typeof attachment.path === "string" &&
      attachment.path.length > 0 &&
      typeof attachment.name === "string"
    );
  }
  if (attachment.kind === "image") {
    return (
      typeof attachment.path === "string" &&
      attachment.path.length > 0 &&
      typeof attachment.name === "string" &&
      typeof attachment.mime === "string" &&
      attachment.mime.startsWith("image/")
    );
  }
  return false;
}

function validSize(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export const PASTE_CHARS = 900;
export const PASTE_LINES = 12;

export function isLongPaste(text: string): boolean {
  return text.length >= PASTE_CHARS || countLines(text) >= PASTE_LINES;
}

export function countLines(text: string): number {
  return text.split("\n").length;
}

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `a${Math.random().toString(36).slice(2)}`;
}

/** Stable across the one retry, so a lost success response cannot create a second file. */
const newUploadId = randomUuid;

/** An upload refused before it is sent: the file is over `maxBytes`. */
export class AttachmentTooLargeError extends Error {
  readonly status = 413;
  readonly fileName: string;
  readonly maxBytes: number;
  constructor(fileName: string, maxBytes: number) {
    super(`${fileName} is over ${maxBytes / (1024 * 1024)} MB.`);
    this.fileName = fileName;
    this.maxBytes = maxBytes;
  }
}

/** An upload refused before it is sent: the file has no bytes, which the server would refuse on every retry. */
export class AttachmentEmptyError extends Error {
  readonly status = 400;
  readonly fileName: string;
  constructor(fileName: string) {
    super(`${fileName} is empty.`);
    this.fileName = fileName;
  }
}

/** A file turned away before it was sent (too large or empty): its own plain sentence says why. */
/** Statuses the server answers when it refuses these bytes for good (damaged, the wrong type, too large). */
const TURNED_AWAY = new Set([400, 413, 415, 422]);

/** The upload can never succeed as it is, so its tile goes and the notice says why, rather than a Retry that cannot work. */
export function uploadTurnedAway(error: unknown): boolean {
  const status = typeof error === "object" && error !== null && "status" in error ? error.status : undefined;
  return typeof status === "number" && TURNED_AWAY.has(status);
}

export function refusedBeforeUpload(error: unknown): error is AttachmentTooLargeError | AttachmentEmptyError {
  return error instanceof AttachmentTooLargeError || error instanceof AttachmentEmptyError;
}

export function fileAttachment(name: string, path: string, size: number): FileAttachment {
  return { kind: "file", id: newId(), path, name, size };
}

/** Must match the server's IMAGE_MAX_BYTES. */
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
/** Must match the server's TURN_IMAGE_MAX_COUNT: a message carrying more images is refused at send. */
export const TURN_IMAGE_MAX_COUNT = 10;

/** Must match the server's TURN_IMAGE_MAX_BYTES: a message whose images total more is refused at send. */
export const TURN_IMAGE_MAX_BYTES = 4 * IMAGE_MAX_BYTES;

/** An image too large to send as a picture; it goes as a file, up to FILE_MAX_BYTES. */
export function imageSentAsFile(file: { type: string; size: number }): boolean {
  return isImageFile(file) && file.size > IMAGE_MAX_BYTES;
}

/** Splits images by the slots and bytes left: an image over IMAGE_MAX_BYTES is kept, to go as a file, but takes no room. */
export function fitImagesToSlots<T extends { size: number }>(images: readonly T[], slots: number, bytes = Infinity): { kept: T[]; leftOut: T[] } {
  const kept: T[] = [];
  const leftOut: T[] = [];
  let room = slots;
  let bytesRoom = bytes;
  for (const image of images) {
    if (image.size > IMAGE_MAX_BYTES) kept.push(image);
    else if (room > 0 && image.size <= bytesRoom) {
      room -= 1;
      bytesRoom -= image.size;
      kept.push(image);
    } else leftOut.push(image);
  }
  return { kept, leftOut };
}

/** Images a draft holding these attachments can still take. */
export function imageSlotsLeft(attachments: readonly Attachment[]): number {
  return Math.max(0, TURN_IMAGE_MAX_COUNT - attachments.filter((attachment) => attachment.kind === "image").length);
}

/** Image bytes a draft holding these attachments can still take. */
export function imageBytesLeft(attachments: readonly Attachment[]): number {
  return Math.max(0, TURN_IMAGE_MAX_BYTES - attachments.reduce((total, attachment) => total + (attachment.kind === "image" ? attachment.size : 0), 0));
}

const DOCUMENT_MIMES: Readonly<Record<string, string>> = {
  txt: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  json: "application/json",
  pdf: "application/pdf",
  rtf: "application/rtf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  zip: "application/zip",
};

const ACCEPTED_DOCUMENT_MIMES = new Set(Object.values(DOCUMENT_MIMES));
/** Windows names a zip this; the server stores it as application/zip. */
const ZIP_ALIASES = new Set(["application/x-zip-compressed", "application/x-zip"]);

const AUDIO_MIMES_BY_EXTENSION: Readonly<Record<string, string>> = {
  opus: "audio/opus",
  ogg: "audio/ogg",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  flac: "audio/flac",
  webm: "audio/webm",
};
const ACCEPTED_AUDIO_MIMES = new Set([
  ...Object.values(AUDIO_MIMES_BY_EXTENSION),
  "audio/x-m4a", "audio/x-wav", "audio/wave", "audio/x-flac",
]);

const VIDEO_MIMES_BY_EXTENSION: Readonly<Record<string, string>> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime" };
const ACCEPTED_VIDEO_MIMES = new Set(["video/mp4", "video/quicktime", "video/webm"]);
/** iPhone photos; the server turns them into a JPEG for an AI that sees pictures. */
const HEIC_MIMES_BY_EXTENSION: Readonly<Record<string, string>> = { heic: "image/heic", heif: "image/heif" };

/** Code, config and logs: sent as plain text under their own name. */
const TEXT_EXTENSIONS: ReadonlySet<string> = new Set([
  "py", "sh", "bash", "zsh", "fish", "ps1", "js", "mjs", "cjs", "ts", "tsx", "jsx", "rb", "go", "rs", "java", "kt", "swift",
  "c", "h", "cpp", "cc", "hpp", "cs", "php", "pl", "lua", "r", "sql", "yaml", "yml", "toml", "ini", "log", "xml", "html", "htm",
  "css", "scss", "less", "vue", "svelte", "conf", "cfg", "properties", "gradle", "proto", "graphql", "gql", "dart", "scala",
  "tf", "hcl", "ex", "exs", "hs", "zig", "env", "gitignore", "dockerignore", "editorconfig", "diff", "patch", "srt", "vtt",
  "jsonl", "ndjson", "jsonc", "json5", "geojson",
]);
const ROTATED_LOG = /\.log\.\d+$/i;
const TEXT_NAMES = /^(?:dockerfile|containerfile|makefile|procfile|gemfile|rakefile|vagrantfile|brewfile|justfile|license|readme|changelog|notice|authors|codeowners)$/i;
const TEXT_DECLARED = new Set(["application/xml", "application/javascript", "application/x-javascript", "application/x-sh", "application/x-yaml", "application/yaml", "application/toml", "application/sql", "application/x-python-code"]);

/** text/plain for a code, config or log file, by its declared type or its name; null for anything else. */
export function textFileMime(file: Pick<File, "name" | "type">): string | null {
  const declared = file.type.split(";", 1)[0]!.trim().toLowerCase();
  const name = file.name.trim();
  const dot = name.lastIndexOf(".");
  const extension = dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
  if (declared.startsWith("text/") || TEXT_DECLARED.has(declared) || TEXT_EXTENSIONS.has(extension) || ROTATED_LOG.test(name)) return "text/plain";
  return dot < 0 && TEXT_NAMES.test(name) ? "text/plain" : null;
}

/** A video or HEIC photo the composer uploads as a file. */
function mediaFileMime(file: Pick<File, "name" | "type">): string | null {
  const declared = file.type.split(";", 1)[0]!.trim().toLowerCase();
  const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  if (ACCEPTED_VIDEO_MIMES.has(declared)) return declared;
  if (declared === "image/heic" || declared === "image/heif") return declared;
  return VIDEO_MIMES_BY_EXTENSION[extension] ?? HEIC_MIMES_BY_EXTENSION[extension] ?? null;
}

export function documentMime(file: Pick<File, "name" | "type">): string | null {
  const declared = file.type.split(";", 1)[0]!.trim().toLowerCase();
  if (ACCEPTED_DOCUMENT_MIMES.has(declared)) return declared;
  if (ZIP_ALIASES.has(declared)) return "application/zip";
  const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  return DOCUMENT_MIMES[extension] ?? null;
}

export function isImageFile(file: { type: string; size?: number }): boolean {
  return (
    file.type.startsWith("image/") &&
    ["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type.split(";")[0]!.trim().toLowerCase())
  );
}

/** Chromium names a clipboard bitmap image.png and dates it when it is read; a file on disk keeps its own name and date. */
function clipboardBitmap(files: readonly File[], now: number): File | undefined {
  return files.filter((file) => file.name === "image.png" && file.type === "image/png" && now - file.lastModified < 1_000)
    .sort((a, b) => b.lastModified - a.lastModified)[0];
}

/** A clipboard holding a copied file and its picture (screenshot tools put both there) gives the file alone. */
export function withoutBitmapTwin(files: File[], now = Date.now()): File[] {
  const bitmap = files.length > 1 ? clipboardBitmap(files, now) : undefined;
  return bitmap ? files.filter((file) => file !== bitmap) : files;
}

/** Every copied file, images among them, once one of them is not an image; else none, and the images paste as images.
 * An image bots cannot read (a TIFF) with its picture beside it pastes as the picture. */
export function copiedDocuments(files: Iterable<File> | null | undefined): File[] {
  const all = Array.from(files ?? []);
  const copied = withoutBitmapTwin(all);
  const pictured = copied.length < all.length;
  return copied.some((file) => !isImageFile(file) && !(pictured && file.type.startsWith("image/"))) ? copied : [];
}

/** Items first: Chromium on macOS exposes screenshots via items while clipboardData.files may stay empty. */
export function clipboardImageFiles(
  clipboardData: {
    files?: Iterable<File> | null;
    items?: Iterable<{ kind: string; type: string; getAsFile(): File | null }> | null;
  } | null | undefined,
): File[] {
  if (!clipboardData) return [];
  if (clipboardData.items) {
    const fromItems: File[] = [];
    for (const item of clipboardData.items) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file && isImageFile(file)) {
          fromItems.push(file);
        }
      }
    }
    if (fromItems.length > 0) return withoutBitmapTwin(fromItems);
  }
  if (clipboardData.files) {
    return withoutBitmapTwin(Array.from(clipboardData.files).filter(isImageFile));
  }
  return [];
}

export function clipboardHasImages(
  clipboardData: {
    files?: Iterable<{ type: string; size?: number }> | null;
    items?: Iterable<{ kind: string; type: string }> | null;
  } | null | undefined,
): boolean {
  if (!clipboardData) return false;
  if (clipboardData.items) {
    for (const item of clipboardData.items) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        return true;
      }
    }
  }
  if (clipboardData.files) {
    for (const file of clipboardData.files) {
      if (isImageFile(file)) return true;
    }
  }
  return false;
}

const IMAGE_EXTENSION_BY_MIME: Readonly<Record<string, string>> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const UPLOAD_ATTEMPTS = 2;

function retryableUploadStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

async function uploadWithRetry<T>(url: string, init: { method: string; headers: Record<string, string>; body: Blob | Uint8Array }, transfer: UploadTransfer = {}): Promise<T> {
  for (let attempt = 0; attempt < UPLOAD_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await sendUpload(url, { ...init, signal: transfer.signal }, transfer.onProgress);
    } catch (error) {
      const aborted = typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
      if (aborted || attempt === UPLOAD_ATTEMPTS - 1) throw error;
      continue;
    }
    if (!response.ok) {
      if (retryableUploadStatus(response.status) && attempt < UPLOAD_ATTEMPTS - 1) {
        await response.body?.cancel().catch(() => undefined);
        continue;
      }
      const detail = (await response.json().catch(() => ({ error: response.statusText }))) as { error?: string };
      throw Object.assign(new Error(detail.error ?? "upload failed"), { status: response.status });
    }
    try {
      return await response.json() as T;
    } catch (error) {
      if (attempt === UPLOAD_ATTEMPTS - 1) {
        throw new Error("upload returned an invalid response", { cause: error });
      }
    }
  }
  throw new Error("upload failed");
}

function canonicalImageName(originalName: string, path: string, mime: string): string {
  const normalizedMime = mime.split(";", 1)[0]!.trim().toLowerCase();
  const extension = IMAGE_EXTENSION_BY_MIME[normalizedMime];
  const pathName = attachmentBasename(path);
  if (!extension || !pathName.toLowerCase().endsWith(extension)) {
    throw new Error("upload returned invalid image metadata");
  }
  const original = attachmentBasename(originalName.trim());
  const dot = original.lastIndexOf(".");
  const stem = (dot > 0 ? original.slice(0, dot) : original).trim() || "pasted image";
  return `${stem}${extension}`;
}

export function optimisticImageAttachment(file: File): ImageAttachment | null {
  if (!isImageFile(file)) return null;
  if (file.size === 0) throw new AttachmentEmptyError(file.name);
  if (file.size > IMAGE_MAX_BYTES) throw new AttachmentTooLargeError(file.name, IMAGE_MAX_BYTES);
  const mime = file.type.split(";", 1)[0]!.trim().toLowerCase();
  const previewUrl = typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : undefined;
  return {
    kind: "image",
    id: newId(),
    path: "",
    name: file.name || "image",
    size: file.size,
    mime,
    ...(previewUrl ? { previewUrl } : {}),
    uploading: true,
  };
}

/** Bytes that claim to be a picture but no browser can draw (cut short, or another file renamed): turned away before
 * upload, from every way in (picker, paste, drop, a phone's share), so none lands in the chat as an empty block. */
export async function refuseUndrawableImage(file: Blob): Promise<void> {
  // the server imports this module without the DOM's types
  const decode = (globalThis as { createImageBitmap?: (blob: Blob) => Promise<{ width: number; height: number; close?: () => void }> }).createImageBitmap;
  if (typeof decode !== "function") return;
  let bitmap: { width: number; height: number; close?: () => void };
  try {
    bitmap = await decode(file);
  } catch {
    throw Object.assign(new Error("the picture is damaged"), { status: 400 });
  }
  const empty = !bitmap.width || !bitmap.height;
  bitmap.close?.();
  if (empty) throw Object.assign(new Error("the picture is damaged"), { status: 400 });
}

export async function imageAttachmentFromFile(
  file: File,
  optimistic?: Pick<ImageAttachment, "id" | "previewUrl">,
  transfer?: UploadTransfer,
): Promise<ImageAttachment | null> {
  if (!isImageFile(file)) return null;
  if (file.size > IMAGE_MAX_BYTES) throw new AttachmentTooLargeError(file.name, IMAGE_MAX_BYTES);
  await refuseUndrawableImage(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const uploadId = newUploadId();
  const saved = await uploadWithRetry<{ path: string; mime: string; bytes: number; media?: MediaSize }>(
    `/api/attachments?uploadId=${encodeURIComponent(uploadId)}`,
    {
      method: "POST",
      headers: { "content-type": file.type },
      body: bytes,
    },
    transfer,
  );
  if (saved.media) noteMediaSizes({ [attachmentBasename(saved.path)]: saved.media });
  return {
    kind: "image",
    id: optimistic?.id ?? newId(),
    path: saved.path,
    name: canonicalImageName(file.name, saved.path, saved.mime),
    size: saved.bytes,
    mime: saved.mime,
    ...(optimistic?.previewUrl ? { previewUrl: optimistic.previewUrl } : {}),
  };
}

function uploadableFileMime(file: Pick<File, "name" | "type" | "size">): string | null {
  const declared = file.type.split(";", 1)[0]!.trim().toLowerCase();
  const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  const mime = documentMime(file) ??
    (ACCEPTED_AUDIO_MIMES.has(declared) ? declared : AUDIO_MIMES_BY_EXTENSION[extension]) ??
    (imageSentAsFile(file) ? declared : undefined) ?? mediaFileMime(file) ?? textFileMime(file);
  if (!mime) return null;
  if (file.size === 0) throw new AttachmentEmptyError(file.name);
  if (file.size > FILE_MAX_BYTES) {
    throw new AttachmentTooLargeError(file.name, FILE_MAX_BYTES);
  }
  return mime;
}

/** The tile a document or audio file shows while it uploads; null for a file the composer does not upload. */
export function pendingFileAttachment(file: Pick<File, "name" | "type" | "size">): FileAttachment | null {
  if (!uploadableFileMime(file)) return null;
  return { kind: "file", id: newId(), path: "", name: file.name, size: file.size, uploading: true };
}

/** Copied into the private store so the companion route never sees an arbitrary Finder path. */
export async function fileAttachmentFromFile(file: File, transfer?: UploadTransfer & { id?: string }): Promise<FileAttachment | ImageAttachment | null> {
  const mime = uploadableFileMime(file);
  if (!mime) return null;
  if (isImageFile({ type: mime })) await refuseUndrawableImage(file);
  const uploadId = newUploadId();
  const saved = await uploadWithRetry<{ path: string; name: string; bytes: number; mime?: string }>(
    `/api/files?name=${encodeURIComponent(file.name)}&uploadId=${encodeURIComponent(uploadId)}`,
    {
      method: "POST",
      headers: { "content-type": mime },
      body: file,
    },
    transfer,
  );
  // an iPhone (HEIC) photo the server turned into a JPEG comes back as a picture
  if (saved.mime && isImageFile({ type: saved.mime }) && !isImageFile({ type: mime })) {
    return { kind: "image", id: transfer?.id ?? newId(), path: saved.path, name: saved.name || file.name, size: saved.bytes, mime: saved.mime };
  }
  const attachment = fileAttachment(saved.name || file.name, saved.path, saved.bytes);
  return transfer?.id ? { ...attachment, id: transfer.id } : attachment;
}

export function pasteAttachment(text: string): PasteAttachment {
  const id = newId();
  return { kind: "paste", id, text, size: byteLength(text), lines: countLines(text) };
}

/** Under the server's 1,000,000-byte JSON body limit for a sent message, counted as the paste is encoded in it. */
export const PASTE_INLINE_MAX_BYTES = 900_000;

export const PASTED_TEXT_FILE = "pasted-text.txt";

/** The text file a paste too large to send inline is uploaded as; null for a paste that stays inline. */
export function pastedTextFile(text: string): File | null {
  const inline = byteLength(text) <= PASTE_INLINE_MAX_BYTES && byteLength(JSON.stringify(text)) <= PASTE_INLINE_MAX_BYTES;
  return inline ? null : new File([text], PASTED_TEXT_FILE, { type: "text/plain" });
}

/** The attachment already holding this pasted text, inline or uploaded as its text file. */
export function attachedPaste(attachments: readonly Attachment[], pasted: string): Attachment | undefined {
  return attachments.find((a) => a.kind === "paste" ? a.text === pasted : a.kind === "file" && a.name === PASTED_TEXT_FILE && a.size === byteLength(pasted));
}

export function appendPastedText(text: string, pasted: string): string {
  if (!text) return pasted;
  return `${text}${text.endsWith("\n") ? "" : "\n\n"}${pasted}`;
}

export const INLINE_DROP_LIMIT = 512 * 1024;

export type DroppedFile = Pick<File, "name" | "size" | "type" | "text"> &
  Partial<Pick<File, "arrayBuffer">>;

export async function attachmentsFromDroppedFiles<T extends DroppedFile>(
  files: readonly T[],
  getPath: (file: T) => string,
): Promise<{ attachments: Attachment[]; rejectedNames: string[] }> {
  const results = await Promise.all(
    files.map(async (file) => {
      let path = "";
      try {
        path = getPath(file);
      } catch {
      }
      if (path) return { attachment: fileAttachment(file.name, path, file.size) };
      if (isInlineText(file) && file.size <= INLINE_DROP_LIMIT) {
        try {
          return { attachment: pasteAttachment(await file.text()) };
        } catch {
        }
      }
      return { rejectedName: file.name };
    }),
  );

  return {
    attachments: results.flatMap((result) =>
      "attachment" in result && result.attachment ? [result.attachment] : [],
    ),
    rejectedNames: results.flatMap((result) =>
      "rejectedName" in result && result.rejectedName ? [result.rejectedName] : [],
    ),
  };
}

function isInlineText(file: DroppedFile): boolean {
  return file.type.startsWith("text/") || file.type === "application/json";
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function pasteSummary(a: { lines: number; size: number }): string {
  return `${a.lines} lines, ${formatSize(a.size)}`;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function composeMessage(text: string, attachments: Attachment[]): string {
  const parts = [text.trim()];
  attachments.forEach((a, i) => {
    if (attachmentUnsent(a)) return;
    if (a.kind === "paste") {
      parts.push(`<pasted-text index="${i + 1}">\n${a.text}\n</pasted-text>`);
    } else if (a.kind === "image") {
      parts.push(`<attached-image path="${escapeAttribute(a.path)}" name="${escapeAttribute(a.name)}" />`);
    } else {
      parts.push(`<attached-file path="${escapeAttribute(a.path)}" name="${escapeAttribute(a.name)}" />`);
    }
  });
  return parts.filter(Boolean).join("\n\n");
}

/** File paths are untrusted prompt content: keep them inside the quoted attribute. */
export function escapeAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\t", "&#9;")
    .replaceAll("\r", "&#13;")
    .replaceAll("\n", "&#10;");
}

export type TranscriptFileAttachment = {
  path: string;
  name: string;
  private?: boolean;
  bytes?: number;
};

export type TranscriptImageAttachment = {
  path: string;
  name: string;
  private?: boolean;
};

export type TranscriptAttachments = {
  display: string;
  images: TranscriptImageAttachment[];
  files: TranscriptFileAttachment[];
};

/** A second encoded pass stays encoded rather than turning attacker-controlled text into markup. */
export function decodeAttachmentAttribute(value: string): string {
  return value.replace(/&(quot|lt|gt|amp);|&#(9|10|13);/g, (entity, named: string | undefined, numeric: string | undefined) => {
    if (numeric === "9") return "\t";
    if (numeric === "10") return "\n";
    if (numeric === "13") return "\r";
    if (named === "quot") return '"';
    if (named === "lt") return "<";
    if (named === "gt") return ">";
    if (named === "amp") return "&";
    return entity;
  });
}

/** Control and bidi characters can make an untrusted name misleading. */
export function transcriptFileName(path: string, name?: string): string {
  const clean = (value: string) => Array.from(value, (character) => {
    const code = character.codePointAt(0) ?? 0;
    const control = code <= 31 || (code >= 127 && code <= 159);
    const bidiControl = (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
    return control || bidiControl ? " " : character;
  }).join("").replace(/\s+/g, " ").trim();
  const safe = name && clean(attachmentBasename(name));
  return Array.from(safe || clean(attachmentBasename(path)) || "Attached file").slice(0, 180).join("");
}

export function isPrivateAttachmentPath(path: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.[a-z0-9]+$/i
    .test(attachmentBasename(path));
}

type TranscriptFence = {
  marker: "`" | "~";
  length: number;
};

type TranscriptBlock =
  | { kind: "untilBlank" }
  | { kind: "untilToken"; closingToken: string; hiddenWrapper?: boolean };

const PASTED_TEXT_OPEN = /^ {0,3}<pasted-text(?:[\t ]+index="\d+")?[\t ]*>[\t ]*$/i;
const PASTED_TEXT_CLOSE = /^[\t ]*<\/pasted-text>[\t ]*$/i;

/** An unterminated fence protects the rest of the message: examples must never become actionable attachments. */
function transcriptFenceMarker(line: string): (TranscriptFence & { remainder: string }) | null {
  let index = 0;
  while (index < line.length && index < 4 && line[index] === " ") index += 1;
  if (index > 3) return null;
  const marker = line[index];
  if (marker !== "`" && marker !== "~") return null;
  const start = index;
  while (index < line.length && line[index] === marker) index += 1;
  const length = index - start;
  if (length < 3) return null;
  return { marker, length, remainder: line.slice(index) };
}

const COMMONMARK_BLOCK_TAGS = [
  "address", "article", "aside", "base", "basefont", "blockquote", "body", "caption", "center", "col",
  "colgroup", "dd", "details", "dialog", "dir", "div", "dl", "dt", "fieldset", "figcaption", "figure",
  "footer", "form", "frame", "frameset", "h[1-6]", "head", "header", "hr", "html", "iframe", "legend",
  "li", "link", "main", "menu", "menuitem", "nav", "noframes", "ol", "optgroup", "option", "p",
  "param", "search", "section", "summary", "table", "tbody", "td", "tfoot", "th", "thead", "title",
  "tr", "track", "ul",
].join("|");

const COMMONMARK_TYPE_1 = /^ {0,3}<(script|pre|style|textarea)(?:[\t ]|>|$)/i;
const COMMONMARK_TYPE_6 = new RegExp(
  `^ {0,3}</?(?:${COMMONMARK_BLOCK_TAGS})(?:[\\t ]|/?>|$)`,
  "i",
);
const HTML_ATTRIBUTE_NAME = "[A-Za-z_:][A-Za-z0-9_.:-]*";
const HTML_ATTRIBUTE_VALUE = `(?:[^\\s"'=<>\\x60]+|'[^']*'|"[^"]*")`;
const HTML_ATTRIBUTE = `(?:[\\t ]+${HTML_ATTRIBUTE_NAME}(?:[\\t ]*=[\\t ]*${HTML_ATTRIBUTE_VALUE})?)`;
const COMMONMARK_TYPE_7 = new RegExp(
  `^ {0,3}(?:<[A-Za-z][A-Za-z0-9-]*${HTML_ATTRIBUTE}*[\\t ]*/?>|</[A-Za-z][A-Za-z0-9-]*[\\t ]*>)[\\t ]*$`,
);

/** CommonMark HTML blocks: types 1-5 end at their terminator, types 6-7 at the next blank line. */
function transcriptBlockStarting(line: string): TranscriptBlock | null {
  const lower = line.toLowerCase();
  const commentStart = lower.indexOf("<!--");
  if (commentStart >= 0 && lower.indexOf("-->", commentStart + 4) < 0) {
    return { kind: "untilToken", closingToken: "-->" };
  }

  const content = line.match(/^ {0,3}(.*)$/)?.[1];
  if (content === undefined) return null;
  const lowerContent = content.toLowerCase();

  const pastedText = /^<pasted-text(?:[\t >]|$)/i.exec(content);
  if (pastedText) {
    return lowerContent.includes("</pasted-text>")
      ? null
      : { kind: "untilToken", closingToken: "</pasted-text>" };
  }

  const typeOne = COMMONMARK_TYPE_1.exec(line);
  if (typeOne) {
    const closingToken = `</${typeOne[1]!.toLowerCase()}>`;
    return lower.includes(closingToken)
      ? null
      : { kind: "untilToken", closingToken };
  }

  const processing = lowerContent.indexOf("<?");
  if (processing === 0) {
    return lowerContent.indexOf("?>", 2) >= 0
      ? null
      : { kind: "untilToken", closingToken: "?>" };
  }
  const cdata = lowerContent.indexOf("<![cdata[");
  if (cdata === 0) {
    return lowerContent.indexOf("]]>", 9) >= 0
      ? null
      : { kind: "untilToken", closingToken: "]]>" };
  }
  if (/^<![A-Za-z]/.test(content)) {
    return content.indexOf(">", 2) >= 0
      ? null
      : { kind: "untilToken", closingToken: ">" };
  }

  if (COMMONMARK_TYPE_6.test(line) || COMMONMARK_TYPE_7.test(line)) {
    return { kind: "untilBlank" };
  }
  return null;
}

const TRANSCRIPT_ATTACHMENT_TAG =
  /^<attached-(image|file)[\t ]+path="([^"\r\n]*)"(?:[\t ]+name="([^"\r\n]*)")?[\t ]*\/>[\t ]*$/;

export function splitTranscriptAttachments(
  text: string,
  trimDisplay = true,
  hidePasteWrappers = true,
): TranscriptAttachments {
  const images: TranscriptImageAttachment[] = [];
  const files: TranscriptFileAttachment[] = [];
  let display = "";
  let fence: TranscriptFence | null = null;
  let block: TranscriptBlock | null = null;
  let cursor = 0;

  while (cursor < text.length) {
    const newline = text.indexOf("\n", cursor);
    const lineEnd = newline >= 0 ? newline : text.length;
    const wholeLineEnd = newline >= 0 ? newline + 1 : text.length;
    const rawLine = text.slice(cursor, lineEnd);
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    const marker = transcriptFenceMarker(line);
    let consumed = false;

    if (fence) {
      if (
        marker &&
        marker.marker === fence.marker &&
        marker.length >= fence.length &&
        /^[\t ]*$/.test(marker.remainder)
      ) {
        fence = null;
      }
    } else if (block) {
      if (block.kind === "untilBlank") {
        if (/^[\t ]*$/.test(line)) block = null;
      } else if (line.toLowerCase().includes(block.closingToken)) {
        if (block.hiddenWrapper && PASTED_TEXT_CLOSE.test(line)) consumed = true;
        block = null;
      }
    } else if (marker) {
      fence = { marker: marker.marker, length: marker.length };
    } else {
      const match = TRANSCRIPT_ATTACHMENT_TAG.exec(line);
      if (match) {
        const kind = match[1] as "image" | "file";
        const path = decodeAttachmentAttribute(match[2]!);
        if (path) {
          const attachment = {
            path,
            name: transcriptFileName(path, match[3] && decodeAttachmentAttribute(match[3])),
            ...(isPrivateAttachmentPath(path) ? { private: true } : {}),
          };
          if (kind === "image") images.push(attachment);
          else files.push(attachment);
          consumed = true;
        }
      }
      if (!consumed) {
        block = transcriptBlockStarting(line);
        if (hidePasteWrappers && block?.kind === "untilToken" && block.closingToken === "</pasted-text>" && PASTED_TEXT_OPEN.test(line)) {
          block = { ...block, hiddenWrapper: true };
          consumed = true;
        }
      }
    }

    if (!consumed) display += text.slice(cursor, wholeLineEnd);
    cursor = wholeLineEnd;
  }

  return { display: trimDisplay ? display.trim() : display, images, files };
}

/** A file uploaded for a message and taken off it before sending: the server keeps it only while a message uses it. */
export function discardUnsentUpload(attachment: Attachment): void {
  if ((attachment.kind !== "image" && attachment.kind !== "file") || !attachment.path) return;
  const name = attachmentBasename(attachment.path);
  if (!/^[A-Za-z0-9-]+\.[A-Za-z0-9]{1,10}$/.test(name)) return;
  void fetch(`/api/attachments/${encodeURIComponent(name)}`, { method: "DELETE" }).catch(() => undefined);
}

export function attachmentBasename(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] ?? "";
}

const previewHandoffs = new Map<string, { url: string; timer: ReturnType<typeof setTimeout> }>();
const PREVIEW_HANDOFF_MS = 60_000;

function revokeBlobUrl(url: string | undefined): void {
  if (!url?.startsWith("blob:") || typeof URL.revokeObjectURL !== "function") return;
  URL.revokeObjectURL(url);
}

export function handoffAttachmentImagePreview(path: string, previewUrl: string | undefined): void {
  if (!path || !previewUrl?.startsWith("blob:")) return;
  const previous = previewHandoffs.get(path);
  if (previous) {
    clearTimeout(previous.timer);
    if (previous.url !== previewUrl) revokeBlobUrl(previous.url);
  }
  const timer = setTimeout(() => {
    if (previewHandoffs.get(path)?.url !== previewUrl) return;
    previewHandoffs.delete(path);
    revokeBlobUrl(previewUrl);
  }, PREVIEW_HANDOFF_MS);
  (timer as ReturnType<typeof setTimeout> & { unref?: () => void }).unref?.();
  previewHandoffs.set(path, { url: previewUrl, timer });
}

export function releaseAttachmentImagePreview(attachment: ImageAttachment): void {
  const handed = attachment.path ? previewHandoffs.get(attachment.path) : undefined;
  if (handed && handed.url === attachment.previewUrl) {
    clearTimeout(handed.timer);
    previewHandoffs.delete(attachment.path);
  }
  revokeBlobUrl(attachment.previewUrl);
}

/** The renderer never loads a transcript-provided URL directly; only server-generated names become same-origin URLs. */
export function attachmentImageUrl(path: string): string | null {
  const local = previewHandoffs.get(path);
  if (local) return local.url;
  const name = attachmentBasename(path);
  if (!/^[A-Za-z0-9-]+\.(png|jpg|gif|webp)$/.test(name)) return null;
  return `/api/attachments/${encodeURIComponent(name)}`;
}

export function attachmentAudioUrl(path: string): string | null {
  const name = attachmentBasename(path);
  if (!/^[A-Za-z0-9-]+\.(?:mp3|wav)$/.test(name)) return null;
  return `/api/attachments/${encodeURIComponent(name)}`;
}

export function composerShouldRefocus(active: FocusNode | null, input: ComposerInputNode): boolean {
  if (!active || active === input) return true;
  const root = input.ownerDocument;
  if (active === root.body || active === root.documentElement) return true;
  const composer = input.closest("[data-tour=composer]");
  return Boolean(composer?.contains(active));
}

export function composerTakesFocusOnOpen(active: OpenFocusNode | null, input: ComposerInputNode): boolean {
  if (composerShouldRefocus(active, input)) return true;
  if (!active) return true;
  const tag = active.tagName?.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active.isContentEditable) return false;
  return !active.closest?.("[role=dialog], [role=alertdialog], [aria-modal=true]");
}

export function replyTargetTakesFocus(previousId: string | null | undefined, nextId: string | null | undefined): boolean {
  return Boolean(nextId) && nextId !== previousId;
}

// Also compiled for the server, which has no DOM types.
type FocusNode = object;
interface OpenFocusNode {
  tagName?: string;
  isContentEditable?: boolean;
  closest?(selector: string): object | null;
}
interface ComposerInputNode {
  ownerDocument: { body: FocusNode | null; documentElement: FocusNode | null };
  closest(selector: string): { contains(node: FocusNode | null): boolean } | null;
}

/** The files a sent message names, as the composer holds them. The message does not say how large they are, so size is 0. */
export function attachmentsInMessage(text: string): Attachment[] {
  const { images, files } = splitTranscriptAttachments(text);
  return [
    ...images.map(({ path, name }): ImageAttachment => {
      const extension = path.split(".").at(-1)!.toLowerCase();
      return { kind: "image", id: newId(), path, name, size: 0, mime: `image/${extension === "jpg" ? "jpeg" : extension}` };
    }),
    ...files.map(({ path, name }) => fileAttachment(name, path, 0)),
  ];
}
