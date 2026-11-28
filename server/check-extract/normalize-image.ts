import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import type { ExtractImage } from "../extractor/types.ts";

const MIN_EDGE = 1600;
const MAX_EDGE = 2048;
/** Phone photos may be large before normalize; after normalize they must fit the extractor cap. */
export const CHECK_IMAGE_INPUT_MAX_BYTES = 25 * 1024 * 1024;
export const CHECK_IMAGE_OUTPUT_MAX_BYTES = 1024 * 1024;

const RASTER = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const HEIC = new Set([".heic", ".heif"]);

export type NormalizeImageResult =
  | { ok: true; image: ExtractImage; bytes: number; path: string; normalized: boolean; close: () => Promise<void> }
  | { ok: false; error: string };

function run(argv: string[], timeoutMs = 60_000): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(argv[0]!, argv.slice(1), { shell: false, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("image normalize timed out"));
    }, timeoutMs);
    child.stderr.on("data", (chunk: Buffer) => { stderr += chunk.toString("utf8"); });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stderr });
    });
  });
}

async function ffmpegNormalize(input: string, output: string): Promise<void> {
  // ffmpeg autorotates via EXIF by default for stills. Long edge clamped to 1600–2048.
  const vf = `scale='if(lt(max(iw\\,ih)\\,${MIN_EDGE})\\,${MIN_EDGE}/max(iw\\,ih)*iw\\,if(gt(max(iw\\,ih)\\,${MAX_EDGE})\\,${MAX_EDGE}/max(iw\\,ih)*iw\\,iw))':-2`;
  const result = await run([
    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
    "-i", input,
    "-vf", vf,
    "-frames:v", "1",
    "-q:v", "3",
    output,
  ]);
  if (result.code !== 0) throw new Error(result.stderr.trim() || "ffmpeg normalize failed");
}

async function heicToJpeg(input: string, output: string): Promise<void> {
  // Prefer heif-convert when present; otherwise try ffmpeg (may lack HEIF demuxer).
  try {
    const converted = await run(["heif-convert", input, output]);
    if (converted.code === 0) return;
  } catch {
    /* try ffmpeg */
  }
  const result = await run([
    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
    "-i", input,
    "-frames:v", "1",
    "-q:v", "3",
    output,
  ]);
  if (result.code !== 0) {
    throw new Error("HEIC/HEIF could not be converted on this machine (install libheif/heif-convert or a HEIF-capable ffmpeg).");
  }
}

/**
 * Normalize a check photo for extract: EXIF autorotate, long-edge ~1600–2048, JPEG out.
 * Accepts large phone photos; HEIC when the host can convert it.
 */
export async function normalizeCheckImage(inputPath: string): Promise<NormalizeImageResult> {
  const extension = extname(inputPath).toLowerCase();
  if (!RASTER.has(extension) && !HEIC.has(extension)) {
    return { ok: false, error: "file must be a PNG, JPEG, WebP, or HEIC image of the check." };
  }
  let info;
  try {
    info = await stat(inputPath);
  } catch {
    return { ok: false, error: "Nothing was found at that path." };
  }
  if (!info.isFile()) return { ok: false, error: "file must be a file, not a folder." };
  if (info.size > CHECK_IMAGE_INPUT_MAX_BYTES) {
    return { ok: false, error: "The image is over 25 MB. Make it smaller first." };
  }

  const tempDir = await mkdtemp(join(tmpdir(), "dusk-check-norm-"));
  const close = async () => { await rm(tempDir, { recursive: true, force: true }).catch(() => undefined); };

  try {
    let source = inputPath;
    if (HEIC.has(extension)) {
      const heicJpeg = join(tempDir, "from-heic.jpg");
      await heicToJpeg(inputPath, heicJpeg);
      source = heicJpeg;
    }

    const outPath = join(tempDir, `${basename(inputPath, extension) || "check"}.jpg`);
    try {
      await ffmpegNormalize(source, outPath);
    } catch (error) {
      // Fallback: copy bytes through when ffmpeg cannot scale (still re-wrap HEIC→JPEG above).
      if (source !== inputPath) {
        await writeFile(outPath, await readFile(source));
      } else if (extension === ".jpg" || extension === ".jpeg") {
        await writeFile(outPath, await readFile(source));
      } else {
        await close();
        return { ok: false, error: error instanceof Error ? error.message : "Could not normalize the check image." };
      }
    }

    let bytes = await readFile(outPath);
    if (bytes.byteLength > CHECK_IMAGE_OUTPUT_MAX_BYTES) {
      const smaller = join(tempDir, "smaller.jpg");
      const shrink = await run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", outPath,
        "-vf", `scale='min(${MAX_EDGE}\\,iw)':'-2'`,
        "-frames:v", "1",
        "-q:v", "8",
        smaller,
      ]).catch(() => null);
      if (shrink && shrink.code === 0) {
        bytes = await readFile(smaller);
        await writeFile(outPath, bytes);
      }
    }
    if (bytes.byteLength > CHECK_IMAGE_OUTPUT_MAX_BYTES) {
      await close();
      return { ok: false, error: "The normalized image is still over 1 MB. Try a tighter crop." };
    }

    return {
      ok: true,
      path: outPath,
      bytes: bytes.byteLength,
      normalized: true,
      image: { mime: "image/jpeg", data: bytes.toString("base64") },
      close,
    };
  } catch (error) {
    await close();
    return { ok: false, error: error instanceof Error ? error.message : "Could not normalize the check image." };
  }
}
