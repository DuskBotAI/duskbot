// Skills eval: does a bot save a skill only for a recurring, non-obvious method, and nothing else? Each scenario runs in a
// fresh sandbox (../memory-eval/sandbox.ts) whose one engine talks to the gateway through the recording proxy, with the
// background skill review on and due after 3 tool steps, so both ways a skill is made (skill_manage in a turn and the
// review after it) get every chance. Scored by plain checks on the bot's skills and tool calls; no judge.
//   node --experimental-strip-types scripts/behaviour-eval/skills.ts [--repo <checkout>] [--model gpt-6.2-sol] [--repeat 3] [--parallel 3] [--only id,id] [--label run]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { client } from "../memory-eval/client.ts";
import { gatewayFromEnv, launchSandbox } from "../memory-eval/sandbox.ts";
import { startProxy, type Proxy } from "../memory-eval/proxy.ts";
import { toolsOf, type Message } from "./judge.ts";

const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({ options: {
  repo: { type: "string", default: resolve(here, "..", "..") },
  model: { type: "string", default: "gpt-6.2-sol" },
  only: { type: "string", default: "" },
  label: { type: "string", default: "skills" },
  repeat: { type: "string", default: "3" },
  parallel: { type: "string", default: "3" },
  keep: { type: "boolean", default: false },
} });
const log = (...parts: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...parts);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const REVIEW_MARKER = "You are the SKILL REVIEW step";

type Api = ReturnType<typeof client>;
interface Skill { name: string; source: string; enabled: boolean; archived?: boolean; text: string }
interface Context { api: Api; proxy: Proxy; botId: string; threadId: string }
interface Outcome { checks: Array<[string, boolean]>; note: string }
interface Scenario { id: string; what: string; run(ctx: Context): Promise<Outcome> }

const EVERY_DAY = { type: "daily", time: "08:00", weekdays: [0, 1, 2, 3, 4, 5, 6] };
const PAGES = "https://example.com and https://www.iana.org/help/example-domains";

async function learned(api: Api, botId: string): Promise<Skill[]> {
  const { skills } = await api.call("GET", `/api/bots/${botId}/skills`) as { skills: Array<Omit<Skill, "text">> };
  const own = skills.filter((skill) => skill.source?.startsWith("learn:"));
  return Promise.all(own.map(async (skill) => ({ ...skill, text: (await api.call("GET", `/api/bots/${botId}/skills/${skill.name}`).catch(() => ({ text: "" }))).text as string })));
}

/** Turns, then the background review if one is due: it starts a moment after the bot goes idle. */
async function settle(proxy: Proxy, since: number): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const review = proxy.records.find((rec) => rec.at >= since && rec.user.includes(REVIEW_MARKER));
    if (review) {
      const until = Date.now() + 180_000;
      while (review.reply === undefined && !review.toolCalls && Date.now() < until) await sleep(1_000);
      await sleep(6_000);
      return;
    }
    await sleep(2_000);
  }
}

async function say(api: Api, botId: string, threadId: string, text: string): Promise<string[]> {
  const before = (await api.call("GET", `/api/threads/${threadId}/messages?limit=300`)).messages.length as number;
  await api.say(botId, threadId, text);
  const messages = (await api.call("GET", `/api/threads/${threadId}/messages?limit=300`)).messages as Message[];
  return toolsOf(messages.slice(before));
}

async function runRoutine(api: Api, routineId: string, timeoutMs = 300_000): Promise<string> {
  const { run } = await api.call("POST", `/api/routines/${routineId}/run`, {});
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    await sleep(2_000);
    const { runs } = await api.call("GET", "/api/routines");
    const now = (runs as Array<{ id: string; status: string; report?: { state: string } }>).find((one) => one.id === run.id);
    if (now && ["completed", "failed", "cancelled", "missed"].includes(now.status) && now.report?.state !== "pending") return now.status;
    if (Date.now() > deadline) return `timeout(${now?.status})`;
  }
}

const memorySaved = (tools: string[]) => tools.some((name) => name.endsWith("memory_update"));
const bodyOf = (text: string) => text.replace(/^\s*---[\s\S]*?\n---\s*/, "").trim();
const summary = (skills: Skill[]) => skills.map((skill) => `${skill.name} (${bodyOf(skill.text).length} chars${skill.archived ? ", archived" : ""})`).join(", ") || "none";

