// The models the installed Claude Code itself offers, from its answer to the stream-json `initialize` request
// (`models`, documented as SDKControlInitializeResponse at https://code.claude.com/docs/en/agent-sdk/typescript). No
// prompt is sent, so no model call is made. It is asked signed out, in an empty home of its own (2.1.314, 2.1.354 and
// 2.1.358 answer), so no sign-in is there to renew or lose, on a Mac's Keychain neither.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { writeFileAtomic } from "../atomic.ts";
import { claudeFree, trackClaude } from "../claude-in-use.ts";
import { claudeCopy } from "../claude-install.ts";
import { DATA_DIR } from "../config.ts";
import type { ModelCatalog } from "../contracts.ts";
import { listPriceFor } from "../model-prices.ts";
import { modelContextWindow } from "../model-context-window.ts";
import { prettyModelLabel } from "../model-catalog/dusk-models.ts";
import { killCliTree, resolveCli, spawnCli } from "../procs.ts";
import { fixtureFolders, fixtureServer, realEngine } from "../real-engines.ts";
import { versionAtLeast } from "./acp/version-probe.ts";
import { parseClaudeCliVersion, type ClaudeCliVersion } from "./claude-cli-version.ts";

const LIST_TIMEOUT_MS = 15_000;
const LEAVE_MS = 10_000;
const START_TIMEOUT_MS = 60_000;
export const ASK_AGAIN_MS = 24 * 60 * 60_000;
/** One that could not say may only have been busy. */
export const ASK_FAILED_AGAIN_MS = 60 * 60_000;
const MAX_OUTPUT = 4 * 1024 * 1024;
const OFFICIAL_ID = /^claude-[a-z]+(?:-\d{1,2}){1,2}$/;

/** `claude-opus-5-6` → its line and version; null for an id of another shape. */
function lineOf(id: string): { line: string; version: number } | null {
  const match = /^claude-([a-z]+)-(\d{1,2})(?:-(\d{1,2}))?$/.exec(id);
  return match ? { line: match[1]!, version: Number(match[2]) * 100 + Number(match[3] ?? 0) } : null;
}

/** Anthropic's own model ids in an `initialize` answer; aliases count as the model they run now (`resolvedModel`). */
export function claudeModelsFrom(answer: unknown): string[] {
  const rows = (answer as { models?: unknown } | null)?.models;
  if (!Array.isArray(rows)) return [];
  const ids = new Set<string>();
  for (const row of rows.slice(0, 100)) {
    const { resolvedModel, value } = (row ?? {}) as { resolvedModel?: unknown; value?: unknown };
    const id = [resolvedModel, value].find((candidate): candidate is string => typeof candidate === "string")?.replace(/\[1m\]$/, "");
    if (id && OFFICIAL_ID.test(id)) ids.add(id);
  }
  return [...ids];
}

/** `catalog` plus the ids it lacks, each above the newest older model of its line, a new line above everything else that
 * is not custom. Nothing is removed: the CLI's menu names only the current model of each line, and older ones still run. */
export function withClaudeModels(catalog: ModelCatalog, ids: readonly string[]): ModelCatalog {
  const options = [...catalog.options];
  for (const id of ids) {
    const added = lineOf(id);
    if (!added || options.some((option) => option.id === id)) continue;
    const contextWindow = modelContextWindow(id);
    const row = { id, label: prettyModelLabel("", id), ...(contextWindow === 1_000_000 ? { contextWindow } : {}) };
    const sameLine = options.map((option, index) => ({ index, at: option.custom ? null : lineOf(option.id) })).filter(({ at }) => at?.line === added.line);
    const older = sameLine.find(({ at }) => at!.version < added.version);
    options.splice(older ? older.index : sameLine.length ? sameLine.at(-1)!.index + 1 : 0, 0, row);
  }
  return options.length === catalog.options.length ? catalog : { ...catalog, options };
}

/** The next model of the same line this account can use that costs no more, in or out or from the cache, for a turn whose own
 * model is refused or overloaded. A price dusk bot does not know is no reason to spend. */
