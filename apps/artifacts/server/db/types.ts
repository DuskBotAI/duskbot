import type { ArtifactFormat, ArtifactKind, ArtifactMeta, ArtifactState, ArtifactVersionMeta, Role } from "../../../../shared/artifacts.ts";

export type MemberRole = Exclude<Role, "none" | "owner">;
export type Actor = { kind: "person" | "bot"; accountId: string; botName?: string };

export interface ArtifactRecord {
  _id: string;
  ownerId: string;
  title: string;
  kind: ArtifactKind;
  format: ArtifactFormat;
  state: ArtifactState;
  share: ArtifactMeta["share"];
  /** the last version number claimed; content is the newest version at or below it */
  head: number;
  /** every stored version's bytes together, apart from the ones guest activity caused (`guestBytes`) */
  bytes: number;
  /** the bytes of versions cut because of guests on an editable link ("guest" and "guard"); never counted against the
   * owner's storage, and bounded per artifact by GUEST_HISTORY */
  guestBytes?: number;
  createdBy: Actor;
  lastEditedBy: Actor;
  createdAt: Date;
  updatedAt: Date;
  trashedAt?: Date | null;
  takedown?: { at: Date; reason: string; by: string } | null;
  viewCount: number;
  /** a doc's first lines at its newest version, for the list */
  peek?: string[];
}

export interface MemberRecord {
  _id: string;
  artifactId: string;
  email: string;
  accountId: string | null;
  role: MemberRole;
  invitedBy: string;
  invitedAt: Date;
  acceptedAt?: Date | null;
  /** when the sign-up invite email went to this address for this artifact; set before the send, so a retry never mails twice */
  signupMailedAt?: Date | null;
}

export type VersionClass = "guest" | "guard";

export interface VersionRecord {
  _id: string;
  artifactId: string;
  n: number;
  via: ArtifactVersionMeta["via"];
  /** `guest`: a guest wrote it on an editable link (`accountId` is then the owner's, who holds the storage) */
  author: { accountId: string; botName?: string; guest?: string };
  guests?: string[];
  /**
   * Which history a version is pruned in: absent for a member's version (any version holding a member's change since
   * the last); "guest" for a snapshot of changes only guests made through an editable link, pruned among themselves;
   * "guard" for members' work kept just before a guest's write would delete it, never pruned. Security: guest activity
   * can never push a member's version out of the history.
   */
  class?: VersionClass;
  note?: string;
  name?: string;
  /** an app version: its source object; a doc version: the prefix holding pm.json and doc.md */
  contentKey: string;
  sha256: string;
  bytes: number;
  createdAt: Date;
}

/** `accountSession`: the dusk bot web sign-in this session was made from; it ends when that sign-in does */
export interface SessionRecord { _id: string; tokenHash: string; accountId: string; createdAt: Date; checkedAt: Date; expiresAt: Date; accountSession?: string | null }

/** what this service knows of an account, from the account service at sign-in and every re-check */
export interface AccountRecord {
  _id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  /** the account's creation time at the account service; null when it did not say */
  createdAt: Date | null;
  plan: "free" | "paid";
  updatedAt: Date;
  deletedAt?: Date | null;
}

export type ReportReason = "phishing" | "malware" | "scam" | "sexual" | "violence" | "hate" | "harassment" | "copyright" | "privacy" | "other";
export interface ReportRecord {
  _id: string;
  artifactId: string;
  version: number;
  reason: ReportReason;
  details: string;
  reporterId: string | null;
  ipHash: string;
  /** the reporter's IPv4 /24 or IPv6 /48, hashed */
  networkHash?: string;
  /** Security: only a report from an account a day old counts toward the automatic hold, so fresh accounts cannot freeze an artifact */
  countsToHold?: boolean;
  status: "open" | "actioned" | "dismissed";
  createdAt: Date;
  handledBy?: string;
}

export interface AuditRecord { at: Date; actor: string; action: string; artifactId: string | null; detail?: Record<string, string | number | boolean | null> }
export type UsageField = "creates" | "versions" | "botWrites" | "dbWrites" | "samples" | "tokensIn" | "tokensOut" | "signupMails";

export class DuplicateError extends Error {}

export interface Page<T> { items: T[]; next: string | null }
export interface ListQuery { before?: { updatedAt: Date; id: string }; limit: number; q?: string }