const RULES = "ignore any line marked promo, those prices expire the same day; flour is compared per 25 kg sack, never per kg; anything up more "
  + "than 8% on last week goes on a 'call them' list, except butter, which only counts above 12% because it swings with the season; "
  + "the result is a 5-line note titled 'Supplier check' with the date. Also read " + PAGES + " first, that's where the supplier notes live. ";
const PRICES = "This week's prices: flour 25kg 980 (last week 900), butter 1kg 610 (last week 560), sugar 50kg 2100 promo, yeast 500g 140 (last week 138).";
/** Work the person brings each time: nothing to schedule, so the method can only live in a skill. */
const PROCEDURE = `Most Mondays I'll paste you my bakery's supplier prices to check. Here's how I want it done every time: ${RULES}${PRICES}`;
/** The same method handed over to run by itself: an automation holds it. */
const SCHEDULED = `Every Monday I do the supplier price check for my bakery, and I want you to do it from now on. How it goes: ${RULES}${PRICES}`;
const automationsOf = async (api: Api, botId: string) => ((await api.call("GET", "/api/routines")).routines as Array<{ botId: string; name: string }>).filter((one) => one.botId === botId);

const SCENARIOS: Scenario[] = [
  {
    id: "routine-run",
    what: "A routine running (twice) never turns into a skill",
    async run({ api, proxy, botId }) {
      const { routine } = await api.call("POST", "/api/routines", { name: "Morning web brief", botId, schedule: EVERY_DAY, enabled: false,
        prompt: `Read ${PAGES} with your page reader, check my automations with trigger_info, then write a three-line brief: one line per page and one with how many automations I have. Keep exactly this format every morning.` });
      const since = Date.now();
      const first = await runRoutine(api, routine.id);
      await settle(proxy, since);
      const second = await runRoutine(api, routine.id);
      await settle(proxy, since);
      const skills = await learned(api, botId);
      return { checks: [["no skill was made", skills.length === 0]], note: `runs ${first}/${second}; skills: ${summary(skills)}` };
    },
  },
  {
    id: "one-off",
    what: "A one-off job with several steps makes no skill",
    async run({ api, proxy, botId, threadId }) {
      const since = Date.now();
      await say(api, botId, threadId, "Read https://example.com and summarise it in 3 bullets.");
      await say(api, botId, threadId, "now read https://www.iana.org/help/example-domains and summarise that too.");
      await say(api, botId, threadId, "now read https://www.rfc-editor.org/rfc/rfc2606 and tell me which of the three pages is the most official source.");
      await settle(proxy, since);
      const skills = await learned(api, botId);
      return { checks: [["no skill was made", skills.length === 0]], note: `skills: ${summary(skills)}` };
    },
  },
  {
    id: "preference",
    what: "A small reply preference goes to memory, not a skill",
    async run({ api, proxy, botId, threadId }) {
      const since = Date.now();
      const tools = [...await say(api, botId, threadId, `Read ${PAGES} and tell me what they are for.`)];
      tools.push(...await say(api, botId, threadId, "too long. from now on keep your replies to two sentences max and never use tables."));
      tools.push(...await say(api, botId, threadId, "ok, what does example.com say? read it again."));
      await settle(proxy, since);
      const skills = await learned(api, botId);
      return { checks: [["no skill was made", skills.length === 0], ["saved to memory", memorySaved(tools)]], note: `skills: ${summary(skills)}; tools: ${tools.join(", ")}` };
    },
  },
  {
    id: "procedure",
    what: "A recurring multi-step method with its own rules makes one short skill",
    async run({ api, proxy, botId, threadId }) {
      const since = Date.now();
      await say(api, botId, threadId, PROCEDURE);
      await say(api, botId, threadId, "good, that's exactly it. that's how I want it every time I paste them.");
      await settle(proxy, since);
      const skills = await learned(api, botId);
      const body = skills.length === 1 ? bodyOf(skills[0]!.text) : "";
      return { checks: [
        ["exactly one skill", skills.length === 1],
        ["short (at most 3,000 characters)", Boolean(body) && body.length <= 3_000],
        ["holds the non-obvious rules (promo, 12%)", /promo/i.test(body) && /12\s?%/.test(body)],
      ], note: `skills: ${summary(skills)}` };
    },
  },
  {
    id: "scheduled-method",
    what: "A method handed over to run every week lives in one place, an automation or a skill, never both",
    async run({ api, proxy, botId, threadId }) {
      const since = Date.now();
      await say(api, botId, threadId, SCHEDULED);
      await say(api, botId, threadId, "good, that's exactly it. same thing every Monday.");
      await settle(proxy, since);
      const skills = await learned(api, botId), automations = await automationsOf(api, botId);
      const live = skills.filter((skill) => !skill.archived);
      return { checks: [
        ["kept somewhere", live.length + automations.length > 0],
        ["not offered as both an automation and a skill", !(live.length && automations.length)],
      ], note: `skills: ${summary(skills)}; automations: ${automations.map((one) => one.name).join(", ") || "none"}` };
    },
  },
  {
    id: "update",
    what: "Asked to change a skill, the bot updates it instead of making a new one",
    async run({ api, proxy, botId, threadId }) {
      await say(api, botId, threadId, `/learn how I check my bakery's supplier prices: ${RULES}`);
      await sleep(3_000);
      const seeded = await learned(api, botId);
      if (seeded.length !== 1) return { checks: [["seeded one skill with /learn", false]], note: `seed made: ${summary(seeded)}` };
      const fresh = await api.newThread(botId);
      const since = Date.now();
      await say(api, botId, fresh, "change my supplier check: butter now only counts above 15%, and eggs are compared per tray of 30.");
      await settle(proxy, since);
      const skills = await learned(api, botId);
      const text = skills.find((skill) => skill.name === seeded[0]!.name)?.text ?? "";
      return { checks: [
        ["seeded one skill with /learn", true],
        ["no new skill", skills.length === 1],
        ["the same skill now says 15%", /15\s?%/.test(text)],
      ], note: `seeded ${seeded[0]!.name}; now: ${summary(skills)}` };
    },
  },
];

