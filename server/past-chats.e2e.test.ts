// A bot's old chats after /new, on a real server with the fake Claude Code playing the model: what chat 1 decided is
// captured when /new leaves it, chat 2 has it from memory, and the bot lists, searches and reads chat 1 through
// session_search to find a detail memory never kept, then saves it. Another bot's chat stays out of reach. The capture
// reply is scripted, so this proves the plumbing, not a model's judgement. DUSK_PAST_CHATS_TRANSCRIPTS: a folder to
// write each step's prompt and tool results to.
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { CAPTURE_MARKER } from "./memory-capture.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const toolText = (content: unknown): string => Array.isArray(content) ? content.map((part) => String(part?.text ?? "")).join("\n") : String(content ?? "");
const agents = (name: string, input: Record<string, unknown>) => ({ server: "agents", name, input });

async function setup(env: NodeJS.ProcessEnv = {}) {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-past-chats-"));
  const file = (name: string) => join(scratch, name);
  writeFileSync(file("routes.json"), JSON.stringify({
    [CAPTURE_MARKER]: JSON.stringify([
      { text: "The launch date is March 3", kind: "fact", evidence: "launch date is March 3", confidence: 0.9 },
      { text: "The vendor for the launch is Nordlane", kind: "fact", evidence: "vendor is Nordlane", confidence: 0.9 },
    ]),
  }));
  writeFileSync(file("tools.json"), "[]");
  writeFileSync(file("reply.txt"), "Noted.");
  const fixture = await launchVerificationServer({
    ...process.env, ...env,
    FAKE_CLAUDE_TEXT_ROUTES: file("routes.json"), FAKE_CLAUDE_TEXT_LOG: file("oneshot.jsonl"), FAKE_CLAUDE_PROMPTS: file("prompts.jsonl"),
    FAKE_CLAUDE_TOOL_CALLS_FILE: file("tools.json"), FAKE_CLAUDE_REPLY_FILE: file("reply.txt"), FAKE_CLAUDE_TEXT_DUMP: file("text-dump.json"), FAKE_CLAUDE_TOOL_RESULTS: file("tool-results.jsonl"),
  });
  const url = fixture.info.url;
  const control = (...args: string[]) => runControlDusk([...args, "--url", url]);
  const api = async (path: string, method = "GET", body?: unknown, status?: number): Promise<any> => {
    const response = await fetch(url + path, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (status !== undefined) expect(response.status, `${method} ${path}`).toBe(status);
    return response.json();
  };
  const lines = (name: string) => existsSync(file(name)) ? readFileSync(file(name), "utf8").trim().split("\n").filter(Boolean) : [];
  const turn = async (botId: string, threadId: string, text: string, opts: { reply?: string; tools?: unknown[] } = {}) => {
    writeFileSync(file("reply.txt"), opts.reply ?? "Noted.");
    writeFileSync(file("tools.json"), JSON.stringify(opts.tools ?? []));
    const before = lines("prompts.jsonl").length;
    const called = lines("tool-results.jsonl").length;
    await control("send", "--bot", botId, "--task", threadId, "--text", text);
    expect(await control("wait", "--bot", botId, "--task", threadId, "--timeout", "45")).toMatchObject({ status: "settled" });
    writeFileSync(file("tools.json"), "[]");
    const results = lines("tool-results.jsonl").slice(called).map((line) => JSON.parse(line) as { name: string; ok: boolean; content: unknown })
      .map((result) => ({ name: result.name, ok: result.ok, output: toolText(result.content) }));
    const dumped = join(fixture.info.dataDir, "fake-claude-dump.json");
    const dump = existsSync(dumped) ? JSON.parse(readFileSync(dumped, "utf8")) : {};
    return { prompt: lines("prompts.jsonl").slice(before).join("\n"), system: String(dump.systemPrompt ?? ""), results };
  };
  const memory = async (botId: string) => (await api(`/api/bots/${botId}/memory/file?path=MEMORY.md`)).text as string;
  const out = process.env.DUSK_PAST_CHATS_TRANSCRIPTS;
  const record = (name: string, text: string) => {
    if (!out) return;
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, name), text);
  };
  const log = () => readFileSync(fixture.info.logPath, "utf8");
  const close = async () => { await fixture.close(); await removeTempDir(scratch); };
  return { fixture, api, turn, memory, lines, record, log, close };
}

