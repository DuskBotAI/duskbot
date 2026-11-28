import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type CheckOcrEngine = "off" | "rapidocr" | "paddleocr" | "ollama";

export type CheckOcrOutcome =
  | { ran: true; engine: string; text: string }
  | { ran: false; reason: string };

export interface CheckOcrConfig {
  engine: CheckOcrEngine;
  /** Argv template; use `{image}` as a standalone argument for the absolute path. Never a shell string. */
  argv?: string[];
  ollamaUrl?: string;
  ollamaModel?: string;
  timeoutMs?: number;
  /** Cap sidecar stdout kept for compare (characters). */
  maxTextChars?: number;
}

const ALLOWED: ReadonlySet<CheckOcrEngine> = new Set(["off", "rapidocr", "paddleocr", "ollama"]);
const DEFAULT_MAX_TEXT = 8_000;

const DEFAULT_ARGV: Record<"rapidocr" | "paddleocr", string[]> = {
  rapidocr: ["rapidocr_onnxruntime", "{image}"],
  paddleocr: ["paddleocr", "ocr", "-i", "{image}", "--use_angle_cls", "true"],
};

export function checkOcrConfigFromEnv(env: NodeJS.ProcessEnv = process.env): CheckOcrConfig {
  const raw = (env.DUSK_CHECK_OCR ?? "off").trim().toLowerCase();
  const engine: CheckOcrEngine = ALLOWED.has(raw as CheckOcrEngine) ? raw as CheckOcrEngine : "off";
  const argvRaw = env.DUSK_CHECK_OCR_ARGV?.trim();
  let argv: string[] | undefined;
  if (argvRaw) {
    try {
      const parsed = JSON.parse(argvRaw) as unknown;
      if (Array.isArray(parsed) && parsed.every((part) => typeof part === "string") && parsed.includes("{image}")) {
        argv = parsed;
      }
    } catch {
      argv = undefined;
    }
  }
  return {
    engine,
    argv,
    ollamaUrl: env.DUSK_CHECK_OCR_URL?.trim() || "http://127.0.0.1:11434",
    ollamaModel: env.DUSK_CHECK_OCR_MODEL?.trim() || "deepseek-ocr",
    timeoutMs: Number(env.DUSK_CHECK_OCR_TIMEOUT_MS) > 0 ? Number(env.DUSK_CHECK_OCR_TIMEOUT_MS) : 20_000,
    maxTextChars: Number(env.DUSK_CHECK_OCR_MAX_CHARS) > 0 ? Number(env.DUSK_CHECK_OCR_MAX_CHARS) : DEFAULT_MAX_TEXT,
  };
}

function runArgv(argv: string[], timeoutMs: number, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!argv.length) {
      reject(new Error("OCR argv empty."));
      return;
    }
    const child = spawn(argv[0]!, argv.slice(1), { shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const onAbort = () => {
      child.kill("SIGKILL");
      reject(new Error("OCR sidecar aborted."));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("OCR sidecar timed out."));
    }, timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => { stdout += chunk.toString("utf8"); });
    child.stderr.on("data", (chunk: Buffer) => { stderr += chunk.toString("utf8"); });
    child.on("error", (error) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `OCR sidecar exited ${code ?? "?"}.`));
    });
  });
}

async function runOllama(imagePath: string, cfg: CheckOcrConfig, signal?: AbortSignal): Promise<string> {
  const bytes = await readFile(imagePath);
  const base = (cfg.ollamaUrl ?? "http://127.0.0.1:11434").replace(/\/$/u, "");
  const res = await fetch(`${base}/api/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal,
    body: JSON.stringify({
      model: cfg.ollamaModel ?? "deepseek-ocr",
      stream: false,
      prompt: "Transcribe all printed and handwritten text on this US check exactly. Do not invent fields.",
      images: [bytes.toString("base64")],
    }),
  });
  if (!res.ok) throw new Error(`OCR Ollama HTTP ${res.status}`);
  const body = await res.json() as { response?: unknown };
  return typeof body.response === "string" ? body.response.trim() : "";
}

function expandArgv(template: string[], imagePath: string): string[] {
  return template.map((part) => (part === "{image}" ? imagePath : part));
}

/** Independent OCR reader. Never shells; returns `{ran,reason}` when skipped or failed. */
export async function runCheckOcrSidecar(
  imagePath: string,
  cfg: CheckOcrConfig = checkOcrConfigFromEnv(),
  signal?: AbortSignal,
): Promise<CheckOcrOutcome> {
  if (!ALLOWED.has(cfg.engine) || cfg.engine === "off") {
    return { ran: false, reason: cfg.engine === "off" ? "ocr_off" : "engine_not_allowlisted" };
  }
  const timeoutMs = cfg.timeoutMs ?? 20_000;
  const maxChars = cfg.maxTextChars ?? DEFAULT_MAX_TEXT;
  let tempDir: string | null = null;
  try {
    let text: string;
    if (cfg.engine === "ollama") {
      text = await runOllama(imagePath, cfg, signal);
    } else {
      const template = cfg.argv ?? DEFAULT_ARGV[cfg.engine];
      if (!template.includes("{image}")) {
        return { ran: false, reason: "argv_missing_image_placeholder" };
      }
      // Copy into a temp path so the allowlisted binary never needs a shell-escaped user path.
      tempDir = await mkdtemp(join(tmpdir(), "dusk-check-ocr-"));
      const safePath = join(tempDir, `check${imagePath.includes(".") ? imagePath.slice(imagePath.lastIndexOf(".")) : ".img"}`);
      await writeFile(safePath, await readFile(imagePath));
      text = await runArgv(expandArgv(template, safePath), timeoutMs, signal);
    }
    if (!text) return { ran: false, reason: "empty_ocr_text" };
    return {
      ran: true,
      engine: cfg.engine === "ollama" ? `ollama:${cfg.ollamaModel ?? "deepseek-ocr"}` : cfg.engine,
      text: text.slice(0, maxChars),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "ocr_failed";
    return { ran: false, reason: message.slice(0, 200) };
  } finally {
    if (tempDir) await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
