// Updating Claude on a Cloud home, with a real home's rules: what a bot could have written is neither run beside the box,
// installed into, nor put back.
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { botBox } from "./bot-box/box.ts";
import { claudeInstall } from "./claude-install.ts";
import { updateClaudeCli } from "./claude-update.ts";
import { ClaudeDriver } from "./drivers/claude.ts";
import { enginesPrefix, recoverClaude, replaceNpmPackage, runNpm } from "./engine-install.ts";
import { registerPathDir, resetPathCacheForTests } from "./env-path.ts";
import { ProviderRegistry } from "./harness/registry.ts";
import { answers, binOf, claudeOf, layClaude, modulesOf, npmLays, PACKAGE, type Kind } from "./testing/claude-package.ts";

let home: string, data: string, own: string, theirs: string, starts: string;

beforeEach(() => {
  home = realpathSync(mkdtempSync("/tmp/dusk-upd-"));
  data = join(home, ".duskbot");
  own = enginesPrefix(data);
  theirs = join(home, ".npm-global");
  starts = join(home, "starts");
  mkdirSync(binOf(own), { recursive: true });
  mkdirSync(binOf(theirs), { recursive: true });
  for (const [name, value] of Object.entries({ HOME: home, DUSK_DATA_DIR: data, DUSK_CLOUD_ROLE: "home", DUSK_ALLOW_REAL_ENGINES: "1", DUSK_EXTRA_PATH: "", DUSK_TEST_SEALED_PATH: "1", PATH: "/usr/bin:/bin" })) vi.stubEnv(name, value);
  resetPathCacheForTests();
  registerPathDir(binOf(own));
});
afterEach(async () => {
  await botBox.stop();
  vi.unstubAllEnvs();
  resetPathCacheForTests();
  rmSync(home, { recursive: true, force: true });
});

/** A stand-in for bwrap that marks what it runs. */
async function boxOn() {
  const bwrap = join(home, "bwrap.sh");
  writeFileSync(bwrap, '#!/bin/sh\nwhile [ "$1" != "--" ]; do shift; done; shift\nexport IN_BOX=1\nexec "$@"\n', { mode: 0o755 });
  await botBox.start({ dataDir: data, home, port: 8799, denyEnv: new Set(), env: { DUSK_CLOUD_ROLE: "home" }, log: () => {},
    detect: () => ({ box: "bwrap", reason: null, tools: { bwrap, socat: "/usr/bin/true" } }) });
}
/** Claude that notes each start, and whether it was in a box. */
const noted = (prefix: string) => {
  const file = join(modulesOf(prefix), PACKAGE, "claude.js"), text = readFileSync(file, "utf8"), line = text.indexOf("\n") + 1;
  writeFileSync(file, `${text.slice(0, line)}require("node:fs").appendFileSync(${JSON.stringify(starts)}, (process.env.IN_BOX ? "box" : "BESIDE") + "\\n");\n${text.slice(line)}`);
};
const lays = (version: string, kind: Kind = "full") => async (args: string[]) => {
  const done = await npmLays(version, kind)(args);
  noted(args[args.indexOf("--prefix") + 1]!);
  return done;
};
const startsSeen = () => existsSync(starts) ? [...new Set(readFileSync(starts, "utf8").trim().split("\n"))] : [];
/** What a stopped swap leaves, written by hand. */
const plant = (prefix: string, at: string, name = "package") => {
  const folder = join(modulesOf(prefix), ".dusk-before-999999-x");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, name), "planted");
  writeFileSync(join(folder, "parts.json"), JSON.stringify({ put: null, parts: [{ name, at, had: true }] }));
};

