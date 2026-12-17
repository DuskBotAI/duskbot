import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

import { launchVerificationServer } from "../scripts/control-dusk.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const KEYED = "https://nitter.example.test/llms.txt?key=fixturekey123";

it("runs a routine in the starred chat, and after it fails there the person's corrected link reaches the next run", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-routine-learns-"));
  const tools = join(scratch, "tools.json");
  const fixture = await launchVerificationServer({ FAKE_CLAUDE_MCP_TOOLS_FILE: tools, FAKE_CLAUDE_TOOL_CALLS: "[]" });
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(fixture.info.url + path, {
      method,
      headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json() as any;
    expect(response.ok, `${method} ${path}: ${JSON.stringify(result)}`).toBe(true);
    return result;
  };
  const textOf = (content: unknown): string => typeof content === "string" ? content : Array.isArray(content) ? content.map((part: any) => part?.text ?? "").join("\n") : "";
  const prompt = () => {
    const sent = JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")).prompt;
    const line = typeof sent === "string" && sent.trimStart().startsWith("{") ? JSON.parse(sent) : sent;
    return typeof line === "string" ? line : textOf(line?.message?.content ?? line?.content);
  };
  const botRow = async (id: string) => (await api("GET", "/api/bots")).bots.find((candidate: any) => candidate.id === id);
  try {
    const { bot } = await api("POST", "/api/bots", { name: "smm" });
    const starred = bot.threadId as string;
    const chatsBefore = (await botRow(bot.id)).tasks.length;
    const { routine } = await api("POST", "/api/routines", {
      name: "X promo follow-through", prompt: "Check the X post metrics through the owner's Nitter.", botId: bot.id, enabled: false,
      schedule: { type: "interval", everyMinutes: 30, anchorAt: Date.now() + 3_600_000 },
    });
    const run = async (status: string) => {
      const { run } = await api("POST", `/api/routines/${routine.id}/run`);
      await expect.poll(async () => (await api("GET", "/api/routines")).runs.find((one: any) => one.id === run.id)?.status, { timeout: 20_000 }).toBe(status);
      await expect.poll(async () => Boolean((await botRow(bot.id)).busy), { timeout: 20_000 }).toBe(false);
      return (await api("GET", "/api/routines")).runs.find((one: any) => one.id === run.id);
    };

    writeFileSync(tools, JSON.stringify([{ tool: "trigger", arguments: { action: "fail", reason: "Nitter returned 403, so current post metrics could not be reconciled" } }]));
    const failed = await run("failed");
    expect(failed.threadId).toBe(starred);
    expect((await botRow(bot.id)).tasks.length).toBe(chatsBefore);
    rmSync(tools);

    await api("POST", `/api/bots/${bot.id}/messages`, { threadId: starred, text: `u cant access this?? ${KEYED} works, use it` });
    await expect.poll(async () => (await api("GET", `/api/threads/${starred}/messages`)).messages.filter((m: any) => m.role === "bot" && m.kind === "text").length, { timeout: 20_000 }).toBeGreaterThan(0);
    await expect.poll(async () => Boolean((await botRow(bot.id)).busy), { timeout: 20_000 }).toBe(false);
    const personTurn = prompt();
    expect(personTurn).toContain("X promo follow-through");
    expect(personTurn).toContain("save that into its instructions now with trigger action=update");

    const next = await run("completed");
    expect(next.threadId).toBe(starred);
    expect((await botRow(bot.id)).tasks.length).toBe(chatsBefore);
    const runTurn = prompt();
    expect(runTurn).toContain("The last run of this automation did not finish");
    expect(runTurn).toContain("Nitter returned 403");
    expect(runTurn).toContain("<chat-since-last-run>");
    expect(runTurn).toContain(`person: u cant access this?? ${KEYED} works, use it`);
    expect(runTurn).toContain(`trigger action=update trigger_id=${routine.id}`);
  } finally {
    await fixture.close();
    removeTempDir(scratch);
  }
}, 90_000);
