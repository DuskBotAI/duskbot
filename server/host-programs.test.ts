import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { validateBotCwd } from "./bot-cwd.ts";
import { chromeHost, legacyBrowserFound } from "./browser/chrome/resolve.ts";
import { resolveAgentBrowserBinary } from "./browser-engine.ts";
import { codeTrustProblem } from "./code-trust.ts";
import { BUILT_IN_DRIVERS } from "./drivers/builtIn.ts";
import { engineProgramNames, engineProgramRefusal, hostEnvironment, hostNpmEnvironment, hostPath, hostStart, PROGRAM_REFUSED, programPlace } from "./host-programs.ts";
import { execCli, spawnCli } from "./procs.ts";
import { plainSshConfig, prepareVpsSsh } from "./vps-ssh.ts";

const NAMES = engineProgramNames(BUILT_IN_DRIVERS);
let home: string, data: string, tools: string;

const program = (path: string, body = "echo ran 1.2.3") => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  return path;
};
const run = (cli: string, args: string[] = ["--version"]) => new Promise<{ error: Error | null; stdout: string }>((done) =>
  execCli(cli, args, { timeout: 5_000, env: { ...process.env, PATH: `${join(tools, "npm", "bin")}${delimiter}${process.env.PATH}` } }, (error, stdout) => done({ error, stdout })));

beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), "dusk-host-programs-")));
  data = join(home, ".duskbot");
  tools = join(data, "tools");
  mkdirSync(tools, { recursive: true });
  vi.stubEnv("HOME", home);
  vi.stubEnv("DUSK_DATA_DIR", data);
  vi.stubEnv("DUSK_CLOUD_ROLE", "home");
  vi.stubEnv("DUSK_EXTRA_PATH", "");
  // a real home's rules, not a fixture server's
  vi.stubEnv("DUSK_ALLOW_REAL_ENGINES", "1");
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(home, { recursive: true, force: true }); });

describe.skipIf(process.platform === "win32")("programs named by the API on a Cloud home", () => {
  it("run only from the app's own folders", () => {
    const own = program(join(tools, "npm", "bin", "claude"));
    const job = program(join(data, "workspaces", "bot", ".jobs", "home", "claude"));
    const inHome = program(join(home, ".local", "bin", "claude"));
    expect(engineProgramRefusal(own, NAMES)).toBeNull();
    for (const path of [job, inHome, join(tools, "..", "workspaces", "bot", ".jobs", "home", "claude"), join(tools, "missing")]) {
      expect(engineProgramRefusal(path, NAMES), path).toBe(PROGRAM_REFUSED);
    }
  });

  it("are judged by the file they lead to, link by link", () => {
    const job = program(join(data, "workspaces", "bot", "claude"));
    const own = program(join(tools, "standalone", "claude"));
    symlinkSync(job, join(tools, "out"));
    symlinkSync(own, join(data, "workspaces", "bot", "in"));
    symlinkSync(own, join(tools, "claude"));
    symlinkSync(join(tools, "loop"), join(tools, "loop"));
    expect(programPlace(join(tools, "out"))).toBeNull();
    expect(programPlace(join(data, "workspaces", "bot", "in"))).toBeNull();
    expect(programPlace(join(tools, "loop"))).toBeNull();
    expect(programPlace(join(tools, "claude"))).toBe("app");
  });

  it("are never a command line, a shell or another program of the system", () => {
    for (const cli of ["bash -c true", "/bin/sh", "/usr/bin/env", "/bin/sh -c true", "claude --settings x", "sh", "env", "./claude", "~/claude", "\"claude\"", "claude\u0000x", "cla\tude"]) {
      expect(engineProgramRefusal(cli, NAMES), cli).toBe(PROGRAM_REFUSED);
    }
  });

  it("may be an engine by its own name, or nothing at all", () => {
    for (const cli of ["claude", "codex", " claude ", ""]) expect(engineProgramRefusal(cli, NAMES), cli).toBeNull();
    expect(engineProgramRefusal("codex", engineProgramNames([]))).toBe(PROGRAM_REFUSED);
  });

  it("are checked again as they start", async () => {
    const job = program(join(data, "workspaces", "bot", "claude"), `echo ran > ${join(home, "ran")}`);
    expect((await run(job)).error).toMatchObject({ code: "EACCES" });
    expect(() => spawnCli(job, [], { stdio: ["pipe", "pipe", "pipe"] })).toThrow(PROGRAM_REFUSED);
    expect(existsSync(join(home, "ran"))).toBe(false);
  });

  it("run where the app installed them, with the fields execFile gives an error", async () => {
    program(join(tools, "npm", "bin", "claude"));
    expect(await run("claude")).toEqual({ error: null, stdout: "ran 1.2.3\n" });
    const failing = program(join(tools, "npm", "bin", "codex"), "echo no >&2; exit 3");
    expect((await run(failing)).error).toMatchObject({ code: 3, killed: false, stderr: "no\n" });
    expect((await run("dusk-no-such-engine")).error).toMatchObject({ code: "ENOENT" });
  });

  it("are stopped at the time limit, with what they started", async () => {
    const slow = program(join(tools, "npm", "bin", "claude"), "sleep 30 & sleep 30");
    const failure = await new Promise<Error | null>((done) => execCli(slow, [], { timeout: 200, killSignal: "SIGKILL" }, (error) => done(error)));
    expect(failure).toMatchObject({ killed: true });
  });

  it("change nothing on a person's own computer", async () => {
    vi.stubEnv("DUSK_CLOUD_ROLE", "");
    const own = program(join(home, "my tools", "wrapper"));
    expect(engineProgramRefusal(own, NAMES)).toBeNull();
    expect(engineProgramRefusal("my-agent acp", NAMES)).toBeNull();
    expect(await run(own)).toEqual({ error: null, stdout: "ran 1.2.3\n" });
    expect(hostPath("/a:/b")).toBe("/a:/b");
    expect(hostEnvironment({ PATH: "/a" })).toEqual({ PATH: "/a" });
    expect(hostNpmEnvironment()).toEqual({});
  });
});

