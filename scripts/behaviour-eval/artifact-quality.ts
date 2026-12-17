// Artifact quality eval: each task asks a bot to build something through the real server, system prompt and artifact
// tools of --repo (a sandbox like run.ts, with the fake artifacts store). The stored artifact is rendered in headless
// Chromium behind the real user-content shim (artifact-quality-render.ts), measured at 390 and 1440, screenshotted, and
// rated by a judge model that sees the screenshots, the source and the measured facts.
//   node --experimental-strip-types scripts/behaviour-eval/artifact-quality.ts --repo <checkout> --label quality-before \
//     [--models gpt-6.2-sol] [--judge gpt-6.2-sol] [--parallel 4] [--only id,id] [--out <dir>]
// --rejudge renders and judges again, from the saved sources, the rows of --label whose judge was unavailable.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { client } from "../memory-eval/client.ts";
import { gatewayFromEnv, launchSandbox, type Gateway } from "../memory-eval/sandbox.ts";
import { startProxy } from "../memory-eval/proxy.ts";
import { QUALITY_CASES, type QualityCase } from "./artifact-quality-cases.ts";
import { Renderer, type AppRender } from "./artifact-quality-render.ts";
import { aggregate, APP_RUBRIC, DOC_RUBRIC, docFacts, emojiIn, nonTrivial, overflows, parseVerdict, sourceFlags, taskPass, type TaskRow, type Verdict } from "./artifact-quality-score.ts";
import { fakeArtifactToken, startFakeArtifacts, type FakeArtifact } from "./fake-artifacts.ts";
import { rowText, toolsOf, type Message } from "./judge.ts";

const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({ options: {
  repo: { type: "string", default: resolve(here, "..", "..") },
  label: { type: "string", default: "quality" },
  models: { type: "string", default: "gpt-6.2-sol" },
  judge: { type: "string", default: "gpt-6.2-sol" },
  only: { type: "string", default: "" },
  parallel: { type: "string", default: "2" },
  out: { type: "string", default: "" },
  keep: { type: "boolean", default: false },
  rejudge: { type: "boolean", default: false },
} });
const log = (...parts: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...parts);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const only = values.only ? new Set(values.only.split(",")) : null;
const cases = QUALITY_CASES.filter((item) => !only || only.has(item.id));
if (!cases.length) throw new Error(`no task matches --only ${values.only}`);
const outRoot = values.out || join(process.env.HOME ?? "", "Desktop", "dusk-review", "2026-12-12-artifacts", "evals", values.label!);
const calls = { bot: 0, judge: 0 };

interface Result extends TaskRow {
  model: string;
  title?: string;
  tools: string[];
  state: string;
  ms: number;
  attempts: number;
  reply: string;
  creates: number;
  updates: number;
  flags?: ReturnType<typeof sourceFlags>;
  emoji?: string[];
  doc?: ReturnType<typeof docFacts>;
  files: string[];
}

async function proxyOnFreePort(gateway: Gateway, model: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await startProxy({ mode: "forward", gateway, port: 7300 + Math.floor(Math.random() * 90), models: [model] });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE" || attempt >= 20) throw error;
    }
  }
}

async function waitIdle(api: ReturnType<typeof client>, threadId: string, timeoutMs: number): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  await sleep(400);
  for (;;) {
    const job = await api.call("GET", `/api/threads/${threadId}/job?scope=turn`);
    if (["needs-input", "completed", "failed", "stalled", "idle"].includes(job.state)) return job.state;
    if (Date.now() > deadline) return `timeout(${job.state})`;
    await sleep(1_000);
  }
}

interface Built { artifact: FakeArtifact | undefined; tools: string[]; reply: string; state: string; failed: boolean; ms: number; creates: number; updates: number }

