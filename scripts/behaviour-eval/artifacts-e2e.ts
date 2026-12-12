// One end-to-end run of a bot making artifacts through the real artifacts service, with a real model:
//   1. a turn makes an app: a "created" card in the thread, stored as version 1, and it renders in the real shim in the
//      artifacts web app with no console errors;
//   2. a follow-up changes the same app: same id, version 2, an "updated" card, and the change shows in the frame;
//   3. a doc made from a request holds the title, headings and facts asked for.
// The dusk server is the behaviour eval's sandbox (scripts/memory-eval/sandbox.ts) with its recording proxy in front
// of the gateway; the artifacts service is apps/artifacts/server/main.ts on loopback (artifacts-e2e-service.ts).
//   node --experimental-strip-types scripts/behaviour-eval/artifacts-e2e.ts [--model gpt-6.2-sol] [--steps app,doc] [--doc-ask "..."] [--out <dir>] [--keep] [--skip-build]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { randomBytes } from "node:crypto";
import type { ChatArtifactCard } from "../../shared/artifacts.ts";
import { client } from "../memory-eval/client.ts";
import { startProxy } from "../memory-eval/proxy.ts";
import { gatewayFromEnv, launchSandbox, type Sandbox } from "../memory-eval/sandbox.ts";
import { launchBrowser, openArtifact, type Action, type FrameButton, type Opened } from "./artifacts-e2e-browser.ts";
import { buildWeb, startLocalArtifacts, type LocalArtifacts } from "./artifacts-e2e-service.ts";
import { toolsOf, type Message } from "./judge.ts";

const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({ options: {
  repo: { type: "string", default: resolve(here, "..", "..") },
  model: { type: "string", default: "gpt-6.2-sol" },
  out: { type: "string", default: join(process.env.HOME ?? "", "Desktop", "dusk-review", "2026-12-12-artifacts", "e2e") },
  keep: { type: "boolean", default: false },
  "skip-build": { type: "boolean", default: false },
  "doc-ask": { type: "string" },
  steps: { type: "string", default: "app,doc" },
} });
const repo = resolve(values.repo!), model = values.model!;
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = resolve(values.out!);
mkdirSync(out, { recursive: true });

const ASKS = {
  app: "Build me a tip calculator app: a bill amount field, tip buttons for 10%, 15% and 20%, and a big Calculate button that shows the tip and the total.",
  change: "Make the main Calculate button green and add a Reset button that clears everything.",
  doc: "Write an onboarding handbook doc for new support hires at Nimbus Bikes, titled \"Nimbus Bikes support onboarding\". Give it sections called First week, Tools and Escalation. Facts to include: shifts start at 8:30, refunds over $200 need a team lead's OK, and tickets live in Zendesk.",
};
const want = new Set(values.steps!.split(","));
const docAsk = values["doc-ask"] || ASKS.doc;
const CALCULATE: Action[] = [{ kind: "type", text: "100" }, { kind: "click", match: "15" }, { kind: "click", match: "calc" }];
const DOC_HEADINGS = ["first week", "tools", "escalation"];
const DOC_FACTS = ["8:30", "$200", "zendesk"];

type Card = ChatArtifactCard;
type Row = Message & { artifact?: Card; document?: { id?: string; title?: string } };
interface Step { name: string; pass: boolean; evidence: Record<string, unknown> }

const log = (...parts: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...parts);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const steps: Step[] = [];
const record = (name: string, pass: boolean, evidence: Record<string, unknown>) => {
  steps.push({ name, pass, evidence });
  console.log(`${pass ? "PASS" : evidence.gatewayFailed ? "ERROR(gateway)" : "FAIL"} ${name} ${JSON.stringify(evidence)}`);
};

