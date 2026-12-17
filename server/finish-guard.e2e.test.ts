// The fake engine ends a turn on "Let me check..." after a search: the server carries the turn on by itself with a
// note only the bot reads, and the person sees the result without typing "continue". Scripted, so this proves what the
// server does with such an ending, not what a model chooses to say.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { continueNote } from "./host/finish-guard.ts";

it("carries on a turn that announced a step it never took, once, and the person gets the result", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-finish-guard-"));
  const prompts = join(scratch, "prompts.jsonl");
  const fixture = await launchVerificationServer({
    ...process.env,
    FAKE_CLAUDE_REPLIES: JSON.stringify(["Found three listings. Let me check their current prices.", "The cheapest is the Redragon K552 at 2,289."]),
    FAKE_CLAUDE_REPLY_STATE: join(scratch, "replies.state"),
    FAKE_CLAUDE_TOOL_CALLS: JSON.stringify([{ name: "WebSearch", input: { query: "best-selling budget keyboards" } }]),
    FAKE_CLAUDE_PROMPTS: prompts,
  });
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const texts = async (threadId: string) => {
    const response = await fetch(`${fixture.info.url}/api/threads/${encodeURIComponent(threadId)}/messages?limit=100`);
    return (((await response.json()) as { messages: unknown }).messages as Array<{ role: string; kind: string; text?: string; tool?: { name: string } }>);
  };
  try {
    const { bot } = await cli("new-bot", "--name", "Finisher");
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", "Compare the three best-selling budget keyboards.");
    await expect.poll(async () => (await texts(bot.activeTaskId)).some((row) => row.text === "The cheapest is the Redragon K552 at 2,289."), { timeout: 30_000 }).toBe(true);
    const rows = await texts(bot.activeTaskId);
    const note = JSON.stringify(continueNote({ kind: "next" })).slice(1, -1);
    expect(readFileSync(prompts, "utf8").split(note).length - 1).toBe(1);
    // carrying on adds no "Continuing:" row to the chat: the bot's next message is the sign
    expect(rows.filter((row) => row.kind === "activity" && row.tool?.name?.startsWith("recovery: "))).toEqual([]);
    // the result is not an announcement, so nothing carries on a second time
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    expect(readFileSync(prompts, "utf8").split(note).length - 1).toBe(1);
  } finally {
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);

// A Stop pressed just as the reply lands finds no live turn, yet the carry-on above starts a beat later: the person
// pressed Stop, so nothing may start the work again until their next message.
it("never carries on a turn the person stopped as it finished", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-finish-guard-stop-"));
  const prompts = join(scratch, "prompts.jsonl");
  const fixture = await launchVerificationServer({
    ...process.env,
    FAKE_CLAUDE_REPLIES: JSON.stringify(["Found three listings. Let me check their current prices.", "The cheapest is the Redragon K552 at 2,289."]),
    FAKE_CLAUDE_REPLY_STATE: join(scratch, "replies.state"),
    FAKE_CLAUDE_TOOL_CALLS: JSON.stringify([{ name: "WebSearch", input: { query: "best-selling budget keyboards" } }]),
    FAKE_CLAUDE_PROMPTS: prompts,
  });
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const texts = async (threadId: string) => {
    const response = await fetch(`${fixture.info.url}/api/threads/${encodeURIComponent(threadId)}/messages?limit=100`);
    return (((await response.json()) as { messages: unknown }).messages as Array<{ role: string; kind: string; text?: string; tool?: { name: string } }>);
  };
  try {
    const { bot } = await cli("new-bot", "--name", "Stopper");
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", "Compare the three best-selling budget keyboards.");
    await expect.poll(async () => (await texts(bot.activeTaskId)).some((row) => row.text === "Found three listings. Let me check their current prices."),
      { timeout: 30_000, interval: 10 }).toBe(true);
    const stop = await fetch(`${fixture.info.url}/api/bots/${bot.id}/interrupt`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ threadId: bot.activeTaskId }),
    });
    expect(stop.status).toBe(200);
    // well past the carry-on's start delay
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const rows = await texts(bot.activeTaskId);
    expect(rows.filter((row) => row.kind === "activity" && row.tool?.name?.startsWith("recovery: "))).toEqual([]);
    expect(rows.some((row) => row.text === "The cheapest is the Redragon K552 at 2,289.")).toBe(false);
    expect(readFileSync(prompts, "utf8")).not.toContain(JSON.stringify(continueNote({ kind: "next" })).slice(1, -1));
  } finally {
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);
