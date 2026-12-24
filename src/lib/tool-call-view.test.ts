import { describe, expect, it } from "vitest";
import type { Message } from "@/state/store";
import { callView, exploreParts, foldDiff, formatDuration, formatTokens, groupCalls, lineDiff, resultLines, tallyCalls, webSources } from "./tool-call-view";

const json = (value: unknown) => JSON.stringify(value, null, 2);
const step = (id: string, tool: NonNullable<Message["tool"]>): Message => ({ id, role: "bot", kind: "activity", at: 1, tool });

describe("callView", () => {
  it("reads a command's purpose after its verb and keeps the whole line for the terminal", () => {
    const view = callView({ name: "Bash", ok: true, ms: 4_200, input: json({ command: "pnpm vitest run", description: "Run the elapsed time tests" }) });
    expect(view).toMatchObject({ kind: "command", state: "done", verb: "Ran", target: "the elapsed time tests", command: "pnpm vitest run", code: false });
    expect(callView({ name: "shell", summary: "ls -la" }, true)).toMatchObject({ kind: "command", state: "running", verb: "Running", target: "ls -la", code: true });
  });

  it("names a failed call in the past tense, like the others, its failure said beside it", () => {
    expect(callView({ name: "Edit", ok: false, input: json({ file_path: "/r/a.ts", old_string: "a", new_string: "b" }) })).toMatchObject({ state: "failed", verb: "Edited", target: "a.ts" });
  });

  it("gives a read its file and line range", () => {
    expect(callView({ name: "Read", ok: true, input: json({ file_path: "/r/src/NowCard.tsx", offset: 10, limit: 41 }) }).target).toBe("NowCard.tsx L10-50");
  });

  it("diffs an edit with removed lines first, and a new file as all added and numbered", () => {
    const edit = callView({ name: "Edit", ok: true, input: json({ file_path: "/r/a.ts", old_string: "one\ntwo", new_string: "one\n2\nthree" }) });
    expect(edit).toMatchObject({ added: 2, removed: 1, numbered: false });
    expect(edit.diff?.map((line) => line.type)).toEqual(["ctx", "del", "add", "add"]);
    expect(callView({ name: "Write", ok: true, input: json({ file_path: "/r/b.ts", content: "a\nb" }) })).toMatchObject({ verb: "Wrote", added: 2, removed: 0, numbered: true });
  });

  it("reads an apply_patch's files and counts", () => {
    const patch = "*** Begin Patch\n*** Update File: src/a.ts\n@@\n-old\n+new\n+more\n*** End Patch";
    expect(callView({ name: "apply_patch", ok: true, input: patch })).toMatchObject({ kind: "edit", target: "a.ts", added: 2, removed: 1 });
  });

  it("says what a search looked for and where, and lists its hits without the count header", () => {
    expect(callView({ name: "Grep", ok: true, input: json({ pattern: "useTurnLive", path: "/r/src" }), output: "Found 2 files\na.ts\nb.ts" }))
      .toMatchObject({ kind: "search", target: "useTurnLive in src", code: true, results: ["a.ts", "b.ts"] });
    expect(resultLines("No files found")).toEqual([]);
  });

  it("words browser steps by what they did", () => {
    expect(callView({ name: "mcp__dusk-browser__agent_browser_open", ok: true, input: json({ url: "https://www.example.com/desk" }) })).toMatchObject({ kind: "browser", verb: "Went to", target: "example.com/desk" });
    expect(callView({ name: "agent_browser_fill", ok: true, input: json({ element: "ZIP", text: "94110" }) })).toMatchObject({ verb: "Typed", target: '"94110"' });
    expect(callView({ name: "agent_browser_click", ok: false, input: json({ element: "Add to cart" }) })).toMatchObject({ verb: "Clicked", target: "Add to cart", state: "failed" });
    expect(callView({ name: "agent_browser_screenshot", ok: true }).target).toBe("the page");
  });

  it("falls back to the plain step words for a tool it has no verb for", () => {
    expect(callView({ name: "GITHUB_GET_A_COMMIT", ok: true })).toMatchObject({ kind: "tool", verb: "Get a commit", name: "GITHUB_GET_A_COMMIT" });
    expect(callView({ name: "Read" }).state).toBe("unknown");
  });
});

