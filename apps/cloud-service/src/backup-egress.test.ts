// a home's own backups against its upload: what a backup reads is never the owner's upload, a backup that cannot
// succeed is not read again and again, and none is started through a limit that could not let it finish
import { randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
import { EGRESS_LIFT_COMMAND, egressLimitCommand, GB } from "./egress.ts";
import { INSTABOX_SNAPSHOT_FILE } from "./home.ts";
import { DAY_MS } from "./retention.ts";
import { homeFixture } from "./test-fixture.ts";

const MINUTE = 60_000;
const snapshotReads = (f: Awaited<ReturnType<typeof homeFixture>>) =>
  f.api.requests.filter(r => r.method === "GET" && r.path.includes("/files/content") && decodeURIComponent(r.path).includes(INSTABOX_SNAPSHOT_FILE)).length;

it("keeps what a backup read off the home's upload: the meter's jump is the service's, the owner's upload is the rest", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  const serverId = c.serverId!;
  f.api.machines.get(serverId)!.volume.set("data/notes/big.bin", randomBytes(200_000));
  f.advance(11 * MINUTE);
  expect(await f.service.managed!.backupNow!(c)).toBe(true);
  const own = c.managed!.egress!.own!;
  expect(own).toBeGreaterThan(200_000);
  // the provider's meter shows the read on top of the owner's 3 GB
  f.api.egress(serverId, 3 * GB + own);
  f.advance(6 * MINUTE); c.nextAttemptAt = 0; await f.service.reconcile();
  expect(f.service.view(c).egress).toMatchObject({ bytes: 3 * GB, state: "ok" });
});

it("reads a backup found too large once, tries again only a day later, and then reads nothing until the volume shrinks", async () => {
  const f = await homeFixture({ settings: { maxBackupBytes: 64 * 1024 } });
  const { c } = await f.paid();
  const machine = f.api.machines.get(c.serverId!)!;
  machine.volume.set("data/notes/big.bin", randomBytes(256 * 1024));
  const managed = f.service.managed!;
  const tries = () => f.audit.entries(c.id).filter(e => e.action === "backup_skipped" && e.reason === "too_large");

  // a day of asks every ten minutes: one read, its tar left nowhere on the machine
  f.advance(11 * MINUTE);
  for (let n = 0; n < 6 * 24 - 1; n++) { await managed.backupNow!(c); f.advance(10 * MINUTE); }
  expect(tries()).toHaveLength(1);
  expect(snapshotReads(f)).toBe(1);
  expect(machine.files.has(INSTABOX_SNAPSHOT_FILE)).toBe(false);
  expect(c.managed!.backupProblem).toBe("too_large");

  // a day later: tried again, the snapshot is as big, so not a byte of it is read
  f.advance(20 * MINUTE);
  expect(await managed.backupNow!(c)).toBe(false);
  expect(tries()).toHaveLength(2);
  expect(tries()[1]!.detail).toMatchObject({ unread: true });
  expect(snapshotReads(f)).toBe(1);
  expect(machine.files.has(INSTABOX_SNAPSHOT_FILE)).toBe(false);

  // the owner made room: the next day's try reads it and keeps it
  machine.volume.delete("data/notes/big.bin");
  f.advance(DAY_MS);
  expect(await managed.backupNow!(c)).toBe(true);
  expect(snapshotReads(f)).toBe(2);
  expect(c.managed!.backupProblem).toBeNull();
  expect(c.managed!.tooLarge).toBeNull();
});

it("waits a backup period after a backup found too large, also for the backup an awake home is overdue", async () => {
  const f = await homeFixture({ settings: { maxBackupBytes: 64 * 1024 } });
  const { c } = await f.paid();
  f.api.machines.get(c.serverId!)!.volume.set("data/notes/big.bin", randomBytes(256 * 1024));
  // a home that never sleeps: its overdue backup is due from its second day, then every six hours, a day once too large
  for (let n = 0; n < 4 * 24 * 6; n++) { f.advance(10 * MINUTE); c.nextAttemptAt = 0; await f.service.reconcile(); }
  const tries = f.audit.entries(c.id).filter(e => e.action === "backup_skipped" && e.reason === "too_large");
  expect(tries.length).toBeGreaterThanOrEqual(2);
  expect(tries.length).toBeLessThanOrEqual(3);
  expect(snapshotReads(f)).toBe(1);
});