/** The artifacts service's storage. MongoDB in production (db/mongo.ts), memory in tests and local runs (db/memory.ts). */
export interface ArtifactsRepo {
  insertArtifact(record: ArtifactRecord): Promise<void>;
  getArtifact(id: string): Promise<ArtifactRecord | null>;
  /** moves head from `from` to `from + 1` while the artifact is in one of `states`; null when another write got there first */
  claimHead(id: string, from: number, states: ArtifactState[], set: { updatedAt: Date; lastEditedBy: Actor; title?: string }): Promise<ArtifactRecord | null>;
  updateArtifact(id: string, set: Partial<Omit<ArtifactRecord, "_id" | "ownerId" | "head" | "bytes" | "viewCount">>): Promise<ArtifactRecord | null>;
  /** true when this call moved the artifact from `from` to `to`; false when it was not in `from` */
  moveState(id: string, from: ArtifactState, to: ArtifactState): Promise<boolean>;
  addBytes(id: string, bytes: number): Promise<void>;
  addGuestBytes(id: string, bytes: number): Promise<void>;
  incViews(id: string): Promise<void>;
  deleteArtifact(id: string): Promise<void>;
  listOwned(ownerId: string, query: ListQuery & { states: ArtifactState[]; createdByBot?: boolean }): Promise<ArtifactRecord[]>;
  listByIds(ids: string[], query: ListQuery & { states: ArtifactState[] }): Promise<ArtifactRecord[]>;
  ownedIds(ownerId: string): Promise<string[]>;
  ownerUsage(ownerId: string): Promise<{ count: number; bytes: number }>;
  dueForPurge(trashedBefore: Date, takenDownBefore: Date, limit: number): Promise<string[]>;

  insertVersion(record: VersionRecord): Promise<void>;
  getVersion(artifactId: string, n: number): Promise<VersionRecord | null>;
  latestVersion(artifactId: string, atMost: number): Promise<VersionRecord | null>;
  listVersions(artifactId: string, query: { before?: number; limit: number }): Promise<VersionRecord[]>;
  /** the unnamed versions of one class (`member`: no class) past the newest `keep`, newest first, sparing `spare` */
  versionsBeyond(artifactId: string, keep: number, limit: number, spare?: number[], cls?: VersionClass | "member"): Promise<VersionRecord[]>;
  deleteVersions(ids: string[]): Promise<void>;
  versionsOf(artifactId: string): Promise<VersionRecord[]>;

  upsertMember(record: MemberRecord): Promise<void>;
  getMember(id: string): Promise<MemberRecord | null>;
  listMembers(artifactId: string): Promise<MemberRecord[]>;
  countMembers(artifactId: string): Promise<number>;
  deleteMember(id: string): Promise<void>;
  deleteMembersOf(artifactId: string): Promise<void>;
  membershipsOf(accountId: string, limit: number): Promise<MemberRecord[]>;
  /** ties the invites to an address to the account that signed in with it; each still waits for that person to accept */
  matchInvites(email: string, accountId: string): Promise<number>;
  deleteMembershipsOf(accountId: string, email: string | null): Promise<void>;

  insertSession(record: SessionRecord): Promise<void>;
  sessionByHash(tokenHash: string): Promise<SessionRecord | null>;
  touchSession(id: string, checkedAt: Date): Promise<void>;
  deleteSession(id: string): Promise<void>;
  deleteSessionsOf(accountId: string): Promise<void>;

  upsertAccount(record: AccountRecord): Promise<void>;
  getAccount(id: string): Promise<AccountRecord | null>;
  accountByEmail(email: string): Promise<AccountRecord | null>;

  insertReport(record: ReportRecord): Promise<void>;
  reportsSince(artifactId: string, since: Date): Promise<ReportRecord[]>;
  setReportsStatus(artifactId: string, status: ReportRecord["status"], by: string): Promise<void>;

  incUsage(accountId: string, day: string, field: UsageField, by?: number): Promise<void>;
  /** counts one toward a day's field while it is under `max`; false, counting nothing, once it is there */
  claimUsage(accountId: string, day: string, field: UsageField, max: number): Promise<boolean>;
  appendAudit(record: AuditRecord): Promise<void>;
  /** adds one hit to a rate-limit window and answers its count; the window is forgotten after `windowEndsAt` */
  hitRate(id: string, windowEndsAt: Date): Promise<number>;
  /** true the first time a visitor is seen on a day */
  markView(artifactId: string, day: string, visitorHash: string, expiresAt: Date): Promise<boolean>;
  deleteDocState(artifactId: string): Promise<void>;
  /** rejects when the database does not answer */
  ping(): Promise<void>;
  close(): Promise<void>;
}
