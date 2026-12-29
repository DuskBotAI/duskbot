import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RemoteMcpSpec } from "./contracts.ts";
import { McpRpcError } from "./mcp-http.ts";
import { RemoteMcpMetadataCache, remoteMcpCacheDirectory, remoteMcpCacheKey } from "./mcp-remote-proxy-cache.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const homes: string[] = [];
afterEach(async () => { for (const home of homes.splice(0)) await removeTempDir(home); });
const spec: RemoteMcpSpec = { type: "http", url: "https://fixture.invalid/mcp", headers: { Authorization: "Bearer fixture-one" } };
const initialize = { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } };
const listed = (name: string) => ({ tools: [{ name, inputSchema: { type: "object" } }] });
const signal = new AbortController().signal;
const request = (cache: RemoteMcpMetadataCache, method: string, params: unknown = {}) => cache.request(method, params, signal);
const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };

async function fixture() {
  const directory = mkdtempSync(join(tmpdir(), "dusk-mcp-metadata-"));
  homes.push(directory);
  const file = join(directory, `${remoteMcpCacheKey(spec, {})}.json`);
  const upstream = { initialize: vi.fn(async () => initialize), request: vi.fn(async (_method: string, _params: unknown): Promise<unknown> => listed("old")) };
  const open = (target = spec, handshake = {}, identity?: string) => new RemoteMcpMetadataCache({ directory, spec: target, handshake, identity, closed: signal, ...upstream, changed: vi.fn() });
  const first = open();
  await request(first, "initialize");
  await request(first, "tools/list");
  return { open, upstream, file, directory };
}

