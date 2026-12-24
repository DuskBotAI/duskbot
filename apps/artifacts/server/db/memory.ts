import type { ArtifactRecord, ArtifactsRepo, AuditRecord, ListQuery, MemberRecord, ReportRecord, SessionRecord, AccountRecord, VersionRecord } from "./types.ts";
import { DuplicateError } from "./types.ts";

const copy = <T>(value: T): T => structuredClone(value);
const newestFirst = (a: ArtifactRecord, b: ArtifactRecord) => b.updatedAt.getTime() - a.updatedAt.getTime() || (a._id < b._id ? 1 : -1);
function page(items: ArtifactRecord[], query: ListQuery) {
  const before = query.before;
  const q = query.q?.toLowerCase();
  return items
    .filter(item => !before || item.updatedAt.getTime() < before.updatedAt.getTime() || (item.updatedAt.getTime() === before.updatedAt.getTime() && item._id < before.id))
    .filter(item => !q || item.title.toLowerCase().includes(q))
    .sort(newestFirst).slice(0, query.limit).map(copy);
}

export function createMemoryRepo(): ArtifactsRepo & { audit: AuditRecord[]; all(): ArtifactRecord[] } {
  const artifacts = new Map<string, ArtifactRecord>();
  const versions = new Map<string, VersionRecord>();
  const members = new Map<string, MemberRecord>();
  const sessions = new Map<string, SessionRecord>();
  const accounts = new Map<string, AccountRecord>();
  const reports: ReportRecord[] = [];
  const usage = new Map<string, number>();
  const views = new Map<string, Date>();
  const rates = new Map<string, { n: number; endsAt: Date }>();
  const audit: AuditRecord[] = [];
  return {
    audit,
    all: () => [...artifacts.values()].map(copy),
    async insertArtifact(record) { if (artifacts.has(record._id)) throw new DuplicateError(); artifacts.set(record._id, copy(record)); },
    async getArtifact(id) { const found = artifacts.get(id); return found ? copy(found) : null; },
    async claimHead(id, from, states, set) {
      const found = artifacts.get(id);
      if (!found || found.head !== from || !states.includes(found.state)) return null;
      Object.assign(found, copy(set), { head: from + 1 });
      return copy(found);
    },
    async updateArtifact(id, set) {
      const found = artifacts.get(id);
      if (!found) return null;
      Object.assign(found, copy(set));
      return copy(found);
    },
    async moveState(id, from, to) {
      const found = artifacts.get(id);
      if (!found || found.state !== from) return false;
      found.state = to;
      return true;
    },
    async addBytes(id, bytes) { const found = artifacts.get(id); if (found) found.bytes = Math.max(0, found.bytes + bytes); },
    async addGuestBytes(id, bytes) { const found = artifacts.get(id); if (found) found.guestBytes = Math.max(0, (found.guestBytes ?? 0) + bytes); },
    async incViews(id) { const found = artifacts.get(id); if (found) found.viewCount++; },
    async deleteArtifact(id) { artifacts.delete(id); },
    async listOwned(ownerId, query) {
      return page([...artifacts.values()].filter(item => item.ownerId === ownerId && query.states.includes(item.state)
        && (query.createdByBot === undefined || (item.createdBy.kind === "bot") === query.createdByBot)), query);
    },
    async listByIds(ids, query) { const set = new Set(ids); return page([...artifacts.values()].filter(item => set.has(item._id) && query.states.includes(item.state)), query); },
    async ownedIds(ownerId) { return [...artifacts.values()].filter(item => item.ownerId === ownerId).map(item => item._id); },
    async ownerUsage(ownerId) {
      const owned = [...artifacts.values()].filter(item => item.ownerId === ownerId);
      return { count: owned.filter(item => item.state !== "trashed").length, bytes: owned.reduce((sum, item) => sum + item.bytes, 0) };
    },
    async dueForPurge(trashedBefore, takenDownBefore, limit) {
      return [...artifacts.values()].filter(item => (item.state === "trashed" && item.trashedAt && item.trashedAt < trashedBefore)
        || (item.state === "taken_down" && item.takedown && item.takedown.at < takenDownBefore)).slice(0, limit).map(item => item._id);
    },

    async insertVersion(record) { if (versions.has(record._id)) throw new DuplicateError(); versions.set(record._id, copy(record)); },
    async getVersion(artifactId, n) { const found = versions.get(`${artifactId}:v${n}`); return found ? copy(found) : null; },
    async latestVersion(artifactId, atMost) {
      return [...versions.values()].filter(item => item.artifactId === artifactId && item.n <= atMost).sort((a, b) => b.n - a.n).map(copy)[0] ?? null;
    },
    async listVersions(artifactId, query) {
      return [...versions.values()].filter(item => item.artifactId === artifactId && (query.before === undefined || item.n < query.before))
        .sort((a, b) => b.n - a.n).slice(0, query.limit).map(copy);
    },
    async versionsBeyond(artifactId, keep, limit, spare = [], cls = "member") {
      return [...versions.values()].filter(item => item.artifactId === artifactId && (item.class ?? "member") === cls).sort((a, b) => b.n - a.n).slice(keep)
        .filter(item => !item.name && !spare.includes(item.n)).slice(0, limit).map(copy);
    },
    async deleteVersions(ids) { for (const id of ids) versions.delete(id); },
    async versionsOf(artifactId) { return [...versions.values()].filter(item => item.artifactId === artifactId).map(copy); },

    async upsertMember(record) { members.set(record._id, copy(record)); },
    async getMember(id) { const found = members.get(id); return found ? copy(found) : null; },
    async listMembers(artifactId) { return [...members.values()].filter(item => item.artifactId === artifactId).sort((a, b) => a.invitedAt.getTime() - b.invitedAt.getTime()).map(copy); },
    async countMembers(artifactId) { return [...members.values()].filter(item => item.artifactId === artifactId).length; },
    async deleteMember(id) { members.delete(id); },
    async deleteMembersOf(artifactId) { for (const [id, item] of members) if (item.artifactId === artifactId) members.delete(id); },
    async membershipsOf(accountId, limit) {
      return [...members.values()].filter(item => item.accountId === accountId).sort((a, b) => b.invitedAt.getTime() - a.invitedAt.getTime()).slice(0, limit).map(copy);
    },
    async matchInvites(email, accountId) {
      let n = 0;
      for (const item of members.values()) if (item.email === email && item.accountId !== accountId) { item.accountId = accountId; n++; }
      return n;
    },
    async deleteMembershipsOf(accountId, email) { for (const [id, item] of members) if (item.accountId === accountId || (email && item.email === email)) members.delete(id); },

    async insertSession(record) { sessions.set(record._id, copy(record)); },
    async sessionByHash(tokenHash) { const found = [...sessions.values()].find(item => item.tokenHash === tokenHash); return found ? copy(found) : null; },
    async touchSession(id, checkedAt) { const found = sessions.get(id); if (found) found.checkedAt = checkedAt; },
    async deleteSession(id) { sessions.delete(id); },
    async deleteSessionsOf(accountId) { for (const [id, item] of sessions) if (item.accountId === accountId) sessions.delete(id); },

    async upsertAccount(record) { accounts.set(record._id, copy(record)); },
    async getAccount(id) { const found = accounts.get(id); return found ? copy(found) : null; },
    async accountByEmail(email) { const found = [...accounts.values()].find(item => item.email === email && !item.deletedAt); return found ? copy(found) : null; },

    async insertReport(record) { reports.push(copy(record)); },
    async reportsSince(artifactId, since) { return reports.filter(item => item.artifactId === artifactId && item.createdAt >= since).map(copy); },
    async setReportsStatus(artifactId, status, by) { for (const item of reports) if (item.artifactId === artifactId && item.status === "open") { item.status = status; item.handledBy = by; } },

    async incUsage(accountId, day, field, by = 1) { const key = `${accountId}|${day}|${field}`; usage.set(key, (usage.get(key) ?? 0) + by); },
    async claimUsage(accountId, day, field, max) {
      const key = `${accountId}|${day}|${field}`, count = usage.get(key) ?? 0;
      if (count >= max) return false;
      usage.set(key, count + 1);
      return true;
    },
    async appendAudit(record) { audit.push(copy(record)); },
    async hitRate(id, windowEndsAt) {
      const now = new Date();
      for (const [key, window] of rates) if (window.endsAt <= now) rates.delete(key);
      const window = rates.get(id) ?? { n: 0, endsAt: windowEndsAt };
      window.n++;
      rates.set(id, window);
      return window.n;
    },
    async markView(artifactId, day, visitorHash, expiresAt) {
      const key = `${artifactId}|${day}|${visitorHash}`;
      const now = new Date();
      for (const [id, until] of views) if (until <= now) views.delete(id);
      if (views.has(key)) return false;
      views.set(key, expiresAt);
      return true;
    },
    async deleteDocState() {},
    async ping() {},
    async close() {},
  };
}
