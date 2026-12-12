// The shared artifacts contract, plus the shapes only this web app reads.
export {
  ARTIFACT_ID, ARTIFACT_LIMITS, ARTIFACT_ROUTES,
  type ArtifactFormat, type ArtifactKind, type ArtifactMeta, type ArtifactState, type ArtifactVersionMeta, type Role, type ShareLevel,
  type ArtifactInviteResult, type ArtifactLookupResult, type ArtifactPendingInvite as PendingInvite, type ArtifactSignupInviteResult,
} from "../../../../../shared/artifacts";
import type { ArtifactMeta, Role } from "../../../../../shared/artifacts";

export type MemberRole = Exclude<Role, "none" | "owner">;
export type ArtifactShare = ArtifactMeta["share"];
export type LinkRole = ArtifactShare["linkRole"];

export type ReportReason = "phishing" | "malware" | "scam" | "sexual" | "violence" | "hate" | "harassment" | "copyright" | "privacy" | "other";

/** What the list needs beyond ArtifactMeta: who touched it last and, for a doc, its first lines. */
export interface ArtifactListItem extends ArtifactMeta {
  lastEditedBy?: { name: string; bot?: string };
  lines?: string[];
}

export type { ArtifactMember as Member } from "../../../../../shared/artifacts";

export interface Account { id: string; name: string; email: string; avatarUrl?: string }

/** GET /v1/me. `csrf` goes back as `x-dusk-art-csrf` on every mutation; `shareGate.until` is null when the account's age is unknown. */
/** `linkEdit`: whether this service lets a doc's link edit (absent from an older service: it does not) */
export interface MeResponse { account: Account | null; csrf?: string; shareGate?: { until: number | null } | null; admin?: boolean; linkEdit?: boolean }

export type ListTab = "all" | "mine" | "shared" | "bots";
