import { expect, it } from "vitest";

import type { Message } from "@/state/store";
import { libraryTimes } from "./library-times";

const line = (id: string, at: number): Message => ({ id, at, kind: "text", role: "bot" });

it("keeps the first matching message timestamp and leaves missing entries undated", () => {
  const { messageAt } = libraryTimes([line("a", 0), line("b", 2), line("a", 3)]);
  expect(messageAt.get("a")).toBe(0);
  expect(messageAt.get("b")).toBe(2);
  expect(messageAt.get("absent")).toBeUndefined();
});

it("uses the last change in transcript order for each added or changed path", () => {
  const digest = (at: number, added: string[], changed: string[]): Message => ({
    ...line(String(at), at),
    kind: "digest",
    digest: {
      at, turnId: String(at), botId: "bot", threadId: "thread", durationMs: 1,
      tools: [], memory: [], reply: "", hookCoverage: "full", files: { added, changed, deleted: [] },
    },
  });
  const { changedAt } = libraryTimes([digest(9, ["a", "b"], []), digest(4, [], ["b"])]);
  expect(changedAt.get("a")).toBe(9);
  expect(changedAt.get("b")).toBe(4);
});