describe("lineDiff and foldDiff", () => {
  it("folds long unchanged stretches around a change", () => {
    const before = Array.from({ length: 20 }, (_, i) => `line ${i}`).join("\n");
    const after = before.replace("line 10", "line ten");
    const folded = foldDiff(lineDiff(before, after));
    expect(folded[0]).toEqual({ type: "fold", text: "", count: 7 });
    expect(folded.filter((line) => line.type === "ctx")).toHaveLength(6);
    expect(folded.at(-1)).toEqual({ type: "fold", text: "", count: 6 });
  });
});

describe("groupCalls", () => {
  it("folds two or more reads and searches into one explored group, breaking on a command or a line", () => {
    const messages: Message[] = [
      step("a", { name: "Read", ok: true, input: json({ file_path: "/r/a.ts" }) }),
      step("b", { name: "Grep", ok: true, input: json({ pattern: "x" }) }),
      step("c", { name: "Bash", ok: true, input: json({ command: "ls" }) }),
      step("d", { name: "Read", ok: true, input: json({ file_path: "/r/d.ts" }) }),
      { id: "n", role: "bot", kind: "text", text: "Fixing it now.", at: 2 },
      step("e", { name: "Read", ok: false, input: json({ file_path: "/r/e.ts" }) }),
    ];
    const groups = groupCalls(messages, new Set());
    expect(groups.map((group) => group.kind)).toEqual(["explore", "call", "call", "note", "call"]);
    expect(groupCalls(messages, new Set(), { explore: false }).map((group) => group.kind)).toEqual(["call", "call", "call", "call", "note", "call"]);
    if (groups[0]!.kind !== "explore") throw new Error("expected a group");
    expect(exploreParts(groups[0]!.items.map((item) => item.view))).toBe("1 file, 1 search");
    expect(tallyCalls(messages, new Set())).toMatchObject({ steps: 5, failed: 1 });
  });
});

describe("formatting", () => {
  it("says durations and token counts briefly", () => {
    expect([formatDuration(840), formatDuration(4_230), formatDuration(11_200), formatDuration(65_000), formatDuration(undefined)]).toEqual(["840ms", "4.2s", "11s", "1m 05s", undefined]);
    expect([formatTokens(840), formatTokens(84_300), formatTokens(1_250_000)]).toEqual(["840", "84K", "1.3M"]);
  });
});

describe("webSources", () => {
  it("reads each page a search lists with the words before it as its title, once each", () => {
    const output = "1. Python 3.14 release notes\nhttps://docs.python.org/3.14/whatsnew/3.14.html\n2. What's new in Python 3.14 - Real Python\nhttps://realpython.com/python314/\nSee also https://docs.python.org/3.14/whatsnew/3.14.html.";
    expect(webSources(output)).toEqual([
      { url: "https://docs.python.org/3.14/whatsnew/3.14.html", host: "docs.python.org", title: "Python 3.14 release notes" },
      { url: "https://realpython.com/python314/", host: "realpython.com", title: "What's new in Python 3.14" },
    ]);
    expect(webSources("no links here")).toBeUndefined();
  });

  it("gives a search its pages and a fetch the page it opened", () => {
    expect(callView({ name: "WebSearch", ok: true, input: json({ query: "x" }), output: "Docs\nhttps://www.example.org/a" }).sources).toEqual([{ url: "https://www.example.org/a", host: "example.org", title: "Docs" }]);
    expect(callView({ name: "WebFetch", ok: true, input: json({ url: "https://news.example.com/story" }) }).sources?.[0]?.host).toBe("news.example.com");
  });
});
