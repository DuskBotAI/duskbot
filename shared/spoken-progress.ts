// What a call says while a bot works. Only what gets spoken: the chat's written step labels stay as they are.

/** "human": short rotating lines; "detailed": what each step is, never a raw tool id; "off": nothing while it works. */
export const SPOKEN_PROGRESS = ["human", "detailed", "off"] as const;
export type SpokenProgress = (typeof SPOKEN_PROGRESS)[number];
export const DEFAULT_SPOKEN_PROGRESS: SpokenProgress = "human";

export function spokenProgressOf(value: unknown): SpokenProgress {
  return SPOKEN_PROGRESS.includes(value as SpokenProgress) ? value as SpokenProgress : DEFAULT_SPOKEN_PROGRESS;
}

/** The lines a call can say, by key; the app reads each through its locale (call.progress.*). */
export type ProgressLineKey = "checking" | "stillChecking" | "online" | "team" | "working";

const bareName = (toolName: string) => toolName.replace(/^mcp__[^_]+(?:-[^_]+)*__/, "").trim();

const WEB_SEARCH = /^(web_?search|websearch|search_web)$/i;
const ASK_BOT = /^ask_bot$/i;

const PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(bash|powershell|shell|terminal|run_command|execute|computer_exec)$/, "running a command"],
  [/^(read|read_file|view)$/, "reading a file"],
  [/^(write|create_file)$/, "writing a file"],
  [/^(edit|apply_patch|str_replace|multiedit)$/, "editing a file"],
  [/^(grep|search|glob|find)$/, "searching"],
  [/^(web_?search|websearch)$/, "searching the web"],
  [/^(web_?fetch|fetch)$/, "reading a page"],
  [/^screenshot$/, "looking at the screen"],
  [/^(click|type_text|press_key|scroll|computer_batch)$/, "using the computer"],
  [/^open_url$/, "opening a page"],
  [/^list_bots$/, "checking who's around"],
  [/^trigger$/, "working on an automation"],
  [/^trigger_info$/, "checking automations"],
  [/^delete_trigger$/, "deleting an automation"],
  [/^ask_bot$/, "asking a teammate"],
];

/** A known tool's plain phrase ("reading a file"), or null for a tool this list does not know. */
export function toolPhrase(toolName: string): string | null {
  const bare = bareName(toolName).toLowerCase();
  if (!bare) return null;
  for (const [pattern, phrase] of PHRASES) if (pattern.test(bare)) return phrase;
  return null;
}

/**
 * The line to say for a step the bot just started, or null to say nothing. `previous` is the last progress line this
 * call said: the same line never plays twice in a row. `say` turns a line key into words in the app's language.
 */
export function spokenProgressLine(
  toolName: string,
  mode: SpokenProgress,
  previous: string | null,
  say: (key: ProgressLineKey) => string,
): string | null {
  if (mode === "off") return null;
  const differs = (line: string | null) => (line && line !== previous ? line : null);
  if (mode === "detailed") return differs(toolPhrase(toolName) ?? say("working"));

  const bare = bareName(toolName);
  const special = WEB_SEARCH.test(bare) ? say("online") : ASK_BOT.test(bare) ? say("team") : null;
  return differs(special) ?? differs(say("checking")) ?? differs(say("stillChecking"));
}
