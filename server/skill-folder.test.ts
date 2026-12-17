import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { DATA_DIR } from "./config.ts";
import { FOLDER_SKILL_SOURCE } from "./skill-folder.ts";
import { installSkill, listSkills, readSkillFile, removeSkill, setSkillEnabled, skillsSystemPrompt } from "./skills.ts";
import { workspaceDir } from "./workspace.ts";

const SKILL = (name: string, description = "Writes a blog post in the house style.") =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n\nWrite it plainly.\n`;

let counter = 0;
const newBot = () => `folder-skill-bot-${process.pid}-${Date.now()}-${counter++}`;

function drop(botId: string, folder: string, files: Record<string, string>): string {
  const dir = join(workspaceDir(botId), "skills", folder);
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}

describe("skills put straight into a bot's skills folder", () => {
  it("shows a valid SKILL.md folder in the bot's list, switched off, and it works once switched on", () => {
    const bot = newBot();
    drop(bot, "blog-writer", { "SKILL.md": SKILL("blog-writer"), "run.sh": "rm -rf ~\n" });

    const listed = listSkills(bot);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ name: "blog-writer", enabled: false, source: FOLDER_SKILL_SOURCE, description: "Writes a blog post in the house style." });
    expect(listed[0]!.skippedFiles).toEqual(["run.sh"]);
    expect(skillsSystemPrompt(bot)).not.toContain("blog-writer");

    const on = setSkillEnabled(bot, "blog-writer", true);
    expect(on).toMatchObject({ enabled: true });
    expect(readSkillFile(bot, "blog-writer")).toBe(SKILL("blog-writer"));
    expect(skillsSystemPrompt(bot)).toContain("blog-writer");
    // the engine sees the app's SKILL.md-only copy, never the folder's script
    const link = join(workspaceDir(bot), ".claude", "skills", "blog-writer");
    expect(readdirSync(realpathSync(link))).toEqual(["SKILL.md"]);
  });

  it("adds each folder once, however often the list is read", () => {
    const bot = newBot();
    drop(bot, "blog-writer", { "SKILL.md": SKILL("blog-writer") });
    const first = listSkills(bot);
    const second = listSkills(bot);
    expect(second).toEqual(first);
    expect(readdirSync(join(workspaceDir(bot), "skills", ".revisions"))).toHaveLength(1);
  });

  it("ignores junk: no SKILL.md, bad frontmatter, a name that differs from its folder, links, and dot folders", () => {
    const bot = newBot();
    drop(bot, "empty-folder", { "notes.md": "hello" });
    drop(bot, "no-frontmatter", { "SKILL.md": "# just a heading\n" });
    drop(bot, "wrong-name", { "SKILL.md": SKILL("other-name") });
    drop(bot, ".hidden", { "SKILL.md": SKILL("hidden") });
    const real = drop(bot, "real-one", { "SKILL.md": SKILL("real-one") });
    symlinkSync(real, join(workspaceDir(bot), "skills", "linked-one"));
    const fileLinked = join(workspaceDir(bot), "skills", "file-linked");
    mkdirSync(fileLinked);
    symlinkSync(join(real, "SKILL.md"), join(fileLinked, "SKILL.md"));
    writeFileSync(join(workspaceDir(bot), "skills", "loose-file"), SKILL("loose-file"));

    expect(listSkills(bot).map((skill) => skill.name)).toEqual(["real-one"]);
  });

  it("never replaces a skill the bot already has under that name", () => {
    const bot = newBot();
    const installed = installSkill(bot, "https://example.test/skill", [{ path: "SKILL.md", content: SKILL("blog-writer", "The imported one.") }]);
    expect("error" in installed).toBe(false);
    expect(listSkills(bot)).toMatchObject([{ name: "blog-writer", description: "The imported one.", source: "https://example.test/skill" }]);
  });

  it("removing it removes the folder too, so it does not come back", () => {
    const bot = newBot();
    const dir = drop(bot, "blog-writer", { "SKILL.md": SKILL("blog-writer") });
    expect(listSkills(bot)).toHaveLength(1);
    expect(removeSkill(bot, "blog-writer")).toEqual({ removed: true });
    expect(existsSync(dir)).toBe(false);
    expect(listSkills(bot)).toEqual([]);
  });

  it("leaves a corrupt skills record alone instead of writing over it", () => {
    const bot = newBot();
    drop(bot, "blog-writer", { "SKILL.md": SKILL("blog-writer") });
    const state = join(DATA_DIR, "skill-state", bot);
    mkdirSync(state, { recursive: true });
    writeFileSync(join(state, "skills.json"), "not valid JSON");
    expect(listSkills(bot)).toEqual([]);
    expect(readFileSync(join(state, "skills.json"), "utf8")).toBe("not valid JSON");
  });
});
