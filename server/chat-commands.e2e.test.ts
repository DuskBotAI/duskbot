// /new, /compact and hours-away compaction on the real server with the fake Claude Code: sent as messages through the API
// (as the phone on an older app, a chat app or a script sends them), and the sweep that summarizes a chat the person
// left, run in seconds (DUSK_IDLE_COMPACT_HOURS 0.0005 = 1.8 s, DUSK_IDLE_SWEEP_MS, a floor the fake engine reaches).
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { request } from "../scripts/mcp-server.ts";

async function setup(env: NodeJS.ProcessEnv) {
  const session = await launchVerificationServer({ ...process.env, FAKE_CLAUDE_VERSION: "2.1.270", ...env }, undefined, undefined, undefined, { scripted: true });
  const api = async (path: string, body?: unknown) =>
    await request(path, body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }, session.info.url) as any;
  const cli = async (...args: string[]) => await runControlDusk(args, { env: { DUSK_URL: session.info.url } }) as any;
  const bot = (await cli("new-bot", "--name", "Ledger")).bot;
  const plan = join(session.info.dataDir, "room-plan.json");
  writeFileSync(plan, JSON.stringify({ [bot.id]: { reply: "Noted." } }));
  const messages = async (threadId: string) => (await api(`/api/threads/${threadId}/messages`)).messages as any[];
  const send = async (threadId: string, text: string) => {
    await cli("send", "--bot", bot.id, "--task", threadId, "--text", text);
    expect((await cli("wait", "--bot", bot.id, "--task", threadId, "--timeout", "30")).status).toBe("settled");
  };
  const idle = (threadId: string) => expect.poll(async () => (await api("/api/bots?messages=0")).bots
    .find((b: any) => b.id === bot.id).tasks.find((t: any) => t.threadId === threadId)?.busy, { timeout: 15_000 }).toBe(false);
  const turns = () => existsSync(`${plan}.evidence.jsonl`) ? readFileSync(`${plan}.evidence.jsonl`, "utf8")
    .trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
  const log = () => readFileSync(session.info.logPath, "utf8");
  return { session, api, cli, bot, messages, send, idle, turns, log };
}

it("/compact with a focus and /new act on the conversation, never reach the bot as words, and a retry starts nothing twice", async () => {
  const f = await setup({ DUSK_IDLE_COMPACT_HOURS: "0" });
  try {
    const thread = f.bot.activeTaskId;
    await f.send(thread, "The vendor contact is Tomasz, tomasz@nordlane.io");
    await f.send(thread, "Depot codes: Antwerp BEA-01, Duisburg DED-04");
    await f.send(thread, "Next step is validating the mapping");
    const turnsBefore = f.turns().length;

    const compacted = await f.api(`/api/bots/${f.bot.id}/messages`, { threadId: thread, text: "/compact keep the vendor contact and depot codes", sendId: randomUUID() });
    expect(compacted).toMatchObject({ ok: true, threadId: thread, command: "compact" });
    await f.idle(thread);
    const record = (await f.messages(thread)).at(-1);
    expect(record.kind).toBe("compaction");
    expect(record.compaction.by).toBe("person");
    expect(record.compaction.summary).toContain("tomasz@nordlane.io");
    expect((await f.messages(thread)).some((m) => m.role === "user" && (m.text ?? "").startsWith("/compact"))).toBe(false);
    expect(f.turns()).toHaveLength(turnsBefore);

    const newSend = randomUUID();
    const fresh = await f.api(`/api/bots/${f.bot.id}/messages`, { threadId: thread, text: "/new", sendId: newSend });
    expect(fresh).toMatchObject({ ok: true, command: "new", fresh: true });
    expect(fresh.threadId).not.toBe(thread);
    // the same send again (a retry) answers alike and makes no second chat
    expect(await f.api(`/api/bots/${f.bot.id}/messages`, { threadId: thread, text: "/new", sendId: newSend })).toEqual(fresh);
    const bots = (await f.api("/api/bots?messages=0")).bots;
    const tasks = bots.find((b: any) => b.id === f.bot.id).tasks;
    expect(tasks.filter((t: any) => !t.routineRunId)).toHaveLength(2);
    // the old chat stays as it was, and was never sent "/new"
    const old = await f.messages(thread);
    expect(old.at(-1)).toMatchObject({ kind: "compaction" });
    expect(old.some((m) => m.role === "user" && m.text === "/new")).toBe(false);
    // the new chat opens with the bot's own line for the person (a one-shot on its engine), and nothing else
    await expect.poll(async () => (await f.messages(fresh.threadId)).length, { timeout: 15_000 }).toBe(1);
    const started = await f.messages(fresh.threadId);
    expect(started[0]).toMatchObject({ role: "bot", kind: "text" });
    expect(started[0].text).toBeTruthy();
    // a /new in a chat with nothing said yet keeps it, and greets no second time
    expect(await f.api(`/api/bots/${f.bot.id}/messages`, { threadId: fresh.threadId, text: "/new" })).toMatchObject({ threadId: fresh.threadId, fresh: false });
    expect(await f.messages(fresh.threadId)).toHaveLength(1);
    // the new chat starts clean: its first turn carries no earlier summary
    await f.send(fresh.threadId, "What's on today?");
    const first = f.turns().at(-1);
    expect(String(first.prompt.message.content)).not.toContain("Earlier conversation summary");
    expect(first.resumed).toBe(false);
  } finally { await f.session.close(); }
}, 120_000);

