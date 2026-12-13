import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CLOUD_HOME } from "../../../electron/legacy-names.mjs";
import { DISK_UPKEEP_MARK, DISK_UPKEEP_SCRIPT, diskUpkeepCommand, HOME_CONTROL, INSTABOX_USER_HOME } from "./home.ts";
import { DISK_ALERT_CHECKS, DISK_UPKEEP_MS, parseDiskCheck, pressedDisks, SNAPSHOT_BUSY_MS } from "./disk-upkeep.ts";
import { cleanup, homeFixture } from "./test-fixture.ts";

describe("the disk upkeep's answer", () => {
  it("reads both disks, what was freed and the steps; anything else is unmeasured", () => {
    const check = parseDiskCheck("disk root 92 900000 data 81 4000000 freed 1200 build-cache journal-failed\n", 1);
    expect(check).toEqual({ at: 1, root: { pct: 92, freeKb: 900000 }, data: { pct: 81, freeKb: 4000000 }, freedKb: 1200, steps: ["build-cache", "journal-failed"] });
    expect(pressedDisks(check)).toBe("root");
    expect(pressedDisks(parseDiskCheck("disk root 50 8000000 data 90 9000000 freed 0", 1))).toBe("data");
    expect(pressedDisks(parseDiskCheck("disk root 50 1000 data 20 9000000 freed 0", 1))).toBe("root");
    expect(pressedDisks(parseDiskCheck("disk root 50 8000000 data 20 9000000 freed 0", 1))).toBe("");
    for (const junk of ["", "disk unknown", "disk root x 1 data 2 3 freed 0", "disk root 50 1 data 2 3 freed 0 BAD"]) {
      expect(parseDiskCheck(junk, 1)).toEqual({ at: 1, root: null, data: null, freedKb: 0, steps: [] });
    }
  });
});

describe.skipIf(process.platform === "win32")("the disk upkeep on a machine", () => {
  const WANT = "ghcr.io/duskbotai/dusk-desktop:v6";
  /** the script against stand-ins: df reads `df-root` and `df-data`; each cleaning tool logs and, when `after-<tool>`
   *  is there, leaves the root disk as that file says */
  async function machine() {
    const dir = mkdtempSync(join(tmpdir(), "dusk-disk-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const bin = join(dir, "bin"), home = join(dir, "home"), app = join(dir, "app");
    mkdirSync(bin); mkdirSync(home); mkdirSync(join(app, "shared"), { recursive: true });
    writeFileSync(join(app, "shared", "bot-desktop.ts"), `export const BOT_DESKTOP_IMAGE = "${WANT}";\n`);
    const tool = (name: string, body: string) => { writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`); chmodSync(join(bin, name), 0o755); };
    const effect = (key: string) => `echo "${key} $*" >> ${dir}/log; [ -f ${dir}/after-${key} ] && cp ${dir}/after-${key} ${dir}/df-root; exit 0`;
    tool("df", `case "$2" in /) f=${dir}/df-root ;; /data) f=${dir}/df-data ;; *) exit 1 ;; esac
read -r pct kb fs < "$f"
echo "Filesystem 1024-blocks Used Available Capacity Mounted on"
echo "$fs 100 1 $kb $pct% $2"`);
    tool("docker", `case "$1 $2" in
  "builder prune") ${effect("build-cache")} ;;
  "image prune") ${effect("dangling-images")} ;;
  "image ls") cat ${dir}/images ;;
  "image rm") ${effect("old-images")} ;;
