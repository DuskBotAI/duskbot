import { createHash, createHmac, randomBytes } from "node:crypto";
import * as Y from "yjs";
import { ARTIFACT_ID, ARTIFACT_LIMITS, BOT_SHARE_LEVELS, BOT_SHARE_SCOPE, accessRole, cleanGuestName, linkEdits, type ArtifactLookupResult, type ArtifactPendingInvite, type ArtifactFormat, type ArtifactKind, type ArtifactMeta, type ArtifactState, type ArtifactVersionMeta, type LinkRole, type Role, type ShareLevel } from "../../../../shared/artifacts.ts";
import type { ObjectStore } from "../../../dashboard/server/pages/object-store.ts";
import { compileJsxPage } from "../../../../server/jsx-compile.ts";
import type { AccountRecord, Actor, ArtifactRecord, ArtifactsRepo, MemberRecord, MemberRole, ReportRecord, VersionClass, VersionRecord } from "../db/types.ts";
import { DuplicateError } from "../db/types.ts";
import type { JSONContent } from "@tiptap/core";
import { docPeek, markdownToDoc } from "../../../../shared/artifacts-doc-markdown.ts";
import { DocTooLargeError, type DocStore, type DocVersionInput } from "../doc-store.ts";
import { fail } from "../http.ts";
import type { Limiter, RateAction } from "../rate.ts";
import type { AccountClient, AccountProfile } from "../auth/account-client.ts";
import { accountRecord } from "../auth/session.ts";
import { cleanEmail } from "../../../../shared/email-address.ts";
import { LIVE_MAX_MESSAGE_BYTES } from "../live/hocuspocus.ts";

const DAY_MS = 86_400_000;
/** storage per owner across every version kept; the artifact counts per plan are ARTIFACT_LIMITS */
export const STORAGE_LIMITS = { free: 200 * 1024 * 1024, paid: 5 * 1024 * 1024 * 1024 } as const;
/** the largest object a version writes: a doc's live state passes its limit by up to one live message before it is
 * marked full, and its ProseMirror JSON can be longer than that state */
export const OBJECT_MAX_BYTES = 2 * Math.max(ARTIFACT_LIMITS.docStateBytes + LIVE_MAX_MESSAGE_BYTES, ARTIFACT_LIMITS.appSourceBytes);
export const SHARE_GATE_ACCOUNT_AGE_MS = DAY_MS;
export const TAKEDOWN_KEEP_DAYS = 90;
export const AUTO_HOLD = { reports: 3, windowMs: DAY_MS } as const;
/** Security: what guest activity on an editable link may keep in a doc's history, apart from members' versions */
export const GUEST_HISTORY = {
  guestVersions: 20,
  /** guest snapshots of one artifact together */
  bytes: 64 * 1024 * 1024,
  /** all versions guests caused on one artifact (guard versions are never pruned): past this, the link stops editing */
  linkOffBytes: 256 * 1024 * 1024,
} as const;
/** a waiting address gets the sign-up invite for one artifact at most this often */
export const SIGNUP_MAIL_EVERY_MS = 7 * DAY_MS;
/** Security: each one is an email in dusk bot's name to a stranger, so an account sends few a day */
export const SIGNUP_MAILS_PER_DAY = 10;
const LIVE_STATES: ArtifactState[] = ["active", "under_review"];
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function newArtifactId(): string {
  let id = "a";
  while (id.length < 22) for (const byte of randomBytes(32)) if (byte < 252 && id.length < 22) id += ID_ALPHABET[byte % 36];
  return id;
}

/** who is asking: a signed-in person, a bot acting for its account, or nobody */
/** `networkHash`: the caller's IPv4 /24 or IPv6 /48, hashed */
export interface Viewer { accountId: string | null; email: string | null; kind: "person" | "bot" | "anon"; botName?: string; ipHash: string; networkHash?: string; account?: AccountRecord | null;
  /** a bot's token scopes */
  scope?: readonly string[] }

export interface LiveHooks {
  closeArtifact(id: string): void;
  /** checks each live connection again in place (a link that stopped editing makes its writers read only at once) */
  refreshArtifact?(id: string): Promise<void>;
  /** drops connections, runs out pending stores and forgets the documents, so nothing writes a purged artifact back */
  purgeArtifact?(id: string): Promise<void>;
}
export interface Mail { send(message: { to: string; subject: string; text: string; html: string; transactional?: boolean }): Promise<void> }

export interface ServiceOptions {
  repo: ArtifactsRepo;
  objects: ObjectStore;
  docs: DocStore;
  limiter: Limiter;
  publicUrl: string;
  secret: string;
  publicViewing: boolean;
  /** whether a doc's link may let anyone edit (`DUSK_ARTIFACTS_LINK_EDIT`); off, an edit link reads as a view link */
  linkEdit?: boolean;
  live?: LiveHooks;
  mail?: Mail | null;
  /** the account service: who has a dusk bot account, and the sign-up invite for who has not */
  accounts?: AccountClient | null;
  reportEmails?: string[];
  /** a share level changed or a version was written: the automatic check queues a scan when the artifact is shared */
  onChange?: (record: ArtifactRecord, why: "share" | "version", sharerIp?: string) => void;
  now?: () => number;
  log?: (line: string) => void;
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");

export function cleanTitle(value: unknown, fallback = "Untitled"): string {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") return fail(400, "invalid", "The title must be text.");
  // oxlint-disable-next-line no-control-regex -- control characters are what this strips
  const title = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (title.length > ARTIFACT_LIMITS.titleChars) return fail(400, "too_large", `Keep the title under ${ARTIFACT_LIMITS.titleChars} characters.`);
  return title || fallback;
}

function cleanNote(value: unknown, max = 200): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") return fail(400, "invalid", "The note must be text.");
  return value.replace(/\s+/g, " ").trim().slice(0, max) || undefined;
}

export function kindFormat(kind: unknown, format: unknown): { kind: ArtifactKind; format: ArtifactFormat } {
  if (kind === "doc" && (format === undefined || format === "pm" || format === "markdown")) return { kind: "doc", format: "pm" };
  if (kind === "app" && (format === "html" || format === "jsx")) return { kind: "app", format };
  return fail(400, "invalid", "Pick a kind and format: an app in html or jsx, or a doc.");
}

/** Refuses app source that cannot run, with the line, so a bot can fix it. */
function checkSource(format: ArtifactFormat, content: unknown): string {
  if (typeof content !== "string") return fail(400, "invalid", "The content must be text.");
  if (Buffer.byteLength(content) > ARTIFACT_LIMITS.appSourceBytes) return fail(413, "too_large", "That is over the 2 MB limit for one version.");
  if (format === "jsx" && content.trim()) {
    const compiled = compileJsxPage(content);
    if (!compiled.ok) fail(422, "invalid_source", compiled.error);
  }
  return content;
}

function checkMarkdown(content: unknown): string {
  if (typeof content !== "string") return fail(400, "invalid", "The content must be Markdown text.");
  if (Buffer.byteLength(content) > ARTIFACT_LIMITS.appSourceBytes) return fail(413, "too_large", "That is over the 2 MB limit for one write.");
  return content;
}

/** Security: the reporters that count toward the automatic hold, each a day-old account on a network no other counted
 * one used, so a few fresh accounts or one network cannot freeze someone's artifact */
export function holdWeight(reports: ReportRecord[]): number {
  const accounts = new Set<string>(), networks = new Set<string>();
  for (const item of reports) {
    const network = item.networkHash;
    if (!item.countsToHold || !item.reporterId || !network || accounts.has(item.reporterId) || networks.has(network)) continue;
    accounts.add(item.reporterId);
    networks.add(network);
  }
  return accounts.size;
}

function parseMarkdown(content: string): JSONContent {
  try { return markdownToDoc(content); } catch { return fail(422, "invalid_source", "That Markdown could not be read. Send plain Markdown."); }
}

