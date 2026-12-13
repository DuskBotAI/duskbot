// What the fake Claude CLI wrote about each launch (FAKE_CLAUDE_DUMP_DIR keeps one dump-<pid>.json per process). A test
// that starts several bots at once reads its own bot's launch by what it holds (the bot's id in its computer link, a
// marker in its prompt), never "the latest dump", which another launch may have just replaced.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type LaunchDump = { pid: number; prompt: unknown; systemPrompt?: string; mcpConfig: { mcpServers: Record<string, any> } | null };

/** Every launch dump in the folder that reads whole (one still being written is skipped; the next poll sees it). */
export function launchDumps(dir: string): LaunchDump[] {
  let names: string[];
  try { names = readdirSync(dir).filter((name) => /^dump-\d+\.json$/.test(name)); } catch { return []; }
  const dumps: LaunchDump[] = [];
  for (const name of names) {
    try { dumps.push(JSON.parse(readFileSync(join(dir, name), "utf8")) as LaunchDump); } catch { /* being written */ }
  }
  return dumps;
}

/** The launch whose dump contains `needle` anywhere (a bot id in its mcp config, a marker in its prompt), else null. */
export function launchDumpHolding(dir: string, needle: string): LaunchDump | null {
  return launchDumps(dir).find((dump) => JSON.stringify(dump).includes(needle)) ?? null;
}
