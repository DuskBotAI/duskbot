import { describe, expect, it } from "vitest";
import type { Message } from "@/state/store";
import { friendlyNowPhrases } from "./friendly-activity";
import { commandWords, stepPhrases, turnCalls } from "./live-step-words";
import { sayableName } from "../../shared/step-words";
import { wordGroup, workingMood } from "./working-mood";

type Tool = NonNullable<Message["tool"]>;
let at = 0;
const call = (name: string, extra: Partial<Tool> = {}): Message =>
  ({ id: `m${++at}`, role: "bot", kind: "activity", at, tool: { name, itemId: `i${at}`, ...extra } });
const ask: Message = { id: "ask", role: "user", kind: "text", at: 0, text: "Find me a desk" };
const words = (...args: Parameters<typeof stepPhrases>) => stepPhrases(...args)?.phrases[0] ?? null;

describe("the working line's specific words", () => {
  it("says what a command is for, never the command", () => {
    expect(commandWords("pnpm test")).toBe("Running tests");
    expect(commandWords("npm run test")).toBe("Running tests");
    expect(commandWords("vitest src/app.test.ts")).toBe("Running tests");
    expect(commandWords("pytest tests")).toBe("Running tests");
    expect(commandWords("pnpm install")).toBe("Installing packages");
    expect(commandWords("pip install requests")).toBe("Installing packages");
    expect(commandWords("pnpm run build")).toBe("Building the app");
    expect(commandWords("pnpm lint")).toBe("Checking the code");
    expect(commandWords("tsc")).toBe("Checking the code");
    expect(commandWords("pnpm run dev")).toBe("Starting the app");
    expect(commandWords("git status")).toBe("Using git");
    expect(commandWords("ls src")).toBe("Looking through files");
    expect(commandWords("curl example.com")).toBe("Reading example.com");
    expect(commandWords("scrape.py")).toBe("Running scrape.py");
    expect(commandWords("ffmpeg clip.mov")).toBe("Running ffmpeg");
  });

  it("names nothing that could be a secret: tokens, redactions, private files, paths", () => {
    expect(commandWords("curl «redacted»")).toBeUndefined();
    expect(commandWords("deploy fake0token0abcdefghijklmnopqrstuv")).toBeUndefined();
    expect(sayableName(".env.local")).toBeUndefined();
    expect(sayableName("id_ed25519")).toBeUndefined();
    expect(sayableName("server.pem")).toBeUndefined();
    expect(sayableName("aws-credentials.json")).toBeUndefined();
    expect(sayableName("/Users/sid/notes.md")).toBeUndefined();
    expect(sayableName("a3f9c2d1e8b7a6f5c4d3.json")).toBeUndefined();
    expect(sayableName("App.tsx")).toBe("App.tsx");
    expect(words({ activity: "read", itemId: "r", target: ".env" }, undefined)).toBeNull();
    expect(friendlyNowPhrases({ activity: "read", itemId: "r", target: ".env" }, undefined, []).phrases).toEqual(["Checking files"]);
  });

  it("names the file a step writes, edits or reads", () => {
    expect(words({ activity: "edit", itemId: "e", target: "App.tsx" }, undefined)).toBe("Editing App.tsx");
    expect(words({ activity: "write", itemId: "w", file: "index.html", bytes: 4096 }, undefined)).toBe("Writing index.html");
    expect(words({ activity: "read", itemId: "r", target: "notes.md" }, undefined)).toBe("Reading notes.md");
  });

  it("searches the web plainly and counts the pages it reads", () => {
    expect(words({ activity: "web", itemId: "s", target: "standing desks under 300" }, undefined)).toBe("Searching the web");
    const first = call("WebFetch", { step: { activity: "fetch", target: "wirecutter.com" } });
    expect(words(null, first, turnCalls([ask, first]))).toBe("Reading wirecutter.com");
    const second = call("WebFetch", { ok: true, step: { activity: "fetch", target: "rtings.com" } });
    const third = call("WebFetch", { step: { activity: "fetch", target: "reddit.com" } });
    expect(words(null, third, turnCalls([ask, first, second, third]))).toBe("Reading 3 pages");
    expect(words({ activity: "fetch", itemId: "live", target: "ikea.com" }, undefined, turnCalls([ask, first]))).toBe("Reading 2 pages");
  });

  it("counts only this ask's pages", () => {
    const before = call("WebFetch", { ok: true, step: { activity: "fetch", target: "old.com" } });
    const now = call("WebFetch", { step: { activity: "fetch", target: "new.com" } });
    expect(words(null, now, turnCalls([before, ask, now]))).toBe("Reading new.com");
  });

  it("opens the browser once, then says each step's own word", () => {
    const snap = call("mcp__playwright__browser_snapshot");
    expect(words(null, snap, turnCalls([ask, snap]))).toBe("Opening the browser");
    const go = call("mcp__playwright__browser_navigate", { step: { activity: "fetch", target: "amazon.com" } });
    expect(words(null, go, turnCalls([ask, snap, go]))).toBe("Opening amazon.com");
    const click = call("mcp__playwright__browser_click");
    expect(words(null, click, turnCalls([ask, snap, go, click]))).toBeNull();
    expect(friendlyNowPhrases(null, click, turnCalls([ask, snap, go, click])).phrases).toEqual(["Clicking"]);
  });

  it("falls back to the plain words when nothing specific is known, and without the ask's calls (sidebar)", () => {
    expect(friendlyNowPhrases(null, undefined, []).phase).toBe("friendly:generic");
    expect(friendlyNowPhrases({ activity: "command", itemId: "x", target: "pnpm test" }).phrases).toEqual(["Running a command"]);
    expect(friendlyNowPhrases({ activity: "command", itemId: "x", target: "pnpm test" }, undefined, []).phrases).toEqual(["Running tests"]);
  });

  it("keeps the mascot's mood and lets each specific step stand alone on the line", () => {
    const tests = friendlyNowPhrases({ activity: "command", itemId: "x", target: "pnpm test" }, undefined, []);
    expect(workingMood({ phase: tests.phase })).toBe("running");
    const search = friendlyNowPhrases({ activity: "web", itemId: "s", target: "desks" }, undefined, []);
    const page = friendlyNowPhrases({ activity: "fetch", itemId: "f", target: "ikea.com" }, undefined, []);
    expect(workingMood({ phase: search.phase })).toBe("searching");
    expect(wordGroup(search.phase), "a new step is said, not swallowed by its group").not.toBe(wordGroup(page.phase));
    expect(wordGroup("friendly:web")).toBe(wordGroup("friendly:page"));
  });
});
