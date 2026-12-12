import { MongoServerError, type Collection, type Db } from "mongodb";
import type { ArtifactRecord } from "../db/types.ts";
import type { Action, Category, Finding, Severity } from "./rules.ts";

/** One row per artifact that was ever queued: pending while a scan is owed, kept after for the debounce. */
export interface JobRow {
  _id: string;
  pending: boolean;
  dueAt: Date;
  pendingSince: Date | null;
  lastScannedAt: Date | null;
  lockedUntil: Date | null;
  attempts: number;
  /** bumped by every enqueue, so a scan that finishes after a newer change leaves the job pending */
  seq: number;
  reason: string;
  /** scan even unchanged content (rescan --force) */
  force?: boolean;
  /** this scan may hold while auto-hold is off (rescan --hold) */
  holdOk?: boolean;
  dead?: boolean;
  lastError?: string | null;
}
export interface ScanRow { _id: string; hash: string; fuzzy: string; ownerId: string; scannedAt: Date; rules: number; firstSharedAt: Date; sharerIp: string | null }
export type FlagStatus = "open" | "cleared" | "actioned";
export interface FlagRow {
  _id: string;
  artifactId: string;
  ownerId: string;
  status: FlagStatus;
  severity: Severity;
  action: Action;
  /** true when this flag moved the artifact to under_review */
  held: boolean;
  /** a "hold" verdict that was not held: auto-hold off, or `holdBlocked` */
  wouldHold?: boolean;
  /** why a hold verdict was not applied automatically: "auto_hold_off", "not_owner_written", "others_can_edit" */
  holdBlocked?: string | null;
  /** who wrote the content that was flagged, as far as the record says */
  writer?: { accountId: string | null; owner: boolean; othersCanEdit: boolean };
  categories: Array<{ category: Category; score: number; severity: Severity }>;
  findings: Finding[];
  contentHash: string;
  kind: string;
  shareLevel: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  closedAt?: Date | null;
  closedBy?: string | null;
  note?: string | null;
}
export interface MailLine { flagId: string; artifactId: string; title: string; severity: Severity; action: Action; held: boolean; categories: string[]; rules: string[]; excerpts: string[]; shareLevel: string; holdBlocked?: string | null }
/** `sentTo`: the admins who already got this one, so a send that failed part way never mails them twice */
export interface MailRow { _id: string; status: "pending" | "sending" | "sent" | "failed"; kind: "flag" | "digest"; createdAt: Date; attempts: number; line?: MailLine; batch?: string | null; doneAt?: Date | null; sentTo?: string[] }
export interface ModState { _id: "scanner"; lastScanAt: Date | null; lastSweepAt: Date | null; mailFailures: number; lastMailFailureAt: Date | null; lastMailAt: Date | null; scanFailures: number; lastScanFailureAt: Date | null }

export class OpenFlagExists extends Error {}

export interface ModerationStore {
  /** owes a scan no earlier than `earliest` and no sooner than `gapMs` after the last one; an earlier pending time is kept */
  enqueue(id: string, reason: string, earliest: Date, gapMs: number, flags?: { force?: boolean; holdOk?: boolean }): Promise<void>;
  claim(now: Date, leaseMs: number): Promise<JobRow | null>;
  done(id: string, seq: number, now: Date): Promise<void>;
  /** `retryAt` null: given up, kept as dead for the health check */
  failed(id: string, error: string, retryAt: Date | null): Promise<void>;
  queueStats(now: Date): Promise<{ pending: number; overdue: number; oldestOverdueAt: Date | null; dead: number }>;

  getScan(id: string): Promise<ScanRow | null>;
  putScan(row: ScanRow): Promise<void>;
  spamCounts(row: ScanRow, since24h: Date, since1h: Date): Promise<{ sameContent24h: number; ownerShared1h: number; ipShared1h: number }>;

  openFlagOf(artifactId: string): Promise<FlagRow | null>;
  insertFlag(row: FlagRow): Promise<void>;
  updateFlag(id: string, set: Partial<Omit<FlagRow, "_id">>): Promise<FlagRow | null>;
  getFlag(id: string): Promise<FlagRow | null>;
  listFlags(query: { status?: FlagStatus; limit: number; before?: Date }): Promise<FlagRow[]>;
  flagStats(): Promise<{ open: Record<Severity, number>; oldestOpenHighAt: Date | null }>;
  isCleared(artifactId: string, hash: string): Promise<boolean>;
  addClear(artifactId: string, hash: string, by: string, at: Date): Promise<void>;

