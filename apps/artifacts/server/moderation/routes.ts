import type { Ctx, Deps } from "../context.ts";
import { fail, route, send, type Route } from "../http.ts";
import type { FlagRow } from "./store.ts";

export const MODERATION_ROUTES = {
  flags: "/v1/admin/moderation/flags",
  clear: "/v1/admin/moderation/flags/:id/clear",
  hold: "/v1/admin/moderation/flags/:id/hold",
  internalHealth: "/v1/internal/moderation/health",
  internalFlags: "/v1/internal/moderation/flags",
  internalClear: "/v1/internal/moderation/flags/:id/clear",
  internalHold: "/v1/internal/moderation/flags/:id/hold",
  internalBackfill: "/v1/internal/moderation/backfill",
  internalRescan: "/v1/internal/moderation/artifacts/:id/rescan",
} as const;

const FLAG_ID = /^flag_[A-Za-z0-9_-]{8,40}$/;
const STATUSES: FlagRow["status"][] = ["open", "cleared", "actioned"];

/** Flags for the admins (DUSK_ARTIFACTS_ADMIN_EMAILS) and, over DUSK_ARTIFACTS_INTERNAL_SECRET, the script and the account service's health check. */
export function moderationRoutes(deps: Deps, checks: { admin(ctx: Ctx, read: boolean): Promise<{ accountId: string }>; internal(ctx: Ctx): void; database(): Promise<boolean> }): Route<Ctx>[] {
  const moderation = () => deps.moderation ?? fail(404, "not_found", "Not found.");
  const listQuery = (ctx: Ctx) => {
    const status = (ctx.url.searchParams.get("status") ?? "open") as FlagRow["status"];
    if (!STATUSES.includes(status)) fail(400, "invalid", "Pick open, cleared or actioned.");
    const limit = Number(ctx.url.searchParams.get("limit") ?? 50);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) fail(400, "invalid", "The limit is 1 to 200.");
    return { status, limit };
  };
  async function clear(ctx: Ctx, id: string | undefined, by: string) {
    if (!id || !FLAG_ID.test(id)) fail(404, "not_found", "There is no such flag.");
    const body = await ctx.body(4 * 1024);
    const result = await moderation().clear(id!, by, typeof body.note === "string" ? body.note : undefined);
    if (!result.ok) fail(result.error === "not_found" ? 404 : 409, result.error, result.error === "not_found" ? "There is no such flag." : "This flag is already closed.");
    send(ctx.res, 200, { ok: true, released: result.ok && result.released });
  }
  async function hold(ctx: Ctx, id: string | undefined, by: string) {
    if (!id || !FLAG_ID.test(id)) fail(404, "not_found", "There is no such flag.");
    const result = await moderation().hold(id!, by);
    if (!result.ok) fail(result.error === "not_found" ? 404 : 409, result.error, result.error === "not_found" ? "There is no such flag." : result.error === "not_open" ? "This flag is already closed." : "This artifact is not active, so it cannot be held.");
    send(ctx.res, 200, { ok: true, held: result.ok && result.held });
  }
  return [
    route<Ctx>("POST", MODERATION_ROUTES.hold, async (ctx, { id }) => {
      const who = await checks.admin(ctx, false);
      await hold(ctx, id, who.accountId);
    }),
    route<Ctx>("POST", MODERATION_ROUTES.internalHold, async (ctx, { id }) => {
      checks.internal(ctx);
      await hold(ctx, id, "cli");
    }),
    route<Ctx>("GET", MODERATION_ROUTES.flags, async ctx => {
      await checks.admin(ctx, true);
      send(ctx.res, 200, { flags: await moderation().flags(listQuery(ctx)) });
    }),
    route<Ctx>("POST", MODERATION_ROUTES.clear, async (ctx, { id }) => {
      const who = await checks.admin(ctx, false);
      await clear(ctx, id, who.accountId);
    }),
    route<Ctx>("GET", MODERATION_ROUTES.internalHealth, async ctx => {
      checks.internal(ctx);
      const answer = deps.moderation ? await deps.moderation.health(checks.database) : { ok: true, problems: [], scanning: false };
      send(ctx.res, 200, answer);
    }),
    route<Ctx>("GET", MODERATION_ROUTES.internalFlags, async ctx => {
      checks.internal(ctx);
      send(ctx.res, 200, { flags: await moderation().flags(listQuery(ctx)) });
    }),
    route<Ctx>("POST", MODERATION_ROUTES.internalClear, async (ctx, { id }) => {
      checks.internal(ctx);
      await clear(ctx, id, "cli");
    }),
    route<Ctx>("POST", MODERATION_ROUTES.internalBackfill, async ctx => {
      checks.internal(ctx);
      const body = await ctx.body(4 * 1024);
      const after = typeof body.after === "string" && /^[a-z0-9]{0,22}$/.test(body.after) ? body.after : "";
      const limit = Number.isInteger(body.limit) ? body.limit as number : 500;
      send(ctx.res, 200, await moderation().backfill(after, limit));
    }),
    route<Ctx>("POST", MODERATION_ROUTES.internalRescan, async (ctx, { id }) => {
      checks.internal(ctx);
      if (!id || !/^a[a-z0-9]{21}$/.test(id)) fail(404, "not_found", "There is no such artifact.");
      const body = await ctx.body(1024);
      await moderation().rescan(id!, { force: body.force === true, hold: body.hold === true });
      send(ctx.res, 200, { ok: true });
    }),
  ];
}
