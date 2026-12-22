// a home's backups that cannot succeed: one found too large is not read again and again, and one that breaks off is
// recorded and waits longer each time (what a backup reads never counting as the owner's upload is egress.test.ts)
import { randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
import { INSTABOX_SNAPSHOT_FILE } from "./home.ts";
import { DAY_MS } from "./retention.ts";
import { homeFixture } from "./test-fixture.ts";

const MINUTE = 60_000;
const snapshotReads = (f: Awaited<ReturnType<typeof homeFixture>>) =>
  f.api.requests.filter(r => r.method === "GET" && r.path.includes("/files/content") && decodeURIComponent(r.path).includes(INSTABOX_SNAPSHOT_FILE)).length;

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
  await new Promise(r => setTimeout(r, 20)); // the stopped read removes its tar without waiting on it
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

it("records a backup that breaks off part way and waits twice as long after each one in a row", async () => {
  const f = await homeFixture({ settings: { backupEveryMs: 72 * 3_600_000 } });
  const { c } = await f.paid();
  const managed = f.service.managed!;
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

it("continues a backup read the provider cut part way where it stopped, and keeps the backup (2026-12-20)", async () => {
  // InstaBox drops a download that moves no bytes for 60 s; each read of a 4.9 GB home broke off after 1 to 4.8 GB with
  // "terminated" and started over from zero, four times, until the home was archived without its final backup
  const f = await homeFixture();
  const { c } = await f.paid();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  f.api.machines.get(c.serverId!)!.volume.set("data/notes/big.bin", randomBytes(3 * 1024 * 1024));
  f.api.cutDownloads(512 * 1024, 1024 * 1024);
  f.advance(11 * MINUTE);
  expect(await f.service.managed!.backupNow!(c)).toBe(true);
  expect(f.audit.entries(c.id).filter(e => e.action === "backup_failed")).toEqual([]);
  expect(c.managed!.backupProblem).toBeNull();
  expect(c.managed!.backups.at(-1)!.verifiedAt).not.toBeNull();
  // one read and two continuations, each from the byte it got to (a dropped socket loses what was in flight), only for
  // the same version of the tar
  const reads = f.api.requests.filter(r => r.method === "GET" && decodeURIComponent(r.path).includes(INSTABOX_SNAPSHOT_FILE));
  expect(reads).toHaveLength(3);
  expect(reads[0]!.headers.range).toBeUndefined();
  const from = reads.slice(1).map(r => Number(/^bytes=(\d+)-$/.exec(String(r.headers.range))?.[1]));
  expect(from[0]).toBeGreaterThan(0); expect(from[0]).toBeLessThanOrEqual(512 * 1024);
  expect(from[1]).toBeGreaterThan(from[0]!); expect(from[1]).toBeLessThanOrEqual(from[0]! + 1024 * 1024);
  expect(reads.slice(1).every(r => typeof r.headers["if-range"] === "string")).toBe(true);
  expect(warn.mock.calls.filter(call => String(call[0]).includes("was cut at"))).toHaveLength(2);
  // the machine's lease is held for the read, so its own idle pause cannot end a long one
  const first = f.api.requests.indexOf(reads[0]!);
  expect(f.api.requests.slice(first - 3, first).some(r => r.method === "PUT" && r.path.includes("/activity-leases/"))).toBe(true);
});