export function createArtifactService(options: ServiceOptions) {
  const { repo, objects, docs, limiter } = options;
  const now = options.now ?? Date.now;
  const log = options.log ?? (line => console.warn(line));
  const live = options.live ?? { closeArtifact() {} };
  const closeLive = (id: string) => { try { live.closeArtifact(id); } catch (error) { log(`live: closing ${id} failed (${(error as Error).message})`); } };
  /** security: without a way to check connections in place, every connection is dropped and checked again on reconnect */
  const refreshLive = async (id: string) => {
    if (!live.refreshArtifact) return closeLive(id);
    try { await live.refreshArtifact(id); } catch (error) { log(`live: checking ${id} again failed (${(error as Error).message}), closing it`); closeLive(id); }
  };
  const pseudonym = (accountId: string, artifactId: string) => createHmac("sha256", options.secret).update(`user:${accountId}:${artifactId}`).digest("base64url").slice(0, 22);

  function rate(action: RateAction, key: string) {
    if (!limiter.hit(action, key)) fail(429, "rate_limited", "Too many requests. Try again in a little while.");
  }
  const actorOf = (viewer: Viewer): Actor => viewer.kind === "bot"
    ? { kind: "bot", accountId: viewer.accountId!, ...(viewer.botName ? { botName: viewer.botName } : {}) }
    : { kind: "person", accountId: viewer.accountId! };

  /** The dusk bot account an address belongs to, from the account service; without one (local development) only the
   * accounts that signed in here count. Security: callers check the asker's role first and count it as a lookup. */
  async function accountFor(email: string, asker: string): Promise<AccountRecord | null> {
    rate("lookups", asker);
    rate("lookupsDaily", asker);
    if (!options.accounts) {
      const found = await repo.accountByEmail(email);
      return found && !found.deletedAt ? found : null;
    }
    let profile: AccountProfile | null;
    try {
      profile = await options.accounts.findByEmail(email);
    } catch (error) {
      log(`share: looking up an address failed (${(error as Error).message})`);
      return fail(503, "unavailable", "Couldn't check that address right now. Try again in a moment.");
    }
    if (!profile) return null;
    const at = new Date(now()), account = accountRecord(profile, at);
    await repo.upsertAccount(account);
    await repo.matchInvites(account.email, account._id);
    return account;
  }

  function cleanAddress(value: unknown): string {
    return cleanEmail(value) ?? fail(400, "invalid", "Enter an email address.");
  }
  function cleanRole(value: unknown): MemberRole {
    const role = (value ?? "viewer") as MemberRole;
    return ["viewer", "commenter", "editor"].includes(role) ? role : fail(400, "invalid", "Pick viewer, commenter or editor.");
  }

  /** Security: sharing that reaches strangers (a link, the public, an email to an address with no account) waits until
   * the account is a day old, so a throwaway account cannot use dusk bot's name to phish. */
  async function shareGate(viewer: Viewer, message: string) {
    const account = viewer.account ?? await repo.getAccount(viewer.accountId!);
    const createdAt = account?.createdAt?.getTime();
    if (createdAt === undefined || now() - createdAt < SHARE_GATE_ACCOUNT_AGE_MS) {
      fail(403, "share_gate", message, { until: createdAt === undefined ? null : createdAt + SHARE_GATE_ACCOUNT_AGE_MS });
    }
  }

  async function changeShare(record: ArtifactRecord, viewer: Viewer, input: { level?: unknown; linkRole?: unknown; pinnedVersion?: unknown }, bot?: { chat: string | null; askHash: string | null }) {
    const id = record._id;
    if (record.state !== "active") fail(409, "not_editable", "Sharing cannot change while this artifact is in this state.");
    const level = (input.level ?? record.share.level) as ShareLevel;
    if (!["private", "invited", "link", "public"].includes(level)) fail(400, "invalid", "Pick private, invited, link or public.");
    // a link keeps what it lets people do while it stays a link; any other level reads only. An old "comment" link
    // falls back to view on its next change.
    const kept: LinkRole = level === "link" && record.share.linkRole === "edit" && options.linkEdit ? "edit" : "view";
    const linkRole = (input.linkRole ?? kept) as LinkRole;
    if (linkRole !== "view" && linkRole !== "edit") fail(400, "invalid", "People with the link can view, or edit a document. Invite people to let them comment.");
    if (linkRole === "edit" && !options.linkEdit) fail(400, "invalid", "People with the link can view. Invite people to let them edit.");
    if (linkRole === "edit" && record.kind !== "doc") fail(400, "invalid", "Only documents can be edited by anyone with the link. Invite people to let them edit an app.");
    if (linkRole === "edit" && level !== "link") fail(400, "invalid", "Only a link can let people edit. Public pages are view only.");
    let pinnedVersion = input.pinnedVersion === undefined ? record.share.pinnedVersion : input.pinnedVersion === null ? null : Number(input.pinnedVersion);
    if (pinnedVersion !== null) {
      if (record.kind !== "app") pinnedVersion = null;
      else if (!Number.isInteger(pinnedVersion) || !(await repo.getVersion(id, pinnedVersion))) fail(400, "invalid", "That version does not exist.");
    }
    const opening = (level === "link" || level === "public") && level !== record.share.level;
    if (opening) await shareGate(viewer, "Link and public sharing open 24 hours after you make your dusk bot account. You can invite people by email now.");
    rate(bot ? "botShareChanges" : "shareChanges", viewer.accountId!);
    const share = { level, linkRole, pinnedVersion };
    const updated = await repo.updateArtifact(id, { share, updatedAt: new Date(now()) });
    const rank = { private: 0, invited: 1, link: 2, public: 3 } as const;
    if (rank[level] < rank[record.share.level] || (linkRole === "view" && record.share.linkRole === "comment")) closeLive(id);
    else if (linkEdits(updated!) !== linkEdits(record)) await refreshLive(id);
    await audit(viewer.accountId!, "share", id, { level, linkRole, pinned: pinnedVersion, ...(bot ? { bot: viewer.botName ?? true, chat: bot.chat, askHash: bot.askHash } : {}) });
    options.onChange?.(updated!, "share", viewer.ipHash);
    return updated!;
  }

  /** the owner, signed in on the web, about to change who has access to an active artifact */
  async function openForSharing(id: string, viewer: Viewer) {
    if (viewer.kind !== "person") return fail(403, "forbidden", "Only people can change sharing.");
    const { record } = await open(id, viewer, "owner");
    if (record.state !== "active") fail(409, "not_editable", "Sharing cannot change while this artifact is in this state.");
    return record;
  }

  async function addMember(record: ArtifactRecord, member: MemberRecord, existing: MemberRecord | null) {
    await repo.upsertMember(member);
    if (record.share.level === "private") await repo.updateArtifact(record._id, { share: { ...record.share, level: "invited" }, updatedAt: new Date(now()) });
    if (existing && existing.role !== member.role) closeLive(record._id);
    return member;
  }

  /** gives an address its role: a dusk bot account (`account`), or a place already held (`existing`). Security: a new place
   * waits for its person to accept it, so nobody can put an artifact into someone else's account. */
  async function grant(record: ArtifactRecord, viewer: Viewer, email: string, role: MemberRole, existing: MemberRecord | null, account: AccountRecord | null) {
    if (!existing) rate("invites", viewer.accountId!);
    const at = new Date(now());
    const member: MemberRecord = existing
      ? { ...existing, role, ...(account ? { accountId: account._id } : {}) }
      : { _id: `${record._id}:${email}`, artifactId: record._id, email, accountId: account?._id ?? null, role, invitedBy: viewer.accountId!, invitedAt: at, acceptedAt: null };
    await addMember(record, member, existing);
    await audit(viewer.accountId!, existing ? "member_role" : "invite", record._id, { role });
    return member;
  }

  async function memberOf(record: ArtifactRecord, viewer: Viewer): Promise<MemberRecord | null> {
    if (!viewer.email || record.share.level === "private") return null;
    const member = await repo.getMember(`${record._id}:${viewer.email}`);
    return member?.acceptedAt ? member : null;
  }

  /** a place offered to this viewer that it has not accepted yet */
  async function pendingFor(id: string, viewer: Viewer): Promise<MemberRecord> {
    if (viewer.kind !== "person" || !viewer.email || !viewer.accountId) return fail(403, "forbidden", "Only people can answer an invite.");
    if (!ARTIFACT_ID.test(id)) return fail(404, "not_found", "There is no such invite.");
    const member = await repo.getMember(`${id}:${viewer.email}`);
    if (!member || member.acceptedAt) return fail(404, "not_found", "There is no such invite.");
    return member;
  }

  /** the viewer's role: members count once the artifact is shared beyond private; the kill switch closes every non-member view */
  async function roleOf(record: ArtifactRecord, viewer: Viewer): Promise<{ role: Role; member: MemberRecord | null }> {
    const member = await memberOf(record, viewer);
    const role = accessRole(record, { accountId: viewer.accountId, ...(member ? { memberRole: member.role } : {}) });
    if (!options.publicViewing && role !== "owner" && !member) return { role: "none", member };
    return { role, member };
  }

  /** what a viewer who cannot open it hears: not found, unless they could see it but for its state */
  async function denied(record: ArtifactRecord, viewer: Viewer): Promise<never> {
    const member = await memberOf(record, viewer);
    const couldSee = !!member || ((record.share.level === "link" || record.share.level === "public") && options.publicViewing);
    if (couldSee && record.state === "under_review") return fail(403, "under_review", "This artifact was reported and is being reviewed.");
    if (couldSee && record.state === "taken_down") return fail(410, "taken_down", "This artifact was removed for breaking the dusk bot terms.");
    return fail(404, "not_found", "This artifact does not exist or is not shared with you.");
  }

  async function load(id: string): Promise<ArtifactRecord> {
    if (!ARTIFACT_ID.test(id)) fail(404, "not_found", "This artifact does not exist or is not shared with you.");
    const record = await repo.getArtifact(id);
    if (!record) fail(404, "not_found", "This artifact does not exist or is not shared with you.");
    return record!;
  }

  /** the artifact and the viewer's role, refusing anyone below `need` */
  async function open(id: string, viewer: Viewer, need: Exclude<Role, "none"> = "viewer") {
    const record = await load(id);
    const { role, member } = await roleOf(record, viewer);
    if (role === "none") await denied(record, viewer);
    const rank: Record<Role, number> = { none: 0, viewer: 1, commenter: 1, editor: 3, owner: 4 };
    if (rank[role] < rank[need]) fail(403, "forbidden", need === "owner" ? "Only the owner can do that." : "You can view this artifact but not change it.");
    return { record, role, member };
  }

  async function meta(record: ArtifactRecord, role: Role, member: MemberRecord | null): Promise<ArtifactMeta> {
    const owner = role === "owner" || member ? await repo.getAccount(record.ownerId) : null;
    return {
      id: record._id, title: record.title, kind: record.kind, format: record.format, state: record.state, head: record.head, role,
      share: !options.linkEdit && record.share.linkRole === "edit" ? { ...record.share, linkRole: "view" } : record.share,
      owner: owner && !owner.deletedAt ? { name: owner.name, ...(owner.avatarUrl ? { avatarUrl: owner.avatarUrl } : {}) } : null,
      createdBy: { kind: record.createdBy.kind, ...(record.createdBy.botName ? { botName: record.createdBy.botName } : {}) },
      createdAt: record.createdAt.getTime(), updatedAt: record.updatedAt.getTime(), viewCount: role === "owner" ? record.viewCount : 0,
      url: `${options.publicUrl}/a/${record._id}`,
    };
  }

  /** `named`: the reader is the owner or a member, who see who wrote each version; anyone else sees "Someone" */
  async function versionMeta(version: VersionRecord, record: ArtifactRecord, named: boolean): Promise<ArtifactVersionMeta> {
    const guest = named && version.author.guest ? version.author.guest : null;
    const author = named && !guest ? await repo.getAccount(version.author.accountId) : null;
    return { n: version.n, via: version.via,
      author: guest ? { name: `${guest} (guest)`, guest: true } : { name: author && !author.deletedAt ? author.name : "Someone", ...(version.author.botName ? { bot: version.author.botName } : {}) },
      ...(named && version.guests?.length ? { guests: version.guests } : {}), ...(version.class === "guard" ? { guard: true as const } : {}),
      ...(version.note ? { note: version.note } : {}), ...(version.name ? { name: version.name } : {}), bytes: version.bytes, createdAt: version.createdAt.getTime() };
  }

  async function checkQuota(accountId: string, addBytes: number, newArtifact: boolean) {
    const account = await repo.getAccount(accountId);
    if (account?.deletedAt) fail(403, "forbidden", "This account was deleted.");
    const plan = account?.plan ?? "free";
    const usage = await repo.ownerUsage(accountId);
    if (newArtifact && usage.count >= (plan === "paid" ? ARTIFACT_LIMITS.perAccountPaid : ARTIFACT_LIMITS.perAccountFree)) {
      fail(403, "quota_exceeded", plan === "paid" ? "You have reached the artifact limit. Move some to the trash to make room." : "You have reached the free plan's 100 artifacts. Move some to the trash or upgrade.");
    }
    if (usage.bytes + addBytes > STORAGE_LIMITS[plan]) fail(403, "quota_exceeded", "Your artifacts are using all of your storage. Empty the trash or upgrade.");
  }

  async function readObject(key: string): Promise<Buffer> {
    const found = await objects.get(key);
    if (!found) throw new Error(`object ${key} is missing`);
    return found.body;
  }

  /** a doc's state written as a version: the ProseMirror JSON, its Markdown and the Yjs state under one prefix */
  async function storeDoc(prefix: string, doc: { pm: JSONContent; markdown: string; ydoc: Uint8Array }) {
    const pmText = JSON.stringify(doc.pm);
    await Promise.all([objects.put(`${prefix}/pm.json`, Buffer.from(pmText), { contentType: "application/json" }),
      objects.put(`${prefix}/doc.md`, Buffer.from(doc.markdown), { contentType: "text/markdown; charset=utf-8" }),
      ...(doc.ydoc.byteLength ? [objects.put(`${prefix}/ydoc.bin`, Buffer.from(doc.ydoc), { contentType: "application/octet-stream" })] : [])]);
    return { contentKey: prefix, sha256: sha256(pmText), bytes: Buffer.byteLength(pmText) + Buffer.byteLength(doc.markdown) + doc.ydoc.byteLength };
  }
  const docKeys = (prefix: string) => [`${prefix}/pm.json`, `${prefix}/doc.md`, `${prefix}/ydoc.bin`];

  async function prune(id: string) {
    // read fresh: a share pinned after this save's claim must keep its version too
    const record = await repo.getArtifact(id);
    if (!record) return;
    const spare = record.share.pinnedVersion === null ? [] : [record.share.pinnedVersion];
    const [members, guests] = await Promise.all([repo.versionsBeyond(id, ARTIFACT_LIMITS.versionsKept, 50, spare, "member"),
      repo.versionsBeyond(id, 0, GUEST_HISTORY.guestVersions + 50, spare, "guest")]);
    let bytes = 0;
    const old = [...members, ...guests.filter((version, i) => i >= GUEST_HISTORY.guestVersions || (bytes += version.bytes) > GUEST_HISTORY.bytes)];
    if (!old.length) return;
    const keys = old.flatMap(version => record.kind === "doc" ? docKeys(version.contentKey) : [version.contentKey]);
    await objects.delete(keys);
    await repo.deleteVersions(old.map(version => version._id));
    const sum = (list: VersionRecord[]) => list.reduce((total, version) => total + version.bytes, 0);
    await repo.addBytes(id, -sum(old.filter(version => !version.class)));
    await repo.addGuestBytes(id, -sum(old.filter(version => version.class)));
  }

  /**
   * One new version. Content is written first, under a key no other save uses, and the head is claimed only once it is
   * stored, so a failed write leaves the head where it was. The claim keeps two saves on the same base from both winning.
   * A save that dies between its claim and its version record leaves a gap the next save skips, and reads use the newest
   * version that exists.
   */
  async function writeVersion(record: ArtifactRecord, input: { actor: Actor; via: VersionRecord["via"]; baseVersion?: number; content?: string; doc?: { pm: JSONContent; markdown: string; ydoc: Uint8Array };
    note?: string; name?: string; title?: string; guest?: string; guests?: string[]; cls?: VersionClass }): Promise<{ record: ArtifactRecord; version: VersionRecord }> {
    if (input.baseVersion !== undefined && input.baseVersion !== record.head) fail(409, "conflict", "Someone saved a newer version first.", { head: record.head });
    if (record.kind === "doc" && !input.doc) throw new Error("a doc version needs its content");
    const contentKey = `art/${record._id}/v${record.head + 1}-${randomBytes(6).toString("hex")}`;
    const keys = record.kind === "doc" ? docKeys(contentKey) : [contentKey];
    const drop = () => objects.delete(keys).catch(error => log(`versions: unused content of ${record._id} not deleted (${(error as Error).message})`));
    let stored: { contentKey: string; sha256: string; bytes: number };
    try {
      if (record.kind === "app") {
        const body = Buffer.from(input.content ?? "");
        await objects.put(contentKey, body, { contentType: record.format === "jsx" ? "text/plain; charset=utf-8" : "text/html; charset=utf-8" });
        stored = { contentKey, sha256: sha256(body), bytes: body.length };
      } else stored = await storeDoc(contentKey, input.doc!);
    } catch (error) { await drop(); throw error; }

    let claimed: ArtifactRecord | null = null;
    let current = record;
    try {
      for (let attempt = 0; attempt < 5 && !claimed; attempt++) {
        if (input.baseVersion !== undefined && input.baseVersion !== current.head) fail(409, "conflict", "Someone saved a newer version first.", { head: current.head });
        claimed = await repo.claimHead(current._id, current.head, LIVE_STATES, { updatedAt: new Date(now()), lastEditedBy: input.actor, ...(input.title ? { title: input.title } : {}) });
        if (!claimed) {
          const fresh = await repo.getArtifact(current._id);
          if (!fresh || !LIVE_STATES.includes(fresh.state)) fail(404, "not_found", "This artifact does not exist or is not shared with you.");
          current = fresh!;
        }
      }
      if (!claimed) fail(409, "conflict", "Someone saved a newer version first.", { head: current.head });
    } catch (error) { await drop(); throw error; }
    const n = claimed!.head;
    if (input.doc) await repo.updateArtifact(record._id, { peek: docPeek(input.doc.pm) });
    const version: VersionRecord = { _id: `${record._id}:v${n}`, artifactId: record._id, n, via: input.via,
      author: { accountId: input.actor.accountId, ...(input.actor.botName ? { botName: input.actor.botName } : {}), ...(input.guest ? { guest: input.guest } : {}) },
      ...(input.guests?.length ? { guests: input.guests } : {}), ...(input.cls ? { class: input.cls } : {}),
      ...(input.note ? { note: input.note } : {}), ...(input.name ? { name: input.name } : {}), ...stored, createdAt: new Date(now()) };
    try { await repo.insertVersion(version); } catch (error) {
      if (error instanceof DuplicateError) { await drop(); fail(409, "conflict", "Someone saved a newer version first.", { head: n }); }
      throw error;
    }
    if (input.cls) await repo.addGuestBytes(record._id, stored.bytes);
    else await repo.addBytes(record._id, stored.bytes);
    await repo.incUsage(input.actor.accountId, day(now()), "versions");
    await prune(record._id).catch(error => log(`versions: pruning ${record._id} failed (${(error as Error).message})`));
    options.onChange?.(claimed!, "version");
    return { record: { ...claimed!, bytes: claimed!.bytes + stored.bytes }, version };
  }

  /**
   * `writer`: someone who may write next (an editor, the owner, or a bot for either). A doc is then read through the
   * doc store's checkout, so the version returned holds exactly what they saw and a write on it keeps later edits.
   */
  async function contentOf(record: ArtifactRecord, n?: number, writer?: Actor): Promise<{ version: number; content: string; pm?: JSONContent }> {
    if (record.kind === "doc" && n === undefined) {
      if (writer && LIVE_STATES.includes(record.state)) {
        const read = await docs.checkout(record._id, docAuthor(writer));
        return { version: read.version, content: read.markdown, pm: read.pm };
      }
      const [pm, content, latest] = await Promise.all([docs.readPm(record._id), docs.readMarkdown(record._id), repo.latestVersion(record._id, record.head)]);
      return { version: latest?.n ?? 0, content, pm };
    }
    const version = n === undefined ? await repo.latestVersion(record._id, record.head) : await repo.getVersion(record._id, n);
    if (!version) {
      if (n !== undefined) fail(404, "not_found", "That version does not exist.");
      return { version: 0, content: "" };
    }
    if (record.kind === "app") return { version: version.n, content: (await readObject(version.contentKey)).toString("utf8") };
    const [pmText, md] = await Promise.all([readObject(`${version.contentKey}/pm.json`), readObject(`${version.contentKey}/doc.md`)]);
    return { version: version.n, content: md.toString("utf8"), pm: JSON.parse(pmText.toString("utf8")) as JSONContent };
  }

  async function audit(actor: string, action: string, artifactId: string | null, detail?: Record<string, string | number | boolean | null>) {
    await repo.appendAudit({ at: new Date(now()), actor, action, artifactId, ...(detail ? { detail } : {}) })
      .catch(error => log(`audit: ${action} on ${artifactId} not written (${(error as Error).message})`));
  }

  async function purge(id: string) {
    if (live.purgeArtifact) await live.purgeArtifact(id);
    else closeLive(id);
    const keys = await objects.list(`art/${id}/`);
    for (let i = 0; i < keys.length; i += 500) await objects.delete(keys.slice(i, i + 500));
    const versions = await repo.versionsOf(id);
    await repo.deleteVersions(versions.map(version => version._id));
    await repo.deleteMembersOf(id);
    await repo.deleteDocState(id);
    // the record goes last, so a purge that dies part way is found and finished by the next sweep
    await repo.deleteArtifact(id);
  }

  async function mailTo(to: string[], subject: string, lines: string[]) {
    if (!options.mail || !to.length) return;
    const text = lines.join("\n\n");
    const html = lines.map(line => `<p>${escapeHtml(line)}</p>`).join("");
    await Promise.all(to.map(address => options.mail!.send({ to: address, subject, text, html, transactional: true })
      .catch(error => log(`mail: "${subject}" to one address failed (${(error as Error).name})`))));
  }

  const docAuthor = (actor: Actor) => ({ accountId: actor.accountId, ...(actor.botName ? { botName: actor.botName } : {}) });

  /** a doc write lands on the live document as one change; the doc store cuts the versions through cutDocVersion */
  /** `base`: the Yjs state of the version the writer read; with it only their changes merge in and later edits survive */
  async function writeDoc(record: ArtifactRecord, actor: Actor, pm: JSONContent, via: "bot" | "editor" | "restore", note?: string, base?: Uint8Array) {
    let n: number;
    try { n = (await docs.applyPm(record._id, pm, docAuthor(actor), { via, ...(note ? { note } : {}), ...(base ? { base } : {}) })).version; } catch (error) {
      if (error instanceof DocTooLargeError) fail(413, "too_large", "This document is at its size limit.");
      throw error;
    }
    await repo.updateArtifact(record._id, { updatedAt: new Date(now()), lastEditedBy: actor });
    return { record: (await repo.getArtifact(record._id))!, version: { n } };
  }

  /** below editor: the one version a viewer may read (the pinned one, or the latest that exists; undefined when there is
   * none); null for the owner and editors, who see the whole history */
  async function shownVersion(record: ArtifactRecord, role: Role): Promise<number | undefined | null> {
    if (role === "owner" || role === "editor") return null;
    if (record.kind === "app" && record.share.pinnedVersion !== null) return record.share.pinnedVersion;
    return (await repo.listVersions(record._id, { limit: 1 }))[0]?.n;
  }

  /** What a live connection may do now: its role, and whether the link edits (the kill switch stops that too). Security:
   * a link writer keeps the REST role viewer; only the live document takes its writes. */
  async function liveAccess(record: ArtifactRecord, viewer: Viewer): Promise<{ role: Role; linkEdit: boolean }> {
    const { role } = await roleOf(record, viewer);
    return { role, linkEdit: role !== "none" && options.publicViewing && !!options.linkEdit && linkEdits(record) };
  }

  return {
    pseudonym,
    roleOf,
    liveAccess,
    /** the actor a read is checked out for: only someone who may write next */
    writerOf: (viewer: Viewer, role: Role): Actor | undefined => viewer.accountId && (role === "owner" || role === "editor") ? actorOf(viewer) : undefined,
    open,
    meta,
    versionMeta,
    contentOf,
    purge,
    audit,

    async create(viewer: Viewer, input: { title?: unknown; kind?: unknown; format?: unknown; content?: unknown; note?: unknown }) {
      if (!viewer.accountId) return fail(401, "sign_in_required", "Sign in to make an artifact.");
      const { kind, format } = kindFormat(input.kind, input.format);
      const title = cleanTitle(input.title);
      const content = input.content === undefined ? "" : kind === "app" ? checkSource(format, input.content) : checkMarkdown(input.content);
      const pm = kind === "doc" ? parseMarkdown(content) : null;
      rate("creates", viewer.accountId);
      if (viewer.kind === "bot") rate("botWrites", viewer.accountId);
      await checkQuota(viewer.accountId, Buffer.byteLength(content), true);
      const actor = actorOf(viewer);
      const at = new Date(now());
      const record: ArtifactRecord = { _id: newArtifactId(), ownerId: viewer.accountId, title, kind, format, state: "active",
        share: { level: "private", linkRole: "view", pinnedVersion: null }, head: 0, bytes: 0, createdBy: actor, lastEditedBy: actor,
        createdAt: at, updatedAt: at, trashedAt: null, takedown: null, viewCount: 0 };
      await repo.insertArtifact(record);
      await repo.incUsage(viewer.accountId, day(now()), "creates");
      if (viewer.kind === "bot") await repo.incUsage(viewer.accountId, day(now()), "botWrites");
      const via = viewer.kind === "bot" ? "bot" : "editor";
      let written: Awaited<ReturnType<typeof writeVersion>> | Awaited<ReturnType<typeof writeDoc>>;
      try {
        written = pm ? await writeDoc(record, actor, pm, via, cleanNote(input.note)) : await writeVersion(record, { actor, via, content, note: cleanNote(input.note) });
      } catch (error) {
        // an artifact whose first version failed has nothing to open, so it goes
        await purge(record._id).catch(purgeError => log(`create: removing ${record._id} after a failed first version failed (${(purgeError as Error).message})`));
        throw error;
      }
      await audit(viewer.accountId, "create", record._id, { kind, format, via: viewer.kind });
      return { record: written.record, version: { n: written.version.n }, role: "owner" as Role };
    },

    /** a new version of an app's source or a doc's content, by its owner, an editor or a bot acting for either */
    async save(id: string, viewer: Viewer, input: { content?: unknown; title?: unknown; baseVersion?: unknown; note?: unknown; personNamed?: unknown }) {
      if (!viewer.accountId) return fail(401, "sign_in_required", "Sign in to save.");
      const { record, role, member } = await open(id, viewer, "editor");
      if (record.state !== "active" && record.state !== "under_review") fail(409, "not_editable", "This artifact cannot be changed now.");
      // security: a bot reads shared artifacts as untrusted text, so it writes only its own account's unless the person
      // named this one in their message; the harness, never the model, sets personNamed
      if (viewer.kind === "bot" && role !== "owner" && input.personNamed !== true) {
        fail(403, "not_owner", "A bot can change only this account's own artifacts. Ask the person to name this artifact (its link or id) in their message if they want it changed.");
      }
      const baseVersion = input.baseVersion === undefined || input.baseVersion === null ? undefined : Number(input.baseVersion);
      if (baseVersion !== undefined && (!Number.isInteger(baseVersion) || baseVersion < 0)) fail(400, "invalid", "baseVersion must be a version number.");
      const title = input.title === undefined ? undefined : cleanTitle(input.title, record.title);
      if (input.content === undefined) {
        if (title === undefined) fail(400, "invalid", "Send content or a title.");
        const updated = await repo.updateArtifact(id, { title, updatedAt: new Date(now()), lastEditedBy: actorOf(viewer) });
        return { record: updated!, version: null, role, member };
      }
      const content = record.kind === "app" ? checkSource(record.format, input.content) : checkMarkdown(input.content);
      const pm = record.kind === "doc" ? parseMarkdown(content) : null;
      rate("versions", viewer.accountId);
      if (viewer.kind === "bot") { rate("botWrites", viewer.accountId); await repo.incUsage(viewer.accountId, day(now()), "botWrites"); }
      await checkQuota(record.ownerId, Buffer.byteLength(content), false);
      const actor = actorOf(viewer);
      const via = viewer.kind === "bot" ? "bot" : "editor";
      if (pm) {
        let base: Uint8Array | undefined;
        if (baseVersion !== undefined) {
          const read = await repo.getVersion(id, baseVersion);
          if (!read) fail(409, "conflict", "That version is gone. Read the document again and resend your whole edit.", { head: record.head });
          const state = await objects.get(`${read!.contentKey}/ydoc.bin`);
          if (state?.body.length) base = new Uint8Array(state.body);
        }
        if (title !== undefined) await repo.updateArtifact(id, { title });
        const written = await writeDoc(record, actor, pm, via, cleanNote(input.note), base);
        return { record: written.record, version: { n: written.version.n }, role, member };
      }
      const written = await writeVersion(record, { actor, via, content, title, baseVersion, note: cleanNote(input.note) });
      return { record: written.record, version: { n: written.version.n }, role, member };
    },

    async restore(id: string, viewer: Viewer, n: number) {
      const { record, role, member } = await open(id, viewer, "editor");
      if (record.state !== "active" && record.state !== "under_review") fail(409, "not_editable", "This artifact cannot be changed now.");
      rate("versions", viewer.accountId!);
      const old = await contentOf(record, n);
      const actor = actorOf(viewer);
      const written = record.kind === "doc"
        ? await writeDoc(record, actor, old.pm!, "restore", `Restored v${n}`)
        : await writeVersion(record, { actor, via: "restore", content: old.content, note: `Restored v${n}` });
      return { record: written.record, version: { n: written.version.n }, role, member };
    },

    /** "Name this version" on a doc: the live state kept as a named version that pruning never removes */
    async snapshot(id: string, viewer: Viewer, input: { name?: unknown }) {
      const { record } = await open(id, viewer, "editor");
      if (record.kind !== "doc") fail(400, "invalid", "Apps get a version on every save.");
      rate("versions", viewer.accountId!);
      const n = await docs.snapshot(id, docAuthor(actorOf(viewer)), cleanNote(input.name, 120) ?? `Version ${record.head + 1}`);
      const version = await repo.getVersion(id, n);
      return { record: (await repo.getArtifact(id))!, version: version! };
    },

    /** the live documents service's version sink: every version of a doc goes through here */
    async cutDocVersion(id: string, input: DocVersionInput): Promise<number> {
      const record = await load(id);
      if (record.kind !== "doc") fail(400, "invalid", "Only docs have live versions.");
      const accountId = input.author.accountId ?? record.ownerId;
      const actor: Actor = input.author.botName ? { kind: "bot", accountId, botName: input.author.botName } : { kind: "person", accountId };
      // opening, reading or leaving a doc changes nothing: the same content as the latest version is that version, unless
      // the person names a new one
      if (!input.name) {
        const latest = (await repo.listVersions(id, { limit: 1 }))[0];
        if (latest && latest.sha256 === sha256(JSON.stringify(input.pm))) return latest.n;
      }
      const guest = input.author.accountId === null ? cleanGuestName(input.author.guest) ?? undefined : undefined;
      const guests = (input.guests ?? []).map(name => cleanGuestName(name)).filter((name): name is string => !!name).slice(0, 20);
      const cls: VersionClass | undefined = input.via === "snapshot" ? input.cls : undefined;
      const { version, record: written } = await writeVersion(record, { actor, via: input.via, note: input.note, name: input.name, guest, guests, cls, doc: { pm: input.pm, markdown: input.markdown, ydoc: input.ydoc } });
      // security: storage guests caused is bounded per artifact; past it the link stops editing until the owner looks
      if (cls && linkEdits(written) && ((await repo.getArtifact(id))?.guestBytes ?? 0) > GUEST_HISTORY.linkOffBytes) {
        await repo.updateArtifact(id, { share: { ...written.share, linkRole: "view" } });
        await refreshLive(id);
        await audit("system", "guest_storage_link_off", id);
        const owner = await repo.getAccount(written.ownerId);
        if (owner?.email && !owner.deletedAt) {
          await mailTo([owner.email], "Editing by link was turned off on your dusk bot artifact", [`People with the link to "${written.title}" made many changes, so dusk bot turned editing by link off. They can still view it.`,
            "Your work is kept in its version history. You can turn editing by link back on from Share.", `${options.publicUrl}/a/${id}`]);
        }
      }
      return version.n;
    },

    async rename(id: string, viewer: Viewer, title: unknown) {
      const { record } = await open(id, viewer, "editor");
      return repo.updateArtifact(record._id, { title: cleanTitle(title, record.title), updatedAt: new Date(now()), lastEditedBy: actorOf(viewer) });
    },

    async trash(id: string, viewer: Viewer) {
      const { record } = await open(id, viewer, "owner");
      if (record.state === "trashed") {
        await purge(id);
        await audit(viewer.accountId!, "purge", id);
        return null;
      }
      if (record.state !== "active") fail(409, "not_editable", "This artifact cannot be moved to the trash now.");
      const updated = await repo.updateArtifact(id, { state: "trashed", trashedAt: new Date(now()), updatedAt: new Date(now()) });
      closeLive(id);
      await audit(viewer.accountId!, "trash", id);
      return updated;
    },

    async untrash(id: string, viewer: Viewer) {
      const { record } = await open(id, viewer, "owner");
      if (record.state !== "trashed") return record;
      await checkQuota(record.ownerId, 0, true);
      const updated = await repo.updateArtifact(id, { state: "active", trashedAt: null, updatedAt: new Date(now()) });
      await audit(viewer.accountId!, "untrash", id);
      return updated;
    },

    async list(viewer: Viewer, input: { tab?: string | null; cursor?: string | null; limit?: number; q?: string | null }) {
      if (!viewer.accountId) return fail(401, "sign_in_required", "Sign in to see your artifacts.");
      const limit = Math.min(100, Math.max(1, Number.isInteger(input.limit) ? input.limit! : 30));
      let before: { updatedAt: Date; id: string } | undefined;
      if (input.cursor) {
        const [ms, cursorId] = input.cursor.split("_");
        if (!ms || !/^\d{1,15}$/.test(ms) || !cursorId || !ARTIFACT_ID.test(cursorId)) fail(400, "invalid", "That page cursor is not valid.");
        before = { updatedAt: new Date(Number(ms)), id: cursorId! };
      }
      const q = input.q?.trim().slice(0, 120) || undefined;
      const tab = input.tab ?? "all";
      const query = { before, limit: limit + 1, q };
      let rows: ArtifactRecord[] = [];
      const shared = async () => {
        const memberships = (await repo.membershipsOf(viewer.accountId!, 1000)).filter(item => item.acceptedAt).map(item => item.artifactId);
        if (!memberships.length) return [];
        const found = await repo.listByIds(memberships, { ...query, states: LIVE_STATES });
        return found.filter(item => item.ownerId !== viewer.accountId && item.share.level !== "private");
      };
      if (tab === "mine") rows = await repo.listOwned(viewer.accountId, { ...query, states: LIVE_STATES.concat("taken_down") });
      else if (tab === "bots") rows = await repo.listOwned(viewer.accountId, { ...query, states: LIVE_STATES.concat("taken_down"), createdByBot: true });
      else if (tab === "trash") rows = await repo.listOwned(viewer.accountId, { ...query, states: ["trashed"] });
      else if (tab === "shared") rows = await shared();
      else if (tab === "all") {
        const [mine, theirs] = await Promise.all([repo.listOwned(viewer.accountId, { ...query, states: LIVE_STATES.concat("taken_down") }), shared()]);
        rows = [...mine, ...theirs].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || (a._id < b._id ? 1 : -1));
      } else fail(400, "invalid", "Pick a tab: all, mine, shared, bots or trash.");
      const pageRows = rows.slice(0, limit);
      const last = pageRows[pageRows.length - 1];
      const names = new Map<string, Promise<AccountRecord | null>>();
      const nameOf = (accountId: string) => { if (!names.has(accountId)) names.set(accountId, repo.getAccount(accountId)); return names.get(accountId)!; };
      const artifacts = await Promise.all(pageRows.map(async record => {
        const { role, member } = await roleOf(record, viewer);
        const editor = await nameOf(record.lastEditedBy.accountId);
        return { ...(await meta(record, role, member)), lastEditedBy: { name: editor && !editor.deletedAt ? editor.name : "Someone", ...(record.lastEditedBy.botName ? { bot: record.lastEditedBy.botName } : {}) },
          ...(record.peek?.length ? { lines: record.peek } : {}) };
      }));
      return { artifacts, next: rows.length > limit && last ? `${last.updatedAt.getTime()}_${last._id}` : null };
    },

    /** the Yjs state vector of the newest version, for the live service's record of what is kept */
    async latestVector(id: string): Promise<Map<number, number> | null> {
      const version = (await repo.listVersions(id, { limit: 1 }))[0];
      if (!version) return null;
      const state = await objects.get(`${version.contentKey}/ydoc.bin`).catch(() => null);
      return state?.body.length ? Y.decodeStateVector(Y.encodeStateVectorFromUpdate(new Uint8Array(state.body))) : null;
    },

    /** `all`: every version; otherwise guard versions in a row show as the newest of them, with how many it stands for */
    async versions(id: string, viewer: Viewer, input: { before?: number; limit?: number; all?: boolean }) {
      const { record, role, member } = await open(id, viewer);
      const named = role === "owner" || !!member;
      const limit = Math.min(100, Math.max(1, input.limit ?? 50));
      // security: anyone below editor sees one version, the pinned or the latest, never the history an edit removed
      const shown = await shownVersion(record, role);
      if (shown !== null) {
        const version = shown === undefined ? null : await repo.getVersion(id, shown);
        return { versions: version ? [await versionMeta(version, record, named)] : [], next: null };
      }
      const rows = await repo.listVersions(id, { before: input.before, limit: limit + 1 });
      const page = rows.slice(0, limit);
      const listed: Array<{ version: VersionRecord; collapsed: number }> = [];
      for (const version of page) {
        const last = listed[listed.length - 1];
        if (!input.all && version.class === "guard" && last?.version.class === "guard") last.collapsed++;
        else listed.push({ version, collapsed: 0 });
      }
      const versions = await Promise.all(listed.map(async ({ version, collapsed }) => ({ ...(await versionMeta(version, record, named)), ...(collapsed ? { collapsed } : {}) })));
      return { versions, next: rows.length > limit ? String(rows[limit - 1]!.n) : null };
    },

    /** the version a viewer sees by default: the pinned one for someone who cannot edit a pinned app, else the latest */
    viewVersion(record: ArtifactRecord, role: Role): number | undefined {
      if (record.kind === "app" && record.share.pinnedVersion !== null && role !== "owner" && role !== "editor") return record.share.pinnedVersion;
      return undefined;
    },
    shownVersion,

    /** the invites waiting for this person, newest first, with what they need to decide: never the content */
    async pendingInvites(viewer: Viewer): Promise<ArtifactPendingInvite[]> {
      if (viewer.kind !== "person" || !viewer.accountId) return fail(401, "sign_in_required", "Sign in to see your invites.");
      const rows = (await repo.membershipsOf(viewer.accountId, 200)).filter(item => !item.acceptedAt);
      const found = await Promise.all(rows.map(async row => {
        const record = await repo.getArtifact(row.artifactId);
        if (!record || !LIVE_STATES.includes(record.state) || record.share.level === "private" || record.ownerId === viewer.accountId) return null;
        const [owner, inviter] = await Promise.all([repo.getAccount(record.ownerId), repo.getAccount(row.invitedBy)]);
        const name = (account: AccountRecord | null) => account && !account.deletedAt ? account.name : "Someone";
        return { id: record._id, title: record.title, kind: record.kind, role: row.role, owner: { name: name(owner), ...(owner?.avatarUrl && !owner.deletedAt ? { avatarUrl: owner.avatarUrl } : {}) },
          invitedBy: { name: name(inviter) }, invitedAt: row.invitedAt.getTime() } satisfies ArtifactPendingInvite;
      }));
      return found.filter((item): item is ArtifactPendingInvite => item !== null);
    },

    async acceptInvite(id: string, viewer: Viewer) {
      const member = await pendingFor(id, viewer);
      await repo.upsertMember({ ...member, accountId: viewer.accountId, acceptedAt: new Date(now()) });
      await audit(viewer.accountId!, "accept_invite", id, { role: member.role });
      return open(id, viewer);
    },

    async declineInvite(id: string, viewer: Viewer) {
      const member = await pendingFor(id, viewer);
      await repo.deleteMember(member._id);
      await audit(viewer.accountId!, "decline_invite", id);
    },

    async setShare(id: string, viewer: Viewer, input: { level?: unknown; linkRole?: unknown; pinnedVersion?: unknown }) {
      if (viewer.kind !== "person") return fail(403, "forbidden", "Only people can change sharing.");
      const { record } = await open(id, viewer, "owner");
      return changeShare(record, viewer, input);
    },

    /** Security: a bot changes sharing only with a bot:share token, only on its own account's artifacts and only to
     * private, link or public. Whether the person asked is decided by the account's own harness
     * (server/artifacts/share-ask.ts); `personAsked` is its statement, a hint this service cannot check. The day-old
     * account gate and moderation apply as for the person, with a rate limit of the bots' own, and the audit keeps the
     * chat and a hash of the line that asked. */
    async botSetShare(id: string, viewer: Viewer, input: { level?: unknown; personAsked?: unknown; chat?: unknown; askHash?: unknown }) {
      if (viewer.kind !== "bot" || !viewer.scope?.includes(BOT_SHARE_SCOPE)) return fail(403, "forbidden", "This bot can't change sharing. The person can, from the artifact's Share button.");
      if (input.personAsked !== true) return fail(403, "not_asked", "A bot changes sharing only when the person asks for it.");
      if (!(BOT_SHARE_LEVELS as readonly unknown[]).includes(input.level)) return fail(400, "invalid", "Pick private, link or public.");
      const { record, role } = await open(id, viewer);
      if (role !== "owner") fail(403, "not_owner", "A bot can change sharing only on this account's own artifacts.");
      const chat = typeof input.chat === "string" && /^[\w-]{1,100}$/.test(input.chat) ? input.chat : null;
      const askHash = typeof input.askHash === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(input.askHash) ? input.askHash : null;
      return changeShare(record, viewer, { level: input.level }, { chat, askHash });
    },

    async members(id: string, viewer: Viewer) {
      const { record, role } = await open(id, viewer);
      if (role !== "owner" && role !== "editor") fail(403, "forbidden", "Only the owner and editors can see who has access.");
      const rows = await repo.listMembers(record._id);
      const accounts = await Promise.all(rows.map(row => row.accountId ? repo.getAccount(row.accountId) : null));
      return rows.map((row, i) => ({ id: row.email, email: row.email, role: row.role, accepted: !!row.acceptedAt,
        ...(accounts[i] && !accounts[i]!.deletedAt ? { name: accounts[i]!.name } : {}), ...(accounts[i]?.avatarUrl ? { avatarUrl: accounts[i]!.avatarUrl } : {}),
        invitedAt: row.invitedAt.getTime() }));
    },

    /** Whether an address can be added as is. The owner and editors may ask, rate-limited, since the answer says who
     * has a dusk bot account. */
    async lookup(id: string, viewer: Viewer, input: { email?: unknown }): Promise<ArtifactLookupResult> {
      if (viewer.kind !== "person") return fail(403, "forbidden", "Only people can change sharing.");
      const { role } = await open(id, viewer);
      if (role !== "owner" && role !== "editor") fail(403, "forbidden", "Only the owner and editors can see who has access.");
      const account = await accountFor(cleanAddress(input.email), viewer.accountId!);
      return account ? { status: "user", name: account.name, ...(account.avatarUrl ? { avatarUrl: account.avatarUrl } : {}) } : { status: "not_a_user" };
    },

    /** Adds a dusk bot account by its address with a role; an address with no account changes nothing ("not_a_user"). */
    async invite(id: string, viewer: Viewer, input: { email?: unknown; role?: unknown }): Promise<{ status: "added"; member: MemberRecord } | { status: "not_a_user"; email: string }> {
      const record = await openForSharing(id, viewer);
      const email = cleanAddress(input.email), role = cleanRole(input.role);
      if (email === viewer.email) fail(400, "invalid", "You already own this artifact.");
      const key = `${id}:${email}`;
      const existing = await repo.getMember(key);
      if (existing) return { status: "added", member: await grant(record, viewer, email, role, existing, null) };
      if (await repo.countMembers(id) >= ARTIFACT_LIMITS.membersPerArtifact) fail(403, "quota_exceeded", `An artifact can have ${ARTIFACT_LIMITS.membersPerArtifact} people at most.`);
      const account = await accountFor(email, viewer.accountId!);
      if (!account) return { status: "not_a_user", email };
      return { status: "added", member: await grant(record, viewer, email, role, null, account) };
    },

    /** The dusk bot sign-up invite to an address with no account: it waits with the role and is given when they sign up
     * with that address. One email per address and artifact a week, recorded before the send. */
    async signupInvite(id: string, viewer: Viewer, input: { email?: unknown; role?: unknown }): Promise<{ status: "added"; member: MemberRecord } | { status: "invited"; mailed: boolean; member: MemberRecord }> {
      const record = await openForSharing(id, viewer);
      const email = cleanAddress(input.email), role = cleanRole(input.role);
      if (email === viewer.email) fail(400, "invalid", "You already own this artifact.");
      const key = `${id}:${email}`;
      const existing = await repo.getMember(key);
      if (existing?.accountId) return { status: "added", member: await grant(record, viewer, email, role, existing, null) };
      if (!existing && await repo.countMembers(id) >= ARTIFACT_LIMITS.membersPerArtifact) fail(403, "quota_exceeded", `An artifact can have ${ARTIFACT_LIMITS.membersPerArtifact} people at most.`);
      const account = await accountFor(email, viewer.accountId!);
      if (account) return { status: "added", member: await grant(record, viewer, email, role, existing, account) };
      await shareGate(viewer, "Email invites to people without a dusk bot account open 24 hours after you make your account. You can add people who have one now.");
      if (!existing) rate("invites", viewer.accountId!);
      const at = new Date(now()), today = day(now());
      const lastMailed = existing?.signupMailedAt ?? null;
      const mailNow = !!options.accounts && (lastMailed === null || now() - lastMailed.getTime() >= SIGNUP_MAIL_EVERY_MS);
      if (mailNow && !(await repo.claimUsage(viewer.accountId!, today, "signupMails", SIGNUP_MAILS_PER_DAY))) {
        fail(429, "rate_limited", `You can send ${SIGNUP_MAILS_PER_DAY} invite emails a day. Try again tomorrow, or add people who have a dusk bot account.`);
      }
      const member: MemberRecord = { _id: key, artifactId: id, email, accountId: null, role, invitedBy: existing?.invitedBy ?? viewer.accountId!, invitedAt: existing?.invitedAt ?? at,
        acceptedAt: null, signupMailedAt: mailNow ? at : lastMailed };
      await addMember(record, member, existing);
      await audit(viewer.accountId!, existing ? "member_role" : "signup_invite", id, { role, mailed: mailNow });
      if (!mailNow) return { status: "invited", mailed: false, member };
      let sent: Awaited<ReturnType<AccountClient["sendInvite"]>>;
      try {
        sent = await options.accounts!.sendInvite({ email, from: viewer.account?.name || viewer.email || "A dusk bot user", title: record.title, artifactId: id });
      } catch (error) {
        log(`share: the sign-up invite did not go out (${(error as Error).message})`);
        await repo.upsertMember({ ...member, signupMailedAt: lastMailed });
        await repo.incUsage(viewer.accountId!, today, "signupMails", -1);
        return fail(503, "unavailable", "The invite email didn't go out. Try again in a moment.");
      }
      if (sent !== "sent") await repo.incUsage(viewer.accountId!, today, "signupMails", -1);
      if (sent === "user") {
        const joined = await accountFor(email, viewer.accountId!);
        if (joined) return { status: "added", member: await grant(record, viewer, email, role, member, joined) };
      }
      return { status: "invited", mailed: sent === "sent", member };
    },

    async changeRole(id: string, viewer: Viewer, email: string, role: unknown) {
      const record = await openForSharing(id, viewer);
      const existing = await repo.getMember(`${id}:${email.toLowerCase()}`);
      if (!existing) return fail(404, "not_found", "That person does not have access.");
      return grant(record, viewer, existing.email, cleanRole(role), existing, null);
    },

    async removeMember(id: string, viewer: Viewer, email: string) {
      const record = await load(id);
      const leaving = viewer.email === email.toLowerCase();
      if (!leaving) await open(id, viewer, "owner");
      const key = `${record._id}:${email.toLowerCase()}`;
      if (!(await repo.getMember(key))) fail(404, "not_found", "That person does not have access.");
      await repo.deleteMember(key);
      closeLive(id);
      await audit(viewer.accountId ?? "anon", leaving ? "leave" : "remove_member", id);
    },

    async report(id: string, viewer: Viewer, input: { reason?: unknown; details?: unknown; version?: unknown }) {
      const record = await load(id);
      const { role } = await roleOf(record, viewer);
      if (role === "none" || role === "owner") await denied(record, viewer);
      const reasons = ["phishing", "malware", "scam", "sexual", "violence", "hate", "harassment", "copyright", "privacy", "other"];
      if (typeof input.reason !== "string" || !reasons.includes(input.reason)) return fail(400, "invalid", "Pick a reason.");
      const details = typeof input.details === "string" ? input.details.trim().slice(0, 1000) : "";
      rate("reportsIp", viewer.ipHash);
      if (viewer.accountId) rate("reportsAccount", viewer.accountId);
      const at = new Date(now());
      const reporterAge = viewer.account?.createdAt ? now() - viewer.account.createdAt.getTime() : -1;
      await repo.insertReport({ _id: `rep_${randomBytes(12).toString("base64url")}`, artifactId: id, version: Number.isInteger(input.version) ? input.version as number : record.head,
        reason: input.reason as "other", details, reporterId: viewer.accountId, ipHash: viewer.ipHash, networkHash: viewer.networkHash ?? viewer.ipHash,
        countsToHold: !!viewer.accountId && reporterAge >= SHARE_GATE_ACCOUNT_AGE_MS, status: "open", createdAt: at });
      await audit(viewer.accountId ?? "anon", "report", id, { reason: input.reason });
      const recent = await repo.reportsSince(id, new Date(now() - AUTO_HOLD.windowMs));
      const reporters = new Set(recent.map(item => item.reporterId ?? `ip:${item.ipHash}`));
      const counted = holdWeight(recent);
      let held = false;
      if (counted >= AUTO_HOLD.reports && (record.share.level === "link" || record.share.level === "public") && await repo.moveState(id, "active", "under_review")) {
        closeLive(id);
        held = true;
        await audit("system", "auto_hold", id, { reports: counted });
        const owner = await repo.getAccount(record.ownerId);
        if (owner?.email && !owner.deletedAt) {
          await mailTo([owner.email], "Your dusk bot artifact is hidden while it is reviewed", [`Several people reported your artifact "${record.title}", so it is hidden while the dusk bot team reviews it.`,
            "You can still open it. Nobody else can until the review is done.", "Reply to this email if you think this was a mistake."]);
        }
      }
      await mailTo(options.reportEmails ?? [], `Artifact reported: ${input.reason}${held ? " (held for review)" : ""}`,
        [`Artifact ${id} was reported for ${input.reason}.`, details ? `Details: ${details}` : "No details given.",
          `Share: ${record.share.level}. Reporters in the last day: ${reporters.size}, of them counted toward the hold (accounts a day old, different networks): ${counted}.${held ? " It is now held for review." : ""}`,
          `${options.publicUrl}/a/${id}`]);
    },

    async takedown(id: string, admin: { accountId: string; email: string }, reason: unknown) {
      const record = await load(id);
      const why = typeof reason === "string" ? reason.trim().slice(0, 500) : "";
      if (!why) fail(400, "invalid", "Give a reason.");
      await repo.updateArtifact(id, { state: "taken_down", takedown: { at: new Date(now()), reason: why, by: admin.accountId } });
      await repo.setReportsStatus(id, "actioned", admin.accountId);
      closeLive(id);
      await audit(admin.accountId, "takedown", id, { from: record.state });
      const owner = await repo.getAccount(record.ownerId);
      if (owner?.email && !owner.deletedAt) {
        await mailTo([owner.email], "Your dusk bot artifact was removed", [`Your artifact "${record.title}" was removed for breaking the dusk bot terms.`, `Reason: ${why}`,
          "Reply to this email if you think this was a mistake."]);
      }
    },

    async reinstate(id: string, admin: { accountId: string }) {
      const record = await load(id);
      if (record.state !== "taken_down" && record.state !== "under_review") fail(409, "invalid", "This artifact is not held or removed.");
      await repo.updateArtifact(id, { state: "active", takedown: null });
      await repo.setReportsStatus(id, "dismissed", admin.accountId);
      await audit(admin.accountId, "reinstate", id, { from: record.state });
    },

    async view(id: string, viewer: Viewer) {
      const record = await load(id);
      const { role } = await roleOf(record, viewer);
      if (role === "none") await denied(record, viewer);
      if (role === "owner") return;
      rate("views", viewer.ipHash);
      const visitor = viewer.accountId ? `u:${viewer.accountId}` : `ip:${viewer.ipHash}`;
      const visitorHash = createHmac("sha256", options.secret).update(`view:${visitor}`).digest("base64url").slice(0, 22);
      if (await repo.markView(id, day(now()), visitorHash, new Date(now() + 2 * DAY_MS))) await repo.incViews(id);
    },

    /** the account service's deletion hook: the person's artifacts, sessions and memberships are gone; idempotent */
    async deleteAccount(accountId: string) {
      const account = await repo.getAccount(accountId);
      for (const id of await repo.ownedIds(accountId)) await purge(id);
      await repo.deleteMembershipsOf(accountId, account?.email || null);
      await repo.deleteSessionsOf(accountId);
      await repo.upsertAccount({ _id: accountId, name: "", email: "", createdAt: null, plan: "free", updatedAt: new Date(now()), deletedAt: account?.deletedAt ?? new Date(now()) });
      await audit("account-service", "account_deleted", null, { account: accountId });
    },

    /** purges the trash after 30 days and removed artifacts after 90; resumable, a bounded batch each run */
    async sweep() {
      const ids = await repo.dueForPurge(new Date(now() - ARTIFACT_LIMITS.trashDays * DAY_MS), new Date(now() - TAKEDOWN_KEEP_DAYS * DAY_MS), 100);
      for (const id of ids) {
        try { await purge(id); await audit("system", "purge", id); } catch (error) { log(`sweep: purging ${id} failed (${(error as Error).message})`); }
      }
      return ids.length;
    },
  };
}
export type ArtifactService = ReturnType<typeof createArtifactService>;
