// Pull embedded Image XObjects out of a PDF without rendering pages (no canvas).
// Supports DCTDecode (JPEG) and FlateDecode DeviceRGB/Gray raw streams → PNG.
import { deflateSync, inflateSync } from "node:zlib";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface ExtractedPdfImage {
  path: string;
  page: number;
  width: number;
  height: number;
  mime: "image/jpeg" | "image/png";
}

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

/** Encode raw 8-bit RGB or Gray samples as a PNG. */
export function rawToPng(width: number, height: number, samples: Buffer, gray = false): Buffer {
  const bpp = gray ? 1 : 3;
  if (samples.length < width * height * bpp) {
    throw new Error("Image sample buffer shorter than width×height.");
  }
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * bpp);
    samples.copy(row, 1, y * width * bpp, (y + 1) * width * bpp);
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = gray ? 0 : 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

interface ImageObj {
  id: number;
  dict: string;
  stream: Buffer;
}

/** Naive PDF object scanner for /Subtype /Image streams (synthetic and common text+image statements). */
export function findPdfImageObjects(bytes: Buffer): ImageObj[] {
  const latin = bytes.toString("latin1");
  const out: ImageObj[] = [];
  const objRe = /(\d+)\s+0\s+obj\b/g;
  let match: RegExpExecArray | null;
  while ((match = objRe.exec(latin))) {
    const id = Number(match[1]);
    const start = match.index + match[0].length;
    const endMarker = latin.indexOf("endobj", start);
    if (endMarker < 0) continue;
    const body = latin.slice(start, endMarker);
    if (!/\/Subtype\s*\/Image\b/.test(body)) continue;
    const streamAt = body.indexOf("stream");
    if (streamAt < 0) continue;
    const dict = body.slice(0, streamAt);
    let dataStart = start + streamAt + "stream".length;
    if (latin[dataStart] === "\r") dataStart++;
    if (latin[dataStart] === "\n") dataStart++;
    const endstream = latin.indexOf("endstream", dataStart);
    if (endstream < 0) continue;
    let dataEnd = endstream;
    if (latin[dataEnd - 1] === "\n") dataEnd--;
    if (latin[dataEnd - 1] === "\r") dataEnd--;
    out.push({ id, dict, stream: bytes.subarray(dataStart, dataEnd) });
  }
  return out;
}

function dictInt(dict: string, key: string): number | null {
  const m = new RegExp(`/${key}\\s+(\\d+)\\b`).exec(dict);
  return m ? Number(m[1]) : null;
}

function decodeImage(obj: ImageObj): { mime: "image/jpeg" | "image/png"; bytes: Buffer; width: number; height: number } | null {
  const width = dictInt(obj.dict, "Width");
  const height = dictInt(obj.dict, "Height");
  if (!width || !height) return null;
  const filter = /\/Filter\s*\/(\w+)/.exec(obj.dict)?.[1] ?? /\/Filter\s*\[\s*\/(\w+)/.exec(obj.dict)?.[1] ?? "";
  if (filter === "DCTDecode") {
    return { mime: "image/jpeg", bytes: Buffer.from(obj.stream), width, height };
  }
  let samples = Buffer.from(obj.stream);
  if (filter === "FlateDecode") {
    try {
      samples = inflateSync(samples);
    } catch {
      return null;
    }
  } else if (filter) {
    return null;
  }
  const gray = /\/ColorSpace\s*\/DeviceGray\b/.test(obj.dict);
  const rgb = /\/ColorSpace\s*\/DeviceRGB\b/.test(obj.dict) || !gray;
  try {
    return { mime: "image/png", bytes: rawToPng(width, height, samples, !rgb && gray), width, height };
  } catch {
    return null;
  }
}

/** Infer page number from which page content stream references the image object id (best-effort). */
function pageOfImage(latin: string, objectId: number): number {
  const pages = [...latin.matchAll(/\/Type\s*\/Page\b/g)];
  if (!pages.length) return 1;
  let best = 1;
  const needle = new RegExp(`\\b${objectId}\\s+0\\s+R\\b`);
  // Search content streams / XObject maps near each page for a reference.
  for (let i = 0; i < pages.length; i++) {
    const from = pages[i]!.index;
    const to = i + 1 < pages.length ? pages[i + 1]!.index : latin.length;
    if (needle.test(latin.slice(from, to))) best = i + 1;
  }
  return best;
}

export async function extractEmbeddedPdfImages(
  pdfBytes: Buffer,
  outDir: string,
  options: { maxImages?: number } = {},
): Promise<ExtractedPdfImage[]> {
  const max = options.maxImages ?? 40;
  await mkdir(outDir, { recursive: true });
  const latin = pdfBytes.toString("latin1");
  const objects = findPdfImageObjects(pdfBytes).slice(0, max);
  const out: ExtractedPdfImage[] = [];
  let n = 0;
  for (const obj of objects) {
    const decoded = decodeImage(obj);
    if (!decoded) continue;
    n += 1;
    const ext = decoded.mime === "image/jpeg" ? "jpg" : "png";
    const name = `check-${String(n).padStart(2, "0")}.${ext}`;
    const path = join(outDir, name);
    await writeFile(path, decoded.bytes);
    out.push({
      path,
      page: pageOfImage(latin, obj.id),
      width: decoded.width,
      height: decoded.height,
      mime: decoded.mime,
    });
  }
  return out;
}