describe("remote MCP disk metadata", () => {
  it("serves cached initialize and tools/list while a slow upstream handshake is still pending", async () => {
    const f = await fixture();
    const gate = deferred();
    f.upstream.initialize.mockImplementation(async () => { await gate.promise; return initialize; });
    f.upstream.request.mockResolvedValue(listed("fresh"));
    const turn = f.open();
    expect(await request(turn, "initialize")).toEqual(initialize);
    expect(await request(turn, "tools/list")).toEqual(listed("old"));
    expect(f.upstream.request).toHaveBeenCalledTimes(1);
    gate.resolve();
    await expect.poll(() => JSON.parse(readFileSync(f.file, "utf8")).pages.null).toEqual(listed("fresh"));
    expect(await request(turn, "tools/list")).toEqual(listed("fresh"));
    expect(readFileSync(f.file, "utf8")).not.toContain("fixture-one");
  });

  it.each(["url", "auth", "transport", "handshake"] as const)("misses on a changed %s config", async (change) => {
    const f = await fixture();
    f.upstream.request.mockResolvedValue(listed("changed"));
    const target = change === "url" ? { ...spec, url: spec.url + "/new" } : change === "auth" ? { ...spec, headers: { Authorization: "Bearer fixture-two" } }
      : change === "transport" ? { ...spec, type: "sse" as const } : spec;
    const turn = f.open(target, change === "handshake" ? { extensions: { ui: {} } } : {});
    expect(await request(turn, "initialize")).toEqual(initialize);
    expect(await request(turn, "tools/list")).toEqual(listed("changed"));
    expect(f.upstream.initialize).toHaveBeenCalledTimes(2);
  });

  it.each(["rpc", "result"] as const)("invalidates an unknown-tool %s failure and never caches call results", async (mode) => {
    const f = await fixture();
    const turn = f.open();
    await request(turn, "initialize");
    await expect.poll(() => f.upstream.request.mock.calls.length).toBe(2);
    await Promise.resolve();
    f.upstream.request.mockImplementation(async method => {
      if (method === "tools/list") return listed("new");
      if (mode === "rpc") throw new McpRpcError(-32602, "Unknown tool: old");
      return { isError: true, content: [{ type: "text", text: "Tool old not found" }] };
    });
    await request(turn, "tools/call", { name: "old" }).catch(() => {});
    expect(existsSync(f.file)).toBe(false);
    expect(await request(turn, "tools/list")).toEqual(listed("new"));
    f.upstream.request.mockResolvedValue({ content: [{ type: "text", text: "uncached-result" }] });
    await request(turn, "tools/call", { name: "new" });
    await request(turn, "tools/call", { name: "new" });
    expect(f.upstream.request.mock.calls.filter(([method]) => method === "tools/call")).toHaveLength(3);
    expect(readFileSync(f.file, "utf8")).not.toContain("uncached-result");
  });

  it("keeps a complete catalog when refresh fails and never saves a partial pagination", async () => {
    const f = await fixture();
    f.upstream.request.mockResolvedValueOnce({ ...listed("partial"), nextCursor: "page2" }).mockRejectedValueOnce(new Error("offline"));
    const turn = f.open();
    await request(turn, "initialize");
    await expect.poll(() => f.upstream.request.mock.calls.length).toBe(3);
    expect(await request(turn, "tools/list")).toEqual(listed("old"));
    expect(JSON.parse(readFileSync(f.file, "utf8")).pages.null).toEqual(listed("old"));
  });

  it("does not resurrect metadata invalidated during a refresh", async () => {
    const f = await fixture();
    const gate = deferred();
    f.upstream.request.mockImplementation(async () => { await gate.promise; return listed("obsolete"); });
    const turn = f.open();
    await request(turn, "initialize");
    turn.invalidate();
    gate.resolve();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(existsSync(f.file)).toBe(false);
  });

  it("keys brokered servers by original identity across token rotation", async () => {
    const f = await fixture();
    const identity = remoteMcpCacheKey(spec, {});
    const first = f.open({ ...spec, url: "http://127.0.0.1:1/b/token1/mcp", headers: {} }, {}, identity);
    await request(first, "initialize");
    await request(first, "tools/list");
    const gate = deferred();
    f.upstream.initialize.mockImplementation(async () => { await gate.promise; return initialize; });
    const next = f.open({ ...spec, url: "http://127.0.0.1:1/b/token2/mcp", headers: {} }, {}, identity);
    expect(await request(next, "initialize")).toEqual(initialize);
    expect(await request(next, "tools/list")).toEqual(listed("old"));
    gate.resolve();
    expect(readdirSync(f.directory)).toHaveLength(2);
  });

  it("stores boxed metadata in its existing private engine home under the data root", () => {
    expect(remoteMcpCacheDirectory("/data/remote-mcp-cache", "/data/engine-home")).toBe(join("/data/engine-home", "remote-mcp-cache"));
    expect(remoteMcpCacheDirectory("/data/remote-mcp-cache", "/data/engine-homes/member-a")).toBe(join("/data/engine-homes/member-a", "remote-mcp-cache"));
    expect(remoteMcpCacheDirectory("/data/remote-mcp-cache", "/home/person")).toBe("/data/remote-mcp-cache");
  });

  it.each([
    ["/tmp/dusk-remote-cache-fixture", "/tmp/dusk-test-home-fixture"],
    ["/tmp/custom-cache", "/tmp/engine-home"],
    ["/data/remote-mcp-cache", "/data/person-home"],
    ["/data/remote-mcp-cache", "/data/engine-homes-other/member-a"],
    ["/data/remote-mcp-cache", "/data/remote-mcp-cache"],
  ])("preserves the configured cache %s for home %s", (directory, home) => {
    expect(remoteMcpCacheDirectory(directory, home)).toBe(directory);
  });
});

