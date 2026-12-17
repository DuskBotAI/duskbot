import { createHash, generateKeyPairSync } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { signRelease } from "../apps/cloud-service/src/release-signing.ts";
import { installedVersion, type UpdateProbes } from "./cli-update.ts";
import { readSelfUpdate, updateSelfUpdate } from "./self-update-state.ts";
import { createSelfUpdater, IDLE_RETRY_MS, LOOK_EVERY_MS, rollBackUnsettled, selfUpdateBlocked, type SelfUpdaterDeps } from "./self-update.ts";

const pair = generateKeyPairSync("ed25519");
const kid = "rel-test";
const x = pair.publicKey.export({ format: "jwk" }).x!;
const signingKey = `${kid}:${pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url")}`;
const FEED = "http://feed.test/releases";
const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const tgz = Buffer.from("the 0.2.47 package");
const sums = `${sha(tgz)}  duskbot-0.2.47.tgz\n`;
const files: Record<string, string | Buffer> = {
  [`${FEED}/latest.json`]: JSON.stringify({ v: 1, version: "0.2.47", sha256sums: sha(sums),
    signature: signRelease({ kind: "desktop", name: "dusk bot", version: "0.2.47", sha256: sha(sums), signedAt: 1 }, signingKey),
    cli: { version: "0.2.47", url: `${FEED}/0.2.47/duskbot-0.2.47.tgz`, sha256: sha(tgz) } }),
  [`${FEED}/0.2.47/SHA256SUMS`]: sums,
  [`${FEED}/0.2.47/duskbot-0.2.47.tgz`]: tgz,
};

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });
const temp = (name: string) => { const dir = mkdtempSync(join(tmpdir(), name)); dirs.push(dir); return dir; };

function install() {
  const prefix = temp("dusk-self-update-");
  const modules = join(prefix, "lib", "node_modules");
  const packageDir = join(modules, "duskbot");
  mkdirSync(join(packageDir, "dist-server"), { recursive: true });
  writeFileSync(join(packageDir, "package.json"), JSON.stringify({ name: "duskbot", version: "0.2.46" }));
  return { prefix, modules, packageDir, serverRoot: join(packageDir, "dist-server"), dataDir: temp("dusk-self-data-") };
}

function setup(patch: Partial<SelfUpdaterDeps> = {}, probePatch: Partial<UpdateProbes> = {}) {
  const at = install();
  const run = vi.fn(async (_file: string, args: string[]) => {
    const prefix = args.indexOf("--prefix");
    if (prefix >= 0) {
      const dir = join(args[prefix + 1]!, "lib", "node_modules", "duskbot");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "duskbot", version: "0.2.47" }));
    }
    return { code: 0, stdout: args.at(-1) === "--version" ? "0.2.47\n" : "", stderr: "" };
  });
  const env = { DUSK_RELEASE_FEED: FEED, DUSK_RELEASE_PUBLIC_KEYS: `${kid}:${x}`, DUSK_SERVE_PARENT: "1" };
  const probes: UpdateProbes = {
    current: "0.2.46", serverRoot: at.serverRoot, dataDir: at.dataDir, env, platform: "linux", home: "/home/me", isRoot: false, isTTY: false,
    fetch: vi.fn(async (url: string | URL | Request) => {
      const body = files[String(url)];
      return body === undefined ? new Response("missing", { status: 404 }) : new Response(body);
    }) as unknown as typeof fetch,
    exists: () => false, writable: () => true, run, confirm: vi.fn(async () => true),
    tmpDir: () => temp("dusk-self-dl-"), log: () => {}, error: () => {}, progress: () => {},
    ...probePatch,
  };
  const lines: string[] = [];
  let idle = true, reservable = true;
  const released = vi.fn();
  const deps: SelfUpdaterDeps = {
    install: "npm", linked: false, current: "0.2.46", serverRoot: at.serverRoot, dataDir: at.dataDir, env,
    idle: () => idle,
    reserve: () => (reservable ? released : null),
    restart: vi.fn(),
    log: (line) => lines.push(line),
    probes,
    ...patch,
  };
  return { at, deps, run, lines, released, busy(value: boolean) { idle = !value; reservable = !value; }, holdReserve(value: boolean) { reservable = !value; } };
}