function rgb(value: string): [number, number, number] | null {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
const greenish = (button: FrameButton) => [button.bg, button.bgImage].some((value) => {
  const c = rgb(value);
  return !!c && c[1] >= 100 && c[1] > c[0] * 1.2 && c[1] > c[2] * 1.1;
});
const shown = (opened: Opened) => ({
  renderedMs: opened.notes.find((note) => note.t === "rendered")?.ms ?? null,
  shimErrors: opened.notes.filter((note) => note.t === "error").map((note) => note.message),
  consoleErrors: opened.errors.length,
  consoleErrorsAfterActions: opened.errorsAfterActions.length,
  consoleErrorLines: [...opened.errors, ...opened.errorsAfterActions].slice(0, 8),
  knownCspNotices: opened.knownNoise.length,
  frameText: opened.frame?.text.slice(0, 200) ?? null,
  buttons: opened.frame?.buttons.map((b) => b.text) ?? [],
  actions: opened.actions,
  textAfterActions: opened.after?.text.slice(0, 200) ?? null,
  screenshots: [opened.screenshot, ...(opened.after ? [opened.screenshot.replace(/\.png$/, "-after.png")] : [])],
});
/** 15% of 100: the tip and the total the frame must show */
const calculated = (state: Opened["after"]) => !!state && /\b15(?:\.00)?\b/.test(state.text) && /\b115(?:\.00)?\b/.test(state.text);
const ranClean = (opened: Opened) => opened.notes.some((note) => note.t === "rendered") && !opened.notes.some((note) => note.t === "error")
  && opened.errors.length === 0 && opened.errorsAfterActions.length === 0 && !!opened.frame && (opened.frame.text.length > 0 || opened.frame.buttons.length > 0);

async function waitIdle(api: ReturnType<typeof client>, threadId: string, timeoutMs: number): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  await sleep(400);
  for (;;) {
    const job = await api.call("GET", `/api/threads/${threadId}/job?scope=turn`);
    if (["needs-input", "completed", "failed", "stalled", "idle"].includes(job.state)) return job.state;
    if (Date.now() > deadline) return `timeout(${job.state})`;
    await sleep(500);
  }
}

/** what the harness shows when the gateway failed the turn: says nothing about artifacts */
const GATEWAY_FAILED = /didn't hear back|upstream HTTP|had a problem on its side/;
const GATEWAY_RETRIES = 2;

/** One ask. A turn the gateway failed with nothing made is asked again, as the person would, up to GATEWAY_RETRIES times. */
async function turn(api: ReturnType<typeof client>, botId: string, threadId: string, text: string) {
  const before = (await api.call("GET", `/api/threads/${threadId}/messages?limit=200`)).messages.length as number;
  for (let attempt = 0; ; attempt++) {
    await api.call("POST", `/api/bots/${botId}/messages`, { text, threadId });
    const state = await waitIdle(api, threadId, 300_000);
    const rows = ((await api.call("GET", `/api/threads/${threadId}/messages?limit=200`)).messages as Row[]).slice(before);
    const cards = rows.filter((m) => m.artifact).map((m) => m.artifact!), tools = toolsOf(rows);
    const reply = rows.filter((m) => m.role === "bot" && m.kind === "text" && m.text).map((m) => m.text!).join("\n").slice(0, 400);
    const gatewayFailed = tools.some((name) => GATEWAY_FAILED.test(name)) && !cards.length && !rows.some((m) => m.document);
    log(`turn ended ${state}; tools: ${tools.join(", ") || "none"}; ${cards.length} card(s)${gatewayFailed ? "; the gateway failed it" : ""}`);
    if (!gatewayFailed || attempt >= GATEWAY_RETRIES) return { state, rows, cards, reply, tools, gatewayFailed, asked: attempt + 1 };
    await sleep(20_000);
  }
}

process.env.DUSK_NO_TEST_BOTS = "1";
const accountId = `e2e-${randomBytes(5).toString("hex")}`;
let service: LocalArtifacts | null = null, box: Sandbox | null = null;
let proxy: Awaited<ReturnType<typeof startProxy>> | null = null;
let browser: Awaited<ReturnType<typeof launchBrowser>> | null = null;
const cleanup = async () => {
  await browser?.close().catch(() => {});
  await box?.close(values.keep).catch(() => {});
  await proxy?.close().catch(() => {});
  await service?.close(values.keep).catch(() => {});
};
process.once("SIGINT", () => void cleanup().finally(() => process.exit(130)));

