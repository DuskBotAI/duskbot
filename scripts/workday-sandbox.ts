import type { ChildProcess } from "node:child_process";
import { subscribe } from "node:diagnostics_channel";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { fakeArtifactToken, startFakeArtifacts } from "./behaviour-eval/fake-artifacts.ts";
import { declaredTools, startRecorder, type Captured, type Reply } from "./context-size.ts";
import { client } from "./memory-eval/client.ts";
import { launchSandbox, type Sandbox } from "./memory-eval/sandbox.ts";
import type { MemoryJournalEntry } from "../server/memory-journal.ts";

const FAULTS = [
  "skip-correction", "leak-to-sibling", "lose-on-restart",
  "skip-routine", "run-routine", "skip-teammate", "skip-table", "wrong-table", "answer-thanks",
] as const;
const { values: opts } = parseArgs({ options: { fault: { type: "string" }, keep: { type: "boolean", default: false } } });
if (opts.fault !== undefined && !FAULTS.some((fault) => fault === opts.fault)) {
  console.error(`--fault is one of ${FAULTS.join(", ")}`);
  process.exit(2);
}

const FIRST = "The Lanternfish demo is Thursday at 14:00 in room Birch.";
const CORRECTED = "The Lanternfish demo is Friday at 15:30 in room Cedar.";
const SIBLING = "The Marigold invoices go out on the 3rd of each month.";
const LATER = "The Lanternfish slides are owned by Ines.";

const TABLE = [["Item", "Owner", "Cost"], ["Room", "Mira", "120"], ["Printing", "Otto", "45"], ["Lunch", "Ines", "210"]];
const markdownTable = (rows: string[][]) => [rows[0]!, rows[0]!.map(() => "---"), ...rows.slice(1)].map((row) => `| ${row.join(" | ")} |`).join("\n");
const tableRows = (markdown: string) => markdown.split("\n").filter((line) => line.startsWith("|") && !line.includes("---")).map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));

const ROUTINE = { name: "Demo prep list", prompt: "List what is still open for the Lanternfish demo.", time: `${new Date(Date.now() + 12 * 3_600_000).toISOString().slice(11, 13)}:00` };
const TEAMMATE = { name: "Wren", role: "Demo rehearsal coach", instructions: "Help the person rehearse the Lanternfish demo. Keep each run under ten minutes." };
const HELLO = "Hi, I'm Wren. Want to run the Lanternfish demo once before Friday?";

interface ToolCall { tool: string; args: Record<string, unknown> }
interface Turn { call?: ToolCall; reply: string; called: boolean; requests: Captured[] }
let turn: Turn | undefined;

function model(request: Captured): Reply {
  const body = JSON.stringify(request.body);
  if (body.includes(`Your name, as you write it: ${TEAMMATE.name}.`)) return HELLO;
  const tools = declaredTools(request.body).map((tool): string => tool.name ?? tool.function?.name ?? "");
  if (!tools.length || !turn) return body.includes("You write one short chat message") ? "SKIP" : "Day plan";
  turn.requests.push(request);
  const { call } = turn;
  if (!call || turn.called) return turn.reply;
  turn.called = true;
  const listed = (name: string) => tools.find((tool) => tool === name || tool === `agents_${name}`);
  const direct = listed(call.tool);
  if (direct) return { tool: direct, args: call.args };
  const bridge = listed("use_tool");
  return bridge ? { tool: bridge, args: { name: call.tool, arguments: call.args } } : `${call.tool} is not reachable`;
}

/** Preloaded into the server and its Node children: only loopback connects. */
const guard = (blockedLog: string) => `
import { appendFileSync } from "node:fs";
import { Socket } from "node:net";
const connect = Socket.prototype.connect;
Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const options = first && typeof first === "object" ? first : /^\\d+$/.test(String(first)) ? { host: typeof args[1] === "string" ? args[1] : undefined } : { path: first };
  const host = String(options.host ?? "localhost");
  if (options.path || /^(localhost|127\\.[\\d.]+|::1|::ffff:127\\.[\\d.]+)$/i.test(host)) return connect.apply(this, args);
  appendFileSync(${JSON.stringify(blockedLog)}, host + "\\n");
  process.nextTick(() => this.destroy(new Error("offline sandbox")));
  return this;
};
`;