it("starts no backup read through an upload limit that could not let it finish, and removes the snapshot it made", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  const serverId = c.serverId!, machine = f.api.machines.get(serverId)!;
  const rates = new Set([2, 1, 0.512, 0.256].map(mbit => egressLimitCommand(mbit)));
  f.api.onExec(({ cmd }) => {
    if (rates.has(cmd)) return { exitCode: 0, stdout: "limited eth0\n" };
    if (cmd === EGRESS_LIFT_COMMAND) return { exitCode: 0, stdout: "lifted\n" };
    // a 3 GB home: 3.3 hours at 2 Mbit/s
    if (cmd.includes("omb-home snapshot") && !cmd.includes("snapshot-done")) { machine.files.set(INSTABOX_SNAPSHOT_FILE, Buffer.from("tar")); return { exitCode: 0, stdout: "snapshot 3000000000\n" }; }
    return null;
  });
  f.advance(7 * 3_600_000);
  f.api.egress(serverId, 45 * GB);
  f.advance(6 * MINUTE); c.nextAttemptAt = 0; await f.service.reconcile();
  expect(f.service.view(c).egress).toMatchObject({ state: "slowed" });
  expect(c.managed!.egress!.limited).toMatchObject({ mbit: 2 });

  f.advance(11 * MINUTE);
  expect(await f.service.managed!.backupNow!(c)).toBe(false);
  expect(f.audit.entries(c.id).filter(e => e.action === "backup_skipped").map(e => e.reason)).toEqual(["egress_limited"]);
  expect(snapshotReads(f)).toBe(0);
  expect(machine.files.has(INSTABOX_SNAPSHOT_FILE)).toBe(false);
  // and it is not tried again within the backup period
  f.advance(11 * MINUTE);
  expect(await f.service.managed!.backupNow!(c)).toBe(false);
  expect(f.audit.entries(c.id).filter(e => e.action === "backup_skipped")).toHaveLength(1);
});

it("records a backup that breaks off part way, keeps its bytes off the upload, and waits twice as long after each one in a row", async () => {
  const f = await homeFixture({ settings: { backupEveryMs: 72 * 3_600_000 } });
  const { c } = await f.paid();
  const machine = f.api.machines.get(c.serverId!)!, managed = f.service.managed!;
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const read = f.provider.snapshotTar.bind(f.provider);
  // the provider's read gives a megabyte, then the connection drops
  f.provider.snapshotTar = async () => {
    let pulls = 0;
    return new ReadableStream<Uint8Array>({ pull(ctl) { if (pulls++ === 0) ctl.enqueue(new Uint8Array(1_000_000)); else ctl.error(new Error("socket hang up")); } });
  };
  const failed = () => f.audit.entries(c.id).filter(e => e.action === "backup_failed");
  f.advance(11 * MINUTE);
  for (let n = 0; n < 6 * 12; n++) { await managed.backupNow!(c).catch(() => false); f.advance(10 * MINUTE); }
  // twelve hours of asks every ten minutes: tried after 0, 20, 40, 80, 160 and 320 minutes, not 72 times
  expect(failed()).toHaveLength(6);
  expect(failed().map(e => e.reason)).toEqual(Array(6).fill("read_failed"));
  expect(failed()[0]!.detail).toMatchObject({ error: "Error", read: 1_000_000, failures: 1 });
  expect(c.managed!.backupProblem).toBe("read_failed");
  expect(c.managed!.egress!.own).toBe(6_000_000);
  expect(machine.files.has(INSTABOX_SNAPSHOT_FILE)).toBe(false);
  expect(warn.mock.calls.some(call => String(call[0]).includes("broke off (read_failed, 1000000 bytes read): socket hang up"))).toBe(true);

  // the waits stop growing at the backup period; a read that works again starts them over
  f.provider.snapshotTar = read;
  f.advance(72 * 3_600_000);
  expect(await managed.backupNow!(c)).toBe(true);
  expect(c.managed!.backupProblem).toBeNull();
  expect(c.managed!.backupFailures).toBe(0);
});

it("records a snapshot the provider refused (busy, down) as a failed backup too", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  f.advance(11 * MINUTE);
  f.api.failNext(1);
  await expect(f.service.managed!.backupNow!(c)).rejects.toThrow();
  expect(f.audit.entries(c.id).filter(e => e.action === "backup_failed").map(e => e.reason)).toEqual(["snapshot_failed"]);
  expect(c.managed!.backupProblem).toBe("snapshot_failed");
  expect(c.managed!.backupFailures).toBe(1);
});