it("summarizes a chat the person left in the background, then the next message starts from the summary", async () => {
  const f = await setup({ DUSK_IDLE_COMPACT_HOURS: "0.0005", DUSK_IDLE_SWEEP_MS: "400", DUSK_IDLE_COMPACT_MIN_TOKENS: "1" });
  try {
    const thread = f.bot.activeTaskId;
    await f.send(thread, "My budget for the trip is 2,400 EUR");
    await f.send(thread, "Book hotels near the old town");
    await f.send(thread, "Keep flights under 300 EUR each");
    await f.send(thread, "Thanks, that's all for now");
    // away: the sweep summarizes it, keeping the last two exchanges word for word
    await expect.poll(async () => (await f.messages(thread)).findLast((m) => m.kind === "compaction")?.compaction?.awayHours, { timeout: 20_000 }).toBe(0.0005);
    const record = (await f.messages(thread)).findLast((m) => m.kind === "compaction");
    expect(record.compaction.by).toBe("harness");
    expect(record.compaction.summary).toContain("2,400 EUR");
    expect(f.log()).toMatch(/idle compaction .*: summarized after 0\.0005 h away/);
    // once per absence: no second summary while nobody writes
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    expect((await f.messages(thread)).filter((m) => m.kind === "compaction")).toHaveLength(1);
    await f.send(thread, "Back. What was my budget again?");
    const next = f.turns().at(-1);
    expect(next.resumed).toBe(false);
    const prompt = String(next.prompt.message.content);
    expect(prompt).toContain("Earlier conversation summary");
    expect(prompt).toContain("2,400 EUR");
    expect(prompt).toContain("look it up with session_search");
    expect(prompt).toContain("Keep flights under 300 EUR each");
  } finally { await f.session.close(); }
}, 120_000);

