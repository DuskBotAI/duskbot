import { describe, expect, it } from "vitest";
import type { Message } from "@/state/store";
import { stepsSinceAsk, turnExtras } from "./advanced-turns";

const json = (value: unknown) => JSON.stringify(value);
let n = 0;
const step = (turnId: string, tool: NonNullable<Message["tool"]>): Message => ({ id: `s${++n}`, role: "bot", kind: "activity", at: n, turnId, tool });

describe("turnExtras", () => {
  it("puts the pages a turn opened, then what its searches found, under its reply, each once", () => {
    const messages: Message[] = [
      { id: "ask", role: "user", kind: "text", text: "go", at: 0 },
      step("t", { name: "WebSearch", ok: true, input: json({ query: "q" }), output: "A\nhttps://a.example.org/1\nB\nhttps://b.example.org/2" }),
      step("t", { name: "WebFetch", ok: true, input: json({ url: "https://b.example.org/2" }) }),
      step("t", { name: "WebFetch", ok: false, input: json({ url: "https://c.example.org/3" }) }),
      { id: "reply", role: "bot", kind: "text", text: "done", at: 9, turnId: "t", turnTerminal: true },
      { id: "digest", role: "bot", kind: "digest", at: 10, digest: { turnId: "t", threadId: "th", at: 10 } as NonNullable<Message["digest"]> },
    ];
    const { sources, traces, details } = turnExtras(messages);
    expect(sources.get("reply")?.map((page) => page.url)).toEqual(["https://b.example.org/2", "https://a.example.org/1"]);
    expect(traces.get("t")?.at).toBe(10);
    expect(details.get("reply")?.at, "the digest that lands after the reply is the reply's details").toBe(10);
    expect(details.has("ask")).toBe(false);
    expect(stepsSinceAsk(messages.slice(0, 1))).toBe(false);
    expect(stepsSinceAsk(messages.slice(0, 3))).toBe(true);
  });
});
