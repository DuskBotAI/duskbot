// dusk Artifacts: the wire contract between the artifacts service, its web app, the harness and the chat card.
// An artifact is an `app` (one HTML file or one JSX component) or a `doc` (a rich document edited live by several people).

export const ARTIFACT_ID = /^a[a-z0-9]{21}$/;
export type ArtifactKind = "app" | "doc";
export type ArtifactFormat = "html" | "jsx" | "pm";
export type ShareLevel = "private" | "invited" | "link" | "public";
/** The levels a bot may set, and only when the person asked for it in their own words (see BOT_SHARE_SCOPE). */
export const BOT_SHARE_LEVELS = ["private", "link", "public"] as const;
export type BotShareLevel = typeof BOT_SHARE_LEVELS[number];
/** The bot token scope that lets a bot change its own account's artifacts' sharing; every bot token also needs bot:write. */
export const BOT_SHARE_SCOPE = "bot:share";
/** The token request body a harness that has share_artifact sends (the desktop's and a Cloud home's): its token then
 * carries BOT_SHARE_SCOPE. A request without it, from an older build, gets bot:write alone. */
export const ARTIFACT_TOKEN_REQUEST = { capabilities: ["share"] } as const;
/** Whether a token request body declares share_artifact. */
export function requestsShare(body: unknown): boolean {
  const capabilities = body && typeof body === "object" ? (body as { capabilities?: unknown }).capabilities : undefined;
  return Array.isArray(capabilities) && capabilities.includes("share");
}
export type Role = "none" | "viewer" | "commenter" | "editor" | "owner";
export type ArtifactState = "active" | "trashed" | "under_review" | "taken_down";

/** Every limit the service enforces. */
export const ARTIFACT_LIMITS = {
  appSourceBytes: 2 * 1024 * 1024,
  docStateBytes: 10 * 1024 * 1024,
  titleChars: 120,
  versionsKept: 100,
  perAccountFree: 100,
  perAccountPaid: 2000,
  invitesPerDay: 50,
  membersPerArtifact: 200,
  roomPeers: 50,
  trashDays: 30,
} as const;

export interface ArtifactMeta {
  id: string;
  title: string;
  kind: ArtifactKind;
  format: ArtifactFormat;
  state: ArtifactState;
  head: number;
  share: { level: ShareLevel; linkRole: "view" | "comment"; pinnedVersion: number | null };
  /** The viewer's role on this artifact. */
  role: Role;
  /** null when the viewer may not see who made it (anonymous and public viewers). */
  owner: { name: string; avatarUrl?: string } | null;
  createdBy: { kind: "person" | "bot"; botName?: string };
  createdAt: number;
  updatedAt: number;
  viewCount: number;
  url: string;
}

export interface ArtifactVersionMeta {
  n: number;
  via: "bot" | "editor" | "restore" | "snapshot";
  author: { name: string; bot?: string };
  note?: string;
  name?: string;
  bytes: number;
  createdAt: number;
}

/** What a chat message carries when a bot made or changed an artifact. */
export interface ChatArtifactCard {
  id: string;
  title: string;
  kind: ArtifactKind;
  format: ArtifactFormat;
  version: number;
  url: string;
  change: "created" | "updated";
  /** An update's what-changed line, the bot's own `note` (at most 200 characters). */
  note?: string;
  lines?: string[];
  share: ShareLevel;
  updatedAt: number;
}

/**
 * An artifact the bot is writing right now, read from its create_artifact or update_artifact call while the engine
 * streams the call's input (turn.progress `artifact`). Live only: never stored. Every field is the model's own words
 * so far, cut to fit; the card it becomes says what was saved.
 */
export interface ArtifactDraft {
  action: "create" | "update";
  /** The id an update names, once the input has said it. */
  id?: string;
  title?: string;
  kind?: ArtifactKind;
  /** Lines of content written so far. */
  lines?: number;
  /** A doc's heading the content has reached, at most 60 characters. */
  section?: string;
  /** An update's what-changed line, at most 120 characters. */
  note?: string;
}

const ARTIFACT_TOOL = /(?:^|__|_|:|\.)(create|update)_artifact$/;
/** "create" or "update" for an engine's name of the artifact write tools ("mcp__agents__create_artifact"), else null. */
export function artifactWriteAction(toolName: string | undefined): ArtifactDraft["action"] | null {
  const match = toolName ? ARTIFACT_TOOL.exec(toolName) : null;
  return match ? (match[1] as ArtifactDraft["action"]) : null;
}

