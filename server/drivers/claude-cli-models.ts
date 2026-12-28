// The models the installed Claude Code itself offers, from its answer to the stream-json `initialize` request
// (`models`, documented as SDKControlInitializeResponse at https://code.claude.com/docs/en/agent-sdk/typescript). No
// prompt is sent, so no model call is made, and a signed-out CLI answers too (2.1.314, 2.1.354 and 2.1.358).
import type { ModelCatalog } from "../contracts.ts";
import { modelContextWindow } from "../model-context-window.ts";
import { prettyModelLabel } from "../model-catalog/dusk-models.ts";
import { resolveCli } from "../procs.ts";
import { fixtureFolders, fixtureServer, realEngine } from "../real-engines.ts";
import { spawnBackgroundCall } from "./claude-background.ts";
import { enterClaudeRenewal, killClaudeTree } from "./claude-stored-login.ts";

const LIST_TIMEOUT_MS = 15_000;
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

/** The next model of the same line the account can use, for a turn whose own model is refused or overloaded. */
export function claudeFallbackModel(model: string | null | undefined, catalog: ModelCatalog): string | undefined {
  const asked = model ? lineOf(model) : null;
  if (!asked) return undefined;
  return catalog.options
    .flatMap((option) => {
      const at = option.custom || option.orgBlocked ? null : lineOf(option.id);
      return at && at.line === asked.line && at.version < asked.version ? [{ id: option.id, version: at.version }] : [];
    })
    .sort((a, b) => b.version - a.version)[0]?.id;
}

const LIST_ARGS = [
  "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
  "--settings", JSON.stringify({ disableAllHooks: true }), "--no-session-persistence", "--strict-mcp-config", "--setting-sources", "project",
];

/** Rejects when the CLI cannot say: it is missing, slow, or older than 2.1 and refuses a flag. */
export async function readClaudeCliModels(cli: string, env: NodeJS.ProcessEnv, timeoutMs = LIST_TIMEOUT_MS): Promise<string[]> {
  if (fixtureServer()) {
    const { command, args } = resolveCli(cli, LIST_ARGS);
    if (realEngine(command, args, fixtureFolders(), env.PATH)) throw new Error("a test fixture never starts a real Claude");
  }
  const renewal = await enterClaudeRenewal(env);
  let spawned: ReturnType<typeof spawnBackgroundCall>;
  try { spawned = spawnBackgroundCall(cli, LIST_ARGS, env); } catch (error) { renewal.release(); throw error; }
  const { child, removeCwd } = spawned;
  renewal.track(child);
  return new Promise<string[]>((resolve, reject) => {
    let output = "";
    let settled = false;
    const finish = (result: string[] | Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void killClaudeTree(child, env).finally(removeCwd);
      if (result instanceof Error) reject(result); else resolve(result);
    };
    const timer = setTimeout(() => finish(new Error("Claude Code did not list its models in time")), timeoutMs);
    timer.unref?.();
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      output += chunk;
      if (output.length > MAX_OUTPUT) return finish(new Error("Claude Code's model list was too large"));
      let newline: number;
      while (!settled && (newline = output.indexOf("\n")) >= 0) {
        const line = output.slice(0, newline);
        output = output.slice(newline + 1);
        let message: { type?: unknown; response?: { subtype?: unknown; response?: unknown } };
        try { message = JSON.parse(line); } catch { continue; }
        if (message?.type === "result") return finish(new Error("Claude Code took the request for a message"));
        if (message?.type !== "control_response") continue;
        const ids = message.response?.subtype === "success" ? claudeModelsFrom(message.response.response) : [];
        finish(ids.length ? ids : new Error("Claude Code listed no models"));
      }
    });
    child.stderr.resume();
    child.stdin.on("error", () => {});
    child.on("error", (error) => finish(error));
    child.on("close", (code) => finish(new Error(`Claude Code exited ${code} before listing its models`)));
    child.stdin.write(`${JSON.stringify({ type: "control_request", request_id: "models", request: { subtype: "initialize" } })}\n`);
  });
}

/** Claude Code (2.1.314) writes this for a model newer than itself, and then runs it. */
const UNRECOGNIZED_MODEL = /^.*\[claude-code:unrecognized_model\].*(?:\r?\n|$)/gm;

export const withoutModelWarnings = (stderr: string): string => stderr.replace(UNRECOGNIZED_MODEL, "");

export function exitedBeforeResult(code: number | null, stderr: string): string {
  const said = withoutModelWarnings(stderr).trim().slice(-300);
  return `claude exited ${code} before result${said ? `: ${said}` : ""}`;
}
