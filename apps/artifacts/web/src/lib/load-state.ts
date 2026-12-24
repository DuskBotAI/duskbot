import { ApiError } from "./api";

export type LoadFailure = "missing" | "signin" | "review" | "removed" | "failed";

const BY_CODE: Record<string, LoadFailure> = { under_review: "review", taken_down: "removed" };

export function loadFailure(e: unknown): LoadFailure {
  if (!(e instanceof ApiError)) return "failed";
  const byCode = BY_CODE[e.code];
  if (byCode) return byCode;
  if (e.status === 404) return "missing";
  if (e.status === 401) return "signin";
  return "failed";
}
