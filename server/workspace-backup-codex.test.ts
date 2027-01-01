import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { createWorkspaceBackup, omittedFromWorkspaceBackup, stageWorkspaceBackup } from "./workspace-backup.ts";

it("skips Codex temporary links on a VPS while keeping session files and rejecting other external links", async () => {
  const root = mkdtempSync(join(tmpdir(), "dusk-codex-backup-"));
  try {
    const source = join(root, "source");
    const target = join(root, "target");
    const home = join(source, "engine-home", ".codex");
    const tools = join(home, "tmp", "arg0-linux", "codex-arg0-example");
    mkdirSync(tools, { recursive: true });
    mkdirSync(join(home, "sessions"));
    mkdirSync(target);
    writeFileSync(join(home, "sessions", "example.jsonl"), "{}\n");
    const binary = join(root, "codex");
    writeFileSync(binary, "outside");
    symlinkSync(binary, join(tools, "apply_patch"));

    const options = { password: "isolated backup test" };
    const exported = await createWorkspaceBackup(source, options);
    const staged = await stageWorkspaceBackup(target, exported.path, options);
    const restored = join(target, ".backups", staged.id, "staged", "data", "engine-home", ".codex");
    expect(existsSync(join(restored, "tmp"))).toBe(false);
    expect(readFileSync(join(restored, "sessions", "example.jsonl"), "utf8")).toBe("{}\n");
    expect(omittedFromWorkspaceBackup("engine-home/.codex/tmp/arg0-linux/tool")).toBe(true);
    expect(omittedFromWorkspaceBackup("workspaces/project/engine-home/.codex/tmp")).toBe(false);

    symlinkSync(binary, join(home, "tmp-other"));
    await expect(createWorkspaceBackup(source, options)).rejects.toThrow(/outside the workspace/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