it("New chat from /new in the app opens with the bot's greeting and keeps a chat nothing was said in; the bot's fresh session setting starts its context over silently", async () => {
  const textLog = join(tmpdir(), `dusk-greeting-${randomUUID()}.jsonl`), routes = join(tmpdir(), `dusk-greeting-${randomUUID()}.json`);
  const greeting = "Sam, what would you like to work on?";
  writeFileSync(routes, JSON.stringify({ "opened a fresh chat with you": greeting }));
  const f = await setup({ DUSK_IDLE_COMPACT_HOURS: "0", FAKE_CLAUDE_TEXT_LOG: textLog, FAKE_CLAUDE_TEXT_ROUTES: routes });
  const patch = async (body: unknown) => await request(`/api/bots/${f.bot.id}`, { method: "PATCH", body: JSON.stringify(body) }, f.session.info.url).catch((error: unknown) => error) as any;
  try {
    const thread = f.bot.activeTaskId;
    await f.send(thread, "First thing: my locker code is 4471");
    // the app's /new: a new chat made from this one
    const made = await f.api(`/api/bots/${f.bot.id}/tasks`, { from: thread });
    await expect.poll(async () => (await f.messages(made.task.threadId)).map((m) => [m.role, m.kind]), { timeout: 15_000 }).toEqual([["bot", "text"]]);
    // a bot with no notes about the person greets with the plain line; nothing from the chat it left comes along
    const firstGreeting = (await f.messages(made.task.threadId))[0];
    expect(firstGreeting).toMatchObject({ newChatGreeting: true, text: "Fresh start. What are we working on?" });
    // /new again from that empty chat keeps it rather than opening and archiving another
    const kept = await f.api(`/api/bots/${f.bot.id}/tasks`, { from: made.task.threadId });
    expect(kept).toMatchObject({ kept: true, task: { threadId: made.task.threadId } });
    expect(kept.bot.threadId).toBe(made.task.threadId);
    const listed = (await f.api("/api/bots?messages=0")).bots.find((b: any) => b.id === f.bot.id).tasks;
    expect(listed.filter((task: any) => task.archivedAt === undefined)).toHaveLength(2);
    await f.send(made.task.threadId, "Next up: the garden watering schedule");
    await request(`/api/bots/${f.bot.id}/memory`, {
      method: "PUT", body: JSON.stringify({ text: "# Memory\n- Goes by Sam.\n" }),
    }, f.session.info.url);
    const again = await f.api(`/api/bots/${f.bot.id}/tasks`, { from: made.task.threadId });
    await expect.poll(() => f.messages(again.task.threadId), { timeout: 15_000 })
      .toMatchObject([{ newChatGreeting: true, text: greeting }]);
    const prompts = readFileSync(textLog, "utf8").trim().split("\n").map((line) => JSON.parse(line).prompt as string)
      .filter((prompt) => prompt.includes("opened a fresh chat with you"));
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Goes by Sam.");
    expect(prompts[0]).not.toContain("garden watering schedule");
    expect(prompts[0]).not.toContain("locker");
    // New chat from the switcher greets too; an API caller that does not ask gets none
    expect(await f.messages((await f.api(`/api/bots/${f.bot.id}/tasks`, { title: "From Slack" })).task.threadId)).toEqual([]);
    const plain = await f.api(`/api/bots/${f.bot.id}/tasks`, { greet: true });
    await expect.poll(async () => (await f.messages(plain.task.threadId)).length, { timeout: 15_000 }).toBe(1);

    expect(await patch({ freshSession: { every: "week" } })).toMatchObject({ status: 400 });
    expect(await patch({ compactAt: 2 })).toMatchObject({ status: 400 });
    await patch({ freshSession: { idleHours: 0.0005 }, compactAt: 0.5 });
    const saved = (await f.api("/api/bots?messages=0")).bots.find((b: any) => b.id === f.bot.id);
    expect(saved).toMatchObject({ freshSession: { idleHours: 0.0005 }, compactAt: 0.5 });

    await f.send(thread, "Second thing: the meeting moved to room B7");
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    await f.send(thread, "Good morning");
    const next = f.turns().at(-1);
    const prompt = String(next.prompt.message.content);
    expect(prompt).toContain("A fresh session starts here");
    expect(prompt).not.toContain("4471");
    expect(prompt).not.toContain("room B7");
    const rows = await f.messages(thread);
    const record = rows.findLast((m) => m.kind === "compaction");
    expect(record.compaction).toMatchObject({ by: "harness", fresh: "idle", summary: "" });
    // silent: no line in the chat
    expect(rows.filter((m) => m.kind === "activity")).toEqual([]);
    // within the idle hours, the next message carries on in that session
    await patch({ freshSession: { idleHours: 1 } });
    await f.send(thread, "And the weather?");
    expect(String(f.turns().at(-1).prompt.message.content)).not.toContain("A fresh session starts here");
    // no new reset: the send before Good morning may have started one too on a slow runner (1.8 s idle)
    const fresh = (list: any[]) => list.filter((m) => m.kind === "compaction" && m.compaction?.fresh);
    expect(fresh(await f.messages(thread))).toHaveLength(fresh(rows).length);

    await patch({ freshSession: null, compactAt: null });
    const cleared = (await f.api("/api/bots?messages=0")).bots.find((b: any) => b.id === f.bot.id);
    expect(cleared.freshSession).toBeUndefined();
    expect(cleared.compactAt).toBeUndefined();
  } finally { await f.session.close(); }
}, 120_000);
