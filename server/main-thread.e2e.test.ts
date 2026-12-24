import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";

async function launch() {
  const fixture = await launchVerificationServer(process.env, undefined, undefined, undefined, { scripted: true });
  const { url, dataDir } = fixture.info;
  const api = async (method: string, path: string, body?: unknown, status = 200) => {
    const response = await fetch(`${url}${path}`, {
      method, headers: { "content-type": "application/json", origin: url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const value = await response.json() as any;
    expect(response.status, `${method} ${path}: ${JSON.stringify(value)}`).toBe(status);
    return value;
  };
  const cli = (...args: string[]) => runControlDusk([...args, "--url", url]) as Promise<any>;
  const wire = async (botId: string) => (await api("GET", "/api/bots")).bots.find((bot: any) => bot.id === botId);
  const tasks = async (botId: string) => (await wire(botId)).tasks as any[];
  const stamps = (botId: string) => Object.fromEntries((JSON.parse(readFileSync(join(dataDir, "bots.json"), "utf8")) as any[])
    .find((bot) => bot.id === botId).tasks.filter((task: any) => task.askedAt !== undefined).map((task: any) => [task.threadId, task.askedAt]));
  const thread = async (botId: string, title: string) => {
    await expect.poll(async () => (await tasks(botId)).some((task) => task.title === title), { timeout: 20_000 }).toBe(true);
    return (await tasks(botId)).find((task) => task.title === title);
  };
  const idle = (botId: string) => expect.poll(async () => (await tasks(botId)).some((task) => task.busy), { timeout: 20_000 }).toBe(false);
  const said = async (threadId: string) => ((await api("GET", `/api/threads/${threadId}/messages?limit=50`)).messages as any[])
    .map((message) => message.peerAsk ? `@${message.peerAsk.name}: ${message.text}` : message.relayed ? `relayed: ${message.text}` : message.text);
  const replied = async (botId: string, threadId: string, text: string) => {
    await expect.poll(() => said(threadId), { timeout: 20_000 }).toContain(text);
    await idle(botId);
  };
  const finished = async (find: (run: any) => boolean) => {
    await expect.poll(async () => (await api("GET", "/api/routines")).runs.find(find)?.status, { timeout: 20_000 }).toBe("completed");
    return (await api("GET", "/api/routines")).runs.find(find).threadId as string;
  };
  return { fixture, url, dataDir, api, cli, wire, tasks, stamps, thread, idle, said, replied, finished };
}

it("stamps askedAt where a person writes, never for a routine, a webhook, start_thread, a teammate's hand-off or a Slack relay", async () => {
  const { fixture, dataDir, api, cli, wire, stamps, thread, idle, said, replied, finished } = await launch();
  try {
    // One turn at a time per bot, each step settling first, so every turn meets its own scripted entry.
    await api("PUT", "/api/config", { threads: { maxConcurrentPerBot: 1 } });
    const { bot } = await cli("new-bot", "--name", "Asker");
    const { bot: teammate } = await cli("new-bot", "--name", "Teammate");
    writeFileSync(join(dataDir, "room-plan.json"), JSON.stringify({
      [bot.id]: { turns: [
        { steps: [{ tool: "start_thread", arguments: { title: "Own chat job", message: "Check it apart." }, expectError: true }], reply: "Did it here instead." },
        { steps: [{ tool: "start_thread", arguments: { title: "Side job", message: "Check the side job." } }], reply: "Opened a side job." },
        { reply: "Side job checked." },
        { reply: "Relayed line handled." },
        { reply: "Routine report." },
        { reply: "Webhook handled." },
        { reply: "Hand-off done." },
      ] },
      [teammate.id]: { turns: [
        { steps: [{ arguments: { bot_ids: [bot.id], message: "Take this over.", thread: "new", reply: "none" } }], reply: "Handed it over." },
      ] },
    }));
    const first = bot.activeTaskId as string;
    await cli("send", "--bot", bot.id, "--task", first, "--text", "Open a side job.");
    await replied(bot.id, first, "Did it here instead.");
    const asked = stamps(bot.id);
    expect(asked).toEqual({ [first]: expect.any(Number) });
    // only a room's thread opens a job on the bot
    const { channel: room } = await cli("new-channel", "--name", "Desk", "--members", bot.id);
    await cli("send-channel", "--channel", room.id, "--text", "Open a side job.");
    const side = await thread(bot.id, "Side job");
    await replied(bot.id, side.threadId, "Side job checked.");
    expect(stamps(bot.id)).toEqual(asked);
    expect(side).toMatchObject({ background: true, openedBy: { botId: bot.id, threadId: room.activeTaskId } });

    // Slack's worker relays a person's line through the guarded route.
    const { task: relayed } = await api("POST", `/api/bots/${bot.id}/tasks`, { title: "From Slack", approvalMode: "ask", select: false }, 201);
    await api("POST", `/api/bots/${bot.id}/messages/guarded`, {
      threadId: relayed.threadId, sendId: randomUUID(), text: "Sent from Slack.", expectedActiveLeafId: null,
    }, 202);
    await replied(bot.id, relayed.threadId, "Relayed line handled.");
    expect(await said(relayed.threadId)).toContain("relayed: Sent from Slack.");

    const { routine } = await api("POST", "/api/routines", {
      name: "Morning report", prompt: "Report this run's state.", botId: bot.id, enabled: false,
      schedule: { type: "interval", everyMinutes: 60, anchorAt: Date.now() + 3_600_000 },
    }, 201);
    const { run } = await api("POST", `/api/routines/${routine.id}/run`, undefined, 201);
    const routineThread = await finished((candidate) => candidate.id === run.id);
    await replied(bot.id, routineThread, "Routine report.");
    expect(run.resultsThreadId).toBe(first);

    const hook = await api("POST", "/api/webhooks", { name: "Build", prompt: "Handle the build event.", botId: bot.id, runOn: "maus" }, 201);
    const delivered = await fetch(hook.credential.url, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(delivered.status).toBe(202);
    const webhookThread = await finished((candidate) => candidate.webhookId === hook.webhook.id);
    await replied(bot.id, webhookThread, "Webhook handled.");

    await cli("send", "--bot", teammate.id, "--task", teammate.activeTaskId, "--text", "Hand this to Asker.");
    // one chat per bot: the hand-off lands in the bot's own chat, and still stamps nothing there
    await replied(bot.id, first, "Hand-off done.");
    await idle(teammate.id);
    const handed = (await api("GET", `/api/threads/${first}/messages?limit=50`)).messages as any[];
    expect(handed.some((message) => message.from?.botId === teammate.id && message.roomRequest?.phase === "request" && String(message.text).includes("Take this over."))).toBe(true);

    expect(stamps(bot.id)).toEqual(asked);
    const after = await wire(bot.id);
    expect(after.mainThreadId).toBe(first);
    expect(JSON.stringify(after)).not.toContain("askedAt");
  } finally {
    await fixture.close();
  }
}, 120_000);

it("moves no main thread for a teammate's work or results; results are news where they land", async () => {
  const { fixture, dataDir, api, cli, wire, tasks, stamps, thread, idle, said, replied } = await launch();
  try {
    await api("PUT", "/api/config", { threads: { maxConcurrentPerBot: 1 } });
    const asker = (await cli("new-bot", "--name", "Asker", "--section", "Ops")).bot;
    const teammate = (await cli("new-bot", "--name", "Teammate", "--section", "Ops")).bot;
    const chief = (await cli("new-bot", "--name", "Chief", "--section", "Ops")).bot;
    await api("PATCH", `/api/bots/${chief.id}`, { chiefOfStaff: true });
    writeFileSync(join(dataDir, "room-plan.json"), JSON.stringify({
      [asker.id]: { script: [
        { key: "open", match: ["Open a side job that asks Teammate."],
          steps: [{ tool: "start_thread", arguments: { title: "Side job", message: "Ask Teammate to check the books." } }], reply: "Opened a side job." },
        { key: "ask", match: ["Ask Teammate to check the books."], steps: [{ arguments: { bot_ids: [teammate.id], message: "BOOKS: check the books." } }], reply: "Asked Teammate." },
        { key: "review", match: ["Your downstream room requests have settled."], reply: "Side job done: the books balance." },
      ] },
      [teammate.id]: { script: [
        { key: "books", match: ["BOOKS: check the books."], reply: "The books balance." },
        { key: "crash", match: ["Reconcile the invoices."], fail: true },
      ] },
    }));

    const { channel: room } = await cli("new-channel", "--name", "Desk", "--members", asker.id, "--section", "Ops");
    await cli("send-channel", "--channel", room.id, "--text", "Open a side job that asks Teammate.");
    const side = await thread(asker.id, "Side job");
    await replied(asker.id, side.threadId, "Side job done: the books balance.");
    expect(await said(teammate.activeTaskId)).toContain("The books balance.");
    await idle(teammate.id);

    await cli("send", "--bot", teammate.id, "--task", teammate.activeTaskId, "--text", "Reconcile the invoices.");
    await idle(teammate.id);

    expect(stamps(asker.id)).toEqual({});
    expect(Object.keys(stamps(teammate.id))).toEqual([teammate.activeTaskId]);
    expect(stamps(chief.id)).toEqual({});
    expect((await wire(asker.id)).mainThreadId).toBe(asker.activeTaskId);
    expect((await wire(teammate.id)).mainThreadId).toBe(teammate.activeTaskId);
    expect((await wire(chief.id)).mainThreadId).toBe(chief.activeTaskId);
    // the job works apart, never unread itself: its result is news in the room that opened it
    expect((await tasks(asker.id)).find((task) => task.threadId === side.threadId)).toMatchObject({ background: true, unread: false });
    await expect.poll(async () => ((await api("GET", `/api/threads/${room.activeTaskId}/messages?limit=50`)).messages as any[])
      .some((line) => line.automation?.trigger === "thread" && line.automation.executionThreadId === side.threadId && line.text === "Side job done: the books balance."), { timeout: 20_000 }).toBe(true);
  } finally {
    await fixture.close();
  }
}, 120_000);

it("marks a job's review answer and a webhook post unread where they land", async () => {
  const { fixture, dataDir, api, cli, tasks, replied } = await launch();
  try {
    const asker = (await cli("new-bot", "--name", "Asker", "--section", "Ops")).bot;
    const teammate = (await cli("new-bot", "--name", "Teammate", "--section", "Ops")).bot;
    const gate = join(dataDir, "review.gate");
    writeFileSync(join(dataDir, "room-plan.json"), JSON.stringify({
      [asker.id]: { script: [
        { key: "ask", match: ["Ask Teammate to check the books."], steps: [{ arguments: { bot_ids: [teammate.id], message: "BOOKS: check the books." } }], reply: "Asked Teammate." },
        { key: "review", match: ["Your downstream room requests have settled."], gateFile: gate, reply: "Reviewed: the books balance." },
      ] },
      [teammate.id]: { script: [{ key: "books", match: ["BOOKS: check the books."], reply: "The books balance." }] },
    }));
    const unread = async (botId: string, threadId: string) => (await tasks(botId)).find((task) => task.threadId === threadId)?.unread;
    await cli("send", "--bot", asker.id, "--task", asker.activeTaskId, "--text", "Ask Teammate to check the books.");
    await expect.poll(async () => ((await api("GET", `/api/threads/${asker.activeTaskId}/messages?limit=50`)).messages as any[])
      .some((message) => message.tool?.name?.startsWith("Resumed with Teammate results")), { timeout: 20_000 }).toBe(true);
    await api("POST", `/api/bots/${asker.id}/read`, { threadId: asker.activeTaskId });
    expect(await unread(asker.id, asker.activeTaskId)).toBe(false);
    writeFileSync(gate, "open");
    await replied(asker.id, asker.activeTaskId, "Reviewed: the books balance.");
    expect(await unread(asker.id, asker.activeTaskId)).toBe(true);

    await api("POST", `/api/bots/${asker.id}/read`, { threadId: asker.activeTaskId });
    const hook = await api("POST", "/api/webhooks", { name: "Deploys", prompt: "", botId: asker.id, delivery: "post" }, 201);
    const delivered = await fetch(hook.credential.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Deploy finished." }) });
    expect(delivered.ok).toBe(true);
    // the post is kept in a hidden Updates thread, never unread itself, and lands as news in the starred chat
    await expect.poll(async () => unread(asker.id, asker.activeTaskId), { timeout: 20_000 }).toBe(true);
    expect((await tasks(asker.id)).find((task) => task.title === "Updates")).toMatchObject({ background: true, unread: false });
  } finally {
    await fixture.close();
  }
}, 120_000);

it("keeps the person's own chat main after they open and write in a thread the bot opened for itself from a room", async () => {
  const { fixture, dataDir, api, cli, wire, thread, replied } = await launch();
  try {
    await api("PUT", "/api/config", { threads: { maxConcurrentPerBot: 1 } });
    const { bot } = await cli("new-bot", "--name", "Starter");
    writeFileSync(join(dataDir, "room-plan.json"), JSON.stringify({
      [bot.id]: { turns: [
        { steps: [{ tool: "start_thread", arguments: { title: "Fix the login bug", message: "Fix the login bug." } }], reply: "Opened a new session for it." },
        { reply: "Looking into the login bug." },
        { reply: "Done with the login bug." },
        { reply: "Back in the main chat." },
      ] },
    }));
    const main = bot.activeTaskId as string;
    const { channel: room } = await cli("new-channel", "--name", "Desk", "--members", bot.id);
    await cli("send-channel", "--channel", room.id, "--text", "Open a new local session for the login bug.");
    const side = await thread(bot.id, "Fix the login bug");
    await replied(bot.id, side.threadId, "Looking into the login bug.");
    // the person opens the new session and writes in it
    await api("POST", `/api/bots/${bot.id}/tasks/${side.threadId}?messages=50`, {});
    await cli("send", "--bot", bot.id, "--task", side.threadId, "--text", "Also check the logout button.");
    await replied(bot.id, side.threadId, "Done with the login bug.");
    const after = await wire(bot.id);
    expect(after.threadId).toBe(side.threadId);
    // the bot's row still leads back to the chat the person started in
    expect(after.mainThreadId).toBe(main);
    // writing in the main chat again keeps it main
    await cli("send", "--bot", bot.id, "--task", main, "--text", "Thanks, back here.");
    await replied(bot.id, main, "Back in the main chat.");
    expect((await wire(bot.id)).mainThreadId).toBe(main);
  } finally {
    await fixture.close();
  }
}, 120_000);

it("stars a /new conversation, keeps the star where it is when the person writes elsewhere, archives an empty one left behind, and moves it only on request", async () => {
  const { fixture, dataDir, api, cli, wire, tasks, replied } = await launch();
  try {
    await api("PUT", "/api/config", { threads: { maxConcurrentPerBot: 1 } });
    const { bot } = await cli("new-bot", "--name", "Starter");
    writeFileSync(join(dataDir, "room-plan.json"), JSON.stringify({
      [bot.id]: { turns: [{ reply: "Main one." }, { reply: "Side one." }, { reply: "Main again." }] },
    }));
    const main = bot.activeTaskId as string;
    await cli("send", "--bot", bot.id, "--task", main, "--text", "Hello in main.");
    await replied(bot.id, main, "Main one.");

    // /new: a conversation beside the first one, selected and starred
    const side = (await api("POST", `/api/bots/${bot.id}/tasks`, { from: main }, 201)).task;
    expect(side.side).toBe(true);
    expect(await wire(bot.id)).toMatchObject({ threadId: side.threadId, mainThreadId: side.threadId });
    await cli("send", "--bot", bot.id, "--task", side.threadId, "--text", "Hello in the side chat.");
    await replied(bot.id, side.threadId, "Side one.");
    await cli("send", "--bot", bot.id, "--task", main, "--text", "Back in the first chat.");
    await replied(bot.id, main, "Main again.");
    expect((await wire(bot.id)).mainThreadId).toBe(side.threadId);

    // an empty /new conversation is archived once it is left, and only that
    const empty = (await api("POST", `/api/bots/${bot.id}/tasks`, { from: side.threadId }, 201)).task;
    await api("POST", `/api/bots/${bot.id}/tasks/${main}?messages=0`, {});
    const after = await tasks(bot.id);
    expect(after.find((task) => task.threadId === empty.threadId).archivedAt).toEqual(expect.any(Number));
    expect(after.find((task) => task.threadId === side.threadId).archivedAt).toBeUndefined();
    expect(after.find((task) => task.threadId === main).archivedAt).toBeUndefined();

    // the star moves when the person says so
    await api("PATCH", `/api/bots/${bot.id}`, { mainThreadChoice: side.threadId });
    expect((await wire(bot.id)).mainThreadId).toBe(side.threadId);
    await api("PATCH", `/api/bots/${bot.id}`, { mainThreadChoice: main });
    expect((await wire(bot.id)).mainThreadId).toBe(main);
  } finally {
    await fixture.close();
  }
}, 120_000);

it("deleting conversations makes another main, takes an empty /new one left behind with it, and leaves one plain chat", async () => {
  const { fixture, dataDir, api, cli, wire, tasks, replied } = await launch();
  try {
    await api("PUT", "/api/config", { threads: { maxConcurrentPerBot: 1 } });
    const { bot } = await cli("new-bot", "--name", "Deleter");
    writeFileSync(join(dataDir, "room-plan.json"), JSON.stringify({
      [bot.id]: { turns: [{ reply: "Main one." }, { reply: "Side one." }, { reply: "Side two." }, { reply: "Side again." }] },
    }));
    const main = bot.activeTaskId as string;
    await cli("send", "--bot", bot.id, "--task", main, "--text", "Hello in main.");
    await replied(bot.id, main, "Main one.");
    const first = (await api("POST", `/api/bots/${bot.id}/tasks`, { from: main }, 201)).task;
    await cli("send", "--bot", bot.id, "--task", first.threadId, "--text", "First side chat.");
    await replied(bot.id, first.threadId, "Side one.");
    const second = (await api("POST", `/api/bots/${bot.id}/tasks`, { from: first.threadId }, 201)).task;
    await cli("send", "--bot", bot.id, "--task", second.threadId, "--text", "Second side chat.");
    await replied(bot.id, second.threadId, "Side two.");
    const empty = (await api("POST", `/api/bots/${bot.id}/tasks`, { select: false }, 201)).task;
    expect(empty.side).toBe(true);
    expect(await wire(bot.id)).toMatchObject({ threadId: second.threadId, mainThreadId: second.threadId });
    await api("PATCH", `/api/bots/${bot.id}`, { mainThreadChoice: main });
    expect((await wire(bot.id)).mainThreadId).toBe(main);

    // the main chat goes: a side chat the person wrote in becomes main, and the empty one beside it is archived
    await api("DELETE", `/api/bots/${bot.id}/tasks/${main}`);
    expect((await wire(bot.id)).mainThreadId).toBe(second.threadId);
    expect((await tasks(bot.id)).find((task) => task.threadId === second.threadId).side).toBeUndefined();
    expect((await tasks(bot.id)).find((task) => task.threadId === empty.threadId).archivedAt).toEqual(expect.any(Number));

    // the promoted chat stays main after the person writes in the other side chat
    await cli("send", "--bot", bot.id, "--task", first.threadId, "--text", "Back in the first side chat.");
    await replied(bot.id, first.threadId, "Side again.");
    expect((await wire(bot.id)).mainThreadId).toBe(second.threadId);

    // the conversation on screen goes: the one left is on screen and main
    await api("DELETE", `/api/bots/${bot.id}/tasks/${second.threadId}`);
    const open = (await tasks(bot.id)).filter((task) => task.archivedAt === undefined && !task.routineRunId);
    expect(open.map((task) => task.threadId)).toEqual([first.threadId]);
    const after = await wire(bot.id);
    expect(after.threadId).toBe(first.threadId);
    expect(after.mainThreadId).toBe(first.threadId);
  } finally {
    await fixture.close();
  }
}, 120_000);
