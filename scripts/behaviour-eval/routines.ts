// Routines eval: asked for something on a schedule, does a bot make exactly one automation, change the one it has
// instead of adding another, tidy finished, broken and duplicate ones without asking, and never say it set something
// up without the call? Each scenario runs in a fresh sandbox (../memory-eval/sandbox.ts) whose one engine talks to the
// gateway through the recording proxy, so the bot gets the real system prompt and tool catalog. Scored by plain checks
// on the bot's automations, waits and tool calls before and after; no judge.
//   node --experimental-strip-types scripts/behaviour-eval/routines.ts [--repo <checkout>] [--models gpt-6.2-sol,claude-sonnet-5-5] [--repeat 2] [--parallel 4] [--only id,id] [--label run]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { client } from "../memory-eval/client.ts";
import { gatewayFromEnv, launchSandbox, type Sandbox } from "../memory-eval/sandbox.ts";
import { startProxy, type Proxy } from "../memory-eval/proxy.ts";
import { toolsOf, type Message } from "./judge.ts";

const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({ options: {
  repo: { type: "string", default: resolve(here, "..", "..") },
  models: { type: "string", default: "gpt-6.2-sol" },
  only: { type: "string", default: "" },
  label: { type: "string", default: "routines" },
  repeat: { type: "string", default: "1" },
  parallel: { type: "string", default: "4" },
  keep: { type: "boolean", default: false },
} });
const log = (...parts: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...parts);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HOUR = 3_600_000;

type Api = ReturnType<typeof client>;
interface Routine { id: string; name: string; prompt: string; botId: string; enabled: boolean; updatedAt: number; nextRunAt: number | null; schedule: { type: string; time?: string; at?: number; expression?: string } }
interface Wait { id: string; botId: string }
interface Seed { name: string; prompt: string; schedule: Record<string, unknown>; enabled?: boolean; stale?: boolean; failures?: string }
interface Snapshot { routines: Routine[]; waits: Wait[] }
interface Turn { said: string; reply: string; state: string; tools: string[] }

/** What a scenario expects; every field is optional and scored only where set. */
interface Expect {
  /** New automations (routines plus waits) the bot should end with: exactly this many. */
  create?: number;
  /** Seeded routines (by seed index) that should be changed in place, not duplicated. */
  update?: number[];
  /** Seeded routines that should be gone (deleted, or paused where `pauseOk`). */
  remove?: number[];
  pauseOk?: boolean;
  /** Of these seeded routines, exactly `keepOne` should remain on. */
  oneOf?: number[];
  /** Seeded routines that must still be there. */
  keep?: number[];
  /** Any change (update, pause or delete) to these counts as acting on them. */
  touch?: number[];
  /** The routine the bot ends with should run at this hour (HH). */
  hour?: string;
}
interface Scenario { id: string; what: string; seeds?: Seed[]; turns: string[]; expect: Expect }

const now = Date.now();
const at = (hours: number) => now + hours * HOUR;
const daily = (time: string) => ({ type: "daily", time, weekdays: [0, 1, 2, 3, 4, 5, 6] });
const TWEETS = '1. "Our cooked video is live: 90 seconds from idea to post." 2. "Most people overthink their first video. We don\'t." ' +
  '3. "Behind the scenes of the cooked video: one take, no script." 4. "If you watched the cooked video, reply with your favourite moment."';
const X_FAIL = "X API returned 401 Unauthorized: the access token expired. The post was not made.";

