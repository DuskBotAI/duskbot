// The waits a bot set itself (wait_until), as a bot's Routines list shows them, and their Cancel.
import type { RequestAuth } from "../request-auth.ts";
import { waitView, type WaitManager } from "../waits.ts";
import { PASS, type RouteContext, type RouteHandler } from "./table.ts";

export interface WaitListRouteDeps {
  waits: Pick<WaitManager, "all" | "cancel">;
  /** The bots this caller may see. */
  sees: (auth: RequestAuth) => (botId: string) => boolean;
}

export function createWaitListRoutes({ waits, sees }: WaitListRouteDeps): RouteHandler {
  return async ({ res, path, method, auth, json }: RouteContext) => {
    if (path === "/api/waits" && method === "GET") {
      const visible = sees(auth);
      return json(res, 200, { waits: waits.all().filter((wait) => !wait.ending && visible(wait.botId)).map(waitView) });
    }
    const cancel = method === "POST" ? /^\/api\/waits\/([\w-]{1,128})\/cancel$/.exec(path) : null;
    if (!cancel) return PASS;
    const wait = waits.all().find((candidate) => candidate.id === cancel[1] && !candidate.ending);
    if (!wait || !sees(auth)(wait.botId)) return json(res, 404, { error: "no such wait" });
    waits.cancel(wait.id, wait.botId);
    return json(res, 200, { ok: true });
  };
}
