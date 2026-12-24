// The message protocol between an artifact frame, the trusted shim on the user-content origin and the artifacts parent.

export const ARTIFACT_BRIDGE_VERSION = 1;
export type CapName = "db" | "room" | "sample" | "downloads" | "user" | "links";

/** inner -> shim -> parent */
export interface CapRequest {
  v: 1;
  id: string;
  cap: CapName;
  op: string;
  args?: Record<string, unknown>;
}

/** parent -> shim -> inner */
export type CapReply =
  | { v: 1; id: string; ok: true; result?: unknown }
  | { v: 1; id: string; ok: false; error: { code: CapError; message: string } };

/** "room.peers", "room.msg", "db.change", "theme" */
export interface CapEvent {
  v: 1;
  ev: string;
  sub?: string;
  data?: unknown;
}

export type CapError =
  | "sign_in_required"
  | "forbidden"
  | "consent_denied"
  | "not_found"
  | "too_large"
  | "rate_limited"
  | "quota_exceeded"
  | "invalid"
  | "unavailable";

/** parent -> shim */
export interface ShimLoad {
  t: "load";
  v: 1;
  kind: "app";
  format: "html" | "jsx";
  source: string;
  title: string;
  theme: "light" | "dark";
  caps: CapName[];
  /** id is per artifact: an HMAC of the account id and the artifact id, so an artifact cannot follow a person. */
  user: { id: string; name: string; avatar?: string; role: "viewer" | "commenter" | "editor" | "owner" } | null;
}

/** shim -> parent */
export type ShimNote =
  | { t: "ready" }
  | { t: "rendered"; ms: number }
  | { t: "error"; message: string; line?: number }
  | { t: "size"; height: number }
  | { t: "bg"; color: string };