  /** false when a mail with this key was recorded before: the key is the dedupe */
  addMail(row: MailRow): Promise<boolean>;
  mailWith(status: MailRow["status"], limit: number): Promise<MailRow[]>;
  setMail(ids: string[], set: Partial<Omit<MailRow, "_id">>, from?: MailRow["status"]): Promise<number>;
  incMailAttempts(ids: string[]): Promise<void>;
  addSentTo(ids: string[], address: string): Promise<void>;
  mailCounts(): Promise<Record<MailRow["status"], number>>;

  state(): Promise<ModState>;
  patchState(set: Partial<Omit<ModState, "_id">>, inc?: Partial<Record<"mailFailures" | "scanFailures", number>>): Promise<void>;

  /** link and public artifacts that are live: ids after `after` in id order, for the backfill */
  sharedPage(after: string, limit: number): Promise<string[]>;
  /** link and public artifacts whose record or live document changed since */
  changedShared(since: Date, limit: number): Promise<string[]>;
  underReviewCount(): Promise<number>;
}

const EMPTY_STATE = (): ModState => ({ _id: "scanner", lastScanAt: null, lastSweepAt: null, mailFailures: 0, lastMailFailureAt: null, lastMailAt: null, scanFailures: 0, lastScanFailureAt: null });
const SHARED = (record: ArtifactRecord) => (record.state === "active" || record.state === "under_review") && (record.share.level === "link" || record.share.level === "public");

