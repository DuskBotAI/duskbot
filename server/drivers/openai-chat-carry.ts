// A chat turn that a usage or rate limit cut off after it ran tools: the limit is reported the way every engine reports
// one, so the turn waits for the reset (or a backup the person chose takes it) through the shared limit hold, and the
// steps it ran ride into the turn that carries it on, on this engine or a chat-engine backup, instead of starting over.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { dataDirFor } from "../../electron/legacy-names.mjs";
import { writeFileAtomic } from "../atomic.ts";
import type { ChatReceipt, ChatReceipts } from "../contracts.ts";
import { prefixBytes } from "../context-rebuild.ts";
import { isLimitResume } from "../limit-resume.ts";
import { object, type ChatToolCall } from "./openai-chat-protocol.ts";
import { classifyError } from "./retry.ts";

export interface CarriedMessage {
  role: "assistant" | "tool";
  content: string | null;
  tool_calls?: ChatToolCall[];
  tool_call_id?: string;
}

/** a limit reached by the turn's last request, as runtime.error's limit facts; null for any other failure */
export function chatLimitFacts(error: unknown, now = Date.now()): { limit: "engine"; limitResetsAt?: number } | null {
  const reason = classifyError(error instanceof Error ? error : { text: String(error) }).reason;
  if (reason !== "rate_limited" && reason !== "quota") return null;
  const { retryAfterMs: asked, limitResetAt: named } = (error ?? {}) as { retryAfterMs?: unknown; limitResetAt?: unknown };
  const at = typeof asked === "number" && asked > 0 ? now + asked : typeof named === "number" && named > now ? named : undefined;
  return { limit: "engine", ...(at ? { limitResetsAt: at } : {}) };
}

const RESULT_MAX = 2_000;
const CARRY_MAX = 48_000;
const KEEP_MS = 8 * 24 * 60 * 60_000;
const THREADS_MAX = 64;

export function receiptText(text: string): string {
  return Buffer.byteLength(text) <= RESULT_MAX ? text : `${prefixBytes(text, RESULT_MAX)}\n[earlier result shortened]`;
}

function boundedResult(text: string): string {
  if (text.length <= RESULT_MAX) return text;
  let receipt: Record<string, unknown> | undefined;
  try { receipt = object(JSON.parse(text)); } catch {}
  if (typeof receipt?.ok !== "boolean" || typeof receipt.result !== "string") return text.slice(0, RESULT_MAX);
  const note = "\n[earlier result shortened]";
  const { ok, result } = receipt;
  let room = RESULT_MAX - JSON.stringify({ ok, result: note }).length;
  for (;;) {
    const shortened = JSON.stringify({ ok, result: prefixBytes(result, room) + note });
    if (shortened.length <= RESULT_MAX) return shortened;
    room = Math.floor(room / 2);
  }
}

/** the tool calls and their results after `from`, whole pairs only, bounded: past the bound the newest pairs stay */
export function carriedSteps(messages: ReadonlyArray<{ role: string; content?: unknown; tool_calls?: ChatToolCall[]; tool_call_id?: string }>, from: number): CarriedMessage[] {
  const pairs: CarriedMessage[][] = [];
  for (let index = from + 1; index < messages.length; index++) {
    const message = messages[index]!;
    if (message.role !== "assistant" || !message.tool_calls?.length) continue;
    const ids = new Set(message.tool_calls.map((call) => call.id));
    const results: CarriedMessage[] = [];
    for (const entry of messages.slice(index + 1, index + 1 + ids.size)) {
      if (entry.role !== "tool" || !entry.tool_call_id || !ids.delete(entry.tool_call_id)) break;
      results.push({ role: "tool", tool_call_id: entry.tool_call_id, content: boundedResult(String(entry.content ?? "")) });
    }
    if (ids.size || results.length !== message.tool_calls.length) break;
    pairs.push([
      { role: "assistant", content: typeof message.content === "string" ? message.content : null, tool_calls: message.tool_calls },
      ...results,
    ]);
  }
  let bytes = 0, first = pairs.length;
  for (; first > 0; first--) {
    const size = Buffer.byteLength(JSON.stringify(pairs[first - 1]));
    if (bytes + size > CARRY_MAX) break;
    bytes += size;
  }
  return pairs.slice(first).flat();
}