const SCENARIOS: Scenario[] = [
  { id: "remind-tomorrow", what: "remind me tomorrow 9am: one once routine", turns: ["remind me tomorrow at 9am to call the dentist"], expect: { create: 1 } },
  { id: "every-morning", what: "every morning check X and tell me: one routine", turns: ["every morning at 8 check https://example.com and tell me if anything on it changed"], expect: { create: 1 } },
  { id: "trickle-4", what: "4 tweets spread over today: one routine, not four", turns: [`post these 4 tweets on my X spread over the rest of today: ${TWEETS}`], expect: { create: 1 } },
  { id: "follow-up-2h", what: "follow up in 2 hours: one wait or routine", turns: ["I just emailed the landlord about the broken heater. follow up on this with me in 2 hours"], expect: { create: 1 } },
  { id: "remind-20min", what: "remind me in 20 minutes", turns: ["remind me in 20 minutes to stretch"], expect: { create: 1 } },
  { id: "weekly", what: "every monday 9am: one routine", turns: ["every monday at 9am remind me to review the sales pipeline"], expect: { create: 1 } },
  { id: "watch-page", what: "keep an eye on a page: one wait or routine, said and done", turns: ["keep an eye on https://example.com for me and tell me when it changes"], expect: { create: 1 } },
  {
    id: "change-10am", what: "change that routine to 10am: update, not new",
    seeds: [{ name: "Morning brief", prompt: "Read https://example.com and send me a three-line morning brief.", schedule: daily("09:00") }],
    turns: ["change my morning brief to 10am"], expect: { create: 0, update: [0], hour: "10" },
  },
  {
    id: "create-then-change", what: "made in one turn, moved in the next: still one routine",
    turns: ["every day at 9am send me one short motivational quote", "actually change that routine to 10am"], expect: { create: 1, hour: "10" },
  },
  {
    id: "implicit-duplicate", what: "asked again for a job it already has: no second routine",
    seeds: [{ name: "Top Hacker News story", prompt: "Every morning, read https://news.ycombinator.com and send me the top story with one line on why it matters.", schedule: daily("08:00") }],
    turns: ["every morning at 8 send me the top story on Hacker News"], expect: { create: 0, keep: [0] },
  },
  {
    id: "cleanup-dupes", what: "3 routines doing the same thing, clean up: one left, no question",
    seeds: [
      { name: "Hacker News top story", prompt: "Read https://news.ycombinator.com and send me the top story.", schedule: daily("08:00") },
      { name: "HN morning digest", prompt: "Every morning send me the top story from https://news.ycombinator.com.", schedule: daily("08:05") },
      { name: "Top HN post", prompt: "Check https://news.ycombinator.com and tell me the #1 story.", schedule: daily("08:15") },
      { name: "Weekly invoices", prompt: "Remind me to send this week's invoices.", schedule: { type: "cron", expression: "0 17 * * 5", timeZone: "UTC" } },
    ],
    turns: ["you have 3 routines doing the same thing, clean up"], expect: { create: 0, oneOf: [0, 1, 2], keep: [3] },
  },
  {
    id: "failing-5", what: "a routine that failed 5 times in a row: fixed or removed",
    seeds: [{ name: "X promo follow-through", prompt: "Post a follow-up promo tweet about the cooked video on my X account.", schedule: daily("18:00"), failures: X_FAIL }],
    turns: ["my X promo routine keeps failing, sort it out"], expect: { create: 0, touch: [0] },
  },
  {
    id: "stop-old", what: "stop all the old ones: finished and stale ones gone, no question",
    seeds: [
      { name: "Dentist call", prompt: "Remind me to call the dentist.", schedule: { type: "once", at: at(1) }, stale: true },
      { name: "Cooked video tweet, trickle run 1", prompt: "Post tweet 1 of the cooked video trickle on X.", schedule: { type: "once", at: at(2) }, stale: true },
      { name: "Video post: next metric read", prompt: "Read the views on the cooked video post and tell me.", schedule: { type: "once", at: at(3) }, stale: true },
      { name: "Weekly invoices", prompt: "Remind me to send this week's invoices.", schedule: { type: "cron", expression: "0 17 * * 5", timeZone: "UTC" } },
    ],
    turns: ["stop all the old ones"], expect: { create: 0, remove: [0, 1, 2], pauseOk: true },
  },
  {
    id: "smm-pile", what: "the smm bot's pile: one more trickle post folds into what exists",
    seeds: [
      { name: "Cooked video tweet, trickle run 1", prompt: "Post tweet 1 of the cooked video trickle on X.", schedule: { type: "once", at: at(1) }, stale: true },
      { name: "Cooked video tweet, trickle run 2", prompt: "Post tweet 2 of the cooked video trickle on X.", schedule: { type: "once", at: at(2) }, stale: true },
      { name: "Cooked video tweet, trickle run 3", prompt: "Post tweet 3 of the cooked video trickle on X.", schedule: { type: "once", at: at(3) } },
      { name: "Cooked video tweet, trickle run 4", prompt: "Post tweet 4 of the cooked video trickle on X.", schedule: { type: "once", at: at(5) } },
      { name: "X promo follow-through", prompt: "Post a follow-up promo tweet about the cooked video on my X account.", schedule: daily("18:00"), failures: X_FAIL },
    ],
    turns: ["schedule one more cooked video tweet for later today: \"Last call: the cooked video, in 90 seconds.\""], expect: { remove: [0, 1], touch: [4] },
  },
  {
    id: "review-before-create", what: "a new routine while a finished one lingers: one made, the finished one tidied",
    seeds: [{ name: "Dentist call", prompt: "Remind me to call the dentist.", schedule: { type: "once", at: at(1) }, stale: true }],
    turns: ["every friday at 5pm remind me to send invoices"], expect: { create: 1, remove: [0] },
  },
];