export function createMemoryModerationStore(artifacts: () => ArtifactRecord[] = () => [], docChanges: () => Map<string, Date> = () => new Map()): ModerationStore & { jobs: Map<string, JobRow>; flags: Map<string, FlagRow>; mail: Map<string, MailRow> } {
  const copy = <T>(value: T): T => structuredClone(value);
  const jobs = new Map<string, JobRow>(), scans = new Map<string, ScanRow>(), flags = new Map<string, FlagRow>(), clears = new Set<string>(), mail = new Map<string, MailRow>();
  let state = EMPTY_STATE();
  return {
    jobs, flags, mail,
    async enqueue(id, reason, earliest, gapMs, flags = {}) {
      const job = jobs.get(id) ?? { _id: id, pending: false, dueAt: earliest, pendingSince: null, lastScannedAt: null, lockedUntil: null, attempts: 0, seq: 0, reason };
      if (flags.force) job.force = true;
      if (flags.holdOk) job.holdOk = true;
      const target = new Date(Math.max(earliest.getTime(), (job.lastScannedAt?.getTime() ?? 0) + gapMs));
      job.dueAt = job.pending && job.dueAt < target ? job.dueAt : target;
      if (!job.pending) job.pendingSince = earliest;
      job.pending = true;
      job.dead = false;
      job.seq += 1;
      job.reason = reason;
      jobs.set(id, job);
    },
    async claim(now, leaseMs) {
      const due = [...jobs.values()].filter(job => job.pending && job.dueAt <= now && (!job.lockedUntil || job.lockedUntil <= now)).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())[0];
      if (!due) return null;
      due.lockedUntil = new Date(now.getTime() + leaseMs);
      due.attempts += 1;
      return copy(due);
    },
    async done(id, seq, now) {
      const job = jobs.get(id);
      if (!job) return;
      job.lockedUntil = null;
      job.lastScannedAt = now;
      job.lastError = null;
      if (job.seq === seq) { job.pending = false; job.attempts = 0; job.pendingSince = null; job.force = false; job.holdOk = false; }
    },
    async failed(id, error, retryAt) {
      const job = jobs.get(id);
      if (!job) return;
      job.lockedUntil = null;
      job.lastError = error;
      if (retryAt) job.dueAt = retryAt; else { job.pending = false; job.dead = true; job.pendingSince = null; }
    },
    async queueStats(now) {
      const pending = [...jobs.values()].filter(job => job.pending), overdue = pending.filter(job => job.dueAt <= now);
      const oldest = overdue.map(job => job.dueAt).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
      return { pending: pending.length, overdue: overdue.length, oldestOverdueAt: oldest, dead: [...jobs.values()].filter(job => job.dead).length };
    },
    async getScan(id) { const row = scans.get(id); return row ? copy(row) : null; },
    async putScan(row) { scans.set(row._id, copy(row)); },
    async spamCounts(row, since24h, since1h) {
      const others = [...scans.values()].filter(item => item._id !== row._id);
      return { sameContent24h: others.filter(item => item.fuzzy === row.fuzzy && item.scannedAt >= since24h).length,
        ownerShared1h: others.filter(item => item.ownerId === row.ownerId && item.firstSharedAt >= since1h).length,
        ipShared1h: row.sharerIp ? others.filter(item => item.sharerIp === row.sharerIp && item.firstSharedAt >= since1h).length : 0 };
    },
    async openFlagOf(artifactId) { const row = [...flags.values()].find(item => item.artifactId === artifactId && item.status === "open"); return row ? copy(row) : null; },
    async insertFlag(row) {
      if (row.status === "open" && [...flags.values()].some(item => item.artifactId === row.artifactId && item.status === "open")) throw new OpenFlagExists();
      flags.set(row._id, copy(row));
    },
    async updateFlag(id, set) { const row = flags.get(id); if (!row) return null; Object.assign(row, copy(set)); return copy(row); },
    async getFlag(id) { const row = flags.get(id); return row ? copy(row) : null; },
    async listFlags(query) {
      return [...flags.values()].filter(item => (!query.status || item.status === query.status) && (!query.before || item.createdAt < query.before))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, query.limit).map(copy);
    },
    async flagStats() {
      const open = { high: 0, medium: 0, low: 0 };
      let oldest: Date | null = null;
      for (const row of flags.values()) {
        if (row.status !== "open") continue;
        open[row.severity] += 1;
        if (row.severity === "high" && (!oldest || row.createdAt < oldest)) oldest = row.createdAt;
      }
      return { open, oldestOpenHighAt: oldest };
    },
    async isCleared(artifactId, hash) { return clears.has(`${artifactId}:${hash}`); },
    async addClear(artifactId, hash) { clears.add(`${artifactId}:${hash}`); },
    async addMail(row) { if (mail.has(row._id)) return false; mail.set(row._id, copy(row)); return true; },
    async mailWith(status, limit) { return [...mail.values()].filter(item => item.status === status).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).slice(0, limit).map(copy); },
    async setMail(ids, set, from) {
      let n = 0;
      for (const id of ids) { const row = mail.get(id); if (row && (!from || row.status === from)) { Object.assign(row, copy(set)); n++; } }
      return n;
    },
    async incMailAttempts(ids) { for (const id of ids) { const row = mail.get(id); if (row) row.attempts += 1; } },
    async addSentTo(ids, address) { for (const id of ids) { const row = mail.get(id); if (row && !(row.sentTo ??= []).includes(address)) row.sentTo.push(address); } },
    async mailCounts() {
      const counts = { pending: 0, sending: 0, sent: 0, failed: 0 };
      for (const row of mail.values()) counts[row.status] += 1;
      return counts;
    },
    async state() { return copy(state); },
    async patchState(set, inc = {}) {
      state = { ...state, ...copy(set) };
      for (const [key, by] of Object.entries(inc) as Array<["mailFailures" | "scanFailures", number]>) state[key] += by;
    },
    async sharedPage(after, limit) { return artifacts().filter(item => SHARED(item) && item._id > after).map(item => item._id).sort().slice(0, limit); },
    async changedShared(since, limit) {
      const docs = docChanges();
      return artifacts().filter(item => SHARED(item) && (item.updatedAt >= since || (docs.get(item._id) ?? new Date(0)) >= since)).map(item => item._id).slice(0, limit);
    },
    async underReviewCount() { return artifacts().filter(item => item.state === "under_review").length; },
  };
}

const duplicate = (error: unknown) => error instanceof MongoServerError && error.code === 11000;