describe("concurrent remote MCP tool reads", () => {
  function cold() {
    const directory = mkdtempSync(join(tmpdir(), "dusk-mcp-metadata-"));
    homes.push(directory);
    const reads: { params: unknown; signal: AbortSignal; resolve(value: unknown): void; reject(error: Error): void }[] = [];
    const upstream = vi.fn((_method: string, params: unknown, signal: AbortSignal) =>
      new Promise<unknown>((resolve, reject) => { reads.push({ params, signal, resolve, reject }); }));
    const cache = new RemoteMcpMetadataCache({ directory, spec, handshake: {}, closed: signal, initialize: async () => initialize, request: upstream, changed: vi.fn() });
    return { cache, reads, upstream };
  }
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));

  it("sends equal cold reads upstream once", async () => {
    const f = cold();
    const answers = [undefined, {}, {}, {}].map(params => f.cache.request("tools/list", params, signal));
    await settle();
    expect(f.reads).toHaveLength(1);
    f.reads[0]!.resolve(listed("one"));
    expect(await Promise.all(answers)).toEqual(answers.map(() => listed("one")));
    expect(await request(f.cache, "tools/list")).toEqual(listed("one"));
    expect(f.reads).toHaveLength(1);
  });

  it("keeps different cursors, request metadata and tool calls apart", async () => {
    const f = cold();
    const all = [{}, { cursor: "a" }, { cursor: "b" }, { _meta: { progressToken: 1 } }, { _meta: { progressToken: 2 } }].map(params => request(f.cache, "tools/list", params));
    all.push(request(f.cache, "tools/call", { name: "one" }), request(f.cache, "tools/call", { name: "one" }));
    await settle();
    expect(f.reads).toHaveLength(7);
    for (const read of f.reads) read.resolve(listed("one"));
    await Promise.all(all);
  });

  it("stops one caller at its own cancellation while the others keep the read", async () => {
    const f = cold();
    const first = new AbortController();
    const cancelled = f.cache.request("tools/list", {}, first.signal);
    const kept = request(f.cache, "tools/list");
    await settle();
    first.abort();
    await expect(cancelled).rejects.toThrow("aborted");
    expect(f.reads).toHaveLength(1);
    expect(f.reads[0]!.signal.aborted).toBe(false);
    f.reads[0]!.resolve(listed("one"));
    expect(await kept).toEqual(listed("one"));
  });

  it.each(["reject", "resolve"])("ignores a late %s after the last caller leaves and a new read starts", async (ending) => {
    const f = cold();
    const callers = [new AbortController(), new AbortController()];
    const cancelled = callers.map(caller => f.cache.request("tools/list", {}, caller.signal).catch((error: Error) => error.message));
    await settle();
    for (const caller of callers) caller.abort();
    expect(await Promise.all(cancelled)).toEqual(["aborted", "aborted"]);
    expect(f.reads.map(read => read.signal.aborted)).toEqual([true]);
    const next = request(f.cache, "tools/list");
    await settle();
    expect(f.reads).toHaveLength(2);
    if (ending === "reject") f.reads[0]!.reject(new Error("late abort"));
    else f.reads[0]!.resolve(listed("stale"));
    await settle();
    const joined = request(f.cache, "tools/list");
    await settle();
    expect(f.reads).toHaveLength(2);
    f.reads[1]!.resolve(listed("two"));
    expect(await Promise.all([next, joined])).toEqual([listed("two"), listed("two")]);
  });

  it("gives every caller the failure and does not keep it", async () => {
    const f = cold();
    const failed = [request(f.cache, "tools/list"), request(f.cache, "tools/list")].map(read => read.catch((error: Error) => error.message));
    await settle();
    expect(f.reads).toHaveLength(1);
    f.reads[0]!.reject(new Error("offline"));
    expect(await Promise.all(failed)).toEqual(["offline", "offline"]);
    const retry = request(f.cache, "tools/list");
    await settle();
    expect(f.reads).toHaveLength(2);
    f.reads[1]!.resolve(listed("back"));
    expect(await retry).toEqual(listed("back"));
  });

  it("never joins a read that started before an invalidation", async () => {
    const f = cold();
    const before = request(f.cache, "tools/list");
    await settle();
    f.cache.invalidate();
    const after = request(f.cache, "tools/list");
    await settle();
    expect(f.reads).toHaveLength(2);
    f.reads[1]!.resolve(listed("new"));
    expect(await after).toEqual(listed("new"));
    f.reads[0]!.resolve(listed("old"));
    await before;
    expect(await request(f.cache, "tools/list")).toEqual(listed("new"));
  });

  it("stops a background refresh at the page where it was invalidated", async () => {
    const f = await fixture();
    const gate = deferred();
    let refreshed = 0;
    f.upstream.request.mockImplementation(async () => { refreshed += 1; await gate.promise; return { ...listed("obsolete"), nextCursor: `page${refreshed}` }; });
    const turn = f.open();
    await request(turn, "initialize");
    await expect.poll(() => refreshed).toBe(1);
    turn.invalidate();
    gate.resolve();
    await settle();
    expect(refreshed).toBe(1);
  });
});
