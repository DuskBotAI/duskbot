import type { LocaleKey } from "@/locales";
import type { Message } from "@/state/store";
import { t } from "@/lib/i18n";
import { toolStepLabel } from "@/lib/tool-step-label";
import { isCancelledToolOutput } from "../../shared/tool-cancel";

type Tool = NonNullable<Message["tool"]>;

export type CallKind = "command" | "read" | "edit" | "write" | "delete" | "search" | "list" | "web" | "fetch" | "browser" | "screen" | "plan" | "agent" | "think" | "memory" | "tool";
export type CallState = "running" | "done" | "failed" | "stopped" | "unknown";
export type BrowserAction = "navigate" | "click" | "type" | "press" | "screenshot" | "read" | "wait" | "tab" | "script" | "other";

export interface WebSource { url: string; title?: string; host: string }

export interface DiffLine { type: "add" | "del" | "ctx" | "fold"; text: string; oldNo?: number; newNo?: number; count?: number }

export interface CallView {
  kind: CallKind;
  state: CallState;
  /** The row's verb, in the tense its state calls for. */
  verb: string;
  /** What the call worked on, as short as it can say it: a file name, a pattern, a command's purpose, a page. */
  target?: string;
  /** The target is code (a command line, a pattern): it shows in the mono face. */
  code?: boolean;
  added?: number;
  removed?: number;
  ms?: number;
  /** The whole command line, for the terminal block. */
  command?: string;
  path?: string;
  diff?: DiffLine[];
  /** The diff's line numbers are the file's own: a whole new file. An edit's snippet has no place in its file to count from. */
  numbered?: boolean;
  /** One entry per result: a matching file, a listed entry, a search hit. */
  results?: string[];
  /** The pages a web search found or a fetch opened, in order. */
  sources?: WebSource[];
  /** The tool's own name, as the engine called it. */
  name?: string;
  input?: string;
  output?: string;
}

const EXPLORE: ReadonlySet<CallKind> = new Set(["read", "search", "list", "web", "fetch"]);
export const explores = (view: Pick<CallView, "kind">) => EXPLORE.has(view.kind);

const NAMES: Record<string, CallKind> = {
  bash: "command", shell: "command", terminal: "command", run_command: "command", execute: "command", computer_exec: "command",
  vm_exec: "command", exec_command: "command", local_shell: "command", send_command_input: "command", read_terminal: "command",
  read: "read", read_file: "read", view: "read", view_file: "read", tool_result_read: "read",
  edit: "edit", multiedit: "edit", str_replace: "edit", str_replace_editor: "edit", apply_patch: "edit", notebookedit: "edit",
  replace_file_content: "edit", multi_replace_file_content: "edit",
  write: "write", create_file: "write", write_to_file: "write", computer_write: "write",
  delete: "delete", delete_file: "delete",
  grep: "search", grep_search: "search", glob: "search", find: "search", find_by_name: "search", search: "search", codebase_search: "search",
  ls: "list", list_dir: "list", list_directory: "list",
  websearch: "web", web_search: "web", search_web: "web", web_search_many: "web", x_search: "web", session_search: "search",
  webfetch: "fetch", web_fetch: "fetch", fetch: "fetch", read_url_content: "fetch", open_url: "fetch",
  screenshot: "screen", computer_screenshot: "screen", click: "screen", type_text: "screen", press_key: "screen", scroll: "screen", computer_batch: "screen",
  todowrite: "plan", update_plan: "plan",
  task: "agent", agent: "agent", invoke_subagent: "agent", manage_subagents: "agent", browser_subagent: "agent",
  think: "think",
  memory_update: "memory", memory_log: "memory", memory_search: "memory", memory_recall: "memory", remember: "memory", recall: "memory",
};

export function bareToolName(name: string): string {
  return name.replace(/^mcp__.+?__(?=.)/, "").replace(/^agents_(?=.)/, "").toLowerCase();
}