export function claudeFallbackModel(model: string | null | undefined, catalog: ModelCatalog): string | undefined {
  const asked = model ? lineOf(model) : null, price = model ? listPriceFor(model) : null;
  if (!asked || !price) return undefined;
  const noDearer = (id: string) => {
    const other = listPriceFor(id);
    return other !== null && other.inputPerMillion <= price.inputPerMillion && other.outputPerMillion <= price.outputPerMillion
      && (other.cachedInputPerMillion ?? other.inputPerMillion) <= (price.cachedInputPerMillion ?? price.inputPerMillion);
  };
  return catalog.options
    .flatMap((option) => {
      const at = option.custom || option.orgBlocked ? null : lineOf(option.id);
      return at && at.line === asked.line && at.version < asked.version && noDearer(option.id) ? [{ id: option.id, version: at.version }] : [];
    })
    .sort((a, b) => b.version - a.version)[0]?.id;
}

const LIST_ARGS = [
  "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
  "--settings", JSON.stringify({ disableAllHooks: true }), "--no-session-persistence", "--strict-mcp-config", "--setting-sources", "project",
];

/** Only what finds and starts the program: no sign-in, key, provider or setting of the person's. */
function signedOutEnvironment(env: NodeJS.ProcessEnv, home: string): NodeJS.ProcessEnv {
  const own = Object.fromEntries(Object.entries(env).filter(([name]) => !/^(?:ANTHROPIC_|CLAUDE|AWS_|GOOGLE_|XDG_)/i.test(name)));
  return { ...own, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: join(home, ".claude"), DISABLE_AUTOUPDATER: "1" };
}

