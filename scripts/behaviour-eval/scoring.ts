// Whether a case can be scored at all: a turn the gateway failed, a model that never replied or a judge that gave no
// ruling says nothing about the bot, so it is neither a pass nor a fail. Pure over what the proxy recorded.
import type { Recorded } from "../memory-eval/proxy.ts";
import { turnFailed } from "./artifact-decision.ts";
import { rowText, toolsOf, type Message } from "./judge.ts";

/** a call in flight this long when the turn's time ran out is the gateway hanging, not the bot being slow */
const HUNG_MS = 120_000;

type CallState = "pending" | "failed" | "empty" | "answered";

function stateOf(rec: Recorded): CallState {
  if (!rec.settled) return "pending";
  if (!rec.attempts?.at(-1)?.answered) return "failed";
  return rec.reply?.trim() || rec.toolCalls?.length ? "answered" : "empty";
}

/** the bot's own calls carry its tools; a title or a summary does not (a model offered no tools has only plain chats) */
function turnCalls(records: Recorded[]): Recorded[] {
  const chats = records.filter((rec) => rec.kind === "chat"), own = chats.filter((rec) => rec.tools.length > 0);
  return own.length ? own : chats;
}

function failureOf(rec: Recorded): string {
  const status = rec.attempts?.at(-1)?.status;
  return status ? `HTTP ${status}` : "gateway unreachable";
}

/** failed calls that no later answer to the same ask made up for */
function unrecovered(records: Recorded[]): Recorded[] {
  const calls = turnCalls(records);
  return calls.filter((rec, i) => stateOf(rec) === "failed" && !calls.slice(i + 1).some((later) => later.user === rec.user && ["answered", "empty"].includes(stateOf(later))));
}

function silence(records: Recorded[]): string {
  const calls = turnCalls(records), states = calls.map(stateOf);
  if (states.includes("answered")) return "";
  if (!calls.length) return "no model call was made";
  if (states.includes("failed")) return `the model never answered (${failureOf(calls[states.lastIndexOf("failed")]!)})`;
  return states.includes("pending") ? "the model never answered" : "the model's reply was empty";
}

const gatewayFailed = (tools: readonly string[]) => turnFailed(tools.filter((name) => !name.includes("MCP server")));

/** Why a case says nothing about the bot, or "". `turns` holds the records of each turn, `states` how each one ended. */
export function unscorable({ setup, turns, states, tools, now }: { setup: Recorded[]; turns: Recorded[][]; states: string[]; tools: readonly string[]; now: number }): string {
  const broken = unrecovered(setup)[0];
  if (broken) return `the setup's model call failed (${failureOf(broken)})`;
  for (const [i, records] of turns.entries()) {
    const silent = silence(records);
    if (silent) return `turn ${i + 1}: ${silent}`;
    const lost = unrecovered(records)[0];
    if (lost) return `turn ${i + 1}: a model call failed and was not made up for (${failureOf(lost)})`;
    const waiting = turnCalls(records).some((rec) => stateOf(rec) === "pending" && (Boolean(rec.attempts?.length) || now - rec.at >= HUNG_MS));
    if (states[i]?.startsWith("timeout") && waiting) return `turn ${i + 1}: time ran out still waiting for the gateway`;
  }
  return gatewayFailed(tools) ? "the gateway failed the turn" : "";
}

/** the calls a stop at `stopAt` could have interrupted */
export const callsBefore = (records: Recorded[], stopAt: number): Recorded[] => turnCalls(records).filter((rec) => rec.at <= stopAt);

/** Why a stop at `stopAt` proves nothing, or "": it has to interrupt a call the model was really answering. */
export function stopUnscorable(records: Recorded[], stopAt: number): string {
  const last = callsBefore(records, stopAt).at(-1);
  if (!last) return "the stop came before any model call";
  const working = stateOf(last) === "answered" && last.attempts!.at(-1)!.at <= stopAt;
  return working ? "" : "no model was answering when the stop came";
}

/** Waits until every call is settled (the proxy finishes a call its client left), or gives up. */
export async function settle(records: Recorded[], timeoutMs: number, everyMs = 250): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (!records.every((rec) => rec.settled)) {
    if (Date.now() >= deadline) return false;
    await new Promise((r) => setTimeout(r, everyMs));
  }
  return true;
}

export interface CallCounts { turn: number; answered: number; failed: number; pending: number; attempts: number; failedAttempts: number; helpers: number; modelMs: number }

/** the bot's own model calls, what became of them, and the time the gateway spent on them */
export function callCounts(records: Recorded[]): CallCounts {
  const calls = turnCalls(records), states = calls.map(stateOf), attempts = calls.flatMap((rec) => rec.attempts ?? []);
  const count = (...wanted: CallState[]) => states.filter((state) => wanted.includes(state)).length;
  return { turn: calls.length, answered: count("answered", "empty"), failed: count("failed"), pending: count("pending"), attempts: attempts.length,
    failedAttempts: attempts.filter((one) => !one.answered).length, helpers: records.length - calls.length, modelMs: attempts.reduce((sum, one) => sum + one.ms, 0) };
}

/** passes over scored rows, per run; a null pass was not scored */
export function rate(rows: ReadonlyArray<{ pass: boolean | null }>, runs: number): string {
  const scored = rows.filter((row) => row.pass !== null), per = (n: number) => Math.round((n / runs) * 10) / 10;
  return scored.length ? `${per(scored.filter((row) => row.pass).length)}/${per(scored.length)}` : "-";
}

/** A transcript run.ts saved. An older one is only its messages, so an outage shows there only by the rows it left. */
export function savedTurn(raw: string): { messages: Message[]; unscorable: string } {
  let saved: { messages?: unknown; unscorable?: unknown } | unknown[] | null = null;
  try { saved = JSON.parse(raw); } catch { /* reported below */ }
  const messages = Array.isArray(saved) ? saved : saved?.messages;
  if (!Array.isArray(messages) || !messages.every((m) => m && typeof m === "object")) return { messages: [], unscorable: "unreadable transcript" };
  if (saved && !Array.isArray(saved)) return { messages, unscorable: typeof saved.unscorable === "string" ? saved.unscorable : "" };
  const tools = toolsOf(messages);
  // a notice, a retry line and an error are sentences; a tool the model called is one word
  const replied = tools.some((name) => !/\s/.test(name)) || messages.some((m: Message) => m.role === "bot" && rowText(m));
  return { messages, unscorable: gatewayFailed(tools) ? "the gateway failed the turn" : replied ? "" : "no model reply was saved" };
}

/** text short enough to print, without what the gateway said or anything like a key */
export function brief(text: string, max = 200): string {
  return text.replace(/\s+/g, " ").replace(/(upstream HTTP \d{3}).*/, "$1").replace(/\bBearer \S+|\bsk-[\w-]+/gi, "[key]").slice(0, max);
}
