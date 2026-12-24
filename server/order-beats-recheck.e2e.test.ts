// The person's own standing rule says to stop pushing when engagement stalls; they then ask "when are you gonna push it??"
// and the bot answers with a recheck wait and a hold. The wait's own answer and the finish guard both say the order
// stands, and the bot's next action is the push. Scripted, so this proves what the server does, not what a model says.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { orderHeldNote, orderStandsNote } from "./turn-stop-gates.ts";

const ORDER = "so when the fuck are you gonna push it??";
const HOLD = "I'm holding the push while it's stalled: views went from 62 to 63 with no new likes or replies, which meets your stall rule. Recheck is set.";
const PUSHED = "Pushed it: the Lurka promo is in the engagement panels now.";

it("pushes on the person's order past their own stall rule, when the turn first answered it with a recheck wait", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-order-recheck-"));
  const prompts = join(scratch, "prompts.jsonl");
  const results = join(scratch, "results.jsonl");
  const fixture = await launchVerificationServer({
    ...process.env,
    FAKE_CLAUDE_REPLIES: JSON.stringify(["Saved.", HOLD, PUSHED]),
    FAKE_CLAUDE_REPLY_STATE: join(scratch, "replies.state"),
    FAKE_CLAUDE_TOOL_CALLS_BY_TURN: JSON.stringify([
      [{ name: "memory_update", server: "agents", input: { action: "rule", text: "If engagement on a promo stalls, stop pushing it." } }],
      [{ name: "wait_until", server: "agents", input: { label: "Lurka promo recheck", kind: "time", minutes: 30, follow_up: "Recheck the Lurka promo's views, likes and replies." } }],
      [{ name: "Bash", input: { command: "push-promo --post lurka", description: "Push the Lurka promo" }, output: "pushed to 4 panels" }],
    ]),
    FAKE_CLAUDE_PROMPTS: prompts,
    FAKE_CLAUDE_TOOL_RESULTS: results,
  });
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const rows = async (threadId: string) => {
    const response = await fetch(`${fixture.info.url}/api/threads/${encodeURIComponent(threadId)}/messages?limit=100`);
    return (((await response.json()) as { messages: unknown }).messages as Array<{ role: string; kind: string; text?: string; tool?: { name: string } }>);
  };
  try {
    const { bot } = await cli("new-bot", "--name", "Smm");
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", "remember this rule: if engagement on a promo stalls, stop pushing it");
    await expect.poll(async () => (await rows(bot.activeTaskId)).some((row) => row.text === "Saved."), { timeout: 30_000 }).toBe(true);
    await cli("wait", "--bot", bot.id, "--timeout", "30");

    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", ORDER);
    await expect.poll(async () => (await rows(bot.activeTaskId)).some((row) => row.text === PUSHED), { timeout: 30_000 }).toBe(true);

    const calls = readFileSync(results, "utf8").trim().split("\n").map((line) => JSON.parse(line) as { name: string; ok: boolean; content: unknown });
    expect(calls.find((call) => call.name === "memory_update"), JSON.stringify(calls)).toMatchObject({ ok: true });
    const wait = calls.find((call) => call.name === "wait_until");
    expect(wait, JSON.stringify(calls)).toMatchObject({ ok: true });
    expect(JSON.stringify(wait!.content)).toContain(JSON.stringify(orderStandsNote([ORDER])).slice(1, -1));

    const all = await rows(bot.activeTaskId);
    const after = all.slice(all.findIndex((row) => row.text === HOLD) + 1);
    expect(after.find((row) => row.kind === "activity" || (row.role === "bot" && row.kind === "text"))).toMatchObject({ kind: "activity" });
    expect(after.filter((row) => row.role === "bot" && row.kind === "text").map((row) => row.text), JSON.stringify(all.map((row) => [row.role, row.kind, row.text ?? row.tool?.name]))).toEqual([PUSHED]);
    const sent = readFileSync(prompts, "utf8");
    expect(sent, sent.match(/\[dusk bot:[^\]]*\]/g)?.join("\n")).toContain(JSON.stringify(orderHeldNote([ORDER])).slice(1, -1));
  } finally {
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);
