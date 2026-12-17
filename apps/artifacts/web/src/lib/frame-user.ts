import type { ShimLoad } from "../../../../../shared/artifacts-bridge";
import type { Role } from "./contract";

/** GET /v1/artifacts/:id's `viewer`: a per-artifact pseudonym (null when signed out) and the role. */
export interface ArtifactViewer { id: string | null; role: Role }

/** The name an artifact frame sees for every viewer. */
export const FRAME_USER_NAME = "Someone";

/**
 * Security: the frame runs untrusted code, so it gets only the per-artifact pseudonym and the role, never the account
 * id, name, email or avatar.
 */
export function frameUser(viewer: ArtifactViewer | null | undefined): ShimLoad["user"] {
  if (!viewer?.id) return null;
  return { id: viewer.id, name: FRAME_USER_NAME, role: viewer.role === "none" ? "viewer" : viewer.role };
}
