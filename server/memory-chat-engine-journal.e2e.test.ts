// A chat engine has no file tools, so its bot's only way to change a note is memory_update: each saved change needs its
// Undo entry, in the bot's own chat and in a room, and a refused one needs none. The model is a loopback script.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import type { MemoryJournalEntry } from "./memory-journal.ts";

const FIRST = "The Lanternfish demo is Thursday at 14:00 in room Birch.";
const CORRECTED = "The Lanternfish demo is Friday at 15:30 in room Cedar.";
const ROOM_NOTE = "The Lanternfish slides are owned by Ines.";

interface ChatRequest {
  messages: Array<{ role: string; content?: unknown }>;
  tools?: Array<{ function: { name: string } }>;
}

it("journals what memory_update changed on a chat engine, and nothing for a refused correction", async () => {
  let pending: Record<string, unknown> | undefined;
  const results: string[] = [];
  const upstream = createServer(async (req, res) => {
    if (req.url === "/v1/models") {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ data: [{ id: "fixture-model" }] }));
      return;
    }
    if (!req.url?.endsWith("/chat/completions")) {
      res.writeHead(404).end();
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    // SAFETY: the harness is the only caller, and it sends the chat-completions shape
    const request = JSON.parse(body) as ChatRequest;
    const tools = request.tools?.map((tool) => tool.function.name) ?? [];
    const direct = tools.find((name) => name.endsWith("memory_update"));
    const bridge = tools.find((name) => name.endsWith("use_tool"));
    const last = request.messages.at(-1);
    if (last?.role === "tool") results.push(JSON.stringify(last.content));
    let delta: unknown = { content: tools.length ? "Noted." : "SKIP" };
    let finish = "stop";
    if (pending && (direct || bridge)) {
      const args = direct ? pending : { name: "memory_update", arguments: pending };
      pending = undefined;
      delta = { tool_calls: [{ index: 0, id: "fixture-call", type: "function", function: { name: direct ?? bridge, arguments: JSON.stringify(args) } }] };
      finish = "tool_calls";
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\ndata: [DONE]\n\n`);
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  const closeUpstream = async () => {
    upstream.closeAllConnections();
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  };
  const address = upstream.address();
  if (!address || typeof address === "string") throw new Error("fixture provider address missing");
  const fixture = await launchVerificationServer().catch(async (error) => {
    await closeUpstream();
    throw error;
  });
  const control = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${fixture.info.url}${path}`, {
      method, headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json() as any;
    expect(response.ok, JSON.stringify(result)).toBe(true);
    return result;
  };
  try {
    await api("PATCH", "/api/config", { openaiCompat: { key: "synthetic-fixture-key", url: `http://127.0.0.1:${address.port}/v1`, model: "fixture-model" } });
    await api("POST", "/api/instances/openaiCompat/refresh-models", {});
    const { bot } = await control("new-bot", "--name", "Mira");
    await control("set-model", "--bot", bot.id, "--instance", "openaiCompat", "--model", "fixture-model");

    const notes = () => readFileSync(join(fixture.info.dataDir, "workspaces", bot.id, "MEMORY.md"), "utf8");
    const changes = async () => ((await api("GET", `/api/bots/${bot.id}/memory/journal`)).entries as MemoryJournalEntry[])
      .filter((entry) => entry.path === "MEMORY.md").reverse();
    const update = async (args: Record<string, unknown>, target: string[] = ["--bot", bot.id, "--task", bot.activeTaskId]) => {
      const answered = results.length;
      pending = args;
      await control(target[0] === "--channel" ? "send-channel" : "send", ...target, "--text", `Please save this: ${String(args.text)}`);
      const { status } = await control("wait", ...target, "--timeout", "30");
      expect(results).toHaveLength(answered + 1);
      return { status, result: results.at(-1)! };
    };
    const refused = { status: "failed", result: expect.stringContaining("must match exactly once") };
    const saved = (threadId: string) => ({ actor: "bot", via: "turn", threadId, canRevert: true });
    const own = saved(bot.activeTaskId);

    expect(await update({ action: "supersede", old_text: FIRST, text: CORRECTED })).toEqual(refused);
    expect(await changes()).toEqual([]);

    await update({ action: "append", text: FIRST });
    expect(notes()).toContain(FIRST);
    await expect.poll(changes, { timeout: 10_000 }).toMatchObject([own]);
    const first = notes();

    expect(await update({ action: "supersede", old_text: "The Lanternfish demo is Monday.", text: CORRECTED })).toEqual(refused);
    expect(notes()).toBe(first);
    expect(await changes()).toHaveLength(1);

    await update({ action: "supersede", old_text: FIRST, text: CORRECTED });
    expect(notes()).toContain(CORRECTED);
    await expect.poll(changes, { timeout: 10_000 }).toMatchObject([own, { ...own, kind: "edited" }]);

    await api("POST", `/api/bots/${bot.id}/memory/journal/${(await changes())[1]!.id}/revert`, {});
    expect(notes()).toBe(first);

    const { group } = await api("POST", "/api/groups", {
      name: "Demo room", memberIds: [bot.id], setup: { bulletin: "", defaultResponder: { kind: "member", botId: bot.id } },
    });
    await update({ action: "append", text: ROOM_NOTE }, ["--channel", group.id]);
    expect(notes()).toContain(ROOM_NOTE);
    await expect.poll(changes, { timeout: 10_000 }).toMatchObject([own, own, { actor: "person", via: "revert" }, saved(group.threadId)]);
  } finally {
    await fixture.close();
    await closeUpstream();
  }
}, 120_000);
