import { CLOUD_HOME } from "../../../electron/legacy-names.mjs";
import { execFileSync } from "node:child_process";
import { createHash, createPublicKey, generateKeyPairSync } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPUTER_CHECK_MARK, DESKTOP_IMAGE_STATUS, HOME_NODE_BIN, RUN_FAILURES_MARK, runFailuresCommand, SELF_TEST_CHECKS_MARK, SELF_TEST_CHECKS_COMMAND, homeControlScript, homeSetupScript, HOME_CONTROL, HOME_SCREEN_DIRECT_PORTS } from "./home.ts";
import { createReleaseFile, DUE_RUN_GUARD_MS, FORCE_UPDATE_MAX_MS, SELF_TEST_WAIT_MS, MISBLAMED, PERSON_HOLD_MAX_MS, QUIET_TRIAL_MS, WAKE_START_WAIT_MS, WORK_HOLD_MAX_MS, type HomeRelease } from "./home-update.ts";
import { COMPUTER_CHECK_MS } from "./computer-health.ts";
import { signRelease, type ReleaseKey } from "./release-signing.ts";
import { createPolicySource, signPolicy, verifyPolicy } from "./update-policy.ts";
import { homeFixture, cleanup } from "./test-fixture.ts";
import { shellQuote } from "../../dashboard/server/clouds/bootstrap.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";

const { privateKey } = generateKeyPairSync("ed25519");
const signing = `test-rel:${privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url")}`;
const keys: ReleaseKey[] = [{ kid: "test-rel", x: createPublicKey(privateKey).export({ format: "jwk" }).x! }];
const sha = (v: string) => createHash("sha256").update(`pkg-${v}`).digest("hex");
const release = (version: string): HomeRelease => ({ sha256: sha(version), url: `https://packages.example.test/${version}.tgz`,
  signature: signRelease({ kind: "home-package", name: "omb-home", version, sha256: sha(version), signedAt: 1 }, signing) });