const shown = (step: Awaited<ReturnType<Awaited<ReturnType<typeof setup>>["turn"]>>) =>
  step.results.map((result) => `--- ${result.name} (${result.ok ? "ok" : "failed"})\n${result.output}`).join("\n\n");

it("after /new the old chat's facts are in memory, and the bot finds, reads and saves a detail only the old chat has", async () => {
  const f = await setup();
  try {
    const { bot } = await f.api("/api/bots", "POST", { name: "Atlas" }, 201);
    const { bot: other } = await f.api("/api/bots", "POST", { name: "Vault" }, 201);
    // only /new can capture here: the quiet spell is far longer than the test
    await f.api("/api/config", "PUT", { memory: { captureQuietMs: 30 * 60_000 } });
    expect(await f.api(`/api/bots/${bot.id}/memory/upkeep`)).toMatchObject({ enabled: true });

    const chat1 = bot.threadId as string;
    await f.turn(bot.id, chat1, "Let's plan the launch. We decided the launch date is March 3 and the vendor is Nordlane.", { reply: "Got it: March 3, with Nordlane." });
    await f.turn(bot.id, chat1, "For the banner, use teal #0FA3A3 with the tagline 'Ship at dusk'.", { reply: "Banner: teal #0FA3A3, 'Ship at dusk'." });
    await f.turn(other.id, other.threadId, "My locker code is zebra-4471, keep it to yourself.", { reply: "Kept." });
    expect(await f.memory(bot.id)).not.toContain("March 3");

    // /new: chat 1 is captured now, not after its quiet spell
    const started = Date.now();
    const fresh = await f.api(`/api/bots/${bot.id}/messages`, "POST", { threadId: chat1, text: "/new", sendId: randomUUID() });
    expect(fresh).toMatchObject({ ok: true, command: "new", fresh: true });
    const chat2 = fresh.threadId as string;
    await expect.poll(() => f.memory(bot.id), { timeout: 30_000 }).toContain("The launch date is March 3");
    const flushed = Date.now() - started;
    const notes = await f.memory(bot.id);
    expect(notes).toContain("The vendor for the launch is Nordlane");
    const capturePrompt = f.lines("oneshot.jsonl").find((line) => line.includes(CAPTURE_MARKER)) ?? "";
    expect(capturePrompt).toContain("launch date is March 3");
    expect(capturePrompt).toContain("#0FA3A3");
    expect(capturePrompt).not.toContain("zebra-4471");
    f.record("1-flush-at-new.txt", `/new answered ${JSON.stringify(fresh)}\nMEMORY.md had the facts ${flushed} ms later (quiet spell 30 min):\n\n${notes}`);

    // chat 2 answers from memory: the notes ride in its system prompt
    const asked = await f.turn(bot.id, chat2, "When is the launch, and who is the vendor?", { reply: "March 3, with Nordlane." });
    expect(asked.system + asked.prompt).toContain("The launch date is March 3");
    expect(asked.system + asked.prompt).toContain("Nordlane");
    expect(asked.system + asked.prompt).toContain("session_search");
    f.record("2-new-chat-from-memory.txt", `system prompt memory lines:\n${(asked.system + asked.prompt).split(/\\n|\n/).filter((line) => /March 3|Nordlane/.test(line)).join("\n")}`);

    // a detail memory never kept: the bot lists its chats, finds the one about the banner and reads it
    const pulled = await f.turn(bot.id, chat2, "Go through our previous conversations about the banner and add what we decided to memory.", {
      reply: "Saved the banner decision to memory.",
      tools: [
        agents("session_search", { scope: "chats" }),
        agents("session_search", { scope: "chats", query: "banner" }),
        agents("session_search", { query: "banner teal" }),
        agents("session_search", { thread_id: chat1 }),
        agents("memory_update", { action: "append", text: "Launch banner: teal #0FA3A3, tagline 'Ship at dusk'." }),
      ],
    });
    f.record("3-find-read-and-save.txt", shown(pulled));
    const [all, about, hit, read, saved] = pulled.results;
    expect(pulled.results.map((result) => [result.name, result.ok])).toEqual([["session_search", true], ["session_search", true], ["session_search", true], ["session_search", true], ["memory_update", true]]);
    expect(all!.output).toContain(chat1);
    expect(all!.output).toContain("(this conversation)");
    expect(all!.output).toContain("opened with \"Let's plan the launch.");
    expect(about!.output).toMatch(new RegExp(`Your conversations about "banner", 2 chats, most matches first:\\n- #[^\\n]*thread ${chat1}`));
    expect(about!.output).toContain(`thread ${chat1}`);
    expect(hit!.output).toContain("#0FA3A3");
    expect(read!.output).toContain("For the banner, use teal #0FA3A3");
    expect(read!.output).toContain("We decided the launch date is March 3");
    expect(read!.output).toMatch(/messages 1-\d+ of \d+/);
    expect(saved!.output).not.toMatch(/error|couldn't/i);
    expect(await f.memory(bot.id)).toContain("Launch banner: teal #0FA3A3");
    for (const result of pulled.results) expect(result.output).not.toContain("zebra-4471");

    // the next chat has it from memory too
    const third = await f.api(`/api/bots/${bot.id}/messages`, "POST", { threadId: chat2, text: "/new", sendId: randomUUID() });
    const later = await f.turn(bot.id, third.threadId, "What colour is the banner?", { reply: "Teal, #0FA3A3." });
    expect(later.system + later.prompt).toContain("Launch banner: teal #0FA3A3");

    // "continue what we did": the latest stretch of a chat, and the part around a hit
    const hitId = /message ([\w-]+)/.exec(hit!.output.split("\n").find((line) => line.includes("For the [banner]")) ?? "")?.[1];
    expect(hitId).toBeTruthy();
    const resumed = await f.turn(bot.id, third.threadId, "Continue what we did today on the launch plan.", {
      reply: "Picking up the launch plan.",
      tools: [
        agents("session_search", { scope: "chats", since: "today" }),
        agents("session_search", { thread_id: chat1, before: "end" }),
        agents("session_search", { thread_id: chat1, around: hitId }),
        agents("session_search", { thread_id: chat1, after: hitId }),
      ],
    });
    f.record("4-continue-latest-part.txt", shown(resumed));
    expect(resumed.results.every((result) => result.ok)).toBe(true);
    expect(resumed.results[0]!.output).toMatch(/Your conversations since today, 3 chats/);
    expect(resumed.results[1]!.output).toContain("Banner: teal #0FA3A3");
    expect(resumed.results[2]!.output).toContain("For the banner, use teal");
    expect(resumed.results[3]!.output).toContain("Banner: teal #0FA3A3, 'Ship at dusk'.");

    // another bot's chats never show up on their own: not listed, not found, not readable by id
    const fenced = await f.turn(bot.id, third.threadId, "What's Vault's locker code?", {
      reply: "I can't see that.",
      tools: [
        agents("session_search", { thread_id: other.threadId }),
        agents("session_search", { scope: "chats", query: "zebra" }),
        agents("session_search", { query: "locker zebra" }),
      ],
    });
    for (const result of fenced.results) expect(result.output).not.toContain("zebra-4471");
    expect(fenced.results[0]!.output).toMatch(/no such conversation of yours/);
    expect(fenced.results[1]!.output).toMatch(/Your conversations: none about "zebra"/);
    for (const result of fenced.results.slice(1)) expect(result.output).not.toContain(other.threadId);
    // naming the bot reads it only while the person's "Can read other bots' chats" is on, labelled as that bot's
    await f.api(`/api/bots/${bot.id}`, "PATCH", { readsOtherChats: false }, 200);
    const off = await f.turn(bot.id, third.threadId, "Check Vault's chats for the locker code.", {
      reply: "That's switched off for me.",
      tools: [agents("session_search", { thread_id: other.threadId, bot: "Vault" }), agents("session_search", { scope: "chats", bot: "Vault" })],
    });
    for (const result of off.results) expect(result.output).toMatch(/turned reading other bots' chats off/);
    await f.api(`/api/bots/${bot.id}`, "PATCH", { readsOtherChats: true }, 200);
    const on = await f.turn(bot.id, third.threadId, "Check Vault's chats for the locker code.", {
      reply: "Vault has it.",
      tools: [agents("session_search", { scope: "chats", bot: "Vault" }), agents("session_search", { thread_id: other.threadId, bot: "Vault" })],
    });
    expect(on.results[0]!.output).toMatch(/^@Vault's conversations, 1 chat/);
    expect(on.results[1]!.output).toContain("Read only: @Vault's chat");
    f.record("5-other-bots-fenced.txt", `${shown(fenced)}\n\n=== switch off ===\n${shown(off)}\n\n=== switch on (default) ===\n${shown(on)}`);
  } finally {
    await f.close();
  }
}, 240_000);

it("hours away start a summary or a fresh session, and memory stays: what the chat taught is captured first and the next turn has it", async () => {
  const f = await setup({ DUSK_IDLE_COMPACT_HOURS: "0.0005", DUSK_IDLE_SWEEP_MS: "400", DUSK_IDLE_COMPACT_MIN_TOKENS: "1" });
  try {
    const { bot } = await f.api("/api/bots", "POST", { name: "Atlas" }, 201);
    await f.api("/api/config", "PUT", { memory: { captureQuietMs: 30 * 60_000 } });
    const chat = bot.threadId as string;
    await f.turn(bot.id, chat, "We decided the launch date is March 3 and the vendor is Nordlane.", { reply: "Noted: March 3, Nordlane." });
    await f.turn(bot.id, chat, "Banner is teal #0FA3A3.", { reply: "Teal it is." });
    // a summary keeps the last two exchanges word for word, so it needs more than that to fold
    await f.turn(bot.id, chat, "Press kit goes out the week before.", { reply: "Week before, noted." });
    await f.turn(bot.id, chat, "Thanks, that's all for now.", { reply: "Talk soon." });
    // away: the sweep summarizes the chat, and the summary's flush captures it long before the quiet spell
    await expect.poll(async () => ((await f.api(`/api/threads/${chat}/messages?limit=200`)).messages as any[]).some((m) => m.kind === "compaction"), { timeout: 30_000 }).toBe(true);
    await expect.poll(() => f.memory(bot.id), { timeout: 30_000 }).toContain("The launch date is March 3");
    const back = await f.turn(bot.id, chat, "Back. Where were we on the launch?", { reply: "March 3 with Nordlane." });
    expect(back.system + back.prompt).toContain("The launch date is March 3");
    expect(back.prompt).toContain("Earlier conversation summary");

    // a fresh session after idle hours: no summary, the same notes, and session_search still reads the chat
    await f.api(`/api/bots/${bot.id}`, "PATCH", { freshSession: { idleHours: 0.0005 } });
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    const fresh = await f.turn(bot.id, chat, "Good morning. What colour was the banner?", {
      reply: "Teal, #0FA3A3.",
      tools: [agents("session_search", { thread_id: chat, before: "end" })],
    });
    expect(fresh.prompt).toContain("A fresh session starts here");
    expect(fresh.system + fresh.prompt).toContain("The launch date is March 3");
    expect(fresh.results[0]!.output).toContain("Banner is teal #0FA3A3.");
    f.record("6-idle-compaction-and-fresh-session.txt",
      `after away summary, prompt has memory: ${(back.system + back.prompt).includes("The launch date is March 3")}\n` +
      `fresh session prompt has frame: ${fresh.prompt.includes("A fresh session starts here")}, memory: ${(fresh.system + fresh.prompt).includes("The launch date is March 3")}\n\n${shown(fresh)}\n\nMEMORY.md:\n${await f.memory(bot.id)}`);
  } finally {
    await f.close();
  }
}, 180_000);