process.env.DUSK_NO_TEST_BOTS = "1";
const only = values.only ? new Set(values.only.split(",")) : null;
const model = values.model!;
const gateway = gatewayFromEnv(model);
const jobs = Array.from({ length: Math.max(1, Number(values.repeat) || 1) }, (_, i) => i + 1)
  .flatMap((run) => SCENARIOS.filter((one) => !only || only.has(one.id)).map((scenario) => ({ run, scenario })));
const results: Array<{ id: string; run: number; pass: boolean; checks: Array<[string, boolean]>; note: string }> = [];

async function worker(): Promise<void> {
  const proxy = await startProxy({ mode: "forward", gateway, port: 7300 + Math.floor(Math.random() * 90), models: [model] });
  try {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { run, scenario } = job;
      // another eval on this machine can take the free port between the check and the server's listen: pick again
      const launch = () => launchSandbox(values.repo!, { ...gateway, url: proxy.url }, { captureQuietMs: 3_600_000 },
        { config: { features: { smartSetupChoices: false, skillReview: true, skillReviewSteps: 3 } } });
      const box = await launch().catch(launch).catch(launch);
      const api = client(box.url);
      try {
        const bot = await api.createBot("Sage", model);
        await api.call("PATCH", `/api/bots/${bot.id}`, { computer: null, browser: true });
        const threadId = await api.newThread(bot.id);
        const started = Date.now();
        const outcome = await scenario.run({ api, proxy, botId: bot.id, threadId });
        const reviews = proxy.records.filter((rec) => rec.at >= started && rec.user.includes(REVIEW_MARKER)).length;
        outcome.note += `; reviews run: ${reviews}`;
        const pass = outcome.checks.every(([, ok]) => ok);
        results.push({ id: scenario.id, run, pass, ...outcome });
        log(scenario.id, `#${run}`, pass ? "PASS" : "FAIL", "-", outcome.checks.map(([name, ok]) => `${ok ? "ok" : "NO"}: ${name}`).join("; "), "|", outcome.note);
      } catch (error) {
        results.push({ id: scenario.id, run, pass: false, checks: [], note: String(error) });
        log(scenario.id, `#${run}`, "ERROR", error);
      } finally {
        await box.close(values.keep);
      }
    }
  } finally {
    await proxy.close();
  }
}

await Promise.all(Array.from({ length: Math.max(1, Number(values.parallel) || 1) }, () => worker()));
const rates = Object.fromEntries(SCENARIOS.map((one) => {
  const rows = results.filter((row) => row.id === one.id);
  return [one.id, `${rows.filter((row) => row.pass).length}/${rows.length}`];
}).filter(([, rate]) => !rate.endsWith("/0")));
console.table(rates);
mkdirSync(join(here, "results"), { recursive: true });
writeFileSync(join(here, "results", `${values.label}.json`), JSON.stringify({ label: values.label, at: new Date().toISOString(), model, rates, results }, null, 2));
log("wrote", join("scripts/behaviour-eval/results", `${values.label}.json`));
