// GET /api/artifacts: the signed-in dusk account's artifacts for the apps' own Artifacts page, newest first: its own, the
// ones its bots made, and the ones shared with it. Read-only; it goes through the same account access the bots' artifact
// tools use, so it lists exactly what that account may see. `?fresh=1` (the pane's Try again) gets a new credential first.
import type { ArtifactsClient } from "../artifacts/client.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteHandler } from "./table.ts";

export const ARTIFACT_LIST_PATH = "/api/artifacts";

export function createArtifactListRoutes({ client }: { client: Pick<ArtifactsClient, "list"> }): RouteHandler {
  return async ({ res, url, path, method, auth, json }) => {
    if (path !== ARTIFACT_LIST_PATH) return PASS;
    if (method !== "GET") return json(res, 405, { error: "method not allowed" });
    if (!ownerOrAdmin(auth)) return json(res, 403, { error: "Only the owner of this computer can see its artifacts." });
    const listed = await client.list(null, url.searchParams.get("fresh") === "1" ? { fresh: true } : {});
    if (!listed.ok) return json(res, 200, { ok: false, reason: listed.reason, artifacts: [] });
    json(res, 200, { ok: true, artifacts: listed.artifacts });
  };
}