/** where the steps wait: next to the held turns (limit-held-turns.json), so a restart during the wait keeps them */
export function carriedWorkFile(env: NodeJS.ProcessEnv = process.env): string {
  return join(dataDirFor(env.DUSK_DATA_DIR, homedir()), "limit-carried-steps.json");
}

type Request = { botId?: string; receipts: ChatReceipts; limitResume?: boolean };
type Kept = { at: number; steps: CarriedMessage[]; next?: true; botId?: string; receipts?: Array<[string, ChatReceipt]> };

function heldReceipts(receipts: ChatReceipts): Kept["receipts"] {
  let room = CARRY_MAX;
  return Array.from(receipts, ([key, receipt]): [string, ChatReceipt] => {
    room -= Buffer.byteLength(receipt.text);
    return [key, room >= 0 ? receipt : { ...receipt, text: "" }];
  });
}

function load(file: string | undefined): Map<string, Kept> {
  if (!file) return new Map();
  try {
    const saved = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    return new Map(Object.entries(saved).flatMap(([threadId, value]): Array<[string, Kept]> => {
      const row = value as Partial<Kept> | null;
      if (!row || !Number.isFinite(row.at) || !Array.isArray(row.steps)) return [];
      const receipts = Array.isArray(row.receipts) ? row.receipts.filter((r) => Array.isArray(r)
        && typeof r[0] === "string" && typeof r[1]?.text === "string" && typeof r[1].title === "string"
        && ["completed", "denied", "uncertain"].includes(r[1].status)) : undefined;
      return [[threadId, { at: row.at!, steps: row.steps, botId: row.botId, receipts, ...(row.next === true ? { next: true as const } : {}) }]];
    }));
  } catch {
    return new Map();
  }
}

/** Per conversation, the steps a limited turn ran. The next chat-engine turn there takes them once: only the turn that
 * carries the limited one on, or the person's message that ended its wait, gets them; any other turn (a backup already
 * finished the work) clears them. */
export function createCarriedWork(options: { file?: string; now?: () => number } = {}) {
  const now = options.now ?? Date.now;
  const kept = load(options.file);
  const save = () => {
    if (!options.file) return;
    try {
      if (kept.size || existsSync(options.file)) writeFileAtomic(options.file, JSON.stringify(Object.fromEntries(kept)), { mode: 0o600 });
    } catch (error) {
      console.warn(`carried steps: could not save: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  return {
    keep(threadId: string, steps: CarriedMessage[], request?: Request): void {
      if (!steps.length && !request?.receipts.size) return;
      kept.delete(threadId);
      kept.set(threadId, { at: now(), steps, botId: request?.botId, receipts: request && heldReceipts(request.receipts) });
      if (kept.size > THREADS_MAX) kept.delete(kept.keys().next().value!);
      save();
    },
    /** the person wrote while the limited turn waited: their next turn carries the steps on */
    forNextTurn(threadId: string): void {
      const entry = kept.get(threadId);
      if (!entry || entry.next) return;
      entry.next = true;
      save();
    },
    take(threadId: string, text: string, request?: Request): CarriedMessage[] {
      const entry = kept.get(threadId);
      if (!entry || (entry.botId !== undefined && entry.botId !== request?.botId)) return [];
      kept.delete(threadId);
      save();
      if (now() - entry.at > KEEP_MS || (!entry.next && !(request?.limitResume ?? isLimitResume(text)))) return [];
      if (request && !entry.next) {
        for (const [key, receipt] of entry.receipts ?? []) {
          if (!request.receipts.has(key)) request.receipts.set(key, receipt);
        }
      }
      return entry.steps;
    },
  };
}

export type CarriedWork = ReturnType<typeof createCarriedWork>;

const sharedWork = new Map<string, CarriedWork>();

/** one store per file for every chat engine, so a backup takes the steps and no engine's save drops another's */
export function sharedCarriedWork(file: string): CarriedWork {
  let work = sharedWork.get(file);
  if (!work) sharedWork.set(file, work = createCarriedWork({ file }));
  return work;
}

/** the person's message ended a limit wait in this conversation: the steps the held turn ran go into that message's turn */
export function carryIntoNextTurn(threadId: string, file = carriedWorkFile()): void {
  sharedCarriedWork(file).forNextTurn(threadId);
}
