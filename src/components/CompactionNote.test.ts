import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Message } from "@/state/store";
import { CompactionNote, compactionShown, freshStartsFirst } from "./CompactionNote";

const compacted = (by: "person" | "harness", awayHours?: number, fresh?: "day" | "idle", firstKeptId = ""): Message => ({
  id: "c", role: "bot", kind: "compaction", at: 1,
  compaction: { by, summary: "", firstKeptId, foldedThroughId: "", tokensBefore: 0, ...(awayHours === undefined ? {} : { awayHours }), ...(fresh ? { fresh } : {}) },
});
const said = (id: string): Message => ({ id, role: "user", kind: "text", at: 1, text: id });

describe("compaction note", () => {
  it("is the chat's centered event line, in its own words", () => {
    const markup = renderToStaticMarkup(createElement(CompactionNote, { message: compacted("person") }));
    expect(markup).toMatch(/^<div role="status" data-transcript-note="" data-compaction-note="person" data-event-line="" class="[^"]*justify-center/);
    expect(markup).toContain("Compacted this chat. The whole chat stays here");
  });

  it("shows nothing for a size-threshold summary", () => {
    expect(renderToStaticMarkup(createElement(CompactionNote, { message: compacted("harness") }))).toBe("");
    expect(compactionShown(compacted("harness"))).toBe(false);
  });

  it("marks a time-based fresh start, hours away or the bot's fresh session, as a new conversation in the same chat", () => {
    for (const message of [compacted("harness", 7), compacted("harness", undefined, "idle"), compacted("harness", undefined, "day")]) {
      const markup = renderToStaticMarkup(createElement(CompactionNote, { message }));
      expect(markup).toContain('data-compaction-note="fresh"');
      expect(markup).toContain("New conversation started");
      expect(compactionShown(message)).toBe(true);
    }
  });

  it("puts a fresh session's divider above the message that started it", () => {
    const record = compacted("harness", undefined, "idle", "b");
    expect(freshStartsFirst([said("a"), said("b"), record]).map((m) => m.id)).toEqual(["a", "c", "b"]);
    const away = compacted("harness", 7);
    const rows = [said("a"), away];
    expect(freshStartsFirst(rows)).toBe(rows);
  });
});
