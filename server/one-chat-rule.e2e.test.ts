// Only the person makes chats, end to end on the scripted engine: a routine, a wait's follow-up, a webhook's run, a
// webhook's post, a teammate's hand-off and a bot asked to start a new thread all leave each bot's conversation list with
// only the chat it started with, and what they end with shows in the bot's starred chat.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { request } from "../scripts/mcp-server.ts";

const SETTLED = "Your downstream room requests have settled.";

it("makes no chat for a routine, a wait, a webhook, a teammate's work or a bot asked to start a new thread", async () => {
  const session = await launchVerificationServer(process.env, undefined, undefined, undefined, { scripted: true });
  const { url, dataDir } = session.info;
  const cli = (...args: string[]) => runControlDusk(args, { env: { DUSK_URL: url } }) as Promise<any>;
  const api = (path: string, body?: unknown, method = "POST") =>
    request(path, body === undefined ? { method } : { method, body: JSON.stringify(body) }, url) as Promise<any>;
  const evidence: unknown[] = [];
  try {
    const asker = (await cli("new-bot", "--name", "Asker")).bot;
    const books = (await cli("new-bot", "--name", "Books")).bot;
    const planPath = join(dataDir, "room-plan.json");
    const waitFile = join(dataDir, "build-done");
    writeFileSync(planPath, JSON.stringify({
      [asker.id]: { script: [
        { key: "NEW-THREAD", match: ["NEW-THREAD-JOB"], steps: [{ tool: "start_thread", arguments: { title: "Ledger 1", message: "check ledger 1" }, expectError: true }], reply: "NEW-THREAD: did it here instead." },
        { key: "HAND", match: ["HAND-JOB"], steps: [{ tool: "coordinate_bots", arguments: { bot_ids: [books.id], message: "HAND-ASK: count the ledgers", thread: "new" } }], reply: "HAND: asked Books." },
        { key: "HAND-DONE", match: [SETTLED, "HAND-JOB"], reply: "HAND-DONE: Books counted 3 ledgers." },
        { key: "WAIT", match: ["WAIT-JOB"], steps: [{ tool: "wait_until", arguments: { label: "the build", kind: "file_exists", path: waitFile, follow_up: "WAIT-FOLLOW: say the build is done" } }], reply: "WAIT: I'll come back when the build is done." },
        { key: "WAIT-FOLLOW", match: ["WAIT-FOLLOW"], reply: "WAIT-FOLLOW: the build is done." },
      ] },
      [books.id]: { script: [
        { key: "HAND-ASK", match: ["HAND-ASK"], reply: "HAND-ASK: 3 ledgers." },
        { key: "ROUTINE", match: ["ROUTINE-RUN"], reply: "ROUTINE: all invoices paid." },
        { key: "HOOK", match: ["HOOK-RUN"], reply: "HOOK: the deploy went out." },
      ] },
    }));
    const turns = (): any[] => existsSync(`${planPath}.evidence.jsonl`)
      ? readFileSync(`${planPath}.evidence.jsonl`, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
    const ran = (key: string) => turns().some((turn) => turn.planKey === key);
    const bots = async () => (await api("/api/bots", undefined, "GET")).bots as any[];
    const listed = async (botId: string) => (await bots()).find((bot) => bot.id === botId).tasks.filter((task: any) => !task.background && !task.routineRunId).map((task: any) => task.threadId);
    const starred = async (botId: string) => (await bots()).find((bot) => bot.id === botId).mainThreadId as string;
    const said = async (botId: string) => ((await api(`/api/threads/${await starred(botId)}/messages?limit=200`, undefined, "GET")).messages as any[])
      .filter((line) => line.role === "bot" && line.kind === "text").map((line) => line.text as string);
    const askerChat = asker.activeTaskId as string, booksChat = books.activeTaskId as string;
    expect([await starred(asker.id), await starred(books.id)]).toEqual([askerChat, booksChat]);

    // asked to start a new thread: the tool is not there in a one-on-one chat, and nothing opens
    await cli("send", "--bot", asker.id, "--task", askerChat, "--text", "NEW-THREAD-JOB: start a new thread for ledger 1");
    await expect.poll(() => ran("NEW-THREAD"), { timeout: 20_000 }).toBe(true);
    await cli("wait", "--bot", asker.id, "--task", askerChat, "--timeout", "20");

    // a teammate's hand-off in a fresh thread
    await cli("send", "--bot", asker.id, "--task", askerChat, "--text", "HAND-JOB: have Books count the ledgers");
    await expect.poll(() => ran("HAND-DONE"), { timeout: 30_000 }).toBe(true);
    await expect.poll(async () => (await said(books.id)).some((text) => text.includes("HAND-ASK: 3 ledgers.")), { timeout: 20_000 }).toBe(true);

    // a wait and its follow-up
    await cli("send", "--bot", asker.id, "--task", askerChat, "--text", "WAIT-JOB: tell me when the build is done");
    await expect.poll(() => ran("WAIT"), { timeout: 20_000 }).toBe(true);
    await cli("wait", "--bot", asker.id, "--task", askerChat, "--timeout", "20");
    writeFileSync(waitFile, "done");
    await expect.poll(() => ran("WAIT-FOLLOW"), { timeout: 60_000 }).toBe(true);
    await expect.poll(async () => (await said(asker.id)).some((text) => text.includes("WAIT-FOLLOW: the build is done.")), { timeout: 20_000 }).toBe(true);

    // a routine's Run now
    const { routine } = await api("/api/routines", { name: "Invoices", prompt: "ROUTINE-RUN: check the invoices", botId: books.id, enabled: false,
      schedule: { type: "interval", everyMinutes: 60, anchorAt: Date.now() + 3_600_000 } });
    await api(`/api/routines/${routine.id}/run`);
    await expect.poll(async () => (await said(books.id)).some((text) => text.includes("ROUTINE: all invoices paid.")), { timeout: 30_000 }).toBe(true);

    // a webhook's run, and a webhook's post
    const hook = await api("/api/webhooks", { name: "Deploys", prompt: "HOOK-RUN: summarize the deploy", botId: books.id });
    const post = await api("/api/webhooks", { name: "Status", prompt: "", botId: books.id, delivery: "post" });
    for (const [credential, text] of [[hook.credential, "deploy 42"], [post.credential, "POST: status is green"]] as const) {
      const delivered = await fetch(credential.url, { method: "POST", headers: { authorization: `Bearer ${credential.secret}`, "content-type": "application/json" }, body: JSON.stringify({ text }) });
      expect(delivered.status).toBe(202);
    }
    await expect.poll(async () => (await said(books.id)).filter((text) => /HOOK: the deploy went out\.|POST: status is green/.test(text)).length, { timeout: 30_000 }).toBe(2);

    const after = await bots();
    evidence.push({ asker: after.find((bot) => bot.id === asker.id).tasks, books: after.find((bot) => bot.id === books.id).tasks,
      askerSaid: await said(asker.id), booksSaid: await said(books.id) });
    expect(await listed(asker.id)).toEqual([askerChat]);
    expect(await listed(books.id)).toEqual([booksChat]);
    expect(after.find((bot) => bot.id === books.id).tasks.length, "the work apart happened in hidden threads").toBeGreaterThan(1);
    expect(after.flatMap((bot) => bot.tasks).map((task: any) => task.title)).not.toContain("Ledger 1");
  } finally {
    writeFileSync(`${session.info.logPath}.one-chat.json`, JSON.stringify(evidence, null, 2));
    await session.close();
  }
}, 180_000);
