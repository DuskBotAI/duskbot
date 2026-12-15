// GET /api/artifacts: the signed-in dusk account's artifacts for the apps' own Artifacts page, newest first: its own, the
// ones its bots made, and the ones shared with it. Read-only; it goes through the same account access the bots' artifact
// tools use, so it lists exactly what that account may see. `?fresh=1` (the pane's Try again) gets a new credential first.
// GET and PUT /api/artifacts/link: a self-hosted server's link to its owner's account, read and set by the owner's
// signed-in app (electron/artifacts-server-link.mjs). Security: owner or admin only, and the grant is never sent back.
import type { ArtifactsClient } from "../artifacts/client.ts";
import type { ServerLink } from "../artifacts/server-link.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteHandler } from "./table.ts";

export const ARTIFACT_LIST_PATH = "/api/artifacts";
export const ARTIFACT_LINK_PATH = "/api/artifacts/link";

export function createArtifactListRoutes({ client, serverLink = null }: { client: Pick<ArtifactsClient, "list"> & Partial<Pick<ArtifactsClient, "check">>; serverLink?: ServerLink | null }): RouteHandler {
  return async ({ req, res, url, path, method, auth, json, readBody }) => {
    if (path === ARTIFACT_LINK_PATH) {
      if (!ownerOrAdmin(auth)) return json(res, 403, { error: "Only the owner of this server can link it." });
      if (!serverLink) return json(res, 404, { error: "This server signs in to dusk bot another way." });
      if (method === "GET") return json(res, 200, serverLink.status());
      if (method !== "PUT") return json(res, 405, { error: "method not allowed" });
      const body = await readBody(req, 4096).catch(() => null) as { origin?: unknown; grant?: unknown; account?: unknown } | null;
      if (!body || typeof body !== "object" || !serverLink.set({ origin: body.origin, grant: body.grant, account: body.account })) return json(res, 400, { error: "That isn't an artifacts link." });
      const working = await (client.check?.({ fresh: true }) ?? Promise.resolve(false)).catch(() => false);
      return json(res, 200, { ...serverLink.status(), working });
    }
    if (path !== ARTIFACT_LIST_PATH) return PASS;
    if (method !== "GET") return json(res, 405, { error: "method not allowed" });
    if (!ownerOrAdmin(auth)) return json(res, 403, { error: "Only the owner of this computer can see its artifacts." });
    const listed = await client.list(null, url.searchParams.get("fresh") === "1" ? { fresh: true } : {});
    if (!listed.ok) return json(res, 200, { ok: false, reason: listed.reason, artifacts: [] });
    json(res, 200, { ok: true, artifacts: listed.artifacts });
  };
}