esac`);
    tool("journalctl", effect("journal"));
    tool("apt-get", effect("apt"));
    tool("timeout", `shift; exec "$@"`);
    tool("sudo", `[ "$1" = -n ] && shift; exec "$@"`);
    tool("omb-home", `echo "omb-home $*" >> ${dir}/log; [ "$1" = snapshot-done ] && rm -f ${home}/.omb-snapshot.tar; echo removed`);
    writeFileSync(join(dir, "images"), `${WANT}\nghcr.io/duskbotai/dusk-desktop:v5\nghcr.io/duskbotai/dusk-desktop:<none>\n`);
    await new Promise<void>(resolve => { const server = createServer().listen(join(dir, "docker.sock"), () => resolve()); cleanup.push(() => new Promise<void>(r => server.close(() => r()))); });
    const script = DISK_UPKEEP_SCRIPT.replaceAll(HOME_CONTROL, join(bin, "omb-home")).replaceAll(`${CLOUD_HOME.root}/app`, app)
      .replaceAll(INSTABOX_USER_HOME, home).replaceAll("/var/run/docker.sock", join(dir, "docker.sock"));
    writeFileSync(join(dir, "upkeep"), script);
    const disks = (root: string, data: string) => { writeFileSync(join(dir, "df-root"), `${root} /dev/root\n`); writeFileSync(join(dir, "df-data"), `${data} /dev/data\n`); };
    const after = (key: string, root: string) => writeFileSync(join(dir, `after-${key}`), `${root} /dev/root\n`);
    const tar = (minutesOld: number) => {
      const file = join(home, ".omb-snapshot.tar"), at = Date.now() / 1000 - minutesOld * 60;
      writeFileSync(file, "tar"); utimesSync(file, at, at); return file;
    };
    const run = (snapshot = false) => execFileSync("bash", [join(dir, "upkeep"), ...(snapshot ? ["snapshot"] : [])], { encoding: "utf8", env: { PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: dir } }).trim();
    const asked = () => existsSync(join(dir, "log")) ? readFileSync(join(dir, "log"), "utf8").trim().split("\n") : [];
    return { run, asked, disks, after, tar };
  }

  it("is marked for the fake machine, is valid bash and sends the snapshot step only when asked", () => {
    expect(DISK_UPKEEP_SCRIPT).toContain(DISK_UPKEEP_MARK);
    execFileSync("bash", ["-n", "-c", DISK_UPKEEP_SCRIPT]);
    expect(diskUpkeepCommand(false)).toMatch(new RegExp(`' ${DISK_UPKEEP_MARK}$`));
    expect(diskUpkeepCommand(true)).toMatch(new RegExp(`' ${DISK_UPKEEP_MARK} snapshot$`));
  });

  it("only measures disks under the line, and keeps a stale snapshot tar unless asked", async () => {
    const m = await machine();
    m.disks("89 2000000", "81 4000000");
    const tar = m.tar(120);
    expect(m.run(false)).toBe("disk root 89 2000000 data 81 4000000 freed 0");
    expect(m.asked()).toEqual([]);
    expect(existsSync(tar)).toBe(true);
  });

  it("removes a stale snapshot tar and its scratch when asked, with both disks under the line", async () => {
    const m = await machine();
    m.disks("50 8000000", "40 9000000");
    const tar = m.tar(120);
    writeFileSync(`${tar}.part`, "part"); utimesSync(`${tar}.part`, Date.now() / 1000 - 3600, Date.now() / 1000 - 3600);
    expect(m.run(true)).toBe("disk root 50 8000000 data 40 9000000 freed 0 snapshot");
    expect(m.asked()).toEqual(["omb-home snapshot-done"]);
    expect(existsSync(tar)).toBe(false);
    expect(existsSync(`${tar}.part`)).toBe(false);
    expect(m.run(true)).toBe("disk root 50 8000000 data 40 9000000 freed 0");
  });

  it("frees the root disk safest first and stops once it is under the line", async () => {
    const m = await machine();
    m.disks("100 0", "81 4000000");
    m.after("build-cache", "95 500000");
    m.after("dangling-images", "70 4000000");
    expect(m.run()).toBe("disk root 70 4000000 data 81 4000000 freed 4000000 build-cache dangling-images");
    expect(m.asked()).toEqual(["build-cache builder prune -f", "dangling-images image prune -f"]);
  });

  it("removes only other tags of the bot computers' image, and leaves /data alone while only root is pressed", async () => {
    const m = await machine();
    m.disks("100 0", "50 9000000");
    const tar = m.tar(120);
    m.after("old-images", "60 6000000");
    expect(m.run(false)).toBe("disk root 60 6000000 data 50 9000000 freed 6000000 build-cache dangling-images journal apt old-images");
    expect(m.asked()).toEqual(["build-cache builder prune -f", "dangling-images image prune -f", "journal --vacuum-size=200M", "apt clean",
      "old-images image rm ghcr.io/duskbotai/dusk-desktop:v5"]);
    expect(existsSync(tar)).toBe(true);
  });

  it("removes a leftover snapshot tar only when asked and only once it is 30 minutes old", async () => {
    const m = await machine();
    m.disks("50 8000000", "95 500000");
    let tar = m.tar(120);
    expect(m.run(false)).toBe("disk root 50 8000000 data 95 500000 freed 0");
    expect(existsSync(tar)).toBe(true);
    tar = m.tar(5);
    expect(m.run(true)).toBe("disk root 50 8000000 data 95 500000 freed 0");
    expect(existsSync(tar)).toBe(true);
    tar = m.tar(31);
    expect(m.run(true)).toBe("disk root 50 8000000 data 95 500000 freed 0 snapshot");
    expect(existsSync(tar)).toBe(false);
    expect(m.asked()).toEqual(["omb-home snapshot-done"]);
  });
});

