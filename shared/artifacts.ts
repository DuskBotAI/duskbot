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
/**
 * What anyone with the link may do. "edit" is for docs shared by link only: anyone with the link types into the live
 * document without signing in. It never widens the REST role (`accessRole` stays viewer), so sharing, members, title,
 * history, restore and delete stay with the owner and invited editors. A reader that knows only "view" and "comment"
 * should treat any other value as "view".
 */
export type LinkRole = "view" | "comment" | "edit";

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
  share: { level: ShareLevel; linkRole: LinkRole; pinnedVersion: number | null };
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
  /** `guest`: the name is one a person without a dusk bot account gave themselves on an editable link */
  author: { name: string; bot?: string; guest?: true };
  /** the names guests gave themselves, when people without an account edited in this version (owner and members only) */
  guests?: string[];
  /** kept automatically just before a guest's change removed members' work; `collapsed`: how many earlier ones in a row
   * this one stands for in the list (`?all=1` lists each) */
  guard?: true;
  collapsed?: number;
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
 * role, and a link or public share gives viewer only: anyone reached by a link never gets a REST role above viewer,
 * whatever `linkRole` says (the service refuses "comment"). A link that edits is `linkEdits`, granted on the live
 * document alone.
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

/**
 * Security: whether anyone the link reaches may write the live document. Only an active doc shared by link (never
 * public, never an app, whose source runs as code for every visitor) with `linkRole` "edit"; the service also needs
 * public viewing on. Checked on the server for every live connection and again while it writes.
 */
export function linkEdits(a: { kind: ArtifactKind; state: ArtifactState; share: { level: ShareLevel; linkRole: LinkRole } }): boolean {
  return a.kind === "doc" && a.state === "active" && a.share.level === "link" && a.share.linkRole === "edit";
}

/** The caret colours of the live document; a guest picks one of these and anything else is replaced. */
export const LIVE_PEER_COLORS = ["#E5484D", "#F76B15", "#D6A100", "#30A46C", "#12A594", "#0090FF", "#6E56CF", "#D6409F"] as const;
export const GUEST_NAME_MAX = 32;

/**
 * A guest's picked name as others see it, or null when nothing usable is left. Security: no control, format or
 * direction characters (a name cannot reorder the text around it or hide a suffix), and no brackets, so the "(guest)"
 * marker the apps add from the server's flag is the only one a guest's name can carry; collapsed spaces, a length cap.
 */
export function cleanGuestName(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1000) return null;
  const kept = Array.from(value.normalize("NFKC")).filter((ch) => !hiddenInName(ch.codePointAt(0)!) && !BRACKETS.has(ch)).join("");
  const name = kept.replace(/\s+/g, " ").trim();
  return name ? Array.from(name).slice(0, GUEST_NAME_MAX).join("").trim() : null;
}

const BRACKETS = new Set(Array.from("()[]{}<>⟨⟩«»‹›「」『』【】〔〕（）［］｛｝＜＞"));

function hiddenInName(c: number): boolean {
  return c < 0x20 || (c >= 0x7f && c <= 0x9f) || c === 0xad || c === 0x61c || c === 0x115f || c === 0x1160 || c === 0x180e
    || (c >= 0x200b && c <= 0x200f) || (c >= 0x202a && c <= 0x202e) || (c >= 0x2060 && c <= 0x206f) || c === 0x3164
    || (c >= 0xfe00 && c <= 0xfe0f) || c === 0xfeff || c === 0xffa0 || (c >= 0xe0000 && c <= 0xe007f);
}
