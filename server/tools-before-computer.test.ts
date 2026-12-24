import { describe, expect, it } from "vitest";

import { asksForComputer, connectedTools, createToolFirst, TOOL_FIRST_STATUS, toolForTask } from "./tools-before-computer.ts";

const tools = connectedTools({ composio: true, connectorTools: { github: { tools: "*" } } }, {
  mcpServers: { xactions: { command: "node" }, docs: { url: "https://docs.acme.com/mcp" } },
  skills: [
    { name: "nitter-reader", description: "Reads posts and their likes through nitter", enabled: true },
    { name: "linkedin-posts", description: "Drafts LinkedIn posts", enabled: false },
  ],
});

describe("toolForTask", () => {
  it("finds the connected tool that covers the site the message names, by any of its names", () => {
    expect(toolForTask("check this x.com post's likes https://x.com/a/status/1", tools)?.name).toBe("xactions");
    expect(toolForTask("how many likes on my last tweet", tools)?.name).toBe("xactions");
    expect(toolForTask("open the issue on github.com/acme/app", tools)).toMatchObject({ kind: "connected app", name: "github" });
    expect(toolForTask("read https://acme.com/guide", tools)).toMatchObject({ kind: "MCP server", name: "docs" });
  });

  it("finds a skill by its description, and never a switched-off one", () => {
    const onlySkills = tools.filter((tool) => tool.kind === "skill");
    expect(toolForTask("likes on twitter.com/a/status/1", onlySkills)?.name).toBe("nitter-reader");
    expect(toolForTask("post this on linkedin.com", onlySkills)).toBeNull();
  });

  it("finds nothing for a message that names no site, or a site no tool covers", () => {
    expect(toolForTask("summarise my week", tools)).toBeNull();
    expect(toolForTask("book a table on opentable.com", tools)).toBeNull();
  });
});

describe("the select_computer nudge", () => {
  it("points the turn at the tool once, and never when the person asked for the computer", () => {
    const nudge = createToolFirst();
    const ask = "check this x.com post's likes";
    expect(nudge.answer("t1", "g1", ask, () => tools)).toMatchObject({ status: TOOL_FIRST_STATUS, tool: { name: "xactions" } });
    expect(nudge.answer("t1", "g1", ask, () => tools)).toBeNull();
    expect(nudge.answer("t1", "g2", ask, () => tools)).not.toBeNull();
    expect(nudge.answer("t2", "g1", "check x.com on the cloud computer", () => tools)).toBeNull();
    expect(nudge.answer("t3", "g1", null, () => tools)).toBeNull();
    expect(asksForComputer("use my VPS for this")).toBe(true);
    expect(asksForComputer("take a screenshot of x.com")).toBe(false);
  });
});
