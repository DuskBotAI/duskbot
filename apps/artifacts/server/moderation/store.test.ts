import { MongoClient } from "mongodb";
import { afterAll, describe, expect, it } from "vitest";
import type { ArtifactRecord } from "../db/types.ts";
import { createMemoryModerationStore, createMongoModerationStore, OpenFlagExists, type FlagRow, type ModerationStore } from "./store.ts";

// needs a MongoDB whose user may drop DUSK_TEST_MONGODB_DB (default dusk_artifacts_test)
const mongoUri = process.env.DUSK_TEST_MONGODB_URI;
const mongoDb = `${process.env.DUSK_TEST_MONGODB_DB || "dusk_artifacts_test"}_mod`;
let mongo: MongoClient | null = null;
afterAll(async () => { await mongo?.close(); });

const ID = (n: number) => `a${String(n).padStart(21, "0")}`;
const record = (n: number, level: string, updatedAt: Date, state = "active"): ArtifactRecord => ({ _id: ID(n), ownerId: "o", title: "t", kind: "app", format: "html", state: state as "active",
  share: { level: level as "link", linkRole: "view", pinnedVersion: null }, head: 1, bytes: 1, createdBy: { kind: "person", accountId: "o" }, lastEditedBy: { kind: "person", accountId: "o" },
  createdAt: updatedAt, updatedAt, viewCount: 0 });

const stores: Array<[string, (artifacts: ArtifactRecord[]) => Promise<ModerationStore>]> = [["memory", async artifacts => createMemoryModerationStore(() => artifacts)]];
if (mongoUri) stores.push(["mongodb", async artifacts => {
  mongo ??= await new MongoClient(mongoUri).connect();
  const db = mongo.db(mongoDb);
  await db.dropDatabase();
  if (artifacts.length) await db.collection<ArtifactRecord>("artifacts").insertMany(artifacts);
  return createMongoModerationStore(db);
}]);

const flag = (artifactId: string, over: Partial<FlagRow> = {}): FlagRow => ({ _id: `flag_${artifactId.slice(-8)}${over.status ?? "open"}`, artifactId, ownerId: "o", status: "open", severity: "high", action: "hold", held: false,
  categories: [{ category: "phishing", score: 110, severity: "high" }], findings: [], contentHash: "h", kind: "app", shareLevel: "link", title: "t", createdAt: new Date(1_000), updatedAt: new Date(1_000), ...over });

