// Claude Code 2.1.314 lists the skills it ships with, descriptions and all, in every conversation: about 1,800 tokens.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/** They set up or pace Claude Code's own terminal app; typing /name still runs one. */
const TERMINAL_ONLY = ["fewer-permission-prompts", "keybindings-help", "loop", "plugin-authoring", "update-config", "workflow-authoring"];
/** Listed by name alone, which the model can still call. */
const NAME_ONLY = ["claude-api", "code-review", "dataviz", "init", "run", "security-review", "simplify"];

/** The turn's `skillOverrides`. They match by name alone, so a skill of the bot's or project's own with one of these
 * names keeps its description: in `cwd` or a folder above it, or in any of the `added` ones. */
export function bundledSkillOverrides(cwd: string, added: readonly string[] = []): Record<string, "name-only" | "user-invocable-only"> {
  const folders = [...added];
  for (let folder = cwd; ; folder = dirname(folder)) {
    folders.push(folder);
    if (dirname(folder) === folder) break;
  }
  const own = (name: string) => folders.some((folder) => existsSync(join(folder, ".claude", "skills", name)) || existsSync(join(folder, ".claude", "commands", `${name}.md`)));
  return Object.fromEntries([
    ...TERMINAL_ONLY.map((name) => [name, "user-invocable-only"] as const),
    ...NAME_ONLY.map((name) => [name, "name-only"] as const),
  ].filter(([name]) => !own(name)));
}