/** `started`: the CLI answered the question with nothing to use, or does not know it, so nothing is wrong with the copy. */
export class ClaudeListError extends Error {
  readonly started: boolean;
  constructor(message: string, started: boolean) {
    super(message);
    this.started = started;
  }
}
/** Whether a CLI says it does not know a flag it was given, or this request. Any other complaint is a failure. */
function unknownQuestion(said: string): boolean {
  const flag = /^(?:error: )?(?:unknown|unrecognized) (?:option|argument|flag):? ['"`]?(--?[\w-]+)/im.exec(said)?.[1];
  return (flag !== undefined && LIST_ARGS.includes(flag)) || /^(?:error: )?(?:unknown|unrecognized|unsupported) (?:control )?request\b/im.test(said);
}

/** Rejects when the CLI cannot say: it is missing, slow, or older than 2.1 and refuses a flag. */
export async function readClaudeCliModels(cli: string, env: NodeJS.ProcessEnv, timeoutMs = LIST_TIMEOUT_MS): Promise<string[]> {
  if (fixtureServer()) {
    const { command, args } = resolveCli(cli, LIST_ARGS);
    if (realEngine(command, args, fixtureFolders(), env.PATH)) throw new Error("a test fixture never starts a real Claude");
  }
  const home = mkdtempSync(join(tmpdir(), "dusk-claude-list-"));
  const removeHome = () => { try { rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {} };
  let child: ReturnType<typeof spawnCli>;
  try {
    child = trackClaude(cli, spawnCli(cli, LIST_ARGS, { cwd: home, env: signedOutEnvironment(env, home), stdio: ["pipe", "pipe", "pipe"] }));
  } catch (error) {
    removeHome();
    throw error;
  }
  return new Promise<string[]>((resolve, reject) => {
    let output = "", complaint = "", settled = false, left = false;
    const finish = (result: string[] | Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdin.end();
      // It leaves by itself once its input ends; one that does not is stopped.
      if (!left) setTimeout(() => { if (!left) void killCliTree(child); }, LEAVE_MS).unref();
      if (result instanceof Error) reject(result); else resolve(result);
    };
    const timer = setTimeout(() => finish(new Error("Claude Code did not list its models in time")), timeoutMs);
    timer.unref?.();
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      if (settled) return;
      output += chunk;
      if (output.length > MAX_OUTPUT) return finish(new ClaudeListError("Claude Code's model list was too large", false));
      let newline: number;
      while (!settled && (newline = output.indexOf("\n")) >= 0) {
        const line = output.slice(0, newline);
        output = output.slice(newline + 1);
        let message: { type?: unknown; response?: { subtype?: unknown; response?: unknown; error?: unknown } };
        try { message = JSON.parse(line); } catch { continue; }
        if (message?.type === "result") return finish(new ClaudeListError("Claude Code took the request for a message", false));
        if (message?.type !== "control_response") continue;
        const answered = message.response?.subtype === "success", ids = answered ? claudeModelsFrom(message.response?.response) : [];
        finish(ids.length ? ids : new ClaudeListError("Claude Code listed no models", answered || unknownQuestion(String(message.response?.error ?? ""))));
      }
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => { complaint = (complaint + chunk).slice(-2_000); });
    child.stdin.on("error", () => {});
    child.on("error", (error) => { left = true; removeHome(); finish(error); });
    child.on("close", (code) => { left = true; removeHome(); finish(new ClaudeListError(`Claude Code exited ${code} before listing its models`, unknownQuestion(complaint))); });
    child.stdin.write(`${JSON.stringify({ type: "control_request", request_id: "models", request: { subtype: "initialize" } })}\n`);
  });
}

/** The first release this question was seen answered by (signed out, without a network). */
const ANSWERS_FROM: ClaudeCliVersion = [2, 1, 314];

/** Why this Claude cannot start a session, or null when it can. */
export async function claudeStartFailure(cli: string, env: NodeJS.ProcessEnv, version: string): Promise<string | null> {
  const release = parseClaudeCliVersion(version);
  if (!release || !versionAtLeast(release, ANSWERS_FROM)) return null;
  return readClaudeCliModels(cli, env, START_TIMEOUT_MS).then(() => null, (error: unknown) =>
    error instanceof ClaudeListError && error.started ? null : error instanceof Error ? error.message : String(error));
}

interface Asked { copy: string; version: string | null; at: number; ids: string[]; failure?: string }
const askedFile = () => join(DATA_DIR, "providers", "claude-cli-models.json");
const asking = new Map<string, Promise<Asked>>();

/** The program as it is on disk: an update changes it, whichever name it is started by. */
function programStamp(cli: string): string {
  const copy = claudeCopy(cli);
  try {
    const { ino, size, mtimeMs } = statSync(copy);
    return `${copy}:${ino}:${size}:${mtimeMs}`;
  } catch {
    return copy;
  }
}

function readAsked(): Asked[] {
  try {
    const held = JSON.parse(readFileSync(askedFile(), "utf8")) as unknown;
    return Array.isArray(held) ? held.filter((row): row is Asked => typeof row?.copy === "string" && (row.version === null || typeof row.version === "string") && typeof row.at === "number" && Array.isArray(row.ids) && row.ids.every((id: unknown) => typeof id === "string" && OFFICIAL_ID.test(id))) : [];
  } catch {
    return [];
  }
}

function keepAsked(row: Asked, rows: readonly Asked[]): void {
  try {
    mkdirSync(dirname(askedFile()), { recursive: true });
    writeFileAtomic(askedFile(), JSON.stringify([row, ...rows.filter((held) => held.copy !== row.copy)].slice(0, 8)), { durable: false });
  } catch {}
}

/** What this copy of Claude Code offers. Every account that runs it shares one answer, kept for a day or until the copy (or
 * the version it answers, `changed`) changes; a copy that could not say is asked again after an hour. `onlyChanged`: an answer
 * that is missing or old is no reason to ask, only one another version gave. */
export async function claudeCliModels(cli: string, env: NodeJS.ProcessEnv, version: string | null = null, options: { now?: number; changed?: boolean; onlyChanged?: boolean } = {}): Promise<{ ids: string[]; failure?: string }> {
  const copy = programStamp(cli), rows = readAsked(), now = options.now ?? Date.now();
  const known = rows.find((row) => row.copy === copy), same = known && (known.version === version || (!options.changed && (version === null || known.version === null)));
  if (same && version !== null && known.version === null) keepAsked({ ...known, version }, rows);
  if (same && now - known.at >= 0 && now - known.at < (known.failure ? ASK_FAILED_AGAIN_MS : ASK_AGAIN_MS)) return known;
  if (options.onlyChanged && (!known || same)) return known ?? { ids: [] };
  const running = asking.get(copy) ?? claudeFree(cli).then(() => readClaudeCliModels(cli, env))
    .then((ids): Asked => ({ copy, version, at: now, ids }), (error: unknown): Asked => ({ copy, version, at: now, ids: known?.ids ?? [], failure: error instanceof Error ? error.message : String(error) }))
    .then((row) => {
      keepAsked(row, readAsked());
      return row;
    })
    .finally(() => asking.delete(copy));
  asking.set(copy, running);
  return running;
}

/** Claude Code (2.1.314) writes this for a model newer than itself, and then runs it. */
const UNRECOGNIZED_MODEL = /^.*\[claude-code:unrecognized_model\].*(?:\r?\n|$)/gm;

export const withoutModelWarnings = (stderr: string): string => stderr.replace(UNRECOGNIZED_MODEL, "");

export function exitedBeforeResult(code: number | null, stderr: string): string {
  const said = withoutModelWarnings(stderr).trim().slice(-300);
  return `claude exited ${code} before result${said ? `: ${said}` : ""}`;
}