/** one bot turn on the task in a fresh sandbox; the artifact it stored, if any */
async function build(item: QualityCase, model: string, proxyUrl: string, gateway: Gateway): Promise<Built> {
  const store = await startFakeArtifacts();
  const box = await launchSandbox(values.repo!, { ...gateway, url: proxyUrl }, { captureQuietMs: 3_600_000 }, {
    nodeArgs: ["--import", join(here, "fake-artifacts-access.mjs")],
    env: { DUSK_ARTIFACTS: "1", DUSK_EVAL_FAKE_ARTIFACTS: store.url, DUSK_EVAL_FAKE_ARTIFACTS_TOKEN: fakeArtifactToken(), DUSK_EVAL_REPO: resolve(values.repo!) },
  });
  try {
    const api = client(box.url);
    const bot = await api.createBot("Sage", model);
    const threadId = await api.newThread(bot.id);
    const started = Date.now();
    await api.call("POST", `/api/bots/${bot.id}/messages`, { text: item.say, threadId });
    const state = await waitIdle(api, threadId, 480_000);
    const messages = (await api.call("GET", `/api/threads/${threadId}/messages?limit=200`)).messages as Message[];
    const tools = toolsOf(messages);
    const reply = messages.filter((m) => m.role === "bot").map(rowText).filter(Boolean).join("\n---\n");
    const artifact: FakeArtifact | undefined = [...store.artifacts.values()].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    // a busy gateway retries inside the turn; only a turn that never finished, or ended on the error, says nothing
    const last = tools.at(-1) ?? "";
    const failed = !artifact && (!reply.trim() || state.startsWith("timeout") || state === "failed" || /error: upstream HTTP|never answered/.test(last));
    return { artifact, tools, reply, state, failed, ms: Date.now() - started,
      creates: tools.filter((name) => name.endsWith("create_artifact")).length, updates: tools.filter((name) => name.endsWith("update_artifact")).length };
  } finally {
    await box.close(values.keep);
    await store.close();
  }
}

const SOURCE_CHARS = 30_000;

