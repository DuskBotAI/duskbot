import { timingSafeEqual } from "node:crypto";
import { ARTIFACT_ROUTES as R } from "../../../../shared/artifacts.ts";
import type { Ctx, Deps } from "../context.ts";
import { fail, route, send, type Route } from "../http.ts";
import { moderationRoutes } from "../moderation/routes.ts";

export const ADMIN_RESTORE_ROUTE = "/v1/admin/artifacts/:id/restore";
export const INTERNAL_TAKEDOWN_ROUTE = "/v1/internal/artifacts/:id/takedown";

export function bearerIs(ctx: Ctx, secret: string | null): boolean {
  const header = ctx.req.headers.authorization ?? "";
  if (!secret || !header.startsWith("Bearer ")) return false;
  const sent = Buffer.from(header.slice(7)), expected = Buffer.from(secret);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

/** Takedown and reinstating for the emails in DUSK_ARTIFACTS_ADMIN_EMAILS, and the account service's deletion hook. */
export function adminRoutes(deps: Deps, database: () => Promise<boolean> = async () => true): Route<Ctx>[] {
  async function admin(ctx: Ctx) {
    const { signedIn } = await ctx.mutation();
    if (!deps.config.adminEmails.includes(signedIn.account.email)) fail(403, "forbidden", "Only dusk bot admins can do that.");
    return { accountId: signedIn.account._id, email: signedIn.account.email };
  }
  async function adminRead(ctx: Ctx) {
    const signedIn = await ctx.signedIn();
    if (!signedIn) return fail(401, "sign_in_required", "Sign in to continue.");
    if (!deps.config.adminEmails.includes(signedIn.account.email)) fail(403, "forbidden", "Only dusk bot admins can do that.");
    return { accountId: signedIn.account._id, email: signedIn.account.email };
  }
  const internal = (ctx: Ctx) => { if (!bearerIs(ctx, deps.config.internalSecret)) fail(401, "forbidden", "Not allowed."); };
  return [
    ...moderationRoutes(deps, { admin: (ctx, read) => read ? adminRead(ctx) : admin(ctx), internal, database }),
    route<Ctx>("POST", R.takedown, async (ctx, { id }) => {
      const who = await admin(ctx);
      await deps.service.takedown(id!, who, (await ctx.body()).reason);
      await deps.moderation?.resolved(id!, "taken_down", who.accountId);
      send(ctx.res, 200, { ok: true });
    }),
    route<Ctx>("POST", ADMIN_RESTORE_ROUTE, async (ctx, { id }) => {
      const who = await admin(ctx);
      await deps.service.reinstate(id!, who);
      await deps.moderation?.resolved(id!, "reinstated", who.accountId);
      send(ctx.res, 200, { ok: true });
    }),
    // the takedown CLI (apps/artifacts/scripts/takedown.ts) goes through the running service, so live connections close
    route<Ctx>("POST", INTERNAL_TAKEDOWN_ROUTE, async (ctx, { id }) => {
      if (!bearerIs(ctx, deps.config.internalSecret)) fail(401, "forbidden", "Not allowed.");
      const body = await ctx.body();
      if (body.restore === true) await deps.service.reinstate(id!, { accountId: "cli" });
      else await deps.service.takedown(id!, { accountId: "cli", email: "" }, body.reason);
      await deps.moderation?.resolved(id!, body.restore === true ? "reinstated" : "taken_down", "cli");
      send(ctx.res, 200, { ok: true });
    }),
    route<Ctx>("POST", R.internalDeleted, async (ctx, { id }) => {
      if (!bearerIs(ctx, deps.config.internalSecret)) fail(401, "forbidden", "Not allowed.");
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id!)) fail(400, "invalid", "Invalid account id.");
      await deps.service.deleteAccount(id!);
      send(ctx.res, 200, { ok: true });
    }),
  ];
}
