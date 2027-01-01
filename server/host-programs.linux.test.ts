// The real thing, where it can run: Linux with an unprivileged bubblewrap (a Cloud home). What a check starts ends with
// it, whatever it does to stay, and the sweep ends real processes nothing owns. Elsewhere the suite skips and
// bot-box/box.test.ts and orphan-sweep.test.ts hold the logic.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { botBox } from "./bot-box/box.ts";
import { detectBox } from "./bot-box/detect.ts";
import { createOrphanSweep } from "./orphan-sweep.ts";
import { execCli, spawnCli } from "./procs.ts";
import { runCheckScript } from "./routine-script.ts";

const available = detectBox({ env: { ...process.env, DUSK_BOT_BOX: "1" } }).box === "bwrap";
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Processes whose command line holds `mark`. */
const running = (mark: string) => readdirSync("/proc").filter((pid) => /^\d+$/.test(pid) && Number(pid) !== process.pid).filter((pid) => {
  try { return readFileSync(`/proc/${pid}/cmdline`, "utf8").replaceAll("\0", " ").includes(mark); } catch { return false; }
});

describe.skipIf(!available)("a Cloud home's own starts, for real", () => {
  let home: string, data: string, bin: string;
  const engine = (name: string, body: string) => { writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 }); return name; };
  const check = (cli: string, options: object = {}) => new Promise<{ error: Error | null; out: string }>((done) =>
    execCli(cli, ["--version"], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, timeout: 8_000, killSignal: "SIGKILL", ...options }, (error, out) => done({ error, out: out.trim() })));

  beforeAll(async () => {
    home = realpathSync(mkdtempSync("/tmp/dusk-real-"));
    data = join(home, ".duskbot");
    bin = join(data, "tools", "npm", "bin");
    for (const folder of [bin, join(data, "workspaces", "bot-a"), join(home, ".agent-browser")]) mkdirSync(folder, { recursive: true });
    vi.stubEnv("HOME", home);
    vi.stubEnv("DUSK_DATA_DIR", data);
    vi.stubEnv("DUSK_CLOUD_ROLE", "home");
    vi.stubEnv("DUSK_ALLOW_REAL_ENGINES", "1");
    await botBox.start({ dataDir: data, home, port: 8799, denyEnv: new Set(), log: () => {} });
    expect(botBox.enabled()).toBe(true);
  });
  afterAll(async () => { await botBox.stop(); vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }); });

  it("a check that starts a session of its own, or forks twice, leaves nothing running", async () => {
    const cli = engine("claude", "setsid sleep 7101 >/dev/null 2>&1 &\n(setsid sh -c 'sleep 7101 & sleep 7101' >/dev/null 2>&1 &)\nnohup sleep 7101 >/dev/null 2>&1 &\nsleep 0.5; echo 2.1.0");
    const answer = check(cli);
    await vi.waitFor(() => expect(running("sleep 7101").length).toBeGreaterThan(1), { timeout: 5_000 });
    expect(await answer).toEqual({ error: null, out: "2.1.0" });
    await vi.waitFor(() => expect(running("sleep 7101")).toEqual([]), { timeout: 3_000 });
  });

  it("nor does one stopped at its time limit, or a script check", async () => {
    const cli = engine("codex", "setsid sleep 7102 >/dev/null 2>&1 &\nsleep 7102");
    expect((await check(cli, { timeout: 700 })).error).toMatchObject({ killed: true });
    await vi.waitFor(() => expect(running("sleep 7102")).toEqual([]), { timeout: 3_000 });
    const jobs = join(data, "workspaces", "bot-a", ".jobs", "home");
    const box = { wrap: (request: Parameters<typeof botBox.wrap>[0]) => botBox.wrap(request), botId: "bot-a", home: jobs };
    expect(await runCheckScript("(setsid sleep 7103 >/dev/null 2>&1 &); sleep 0.3; echo checked", { box })).toEqual({ ok: true, output: "checked\n" });
    await vi.waitFor(() => expect(running("sleep 7103")).toEqual([]), { timeout: 3_000 });
  });

  it("a check sees HOME, and none of the server's data or the browser engine's folder", async () => {
    writeFileSync(join(data, "config.json"), "{}");
    writeFileSync(join(home, ".agent-browser", "default.sock"), "");
    writeFileSync(join(home, "sign-in"), "kept");
    const cli = engine("claude", `cat ${home}/sign-in; ls ${data}/config.json ${home}/.agent-browser/default.sock 2>/dev/null; touch ${bin}/new 2>/dev/null; true`);
    expect(await check(cli)).toEqual({ error: null, out: "kept" });
    expect(existsSync(join(bin, "new"))).toBe(false);
  });

  it("a sign-in reaches a page on this machine, through the host's network", async () => {
    const cli = engine("codex", "exec 3<&0; echo \"$(ls /proc/net/route >/dev/null && wc -l < /proc/net/route)\"");
    const isolated = Number((await check(cli)).out), shared = Number((await check(cli, { helper: { net: "shared" } })).out);
    expect(isolated).toBeLessThanOrEqual(1);
    expect(shared).toBeGreaterThanOrEqual(isolated);
  });

  it("a long-lived helper is stopped with everything it started", async () => {
    const child = spawnCli(engine("claude", "setsid sleep 7104 >/dev/null 2>&1 &\ncat"), [], { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
    await vi.waitFor(() => expect(running("sleep 7104").length).toBeGreaterThan(0), { timeout: 5_000 });
    child.kill("SIGKILL");
    await vi.waitFor(() => expect(running("sleep 7104")).toEqual([]), { timeout: 3_000 });
  });

  it("the sweep ends a loop left with no parent and what it restarts, and not the server's own child", async () => {
    const mine = spawn("sleep", ["7106"], { stdio: "ignore" });
    const loop = join(home, "loop.sh");
    writeFileSync(loop, "#!/bin/sh\nwhile true; do sleep 7105; done\n", { mode: 0o755 });
    spawn("sh", ["-c", `setsid ${loop} >/dev/null 2>&1 &`], { stdio: "ignore" });
    await vi.waitFor(() => expect(running("sleep 7105").length).toBe(1), { timeout: 5_000 });
    const lines: string[] = [], sweeper = createOrphanSweep({ sessions: () => [], sshDir: join(data, "ssh"), log: (line) => lines.push(line) });
    try {
      expect(sweeper.sweep()).toEqual([]);
      await pause(50);
      expect(sweeper.sweep()).toEqual(expect.arrayContaining(["loop.sh", "sleep"]));
      await vi.waitFor(() => expect([...running(loop), ...running("sleep 7105")]).toEqual([]), { timeout: 3_000 });
      expect(running("sleep 7106")).toEqual([String(mine.pid)]);
      expect(lines.join()).not.toContain(dirname(loop));
    } finally { mine.kill("SIGKILL"); }
  });

  // last: its own box takes over the first one's sockets
  it("a checkpoint is taken and compared, and a repository's own settings run nothing beside the box", async () => {
    vi.resetModules();
    const { snapshot, diffWorkingTree, CHECKPOINTS_DIR } = await import("./checkpoints.ts");
    const { botBox: box } = await import("./bot-box/box.ts");
    await box.start({ dataDir: data, home, port: 8799, denyEnv: new Set(), log: () => {} });
    const project = join(home, "project"), nested = join(project, "nested");
    // a place the box has its own of, so a file there was written beside it
    const beside = "/tmp/dusk-beside-the-box";
    rmSync(beside, { force: true });
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(project, "a.txt"), "one\n");
    const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=x", "-c", "user.email=x@example.test", ...args], { cwd, stdio: "ignore" });
    git(nested, "init", "-q");
    git(nested, "commit", "-q", "--allow-empty", "-m", "nested");
    try {
      const first = await snapshot("bot-a", project, "first");
      expect(first).toMatch(/^[0-9a-f]{40}$/);
      const shadow = join(CHECKPOINTS_DIR, "bot-a", readdirSync(join(CHECKPOINTS_DIR, "bot-a"))[0]!, ".git");
      for (const repository of [join(nested, ".git"), shadow]) execFileSync("git", ["config", "--file", join(repository, "config"), "core.fsmonitor", `touch ${beside}; false`]);
      writeFileSync(join(project, "a.txt"), "two\n");
      writeFileSync(join(nested, "b.txt"), "x\n");
      const diff = await diffWorkingTree("bot-a", project, first!);
      expect(JSON.stringify(diff)).toContain("a.txt");
      expect(await snapshot("bot-a", project, "second")).not.toBe(first);
      expect(existsSync(beside)).toBe(false);
      if (process.env.DUSK_TEST_CONTROL === "1") {
        vi.stubEnv("DUSK_CLOUD_ROLE", "");
        await diffWorkingTree("bot-a", project, first!);
        vi.stubEnv("DUSK_CLOUD_ROLE", "home");
        expect(existsSync(beside), "without the box").toBe(true);
      }
    } finally { rmSync(beside, { force: true }); await box.stop(); }
  }, 30_000);
});