function kindOf(tool: Tool, bare: string, fields: Record<string, unknown> | null): CallKind {
  const named = NAMES[bare];
  if (named) return named;
  if (/(?:^|_)browser_/.test(bare)) return "browser";
  if (tool.summary || typeof fields?.command === "string" || Array.isArray(fields?.command)) return "command";
  switch (tool.step?.activity) {
    case "command": return "command";
    case "read": return "read";
    case "edit": return "edit";
    case "write": return "write";
    case "search": return "search";
    case "web": return "web";
    case "fetch": return "fetch";
    default: return "tool";
  }
}

function browserAction(bare: string): BrowserAction {
  const action = bare.replace(/^.*?browser_/, "");
  if (/^(open|navigate|goto|go_to|back|forward|reload)/.test(action)) return "navigate";
  if (/^(click|hover|tap|select|check|drag)/.test(action) || bare === "click") return "click";
  if (/^(fill|type|insert)/.test(action) || bare === "type_text") return "type";
  if (action.startsWith("press") || bare === "press_key") return "press";
  if (/screenshot/.test(action)) return "screenshot";
  if (/^(snapshot|read|get_text|extract|scroll)/.test(action)) return "read";
  if (action.startsWith("wait")) return "wait";
  if (action.startsWith("tab_")) return "tab";
  if (/^(eval|run_script|evaluate)/.test(action)) return "script";
  return "other";
}

function parsed(input: string | undefined): { fields: Record<string, unknown> | null; text?: string } {
  if (!input) return { fields: null };
  const trimmed = input.trim();
  if (trimmed.startsWith("{")) {
    try {
      const value: unknown = JSON.parse(trimmed);
      if (value && typeof value === "object" && !Array.isArray(value)) return { fields: value as Record<string, unknown> };
    } catch { /* a shortened preview is text */ }
  }
  return { fields: null, text: trimmed };
}

const str = (value: unknown): string | undefined => typeof value === "string" && value.trim() ? value : undefined;
const field = (fields: Record<string, unknown> | null, ...keys: string[]) => {
  for (const key of keys) {
    const value = str(fields?.[key]);
    if (value) return value;
  }
  return undefined;
};

