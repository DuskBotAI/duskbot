// Optional local OCR sidecar for check photos. Off by default; never uploads images.
// Engines: rapidocr | paddleocr | ollama (DeepSeek-OCR / similar via a local HTTP endpoint).
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";

export type CheckOcrEngine = "off" | "rapidocr" | "paddleocr" | "ollama";

export interface CheckOcrResult {
  engine: string;
  text: string;
}

export interface CheckOcrConfig {
  engine: CheckOcrEngine;
  /** Command template for rapidocr/paddleocr; `{image}` is replaced with the absolute path. */
  command?: string;
  /** Ollama (or compatible) base URL; default http://127.0.0.1:11434. */
  ollamaUrl?: string;
  /** Ollama model name; default deepseek-ocr. */
  ollamaModel?: string;
  timeoutMs?: number;
}

export function checkOcrConfigFromEnv(env: NodeJS.ProcessEnv = process.env): CheckOcrConfig {
  const raw = (env.DUSK_CHECK_OCR ?? "off").trim().toLowerCase();
  const engine: CheckOcrEngine =
    raw === "rapidocr" || raw === "paddleocr" || raw === "ollama" ? raw : "off";
  return {
    engine,
    command: env.DUSK_CHECK_OCR_COMMAND?.trim() || undefined,
    ollamaUrl: env.DUSK_CHECK_OCR_URL?.trim() || "http://127.0.0.1:11434",
    ollamaModel: env.DUSK_CHECK_OCR_MODEL?.trim() || "deepseek-ocr",
    timeoutMs: Number(env.DUSK_CHECK_OCR_TIMEOUT_MS) > 0 ? Number(env.DUSK_CHECK_OCR_TIMEOUT_MS) : 20_000,
  };
}

function runCommand(command: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, { shell: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("OCR sidecar timed out."));
    }, timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => { stdout += chunk.toString("utf8"); });
    child.stderr.on("data", (chunk: Buffer) => { stderr += chunk.toString("utf8"); });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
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

const DEFAULT_COMMANDS: Record<"rapidocr" | "paddleocr", string> = {
  rapidocr: "rapidocr_onnxruntime '{image}'",
  paddleocr: "paddleocr ocr -i '{image}' --use_angle_cls true",
};

/** Run the configured sidecar; returns null when off or when the sidecar fails (caller keeps vision-only). */
export async function runCheckOcrSidecar(
  imagePath: string,
  cfg: CheckOcrConfig = checkOcrConfigFromEnv(),
  signal?: AbortSignal,
): Promise<CheckOcrResult | null> {
  if (cfg.engine === "off") return null;
  const timeoutMs = cfg.timeoutMs ?? 20_000;
  try {
    if (cfg.engine === "ollama") {
      const text = await runOllama(imagePath, cfg, signal);
      return text ? { engine: `ollama:${cfg.ollamaModel ?? "deepseek-ocr"}`, text } : null;
    }
    const template = cfg.command ?? DEFAULT_COMMANDS[cfg.engine];
    const command = template.replaceAll("{image}", imagePath.replace(/'/gu, `'\\''`));
    const text = await runCommand(command, timeoutMs);
    return text ? { engine: cfg.engine, text } : null;
  } catch {
    return null;
  }
}