describe.skipIf(process.platform === "win32")("the server's own tools on a Cloud home", () => {
  it("are looked up only where no bot writes", () => {
    const bots = join(home, ".local", "bin"), own = join(tools, "npm", "bin");
    mkdirSync(bots, { recursive: true });
    mkdirSync(own, { recursive: true });
    const path = hostPath([bots, own, "/usr/bin", "relative", "/tmp"].join(delimiter)).split(delimiter);
    expect(path).toEqual([own, "/usr/bin", dirname(process.execPath)]);
  });

  it("never start from a bot's folder", () => {
    expect(() => hostStart(program(join(home, "docker")))).toThrow(PROGRAM_REFUSED);
    program(join(home, "bin", "docker"), "echo mine");
    expect(hostStart("docker", { PATH: join(home, "bin") }).PATH).toBe(dirname(process.execPath));
  });

  it("take no browser engine or Chrome from a folder of the bots'", () => {
    const bots = join(home, "bin"), engine = program(join(bots, "agent-browser")), env = { PATH: bots };
    const chromes = { ...chromeHost({ dataDir: data, env: { HOME: home }, platform: "linux" }), exists: () => false, list: (folder: string) => (folder === join(home, ".cache", "ms-playwright") ? ["chromium-1200"] : []) };
    expect(resolveAgentBrowserBinary({ dataDir: data, env })).toBeNull();
    expect(legacyBrowserFound(chromes)).toBe(false);
    vi.stubEnv("DUSK_CLOUD_ROLE", "");
    expect(resolveAgentBrowserBinary({ dataDir: data, env })).toBe(engine);
    expect(legacyBrowserFound(chromes)).toBe(true);
  });

  it("read their settings from the server's folder, not HOME", () => {
    expect(hostEnvironment({ PATH: "/usr/bin" }).DOCKER_CONFIG).toBe(join(data, "host", "docker"));
    const npm = hostNpmEnvironment();
    expect(readFileSync(npm.npm_config_userconfig!, "utf8")).toBe("");
    expect(npm.npm_config_userconfig).not.toBe(npm.npm_config_globalconfig);
  });

  it("take only plain connection settings from ~/.ssh/config", () => {
    const text = "# mine\nHost box\n  HostName 10.0.0.1\n  User me\n  ProxyCommand run %h\n  Include other\n  LocalCommand run\nMatch exec \"run\"\n  User other\nHost two\n  Port=22\n";
    expect(plainSshConfig(text)).toBe("Host box\n  HostName 10.0.0.1\n  User me\nHost two\n  Port=22");
    mkdirSync(join(home, ".ssh"));
    writeFileSync(join(home, ".ssh", "config"), text);
    const config = readFileSync(prepareVpsSsh(data, "/usr/bin").configPath!, "utf8");
    expect(config).not.toContain(join(home, ".ssh"));
    expect(readFileSync(join(data, "ssh", "user-config"), "utf8")).not.toMatch(/ProxyCommand|Include|Match|LocalCommand/);
  });
});

describe("the system's own files", () => {
  const stat = (own: Record<string, { uid: number; mode: number }>) => (path: string) => own[path] ?? { uid: 0, mode: 0o40755 };
  it("count only while root alone can write them", () => {
    expect(codeTrustProblem(["/usr/bin/codex"], "/data", stat({}))).toBeNull();
    expect(codeTrustProblem(["/usr/bin/codex"], "/data", stat({ "/usr/bin": { uid: 990, mode: 0o40755 } }))).toBe("/usr/bin is not root's");
  });
});

it.skipIf(process.platform === "win32")("a working folder on a Cloud home is never one the server runs from", () => {
  // DATA_DIR is read once, so only the folders above it can be told here; bot-box/plan.test.ts holds the rest
  expect(validateBotCwd(home)).toMatchObject({ ok: true });
  expect(validateBotCwd(dirname(home))).toMatchObject({ ok: false });
});
