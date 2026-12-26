import { describe, expect, it } from "vitest";

import { catalogProfileFromEnv } from "./agents-catalog-profile.ts";
import { BRIDGE_HOT_TOOL_NAMES, TOOL_BRIDGE_ENV } from "./agents-bridge.ts";
import { AGENTS_DEFER_ENV, AGENTS_MCP_ENV } from "./agents-mcp-env.ts";
import { agentsMcp, agentsToolCount, agentsToolList } from "./agents-mcp.ts";
import { TOOL_SCHEMA_PROFILE_ENV } from "../tool-schema-profile.ts";

describe("the agents server's settings", () => {
  it("carry every switch the catalog reads, so a turn reaching the server over HTTP is listed the same tools", () => {
    const read = new Set<string>();
    catalogProfileFromEnv(new Proxy({}, { get: (_target, key) => { if (typeof key === "string") read.add(key); return undefined; } }));
    expect(read.size).toBeGreaterThan(10);
    for (const key of read) expect(AGENTS_MCP_ENV, key).toContain(key);
  });

  it("budgets the exact list across profile changes and repeated turns", () => {
    const env: NodeJS.ProcessEnv = { DUSK_BOT_ID: "b" };
    for (const flag of ["DUSK_CHIEF_OF_STAFF", "DUSK_ROOM", "DUSK_SLACK", "DUSK_MEMORY_ENABLED", TOOL_BRIDGE_ENV, AGENTS_DEFER_ENV]) {
      for (const value of ["0", "1", "0"]) {
        env[flag] = value;
        expect(agentsToolCount(env)).toBe(agentsToolList(env).listed.length);
      }
    }
  });

  it("defer: only the hot tools stay always loaded for Claude, the rest are marked for tool search", () => {
    const env = { DUSK_BOT_ID: "b", DUSK_THREAD_ID: "t", DUSK_MEMORY_ENABLED: "1" };
    const meta = (tool: object) => (tool as { _meta?: Record<string, unknown> })._meta?.["anthropic/alwaysLoad"];
    const plain = agentsToolList(env).listed;
    expect(plain.some((tool) => meta(tool) !== undefined), "other engines see the catalog unchanged").toBe(false);
    const deferred = agentsToolList({ ...env, [AGENTS_DEFER_ENV]: "1" }).listed;
    expect(deferred.map((tool) => tool.name)).toEqual(plain.map((tool) => tool.name));
    const up = deferred.filter((tool) => meta(tool) !== false).map((tool) => tool.name);
    expect(up).toEqual(expect.arrayContaining(["memory_update", "attach_file", "coordinate_bots"]));
    for (const name of up) expect(BRIDGE_HOT_TOOL_NAMES.has(name), name).toBe(true);
    expect(up, "a reminder needs no tool search").toContain("trigger");
    expect(up, "tidying a routine needs no tool search").toContain("delete_trigger");
    expect(meta(deferred.find((tool) => tool.name === "cancel_wait")!), "cancelling a wait loads through tool search").toBe(false);
  });

  it("marks listed tools always-loaded when running under the Antigravity schema profile", async () => {
    const baseEnv = { DUSK_BOT_ID: "b", DUSK_THREAD_ID: "t", DUSK_MEMORY_ENABLED: "1" };
    const plain = await agentsMcp(baseEnv)({ jsonrpc: "2.0", id: 1, method: "tools/list" }) as { result: { tools: Array<{ name: string; _meta?: Record<string, unknown> }> } };
    expect(plain.result.tools.some((tool) => tool._meta?.["antigravity/alwaysLoad"] !== undefined)).toBe(false);

    const agy = await agentsMcp({ ...baseEnv, [TOOL_SCHEMA_PROFILE_ENV]: "antigravity" })({ jsonrpc: "2.0", id: 1, method: "tools/list" }) as { result: { tools: Array<{ name: string; _meta?: Record<string, unknown> }> } };
    expect(agy.result.tools.length).toBe(plain.result.tools.length);
    for (const tool of agy.result.tools) expect(tool._meta?.["antigravity/alwaysLoad"], tool.name).toBe(true);
  });
});
