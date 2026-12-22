import { MongoClient, MongoServerError, type Collection, type Db, type Document, type Filter } from "mongodb";
import type { ArtifactRecord, ArtifactsRepo, AuditRecord, ListQuery, MemberRecord, ReportRecord, SessionRecord, AccountRecord, VersionRecord } from "./types.ts";
import { DuplicateError } from "./types.ts";

type UsageRecord = { _id: string } & Document;
interface ViewRecord { _id: string; expiresAt: Date }
interface DocStateRecord { _id: string }
interface RateRecord { _id: string; n: number; expiresAt: Date }

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const duplicate = (error: unknown) => error instanceof MongoServerError && error.code === 11000;

function listFilter(query: ListQuery): Filter<ArtifactRecord> {
  const filter: Filter<ArtifactRecord> = {};
  if (query.before) filter.$or = [{ updatedAt: { $lt: query.before.updatedAt } }, { updatedAt: query.before.updatedAt, _id: { $lt: query.before.id } }];
  if (query.q) filter.title = { $regex: escapeRegex(query.q.slice(0, 120)), $options: "i" };
  return filter;
}

export async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("artifacts").createIndexes([
      { key: { ownerId: 1, updatedAt: -1, _id: -1 } },
      { key: { state: 1, "share.level": 1, updatedAt: -1 } },
      { key: { trashedAt: 1 }, partialFilterExpression: { state: "trashed" }, name: "trashedAt_purge" },
      { key: { "takedown.at": 1 }, partialFilterExpression: { state: "taken_down" }, name: "takedown_purge" },
    ]),
    db.collection("artifact_members").createIndexes([{ key: { accountId: 1, invitedAt: -1 } }, { key: { email: 1 } }, { key: { artifactId: 1 } }]),
    db.collection("artifact_versions").createIndexes([{ key: { artifactId: 1, n: -1 }, unique: true }]),
    db.collection("artifact_reports").createIndexes([{ key: { status: 1, createdAt: 1 } }, { key: { artifactId: 1, createdAt: 1 } }]),
    db.collection("artifact_sessions").createIndexes([{ key: { tokenHash: 1 }, unique: true }, { key: { accountId: 1 } }, { key: { expiresAt: 1 }, expireAfterSeconds: 0 }]),
    db.collection("artifact_accounts").createIndexes([{ key: { email: 1 } }]),
    db.collection("artifact_audit").createIndexes([{ key: { artifactId: 1, at: 1 } }, { key: { at: 1 } }]),
    db.collection("artifact_views").createIndexes([{ key: { expiresAt: 1 }, expireAfterSeconds: 0 }]),
    db.collection("artifact_rate_limits").createIndexes([{ key: { expiresAt: 1 }, expireAfterSeconds: 0 }]),
  ]);
}

