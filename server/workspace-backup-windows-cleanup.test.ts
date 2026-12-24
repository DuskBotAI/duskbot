import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, sep } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPendingWorkspaceRestore, commitPendingWorkspaceRestore, createWorkspaceBackup, removeWorkspaceBackupJob, stageWorkspaceBackup } from "./workspace-backup.ts";

// what Windows answers while antivirus or the indexer still holds a file just written under .backups
const held = vi.hoisted(() => ({ match: null as ((path: string) => boolean) | null }));
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  const rmSync = vi.fn((path: fs.PathLike, options?: fs.RmOptions) => {
    const text = String(path);
    if (held.match?.(text)) {
      throw Object.assign(new Error(`ENOTEMPTY, Directory not empty: ${text} '${text}'`), { code: "ENOTEMPTY", errno: -4051, syscall: "rm", path: text });
    }
    return actual.rmSync(path, options);
  });
  return { ...actual, rmSync, default: { ...actual, rmSync } };
});

const PASSWORD = "correct horse battery staple";
const scratch: string[] = [];
function directory(): string {
  const path = mkdtempSync(join(tmpdir(), "dusk-backup-windows-"));
  scratch.push(path);
  return path;
}
const insideBackups = (path: string) => path.includes(`${sep}.backups${sep}`);
afterEach(() => {
  held.match = null;
  vi.mocked(fs.rmSync).mockClear();
  for (const root of scratch.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe("workspace backups on Windows, where a folder just written cannot be removed for a moment", () => {
  it("a staging that fails says its own cause, not the job folder it could not remove yet, and the next one goes through", async () => {
    const source = directory();
    writeFileSync(join(source, "bots.json"), "[]");
    const exported = await createWorkspaceBackup(source, { password: PASSWORD, appVersion: "2.0.0" });
    const target = directory();
    held.match = insideBackups;
    await expect(stageWorkspaceBackup(target, exported.path, { password: PASSWORD, currentAppVersion: "1.0.0" })).rejects.toThrow(/newer dusk bot version/);
    held.match = null;
    const staged = await stageWorkspaceBackup(target, exported.path, { password: PASSWORD, currentAppVersion: "2.0.0" });
    expect(staged.summary.appVersion).toBe("2.0.0");
  });

  it("a decrypted archive held open after extraction does not fail the staging", async () => {
    const source = directory();
    writeFileSync(join(source, "bots.json"), "[]");
    const exported = await createWorkspaceBackup(source, { password: PASSWORD });
    const target = directory();
    held.match = (path) => insideBackups(path) && basename(path) === "archive.tar";
    const staged = await stageWorkspaceBackup(target, exported.path, { password: PASSWORD });
    held.match = null;
    expect(readdirSync(join(target, ".backups", staged.id))).toContain("ready.json");
  });

  it("the restore at startup goes on when the preparation made at commit cannot be removed yet", async () => {
    const source = directory();
    writeFileSync(join(source, "bots.json"), JSON.stringify([{ id: "from-cloud" }]));
    const exported = await createWorkspaceBackup(source, { password: PASSWORD });
    const target = directory();
    writeFileSync(join(target, "bots.json"), JSON.stringify([{ id: "here" }]));
    const staged = await stageWorkspaceBackup(target, exported.path, { password: PASSWORD });
    commitPendingWorkspaceRestore(target, staged.id);
    const job = join(target, ".backups", staged.id);
    expect(existsSync(join(job, "apply"))).toBe(true);
    held.match = (path) => path === join(job, "apply");
    const result = applyPendingWorkspaceRestore(target);
    held.match = null;
    expect(result).toMatchObject({ restored: true, id: staged.id });
    expect(JSON.parse(readFileSync(join(target, "bots.json"), "utf8"))).toEqual([expect.objectContaining({ id: "from-cloud" })]);
    expect(readdirSync(job).filter((name) => name.startsWith("apply-stale-"))).toHaveLength(1);
    expect(vi.mocked(fs.rmSync)).toHaveBeenCalledWith(join(job, "apply"), expect.objectContaining({ recursive: true, maxRetries: expect.any(Number) }));
  });

  it("a later preparation clears what an earlier one had to leave aside", async () => {
    const source = directory();
    writeFileSync(join(source, "bots.json"), "[]");
    const exported = await createWorkspaceBackup(source, { password: PASSWORD });
    const target = directory();
    const staged = await stageWorkspaceBackup(target, exported.path, { password: PASSWORD });
    const job = join(target, ".backups", staged.id);
    fs.mkdirSync(join(job, "apply-stale-earlier", "data"), { recursive: true });
    writeFileSync(join(job, "apply-stale-earlier", "data", "left.json"), "{}");
    commitPendingWorkspaceRestore(target, staged.id);
    expect(readdirSync(job).filter((name) => name.startsWith("apply-stale-"))).toEqual([]);
  });

  it("a job removal retries what Windows holds for a moment", async () => {
    const root = directory();
    writeFileSync(join(root, "bots.json"), "[]");
    const exported = await createWorkspaceBackup(root, { password: PASSWORD });
    removeWorkspaceBackupJob(root, exported.id);
    expect(existsSync(join(root, ".backups", exported.id))).toBe(false);
    expect(vi.mocked(fs.rmSync)).toHaveBeenCalledWith(join(root, ".backups", exported.id), expect.objectContaining({ recursive: true, maxRetries: expect.any(Number) }));
  });
});
