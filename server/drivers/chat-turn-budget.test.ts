import { describe, expect, it } from "vitest";
import { boundTurnResults, SHORTENED_RESULT_BYTES, shortenedNote, TURN_RESULTS_BUDGET_BYTES } from "./chat-turn-budget.ts";
import type { OpenAIChatMessage } from "./openai-chat.ts";

const result = (id: string, bytes: number, ok = true): OpenAIChatMessage =>
  ({ role: "tool", tool_call_id: id, content: JSON.stringify({ ok, result: `${id}:` + "r".repeat(bytes) }) });
const call = (id: string): OpenAIChatMessage =>
  ({ role: "assistant", content: null, tool_calls: [{ id, type: "function", function: { name: "orders_report", arguments: "{}" } }] });
const turn = (rounds: number, bytes: number): OpenAIChatMessage[] => [
  { role: "system", content: "system" },
  { role: "user", content: "earlier" },
  { role: "user", content: "run the batch" },
  ...Array.from({ length: rounds }, (_, index) => [call(`c${index}`), result(`c${index}`, bytes)]).flat(),
];
const size = (messages: OpenAIChatMessage[]) => messages.filter((m) => m.role === "tool").reduce((sum, m) => sum + Buffer.byteLength(m.content as string), 0);

describe("boundTurnResults", () => {
  it("leaves a turn under its budget exactly as it was", () => {
    const messages = turn(3, 10_000);
    const before = JSON.stringify(messages);
    expect(boundTurnResults(messages, 2)).toBe(0);
    expect(JSON.stringify(messages)).toBe(before);
  });

  it("cuts the oldest results it already followed down to half the budget, keeping the newest step whole", () => {
    const messages = turn(5, 30_000);
    const newest = messages.at(-1)!.content;
    const freed = boundTurnResults(messages, 2);
    expect(freed).toBeGreaterThan(0);
    expect(messages.at(-1)!.content).toBe(newest);
    expect(size(messages)).toBeLessThanOrEqual(TURN_RESULTS_BUDGET_BYTES);
    const first = JSON.parse(messages[4]!.content as string);
    expect(first.ok).toBe(true);
    expect(first.result.startsWith("c0:rrr")).toBe(true);
    expect(first.result).toContain(shortenedNote(30));
    expect(Buffer.byteLength(first.result)).toBeLessThan(SHORTENED_RESULT_BYTES + 400);
    expect(messages[4]!.tool_call_id).toBe("c0");
  });

  it("holds its cut on the next step, so the prefix stays the same until the budget is passed again", () => {
    const messages = turn(5, 30_000);
    boundTurnResults(messages, 2);
    const cut = JSON.stringify(messages);
    messages.push(call("c5"), result("c5", 2_000));
    expect(boundTurnResults(messages, 2)).toBe(0);
    expect(JSON.stringify(messages).startsWith(cut.slice(0, -1))).toBe(true);
  });

  it("never touches messages before the turn, a failed result's flag, or a result too short to cut", () => {
    const messages: OpenAIChatMessage[] = [
      { role: "system", content: "s" }, call("old"), result("old", 60_000), { role: "user", content: "now" },
      call("a"), result("a", 100, false), call("b"), result("b", 60_000), call("c"), result("c", 60_000),
    ];
    const old = messages[2]!.content;
    boundTurnResults(messages, 3);
    expect(messages[2]!.content).toBe(old);
    expect(JSON.parse(messages[5]!.content as string)).toEqual({ ok: false, result: "a:" + "r".repeat(100) });
    expect(JSON.parse(messages[7]!.content as string).result).toContain(shortenedNote(59));
    expect(JSON.parse(messages[9]!.content as string).result).toHaveLength(60_002);
  });
});