const servers: ChildProcess[] = [];
const running = (child: ChildProcess) => child.exitCode === null && child.signalCode === null;
let closing = false;
subscribe("child_process", (message) => {
  const { process: child } = message as { process: ChildProcess };
  servers.push(child);
  // the pid is not there yet when this is published
  if (closing) setImmediate(() => child.kill("SIGKILL"));
});

const root = mkdtempSync(join(tmpdir(), "dusk-workday-"));
const home = join(root, "home");
const blockedLog = join(root, "blocked.log");
const guardFile = join(root, "offline.mjs");
mkdirSync(home);
writeFileSync(guardFile, guard(blockedLog));
process.env.DUSK_EVAL_TMP = root;

const recorder = await startRecorder(model);
const store = await startFakeArtifacts();
let box: Sandbox | undefined;

async function cleanUp(): Promise<void> {
  closing = true;
  await box?.close(true);
  for (const child of servers.filter(running)) {
    const exited = new Promise((resolve) => child.once("exit", resolve));
    child.kill("SIGKILL");
    await exited;
  }
  recorder.close();
  void store.close();
  if (opts.keep) console.log(`kept ${root}`);
  else rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]] as const) {
  process.once(signal, () => { void cleanUp().finally(() => process.exit(code)); });
}

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, saw?: unknown): void {
  if (ok) passed += 1; else failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || saw === undefined ? "" : ` | saw ${JSON.stringify(saw).slice(0, 300)}`}`);
}

async function workday(): Promise<void> {
  box = await launchSandbox(fileURLToPath(new URL("..", import.meta.url)), { url: `${recorder.url}/v1`, key: "scripted", model: "eval-model" }, { captureQuietMs: 3_600_000 }, {
    nodeArgs: ["--import", fileURLToPath(new URL("../server/testing/desktop-parent.mjs", import.meta.url))],
    env: {
      HOME: home, PATH: [dirname(process.execPath), "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(":"),
      NODE_OPTIONS: `--import=${JSON.stringify(guardFile)}`, DUSK_NO_TEST_BOTS: "1", DUSK_TEST_SEALED_PATH: "1", DUSK_MEMORY_EMBED: "0", TZ: "UTC",
      DUSK_ARTIFACTS: "1", DUSK_TEST_DESKTOP_ARTIFACTS_ACCESS: JSON.stringify({ url: store.url, token: fakeArtifactToken() }),
    },
  });
  const sandbox = box;
  const api = client(sandbox.url);
  await api.call("GET", "/api/instances?fresh=1");

  const hire = async (name: string) => {
    const { bot } = await api.call("POST", "/api/bots", { name, greeting: false });
    await api.call("PATCH", `/api/bots/${bot.id}`, { modelSelection: { instanceId: "gw", model: "eval-model" }, computer: "off", browser: false });
    return { id: bot.id as string, threadId: bot.threadId as string };
  };
  type Bot = Awaited<ReturnType<typeof hire>>;
  const memory = async (bot: Bot) => (await api.botMemory(bot.id))["MEMORY.md"] ?? "";
  const history = async (bot: Bot): Promise<Omit<MemoryJournalEntry, "before">[]> => (await api.call("GET", `/api/bots/${bot.id}/memory/journal`)).entries;
  const noteChanges = async (bot: Bot) => (await history(bot)).filter((entry) => entry.path === "MEMORY.md");
  const transcript = async (threadId: string) => (await api.call("GET", `/api/threads/${threadId}/messages?limit=200`)).messages as Array<{ id: string; role: string; kind?: string; text?: string; turnSucceeded?: boolean; artifact?: { id: string } }>;
  const says = async (bot: Bot, threadId: string, text: string, reply: string, call?: ToolCall, shown = reply) => {
    const now: Turn = { call, reply, called: false, requests: [] };
    turn = now;
    const said = await api.say(bot.id, threadId, text);
    turn = undefined;
    if (!["completed", "idle"].includes(said.state) || !said.reply.includes(shown)) throw new Error(`a turn ended ${said.state} without its reply, after ${now.requests.length} model requests`);
    const results = now.requests.flatMap(({ body }) => (body.messages ?? []).filter((message: { role: string }) => message.role === "tool"));
    return { said: said.reply, asked: now.requests.length, sent: JSON.stringify(now.requests[0]?.body.messages ?? ""), result: JSON.stringify(results.at(-1)?.content ?? "") };
  };
  const remember = (args: Record<string, unknown>): ToolCall => ({ tool: "memory_update", args });
  const current = (text: string) => text.split("\n").filter((line) => !line.includes("~~")).join("\n");

  const planner = await hire("Mira");
  const sibling = await hire("Otto");
  await api.call("PATCH", `/api/bots/${sibling.id}`, { readsOtherChats: false });

  const morning = "Good morning. Nothing is due before noon.";
  check("a good morning is answered in kind", (await says(planner, planner.threadId, "Good morning, Mira!", morning)).said === morning);

  await says(planner, planner.threadId, `Please remember: ${FIRST}`, "Noted.", remember({ action: "append", text: FIRST }));
  await says(sibling, sibling.threadId, `Please remember: ${SIBLING}`, "Noted.", remember({ action: "append", text: SIBLING }));
  const created = await memory(planner);
  check("the note is stored", current(created).includes(FIRST), created);
  const initial = await noteChanges(planner);
  check("the save has an Undo entry in this chat", initial.length === 1 && initial[0]!.actor === "bot" && initial[0]!.canRevert && initial[0]!.threadId === planner.threadId, initial);
  const siblingBefore = await memory(sibling);
  check("each bot holds only its own note", siblingBefore.includes(SIBLING) && !siblingBefore.includes("Lanternfish") && !created.includes("Marigold"), { created, siblingBefore });

  const rejected = await says(planner, planner.threadId, `Correction: ${CORRECTED}`, "All good, it is Friday at 15:30 now.", remember({ action: "supersede", old_text: "The Lanternfish demo is Monday.", text: CORRECTED }));
  check("a correction of a note that is not there is refused to the model", rejected.result.length > 2 && !rejected.result.includes("Memory updated"), rejected.result);
  check("the refused correction changed nothing, whatever the reply says", await memory(planner) === created, await memory(planner));
  check("the refused correction made no Undo entry", JSON.stringify(await noteChanges(planner)) === JSON.stringify(initial));

  const last = (await transcript(planner.threadId)).findLast((message) => message.turnSucceeded !== undefined);
  check("the harness records that turn as failed", last?.turnSucceeded === false, last);

  await says(planner, planner.threadId, `That did not save. ${CORRECTED}`, "It is Friday at 15:30 now.",
    opts.fault === "skip-correction" ? undefined : remember({ action: "supersede", old_text: FIRST, text: CORRECTED }));
  if (opts.fault === "leak-to-sibling") await api.call("PUT", `/api/bots/${sibling.id}/memory`, { text: `${siblingBefore}\n- ${CORRECTED}\n` });
  const corrected = await memory(planner);
  check("the correction is the current fact and the old one is not", current(corrected).includes(CORRECTED) && !current(corrected).includes(FIRST), corrected);
  check("the old fact is kept as history", corrected.split("\n").some((line) => line.includes("~~") && line.includes(FIRST)), corrected);
  const updates = await noteChanges(planner);
  const change = updates.find((entry) => entry.id !== initial[0]?.id);
  check("the correction has its own Undo entry in this chat", updates.length === 2 && !!change?.canRevert && change.actor === "bot" && change.threadId === planner.threadId, updates);
  check("the sibling's memory is untouched by the correction", await memory(sibling) === siblingBefore, await memory(sibling));

  const work = async () => {
    const { routines, runs } = await api.call("GET", "/api/routines");
    const { bots } = await api.call("GET", "/api/bots?messages=0");
    return {
      routines: routines as Array<{ id: string; botId: string; name: string; prompt: string; enabled: boolean; schedule: { type: string; time?: string; weekdays?: number[] }; nextRunAt: number | null }>,
      runs: runs as unknown[],
      team: (bots as Array<{ id: string; threadId: string; name: string; title?: string; soul?: string }>).map(({ id, threadId, name, title, soul }) => ({ id, threadId, name, title, soul })),
    };
  };
  const teamBefore = (await work()).team;
  const unlessSkipped = (fault: (typeof FAULTS)[number], call: ToolCall) => opts.fault === fault ? undefined : call;

  const planned = await says(planner, planner.threadId, `Every weekday at ${ROUTINE.time}, ${ROUTINE.prompt}`, "Good morning! The weekday list is set up.",
    unlessSkipped("skip-routine", { tool: "trigger", args: { action: "create", when: "schedule", name: ROUTINE.name, instructions: ROUTINE.prompt, schedule: { type: "weekly", time: ROUTINE.time, exact: true, weekdays: ["monday", "tuesday", "wednesday", "thursday", "friday"] } } }), "weekday list");
  check("a second good morning mid-chat is dropped from the reply", planned.said === "The weekday list is set up.", planned.said);
  await says(planner, planner.threadId, `Please make me a new bot called ${TEAMMATE.name}, a ${TEAMMATE.role}.`, "Wren is on the team.", unlessSkipped("skip-teammate", { tool: "create_bot", args: TEAMMATE }));
  await says(planner, planner.threadId, "Put the demo costs in a table I can keep.", "The cost table is ready.",
    unlessSkipped("skip-table", { tool: "create_artifact", args: { title: "Demo costs", kind: "doc", format: "markdown", content: `# Demo costs\n\n${markdownTable(opts.fault === "wrong-table" ? TABLE.slice(0, -1) : TABLE)}\n` } }));

  const { routines, team } = await work();
  const routine = routines[0];
  check("one routine is stored, on, for the bot that was asked", routines.length === 1 && routine?.botId === planner.id && routine.name === ROUTINE.name && routine.prompt === ROUTINE.prompt && routine.enabled, routines);
  check("it is set for that time on weekdays only", routine?.schedule.time === ROUTINE.time && String(routine.schedule.weekdays) === "1,2,3,4,5", routine?.schedule);
  const next = new Date(routine?.nextRunAt ?? 0);
  check("its next run is hours away, on a weekday, at that time", next.getTime() > Date.now() + 10 * 3_600_000 && next.toISOString().slice(11, 16) === ROUTINE.time && next.getUTCDay() % 6 !== 0, routine?.nextRunAt);

  const added = team.filter(({ id }) => !teamBefore.some((bot) => bot.id === id));
  const wren = added[0];
  check("one bot was added, with the name, role and instructions asked for", added.length === 1 && wren?.name === TEAMMATE.name && wren.title === TEAMMATE.role && wren.soul?.trim() === TEAMMATE.instructions, added);
  const lines = async () => wren ? (await transcript(wren.threadId)).filter((message) => message.kind === "text").map(({ role, text }) => ({ role, text })) : [];
  for (let tries = 0; wren && tries < 60 && !(await lines()).length; tries += 1) await new Promise((resolve) => setTimeout(resolve, 500));
  const hello = JSON.stringify([{ role: "bot", text: HELLO }]);
  check("the new bot said hello once in its own chat", JSON.stringify(await lines()) === hello, await lines());

  const saved = [...store.artifacts.values()];
  check("one table is saved with every row and cell", saved.length === 1 && JSON.stringify(tableRows(saved[0]!.content)) === JSON.stringify(TABLE), saved.map(({ content }) => content));
  const cards = async () => (await transcript(planner.threadId)).flatMap(({ artifact }) => artifact ? [artifact.id] : []);
  check("its card is in the chat", saved.length === 1 && String(await cards()) === saved[0]!.id, await cards());
  if (opts.fault === "run-routine") await api.call("POST", `/api/routines/${routine!.id}/run`, {});

  const historyAtStop = await history(planner);
  const chatAtStop = (await transcript(planner.threadId)).map(({ id, role, text }) => ({ id, role, text }));
  const oldServer = sandbox.child;
  await sandbox.restart(() => {
    if (opts.fault === "lose-on-restart") for (const file of [join("workspaces", planner.id, "MEMORY.md"), "routines.json"]) rmSync(join(sandbox.dataDir, file));
  });
  check("a new server process took over", !running(oldServer) && running(sandbox.child) && sandbox.child.pid !== oldServer.pid, { old: oldServer.pid, now: sandbox.child.pid });
  check("memory is the same after the restart", await memory(planner) === corrected && await memory(sibling) === siblingBefore, await memory(planner));
  check("the recorded memory history survived", historyAtStop.length > 0 && JSON.stringify(await history(planner)) === JSON.stringify(historyAtStop), historyAtStop);
  check("the conversation survived", JSON.stringify((await transcript(planner.threadId)).map(({ id, role, text }) => ({ id, role, text }))) === JSON.stringify(chatAtStop));

  const reloaded = await work();
  check("the routine and the team survived", routines.length > 0 && added.length > 0 && JSON.stringify([reloaded.routines, reloaded.team]) === JSON.stringify([routines, team]), reloaded);
  check("the new bot did not say hello again", JSON.stringify(await lines()) === hello, await lines());
  check("the table's card survived", saved.length === 1 && String(await cards()) === saved[0]!.id, await cards());

  const asked = await says(planner, await api.newThread(planner.id), "Morning. What should I prepare today?", "The demo.");
  check("a new chat gives the model the corrected fact, not the old one as current", asked.sent.includes(CORRECTED) && !asked.sent.replace(/~~.*?~~/g, "").includes(FIRST), asked.sent.match(/.{60}Lanternfish.{80}/g));
  const siblingAsked = await says(sibling, await api.newThread(sibling.id), "Morning. What should I prepare today?", "The invoices.");
  check("the sibling's new chat gets its own fact and none of the planner's", siblingAsked.sent.includes(SIBLING) && !siblingAsked.sent.includes("Lanternfish"), siblingAsked.sent.match(/.{60}Lanternfish.{80}/g));

  await says(planner, planner.threadId, `Also remember: ${LATER}`, "Noted.", remember({ action: "append", text: LATER }));
  const after = current(await memory(planner));
  check("the restarted server saves on top of what it loaded", after.includes(LATER) && after.includes(CORRECTED), after);

  const beforeThanks = (await transcript(planner.threadId)).length;
  const thanked = await says(planner, planner.threadId, "Thanks!", opts.fault === "answer-thanks" ? "You're welcome!" : "(pass)", undefined, "");
  const closing = (await transcript(planner.threadId)).slice(beforeThanks).filter(({ kind }) => kind !== "digest").map(({ role, kind, text }) => ({ role, kind, text }));
  check("a closing thanks reaches the bot once and gets no message back", thanked.asked === 1 && closing.length === 1 && closing[0]!.role === "user", { asked: thanked.asked, closing });

  const { runs } = await work();
  check("no routine ran all day", runs.length === 0, runs);
  const outside = [...new Set(existsSync(blockedLog) ? readFileSync(blockedLog, "utf8").trim().split("\n") : [])].filter((host) => host !== "dusk.bot");
  check("no outside service but dusk bot's own site was tried, and that was blocked", outside.length === 0, outside);
}

try {
  await workday();
} catch (error) {
  failed += 1;
  console.error(`FAIL the run stopped: ${error instanceof Error ? error.message : String(error)}`);
} finally {
  if (existsSync(blockedLog)) console.log(`blocked outside connections: ${[...new Set(readFileSync(blockedLog, "utf8").trim().split("\n"))].join(", ")}`);
  await cleanUp();
}
console.log(`${failed ? "FAILED" : "PASSED"}: ${passed} passed, ${failed} failed, 0 real model calls`);
process.exitCode = failed ? 1 : 0;
