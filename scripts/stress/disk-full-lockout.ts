// The lockout a dusk cloud hit with its disk at 100%: a big package cache, an old temporary leftover and the person's own
// files filled it. Under a fake-engine fixture on a small volume (a RAM disk), every everyday action is tried at 100%:
// send, the bot's reply, a routine run, a settings change, a sign-in, a restart (a wake), then the storage report and
// its clean. Prints one JSON summary.
//   DISK_VOLUME=/Volumes/DuskFull DUSK_DISK_RESERVE_MB=4 node --experimental-strip-types scripts/stress/disk-full-lockout.ts
import { closeSync, existsSync, mkdirSync, openSync, rmSync, statfsSync, utimesSync, writeFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { launchRestartableServer } from "../../server/testing/restartable-server.ts";

process.env.FAKE_CLAUDE_TOOL_CALLS = "[]";
const volume = process.env.DISK_VOLUME;
if (!volume) throw new Error("set DISK_VOLUME to a small volume this run may fill");
const server = await launchRestartableServer({ dataDirRoot: volume });
const api = async (method: string, path: string, body?: unknown) => {
  try {
    const res = await fetch(`${server.url}${path}`, { method, headers: { origin: server.url, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) });
    return { status: res.status, ...(await res.json().catch(() => ({}))) } as Record<string, any>;
  } catch (error) { return { status: -1, error: error instanceof Error ? error.message : String(error) } as Record<string, any>; }
};
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const until = async (check: () => Promise<boolean>, ms: number) => { const end = Date.now() + ms; while (Date.now() < end) { if (await check()) return true; await sleep(250); } return false; };
const freeKb = () => { const s = statfsSync(volume); return Math.round(s.bavail * s.bsize / 1024); };
const MIB = 1024 * 1024;
const writeBytes = (path: string, bytes: number) => {
  mkdirSync(dirname(path), { recursive: true });
  const fd = openSync(path, "w"), block = Buffer.alloc(MIB, 1);
  try { for (let n = 0; n < bytes; n += MIB) writeSync(fd, block, 0, Math.min(MIB, bytes - n)); } finally { closeSync(fd); }
};
const personFiles = join(volume, "person-files.bin");
const fillToFull = () => {
  const fd = openSync(personFiles, "a");
  try { for (const size of [MIB, 64 * 1024, 4096, 512]) { const block = Buffer.alloc(size, 2); try { for (;;) writeSync(fd, block); } catch {} } } finally { closeSync(fd); }
};
const turn = async (bot: { id: string; threadId: string }, text: string) => {
  const sent = await api("POST", `/api/bots/${bot.id}/messages`, { text, threadId: bot.threadId });
  let job: Record<string, any> = {};
  await until(async () => { job = await api("GET", `/api/threads/${bot.threadId}/job?scope=turn`); return job.state !== "running"; }, 30_000);
  const page = await api("GET", `/api/threads/${bot.threadId}/messages?limit=10`);
  const tail = ((page.messages ?? []) as Array<{ role: string; kind: string; text?: string }>).filter((m) => m.kind !== "digest").slice(-2).map((m) => `${m.role}: ${String(m.text ?? "").slice(0, 120)}`);
  return { sent: sent.status, ...(sent.error ? { sendError: sent.error } : {}), replied: tail.length === 2 && tail[0] === `user: ${text}` && tail[1]!.startsWith("bot: "), tail };
};
const routineRun = async (routineId: string) => {
  const started = await api("POST", `/api/routines/${routineId}/run`);
  const runId = started.run?.id as string | undefined;
  if (!runId) return { started: started.status, error: started.error };
  let status = "timed out";
  await until(async () => {
    const run = ((await api("GET", "/api/routines?from=0")).runs as Array<{ id: string; status: string }> | undefined)?.find((one) => one.id === runId);
    if (run && !["queued", "running", "waiting"].includes(run.status)) { status = run.status; return true; }
    return false;
  }, 40_000);
  return { started: started.status, status };
};
const signIn = async () => {
  const opened = await api("POST", "/api/auth/pairing", { label: "Phone" });
  if (!opened.code) return { opened: opened.status, error: opened.error };
  const paired = await api("POST", "/api/auth/pair", { code: opened.code, label: "Phone" });
  return { opened: opened.status, paired: paired.status, signedIn: typeof paired.token === "string", ...(paired.error ? { error: paired.error } : {}) };
};
const settings = async (botId: string, name: string) => {
  const changed = await api("PATCH", `/api/bots/${botId}`, { name });
  const listed = ((await api("GET", "/api/bots?messages=0")).bots ?? []) as Array<{ id: string; name: string }>;
  return { status: changed.status, saved: listed.find((one) => one.id === botId)?.name === name, ...(changed.error ? { error: changed.error } : {}) };
};
const actions = async (bot: { id: string; threadId: string }, routineId: string, label: string) => ({
  sendAndReply: [await turn(bot, `${label}: one`), await turn(bot, `${label}: two`)],
  routine: await routineRun(routineId),
  settings: await settings(bot.id, `Full ${label}`),
  signIn: await signIn(),
  newBot: (await api("POST", "/api/bots", { name: `Another ${label}` })).status,
});

const results: Record<string, unknown> = {};
try {
  const created = await api("POST", "/api/bots", { name: "Full" });
  const bot = created.bot as { id: string; threadId: string };
  await api("PATCH", `/api/bots/${bot.id}`, { computer: "off", browser: false });
  const routine = await api("POST", "/api/routines", { name: "Morning summary", prompt: "Summarise the morning.", botId: bot.id, enabled: false, schedule: { type: "interval", everyMinutes: 60, anchorAt: Date.now() + 3_600_000 } });
  const routineId = routine.routine?.id as string;
  results.before = await actions(bot, routineId, "with room");
  const reserve = join(server.dataDir, "cache", "disk-room.reserve");
  results.reserveReady = await until(async () => existsSync(reserve), 15_000);
  // regenerable: a package-manager-sized cache and a temporary leftover from hours ago
  writeBytes(join(server.dataDir, "cache", "npm", "_cacache", "content.bin"), 12 * MIB);
  const leftover = join(server.dataDir, "tmp", "dusk-old-download", "part.bin");
  writeBytes(leftover, 6 * MIB);
  const old = new Date(Date.now() - 7 * 3_600_000);
  utimesSync(leftover, old, old);
  utimesSync(dirname(leftover), old, old);
  writeFileSync(join(server.dataDir, "my-notes.txt"), "the person's own file");
  fillToFull();
  results.freeKbWhenFull = freeKb();
  results.whenFull = await actions(bot, routineId, "disk full");
  results.storageWhenFull = await api("GET", "/api/storage");
  fillToFull();
  results.freeKbBeforeWake = freeKb();
  await server.stop(); await server.start();
  results.afterWake = { health: (await api("GET", "/api/health")).status, ...(await actions(bot, routineId, "after wake")) };
  rmSync(personFiles, { force: true });
  writeBytes(join(server.dataDir, "cache", "npm", "_cacache", "again.bin"), 8 * MIB);
  fillToFull();
  results.freeKbBeforeClean = freeKb();
  results.storageBeforeClean = await api("GET", "/api/storage");
  const cleaned = await api("POST", "/api/storage/clean");
  results.freeKbAfterClean = freeKb();
  results.clean = { status: cleaned.status, freedBytes: cleaned.freedBytes, almostFullAfter: cleaned.storage?.almostFull, items: cleaned.storage?.items };
  results.kept = { personFiles: existsSync(personFiles), notes: existsSync(join(server.dataDir, "my-notes.txt")), cacheGone: !existsSync(join(server.dataDir, "cache", "npm")), leftoverGone: !existsSync(leftover) };
  const page = await api("GET", `/api/threads/${bot.threadId}/messages?limit=200`);
  results.history = ((page.messages ?? []) as Array<{ role: string; text?: string }>).filter((m) => m.role === "user").map((m) => m.text);
} catch (error) {
  results.error = error instanceof Error ? error.stack : String(error);
} finally {
  rmSync(personFiles, { force: true });
  console.log(JSON.stringify(results, null, 2));
  console.error("log", server.logPath);
  await server.close();
}