export function baseName(path: string): string {
  const clean = path.replace(/[\\/]+$/, "");
  return clean.slice(Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\")) + 1) || clean;
}

export function hostOf(url: string): string {
  try { return new URL(url).host.replace(/^www\./, "") || url; } catch { return url; }
}

const clip = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

const VERBS: Record<Exclude<CallKind, "browser" | "screen" | "tool">, [LocaleKey, LocaleKey]> = {
  command: ["advanced.verb.command.running", "advanced.verb.command.done"],
  read: ["advanced.verb.read.running", "advanced.verb.read.done"],
  edit: ["advanced.verb.edit.running", "advanced.verb.edit.done"],
  write: ["advanced.verb.write.running", "advanced.verb.write.done"],
  delete: ["advanced.verb.delete.running", "advanced.verb.delete.done"],
  search: ["advanced.verb.search.running", "advanced.verb.search.done"],
  list: ["advanced.verb.list.running", "advanced.verb.list.done"],
  web: ["advanced.verb.web.running", "advanced.verb.web.done"],
  fetch: ["advanced.verb.fetch.running", "advanced.verb.fetch.done"],
  plan: ["advanced.verb.plan.running", "advanced.verb.plan.done"],
  agent: ["advanced.verb.agent.running", "advanced.verb.agent.done"],
  think: ["advanced.verb.think.running", "advanced.verb.think.done"],
  memory: ["advanced.verb.memory.running", "advanced.verb.memory.done"],
};

const BROWSER_VERBS: Record<BrowserAction, [LocaleKey, LocaleKey]> = {
  navigate: ["advanced.verb.navigate.running", "advanced.verb.navigate.done"],
  click: ["advanced.verb.click.running", "advanced.verb.click.done"],
  type: ["advanced.verb.type.running", "advanced.verb.type.done"],
  press: ["advanced.verb.press.running", "advanced.verb.press.done"],
  screenshot: ["advanced.verb.screenshot.running", "advanced.verb.screenshot.done"],
  read: ["advanced.verb.readPage.running", "advanced.verb.readPage.done"],
  wait: ["advanced.verb.wait.running", "advanced.verb.wait.done"],
  tab: ["advanced.verb.browser.running", "advanced.verb.browser.done"],
  script: ["advanced.verb.script.running", "advanced.verb.script.done"],
  other: ["advanced.verb.browser.running", "advanced.verb.browser.done"],
};

const tense = (keys: [LocaleKey, LocaleKey], state: CallState) => t(keys[state === "running" ? 0 : 1]);

export function callState(tool: Pick<Tool, "ok" | "output">, live: boolean): CallState {
  if (isCancelledToolOutput(tool.ok, tool.output)) return "stopped";
  return tool.ok === undefined ? (live ? "running" : "unknown") : tool.ok ? "done" : "failed";
}

/** One tool call, as advanced mode draws it: a verb, what it worked on and what came of it. */
export function callView(tool: Tool, live = false): CallView {
  const bare = bareToolName(/^Run ([a-z][a-z0-9_]*)$/.exec(tool.name)?.[1] ?? tool.name);
  const { fields, text } = parsed(tool.input);
  const kind = kindOf(tool, bare, fields);
  const state = callState(tool, live);
  const base = { kind, state, name: tool.name, ms: tool.ms, input: tool.input, output: tool.output };
  const path = field(fields, "file_path", "path", "filePath", "notebook_path", "target_file", "AbsolutePath", "TargetFile", "file");
  switch (kind) {
    case "command": {
      const raw = fields?.command;
      const command = (Array.isArray(raw) ? raw.filter((part) => typeof part === "string").join(" ") : str(raw)) ?? tool.summary ?? tool.step?.detail ?? tool.step?.target ?? text;
      const purpose = commandPurpose(field(fields, "description", "purpose"));
      return { ...base, verb: tense(VERBS.command, state), target: purpose ? clip(purpose, 80) : command ? clip(command, 80) : undefined, code: !purpose && Boolean(command), command };
    }
    case "read": {
      const offset = Number(fields?.offset), limit = Number(fields?.limit);
      const range = Number.isFinite(offset) && offset > 0 ? ` L${offset}${Number.isFinite(limit) && limit > 0 ? `-${offset + limit - 1}` : ""}` : "";
      const name = path ? baseName(path) : tool.step?.target;
      return { ...base, verb: tense(VERBS.read, state), target: name ? `${name}${range}` : undefined, path };
    }
    case "edit":
    case "write":
    case "delete": {
      const diff = kind === "delete" ? undefined : editDiff(fields, text);
      const stats = diff ? diffStats(diff) : undefined;
      const patched = !path && text ? patchFiles(text) : [];
      const name = path ? baseName(path) : patched.length === 1 ? baseName(patched[0]!) : patched.length > 1 ? t("advanced.count.files", { count: patched.length }) : tool.step?.target;
      const numbered = kind === "write" && Boolean(diff?.every((line) => line.type === "add"));
      return { ...base, verb: tense(VERBS[kind], state), target: name, path: path ?? patched[0], ...(diff ? { diff: foldDiff(diff), numbered } : {}), ...stats };
    }
    case "search":
    case "list": {
      const pattern = field(fields, "pattern", "query", "Query", "regex", "glob", "name", "SearchPattern");
      const where = field(fields, "path", "directory", "DirectoryPath", "cwd");
      const target = kind === "list" ? (where ? baseName(where) || where : pattern) : pattern && where ? t("advanced.target.patternIn", { pattern: clip(pattern, 48), where: baseName(where) || where }) : pattern ? clip(pattern, 60) : tool.step?.target;
      return { ...base, verb: tense(VERBS[kind], state), target, code: kind === "search" && Boolean(pattern), results: resultLines(tool.output) };
    }
    case "web": {
      const query = field(fields, "query", "q", "search_query") ?? (Array.isArray(fields?.queries) ? (fields!.queries as unknown[]).filter((one) => typeof one === "string").join(" · ") : undefined) ?? tool.step?.target;
      return { ...base, verb: tense(VERBS.web, state), target: query ? clip(query, 70) : undefined, results: resultLines(tool.output), sources: webSources(tool.output) };
    }
    case "fetch": {
      const url = field(fields, "url", "Url", "href") ?? tool.step?.detail;
      return { ...base, verb: tense(VERBS.fetch, state), target: url ? clip(hostOf(url) + pathTail(url), 60) : tool.step?.target, sources: url ? webSources(url) : undefined };
    }
    case "browser":
    case "screen": {
      const action = browserAction(bare);
      const url = field(fields, "url", "href");
      const said = field(fields, "text", "value", "key", "keys");
      const what = field(fields, "element", "label", "selector", "ref", "target", "name");
      const target = action === "navigate" && url ? clip(hostOf(url) + pathTail(url), 60)
        : action === "type" && said ? `"${clip(said, 40)}"`
        : action === "press" && said ? said
        : what ? clip(what, 50)
        : action === "screenshot" ? t(kind === "screen" ? "advanced.target.screen" : "advanced.target.page") : undefined;
      if (kind === "screen" && action === "other") return { ...base, verb: toolStepLabel(tool), target };
      return { ...base, verb: tense(BROWSER_VERBS[action], state), target, ...(action === "navigate" && url ? { sources: webSources(url) } : {}) };
    }
    case "plan":
    case "agent":
    case "think":
    case "memory": {
      const what = field(fields, "description", "title", "task", "thought", "query", "fact", "note");
      return { ...base, verb: tense(VERBS[kind], state), target: what ? clip(what, 70) : undefined };
    }
    default: {
      const label = toolStepLabel(tool);
      const verb = state === "running" ? t("advanced.verb.tool.running", { tool: label }) : label;
      return { ...base, verb, target: tool.step?.target };
    }
  }
}

/** A purpose reads on after the verb: "Run the tests" under "Ran" is "Ran the tests", "List packages" is "Ran list packages". */
function commandPurpose(purpose: string | undefined): string | undefined {
  const rest = purpose?.trim().replace(/^run(?:ning|s)?\s+/i, "");
  if (!rest) return purpose;
  return /^[A-Z][a-z]/.test(rest) ? rest.charAt(0).toLowerCase() + rest.slice(1) : rest;
}

function pathTail(url: string): string {
  try {
    const { pathname } = new URL(url);
    return pathname === "/" ? "" : pathname;
  } catch { return ""; }
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"'()[\]]+[^\s<>"'()[\].,;:!?]/g;

/** The pages a search's output lists (each address with the line before it as its title, when that line is words) or
 * the one a fetch opened. Public web pages only, each once, at most 12. */
export function webSources(text: string | undefined): WebSource[] | undefined {
  if (!text) return undefined;
  const sources: WebSource[] = [];
  const seen = new Set<string>();
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    for (const match of line.matchAll(URL_IN_TEXT)) {
      let url: URL;
      try { url = new URL(match[0]); } catch { continue; }
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      const key = `${url.host}${url.pathname}`.replace(/\/$/, "");
      if (seen.has(key) || sources.length >= 12) continue;
      seen.add(key);
      const before = line.slice(0, match.index).replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").replace(/[\s:|-]+$/, "").trim();
      const above = index > 0 ? lines[index - 1]!.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").trim() : "";
      const title = before && !/https?:\/\//.test(before) ? before : above && !/https?:\/\//.test(above) && above.length <= 140 ? above : undefined;
      sources.push({ url: url.href, host: url.host.replace(/^www\./, ""), ...(title ? { title: title.replace(/\s+-\s+[^-]+$/, (tail) => tail.length < 40 ? "" : tail) || title } : {}) });
    }
  });
  return sources.length ? sources : undefined;
}

