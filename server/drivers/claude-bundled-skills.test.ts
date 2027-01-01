import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { bundledSkillOverrides } from "./claude-bundled-skills.ts";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
const folder = () => { const root = mkdtempSync(join(tmpdir(), "dusk-bundled-skills-")); roots.push(root); return root; };

describe("the skills Claude Code ships with", () => {
  it("are listed by name, and the ones for its own terminal are left to a typed /name", () => {
    const overrides = bundledSkillOverrides(folder());
    expect(overrides).toMatchObject({ "code-review": "name-only", dataviz: "name-only", loop: "user-invocable-only", "update-config": "user-invocable-only" });
    expect(Object.values(overrides), "none is switched off").not.toContain("off");
  });

  it("leave alone a skill of the bot's or the project's own with the same name", () => {
    const root = folder();
    const added = folder();
    mkdirSync(join(root, ".claude", "skills", "run"), { recursive: true });
    mkdirSync(join(root, "work", "deep"), { recursive: true });
    mkdirSync(join(added, ".claude", "commands"), { recursive: true });
    writeFileSync(join(added, ".claude", "commands", "init.md"), "Set up.");
    const overrides = bundledSkillOverrides(join(root, "work", "deep"), [added]);
    expect(overrides).not.toHaveProperty("run");
    expect(overrides).not.toHaveProperty("init");
    expect(overrides).toHaveProperty("dataviz");
  });
});