export async function openMongoRepo(options: { uri: string; db: string; client?: MongoClient }): Promise<ArtifactsRepo & { db: Db }> {
  const client = options.client ?? new MongoClient(options.uri, { maxPoolSize: 20, serverSelectionTimeoutMS: 10_000 });
  if (!options.client) await client.connect();
  const db = client.db(options.db);
  await ensureIndexes(db);
  const artifacts: Collection<ArtifactRecord> = db.collection("artifacts");
  const versions: Collection<VersionRecord> = db.collection("artifact_versions");
  const members: Collection<MemberRecord> = db.collection("artifact_members");
  const sessions: Collection<SessionRecord> = db.collection("artifact_sessions");
  const accounts: Collection<AccountRecord> = db.collection("artifact_accounts");
  const reports: Collection<ReportRecord> = db.collection("artifact_reports");
  const usage: Collection<UsageRecord> = db.collection("artifact_usage");
  const audit: Collection<AuditRecord> = db.collection("artifact_audit");
  const views: Collection<ViewRecord> = db.collection("artifact_views");
  const docs: Collection<DocStateRecord> = db.collection("artifact_docs");
  const rates: Collection<RateRecord> = db.collection("artifact_rate_limits");
  const sort = { updatedAt: -1, _id: -1 } as const;
  return {
    db,
    async insertArtifact(record) { try { await artifacts.insertOne(record); } catch (error) { if (duplicate(error)) throw new DuplicateError(); throw error; } },
    getArtifact: id => artifacts.findOne({ _id: id }),
    claimHead: (id, from, states, set) => artifacts.findOneAndUpdate({ _id: id, head: from, state: { $in: states } }, { $set: set, $inc: { head: 1 } }, { returnDocument: "after" }),
    updateArtifact: (id, set) => artifacts.findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: "after" }),
    async moveState(id, from, to) { return (await artifacts.updateOne({ _id: id, state: from }, { $set: { state: to } })).modifiedCount === 1; },
    async addBytes(id, bytes) { await artifacts.updateOne({ _id: id }, [{ $set: { bytes: { $max: [0, { $add: ["$bytes", bytes] }] } } }]); },
    async addGuestBytes(id, bytes) { await artifacts.updateOne({ _id: id }, [{ $set: { guestBytes: { $max: [0, { $add: [{ $ifNull: ["$guestBytes", 0] }, bytes] }] } } }]); },
    async incViews(id) { await artifacts.updateOne({ _id: id }, { $inc: { viewCount: 1 } }); },
    async deleteArtifact(id) { await artifacts.deleteOne({ _id: id }); },
    listOwned: (ownerId, query) => artifacts.find({ ...listFilter(query), ownerId, state: { $in: query.states },
      ...(query.createdByBot === undefined ? {} : query.createdByBot ? { "createdBy.kind": "bot" } : { "createdBy.kind": { $ne: "bot" } }) }).sort(sort).limit(query.limit).toArray(),
    listByIds: (ids, query) => artifacts.find({ ...listFilter(query), _id: { $in: ids }, state: { $in: query.states } }).sort(sort).limit(query.limit).toArray(),
    async ownedIds(ownerId) { return (await artifacts.find({ ownerId }, { projection: { _id: 1 } }).toArray()).map(item => item._id); },
    async ownerUsage(ownerId) {
      const [row] = await artifacts.aggregate<{ count: number; bytes: number }>([{ $match: { ownerId } },
        { $group: { _id: null, count: { $sum: { $cond: [{ $eq: ["$state", "trashed"] }, 0, 1] } }, bytes: { $sum: "$bytes" } } }]).toArray();
      return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
    },
    async dueForPurge(trashedBefore, takenDownBefore, limit) {
      const rows = await artifacts.find({ $or: [{ state: "trashed", trashedAt: { $lt: trashedBefore } }, { state: "taken_down", "takedown.at": { $lt: takenDownBefore } }] },
        { projection: { _id: 1 } }).limit(limit).toArray();
      return rows.map(item => item._id);
    },

    async insertVersion(record) { try { await versions.insertOne(record); } catch (error) { if (duplicate(error)) throw new DuplicateError(); throw error; } },
    getVersion: (artifactId, n) => versions.findOne({ _id: `${artifactId}:v${n}` }),
    latestVersion: (artifactId, atMost) => versions.findOne({ artifactId, n: { $lte: atMost } }, { sort: { n: -1 } }),
    listVersions: (artifactId, query) => versions.find({ artifactId, ...(query.before === undefined ? {} : { n: { $lt: query.before } }) }).sort({ n: -1 }).limit(query.limit).toArray(),
    async versionsBeyond(artifactId, keep, limit, spare = [], cls = "member") {
      const ofClass = cls === "member" ? { class: { $exists: false } } : { class: cls };
      const cutoff = await versions.find({ artifactId, ...ofClass }, { projection: { n: 1 } }).sort({ n: -1 }).skip(keep).limit(1).next();
      if (!cutoff) return [];
      return versions.find({ artifactId, ...ofClass, n: { $lte: cutoff.n, $nin: spare }, name: { $exists: false } }).sort({ n: -1 }).limit(limit).toArray();
    },
    async deleteVersions(ids) { if (ids.length) await versions.deleteMany({ _id: { $in: ids } }); },
    versionsOf: artifactId => versions.find({ artifactId }).toArray(),

    async upsertMember(record) { await members.replaceOne({ _id: record._id }, record, { upsert: true }); },
    getMember: id => members.findOne({ _id: id }),
    listMembers: artifactId => members.find({ artifactId }).sort({ invitedAt: 1 }).limit(1000).toArray(),
    countMembers: artifactId => members.countDocuments({ artifactId }),
    async deleteMember(id) { await members.deleteOne({ _id: id }); },
    async deleteMembersOf(artifactId) { await members.deleteMany({ artifactId }); },
    membershipsOf: (accountId, limit) => members.find({ accountId }).sort({ invitedAt: -1 }).limit(limit).toArray(),
    async matchInvites(email, accountId) {
      const result = await members.updateMany({ email, accountId: { $ne: accountId } }, { $set: { accountId } });
      return result.modifiedCount;
    },
    async deleteMembershipsOf(accountId, email) { await members.deleteMany(email ? { $or: [{ accountId }, { email }] } : { accountId }); },

    async insertSession(record) { await sessions.insertOne(record); },
    sessionByHash: tokenHash => sessions.findOne({ tokenHash, expiresAt: { $gt: new Date() } }),
    async touchSession(id, checkedAt) { await sessions.updateOne({ _id: id }, { $set: { checkedAt } }); },
    async deleteSession(id) { await sessions.deleteOne({ _id: id }); },
    async deleteSessionsOf(accountId) { await sessions.deleteMany({ accountId }); },

    async upsertAccount(record) { await accounts.replaceOne({ _id: record._id }, record, { upsert: true }); },
    getAccount: id => accounts.findOne({ _id: id }),
    accountByEmail: email => accounts.findOne({ email, deletedAt: null }),

    async insertReport(record) { await reports.insertOne(record); },
    reportsSince: (artifactId, since) => reports.find({ artifactId, createdAt: { $gte: since } }).limit(1000).toArray(),
    async setReportsStatus(artifactId, status, by) { await reports.updateMany({ artifactId, status: "open" }, { $set: { status, handledBy: by } }); },

    async incUsage(accountId, day, field, by = 1) { await usage.updateOne({ _id: `${accountId}|${day}` }, { $inc: { [field]: by }, $setOnInsert: { accountId, day } }, { upsert: true }); },
    async claimUsage(accountId, day, field, max) {
      // at max the filter misses the day's record, so the upsert inserts its _id again: a duplicate, and nothing counted
      try {
        await usage.updateOne({ _id: `${accountId}|${day}`, $or: [{ [field]: { $lt: max } }, { [field]: { $exists: false } }] },
          { $inc: { [field]: 1 }, $setOnInsert: { accountId, day } }, { upsert: true });
        return true;
      } catch (error) { if (duplicate(error)) return false; throw error; }
    },
    async appendAudit(record) { await audit.insertOne({ ...record }); },
    async hitRate(id, windowEndsAt) {
      const window = await rates.findOneAndUpdate({ _id: id }, { $inc: { n: 1 }, $setOnInsert: { expiresAt: windowEndsAt } }, { upsert: true, returnDocument: "after" });
      return window?.n ?? 1;
    },
    async markView(artifactId, day, visitorHash, expiresAt) {
      try { await views.insertOne({ _id: `${artifactId}|${day}|${visitorHash}`, expiresAt }); return true; } catch (error) { if (duplicate(error)) return false; throw error; }
    },
    async deleteDocState(artifactId) { await docs.deleteMany({ _id: { $in: [`doc:${artifactId}`, `room:${artifactId}`] } }); },
    async ping() { await db.command({ ping: 1 }); },
    async close() { if (!options.client) await client.close(); },
  };
}
