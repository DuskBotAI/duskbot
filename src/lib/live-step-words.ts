import type { LocaleKey } from "@/locales";
import type { Message } from "@/state/store";
import type { LiveStatus } from "@/state/turn-status";
import { tOptional } from "./i18n";
import type { LiveActivityPhrases } from "./live-activity";
import { commandKind, commandName, sayableName, sayableSite, type CommandKind } from "../../shared/step-words";

type Tool = NonNullable<Message["tool"]>;

export const STEP_PHASE_MARK = "|";

const BROWSER = /(?:^|_)(?:browser|playwright|puppeteer|navigate|open_url|goto|click|hover|fill|type|press_key|select_option|scroll|snapshot|screenshot)(?:_|$)/i;
const NAVIGATE = /(?:^|_)(?:navigate|open_url|goto|browser_open)(?:_|$)/i;
const toolName = (tool: Pick<Tool, "name">) => tool.name.replace(/^mcp__[^_]+(?:-[^_]+)*__/, "");
const isBrowser = (tool: Pick<Tool, "name">) => BROWSER.test(toolName(tool)) || /^mcp__(?:playwright|puppeteer|browser)/i.test(tool.name);

const COMMAND_LINES: Record<CommandKind, LocaleKey> = {
  tests: "server.status.runningTests", install: "server.status.installing", check: "server.status.checkingCode",
  build: "server.status.building", start: "server.status.startingApp", git: "server.status.usingGit", files: "server.status.lookingThroughFiles",
};

/** A command in plain words, from its step target ("pnpm test", "scrape.py", "curl example.com"). */
export function commandWords(target: string | undefined): string | undefined {
  const kind = commandKind(target);
  if (kind) return tOptional(COMMAND_LINES[kind]);
  const named = commandName(target);
  if (!named) return undefined;
  return "site" in named ? tOptional("chat.activity.readingSite", { target: named.site }) : tOptional("chat.activity.runningNamed", { target: named.program });
}

const fileWords = (activity: "write" | "edit" | "read", file: string | undefined) => {
  const name = sayableName(file);
  if (!name) return undefined;
  return tOptional(activity === "write" ? "chat.activity.writingNamed" : activity === "edit" ? "chat.activity.editingNamed" : "chat.activity.readingNamed", { file: name });
};

const POOL: Record<string, string> = { command: "commands", web: "web", fetch: "page", read: "files", write: "saving", edit: "editing", browser: "browsing" };

const isCall = (message: Message) => message.kind === "activity" && Boolean(message.tool?.itemId) && !message.comm && !message.tool?.rescue;

/** The running ask's tool calls, oldest first. */
export function turnCalls(messages: readonly Message[]): Message[] {
  const asked = messages.findLastIndex((message) => message.role === "user" && message.kind === "text" && !message.steered);
  return messages.slice(asked + 1).filter(isCall);
}

/** The words for what the bot is doing right now, specific to the step, or null when the step has nothing safe and plain to
 * say. `calls` are the running ask's tool calls (turnCalls), for counts ("Reading 3 pages") and whether the browser is
 * already open. */
export function stepPhrases(status: LiveStatus | null, message: Message | undefined, calls: readonly Message[] = []): LiveActivityPhrases | null {
  const running = message?.kind === "activity" && message.tool && message.tool.ok === undefined && !message.comm ? message.tool : undefined;
  const itemId = status?.itemId ?? running?.itemId;
  const call = (itemId ? calls.find((entry) => entry.tool?.itemId === itemId)?.tool : undefined) ?? running;
  const step = status && "target" in status || status && "file" in status
    ? { activity: status.activity, target: status.file ?? status.target }
    : call?.step;
  const said = (pool: string, words: string | undefined): LiveActivityPhrases | null =>
    words ? { phase: `friendly:${pool}${STEP_PHASE_MARK}${words}`, phrases: [words] } : null;

  if (call && isBrowser(call)) {
    const site = step?.activity === "fetch" ? sayableSite(step.target) : undefined;
    if (site && NAVIGATE.test(toolName(call))) return said("openPage", tOptional("server.status.opening", { site }));
    const before = calls.findIndex((entry) => entry.tool?.itemId === call.itemId);
    const earlier = (before >= 0 ? calls.slice(0, before) : calls).some((entry) => entry.tool && isBrowser(entry.tool));
    return earlier ? null : said("browsing", tOptional("server.status.openingBrowser"));
  }
  if (!step) return null;
  switch (step.activity) {
    case "command":
      return said(POOL.command!, commandWords(step.target));
    case "web":
      return said(POOL.web!, tOptional("server.status.searchingWeb"));
    case "fetch": {
      const pages = new Set(calls.filter((entry) => entry.tool?.step?.activity === "fetch" && !isBrowser(entry.tool)).map((entry) => entry.tool!.itemId));
      if (itemId) pages.add(itemId);
      if (pages.size > 1) return said(POOL.fetch!, tOptional("server.status.readingPages", { count: pages.size }));
      const site = sayableSite(step.target);
      return site ? said(POOL.fetch!, tOptional("chat.activity.readingSite", { target: site })) : null;
    }
    case "read":
    case "write":
    case "edit":
      return said(POOL[step.activity]!, fileWords(step.activity, step.target));
    default:
      return null;
  }
}
