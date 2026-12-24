import { ARTIFACT_ROUTES as R } from "../../../../shared/artifacts.ts";
import type { Ctx, Deps } from "../context.ts";
import { route, send, type Route } from "../http.ts";

/** Anyone who can see an artifact, signed in or not, can report it; three reporters in a day hold a shared one for review. */
export function reportRoutes(deps: Deps): Route<Ctx>[] {
  return [
    route<Ctx>("POST", R.report, async (ctx, { id }) => {
      const viewer = await ctx.sameSite();
      await deps.service.report(id!, viewer, await ctx.body(8 * 1024));
      send(ctx.res, 201, { ok: true });
    }),
  ];
}