const RESULT_HEADER = /^(?:found \d+ (?:files?|matches|results?)|no (?:files|matches) found|\d+ (?:matches|results?))\.?$/i;

/** A search's or a listing's output, one entry a line, its "Found 3 files" header left out. */
export function resultLines(output: string | undefined): string[] | undefined {
  if (!output) return undefined;
  const lines = output.split("\n").map((line) => line.trimEnd()).filter((line) => line.trim() && !RESULT_HEADER.test(line.trim()));
  return lines.length ? lines : [];
}

function patchFiles(patch: string): string[] {
  const files = new Set<string>();
  for (const match of patch.matchAll(/^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm)) files.add(match[1]!.trim());
  for (const match of patch.matchAll(/^\+\+\+ (?:b\/)?(.+)$/gm)) if (match[1] !== "/dev/null") files.add(match[1]!.trim());
  return [...files];
}

function editDiff(fields: Record<string, unknown> | null, text: string | undefined): DiffLine[] | undefined {
  if (fields) {
    const edits = Array.isArray(fields.edits) ? fields.edits as Array<Record<string, unknown>> : null;
    if (edits) return edits.flatMap((edit, index) => [...(index ? [{ type: "fold", text: "", count: 0 } as DiffLine] : []), ...lineDiff(str(edit.old_string) ?? "", str(edit.new_string) ?? "")]);
    const before = str(fields.old_string) ?? str(fields.old_str) ?? str(fields.TargetContent);
    const after = str(fields.new_string) ?? str(fields.new_str) ?? str(fields.ReplacementContent);
    if (before !== undefined || after !== undefined) return lineDiff(before ?? "", after ?? "");
    const content = str(fields.content) ?? str(fields.CodeContent) ?? str(fields.file_text);
    if (content !== undefined) return lineDiff("", content);
    const patch = str(fields.patch) ?? str(fields.input);
    if (patch) return patchDiff(patch);
    return undefined;
  }
  return text && /^(?:\*\*\* Begin Patch|@@|--- |\+\+\+ )/m.test(text) ? patchDiff(text) : undefined;
}

