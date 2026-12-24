// A skill folder someone put straight into a bot's skills/ folder (the bot itself, another bot, or the person) joins that
// bot's Skills list switched off. Security: only SKILL.md is read, never through a symlink and never run; the app keeps
// its own copy of those bytes, so the folder's other files never reach an engine, and a person switches it on after
// reading it, as with every other import.
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { isSkillName, parseSkillMd, SKILL_FILE_MAX_BYTES } from "../shared/skill-md.ts";
import { directoryEntryState } from "./skill-storage.ts";

export const FOLDER_SKILL_SOURCE = "folder";
const FOLDER_SKILLS_PER_SCAN = 20;
const LISTED_OTHER_FILES = 20;

export interface FolderSkill {
  name: string;
  text: string;
  /** Files beside SKILL.md, named so the person sees what was left out. */
  otherFiles: string[];
}

function readPlainFile(path: string): string | null {
  let descriptor: number | null = null;
  try {
    const before = lstatSync(path);
    if (!before.isFile() || before.size > SKILL_FILE_MAX_BYTES) return null;
    descriptor = openSync(path, constants.O_RDONLY | (process.platform === "win32" ? 0 : constants.O_NOFOLLOW ?? 0));
    const opened = fstatSync(descriptor);
    if (!opened.isFile() || opened.size > SKILL_FILE_MAX_BYTES || opened.dev !== before.dev || opened.ino !== before.ino) return null;
    return readFileSync(descriptor, "utf8");
  } catch {
    return null;
  } finally {
    if (descriptor !== null) {
      try {
        closeSync(descriptor);
      } catch {}
    }
  }
}

/** Valid skill folders under `root` that `known` does not name yet: a real folder named as its SKILL.md's frontmatter names it. */
export function folderSkills(root: string, known: ReadonlySet<string>): FolderSkill[] {
  let names: string[];
  try {
    names = readdirSync(root).filter((name) => isSkillName(name) && !known.has(name)).sort();
  } catch {
    return [];
  }
  const found: FolderSkill[] = [];
  for (const name of names) {
    if (found.length >= FOLDER_SKILLS_PER_SCAN) break;
    const folder = join(root, name);
    if (directoryEntryState(folder) !== "directory") continue;
    const text = readPlainFile(join(folder, "SKILL.md"));
    if (text === null) continue;
    const parsed = parseSkillMd(text);
    if ("error" in parsed || parsed.name !== name) continue;
    let otherFiles: string[] = [];
    try {
      otherFiles = readdirSync(folder).filter((entry) => entry !== "SKILL.md").sort().slice(0, LISTED_OTHER_FILES);
    } catch {}
    found.push({ name, text, otherFiles });
  }
  return found;
}