describe.each(stores)("the moderation store on %s", (_name, open) => {
  it("queues one job per artifact, keeps the earlier due time, honours the gap, and leaves a job pending when a change lands mid-scan", async () => {
    const store = await open([]);
    const t0 = new Date(1_000_000);
    await store.enqueue(ID(1), "share", t0, 0);
    await store.enqueue(ID(1), "doc", new Date(t0.getTime() + 30_000), 300_000);
    let stats = await store.queueStats(t0);
    expect(stats).toMatchObject({ pending: 1, overdue: 1, dead: 0 });
    const job = (await store.claim(t0, 120_000))!;
    expect(job).toMatchObject({ _id: ID(1), attempts: 1, seq: 2 });
    expect(await store.claim(t0, 120_000)).toBeNull();
    await store.enqueue(ID(1), "doc", t0, 300_000);
    await store.done(ID(1), job.seq, t0);
    stats = await store.queueStats(t0);
    expect(stats.pending).toBe(1);
    const again = (await store.claim(t0, 120_000))!;
    expect(again.seq).toBe(3);
    await store.done(ID(1), again.seq, t0);
    expect((await store.queueStats(t0)).pending).toBe(0);
    await store.enqueue(ID(1), "doc", t0, 300_000);
    expect(await store.claim(new Date(t0.getTime() + 299_000), 120_000)).toBeNull();
    const after = new Date(t0.getTime() + 300_001);
    await store.done(ID(1), (await store.claim(after, 120_000))!.seq, after);
    await store.enqueue(ID(1), "doc", after, 300_000);
    expect(await store.claim(new Date(after.getTime() + 299_000), 120_000)).toBeNull();
  });

  it("re-offers a job whose lease ran out, retries a failure later and keeps a given-up job as dead", async () => {
    const store = await open([]);
    const t0 = new Date(5_000_000);
    await store.enqueue(ID(2), "share", t0, 0);
    expect((await store.claim(t0, 60_000))!.attempts).toBe(1);
    expect((await store.claim(new Date(t0.getTime() + 60_001), 60_000))!.attempts).toBe(2);
    await store.failed(ID(2), "boom", new Date(t0.getTime() + 200_000));
    expect(await store.claim(new Date(t0.getTime() + 100_000), 60_000)).toBeNull();
    expect((await store.queueStats(new Date(t0.getTime() + 300_000))).oldestOverdueAt?.getTime()).toBe(t0.getTime() + 200_000);
    await store.failed(ID(2), "boom", null);
    expect(await store.queueStats(t0)).toMatchObject({ pending: 0, dead: 1 });
    await store.enqueue(ID(2), "admin", t0, 0);
    expect(await store.queueStats(t0)).toMatchObject({ pending: 1, dead: 0 });
  });

  it("allows one open flag per artifact, counts open flags by severity and remembers cleared content", async () => {
    const store = await open([]);
    await store.insertFlag(flag(ID(3)));
    await expect(store.insertFlag({ ...flag(ID(3)), _id: "flag_other0001" })).rejects.toBeInstanceOf(OpenFlagExists);
    await store.insertFlag(flag(ID(4), { severity: "medium", action: "notify", createdAt: new Date(2_000) }));
    expect(await store.flagStats()).toEqual({ open: { high: 1, medium: 1, low: 0 }, oldestOpenHighAt: new Date(1_000) });
    await store.updateFlag(flag(ID(3))._id, { status: "cleared" });
    await store.insertFlag({ ...flag(ID(3)), _id: "flag_second001" });
    expect((await store.listFlags({ status: "open", limit: 10 })).map(row => row._id).sort()).toEqual(["flag_00000004open", "flag_second001"].sort());
    expect(await store.isCleared(ID(3), "h")).toBe(false);
    await store.addClear(ID(3), "h", "admin", new Date());
    await store.addClear(ID(3), "h", "admin", new Date());
    expect(await store.isCleared(ID(3), "h")).toBe(true);
  });

  it("records a mail key once, and moves mail between states only from the state it expects", async () => {
    const store = await open([]);
    const row = { _id: "flag|x|hold|phishing", status: "pending" as const, kind: "flag" as const, createdAt: new Date(1), attempts: 0 };
    expect(await store.addMail(row)).toBe(true);
    expect(await store.addMail(row)).toBe(false);
    expect(await store.setMail([row._id], { status: "sending", batch: "b" }, "pending")).toBe(1);
    expect(await store.setMail([row._id], { status: "sending", batch: "c" }, "pending")).toBe(0);
    await store.incMailAttempts([row._id]);
    expect((await store.mailWith("sending", 10))[0]).toMatchObject({ attempts: 1, batch: "b" });
    expect(await store.mailCounts()).toEqual({ pending: 0, sending: 1, sent: 0, failed: 0 });
  });

  it("finds shared artifacts for the backfill and the sweep, and counts near-identical content", async () => {
    const t = new Date(10_000_000);
    const store = await open([record(1, "link", t), record(2, "private", t), record(3, "public", new Date(1)), record(4, "link", t, "trashed"), record(5, "public", t, "under_review")]);
    expect(await store.sharedPage("", 2)).toEqual([ID(1), ID(3)]);
    expect(await store.sharedPage(ID(3), 10)).toEqual([ID(5)]);
    expect((await store.changedShared(new Date(t.getTime() - 1), 10)).sort()).toEqual([ID(1), ID(5)]);
    expect(await store.underReviewCount()).toBe(1);
    const scan = (n: number, fuzzy: string) => ({ _id: ID(n), hash: `h${n}`, fuzzy, ownerId: "o", scannedAt: t, rules: 1, firstSharedAt: t, sharerIp: "ip" });
    for (const n of [1, 2, 3]) await store.putScan(scan(n, "same"));
    expect(await store.spamCounts(scan(1, "same"), new Date(t.getTime() - 1), new Date(t.getTime() - 1))).toEqual({ sameContent24h: 2, ownerShared1h: 2, ipShared1h: 2 });
    await store.patchState({ lastScanAt: t }, { mailFailures: 2 });
    expect(await store.state()).toMatchObject({ lastScanAt: t, mailFailures: 2 });
  });
});