try {
  if (!values["skip-build"]) { log("building the artifacts web app"); buildWeb(repo); }
  service = await startLocalArtifacts(repo);
  await service.signIn(accountId);
  const token = service.token(accountId);
  log(`artifacts service ${service.publicUrl} (Node reaches it at ${service.url}), account ${accountId}`);

  const gateway = gatewayFromEnv(model);
  for (let attempt = 0; !proxy; attempt++) {
    try { proxy = await startProxy({ mode: "forward", gateway, port: 7300 + Math.floor(Math.random() * 90), models: [model] }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE" || attempt >= 20) throw error; }
  }
  box = await launchSandbox(repo, { ...gateway, url: proxy.url }, { captureQuietMs: 3_600_000 }, {
    nodeArgs: ["--import", join(here, "fake-artifacts-access.mjs")],
    env: { DUSK_ARTIFACTS: "1", DUSK_EVAL_FAKE_ARTIFACTS: service.url, DUSK_EVAL_FAKE_ARTIFACTS_TOKEN: token, DUSK_EVAL_REPO: repo },
  });
  log(`dusk server ${box.url} (log ${box.logPath}), model ${model} through ${proxy.url}`);
  const api = client(box.url);
  const bot = await api.createBot("Sage", model);
  browser = await launchBrowser();

  if (want.has("app")) {
    // 1. make an app
    const first = await turn(api, bot.id, bot.threadId, ASKS.app);
    const created = first.cards.find((card) => card.change === "created" && card.kind === "app");
    const stored1 = created ? await service.read(token, created.id) : null;
    record("1a app created", !!created && created.version === 1 && stored1?.status === 200 && stored1.body.version === 1 && stored1.body.artifact?.head === 1 && !!stored1.body.content,
      { state: first.state, asked: first.asked, gatewayFailed: first.gatewayFailed, tools: first.tools, card: created ?? first.cards, storedVersion: stored1?.body.version ?? null, storedHead: stored1?.body.artifact?.head ?? null,
        storedFormat: stored1?.body.artifact?.format ?? null, storedBytes: stored1?.body.content?.length ?? 0, reply: first.reply });
    if (created) {
      const opened = await openArtifact(browser, { publicUrl: service.publicUrl, accountId, artifactUrl: created.url, screenshot: join(out, `${stamp}-1-app-v1.png`), actions: CALCULATE });
      const usesForm = /<form\b/i.test(stored1?.body.content ?? "");
      record("1b app opens and runs", ranClean(opened) && calculated(opened.after), { url: created.url, ...shown(opened), calculated: calculated(opened.after), usesForm });
    } else record("1b app opens and runs", false, { why: "no created app card" });

    // 2. change the same app
    if (created) {
      const second = await turn(api, bot.id, bot.threadId, ASKS.change);
      const updated = second.cards.find((card) => card.change === "updated");
      const stored2 = await service.read(token, created.id);
      const mine = await service.list(token);
      record("2a same app updated", !!updated && updated.id === created.id && updated.version === 2 && stored2.body.version === 2 && stored2.body.artifact?.head === 2
        && !second.cards.some((card) => card.change === "created") && mine.length === 1,
      { state: second.state, asked: second.asked, gatewayFailed: second.gatewayFailed, tools: second.tools, card: updated ?? second.cards, sameId: updated?.id === created.id, storedVersion: stored2.body.version ?? null,
        artifactsOnAccount: mine.map((a) => `${a.id} ${a.kind} v${a.head}`), reply: second.reply });
      const opened = await openArtifact(browser, { publicUrl: service.publicUrl, accountId, artifactUrl: created.url, screenshot: join(out, `${stamp}-2-app-v2.png`),
        actions: [...CALCULATE, { kind: "click", match: "reset|clear" }] });
      const resetCleared = !!opened.after && !/\b115(?:\.00)?\b/.test(opened.after.text);
      const reset = opened.frame?.buttons.find((b) => /reset|clear/i.test(b.text));
      const green = opened.frame?.buttons.find((b) => /calc/i.test(b.text) && greenish(b)) ?? opened.frame?.buttons.find(greenish);
      const calcOnly = await openArtifact(browser, { publicUrl: service.publicUrl, accountId, artifactUrl: created.url, screenshot: join(out, `${stamp}-2-app-v2-calculated.png`), actions: CALCULATE });
      record("2b change shows in the frame", ranClean(opened) && ranClean(calcOnly) && !!reset && !!green && calculated(calcOnly.after) && resetCleared,
        { ...shown(opened), resetButton: reset?.text ?? null, greenButton: green ? `${green.text} ${green.bg}` : null, calculated: calculated(calcOnly.after),
          calculatedText: calcOnly.after?.text.slice(0, 200) ?? null, resetCleared, calcRunErrors: [...calcOnly.errors, ...calcOnly.errorsAfterActions].slice(0, 4) });
    } else {
      record("2a same app updated", false, { why: "step 1 made no app" });
      record("2b change shows in the frame", false, { why: "step 1 made no app" });
    }

  }
  if (want.has("doc")) {
    // 3. a doc, in a chat of its own so it is not taken as a change to the app
    const docThread = await api.newThread(bot.id);
    const third = await turn(api, bot.id, docThread, docAsk);
    const docCard = third.cards.find((card) => card.change === "created" && card.kind === "doc");
    const stored3 = docCard ? await service.read(token, docCard.id) : null;
    const text = String(stored3?.body.content ?? ""), lower = text.toLowerCase();
    const headings = text.split("\n").filter((line) => /^#{1,6}\s/.test(line)).map((line) => line.replace(/^#+\s*/, "").trim());
    const missingHeadings = DOC_HEADINGS.filter((want) => !headings.some((h) => h.toLowerCase().includes(want)));
    const missingFacts = DOC_FACTS.filter((fact) => !lower.includes(fact));
    const title = stored3?.body.artifact?.title ?? "";
    const titled = /nimbus bikes support onboarding/i.test(title);
    record("3 doc made with the facts", !!docCard && stored3?.status === 200 && titled && !missingHeadings.length && !missingFacts.length,
      { ask: docAsk, state: third.state, asked: third.asked, gatewayFailed: third.gatewayFailed, tools: third.tools, card: docCard ?? third.cards,
        ...(docCard ? {} : { madeInstead: third.rows.filter((m) => m.document).map((m) => ({ document: m.document })) }), storedTitle: title, storedVersion: stored3?.body.version ?? null, storedFormat: stored3?.body.artifact?.format ?? null,
        headings, missingHeadings, missingFacts, excerpt: text.slice(0, 600), reply: third.reply });
    if (docCard) {
      const opened = await openArtifact(browser, { publicUrl: service.publicUrl, accountId, artifactUrl: docCard.url, screenshot: join(out, `${stamp}-3-doc.png`), waitMs: 4_000 });
      log(`doc page screenshot ${opened.screenshot}; ${opened.errors.length} console error(s)${opened.errors.length ? `: ${opened.errors.slice(0, 3).join(" | ")}` : ""}`);
    }

  }
  const totals = proxy.totals();
  log("gateway calls", JSON.stringify(totals));
  const file = join(out, `${stamp}-result.json`);
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), model, repo, artifacts: service.publicUrl, account: accountId, gateway: totals, steps }, null, 2));
  log("wrote", file);
} catch (error) {
  record("run", false, { error: (error as Error).message, serviceLog: service?.logPath ?? null, serverLog: box?.logPath ?? null });
} finally {
  await cleanup();
}
const failed = steps.filter((step) => !step.pass);
console.log(`${failed.length ? "FAIL" : "PASS"} artifacts e2e: ${steps.length - failed.length}/${steps.length} steps`);
process.exit(failed.length ? 1 : 0);
