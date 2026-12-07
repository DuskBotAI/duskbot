// My Cloud's first run asks what to bring from this computer: other agent apps' bots, and the AI tools' skills, tools and
// notes. The page learns app names and counts only. Once the person chooses, the AI tools' things come into this computer
// (the move carries them on) and the chosen apps' bots go to the page, which adds them to My Cloud: files read here, never
// their paths, and never a chat app's link, which only this computer can make again.

const SETUP_SOURCES = Object.freeze(["claudeCode", "claudeDesktop", "codex", "cursor", "gemini", "windsurf", "vscode", "openhands"]);
const BOT_SOURCES = new Set(["openclaw", "hermes", "openmausbot", "claudeCode", "gemini"]);
const FIND_ID = /^(?:bots:[a-z0-9-]{1,80}|setup:[a-zA-Z]{1,20})$/u;
const MAX_FINDS = 40;

const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const list = (value) => (Array.isArray(value) ? value.filter(record) : []);
const count = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0);
const length = (value) => (Array.isArray(value) ? value.length : 0);

/** The slug an app's bots are keyed by, as shared/bot-move.ts moveFrom names it. */
export const appKey = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "other-app";

/** The apps whose bots this computer's server found, readable ones only. */
function foundApps(look) {
  return list(look?.apps).filter((app) => typeof app.app === "string" && BOT_SOURCES.has(app.source) && list(app.bots).some((bot) => typeof bot.name === "string"));
}

/**
 * What this computer holds, one find per app, by name and count: `look` is GET /api/setup-import/bots, `detection` GET
 * /api/setup-import. A tool whose agents came in as bots (Claude Code's, Gemini CLI's) is one find with both.
 * @returns {import("./cloud-firstrun-bring.d.mts").CloudFind[]}
 */
export function findsFrom({ look, detection }) {
  const activity = record(detection?.activity) ? detection.activity : {};
  const usage = record(detection?.usage) ? detection.usage : {};
  const when = (source) => (Number.isFinite(activity[source]) && activity[source] > 0 ? activity[source] : null);
  const finds = [];
  for (const app of foundApps(look)) {
    const bots = list(app.bots);
    finds.push({
      id: `bots:${appKey(app.app)}`, app: app.app.slice(0, 80), botSource: app.source, lastUsed: when(app.source), activeDays: count(usage[app.source]),
      amount: { notes: 0, skills: bots.reduce((sum, bot) => sum + length(bot.skills), 0), tools: 0, bots: bots.length,
        memories: bots.reduce((sum, bot) => sum + length(bot.memories) + length(bot.userFacts), 0), routines: bots.reduce((sum, bot) => sum + length(bot.routines), 0) },
    });
  }
  for (const source of SETUP_SOURCES) {
    const skills = list(detection?.skills).filter((one) => one.source === source).length;
    const tools = list(detection?.tools).filter((one) => one.source === source).length;
    const notes = count(list(detection?.memory).find((one) => one.source === source)?.notes);
    if (!skills && !tools && !notes) continue;
    const same = finds.find((find) => find.botSource === source && !find.source);
    if (same) {
      Object.assign(same, { source, lastUsed: Math.max(same.lastUsed ?? 0, when(source) ?? 0) || null });
      Object.assign(same.amount, { notes, skills: same.amount.skills + skills, tools });
    } else {
      finds.push({ id: `setup:${source}`, source, lastUsed: when(source), activeDays: count(usage[source]), amount: { notes, skills, tools, bots: 0, memories: 0, routines: 0 } });
    }
  }
  return finds.slice(0, MAX_FINDS).map(({ botSource, ...find }) => ({ ...find, bots: Boolean(botSource) }));
}