describe("the server updating itself", () => {
  it("says why it does not run: another kind of install, a linked server, switched off, no serve parent, no rights", () => {
    const { deps } = setup();
    const probes = deps.probes!;
    expect(selfUpdateBlocked(deps, probes)).toBeNull();
    expect(selfUpdateBlocked({ ...deps, install: "docker" }, probes)).toMatch(/updated another way/);
    expect(selfUpdateBlocked({ ...deps, linked: true }, probes)).toMatch(/linked server/);
    expect(selfUpdateBlocked({ ...deps, env: { ...deps.env, DUSK_AUTO_UPDATE: "off" } }, probes)).toMatch(/DUSK_AUTO_UPDATE/);
    expect(selfUpdateBlocked({ ...deps, env: { ...deps.env, DUSK_SERVE_PARENT: undefined } }, probes)).toMatch(/not started by duskbot serve/);
    expect(selfUpdateBlocked(deps, { ...probes, writable: () => false })).toMatch(/cannot write/);
    expect(selfUpdateBlocked({ ...deps, serverRoot: "/srv/duskbot/dist-server" }, probes)).toMatch(/lasting npm install/);
    updateSelfUpdate(deps.dataDir, (state) => { state.automatic = false; });
    expect(selfUpdateBlocked(deps, probes)).toMatch(/duskbot update --auto/);
  });

  it("installs a newer signed release beside itself, swaps it in once idle and restarts on it", async () => {
    const t = setup();
    const updater = createSelfUpdater(t.deps);
    expect(await updater.tick()).toBe(LOOK_EVERY_MS);
    expect(installedVersion(t.at.packageDir)).toBe("0.2.47");
    expect(installedVersion(join(t.at.modules, ".duskbot-previous"))).toBe("0.2.46");
    expect(readSelfUpdate(t.at.dataDir).pending).toMatchObject({ from: "0.2.46", to: "0.2.47" });
    expect(t.deps.restart).toHaveBeenCalledOnce();
    expect(t.released).not.toHaveBeenCalled();
    expect(t.lines).toContain("update: 0.2.47 is in place; starting again on it");
    expect(await updater.tick()).toBe(LOOK_EVERY_MS);
    expect(t.deps.restart).toHaveBeenCalledOnce();
  });

  it("waits while a bot works, and installs nothing then", async () => {
    const t = setup();
    t.busy(true);
    const updater = createSelfUpdater(t.deps);
    expect(await updater.tick()).toBe(IDLE_RETRY_MS);
    expect(t.run).not.toHaveBeenCalled();
    expect(installedVersion(t.at.packageDir)).toBe("0.2.46");
  });

  it("keeps the staged copy when work starts before the swap, and swaps on a later quiet look", async () => {
    const t = setup();
    t.holdReserve(true);
    const updater = createSelfUpdater(t.deps);
    expect(await updater.tick()).toBe(IDLE_RETRY_MS);
    expect(installedVersion(t.at.packageDir)).toBe("0.2.46");
    expect(t.deps.restart).not.toHaveBeenCalled();
    t.holdReserve(false);
    expect(await updater.tick()).toBe(LOOK_EVERY_MS);
    expect(t.run.mock.calls.filter(([, args]) => args.includes("--prefix"))).toHaveLength(1);
    expect(installedVersion(t.at.packageDir)).toBe("0.2.47");
    expect(t.deps.restart).toHaveBeenCalledOnce();
  });

  it("does nothing when switched off, up to date, or the release failed here before", async () => {
    for (const patch of [
      { env: { DUSK_RELEASE_FEED: FEED, DUSK_RELEASE_PUBLIC_KEYS: `${kid}:${x}`, DUSK_SERVE_PARENT: "1", DUSK_AUTO_UPDATE: "0" } },
      { current: "0.2.47" },
    ] satisfies Partial<SelfUpdaterDeps>[]) {
      const t = setup(patch);
      expect(await createSelfUpdater(t.deps).tick()).toBe(LOOK_EVERY_MS);
      expect(t.run).not.toHaveBeenCalled();
    }
    const refused = setup();
    updateSelfUpdate(refused.at.dataDir, (state) => { state.refused.push("0.2.47"); });
    expect(await createSelfUpdater(refused.deps).tick()).toBe(LOOK_EVERY_MS);
    expect(refused.run).not.toHaveBeenCalled();
  });

  it("does not swap in a package whose bytes are not the signed ones", async () => {
    const t = setup({}, { fetch: vi.fn(async (url: string | URL | Request) => {
      const body = String(url).endsWith(".tgz") ? Buffer.from("tampered") : files[String(url)];
      return body === undefined ? new Response("missing", { status: 404 }) : new Response(body);
    }) as unknown as typeof fetch });
    await expect(createSelfUpdater(t.deps).tick()).rejects.toThrow("doesn't match the signed release");
    expect(t.run).not.toHaveBeenCalled();
    expect(installedVersion(t.at.packageDir)).toBe("0.2.46");
    expect(readSelfUpdate(t.at.dataDir).pending).toBeNull();
  });

  it("the new version keeps itself after a passed self-test", async () => {
    const t = setup();
    await createSelfUpdater(t.deps).tick();
    const booted = setup({ current: "0.2.47" });
    const after = createSelfUpdater({ ...t.deps, current: "0.2.47", restart: booted.deps.restart, log: (line) => booted.lines.push(line) });
    expect(after.settle(true)).toBe("kept");
    expect(readSelfUpdate(t.at.dataDir).pending).toBeNull();
    expect(installedVersion(t.at.packageDir)).toBe("0.2.47");
    expect(booted.deps.restart).not.toHaveBeenCalled();
    expect(booted.lines).toContain("update: updated from 0.2.46 to 0.2.47");
  });

  it("a failed self-test puts the previous version back, never tries that release again, and restarts", async () => {
    const t = setup();
    await createSelfUpdater(t.deps).tick();
    const restart = vi.fn();
    const after = createSelfUpdater({ ...t.deps, current: "0.2.47", restart });
    expect(after.settle(false)).toBe("rolled_back");
    expect(installedVersion(t.at.packageDir)).toBe("0.2.46");
    expect(readSelfUpdate(t.at.dataDir)).toMatchObject({ pending: null, refused: ["0.2.47"] });
    expect(restart).toHaveBeenCalledOnce();
    expect(existsSync(join(t.at.modules, ".duskbot-failed"))).toBe(false);
  });

  it("the serve parent puts the previous version back when the new one dies before it settles", async () => {
    const t = setup();
    await createSelfUpdater(t.deps).tick();
    const lines: string[] = [];
    expect(rollBackUnsettled(t.at.dataDir, t.at.serverRoot, "linux", installedVersion, (line) => lines.push(line))).toBe(true);
    expect(installedVersion(t.at.packageDir)).toBe("0.2.46");
    expect(readSelfUpdate(t.at.dataDir)).toMatchObject({ pending: null, refused: ["0.2.47"] });
    expect(lines.join("\n")).toContain("going back to 0.2.46");
    expect(rollBackUnsettled(t.at.dataDir, t.at.serverRoot, "linux", installedVersion, () => {})).toBe(false);
    expect(JSON.parse(readFileSync(join(t.at.packageDir, "package.json"), "utf8")).version).toBe("0.2.46");
  });
});
