import { describe, expect, it } from "vitest";

import { catalogProfileFromEnv } from "./agents-catalog-profile.ts";
import { BRIDGE_HOT_TOOL_NAMES, RARELY_ASKED_TOOL_NAMES, TOOL_BRIDGE_ENV, TOOL_BRIDGE_WIDE_ENV } from "./agents-bridge.ts";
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
    for (const flag of ["DUSK_CHIEF_OF_STAFF", "DUSK_ROOM", "DUSK_SLACK", "DUSK_MEMORY_ENABLED", TOOL_BRIDGE_ENV, TOOL_BRIDGE_WIDE_ENV, AGENTS_DEFER_ENV]) {
      for (const value of ["0", "1", "0"]) {
        env[flag] = value;
        expect(agentsToolCount(env)).toBe(agentsToolList(env).listed.length);
      }
    }
    env[TOOL_BRIDGE_ENV] = "1";
    for (const value of ["0", "1", "0"]) {
      env[TOOL_BRIDGE_WIDE_ENV] = value;
      expect(agentsToolCount(env)).toBe(agentsToolList(env).listed.length);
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

  it("wide: every tool a person can ask for by name stays listed, bridged or deferred", () => {
    const env = { DUSK_BOT_ID: "b", DUSK_THREAD_ID: "t", DUSK_MEMORY_ENABLED: "1", DUSK_SKILL_AUTHORING_ENABLED: "1", [TOOL_BRIDGE_WIDE_ENV]: "1" };
    const bridge = agentsToolList({ ...env, [TOOL_BRIDGE_ENV]: "1" });
    for (const tool of bridge.bridge!.hidden) expect(RARELY_ASKED_TOOL_NAMES.has(tool.name), tool.name).toBe(true);
    const deferred = agentsToolList({ ...env, [AGENTS_DEFER_ENV]: "1" }).listed.filter((tool) => (tool as { _meta?: object })._meta).map((tool) => tool.name);
    expect(deferred).toEqual(bridge.bridge!.hidden.map((tool) => tool.name));
    expect(bridge.listed.map((tool) => tool.name)).toEqual(expect.arrayContaining(["session_search", "show_widget", "react", "create_bot", "list_documents", "usage_limits", "skill_manage", "skills_list", "wait_until", "find_tool"]));
  });

  it("defer: trigger is listed in short, with every field, and trigger_info gives its whole guide", async () => {
    const env = { DUSK_BOT_ID: "b", DUSK_THREAD_ID: "t" };
    const named = (list: ReturnType<typeof agentsToolList>["listed"], name: string) => list.find((tool) => tool.name === name)!;
    const whole = named(agentsToolList(env).listed, "trigger");
    const deferred = agentsToolList({ ...env, [AGENTS_DEFER_ENV]: "1" }).listed;
    const short = named(deferred, "trigger");
    expect(JSON.stringify(short).length).toBeLessThan(JSON.stringify(whole).length * 0.6);
    const fields = (tool: typeof whole) => tool.inputSchema.properties as Record<string, { description?: string; properties?: Record<string, unknown> }>;
    expect(Object.keys(fields(short))).toEqual(Object.keys(fields(whole)));
    expect(Object.keys(fields(short).schedule!.properties!)).toEqual(Object.keys(fields(whole).schedule!.properties!));
    // what a plain reminder is written from
    for (const key of ["at", "time", "weekdays"]) expect(fields(short).schedule!.properties![key], key).toEqual(fields(whole).schedule!.properties![key]);
    expect(fields(short).schedule!.description).toBe(fields(whole).schedule!.description);
    expect(short.description).toContain("trigger_info action=guide");
    expect((fields(named(deferred, "trigger_info")).action as { enum?: string[] }).enum).toContain("guide");

    const answer = await agentsMcp({ ...env, [AGENTS_DEFER_ENV]: "1" })({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "trigger_info", arguments: { action: "guide" } } }) as { result: { content: Array<{ text: string }>; isError: boolean } };
    expect(answer.result.isError).toBe(false);
    expect(JSON.parse(answer.result.content[0]!.text)).toEqual({ name: "trigger", description: whole.description, inputSchema: whole.inputSchema });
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