async function updating(options: { policy?: { serial: number; floor: string | null; blocked: string[] } } = {}) {
  let offered: HomeRelease | null = null;
  const dir = mkdtempSync(join(tmpdir(), "dusk-policy-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  const policyFile = join(dir, "policy.json");
  if (options.policy) writeFileSync(policyFile, JSON.stringify(signPolicy(options.policy, signing)));
  const f = await homeFixture({ releaseKeys: keys, settings: { package: release("1.0.0") }, release: () => offered, updatePolicy: createPolicySource(policyFile, keys, () => {}) });
  const { c } = await f.paid();
  // a quiet home: nobody on it, nothing running
  f.power.busy = [];
  const commands = () => f.api.requests.filter(r => r.path.endsWith("/exec")).map(r => (r.body as { cmd: string }).cmd);
  const actions = () => f.audit.entries(c.id).filter(e => e.action.startsWith("update_") && e.action !== "update_policy").map(e => `${e.action}:${e.reason}`);
  /** one reconcile with the home's power read due */
  const pass = async () => { f.advance(61_000); c.nextAttemptAt = 0; await f.service.reconcile(); };
  return { f, c, commands, actions, pass, offer: (r: HomeRelease | null) => { offered = r; }, policyFile,
    setPolicy: (p: { serial: number; floor: string | null; blocked: string[]; paused?: boolean }) => { writeFileSync(policyFile, JSON.stringify(signPolicy(p, signing))); } };
}
const version = (c: StoredCloud) => c.managed!.update?.guard.current?.version ?? null;

describe("a new cloud's setup", () => {
  async function created(offered: HomeRelease | null, options: { failing?: string; policy?: { serial: number; floor: string | null; blocked: string[] } } = {}) {
    const dir = mkdtempSync(join(tmpdir(), "dusk-policy-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const policyFile = join(dir, "policy.json");
    if (options.policy) writeFileSync(policyFile, JSON.stringify(signPolicy(options.policy, signing)));
    const f = await homeFixture({ releaseKeys: keys, settings: { package: release("1.0.0") }, release: () => offered, updatePolicy: createPolicySource(policyFile, keys, () => {}) });
    if (options.failing) {
      const failing = options.failing;
      f.api.onExec(({ cmd }) => cmd.includes("omb-home install") && cmd.includes(failing) ? { exitCode: 1, stdout: "signature refused\n" } : null);
    }
    const { c } = await f.paid();
    const installs = f.api.requests.filter(r => r.path.endsWith("/exec")).map(r => (r.body as { cmd: string }).cmd).filter(cmd => cmd.includes("omb-home install"));
    return { f, c, installs };
  }

  it("installs the newest release it is offered, not the package the service started with", async () => {
    const t = await created(release("1.2.0"));
    expect(t.installs).toHaveLength(1);
    expect(t.installs[0]).toContain(sha("1.2.0"));
    expect(t.c.managed!.installed).toBe(sha("1.2.0"));
    expect(t.c.status).toBe("running");
  });

  it("keeps the start package when the newest is blocked, its signature does not verify, or it will not install", async () => {
    const blocked = await created(release("1.2.0"), { policy: { serial: 1, floor: null, blocked: ["1.2.0"] } });
    expect(blocked.c.managed!.installed).toBe(sha("1.0.0"));
    const forged = await created({ ...release("1.2.0"), signature: release("1.1.0").signature });
    expect(forged.c.managed!.installed).toBe(sha("1.0.0"));
    const refused = await created(release("1.2.0"), { failing: sha("1.2.0") });
    expect(refused.installs.map(cmd => cmd.includes(sha("1.2.0")) ? "1.2.0" : cmd.includes(sha("1.0.0")) ? "1.0.0" : "?")).toEqual(["1.2.0", "1.0.0"]);
    expect(refused.c.managed!.installed).toBe(sha("1.0.0"));
    expect(refused.c.status).toBe("running");
  });
});

describe("staged home updates", () => {
  it("installs a newer signed release only while the home is idle, self-tests it and settles after two runs", async () => {
    const t = await updating();
    expect(version(t.c) ?? "1.0.0").toBe("1.0.0");
    t.offer(release("1.1.0"));
    t.f.power.busy = ["turn"];
    await t.pass();
    expect(t.commands().filter(x => x.includes("omb-home install"))).toHaveLength(1);
    t.f.power.busy = ["run"]; await t.pass();
    t.f.power.busy = ["maintenance"]; await t.pass();
    expect(t.c.managed!.update!.guard.trial).toBeNull();
    t.f.power.busy = [];
    await t.pass();
    const install = t.commands().filter(x => x.includes("omb-home install")).at(-1)!;
    expect(install).toContain(sha("1.1.0"));
    expect(install).toContain(release("1.1.0").signature!);
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ to: { version: "1.1.0" }, selfTest: "pending" });
    // the self-test still runs: the home is kept up, never put to sleep in the middle
    t.f.power.idle = true; t.f.power.busy = [];
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "running" });
    await t.pass();
    expect(t.c.status).toBe("running");
    const at = t.f.now();
    Object.assign(t.f.update, { selfTest: "passed", runs: [{ id: "r1", ok: true, at }, { id: "r2", ok: false, at: at + 1 }] });
    await t.pass();
    expect(t.c.managed!.update!.guard.trial).toBeNull();
    expect(t.c.managed!.update!.guard.last).toMatchObject({ kind: "updated", version: "1.1.0" });
    expect(t.actions()).toEqual(["update_applied:idle", "update_settled:trial_passed"]);
  });

  it("waits while a person is on the home (just woke it, using it, the app focused), and installs once they go quiet", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    const installs = () => t.commands().filter(x => x.includes("omb-home install") && x.includes(sha("1.1.0")));
    for (const busy of [["just-woke"], ["recent-activity"], ["focus"], ["recent-activity", "due-soon"]]) { t.f.power.busy = busy; await t.pass(); }
    expect(installs()).toHaveLength(0);
    expect(t.c.managed!.update!.guard.trial).toBeNull();
    expect(t.actions()).toEqual(["update_waiting:in_use"]);
    t.f.power.busy = ["recent-work"];
    await t.pass();
    expect(installs()).toHaveLength(1);
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.c.managed!.update!.personHeld).toBeNull();
    expect(t.actions()).toEqual(["update_waiting:in_use", "update_applied:idle"]);
  });

  it("a person who never goes quiet holds a release at most PERSON_HOLD_MAX_MS, never one with work running", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    t.f.power.busy = ["focus"];
    await t.pass();
    t.f.advance(PERSON_HOLD_MAX_MS);
    t.f.power.busy = ["focus", "turn"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    t.f.power.busy = ["focus"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
  });

  it("work that never stops (a turn stuck as running) holds a release at most WORK_HOLD_MAX_MS, then it installs", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    t.f.power.busy = ["turn", "run"];
    await t.pass();
    t.f.advance(WORK_HOLD_MAX_MS - 10 * 60_000);
    t.f.power.busy = ["turn", "run"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    t.f.advance(10 * 60_000);
    t.f.power.busy = ["turn", "run"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.actions()).toEqual(["update_applied:work_overdue"]);
  });

  it("the operator's update now installs a release held by stuck work and its person on the next pass, on that cloud only", async () => {
    const held = await updating(), t = await updating();
    for (const x of [held, t]) { x.offer(release("1.1.0")); x.f.power.busy = ["turn", "run", "focus"]; await x.pass(); }
    expect(t.c.managed!.update!.workHeld).toMatchObject({ key: `install:${sha("1.1.0")}` });
    const managed = t.f.service.managed!;
    expect(managed.pendingUpdate!(t.c)).toBe("1.1.0");
    expect(managed.updateNow!(t.c, "admin_panel")).toEqual({ queued: "1.1.0" });
    expect(t.c.managed!.update!.forceAt).toBe(t.f.now());
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_now")).toMatchObject({ actor: "operator", reason: "operator", detail: { version: "1.1.0", why: "admin_panel" } });
    for (const x of [held, t]) { x.f.power.busy = ["turn", "run", "focus"]; await x.pass(); }
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ to: { version: "1.1.0" }, selfTest: "pending" });
    expect(t.c.managed!.update!.forceAt).toBeNull();
    expect(t.c.managed!.update!.workHeld).toBeNull();
    expect(t.actions()).toEqual(["update_now:operator", "update_applied:operator"]);
    expect(held.c.managed!.installed).toBe(sha("1.0.0"));
    expect(held.c.managed!.update!.forceAt).toBeUndefined();
    // a trial is running: nothing is pending until it settles
    expect(managed.pendingUpdate!(t.c)).toBeNull();
    expect(managed.updateNow!(t.c, "admin_panel")).toEqual({ refused: "no_update" });
  });

  it("update now never installs what the signature or the signed policy refuses, and is refused with nothing newer", async () => {
    const t = await updating();
    const managed = t.f.service.managed!;
    expect(managed.updateNow!(t.c, "admin_panel")).toEqual({ refused: "no_update" });
    t.offer({ ...release("1.2.0"), signature: release("1.1.0").signature });
    expect(managed.pendingUpdate!(t.c)).toBeNull();
    t.offer(release("1.2.0"));
    t.setPolicy({ serial: 5, floor: null, blocked: ["1.2.0"] });
    expect(managed.pendingUpdate!(t.c)).toBeNull();
    expect(managed.updateNow!(t.c, "admin_panel")).toEqual({ refused: "no_update" });
    t.setPolicy({ serial: 6, floor: null, blocked: [] });
    expect(managed.updateNow!(t.c, "admin_panel")).toEqual({ queued: "1.2.0" });
    // blocked after it was asked for: the install is still refused by the same check as any other
    t.setPolicy({ serial: 7, floor: null, blocked: ["1.2.0"] });
    t.f.power.busy = ["turn"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.commands().filter(x => x.includes("omb-home install") && x.includes(sha("1.2.0")))).toHaveLength(0);
  });

  it("an update now that found no moment to install lapses, so it never restarts the home under its person much later", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    t.f.power.busy = ["turn"];
    await t.pass();
    t.f.service.managed!.updateNow!(t.c, "admin_panel");
    t.f.advance(FORCE_UPDATE_MAX_MS);
    t.f.power.busy = ["turn", "focus"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.c.managed!.update!.forceAt).toBeNull();
    expect(t.actions()).toContain("update_now_lapsed:operator");
  });

  it("a quiet moment restarts the work hold, so a later run never inherits an old one", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    t.f.power.busy = ["turn"];
    await t.pass();
    t.f.advance(WORK_HOLD_MAX_MS - 60_000);
    t.f.power.busy = ["focus"];
    await t.pass();
    expect(t.c.managed!.update!.workHeld).toBeNull();
    t.f.power.busy = ["turn"];
    t.f.advance(120_000);
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
  });

  it("a rollback for failed runs waits for the person too", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [{ id: "a", ok: false, at }, { id: "b", ok: false, at: at + 1 }] });
    t.f.power.busy = ["recent-activity"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    t.f.power.busy = [];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.actions().slice(-2)).toEqual(["update_waiting:in_use", "update_rolled_back:runs_failed"]);
  });

  it("a release that lists cloud ids installs on those clouds only; the rest stay on the package the service started with", async () => {
    const other = await updating();
    other.offer({ ...release("1.1.0"), clouds: ["some-other-cloud"] });
    other.f.power.busy = [];
    await other.pass();
    expect(other.commands().filter(x => x.includes("omb-home install") && x.includes(sha("1.1.0")))).toHaveLength(0);
    expect(other.c.managed!.installed).toBe(sha("1.0.0"));
    expect(other.actions()).toEqual([]);

    const canary = await updating();
    canary.offer({ ...release("1.1.0"), clouds: [canary.c.id] });
    canary.f.power.busy = [];
    await canary.pass();
    expect(canary.commands().filter(x => x.includes("omb-home install")).at(-1)).toContain(sha("1.1.0"));
    expect(canary.c.managed!.installed).toBe(sha("1.1.0"));
    expect(canary.actions()).toEqual(["update_applied:idle"]);
  });

  it("reads a release file's cloud list, and treats an empty list as every cloud", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-release-file-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, "release.json");
    writeFileSync(file, JSON.stringify({ sha256: sha("1.1.0"), url: "https://packages.example.test/1.1.0.tgz", clouds: ["c1", 7, "c2"] }));
    expect(createReleaseFile(file)()).toMatchObject({ sha256: sha("1.1.0"), clouds: ["c1", "c2"] });
    const later = join(dir, "all.json");
    writeFileSync(later, JSON.stringify({ sha256: sha("1.1.0"), url: "https://packages.example.test/1.1.0.tgz", clouds: [] }));
    expect(createReleaseFile(later)()).not.toHaveProperty("clouds");
  });

  it("the operator can end a trial early once its self-test passed, so the next release installs at the next idle moment", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    const managed = t.f.service.managed!;
    expect(managed.endTrial!(t.c, "test_cloud")).toEqual({ refused: "self_test_pending" });
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [] });
    await t.pass();
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ selfTest: "passed" });
    t.offer(release("1.2.0"));
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(managed.endTrial!(t.c, "test_cloud")).toEqual({ ended: "1.1.0" });
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_settled")).toMatchObject({ actor: "operator", reason: "operator", detail: { version: "1.1.0", why: "test_cloud" } });
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.2.0"));
    expect(managed.endTrial!(t.c, "test_cloud")).toEqual({ refused: "self_test_pending" });
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ to: { version: "1.2.0" } });
  });

  it("rolls back automatically when the self-test fails, and never installs that version again", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "failed" });
    await t.pass();
    expect(t.commands().some(x => x.includes("omb-home rollback"))).toBe(true);
    expect(t.commands().filter(x => !x.includes(COMPUTER_CHECK_MARK)).at(-1)).toContain("omb-home start");
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(version(t.c)).toBe("1.0.0");
    expect(t.actions()).toEqual(["update_applied:idle", "update_rolled_back:self_test"]);
    const installs = t.commands().filter(x => x.includes("omb-home install")).length;
    Object.assign(t.f.update, { version: "1.0.0", selfTest: "passed" });
    await t.pass(); await t.pass();
    expect(t.commands().filter(x => x.includes("omb-home install")).length).toBe(installs);
    expect(t.actions().at(-1)).toBe("update_refused:failed_here");
  });

  it("rolls back when the new version does not answer within the self-test window", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    t.f.home.update.mockRejectedValue(new Error("down"));
    await t.pass();
    expect(t.c.managed!.update!.guard.trial).not.toBeNull();
    t.f.advance(5 * 60_000);
    await t.pass();
    expect(t.actions()).toContain("update_rolled_back:self_test");
  });

  const rolledBack = (t: Awaited<ReturnType<typeof updating>>) => t.f.audit.entries(t.c.id).filter(e => e.action === "update_rolled_back").map(e => e.detail);

  it("records why a trial failed: the self-test with the checks the home saved, read before the version before runs", async () => {
    const t = await updating();
    t.f.api.onExec(({ cmd }) => cmd.includes(SELF_TEST_CHECKS_MARK) ? { exitCode: 0, stdout: "version=1.1.0 health=ok browser=failed connector:gmail=ok bad;word=x\n" }
      : cmd.includes("omb-home rollback") ? { exitCode: 0, stdout: "rolled back\n" } : null);
    t.offer(release("1.1.0"));
    await t.pass();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "failed" });
    await t.pass();
    const order = t.commands().filter(x => x.includes(SELF_TEST_CHECKS_MARK) || x.includes("omb-home rollback")).map(x => x.includes("rollback") ? "rollback" : "checks");
    expect(order).toEqual(["checks", "rollback"]);
    expect(rolledBack(t)).toEqual([expect.objectContaining({ from: "1.1.0", to: "1.0.0", why: "self_test_failed", tested: "1.1.0", checks: "health:ok.browser:failed.connector:gmail:ok", failedChecks: "browser" })]);
    expect(SELF_TEST_CHECKS_COMMAND).toContain("/update-state.json");
  });

  it("records a report from another version, and gives the version before the self-test window to stop answering", async () => {
    const other = await updating();
    other.offer(release("1.1.0"));
    await other.pass();
    Object.assign(other.f.update, { version: "0.9.0", selfTest: "passed" });
    await other.pass();
    expect(rolledBack(other)).toEqual([expect.objectContaining({ why: "version_elsewhere", reported: "0.9.0" })]);

    const old = await updating();
    old.offer(release("1.1.0"));
    await old.pass();
    Object.assign(old.f.update, { version: "1.0.0", selfTest: "failed" });
    await old.pass(); await old.pass();
    expect(old.c.managed!.update!.guard.trial).toMatchObject({ to: { version: "1.1.0" }, selfTest: "pending" });
    expect(rolledBack(old)).toEqual([]);
    // the new version comes up and passes: the trial goes on
    Object.assign(old.f.update, { version: "1.1.0", selfTest: "passed" });
    await old.pass();
    expect(old.c.managed!.update!.guard.trial).toMatchObject({ selfTest: "passed" });

    const stays = await updating();
    stays.offer(release("1.1.0"));
    await stays.pass();
    Object.assign(stays.f.update, { version: "1.0.0", selfTest: "passed" });
    stays.f.advance(SELF_TEST_WAIT_MS);
    await stays.pass();
    expect(rolledBack(stays)).toEqual([expect.objectContaining({ why: "old_version", reported: "1.0.0" })]);
  });

  it("a first boot slower than the start's minute of polls gets the self-test window, and is rolled back if it never answers", async () => {
    const slow = await updating();
    slow.f.api.onExec(({ cmd }) => cmd.includes("omb-home start") && slow.c.managed!.update?.guard.trial ? { exitCode: 3, stdout: "not answering\n" }
      : cmd.includes("omb-home rollback") ? { exitCode: 0, stdout: "rolled back\n" } : null);
    slow.offer(release("1.1.0"));
    await slow.pass();
    expect(slow.c.managed!.installed).toBe(sha("1.1.0"));
    expect(slow.actions()).toEqual(["update_applied:idle", "update_start_slow:not_answering"]);
    slow.f.home.update.mockRejectedValue(new Error("down"));
    await slow.pass();
    expect(slow.c.managed!.update!.guard.trial).toMatchObject({ selfTest: "pending" });
    slow.f.advance(SELF_TEST_WAIT_MS);
    await slow.pass();
    expect(rolledBack(slow)).toEqual([expect.objectContaining({ why: "report_null" })]);
    expect(slow.c.managed!.installed).toBe(sha("1.0.0"));

    const broken = await updating();
    broken.f.api.onExec(({ cmd }) => cmd.includes("omb-home start") && broken.c.managed!.update?.guard.trial ? { exitCode: 2, stdout: "bad origin\n" }
      : cmd.includes("omb-home rollback") ? { exitCode: 0, stdout: "rolled back\n" } : null);
    broken.offer(release("1.1.0"));
    await broken.pass();
    expect(rolledBack(broken)).toEqual([expect.objectContaining({ why: "start_failed" })]);
  });

  it("the operator's update now retries a version that failed here once, and a second rollback refuses it again", async () => {
    const t = await updating();
    const managed = t.f.service.managed!;
    t.offer(release("1.1.0"));
    await t.pass();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "failed" });
    await t.pass();
    Object.assign(t.f.update, { version: "1.0.0", selfTest: "passed" });
    await t.pass();
    expect(t.actions().at(-1)).toBe("update_refused:failed_here");
    expect(managed.pendingUpdate!(t.c)).toBe("1.1.0");
    t.f.power.busy = ["turn"];
    expect(managed.updateNow!(t.c, "admin_panel")).toEqual({ queued: "1.1.0" });
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_now")).toMatchObject({ detail: { version: "1.1.0", retry: "failed_here" } });
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.actions().slice(-3)).toEqual(["update_now:operator", "update_forgiven:operator", "update_applied:operator"]);
    expect(t.c.managed!.update!.forceRetry).toBeNull();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "failed" });
    await t.pass();
    Object.assign(t.f.update, { version: "1.0.0", selfTest: "passed" });
    t.f.power.busy = [];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.c.managed!.update!.guard.failed).toContain("1.1.0");
    expect(t.actions().at(-1)).toBe("update_refused:failed_here");
    expect(t.commands().filter(x => x.includes("omb-home install") && x.includes(sha("1.1.0")))).toHaveLength(2);
  });

  it("an update now that lapses does not forgive a version that failed here", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "failed" });
    await t.pass();
    t.f.power.busy = ["turn"];
    t.f.service.managed!.updateNow!(t.c, "admin_panel");
    t.f.advance(FORCE_UPDATE_MAX_MS);
    await t.pass();
    expect(t.c.managed!.update!.forceRetry).toBeNull();
    expect(t.c.managed!.update!.guard.failed).toContain("1.1.0");
  });

  it("rolls back when the next two runs fail in a row, once the home is idle", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [{ id: "a", ok: false, at }, { id: "b", ok: false, at: at + 1 }] });
    t.f.power.busy = ["run"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    t.f.power.busy = [];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.actions().at(-1)).toBe("update_rolled_back:runs_failed");
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_rolled_back")!.detail).toMatchObject({ from: "1.1.0", to: "1.0.0", rerunFree: 2 });
  });

  it("does not blame a release for runs that failed while the bot computers were down: the gate restarts and the trial goes on", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    t.f.api.computerAnswers("healed gate");
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [{ id: "a", ok: false, at: at + 1 }, { id: "b", ok: false, at: at + 2 }] });
    t.f.power.busy = [];
    await t.pass(); await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ runs: [], excused: ["a", "b"] });
    expect(t.actions()).toEqual(["update_applied:idle", "update_runs_excused:computer_unreachable"]);
    // once the computer answers again, runs the release fails are its own
    const later = t.f.now();
    t.f.update.runs.push({ id: "c", ok: false, at: later + 1 }, { id: "d", ok: false, at: later + 2 });
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.actions().at(-1)).toBe("update_rolled_back:runs_failed");
  });

  it("a run the home reports as failed for want of its computer never counts against the release", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [{ id: "a", ok: false, at: at + 1, infra: true }, { id: "b", ok: false, at: at + 2, infra: true }] });
    t.f.power.busy = [];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.actions()).toEqual(["update_applied:idle", "update_runs_excused:computer_unreachable"]);
  });

  const savedRuns = (runs: Array<Record<string, unknown>>, exitCode = 0) => ({ cmd }: { cmd: string }) =>
    cmd.includes(RUN_FAILURES_MARK) ? { exitCode, stdout: exitCode ? "" : `${runs.filter(r => cmd.includes(`'${r.id as string}'`)).map(r => JSON.stringify(r)).join("\n")}\n` }
      : cmd.includes("omb-home rollback") ? { exitCode: 0, stdout: "rolled back\n" } : null;

  it("a run its bot ended as failed (trigger action=fail) never counts against the release; a broken run still does", async () => {
    const t = await updating();
    t.f.api.onExec(savedRuns([
      { id: "a", status: "failed", failedFor: "bot_failed", error: "Fresh Nitter metrics remain unavailable through the cloud browser." },
      { id: "b", status: "failed", failedFor: "bot_failed", error: "Nitter returned 403, so current post metrics could not be reconciled." },
      { id: "c", status: "failed", error: "The assigned bot no longer exists" },
      { id: "d", status: "failed", error: "Claude Code exited before it answered (code 1)." },
      { id: "e", status: "failed", failedFor: "restarted", error: "dusk bot restarted twice while this ran" },
    ]));
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [{ id: "a", ok: false, at: at + 1 }, { id: "b", ok: false, at: at + 2 }, { id: "c", ok: false, at: at + 3 }] });
    t.f.power.busy = [];
    await t.pass(); await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ runs: [], excused: ["a", "b", "c"] });
    expect(t.actions()).toEqual(["update_applied:idle", "update_runs_excused:task_failed"]);
    t.f.update.runs.push({ id: "d", ok: false, at: at + 4 }, { id: "e", ok: false, at: at + 5 });
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.actions().at(-1)).toBe("update_rolled_back:runs_failed");
  });

  it("a run the home itself reports as failed for its task never counts, with no read of the machine", async () => {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [{ id: "a", ok: false, at: at + 1, task: true }, { id: "b", ok: false, at: at + 2, task: true }] });
    t.f.power.busy = [];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.commands().filter(x => x.includes(RUN_FAILURES_MARK))).toHaveLength(0);
    expect(t.actions()).toEqual(["update_applied:idle", "update_runs_excused:task_failed"]);
  });

  it("failed runs a trial already counted are read once, and a rollback they alone called for is called off", async () => {
    const t = await updating();
    t.f.api.onExec(savedRuns([{ id: "a", status: "failed", failedFor: "bot_failed", error: "Nitter returned 403." }, { id: "b", status: "failed", failedFor: "bot_failed", error: "Nitter returned 403." }]));
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [] });
    await t.pass();
    // as a reconciler that counted them left it: a runs_failed rollback held while its person is on the home
    t.c.managed!.update!.guard.trial!.runs = [{ id: "a", ok: false }, { id: "b", ok: false }];
    Object.assign(t.f.update, { runs: [{ id: "a", ok: false, at: at + 1 }, { id: "b", ok: false, at: at + 2 }] });
    await t.pass(); await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ runs: [], excused: ["a", "b"] });
    expect(t.commands().filter(x => x.includes(RUN_FAILURES_MARK))).toHaveLength(1);
    expect(t.actions()).toEqual(["update_applied:idle", "update_runs_excused:task_failed"]);
  });

  it("failed runs whose cause cannot be read count against the release", async () => {
    const t = await updating();
    t.f.api.onExec(savedRuns([], 1));
    t.offer(release("1.1.0"));
    await t.pass();
    const at = t.f.now();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [{ id: "a", ok: false, at: at + 1 }, { id: "b", ok: false, at: at + 2 }] });
    t.f.power.busy = [];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.actions().at(-1)).toBe("update_rolled_back:runs_failed");
  });

  it("the machine's read of failed runs prints each asked run's saved cause, and nothing for runs it was not asked about", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-runs-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, "routines.json");
    writeFileSync(file, JSON.stringify({ version: 1, routines: [], runs: [
      { id: "a", status: "failed", failedFor: "bot_failed", error: "Nitter returned 403.", output: "secret-ish output" },
      { id: "b", status: "completed" }, { id: "c", status: "failed", error: "x".repeat(900) } ] }));
    const cmd = runFailuresCommand(["a", "c", "bad id;rm", "missing"]);
    expect(cmd).not.toContain("bad id");
    const local = cmd.replace(`sudo -n ${HOME_NODE_BIN}`, shellQuote(process.execPath)).replace(`${CLOUD_HOME.data}/routines.json`, shellQuote(file));
    const lines = execFileSync("sh", ["-c", local], { encoding: "utf8" }).trim().split("\n").map(line => JSON.parse(line) as Record<string, unknown>);
    expect(lines).toEqual([{ id: "a", status: "failed", failedFor: "bot_failed", error: "Nitter returned 403." }, { id: "c", status: "failed", error: "x".repeat(500) }]);
    writeFileSync(file, "{not json");
    expect(execFileSync("sh", ["-c", local], { encoding: "utf8" }).trim()).toBe("none");
  });

  it("installs nothing just before or just after a scheduled run is due, as the install restarts the home under it", async () => {
    const t = await updating();
    t.f.power.busy = [];
    t.f.power.nextDueAt = t.f.now() + 61_000 + 60_000;
    t.offer(release("1.1.0"));
    await t.pass();
    await t.pass();
    expect(t.commands().filter(x => x.includes("omb-home install") && x.includes(sha("1.1.0")))).toHaveLength(0);
    t.f.power.nextDueAt = t.f.now() + 61_000 + DUE_RUN_GUARD_MS + 60_000;
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
  });

  it("installs nothing on a home whose computer stays down, and installs once it answers", async () => {
    const t = await updating();
    t.f.api.computerAnswers("down docker");
    t.offer(release("1.1.0"));
    await t.pass(); await t.pass();
    expect(t.commands().filter(x => x.includes("omb-home install") && x.includes(sha("1.1.0")))).toHaveLength(0);
    // a computer found down is not checked again on every pass: each repair attempt holds a reconciler lane for minutes
    const checks = () => t.commands().filter(x => x.includes(COMPUTER_CHECK_MARK)).length;
    const tried = checks();
    t.f.advance(2 * 60_000);
    await t.pass();
    expect(checks()).toBe(tried);
    t.f.advance(COMPUTER_CHECK_MS);
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    // the gate is checked again right after the new package starts
    expect(t.f.audit.entries(t.c.id).map(e => e.action)).toContain("computer_ok");
  });

  it("rolls back a release that takes down a computer which answered before it, and keeps it failed here", async () => {
    const t = await updating();
    t.f.power.busy = [];
    await t.pass();
    t.f.api.computerAnswers("down gate");
    t.offer(release("1.1.0"));
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.actions()).toEqual(["update_applied:idle", "update_computer_down:after_update", "update_rolled_back:self_test"]);
    expect(t.c.managed!.update!.guard.failed).toContain("1.1.0");
    t.f.advance(COMPUTER_CHECK_MS);
    await t.pass(); await t.pass();
    expect(t.commands().filter(x => x.includes("omb-home install") && x.includes(sha("1.1.0")))).toHaveLength(1);
    expect(t.actions().at(-1)).toBe("update_refused:failed_here");
  });

  it("gives a release back when the computer stays down on the version before too, and installs it again once it answers", async () => {
    const t = await updating();
    t.f.power.busy = [];
    await t.pass();
    t.f.api.computerAnswers("down gate", "down gate");
    t.offer(release("1.1.0"));
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.actions()).toEqual(["update_applied:idle", "update_computer_down:after_update", "update_rolled_back:self_test", "update_forgiven:computer_down"]);
    expect(t.c.managed!.update!.guard.failed).not.toContain("1.1.0");
    t.f.advance(COMPUTER_CHECK_MS);
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
  });

  it("gives a release rolled back on runs_failed while the gates were down (2026-11-21 on) back once, with the other release of that incident", async () => {
    const t = await updating();
    t.f.power.busy = ["turn"];
    await t.pass();
    const u = t.c.managed!.update!;
    u.guard.failed = ["0.2.26", "1.1.0"];
    u.guard.last = { kind: "rolled_back", version: "1.1.0", at: MISBLAMED.from + 23 * 3_600_000, reason: "runs_failed" };
    t.offer(release("1.1.0"));
    t.f.power.busy = [];
    await t.pass();
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_forgiven")).toMatchObject({ reason: "computer_down_2026_11", detail: { versions: "1.1.0:0.2.26" } });
    expect(u.guard.failed).toEqual([]);
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    // never twice: the same incident marked again stays marked
    u.guard.trial = null; u.guard.failed = ["1.1.0"];
    await t.pass();
    expect(u.guard.failed).toEqual(["1.1.0"]);
    expect(t.f.audit.entries(t.c.id).filter(e => e.action === "update_forgiven")).toHaveLength(1);
  });

  it("still forgives that incident for a cloud that slept through it and rolled back on waking in early december", async () => {
    const t = await updating();
    await t.pass();
    const u = t.c.managed!.update!;
    u.guard.failed = ["1.1.0"];
    u.guard.last = { kind: "rolled_back", version: "1.1.0", at: Date.UTC(2026, 11, 3), reason: "runs_failed" };
    await t.pass();
    expect(MISBLAMED.to).toBe(Date.UTC(2026, 11, 15));
    expect(u.guard.failed).toEqual([]);
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_forgiven")).toMatchObject({ reason: "computer_down_2026_11" });
  });

  it("keeps a release failed here when its rollback was a failed self-test, or its runs failed while the computer answered", async () => {
    const t = await updating();
    await t.pass();
    const u = t.c.managed!.update!;
    u.guard.failed = ["1.1.0"];
    u.guard.last = { kind: "rolled_back", version: "1.1.0", at: MISBLAMED.from + 3_600_000, reason: "self_test" };
    await t.pass();
    expect(u.guard.failed).toEqual(["1.1.0"]);
    u.guard.last = { kind: "rolled_back", version: "1.1.0", at: MISBLAMED.to + 3_600_000, reason: "runs_failed" };
    await t.pass();
    expect(u.guard.failed).toEqual(["1.1.0"]);
    expect(t.f.audit.entries(t.c.id).some(e => e.action === "update_forgiven")).toBe(false);
  });

  it("never installs a blocked version, and rolls a running one back when it is blocked later", async () => {
    const t = await updating({ policy: { serial: 1, floor: null, blocked: ["1.1.0"] } });
    t.offer(release("1.1.0"));
    await t.pass();
    expect(t.commands().some(x => x.includes(sha("1.1.0")))).toBe(false);
    expect(t.actions()).toContain("update_refused:blocked");
    // 1.2.0 goes in and settles; then the operator pulls it
    t.offer(release("1.2.0"));
    await t.pass();
    Object.assign(t.f.update, { version: "1.2.0", selfTest: "passed" });
    t.f.advance(25 * 3_600_000); await t.pass();
    expect(t.c.managed!.update!.guard.last).toMatchObject({ kind: "updated", version: "1.2.0" });
    t.setPolicy({ serial: 2, floor: null, blocked: ["1.1.0", "1.2.0"] });
    await t.pass();
    expect(t.actions().at(-1)).toBe("update_rolled_back:blocked");
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
  });

  it("refuses a downgrade and anything below the signed floor, and passes the floor to the machine", async () => {
    const t = await updating({ policy: { serial: 1, floor: "1.0.0", blocked: [] } });
    t.offer(release("0.9.0"));
    await t.pass();
    expect(t.actions()).toEqual(["update_refused:below_floor"]);
    t.setPolicy({ serial: 2, floor: null, blocked: [] });
    await t.pass();
    expect(t.actions().at(-1)).toBe("update_refused:not_newer");
    expect(t.commands().filter(x => x.includes("omb-home install"))).toHaveLength(1);
    // an unsigned release is never installed where releases must be signed
    t.setPolicy({ serial: 3, floor: "1.0.0", blocked: [] });
    t.offer({ ...release("2.0.0"), signature: undefined });
    await t.pass();
    expect(t.actions().at(-1)).toBe("update_refused:invalid");
    t.offer(release("2.0.0"));
    await t.pass();
    expect(t.commands().filter(x => !x.includes(COMPUTER_CHECK_MARK)).at(-2)).toMatch(/omb-home install \S+ [a-f0-9]{64} r1\.\S+ 1\.0\.0$/);
  });

  it("offers a canary release only to the clouds it names, and holds every install while the policy is paused", async () => {
    const t = await updating();
    t.offer({ ...release("1.1.0"), clouds: ["cloud_other"] });
    await t.pass();
    expect(t.commands().some(x => x.includes(sha("1.1.0")))).toBe(false);
    expect(t.actions()).toEqual([]);
    t.setPolicy({ serial: 1, floor: null, blocked: [], paused: true });
    t.offer({ ...release("1.1.0"), clouds: ["cloud_other", t.c.id] });
    await t.pass();
    expect(t.commands().some(x => x.includes(sha("1.1.0")))).toBe(false);
    expect(t.actions()).toEqual(["update_refused:paused"]);
    t.setPolicy({ serial: 2, floor: null, blocked: [] });
    t.offer(release("1.1.0"));
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
  });

  it("serves only a policy the pinned keys signed, and keeps the last good one", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-policy-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, "p.json"), alerts: string[] = [];
    writeFileSync(file, JSON.stringify(signPolicy({ serial: 4, floor: "1.0.0", blocked: [] }, signing)));
    const source = createPolicySource(file, keys, line => alerts.push(line));
    expect(source.policy()).toEqual({ serial: 4, floor: "1.0.0", blocked: [] });
    const signed = source.signed()!;
    writeFileSync(file, JSON.stringify({ ...signed, body: signed.body.replace("1.0.0", "0.0.1") }));
    expect(source.policy()?.floor).toBe("1.0.0");
    expect(alerts).toHaveLength(1);
    expect(() => verifyPolicy({ ...signed, body: signed.body.replace("1.0.0", "0.0.1") }, keys)).toThrow();
  });
});

