import { ARTIFACT_LIMITS, ARTIFACT_ROUTES as R } from "../../../../shared/artifacts.ts";
import { exportFile, type ExportFormat } from "../artifacts/routes.ts";
import type { Ctx, Deps } from "../context.ts";
import { fail, route, send, type Route } from "../http.ts";

const BODY_MAX = ARTIFACT_LIMITS.appSourceBytes + 64 * 1024;

/**
 * The harness's routes, for bots acting for the account their token names. Security: a bot never changes membership
 * or trash, and changes sharing only through botShare (see service.botSetShare); these routes read only the bearer
 * token and send no CORS headers.
 */
export function botRoutes(deps: Deps): Route<Ctx>[] {
  const { service } = deps;
  return [
    route<Ctx>("POST", R.botCreate, async ctx => {
      const viewer = await ctx.bot();
      const body = await ctx.body(BODY_MAX);
      if (typeof body.content !== "string") fail(400, "invalid", "Send the content.");
      const { record, version, role } = await service.create(viewer, body);
      send(ctx.res, 201, { artifact: await service.meta(record, role, null), version: version.n });
    }),
    route<Ctx>("PUT", R.botOne, async (ctx, { id }) => {
      const viewer = await ctx.bot();
      const body = await ctx.body(BODY_MAX);
      const { record, version, role, member } = await service.save(id!, viewer, body);
      send(ctx.res, 200, { artifact: await service.meta(record, role, member), version: version ? version.n : record.head });
    }),
    route<Ctx>("PUT", R.botShare, async (ctx, { id }) => {
      const viewer = await ctx.bot();
      const record = await service.botSetShare(id!, viewer, await ctx.body());
      send(ctx.res, 200, { artifact: await service.meta(record, "owner", null), share: record.share });
    }),
    route<Ctx>("GET", R.botCreate, async ctx => {
      const viewer = await ctx.bot();
      // security: only this account's own artifacts; shared ones a bot reads when the person hands it the link
      send(ctx.res, 200, await service.list(viewer, { tab: "mine", cursor: ctx.url.searchParams.get("cursor"), limit: 50 }));
    }),
    route<Ctx>("GET", R.botOne, async (ctx, { id }) => {
      const viewer = await ctx.bot();
      const { record, role, member } = await service.open(id!, viewer);
      const { version, content } = await service.contentOf(record, service.viewVersion(record, role), service.writerOf(viewer, role));
      const answer: Record<string, unknown> = { artifact: await service.meta(record, role, member), version, content };
      const format = ctx.url.searchParams.get("export");
      if (format) {
        if (!["md", "html", "docx"].includes(format)) fail(400, "invalid", "export is md, html or docx.");
        if (!deps.limiter.hit("exports", viewer.accountId!)) fail(429, "rate_limited", "Too many downloads. Try again in a little while.");
        const file = await exportFile(deps, record, format as ExportFormat, service.viewVersion(record, role));
        answer.file = { name: file.name, mime: file.mime, data: file.body.toString("base64") };
      }
      send(ctx.res, 200, answer);
    }),
  ];
}
