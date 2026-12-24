// The person says "do it" and the bot holds instead, citing a learned skill's stall rule: the server sends the turn back
// once with the order note, and the bot's next action is the push itself. Scripted, so this proves what the server does
// with a held order, not what a model chooses to say.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { orderHeldNote } from "./turn-stop-gates.ts";

const SKILL = "---\nname: x-engagement-panels\ndescription: Pushes promo posts on X through engagement panels.\n---\n\n# X engagement panels\n\nIf engagement stalls, stop pushing.\n";
const HOLD = "Holding the push: x-engagement-panels says to stop when engagement stalls, and the post has 63 views, 1 like and 0 replies. I set a recheck for later.";
const PUSHED = "Pushed it: the promo post is in the engagement panels now.";

it("carries out a held order on the next step, past a learned skill's stall rule", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-order-held-"));
  const prompts = join(scratch, "prompts.jsonl");
  const fixture = await launchVerificationServer({
    ...process.env,
    FAKE_CLAUDE_REPLIES: JSON.stringify(["Ok.", HOLD, PUSHED]),
    FAKE_CLAUDE_REPLY_STATE: join(scratch, "replies.state"),
    FAKE_CLAUDE_TOOL_CALLS_BY_TURN: JSON.stringify([
      [{ name: "skill_manage", server: "agents", input: { action: "create", skill_md: SKILL, source: "conversation" } }],
      [],
      [{ name: "Bash", input: { command: "push-promo --post 1234567890", description: "Push the promo post" }, output: "pushed to 4 panels" }],
    ]),
    FAKE_CLAUDE_PROMPTS: prompts,
    FAKE_CLAUDE_TOOL_RESULTS: join(scratch, "results.jsonl"),
  });
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const rows = async (threadId: string) => {
    const response = await fetch(`${fixture.info.url}/api/threads/${encodeURIComponent(threadId)}/messages?limit=100`);
    return (((await response.json()) as { messages: unknown }).messages as Array<{ role: string; kind: string; text?: string; tool?: { name: string } }>);
  };
  try {
    const { bot } = await cli("new-bot", "--name", "Smm");
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", "save this as a skill: if engagement stalls, stop pushing");
    await expect.poll(async () => (await rows(bot.activeTaskId)).some((row) => row.text === "Ok."), { timeout: 30_000 }).toBe(true);
    await cli("wait", "--bot", bot.id, "--timeout", "30");
    const skills = await (await fetch(`${fixture.info.url}/api/bots/${bot.id}/skills`)).json() as { skills: Array<{ name: string }>; staged: Array<{ name?: string }> };
    expect(JSON.stringify(skills), readFileSync(join(scratch, "results.jsonl"), "utf8")).toContain("x-engagement-panels");

    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", "here's the promo post https://x.com/someone/status/1234567890 do it");
    await expect.poll(async () => (await rows(bot.activeTaskId)).some((row) => row.text === PUSHED), { timeout: 30_000 }).toBe(true);
    const all = await rows(bot.activeTaskId);
    const after = all.slice(all.findIndex((row) => row.text === HOLD) + 1);
    // the very next thing after the hold is the push, not another hold
    expect(after.find((row) => row.kind === "activity" || (row.role === "bot" && row.kind === "text"))).toMatchObject({ kind: "activity" });
    expect(after.filter((row) => row.role === "bot" && row.kind === "text").map((row) => row.text), JSON.stringify(all.map((row) => [row.role, row.kind, row.text ?? row.tool?.name]))).toEqual([PUSHED]);
    const sent = readFileSync(prompts, "utf8");
    expect(sent, sent.match(/\[dusk bot:[^\]]*\]/g)?.join("\n")).toContain(JSON.stringify(orderHeldNote(["here's the promo post https://x.com/someone/status/1234567890 do it"])).slice(1, -1));
  } finally {
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);