/** The chosen apps' bots as the page plans their move: no folder, no unreadable file names, no chat app's link. */
export function botsFor(look, ids) {
  const keys = new Set(ids.filter((id) => id.startsWith("bots:")).map((id) => id.slice(5)));
  return foundApps(look).filter((app) => keys.has(appKey(app.app))).map((app) => ({
    source: app.source, app: app.app, where: "", channels: [], unreadable: [],
    bots: list(app.bots).filter((bot) => typeof bot.name === "string").map(({ channelRef: _link, ...bot }) => bot),
  }));
}

/** The bot the tools' notes go to: this computer's Chief of Staff, else its first bot. */
function notesBot(listed) {
  const bots = list(listed?.bots).filter((bot) => typeof bot.id === "string" && !bot.hidden);
  return (bots.find((bot) => bot.chiefOfStaff) ?? bots[0])?.id ?? null;
}

/**
 * @param {{
 *   ipcMain: { handle(channel: string, handler: (event: unknown, ...args: unknown[]) => unknown): void },
 *   cloudPage(event: unknown): boolean,
 *   localRequest(route: string, init?: RequestInit): Promise<Response>,
 *   accept(from: "prompt"): Promise<unknown>,
 *   log?(line: string): void,
 * }} deps `cloudPage`: the sender is My Cloud's own page in this app's window, never this computer's page or another
 * place's. `localRequest`: this computer's server, as its owner. `accept`: the person's yes to the move offer
 * (cloud-move-offer.mjs).
 */
export function installCloudFirstRunBring({ ipcMain, cloudPage, localRequest, accept, log = () => {} }) {
  const json = async (route, init = {}, ms = 8_000) => {
    const answer = await localRequest(route, { signal: AbortSignal.timeout(ms), ...init });
    if (!answer.ok) throw new Error(`${route} answered ${answer.status}`);
    return answer.json();
  };
  const look = async () => {
    const [bots, detection] = await Promise.all([json("/api/setup-import/bots").catch(() => null), json("/api/setup-import").catch(() => null)]);
    return { look: bots, detection };
  };
  const guarded = (channel, handler) => (event, ...args) => {
    if (!cloudPage(event)) throw new Error(`${channel} is only available on My Cloud's page in this app's window`);
    return handler(...args);
  };

  ipcMain.handle("cloud-bring:finds", guarded("cloud-bring:finds", async () => ({ finds: findsFrom(await look()) })));

  ipcMain.handle("cloud-bring:bring", guarded("cloud-bring:bring", async (choice) => {
    const asked = record(choice) && Array.isArray(choice.ids) ? choice.ids.filter((id) => typeof id === "string" && FIND_ID.test(id)).slice(0, MAX_FINDS) : [];
    const now = await look();
    const finds = findsFrom(now).filter((find) => asked.includes(find.id));
    const sources = finds.flatMap((find) => (find.source ? [find.source] : []));
    const setup = { skills: 0, tools: 0, notes: 0, failed: false };
    if (sources.length) {
      try {
        const bot = finds.some((find) => find.amount.notes > 0) ? notesBot(await json("/api/bots?messages=0").catch(() => null)) : null;
        const result = await json("/api/setup-import", { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ skills: true, tools: true, sources, ...(bot ? { memory: true, memoryBot: bot } : {}) }) }, 120_000);
        Object.assign(setup, { skills: length(result?.skills?.added), tools: length(result?.tools?.added), notes: count(result?.memory?.added),
          failed: Boolean(result?.memory?.failed || list(result?.skills?.skipped).some((one) => one.reason === "failed") || list(result?.tools?.skipped).some((one) => one.reason === "failed")) });
      } catch (error) {
        setup.failed = true;
        log(`cloud first run: the AI tools' things didn't come in (${error?.message ?? error})`);
      }
    }
    let moved = false;
    if (choice?.move === true) {
      try { await accept("prompt"); moved = true; }
      catch (error) { log(`cloud first run: the move didn't start (${error?.message ?? error})`); }
    }
    return { apps: botsFor(now.look, finds.map((find) => find.id)), setup, moved };
  }));
}