describe("the reconciler's disk upkeep", () => {
  const upkeeps = (f: Awaited<ReturnType<typeof homeFixture>>) => f.api.requests.filter(r => r.path.endsWith("/exec") && (r.body as { cmd: string }).cmd.includes(DISK_UPKEEP_MARK))
    .map(r => (r.body as { cmd: string }).cmd.endsWith(" snapshot") ? "snapshot" : "plain");

  it("runs on a running home every 10 minutes, never on a sleeping one, and lets the tar go only when no backup can be reading it", async () => {
    const info = vi.spyOn(console, "log").mockImplementation(() => {});
    cleanup.push(() => info.mockRestore());
    const f = await homeFixture();
    const { c } = await f.paid();
    const pass = async (ms: number) => { f.advance(ms); c.nextAttemptAt = 0; await f.service.reconcile(); };
    await pass(61_000);
    await pass(61_000);
    expect(upkeeps(f)).toHaveLength(1);
    expect(c.managed!.disk!.last).toMatchObject({ root: { pct: 40 }, data: { pct: 20 }, steps: [] });
    expect(upkeeps(f).at(-1)).toBe("snapshot");
    c.managed!.lastBackupTryAt = f.now();
    await pass(DISK_UPKEEP_MS);
    expect(upkeeps(f).at(-1)).toBe("plain");
    await pass(SNAPSHOT_BUSY_MS - DISK_UPKEEP_MS);
    expect(upkeeps(f).at(-1)).toBe("snapshot");

    await f.asleep(c);
    const before = upkeeps(f).length;
    for (let n = 0; n < 3; n++) await pass(DISK_UPKEEP_MS);
    expect(c.status).toBe("sleeping");
    expect(upkeeps(f)).toHaveLength(before);
  });

  it("audits a cleanup, emails once when a disk stays pressed after three, and once more when it has room", async () => {
    const info = vi.spyOn(console, "log").mockImplementation(() => {});
    cleanup.push(() => info.mockRestore());
    const f = await homeFixture();
    const { c } = await f.paid();
    const actions = () => f.audit.entries(c.id).filter(e => e.action.startsWith("disk_")).map(e => `${e.action}:${e.reason}`);
    const pass = async (ms: number) => { f.advance(ms); c.nextAttemptAt = 0; await f.service.reconcile(); };
    const full = "disk root 99 100000 data 81 4000000 freed 2048 build-cache dangling-images journal apt";
    f.api.diskAnswers("disk root 95 600000 data 81 4000000 freed 5000000 build-cache", "disk root 70 4000000 data 81 4000000 freed 0",
      ...Array.from({ length: DISK_ALERT_CHECKS + 1 }, () => full), "disk root 60 6000000 data 81 4000000 freed 0");
    await pass(61_000);
    expect(actions()).toEqual(["disk_cleaned:periodic", "disk_full:periodic"]);
    await pass(DISK_UPKEEP_MS);
    expect(actions().at(-1)).toBe("disk_ok:recovered");
    expect(c.managed!.disk!.incident).toBeNull();
    for (let n = 0; n < DISK_ALERT_CHECKS + 1; n++) await pass(DISK_UPKEEP_MS);
    expect(f.outages.map(o => o.action)).toEqual(["outage_open"]);
    expect(f.outages[0]!.title).toBe(`cloud ${c.id.slice(0, 8)}: disk nearly full`);
    expect(f.outages[0]!.reason).toContain(`cloud ${c.id}: its disk stays nearly full after ${DISK_ALERT_CHECKS} cleanups`);
    expect(f.outages[0]!.reason).toContain("root 99% (0.1 GB free)");
    expect(c.managed!.disk!.incident).toMatchObject({ checks: DISK_ALERT_CHECKS + 1, alerted: true, disks: "root" });
    await pass(DISK_UPKEEP_MS);
    expect(f.outages.map(o => o.action)).toEqual(["outage_open", "outage_close"]);
    expect(f.outages[1]!.key).toBe(f.outages[0]!.key);
    expect(f.outages[1]!.reason).toContain("its disk has room again");
    expect(actions().filter(a => a.startsWith("disk_full"))).toHaveLength(2);
  });
});