function patchDiff(patch: string): DiffLine[] {
  const lines: DiffLine[] = [];
  for (const line of patch.split("\n")) {
    if (/^(?:\*\*\* (?:Begin|End) Patch|\*\*\* (?:Update|Add|Delete) File:|--- |\+\+\+ |diff --git|index )/.test(line)) continue;
    if (line.startsWith("@@")) { lines.push({ type: "fold", text: "", count: 0 }); continue; }
    if (line.startsWith("+")) lines.push({ type: "add", text: line.slice(1) });
    else if (line.startsWith("-")) lines.push({ type: "del", text: line.slice(1) });
    else lines.push({ type: "ctx", text: line.startsWith(" ") ? line.slice(1) : line });
  }
  while (lines[0]?.type === "fold") lines.shift();
  return lines;
}

const MAX_LCS = 400;

/** The lines two texts share kept as context, the rest as removed then added; beyond 400 lines a side, all of one then the other. */
export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before ? before.split("\n") : [], b = after ? after.split("\n") : [];
  if (a.length > MAX_LCS || b.length > MAX_LCS) {
    return [...a.map((text, i) => ({ type: "del" as const, text, oldNo: i + 1 })), ...b.map((text, i) => ({ type: "add" as const, text, newNo: i + 1 }))];
  }
  const table: number[][] = Array.from({ length: a.length + 1 }, () => Array.from({ length: b.length + 1 }, () => 0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    table[i]![j] = a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  }
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { out.push({ type: "ctx", text: a[i]!, oldNo: i + 1, newNo: j + 1 }); i++; j++; }
    else if (i < a.length && (j >= b.length || table[i + 1]![j]! >= table[i]![j + 1]!)) { out.push({ type: "del", text: a[i]!, oldNo: i + 1 }); i++; }
    else { out.push({ type: "add", text: b[j]!, newNo: j + 1 }); j++; }
  }
  return out;
}

export function diffStats(lines: readonly DiffLine[]): { added: number; removed: number } {
  let added = 0, removed = 0;
  for (const line of lines) {
    if (line.type === "add") added++;
    else if (line.type === "del") removed++;
  }
  return { added, removed };
}

const CONTEXT = 3;

/** Unchanged stretches longer than the context around a change fold into one "N unchanged lines" row. */
export function foldDiff(lines: readonly DiffLine[]): DiffLine[] {
  const keep = lines.map(() => false);
  lines.forEach((line, index) => {
    if (line.type === "ctx") return;
    for (let k = Math.max(0, index - CONTEXT); k <= Math.min(lines.length - 1, index + CONTEXT); k++) keep[k] = true;
  });
  const out: DiffLine[] = [];
  let hidden = 0;
  lines.forEach((line, index) => {
    if (keep[index] || line.type !== "ctx") {
      if (hidden) out.push({ type: "fold", text: "", count: hidden });
      hidden = 0;
      if (line.type !== "fold" || out.at(-1)?.type !== "fold") out.push(line);
      return;
    }
    hidden++;
  });
  if (hidden) out.push({ type: "fold", text: "", count: hidden });
  return out;
}

