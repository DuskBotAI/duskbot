import { describe, expect, it } from "vitest";

import { spokenProgressLine, spokenProgressOf, toolPhrase, type ProgressLineKey } from "./spoken-progress.ts";

const WORDS: Record<ProgressLineKey, string> = {
  checking: "One sec, I'm checking",
  stillChecking: "Still checking, hang on",
  online: "Checking online, one sec",
  team: "Checking with the team",
  working: "Working on it",
};
const say = (key: ProgressLineKey) => WORDS[key];

function run(tools: string[], mode: "human" | "detailed" | "off"): Array<string | null> {
  let previous: string | null = null;
  return tools.map((tool) => {
    const line = spokenProgressLine(tool, mode, previous, say);
    if (line) previous = line;
    return line;
  });
}

describe("spokenProgressLine", () => {
  it("rotates two human lines for ordinary steps, never repeating one", () => {
    expect(run(["Bash", "COMPOSIO_SEARCH_TOOLS", "mcp", "Read"], "human")).toEqual([
      WORDS.checking, WORDS.stillChecking, WORDS.checking, WORDS.stillChecking,
    ]);
  });

  it("says a web search and a question to another bot their own way", () => {
    expect(run(["WebSearch", "mcp__agents__ask_bot", "web_search"], "human")).toEqual([WORDS.online, WORDS.team, WORDS.online]);
  });

  it("falls back to the rotation when a special line would repeat", () => {
    expect(run(["WebSearch", "WebSearch", "ask_bot", "ask_bot"], "human")).toEqual([WORDS.online, WORDS.checking, WORDS.team, WORDS.checking]);
  });

  it("names known steps in Detailed and never a raw tool id", () => {
    expect(run(["Read", "COMPOSIO_SEARCH_TOOLS", "mcp__x__weird_tool", "Edit"], "detailed")).toEqual([
      "reading a file", WORDS.working, null, "editing a file",
    ]);
  });

  it("says nothing when Off", () => {
    expect(run(["Bash", "WebSearch", "ask_bot"], "off")).toEqual([null, null, null]);
  });

  it("reads a stored mode defensively, human by default", () => {
    expect(spokenProgressOf(undefined)).toBe("human");
    expect(spokenProgressOf("loud")).toBe("human");
    expect(spokenProgressOf("off")).toBe("off");
  });

  it("knows tool phrases through an MCP prefix", () => {
    expect(toolPhrase("mcp__agents__ask_bot")).toBe("asking a teammate");
    expect(toolPhrase("COMPOSIO_SEARCH_TOOLS")).toBeNull();
  });
});