// POSIX only: the fixture runs the real control script under bash with a POSIX PATH and shell stubs, presents docker
// as a unix socket at a path (which the script finds with `[ -S ]`), and archives with the system tar.
describe.skipIf(process.platform === "win32")("omb-home on the machine", () => {
  // the real control script, its root paths moved into a temp folder and root-only commands stubbed
  function machine() {
    const dir = mkdtempSync(join(tmpdir(), "dusk-machine-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const bin = join(dir, "stub"); mkdirSync(bin);
    writeFileSync(join(bin, "chown"), "#!/bin/sh\nexit 0\n"); chmodSync(join(bin, "chown"), 0o755);
    // systemctl records what it was asked; docker has the image once `have-image` exists, and its registry refuses a pull
    writeFileSync(join(bin, "systemctl"), `#!/bin/sh\necho "$*" >> ${join(dir, "systemctl.log")}\nexit 0\n`); chmodSync(join(bin, "systemctl"), 0o755);
    writeFileSync(join(bin, "docker"), `#!/bin/sh\necho "$*" >> ${join(dir, "docker.log")}\ncase "$1 $2" in "image inspect") [ -f ${join(dir, "have-image")} ]; exit $? ;; esac\n[ "$1" = pull ] && exit 1\nexit 0\n`); chmodSync(join(bin, "docker"), 0o755);
    writeFileSync(join(bin, "install"), "#!/bin/sh\nwhile [ $# -gt 1 ]; do case \"$1\" in -d) ;; -o|-g|-m) shift ;; *) mkdir -p \"$1\" ;; esac; shift; done\n[ -z \"$1\" ] || mkdir -p \"$1\"\n");
    chmodSync(join(bin, "install"), 0o755);
    // macOS has no gnu sha256sum
    if (process.platform === "darwin") { writeFileSync(join(bin, "sha256sum"), "#!/bin/sh\nexec shasum -a 256 \"$@\"\n"); chmodSync(join(bin, "sha256sum"), 0o755); }
    const script = homeControlScript({ releaseKeys: keys, requireSigned: true }).replaceAll("/var/run/docker.sock", join(dir, "docker.sock")).replaceAll("/var/log/omb-desktop-image.log", join(dir, "desktop.log"))
      .replaceAll(CLOUD_HOME.run, join(dir, "run")).replaceAll(CLOUD_HOME.root, join(dir, "root")).replaceAll(`${join(dir, "root")}/node/bin/node`, process.execPath);
    writeFileSync(join(dir, "omb-home"), script); mkdirSync(join(dir, "root"), { recursive: true });
    const pkg = (v: string, kit = false) => {
      const stage = join(dir, `stage-${v}`); mkdirSync(join(stage, "dist-server"), { recursive: true });
      writeFileSync(join(stage, "dist-server", "cloud-home-start.js"), `// ${v}\n`);
      if (kit) {
        // the bot computer kit as the package carries it: its build script stands in for `docker build`
        mkdirSync(join(stage, "deploy", "bot-desktop"), { recursive: true }); mkdirSync(join(stage, "shared"));
        writeFileSync(join(stage, "deploy", "bot-desktop", "Dockerfile"), "ARG BOT_DESKTOP_VERSION=3\n");
        writeFileSync(join(stage, "deploy", "bot-desktop", "build.sh"), `[ -f ${join(dir, "fail-build")} ] && exit 1\necho "$IMAGE" > ${join(dir, "built")}\n`);
        writeFileSync(join(stage, "shared", "bot-desktop.ts"), 'export const BOT_DESKTOP_VERSION = "3";\nexport const BOT_DESKTOP_IMAGE = "ghcr.io/sidddevz/omb-bot-desktop:v3";\n');
      }
      const file = join(dir, `pkg-${v}.tgz`); execFileSync("tar", ["-czf", file, "-C", stage, "."], { env: { ...process.env, COPYFILE_DISABLE: "1" } });
      const sum = createHash("sha256").update(readFileSync(file)).digest("hex");
      return { file, sum, sig: signRelease({ kind: "home-package", name: "omb-home", version: v, sha256: sum, signedAt: 1 }, signing) };
    };
    const run = (...args: string[]) => {
      try { return execFileSync("bash", [join(dir, "omb-home"), ...args], { encoding: "utf8", env: { PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: dir } }).trim(); }
      catch (error) { return String((error as { stdout?: string }).stdout ?? "").trim().split("\n").at(-1)!; }
    };
    const running = () => readFileSync(join(dir, "root", "app", "dist-server", "cloud-home-start.js"), "utf8").trim();
    const status = () => { try { return readFileSync(join(dir, "run", DESKTOP_IMAGE_STATUS.split("/").at(-1)!), "utf8").trim(); } catch { return null; } };
    const asked = () => { try { return readFileSync(join(dir, "systemctl.log"), "utf8"); } catch { return ""; } };
    /** a docker daemon socket, so the script sees a machine with docker */
    const docker = () => new Promise<void>(resolve => { const server = createServer().listen(join(dir, "docker.sock"), () => resolve()); cleanup.push(() => new Promise<void>(r => server.close(() => r()))); });
    return { dir, pkg, run, running, status, asked, docker };
  }

  it("installs a newer signed package, refuses an older one or one below the floor, and rolls back to the one before", () => {
    const m = machine();
    const v1 = m.pkg("1.0.0"), v2 = m.pkg("1.1.0");
    expect(m.run("install", v1.file, v1.sum, v1.sig)).toBe("installed");
    expect(m.run("install", v2.file, v2.sum, v2.sig, "1.0.0")).toBe("installed");
    expect(m.running()).toBe("// 1.1.0");
    const old = m.pkg("1.0.0");
    expect(m.run("install", old.file, old.sum, old.sig)).toBe("older package");
    const v3 = m.pkg("1.2.0");
    expect(m.run("install", v3.file, v3.sum, v3.sig, "1.3.0")).toBe("below floor");
    const again = m.pkg("1.1.1");
    expect(m.run("install", again.file, again.sum, "r1.bad.x.y")).toBe("bad signature");
    expect(m.running()).toBe("// 1.1.0");
    expect(m.run("rollback")).toBe("rolled back");
    expect(m.running()).toBe("// 1.0.0");
    expect(readFileSync(join(m.dir, "root", "installed-version"), "utf8").trim()).toBe("1.0.0");
    expect(readFileSync(join(m.dir, "root", "installed"), "utf8").trim()).toBe(v1.sum);
    expect(m.run("rollback")).toBe("nothing to roll back to");
    expect(existsSync(join(m.dir, "root", "app.prev"))).toBe(false);
  });

  it("makes the bot computers' image ready without anyone's step: install starts its unit without waiting, and the unit builds from the package's kit when the registry refuses", async () => {
    const m = machine();
    await m.docker();
    const v1 = m.pkg("1.0.0", true);
    expect(m.run("install", v1.file, v1.sum, v1.sig)).toBe("installed");
    expect(m.asked()).toContain("start --no-block omb-desktop-image.service");
    expect(m.asked()).toContain("enable omb-desktop-image.service");
    // the unit's own run: the pull is refused, the kit builds the image under the name the app looks for
    expect(m.run("desktop-image")).toBe("ready");
    // the home's server, not root, reads it: under the script's umask it would be root's alone
    expect(statSync(join(m.dir, "run", DESKTOP_IMAGE_STATUS.split("/").at(-1)!)).mode & 0o777).toBe(0o644);
    expect(readFileSync(join(m.dir, "built"), "utf8").trim()).toBe("ghcr.io/sidddevz/omb-bot-desktop:v3");
    expect(readFileSync(join(m.dir, "docker.log"), "utf8")).toContain("pull -q ghcr.io/sidddevz/omb-bot-desktop:v3");
    expect(m.status()).toBe("ready");
    // once there, nothing is pulled or built again, and a start does not start the unit
    rmSync(join(m.dir, "built")); writeFileSync(join(m.dir, "have-image"), "");
    expect(m.run("desktop-image")).toBe("ready");
    expect(existsSync(join(m.dir, "built"))).toBe(false);
    rmSync(join(m.dir, "systemctl.log"));
    m.run("start", "https://a.example.test", "https://b.example.test");
    expect(m.asked()).not.toContain("omb-desktop-image");
  });

  it("a failed image build says so to the home, and a later start tries it again in the background", async () => {
    const m = machine();
    await m.docker();
    const v1 = m.pkg("1.0.0", true);
    expect(m.run("install", v1.file, v1.sum, v1.sig)).toBe("installed");
    writeFileSync(join(m.dir, "fail-build"), "");
    expect(m.run("desktop-image")).toBe("build failed");
    expect(m.status()).toBe("failed");
    rmSync(join(m.dir, "systemctl.log"));
    m.run("start", "https://a.example.test", "https://b.example.test");
    expect(m.asked()).toContain("start --no-block omb-desktop-image.service");
  });

  it("a machine without docker never starts the image unit", () => {
    const m = machine();
    const v1 = m.pkg("1.0.0", true);
    expect(m.run("install", v1.file, v1.sum, v1.sig)).toBe("installed");
    expect(m.asked()).not.toContain("omb-desktop-image");
  });
});

describe("updates reach homes that sleep and homes in use", () => {
  /** a home on 1.1.0 whose self-test passed, its trial open with no runs */
  async function onTrial() {
    const t = await updating();
    t.offer(release("1.1.0"));
    await t.pass();
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [] });
    await t.pass();
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ to: { version: "1.1.0" }, selfTest: "passed", runs: [] });
    return t;
  }
  async function sleepIt(t: Awaited<ReturnType<typeof updating>>) {
    await t.f.asleep(t.c);
    await t.f.service.reconcile();
    expect(t.c.status).toBe("sleeping");
  }
  /** the person opens their sleeping home: reconciled until it serves them */
  async function wakeIt(t: Awaited<ReturnType<typeof updating>>) {
    t.f.power.idle = false; t.f.power.busy = ["just-woke"];
    t.c.wantPower = "on"; t.c.wakeRequestedAt = t.f.now();
    await t.f.settle(t.c, x => x.status === "running", 30, 30_000);
  }
  const installsOf = (t: Awaited<ReturnType<typeof updating>>, v: string) => t.commands().filter(x => x.includes("omb-home install") && x.includes(sha(v)));

  it("a passed trial on a home that sleeps settles on its own clock, without waking it; a failed counted run keeps it open", async () => {
    const t = await onTrial();
    // the policy can hold the home awake for hours: the trial is put back to just before it went to sleep
    await sleepIt(t);
    t.c.managed!.update!.guard.trial = { to: { version: "1.1.0", sha256: sha("1.1.0") }, from: { version: "1.0.0", sha256: sha("1.0.0") }, at: t.f.now(), selfTest: "passed", runs: [] };
    const execs = t.commands().length;
    t.f.advance(QUIET_TRIAL_MS - 2 * 60_000);
    await t.pass();
    expect(t.c.managed!.update!.guard.trial).not.toBeNull();
    await t.pass(); await t.pass();
    expect(t.c.managed!.update!.guard.trial).toBeNull();
    expect(t.c.managed!.update!.guard.last).toMatchObject({ kind: "updated", version: "1.1.0" });
    expect(t.c.status).toBe("sleeping");
    expect(t.commands().length).toBe(execs);
    expect(t.f.audit.entries(t.c.id).filter(e => e.action === "update_settled").at(-1)).toMatchObject({ reason: "trial_passed", detail: { version: "1.1.0", asleep: true } });

    const failed = await onTrial();
    await sleepIt(failed);
    failed.c.managed!.update!.guard.trial = { to: { version: "1.1.0", sha256: sha("1.1.0") }, from: { version: "1.0.0", sha256: sha("1.0.0") }, at: failed.f.now(), selfTest: "passed", runs: [{ id: "r1", ok: false }] };
    failed.f.advance(QUIET_TRIAL_MS + 60_000);
    await failed.pass();
    expect(failed.c.managed!.update!.guard.trial).not.toBeNull();
  });

  it("a trial stuck open for a week on a sleeping home clears on the first pass, so update now and the next wake can install", async () => {
    const t = await onTrial();
    await sleepIt(t);
    t.c.managed!.update!.guard.trial!.at = t.f.now() - 178 * 3_600_000;
    t.offer(release("1.2.0"));
    // the admin's read is answered before any pass ran on the new code
    expect(t.f.service.managed!.pendingUpdate!(t.c)).toBe("1.2.0");
    await t.pass();
    expect(t.c.managed!.update!.guard.trial).toBeNull();
    expect(t.c.managed!.update!.guard.current?.version).toBe("1.1.0");
    expect(t.f.service.managed!.updateNow!(t.c, "test")).toEqual({ queued: "1.2.0" });
  });

  it("a sleeping home woken with a release pending installs it before it serves its person, then self-tests it", async () => {
    const t = await updating();
    await sleepIt(t);
    t.offer(release("1.1.0"));
    const before = t.commands().length;
    await wakeIt(t);
    const woke = t.commands().slice(before);
    const install = woke.findIndex(x => x.includes("omb-home install") && x.includes(sha("1.1.0")));
    expect(install).toBeGreaterThanOrEqual(0);
    expect(woke.slice(install + 1).some(x => x.includes("omb-home start"))).toBe(true);
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ to: { version: "1.1.0" }, selfTest: "pending" });
    const audit = t.f.audit.entries(t.c.id).map(e => `${e.action}:${e.reason}`);
    expect(audit.indexOf("update_applied:wake")).toBeGreaterThanOrEqual(0);
    expect(audit.indexOf("update_applied:wake")).toBeLessThan(audit.lastIndexOf("awake:healthy"));
    // once up, the self-test and trial go on as after any install
    Object.assign(t.f.update, { version: "1.1.0", selfTest: "passed", runs: [] });
    await t.pass();
    expect(t.c.managed!.update!.guard.trial).toMatchObject({ selfTest: "passed" });
    // the next wake installs nothing more
    await sleepIt(t);
    await wakeIt(t);
    expect(installsOf(t, "1.1.0")).toHaveLength(1);
  });

  it("a wake whose install fails wakes the home on the version it had, and tries again only after the retry wait", async () => {
    const t = await updating();
    await sleepIt(t);
    t.offer(release("1.1.0"));
    t.f.api.onExec(({ cmd }) => cmd.includes("omb-home install") && cmd.includes(sha("1.1.0")) ? { exitCode: 2, stdout: "bad signature\n" } : null);
    await wakeIt(t);
    expect(t.c.status).toBe("running");
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.c.managed!.update!.guard.trial).toBeNull();
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_install_failed")).toMatchObject({ reason: "install", detail: { version: "1.1.0", wake: true } });
    expect(installsOf(t, "1.1.0")).toHaveLength(1);
    expect(t.f.audit.entries(t.c.id).some(e => e.action === "awake")).toBe(true);
    t.f.power.busy = [];
    await t.pass();
    expect(installsOf(t, "1.1.0")).toHaveLength(1);
    t.f.advance(60 * 60_000);
    await t.pass();
    expect(installsOf(t, "1.1.0")).toHaveLength(2);
  });

  it("a release installed on wake that never comes up is rolled back within WAKE_START_WAIT_MS and the home wakes on the version before", async () => {
    const t = await updating();
    await sleepIt(t);
    t.offer(release("1.1.0"));
    let broken = false;
    t.f.api.onExec(({ cmd }) => {
      if (cmd.includes("omb-home install") && cmd.includes(sha("1.1.0"))) broken = true;
      if (cmd.includes("omb-home rollback")) { broken = false; return { exitCode: 0, stdout: "rolled back\n" }; }
      return broken && cmd.includes("omb-home start") ? { exitCode: 3, stdout: "not answering\n" } : null;
    });
    t.f.home.healthy.mockImplementation(async () => !broken);
    const woken = t.f.now();
    await wakeIt(t);
    expect(t.c.status).toBe("running");
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    expect(t.c.managed!.update!.guard.failed).toContain("1.1.0");
    expect(t.f.audit.entries(t.c.id).find(e => e.action === "update_rolled_back")).toMatchObject({ reason: "self_test", detail: { from: "1.1.0", to: "1.0.0", why: "wake_start_failed" } });
    expect(t.f.now() - woken).toBeLessThan(WAKE_START_WAIT_MS + 5 * 60_000);
  });

  it("a home in use takes a release within half an hour, at a moment no turn or run is in flight", async () => {
    expect(PERSON_HOLD_MAX_MS).toBeLessThanOrEqual(30 * 60_000);
    expect(WORK_HOLD_MAX_MS).toBeLessThanOrEqual(6 * 3_600_000);
    const t = await updating();
    t.offer(release("1.1.0"));
    t.f.power.busy = ["focus", "recent-activity"];
    await t.pass();
    t.f.advance(20 * 60_000);
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    t.f.advance(10 * 60_000);
    t.f.power.busy = ["focus", "recent-activity", "turn"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.0.0"));
    t.f.power.busy = ["focus", "recent-activity"];
    await t.pass();
    expect(t.c.managed!.installed).toBe(sha("1.1.0"));
  });
});

describe("the machine's setup", () => {
  it("installs the bot computer image unit beside the gate and tells the home where its status is", () => {
    const setup = homeSetupScript();
    expect(setup).toContain("/etc/systemd/system/omb-desktop-image.service");
    const unit = setup.slice(setup.indexOf("<<'DUSK_DESKTOP'"), setup.indexOf("DUSK_DESKTOP\n", setup.indexOf("<<'DUSK_DESKTOP'") + 20));
    expect(unit).toContain(`ExecStart=${HOME_CONTROL} desktop-image`);
    expect(unit).toContain("Restart=on-failure");
    expect(unit).toContain("Type=oneshot");
    expect(unit).toMatch(/Nice=\d+/);
    expect(setup).toContain(`DUSK_BOT_DESKTOP_HOST_BUILD: "${DESKTOP_IMAGE_STATUS}"`);
    // the direct screen path binds a fixed UDP range, the server image's
    expect(setup).toContain(`DUSK_SCREEN_DIRECT_PORTS: "${HOME_SCREEN_DIRECT_PORTS}"`);
    // the gate never builds: only root's unit does, from the signed package's kit
    expect(homeControlScript()).toContain('sh "$kit/build.sh"');
  });
});