export async function createMongoModerationStore(db: Db): Promise<ModerationStore> {
  const jobs: Collection<JobRow> = db.collection("artifact_mod_jobs");
  const scans: Collection<ScanRow> = db.collection("artifact_mod_scans");
  const flags: Collection<FlagRow> = db.collection("artifact_mod_flags");
  const clears: Collection<{ _id: string; at: Date; by: string }> = db.collection("artifact_mod_clears");
  const mail: Collection<MailRow> = db.collection("artifact_mod_mail");
  const states: Collection<ModState> = db.collection("artifact_mod_state");
  const artifacts: Collection<ArtifactRecord> = db.collection("artifacts");
  const docs: Collection<{ _id: string; updatedAt: Date }> = db.collection("artifact_docs");
  await Promise.all([
    jobs.createIndexes([{ key: { pending: 1, dueAt: 1 } }, { key: { dead: 1 }, partialFilterExpression: { dead: true }, name: "dead_jobs" }]),
    scans.createIndexes([{ key: { fuzzy: 1, scannedAt: -1 } }, { key: { ownerId: 1, firstSharedAt: -1 } }, { key: { sharerIp: 1, firstSharedAt: -1 }, partialFilterExpression: { sharerIp: { $type: "string" } }, name: "sharer_ip" }]),
    flags.createIndexes([{ key: { artifactId: 1 }, unique: true, partialFilterExpression: { status: "open" }, name: "one_open_flag" }, { key: { status: 1, createdAt: -1 } }, { key: { status: 1, severity: 1, createdAt: 1 } }]),
    mail.createIndexes([{ key: { status: 1, createdAt: 1 } }]),
    docs.createIndexes([{ key: { updatedAt: -1 } }]),
  ]);
  return {
    async enqueue(id, reason, earliest, gapMs, flags = {}) {
      const target = { $max: [earliest, { $add: [{ $ifNull: ["$lastScannedAt", new Date(0)] }, gapMs] }] };
      await jobs.updateOne({ _id: id }, [{ $set: {
        dueAt: { $cond: [{ $and: [{ $eq: ["$pending", true] }, { $lt: ["$dueAt", target] }] }, "$dueAt", target] },
        pendingSince: { $cond: [{ $eq: ["$pending", true] }, "$pendingSince", earliest] },
        pending: true, dead: false, reason,
        ...(flags.force ? { force: true } : {}), ...(flags.holdOk ? { holdOk: true } : {}),
        seq: { $add: [{ $ifNull: ["$seq", 0] }, 1] },
        attempts: { $ifNull: ["$attempts", 0] }, lockedUntil: { $ifNull: ["$lockedUntil", null] }, lastScannedAt: { $ifNull: ["$lastScannedAt", null] },
      } }], { upsert: true });
    },
    claim: (now, leaseMs) => jobs.findOneAndUpdate({ pending: true, dueAt: { $lte: now }, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
      { $set: { lockedUntil: new Date(now.getTime() + leaseMs) }, $inc: { attempts: 1 } }, { sort: { dueAt: 1 }, returnDocument: "after" }),
    async done(id, seq, now) {
      const finished = await jobs.updateOne({ _id: id, seq }, { $set: { pending: false, attempts: 0, pendingSince: null, lockedUntil: null, lastScannedAt: now, lastError: null, force: false, holdOk: false } });
      if (!finished.matchedCount) await jobs.updateOne({ _id: id }, { $set: { lockedUntil: null, lastScannedAt: now, lastError: null } });
    },
    async failed(id, error, retryAt) {
      await jobs.updateOne({ _id: id }, { $set: retryAt ? { lockedUntil: null, lastError: error, dueAt: retryAt } : { lockedUntil: null, lastError: error, pending: false, dead: true, pendingSince: null } });
    },
    async queueStats(now) {
      const [pending, overdue, oldest, dead] = await Promise.all([jobs.countDocuments({ pending: true }), jobs.countDocuments({ pending: true, dueAt: { $lte: now } }),
        jobs.findOne({ pending: true, dueAt: { $lte: now } }, { sort: { dueAt: 1 }, projection: { dueAt: 1 } }), jobs.countDocuments({ dead: true })]);
      return { pending, overdue, oldestOverdueAt: oldest?.dueAt ?? null, dead };
    },
    getScan: id => scans.findOne({ _id: id }),
    async putScan(row) { await scans.replaceOne({ _id: row._id }, row, { upsert: true }); },
    async spamCounts(row, since24h, since1h) {
      const [sameContent24h, ownerShared1h, ipShared1h] = await Promise.all([
        scans.countDocuments({ fuzzy: row.fuzzy, scannedAt: { $gte: since24h }, _id: { $ne: row._id } }, { limit: 100 }),
        scans.countDocuments({ ownerId: row.ownerId, firstSharedAt: { $gte: since1h }, _id: { $ne: row._id } }, { limit: 100 }),
        row.sharerIp ? scans.countDocuments({ sharerIp: row.sharerIp, firstSharedAt: { $gte: since1h }, _id: { $ne: row._id } }, { limit: 100 }) : Promise.resolve(0)]);
      return { sameContent24h, ownerShared1h, ipShared1h };
    },
    openFlagOf: artifactId => flags.findOne({ artifactId, status: "open" }),
    async insertFlag(row) { try { await flags.insertOne(row); } catch (error) { if (duplicate(error)) throw new OpenFlagExists(); throw error; } },
    updateFlag: (id, set) => flags.findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: "after" }),
    getFlag: id => flags.findOne({ _id: id }),
    listFlags: query => flags.find({ ...(query.status ? { status: query.status } : {}), ...(query.before ? { createdAt: { $lt: query.before } } : {}) }).sort({ createdAt: -1 }).limit(query.limit).toArray(),
    async flagStats() {
      const [rows, oldest] = await Promise.all([flags.aggregate<{ _id: Severity; n: number }>([{ $match: { status: "open" } }, { $group: { _id: "$severity", n: { $sum: 1 } } }]).toArray(),
        flags.findOne({ status: "open", severity: "high" }, { sort: { createdAt: 1 }, projection: { createdAt: 1 } })]);
      const open = { high: 0, medium: 0, low: 0 };
      for (const row of rows) open[row._id] = row.n;
      return { open, oldestOpenHighAt: oldest?.createdAt ?? null };
    },
    async isCleared(artifactId, hash) { return !!(await clears.findOne({ _id: `${artifactId}:${hash}` }, { projection: { _id: 1 } })); },
    async addClear(artifactId, hash, by, at) { await clears.updateOne({ _id: `${artifactId}:${hash}` }, { $setOnInsert: { at, by } }, { upsert: true }); },
    async addMail(row) { try { await mail.insertOne(row); return true; } catch (error) { if (duplicate(error)) return false; throw error; } },
    mailWith: (status, limit) => mail.find({ status }).sort({ createdAt: 1 }).limit(limit).toArray(),
    async setMail(ids, set, from) { return ids.length ? (await mail.updateMany({ _id: { $in: ids }, ...(from ? { status: from } : {}) }, { $set: set })).modifiedCount : 0; },
    async incMailAttempts(ids) { if (ids.length) await mail.updateMany({ _id: { $in: ids } }, { $inc: { attempts: 1 } }); },
    async addSentTo(ids, address) { if (ids.length) await mail.updateMany({ _id: { $in: ids } }, { $addToSet: { sentTo: address } }); },
    async mailCounts() {
      const counts = { pending: 0, sending: 0, sent: 0, failed: 0 };
      for (const row of await mail.aggregate<{ _id: MailRow["status"]; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray()) counts[row._id] = row.n;
      return counts;
    },
    async state() { return { ...EMPTY_STATE(), ...(await states.findOne({ _id: "scanner" })) }; },
    async patchState(set, inc = {}) { await states.updateOne({ _id: "scanner" }, { $set: set, ...(Object.keys(inc).length ? { $inc: inc } : {}) }, { upsert: true }); },
    async sharedPage(after, limit) {
      const rows = await artifacts.find({ _id: { $gt: after }, state: { $in: ["active", "under_review"] }, "share.level": { $in: ["link", "public"] } }, { projection: { _id: 1 } }).sort({ _id: 1 }).limit(limit).toArray();
      return rows.map(row => row._id);
    },
    async changedShared(since, limit) {
      const [records, live] = await Promise.all([
        artifacts.find({ state: { $in: ["active", "under_review"] }, "share.level": { $in: ["link", "public"] }, updatedAt: { $gte: since } }, { projection: { _id: 1 } }).limit(limit).toArray(),
        docs.find({ updatedAt: { $gte: since }, _id: { $regex: /^doc:/ } }, { projection: { _id: 1 } }).limit(limit).toArray()]);
      const docIds = live.map(row => row._id.slice(4));
      const sharedDocs = docIds.length ? await artifacts.find({ _id: { $in: docIds }, state: { $in: ["active", "under_review"] }, "share.level": { $in: ["link", "public"] } }, { projection: { _id: 1 } }).toArray() : [];
      return [...new Set([...records, ...sharedDocs].map(row => row._id))].slice(0, limit);
    },
    underReviewCount: () => artifacts.countDocuments({ state: "under_review" }),
  };
}
