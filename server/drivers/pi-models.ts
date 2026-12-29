// What pi can run on, read over its RPC mode, and how it words a refusal.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";

import type { ModelCatalog } from "../contracts.ts";
import { execCli, killCliTree, spawnCli } from "../procs.ts";
import { decodePiFrame, PiRpcChunks, piLineReader } from "./pi-rpc.ts";

export const PI_ARGS = ["--mode", "rpc", "--no-session"];
const PI_MODEL_UPDATE_ARGS = ["update", "--models", "--no-approve"];
/** omp's RPC transport caps a frame at 1 MiB and chunks bigger ones only after the client
 *  negotiates protocol 2. Vanilla pi has no handshake frame to wait for. */
export const PI_NEGOTIATE_FRAME = { id: "negotiate", type: "negotiate_protocol", protocolVersion: 2 };

/** pi answered success:false: an explicit refusal from a live runtime, not a transport failure. */
export class PiRpcRefusalError extends Error {}

export const PI_NEEDS_LOGIN = "Pi has no AI to use yet. Run `pi` in a terminal, sign in with /login, then try again.";

/** pi 1.12 words a refused prompt or set_model this way when no provider is signed in; the lines after it are file paths. */
export function piRefusal(command: string, said: unknown): { message: string; setup?: true } {
  const reason = typeof said === "string" ? said.split("\n")[0]!.trim().slice(0, 300) : "";
  if (/^No (?:API key found|models? (?:available|selected))/i.test(reason)) return { message: PI_NEEDS_LOGIN, setup: true };
  return { message: reason ? `Pi stopped: ${reason}` : `pi ${command} failed` };
}

export interface PiModelEntry {
  provider: string;
  id: string;
  name?: string;
}

interface PiModelsResponse {
  type: "response";
  command: "get_available_models";
  success: boolean;
  data?: { models?: PiModelEntry[] };
}

function piCatalogFromFrame(frame: unknown, fallbackDefault: string): ModelCatalog | null {
  const res = frame as PiModelsResponse;
  if (res?.type !== "response" || res.command !== "get_available_models" || !res.success) return null;
  const options: Array<{ id: string; label: string; custom: true; provider: string }> = [];
  for (const m of res.data?.models ?? []) {
    if (!m?.provider || !m?.id) continue;
    const id = `${m.provider}/${m.id}`;
    options.push({ id, label: m.name ?? m.id, custom: true, provider: m.provider });
  }
  // Pi lists only models it can run now; its saved default may belong to a provider the person signed out of.
  const usable = !options.length || options.some((option) => option.id === fallbackDefault);
  return { default: (usable && fallbackDefault) || (options[0]?.id ?? ""), options };
}

export function parsePiCatalog(stdout: string, fallbackDefault = ""): ModelCatalog {
  for (const line of stdout.split("\n")) {
    if (!line.trim()) continue;
    let msg: unknown;
    try {
      msg = JSON.parse(line);
    } catch {
      continue;
    }
    const catalog = piCatalogFromFrame(msg, fallbackDefault);
    if (catalog) return catalog;
  }
  return { default: fallbackDefault, options: [] };
}

function readPiDefaultModel(env: Record<string, string | undefined>): string {
  const home = env.HOME || env.USERPROFILE || homedir();
  try {
    const s = JSON.parse(readFileSync(`${home}/.pi/agent/settings.json`, "utf8")) as {
      defaultProvider?: string;
      defaultModel?: string;
    };
    return s.defaultProvider && s.defaultModel ? `${s.defaultProvider}/${s.defaultModel}` : "";
  } catch {
    return "";
  }
}

export async function fetchPiModels(cli: string, env: Record<string, string | undefined>): Promise<ModelCatalog> {
  return await askPiModels(cli, env) ?? { default: readPiDefaultModel(env), options: [] };
}

/** pi's own answer, which may list nothing; null when it gave none. */
export async function askPiModels(cli: string, env: Record<string, string | undefined>): Promise<ModelCatalog | null> {
  const child = spawnCli(cli, PI_ARGS, { stdio: ["pipe", "pipe", "pipe"], env });
  return new Promise((resolve) => {
    let done = false;
    const fallbackDefault = readPiDefaultModel(env);
    const finish = (catalog: ModelCatalog | null) => {
      if (done) return;
      done = true;
      try {
        killCliTree(child);
      } catch {}
      resolve(catalog);
    };
    const timer = setTimeout(() => finish(null), 15_000);
    timer.unref?.();
    const chunks = new PiRpcChunks();
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", piLineReader((line) => {
      const frame = decodePiFrame(line, chunks);
      if (frame?.command !== "get_available_models") return false;
      clearTimeout(timer);
      finish(piCatalogFromFrame(frame, fallbackDefault));
      return true;
    }));
    child.on("error", () => finish(null));
    child.on("close", () => finish(null));
    try {
      child.stdin.write(`${JSON.stringify(PI_NEGOTIATE_FRAME)}\n`);
      child.stdin.write(JSON.stringify({ id: "catalog", type: "get_available_models" }) + "\n");
    } catch {
      finish(null);
    }
  });
}

export async function updatePiModelCatalog(
  cli: string,
  env: Record<string, string | undefined>,
): Promise<boolean> {
  return new Promise((resolve) => {
    execCli(
      cli,
      PI_MODEL_UPDATE_ARGS,
      { env, timeout: 60_000, maxBuffer: 1024 * 1024 },
      (error) => resolve(!error),
    );
  });
}