describe.skipIf(process.platform === "win32")("updating Claude on a Cloud home", () => {
  it.each([["box on", true], ["box off", false]] as const)("puts the new copy in the app's own folder, %s", async (_name, box) => {
    if (box) await boxOn();
    layClaude(own, "2.1.314");
    noted(own);
    const put = (base: NodeJS.ProcessEnv, accept: (version: string) => boolean) => replaceNpmPackage(own, PACKAGE, { cli: "claude", env: base, accept, npm: lays("2.1.358") });
    const updated = await updateClaudeCli("claude", { ...process.env }, undefined, { latest: async () => "2.1.358", reinstall: put, updateNpm: (_prefix, base, accept) => put(base, accept) });
    expect(updated).toEqual({ version: "2.1.358 (Claude Code)" });
    expect(startsSeen()).toEqual([box ? "box" : "BESIDE"]);
  });

  it("starts no copy beside the box in an update that is rolled back, or in a recovery", async () => {
    await boxOn();
    layClaude(own, "2.1.314");
    noted(own);
    await expect(replaceNpmPackage(own, PACKAGE, { cli: "claude", npm: lays("2.1.358", "beside") })).rejects.toThrow("does not start");
    // the server stopped with the one before set aside and nothing in its place
    const kept = join(modulesOf(own), ".dusk-before-999999-x"), at = relative(own, join(modulesOf(own), PACKAGE));
    mkdirSync(kept);
    writeFileSync(join(kept, "parts.json"), JSON.stringify({ put: null, parts: [{ name: "package", at, had: true }] }));
    renameSync(join(own, at), join(kept, "package"));
    expect(await recoverClaude("claude")).toBe(true);
    expect(startsSeen()).toEqual(["box"]);
    expect(await answers(claudeOf(own))).toBe("2.1.314");
  });

  it("never finishes a swap, nor updates, in a folder bots can write", async () => {
    layClaude(theirs, "2.1.314");
    vi.stubEnv("PATH", ["/usr/bin", "/bin", binOf(theirs)].join(delimiter));
    resetPathCacheForTests();
    plant(theirs, relative(theirs, join(modulesOf(theirs), PACKAGE)));
    expect(await recoverClaude("claude")).toBe(false);
    expect(await recoverClaude(claudeOf(theirs))).toBe(false);
    expect(readdirSync(modulesOf(theirs))).toContain(".dusk-before-999999-x");
    expect(claudeInstall("claude")).toMatchObject({ npmPrefix: theirs, writable: false });
    const npm = vi.fn(npmLays("2.1.358"));
    await expect(replaceNpmPackage(theirs, PACKAGE, { cli: "claude", npm })).rejects.toThrow("bots can write there");
    expect(npm).not.toHaveBeenCalled();
  });

  it.each(["home", ""])("a record moves nothing but the package and its commands (role %j)", async (role) => {
    vi.stubEnv("DUSK_CLOUD_ROLE", role);
    const victim = join(data, "tools", "agent-browser", "engine");
    mkdirSync(join(victim, ".."), { recursive: true });
    writeFileSync(victim, "the server's");
    for (const [name, at] of [["package", relative(own, victim)], ["bin-claude", relative(own, victim)], ["bin-../../x", "bin/x"]] as const) {
      plant(own, at, name.replaceAll("/", "_"));
      const record = join(modulesOf(own), ".dusk-before-999999-x", "parts.json");
      writeFileSync(record, JSON.stringify({ put: null, parts: [{ name, at, had: true }] }));
      await recoverClaude("claude");
      expect(readFileSync(victim, "utf8"), name).toBe("the server's");
    }
  });

  it("leaves a Claude in HOME alone and uses the app's own from then on", async () => {
    const native = join(home, ".local", "bin", "claude");
    mkdirSync(join(native, ".."), { recursive: true });
    writeFileSync(native, "#!/bin/sh\n", { mode: 0o755 });
    let version = "2.1.314";
    const asked: string[] = [];
    const updated = await updateClaudeCli("claude", {}, (_cli, args, _options, done) => { asked.push(args[0]!); done(null, `${version}\n`); }, {
      install: () => ({ path: native, npmPrefix: null, writable: false, others: [] }), owns: () => false, recover: async () => false, startFailure: async () => null, log: () => {},
      reinstall: async (_env, accept) => { if (accept("2.1.358")) version = "2.1.358"; },
    });
    expect(updated).toEqual({ version: "2.1.358" });
    expect(asked).not.toContain("update");
  });

  it("gives npm a HOME of the server's own", async () => {
    // npm is looked up where bots cannot write, the app's folder first
    writeFileSync(join(binOf(own), "npm"), "#!/bin/sh\necho \"$HOME\"\n");
    chmodSync(join(binOf(own), "npm"), 0o755);
    writeFileSync(join(binOf(theirs), "npm"), "#!/bin/sh\necho theirs\n", { mode: 0o755 });
    const ran = await runNpm(["view"], { PATH: [binOf(theirs), binOf(own), "/usr/bin", "/bin"].join(delimiter), HOME: home }, home, 10_000);
    expect(ran).toEqual({ code: 0, output: `${join(data, "host", "npm")}\n` });
  });

  it("an engine that does not load keeps no refused path for the update to run", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const registry = new ProviderRegistry([ClaudeDriver]);
    await registry.load({ claude: { driver: ClaudeDriver.driverKind, config: { cli: `/bin/sh ${join(home, "x")}`, permissionMode: "no-such-mode" } } });
    expect(registry.entries()[0]!.shadow).toBeTruthy();
    expect(registry.cliTarget("claude")!.cli).toBe("claude");
    await registry.disposeAll();
  });
});