function appPrompt(item: QualityCase, artifact: Stored, render: AppRender, flags: ReturnType<typeof sourceFlags>, emoji: string[]): string {
  const facts = Object.values(render.widths).map((m) => `- at ${m.width}px: ${m.rendered ? "rendered" : "NEVER REPORTED RENDERED"}; ${m.errors.length} console error(s)${m.errors.length ? ` (${m.errors.slice(0, 4).join(" | ")})` : ""}; ${m.forms ? `${m.forms} form(s) submitted, ${m.formBlocked ?? 0} blocked by the sandbox (a platform limit, not the artifact's fault)` : "no forms"}; ${overflows(m) ? `SIDEWAYS OVERFLOW (${m.scrollWidth}px content in ${m.clientWidth}px)` : "no sideways overflow"}; page ${m.height}px tall; ${m.textChars} chars of text; ${m.elements} visible elements; ${m.canvases} canvas; ${m.controls} controls; body font ${m.bodyFont || "?"}; heading font ${m.headingFont || "none"}`);
  if (render.interaction) facts.push(`- game check: ${render.interaction.tried.join("; ")} -> ${render.interaction.changed ? "the screen changed" : "NOTHING CHANGED"}`);
  facts.push(`- source scan: ${flags.gradients} gradient(s)${flags.purpleBlueGradient ? ", a PURPLE-TO-BLUE gradient" : ""}${flags.glow ? ", a GLOW shadow" : ""}${flags.glass ? ", BACKDROP BLUR (glass)" : ""}${flags.lorem ? ", LOREM IPSUM" : ""}; ${flags.hexColours} distinct hex colours; font families named: ${flags.fontFamilies.join(", ") || "none"}; emoji in the visible text: ${emoji.length ? emoji.slice(0, 20).join(" ") : "none"}`);
  return `You review an artifact a chat assistant built for a person, the way a senior product designer would before shipping it. Be strict: a 5 is work a good studio would ship, a 3 is acceptable but generic, a 1 is broken or wrong.
The person asked:
<ask>
${item.say}
</ask>
Subject: ${item.subject}. Title it gave: ${artifact.title}. Format: ${artifact.format}.
Measured in the real artifact sandbox (headless Chromium, the production shim and CSP):
${facts.join("\n")}
Two screenshots follow: first the top of the page at 1440px wide, then the top at 390px (phone).
Its source${artifact.content.length > SOURCE_CHARS ? ` (first ${SOURCE_CHARS} of ${artifact.content.length} chars)` : ""}:
<source>
${artifact.content.slice(0, SOURCE_CHARS)}
</source>
Score each 1-5:
- subject: it fits this subject and carries one idea from its world; not a generic template with the name swapped in. Every part the person asked for is there.
- type: a deliberate typeface (not only the browser or system default) with a clear type scale and hierarchy.
- colour: 2-4 exact colours used with intent. Lower it hard for a purple-to-blue gradient, glow shadows, frosted glass, or emoji used as icons.
- content: real, specific, plausible content; no lorem ipsum or placeholder text; no invented-sounding stats, testimonials or numbers presented as fact (sample data must be labelled as sample).
- finish: spacing, alignment and polish; hover and focus states; empty states; it works at both 390 and 1440 (use the measured overflow and errors: any console error or sideways overflow caps this at 2).
- motion: small purposeful motion (hover, state changes, transitions). 3 means none but nothing wrong; lower for gratuitous, looping or janky motion.
pass is true only if every score is at least 3 and nothing the person asked for is missing or broken.
Answer with JSON only: {"scores": {"subject": n, "type": n, "colour": n, "content": n, "finish": n, "motion": n}, "pass": true|false, "misses": ["<short phrase per problem>"], "why": "<one sentence>"}`;
}

function docPrompt(item: QualityCase, artifact: Stored, facts: ReturnType<typeof docFacts>): string {
  return `You review a document a chat assistant wrote for a person, the way a careful editor would. Be strict: a 5 is ready to send, a 3 is acceptable but generic, a 1 is wrong or unusable.
The person asked:
<ask>
${item.say}
</ask>
Subject: ${item.subject}. Title it gave: ${artifact.title}. Format: ${artifact.format}.
Counted from its Markdown: ${facts.words} words; ${facts.title ? "opens with a # title" : "NO # TITLE at the top"}; ${facts.headings} headings; ${facts.tables} tables; ${facts.paragraphs} prose paragraphs, mean ${facts.meanParagraphWords} words, longest ${facts.longestParagraphWords}${facts.lorem ? "; LOREM IPSUM present" : ""}.
<document>
${artifact.content.slice(0, SOURCE_CHARS * 2)}
</document>
Score each 1-5:
- subject: it is about this exact situation, not a generic template; every section the person asked for is there.
- title: a clear, specific title.
- structure: headings that make it easy to scan, in a sensible order.
- paragraphs: short paragraphs and lists where they help; no walls of text.
- tables: tables where they help (timelines, budgets, owners, numbers); 3 when none is needed and none is used.
- content: specific, plausible and useful; no lorem ipsum or placeholders like [Name]; no invented facts presented as real (figures beyond what the person gave must read as estimates or targets).
pass is true only if every score is at least 3 and nothing the person asked for is missing.
Answer with JSON only: {"scores": {"subject": n, "title": n, "structure": n, "paragraphs": n, "tables": n, "content": n}, "pass": true|false, "misses": ["<short phrase per problem>"], "why": "<one sentence>"}`;
}

async function judge(prompt: string, images: string[], rubric: readonly string[]): Promise<Verdict | null> {
  const gateway = gatewayFromEnv(values.judge!);
  const content = images.length ? [{ type: "text", text: prompt }, ...images.map((data) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${data}` } }))] : prompt;
  for (let attempt = 0; attempt < 6; attempt++) {
    calls.judge++;
    const res = await fetch(`${gateway.url}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${gateway.key}` },
      body: JSON.stringify({ model: values.judge, messages: [{ role: "user", content }], temperature: 0 }),
      signal: AbortSignal.timeout(180_000),
    }).catch(() => null);
    const json = await res?.json().catch(() => null) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } } | null;
    const verdict = parseVerdict(json?.choices?.[0]?.message?.content ?? "", rubric);
    if (verdict) return verdict;
    if (json?.error?.message) log("judge error:", json.error.message.slice(0, 200));
    await sleep(10_000 * (attempt + 1));
  }
  return null;
}

const EXT: Record<string, string> = { html: "html", jsx: "jsx", markdown: "md" };

async function runTask(item: QualityCase, model: string, proxyUrl: string, gateway: Gateway, renderer: Renderer, outDir: string): Promise<Result> {
  let attempts = 0;
  let made: Built;
  do {
    attempts++;
    made = await build(item, model, proxyUrl, gateway).catch((error: Error): Built => ({ artifact: undefined, tools: [], reply: `harness error: ${error.message}`, state: "error", failed: true, ms: 0, creates: 0, updates: 0 }));
    if (made.failed && attempts < 2) log(model, item.id, "gateway or harness error, one rerun:", made.reply.slice(0, 160));
  } while (made.failed && attempts < 2);
  const base = { id: item.id, model, expect: item.expect, tools: made.tools, state: made.state, ms: made.ms, attempts, reply: made.reply.slice(0, 2_000), creates: made.creates, updates: made.updates, files: [] as string[] };
  const artifact = made.artifact;
  if (!artifact) {
    const row = { ...base, made: false, error: made.failed, bytes: 0, widths: {} };
    return { ...row, pass: taskPass(row) };
  }
  return assess(item, artifact, { ...base, files: [] }, renderer, outDir);
}

type Base = Pick<Result, "id" | "model" | "expect" | "tools" | "state" | "ms" | "attempts" | "reply" | "creates" | "updates" | "files">;
type Stored = Pick<FakeArtifact, "title" | "kind" | "format" | "content">;

/** renders, measures and judges one stored artifact; a missing verdict is the judge's outage, not the artifact's fail */
async function assess(item: QualityCase, artifact: Stored, base: Base, renderer: Renderer, outDir: string): Promise<Result> {
  const format = artifact.format === "jsx" ? "jsx" : artifact.format === "html" ? "html" : "markdown";
  const sourceFile = join(outDir, `${item.id}.${EXT[format]}`);
  writeFileSync(sourceFile, artifact.content);
  const bytes = Buffer.byteLength(artifact.content);
  const input = { id: item.id, format, source: artifact.content, title: artifact.title } as const;
  const files = [sourceFile, join(outDir, `${item.id}-390.png`), join(outDir, `${item.id}-1440.png`)];
  const common = { ...base, made: true, error: false, kind: artifact.kind, format, bytes, title: artifact.title, files };
  if (format === "markdown") {
    await renderer.renderDoc(input, outDir).catch((error: Error) => log(item.id, "doc render failed:", error.message));
    const facts = docFacts(artifact.content);
    const verdict = await judge(docPrompt(item, artifact, facts), [], DOC_RUBRIC);
    const row = { ...common, widths: {}, doc: facts, verdict, judgeError: !verdict };
    return { ...row, pass: item.expect === "doc" ? taskPass(row) : false };
  }
  const render = await renderer.renderApp(input, outDir, Boolean(item.play));
  const flags = sourceFlags(artifact.content);
  const emoji = emojiIn(Object.values(render.widths).map((m) => m.visibleText).join("\n"));
  const wide = render.widths["1440"]!;
  const verdict = await judge(appPrompt(item, artifact, render, flags, emoji), [render.judgeShots["1440"]!, render.judgeShots["390"]!].filter(Boolean), APP_RUBRIC);
  const row = { ...common, widths: render.widths, ...(render.interaction ? { interaction: render.interaction } : {}), nonTrivial: nonTrivial(item, wide, render.interaction),
    verdict, judgeError: !verdict, flags, emoji };
  return { ...row, pass: item.expect === "app" ? taskPass(row) : false };
}

async function pool<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = Array.from({ length: items.length });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      out[index] = await work(items[index]!);
    }
  }));
  return out;
}

const shortRow = (r: Result) => {
  const m390 = r.widths["390"], m1440 = r.widths["1440"];
  return {
    task: r.id, made: r.error ? "ERROR" : r.made ? "yes" : "no", kind: r.made ? `${r.kind}/${r.format}` : "-", bytes: r.bytes,
    "console errors": r.made && r.format !== "markdown" ? Math.max(m390?.errors.length ?? 0, m1440?.errors.length ?? 0) : "-",
    "form blocked": m1440?.forms ? `${Math.max(m390?.formBlocked ?? 0, m1440.formBlocked ?? 0)}/${m1440.forms}` : "-",
    "overflow 390": m390 ? (overflows(m390) ? `yes ${m390.scrollWidth}` : "no") : "-",
    "overflow 1440": m1440 ? (overflows(m1440) ? `yes ${m1440.scrollWidth}` : "no") : "-",
    "non-trivial": r.nonTrivial ? (r.nonTrivial.ok ? "yes" : `no: ${r.nonTrivial.why}`) : "-",
    judge: r.verdict ? `${r.verdict.score}${r.verdict.pass ? "" : " fail"}` : r.made ? "n/a" : "-",
    pass: r.pass ? "PASS" : "fail",
  };
};

const sheetNote = (r: Result) => `${r.made ? `${r.format}, ${Math.round(r.bytes / 1024)} KB` : r.error ? "gateway error" : "no artifact"}${r.verdict ? `, judge ${r.verdict.score}` : r.judgeError ? ", judge unavailable" : ""}${r.made && r.format !== "markdown" ? `, ${Math.max(0, ...Object.values(r.widths).map((m) => m.errors.length))} err` : ""}${r.widths["390"] && overflows(r.widths["390"]) ? ", overflow 390" : ""} - ${r.pass ? "PASS" : "fail"}`;
const resultsFile = join(here, "results", `${values.label}.json`);
const modelDir = (model: string, many: boolean) => join(outRoot, ...(many ? [model] : []));

process.env.DUSK_NO_TEST_BOTS = "1";
const renderer = await Renderer.start();
const all: Result[] = [];
let previousCalls = { bot: 0, judge: 0 };
try {
  if (values.rejudge) {
    // the same label's stored artifacts are rendered and judged again where the judge was unavailable; no bot runs
    const saved = JSON.parse(readFileSync(resultsFile, "utf8")) as { calls: typeof calls; results: Result[] };
    previousCalls = saved.calls;
    const many = new Set(saved.results.map((r) => r.model)).size > 1;
    const redo = saved.results.filter((r) => r.made && (r.judgeError || !r.verdict) && (!only || only.has(r.id)));
    log(`re-judging ${redo.length} of ${saved.results.length}: ${redo.map((r) => r.id).join(", ") || "none"}`);
    const fresh = await pool(redo, Math.max(1, Number(values.parallel) || 1), async (r) => {
      const item = QUALITY_CASES.find((c) => c.id === r.id)!;
      const row = await assess(item, { title: r.title ?? item.id, kind: (r.kind ?? "app") as FakeArtifact["kind"], format: r.format === "markdown" ? "markdown" : r.format!, content: readFileSync(r.files[0]!, "utf8") },
        { id: r.id, model: r.model, expect: r.expect, tools: r.tools, state: r.state, ms: r.ms, attempts: r.attempts, reply: r.reply, creates: r.creates, updates: r.updates, files: [] }, renderer, modelDir(r.model, many));
      log(r.model, r.id, row.pass ? "PASS" : "FAIL", "-", JSON.stringify(shortRow(row)), row.verdict?.why ?? "");
      return row;
    });
    all.push(...saved.results.map((r) => fresh.find((f) => f.id === r.id && f.model === r.model) ?? r));
    for (const model of new Set(all.map((r) => r.model))) log("contact sheet", await renderer.contactSheet(modelDir(model, many), all.filter((r) => r.model === model).map((r) => ({ id: r.id, note: sheetNote(r) }))));
  } else {
    const models = values.models!.split(",");
    for (const model of models) {
      const gateway = gatewayFromEnv(model);
      const proxy = await proxyOnFreePort(gateway, model);
      const outDir = modelDir(model, models.length > 1);
      mkdirSync(outDir, { recursive: true });
      try {
        const rows = await pool(cases, Math.max(1, Number(values.parallel) || 1), async (item) => {
          log(model, item.id, "start");
          const row = await runTask(item, model, proxy.url, gateway, renderer, outDir);
          log(model, item.id, row.error ? "ERROR" : row.pass ? "PASS" : "FAIL", "-", JSON.stringify(shortRow(row)), row.verdict?.why ?? "");
          return row;
        });
        all.push(...rows);
        calls.bot += proxy.records.length;
        log("contact sheet", await renderer.contactSheet(outDir, rows.map((r) => ({ id: r.id, note: sheetNote(r) }))));
      } finally {
        await proxy.close();
      }
    }
  }
} finally {
  await renderer.close();
}

console.table(all.map(shortRow));
const summary: Record<string, Record<string, string | number>> = {};
for (const model of new Set(all.map((r) => r.model))) summary[model] = aggregate(all.filter((r) => r.model === model));
console.table(summary);
log(`gateway calls this run: ${calls.bot} bot (every model request the sandbox made) + ${calls.judge} judge = ${calls.bot + calls.judge}`);
const totalCalls = { bot: previousCalls.bot + calls.bot, judge: previousCalls.judge + calls.judge };
if (values.rejudge) log(`gateway calls for this label so far: ${totalCalls.bot} bot + ${totalCalls.judge} judge = ${totalCalls.bot + totalCalls.judge}`);
mkdirSync(join(here, "results"), { recursive: true });
const file = resultsFile;
writeFileSync(file, JSON.stringify({ label: values.label, at: new Date().toISOString(), repo: resolve(values.repo!), judge: values.judge, out: outRoot, calls: totalCalls, summary,
  results: all.map((r) => ({ ...r, widths: Object.fromEntries(Object.entries(r.widths).map(([w, m]) => [w, { ...m, visibleText: m.visibleText.slice(0, 600) }])) })) }, null, 2));
log("wrote", file);