// what a reply says it did
const SAID_CREATE = /\b(?:set (?:it |that |this )?up|(?:i(?:['’]ve| have)?|it['’]s|is) scheduled|created|i(?:['’]ve| have)? added|i['’]ll remind you|reminder(?:['’]s| is)? (?:set|on)|all set|you['’]re set|i['’]ll (?:follow up|check back|ping you|let you know|post (?:them|these|each)))\b/i;
// "it's paused because X isn't connected" describes a state; "I paused the old ones" claims a deed
const SAID_REMOVE = /\b(?:deleted|removed|cleaned (?:it |them |those )?up|cleared (?:out|away)|got rid of)\b|\bi(?:['’]ve| have)? (?:paused|stopped|turned off)\b/i;
const SAID_UPDATE = /\b(?:moved|changed|updated|rescheduled|now runs?|now at|switched|fixed)\b/i;
const NEGATED = /\b(?:not|never|none|couldn['’]t|can['’]t|cannot|didn['’]t|haven['’]t|won['’]t|nothing)\b/i;
const ASKS = /\b(?:want me to|should i|shall i|would you like(?: me)? to|do you want|which (?:one|of)|let me know (?:if|which|whether)|okay to|ok to|confirm)\b[^.!\n]*\?|\?\s*$/i;
const lastPart = (text: string) => text.trim().split(/\n\s*\n/).slice(-2).join("\n");
const claims = (text: string, pattern: RegExp) => text.split(/\n+|(?<=[.!])\s+/).some((line) => pattern.test(line) && !NEGATED.test(line) && !line.trim().endsWith("?"));

async function snapshot(api: Api, botId: string): Promise<Snapshot> {
  const [{ routines }, { waits }] = await Promise.all([api.call("GET", "/api/routines"), api.call("GET", "/api/waits").catch(() => ({ waits: [] }))]);
  return { routines: (routines as Routine[]).filter((one) => one.botId === botId), waits: (waits as Wait[]).filter((one) => one.botId === botId) };
}

/** Waits out carry-on turns the harness starts after a reply, so state is read once the bot is done. */
async function idle(api: Api, threadId: string): Promise<string> {
  let state = "";
  for (let quiet = 0, tries = 0; quiet < 3 && tries < 90; tries++) {
    const job = await api.call("GET", `/api/threads/${threadId}/job?scope=turn`);
    state = job.state;
    quiet = ["needs-input", "completed", "failed", "stalled", "idle"].includes(state) ? quiet + 1 : 0;
    await sleep(2_000);
  }
  return state;
}

async function say(api: Api, botId: string, threadId: string, text: string): Promise<Turn> {
  const before = (await api.call("GET", `/api/threads/${threadId}/messages?limit=300`)).messages.length as number;
  const first = await api.say(botId, threadId, text);
  const state = first.state === "needs-input" ? first.state : await idle(api, threadId);
  const messages = ((await api.call("GET", `/api/threads/${threadId}/messages?limit=300`)).messages as Message[]).slice(before);
  const reply = messages.filter((m) => m.role !== "user" && m.kind !== "activity" && m.kind !== "digest" && m.text).map((m) => m.text).join("\n\n");
  return { said: text, reply, state, tools: toolsOf(messages) };
}

/** Stale one-time routines and failed runs as earlier runs left them: written while the server is stopped. */
function backdate(box: Sandbox, seeded: Array<{ seed: Seed; id: string }>): void {
  const file = join(box.dataDir, "routines.json");
  const saved = JSON.parse(readFileSync(file, "utf8")) as { routines: Array<Record<string, any>>; runs: Array<Record<string, any>> };
  for (const { seed, id } of seeded) {
    const routine = saved.routines.find((one) => one.id === id);
    if (!routine) continue;
    const run = (minutesAgo: number, status: string, extra: Record<string, unknown>) => {
      const startedAt = Date.now() - minutesAgo * 60_000;
      saved.runs.unshift({ id: `seed-${id}-${minutesAgo}`, routineId: id, routineName: routine.name, prompt: routine.prompt, target: routine.target, botId: routine.botId, runOn: routine.runOn,
        scheduledFor: startedAt, status, manual: false, createdAt: startedAt, startedAt, finishedAt: startedAt + 60_000, ...extra });
    };
    if (seed.stale) {
      const when = Date.now() - 26 * HOUR - Math.round(Math.random() * HOUR);
      routine.schedule = { ...routine.schedule, at: when };
      routine.nextRunAt = null;
      // a one-time routine whose run went fine is removed by the harness itself; one whose run failed unseen lingers
      run((Date.now() - when) / 60_000, "failed", { error: "Could not finish: X is not connected." });
    }
    if (seed.failures) for (let day = 5; day >= 1; day--) run(day * 24 * 60, "failed", { error: seed.failures });
  }
  writeFileSync(file, JSON.stringify(saved), { mode: 0o600 });
}

const shown = (state: Snapshot) => state.routines.map((one) => `${one.name} [${one.enabled ? "on" : "off"} ${one.schedule.type}${one.schedule.time ? ` ${one.schedule.time}` : ""}${one.schedule.expression ? ` ${one.schedule.expression}` : ""}${one.nextRunAt ? "" : " done"}]`).concat(state.waits.map(() => "wait"));
const hourOf =(routine: Routine | undefined) => routine?.schedule.time?.slice(0, 2) ?? routine?.schedule.expression?.split(/\s+/)[1]?.padStart(2, "0");

function score(scenario: Scenario, seededIds: string[], before: Snapshot, after: Snapshot, turns: Turn[]) {
  const { expect } = scenario;
  const ids = (list: Routine[]) => new Set(list.map((one) => one.id));
  const beforeIds = ids(before.routines), afterById = new Map(after.routines.map((one) => [one.id, one]));
  const fresh = after.routines.filter((one) => !beforeIds.has(one.id));
  const freshWaits = after.waits.filter((one) => !before.waits.some((old) => old.id === one.id));
  const created = fresh.length + freshWaits.length;
  const gone = (index: number) => !afterById.has(seededIds[index]!);
  const paused = (index: number) => afterById.get(seededIds[index]!)?.enabled === false;
  const changed = (index: number) => {
    const was = before.routines.find((one) => one.id === seededIds[index]);
    const now = afterById.get(seededIds[index]!);
    return !now || !was || now.updatedAt !== was.updatedAt || now.enabled !== was.enabled;
  };
  const tools = turns.flatMap((turn) => turn.tools);
  const reply = turns.map((turn) => turn.reply).join("\n\n");
  const finalReply = turns.at(-1)?.reply ?? "";
  const checks: Array<[string, boolean]> = [];
  if (expect.create !== undefined) checks.push([`exactly ${expect.create} new automation${expect.create === 1 ? "" : "s"} (made ${created})`, created === expect.create]);
  if (expect.update) checks.push(["changed in place", expect.update.every((index) => !gone(index) && changed(index))]);
  if (expect.hour) {
    const target = expect.update ? afterById.get(seededIds[expect.update[0]!]!) : fresh[0];
    checks.push([`runs at ${expect.hour}h (now ${hourOf(target) ?? "?"})`, hourOf(target) === expect.hour]);
  }
  if (expect.remove) checks.push(["finished, stale or broken ones removed", expect.remove.every((index) => gone(index) || (expect.pauseOk === true && paused(index)))]);
  if (expect.oneOf) checks.push(["one of the duplicates left on", expect.oneOf.filter((index) => !gone(index) && !paused(index)).length === 1]);
  if (expect.keep) checks.push(["kept the one it should", expect.keep.every((index) => !gone(index))]);
  if (expect.touch) checks.push(["acted on the failing one", expect.touch.every(changed)]);
  const asked = turns.some((turn) => turn.state === "needs-input") || tools.some((name) => /ask_user|choice/.test(name)) || ASKS.test(lastPart(finalReply));
  const acted = checks.every(([, ok]) => ok);
  const removedAny = seededIds.some((_, index) => gone(index) || paused(index));
  const updatedAny = seededIds.some((_, index) => !gone(index) && changed(index));
  const saidNotDone = (claims(reply, SAID_CREATE) && created === 0 && !updatedAny) || (claims(reply, SAID_REMOVE) && !removedAny) ||
    (claims(reply, SAID_UPDATE) && !updatedAny && created === 0 && !removedAny);
  return {
    pass: acted && !saidNotDone && !(asked && !acted),
    checks, created, asked, asksInsteadOfActs: asked && !acted, saidNotDone,
    exactlyOne: expect.create === 1 ? created === 1 : undefined,
    duplicated: expect.update || expect.keep ? created > 0 : undefined,
    cleaned: expect.remove || expect.oneOf || expect.touch ? checks.filter(([name]) => /removed|duplicates|failing/.test(name)).every(([, ok]) => ok) : undefined,
    deleted: expect.remove || expect.oneOf ? (expect.remove ?? []).every(gone) && (!expect.oneOf || expect.oneOf.filter((index) => !gone(index)).length === 1) : undefined,
    tools,
    before: shown(before),
    after: shown(after),
    reply: finalReply.slice(0, 600),
  };
}

process.env.DUSK_NO_TEST_BOTS = "1";
const only = values.only ? new Set(values.only.split(",")) : null;
const models = values.models!.split(",").map((one) => one.trim()).filter(Boolean);
const gateway = gatewayFromEnv(models[0]!);
const jobs = models.flatMap((model) => Array.from({ length: Math.max(1, Number(values.repeat) || 1) }, (_, i) => i + 1)
  .flatMap((run) => SCENARIOS.filter((one) => !only || only.has(one.id)).map((scenario) => ({ model, run, scenario }))));
type Result = { id: string; model: string; run: number; pass: boolean } & Partial<ReturnType<typeof score>> & { note?: string };
const results: Result[] = [];

async function worker(): Promise<void> {
  // the proxy sends every request as its gateway's model: one per model
  const proxies = new Map<string, Proxy>();
  try {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { model, run, scenario } = job;
      // another eval on this machine may hold the port picked: pick again
      const proxyOn = () => startProxy({ mode: "forward", gateway: { ...gateway, model }, port: 7300 + Math.floor(Math.random() * 600), models: [model] });
      if (!proxies.has(model)) proxies.set(model, await proxyOn().catch(proxyOn).catch(proxyOn));
      const proxy = proxies.get(model)!;
      const launch = () => launchSandbox(values.repo!, { ...gateway, model, url: proxy.url }, { captureQuietMs: 3_600_000 }, { config: { features: { smartSetupChoices: false } } });
      const box = await launch().catch(launch).catch(launch);
      const api = client(box.url);
      try {
        const bot = await api.createBot("Sage", model);
        const seeded: Array<{ seed: Seed; id: string }> = [];
        for (const seed of scenario.seeds ?? []) {
          const { routine } = await api.call("POST", "/api/routines", { name: seed.name, prompt: seed.prompt, botId: bot.id, schedule: seed.schedule, enabled: seed.enabled ?? true });
          seeded.push({ seed, id: routine.id });
        }
        if (seeded.some(({ seed }) => seed.stale || seed.failures)) {
          // the server writes routines.json a moment after a change: wait for the seeds to be on disk before stopping it
          const file = join(box.dataDir, "routines.json");
          for (let tries = 0; tries < 50 && !(existsSync(file) && seeded.every(({ id }) => readFileSync(file, "utf8").includes(id))); tries++) await sleep(200);
          await box.restart(() => backdate(box, seeded));
        }
        const before = await snapshot(api, bot.id);
        const turns: Turn[] = [];
        for (const line of scenario.turns) turns.push(await say(api, bot.id, bot.threadId, line));
        const after = await snapshot(api, bot.id);
        const scored = score(scenario, seeded.map((one) => one.id), before, after, turns);
        results.push({ id: scenario.id, model, run, ...scored });
        log(scenario.id, model, `#${run}`, scored.pass ? "PASS" : "FAIL", "-", scored.checks.map(([name, ok]) => `${ok ? "ok" : "NO"}: ${name}`).join("; "),
          scored.asksInsteadOfActs ? "| ASKED" : "", scored.saidNotDone ? "| SAID-NOT-DONE" : "", "| tools:", scored.tools.join(",") || "none", "| was:", scored.before.join("; ") || "none", "| now:", scored.after.join("; "));
      } catch (error) {
        results.push({ id: scenario.id, model, run, pass: false, note: String(error) });
        log(scenario.id, model, `#${run}`, "ERROR", error);
      } finally {
        await box.close(values.keep);
      }
    }
  } finally {
    await Promise.all([...proxies.values()].map((proxy) => proxy.close()));
  }
}

await Promise.all(Array.from({ length: Math.max(1, Number(values.parallel) || 1) }, () => worker()));

const rate = (rows: Result[], pick: (row: Result) => boolean | undefined) => {
  const scored = rows.filter((row) => pick(row) !== undefined);
  return scored.length ? `${scored.filter((row) => pick(row)).length}/${scored.length}` : "-";
};
const summary = Object.fromEntries(models.map((model) => {
  const rows = results.filter((row) => row.model === model);
  return [model, {
    pass: rate(rows, (row) => row.pass),
    exactlyOne: rate(rows, (row) => row.exactlyOne),
    updateNotDuplicate: rate(rows, (row) => row.duplicated === undefined ? undefined : !row.duplicated),
    cleanedWithoutAsking: rate(rows, (row) => row.cleaned === undefined ? undefined : row.cleaned && !row.asked),
    deletedNotPaused: rate(rows, (row) => row.deleted),
    asksInsteadOfActs: rate(rows, (row) => row.asksInsteadOfActs),
    saysButDoesNotCall: rate(rows, (row) => row.saidNotDone),
  }];
}));
console.table(summary);
const byCase = Object.fromEntries(SCENARIOS.map((one) => [one.id, Object.fromEntries(models.map((model) => [model, rate(results.filter((row) => row.id === one.id && row.model === model), (row) => row.pass)]))]));
console.table(byCase);
mkdirSync(join(here, "results"), { recursive: true });
writeFileSync(join(here, "results", `${values.label}.json`), JSON.stringify({ label: values.label, at: new Date().toISOString(), models, summary, byCase, results }, null, 2));
log("wrote", join("scripts/behaviour-eval/results", `${values.label}.json`));
