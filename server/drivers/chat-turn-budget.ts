// An API engine resends the whole turn on every step, so each tool result rides every later request. Once the results the
// model has already read pass a budget, the oldest are cut to their start, down to half the budget, so the cut happens
// rarely and the requests between cuts keep one unchanged prefix for the provider's cache.
import type { OpenAIChatMessage } from "./openai-chat.ts";

export const TURN_RESULTS_BUDGET_BYTES = 48_000;
export const SHORTENED_RESULT_BYTES = 3_000;

export const shortenedNote = (kb: number) =>
  `[earlier tool result shortened to keep this turn small: it was ${kb}KB and you already read it. Use what you took from it; run the tool again only if you need a part not shown here.]`;

function head(text: string, limit: number): string {
  const bytes = Buffer.from(text);
  if (bytes.length <= limit) return text;
  let end = limit;
  while (end > 0 && (bytes[end]! & 0xc0) === 0x80) end--;
  return bytes.subarray(0, end).toString("utf8");
}

function shortened(content: string): string | null {
  let parsed: { ok?: unknown; result?: unknown };
  try { parsed = JSON.parse(content) as typeof parsed; } catch { return null; }
  if (typeof parsed?.result !== "string" || Buffer.byteLength(parsed.result) <= SHORTENED_RESULT_BYTES) return null;
  const kb = Math.ceil(Buffer.byteLength(parsed.result) / 1024);
  return JSON.stringify({ ok: parsed.ok, result: `${head(parsed.result, SHORTENED_RESULT_BYTES)}\n${shortenedNote(kb)}` });
}

/** Cuts, in place, the tool results after `from` that a later step already followed; the newest step's results stay whole.
 * Answers the bytes it freed. */
export function boundTurnResults(messages: OpenAIChatMessage[], from: number, budget = TURN_RESULTS_BUDGET_BYTES): number {
  const lastCall = messages.findLastIndex((message, index) => index > from && message.role === "assistant" && Boolean(message.tool_calls?.length));
  const results = messages.flatMap((message, index) =>
    index > from && message.role === "tool" && typeof message.content === "string" ? [index] : []);
  const size = (index: number) => Buffer.byteLength(messages[index]!.content as string);
  let total = results.reduce((sum, index) => sum + size(index), 0);
  if (total <= budget) return 0;
  let freed = 0;
  for (const index of results) {
    if (total <= budget / 2 || index > lastCall) break;
    const cut = shortened(messages[index]!.content as string);
    if (cut === null) continue;
    const saved = size(index) - Buffer.byteLength(cut);
    messages[index] = { ...messages[index]!, content: cut };
    total -= saved;
    freed += saved;
  }
  return freed;
}