export const ARTIFACT_ROUTES = {
  me: "/v1/me",
  list: "/v1/artifacts",
  one: "/v1/artifacts/:id",
  versions: "/v1/artifacts/:id/versions",
  version: "/v1/artifacts/:id/versions/:n",
  restore: "/v1/artifacts/:id/versions/:n/restore",
  snapshot: "/v1/artifacts/:id/snapshots",
  share: "/v1/artifacts/:id/share",
  members: "/v1/artifacts/:id/members",
  member: "/v1/artifacts/:id/members/:memberId",
  memberLookup: "/v1/artifacts/:id/members/lookup",
  signupInvite: "/v1/artifacts/:id/members/invite",
  /** GET (a signed-in person): `{ invites: ArtifactPendingInvite[] }`, the places offered to them that wait for an answer */
  invites: "/v1/artifact-invites",
  /** POST (the invited person, cookie + CSRF): `{ artifact: ArtifactMeta }`; 404 not_found when no invite waits */
  inviteAccept: "/v1/artifacts/:id/invite/accept",
  /** POST (the invited person, cookie + CSRF): `{ ok: true }`; the invite is gone */
  inviteDecline: "/v1/artifacts/:id/invite/decline",
  liveToken: "/v1/artifacts/:id/live-token",
  live: "/v1/live",
  exportFile: "/v1/artifacts/:id/export",
  report: "/v1/artifacts/:id/report",
  view: "/v1/artifacts/:id/view",
  botCreate: "/v1/bot/artifacts",
  botOne: "/v1/bot/artifacts/:id",
  /** PUT (bot token with bot:share, the artifact's owner account) `{ level: BotShareLevel, personAsked: true, botName? }`:
   * `{ artifact: ArtifactMeta, share }`. The harness sends it only for the person's own request in that conversation. */
  botShare: "/v1/bot/artifacts/:id/share",
  internalDeleted: "/v1/internal/accounts/:id/deleted",
  takedown: "/v1/admin/artifacts/:id/takedown",
} as const;

/** The account service's internal routes the artifacts service calls with `Authorization: Bearer $DUSK_ARTIFACTS_INTERNAL_SECRET`. */
export const ARTIFACT_ACCOUNT_ROUTES = {
  redeem: "/v1/internal/artifacts/redeem",
  /** POST `{ email }`: `{ status: "user", account }` or `{ status: "not_a_user" }` */
  lookup: "/v1/internal/artifacts/lookup",
  /** POST `{ email, from, title, artifactId }`: `{ status: "sent" | "user" | "limited" }` */
  invites: "/v1/internal/artifacts/invites",
} as const;

/** Someone with access, keyed by email (the member routes take it as `:memberId`). `accepted` is false until the person
 * accepts the invite (an account) or signs up and accepts it (a sign-up invite); until then they have no access. */
/** An invite waiting for the signed-in person's answer (GET invites). The title is the inviter's text: show it as plain
 * text. Nothing of the artifact's content is shared before they accept. */
export interface ArtifactPendingInvite {
  id: string;
  title: string;
  kind: ArtifactKind;
  role: Exclude<Role, "none" | "owner">;
  owner: { name: string; avatarUrl?: string };
  invitedBy: { name: string };
  invitedAt: number;
}

export interface ArtifactMember { id: string; email: string; name?: string; avatarUrl?: string; role: Exclude<Role, "none" | "owner">; accepted: boolean; invitedAt?: number }

/**
 * Sharing reaches dusk bot accounts only.
 * POST members `{ email, role }` (owner): "added" when the address is a dusk bot account, which now has the role and sees
 * the artifact in its app; "not_a_user" when it is not, and nothing changed (offer the sign-up invite).
 */
export type ArtifactInviteResult =
  | { status: "added"; member: ArtifactMember; members: ArtifactMember[] }
  | { status: "not_a_user"; email: string };

/** POST members/lookup `{ email }` (owner or editor, rate-limited): whether the address can be added as is. */
export type ArtifactLookupResult = { status: "user"; name: string; avatarUrl?: string } | { status: "not_a_user" };

/**
 * POST members/invite `{ email, role }` (owner): the dusk bot sign-up invite to someone without an account. "invited"
 * keeps a waiting place with the role, given when they sign up with that address; `mailed` is false when no email went
 * out this time (one already went for this artifact in the last week, the address had its invites for the day, or mail
 * is off here). "added" when the address has an account by now. Too many invites from the owner answer 429 rate_limited.
 */
export type ArtifactSignupInviteResult =
  | { status: "invited"; mailed: boolean; member: ArtifactMember; members: ArtifactMember[] }
  | { status: "added"; member: ArtifactMember; members: ArtifactMember[] };

export const ARTIFACT_TOKEN = /^dusk_ar_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{86}$/;

/**
 * The role a viewer has on an artifact. The owner keeps owner when the artifact is trashed or taken down (the UI shows
 * a notice); everyone else gets none then. Under review, only members keep their role. Otherwise a member gets their
 * role, and a link or public share gives viewer only: anyone reached by a link reads, never writes or comments, and
 * `linkRole` stays "view" (the service refuses "comment").
 */
export function accessRole(
  a: { ownerId: string; state: ArtifactState; share: ArtifactMeta["share"] },
  viewer: { accountId: string | null; memberRole?: Exclude<Role, "none" | "owner"> },
): Role {
  if (viewer.accountId !== null && viewer.accountId === a.ownerId) return "owner";
  if (a.state === "taken_down" || a.state === "trashed") return "none";
  if (viewer.accountId !== null && viewer.memberRole) return viewer.memberRole;
  if (a.state === "under_review") return "none";
  return a.share.level === "link" || a.share.level === "public" ? "viewer" : "none";
}