export type StepGroup =
  | { kind: "call"; message: Message; view: CallView }
  | { kind: "explore"; id: string; items: Array<{ message: Message; view: CallView }> }
  | { kind: "note"; message: Message };

/** A turn's calls in order, each run of two or more reads, searches and fetches folded into one "Explored" group unless
 * `explore` is off. */
export function groupCalls(messages: readonly Message[], live: ReadonlySet<string>, { explore = true }: { explore?: boolean } = {}): StepGroup[] {
  const groups: StepGroup[] = [];
  let run: Array<{ message: Message; view: CallView }> = [];
  const flush = () => {
    if (run.length > 1) groups.push({ kind: "explore", id: `explore:${run[0]!.message.id}`, items: run });
    else for (const one of run) groups.push({ kind: "call", ...one });
    run = [];
  };
  for (const message of messages) {
    if (!message.tool) {
      if (message.text?.trim()) { flush(); groups.push({ kind: "note", message }); }
      continue;
    }
    const view = callView(message.tool, live.has(message.id));
    if (explore && explores(view) && view.state !== "failed") { run.push({ message, view }); continue; }
    flush();
    groups.push({ kind: "call", message, view });
  }
  flush();
  return groups;
}

const plural = (key: "files" | "searches" | "folders" | "webSearches" | "pages" | "steps" | "failed", count: number) =>
  t(count === 1 ? `advanced.count.${key}.one` as LocaleKey : `advanced.count.${key}` as LocaleKey, { count });

/** What an "Explored" group read and searched: "4 files, 2 searches". */
export function exploreParts(views: readonly CallView[]): string {
  const files = new Set<string>();
  let reads = 0, searches = 0, folders = 0, web = 0, pages = 0;
  for (const view of views) {
    if (view.kind === "read") { reads++; files.add(view.path ?? view.target ?? String(reads)); }
    else if (view.kind === "search") searches++;
    else if (view.kind === "list") folders++;
    else if (view.kind === "web") web++;
    else if (view.kind === "fetch") pages++;
  }
  const only = files.size === 1 && views.filter((view) => view.kind === "read").length === views.length ? views[0]?.target : undefined;
  return [
    only ?? (files.size ? plural("files", files.size) : ""),
    searches ? plural("searches", searches) : "",
    folders ? plural("folders", folders) : "",
    web ? plural("webSearches", web) : "",
    pages ? plural("pages", pages) : "",
  ].filter(Boolean).join(", ");
}

export interface TurnTally { steps: number; failed: number; added: number; removed: number; running: number }

export function tallyCalls(messages: readonly Message[], live: ReadonlySet<string>): TurnTally {
  const tally: TurnTally = { steps: 0, failed: 0, added: 0, removed: 0, running: 0 };
  for (const message of messages) {
    if (!message.tool) continue;
    const view = callView(message.tool, live.has(message.id));
    tally.steps++;
    if (view.state === "failed") tally.failed++;
    if (view.state === "running") tally.running++;
    if (view.state === "failed") continue;
    tally.added += view.added ?? 0;
    tally.removed += view.removed ?? 0;
  }
  return tally;
}

export const stepCount = (count: number) => plural("steps", count);
export const failedCount = (count: number) => plural("failed", count);

/** Milliseconds as a step's duration: "840ms", "4.2s", "1m 05s". */
export function formatDuration(ms: number | undefined): string | undefined {
  if (ms === undefined || !Number.isFinite(ms) || ms < 0) return undefined;
  if (ms < 1_000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1_000).toFixed(ms < 10_000 ? 1 : 0)}s`;
  const seconds = Math.round(ms / 1_000);
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

/** Tokens as the context line says them: "840", "84K", "1.2M". */
export function formatTokens(count: number): string {
  if (count < 1_000) return String(Math.round(count));
  if (count < 1_000_000) return `${Math.round(count / 1_000)}K`;
  return `${(count / 1_000_000).toFixed(1)}M`;
}
