import { ARTIFACT_LIMITS, ARTIFACT_ROUTES as R, type Role } from "../../../../shared/artifacts.ts";
import type { Ctx, Deps } from "../context.ts";
import type { ArtifactRecord } from "../db/types.ts";
import { pmToDocx } from "../export/docx.ts";
import { standaloneHtml } from "../export/html.ts";
import { fail, route, send, sendBytes, type Route } from "../http.ts";
import type { Viewer } from "./service.ts";

const BODY_MAX = ARTIFACT_LIMITS.appSourceBytes + 64 * 1024;

export function fileName(title: string, ext: string): string {
  // oxlint-disable-next-line no-control-regex -- control characters are what this strips
  const base = title.replace(/[\u0000-\u001f\u007f"\\/:*?<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "artifact";
  return `${base}.${ext}`;
}

function disposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

const intParam = (value: string | null | undefined, name: string): number | undefined => {
  if (value === null || value === undefined || value === "") return undefined;
  if (!/^\d{1,9}$/.test(value)) return fail(400, "invalid", `${name} must be a number.`);
  return Number(value);
};

export type ExportFormat = "html" | "md" | "docx";
export async function exportFile(deps: Deps, record: ArtifactRecord, format: ExportFormat, n?: number): Promise<{ name: string; mime: string; body: Buffer }> {
  const { content, pm } = await deps.service.contentOf(record, n);
  if (record.kind === "app") {
    if (format !== "html") fail(400, "invalid", "Apps download as HTML.");
    let html: string;
    try { html = standaloneHtml({ format: record.format as "html" | "jsx", source: content, title: record.title }); } catch { return fail(422, "invalid_source", "This version has an error, so it cannot be downloaded. Fix it and save again."); }
    return { name: fileName(record.title, "html"), mime: "text/html; charset=utf-8", body: Buffer.from(html) };
  }
  if (format === "md") return { name: fileName(record.title, "md"), mime: "text/markdown; charset=utf-8", body: Buffer.from(content) };
  if (format === "docx") return { name: fileName(record.title, "docx"), mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", body: pmToDocx(pm!, record.title) };
  return fail(400, "invalid", "Docs download as md or docx; PDF comes from print.");
}

export function artifactRoutes(deps: Deps): Route<Ctx>[] {
  const { service } = deps;
  const viewerInfo = (viewer: Viewer, record: ArtifactRecord, role: Role) => ({ id: viewer.accountId ? service.pseudonym(viewer.accountId, record._id) : null, role });
  /** the web app gets each version as its ArtifactVersionMeta; the bot routes keep the number */
  const versionOf = async (record: ArtifactRecord, n: number, named: boolean) => {
    const version = n > 0 ? await deps.repo.getVersion(record._id, n) : null;
    return version ? service.versionMeta(version, record, named) : null;
  };

  return [
    route<Ctx>("GET", R.list, async ctx => {
      const viewer = await ctx.viewer();
      const limit = intParam(ctx.url.searchParams.get("limit"), "limit");
      send(ctx.res, 200, await service.list(viewer, { tab: ctx.url.searchParams.get("tab"), cursor: ctx.url.searchParams.get("cursor"), q: ctx.url.searchParams.get("q"), limit }));
    }),
    route<Ctx>("POST", R.list, async ctx => {
      const { viewer } = await ctx.mutation();
      const body = await ctx.body(BODY_MAX);
      const { record, version, role } = await service.create(viewer, body);
      send(ctx.res, 201, { artifact: await service.meta(record, role, null), version: await versionOf(record, version.n, true) });
    }),
    route<Ctx>("GET", R.one, async (ctx, { id }) => {
      const viewer = await ctx.viewer();
      const { record, role, member } = await service.open(id!, viewer);
      const { version, content, pm } = await service.contentOf(record, service.viewVersion(record, role), service.writerOf(viewer, role));
      send(ctx.res, 200, { artifact: await service.meta(record, role, member), version: await versionOf(record, version, role === "owner" || !!member), content, ...(pm ? { pm } : {}), viewer: viewerInfo(viewer, record, role) });
    }),
    route<Ctx>("PATCH", R.one, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const body = await ctx.body();
      let record: ArtifactRecord | null = null;
      if (body.trashed === false) record = await service.untrash(id!, viewer);
      else if (body.trashed === true) record = await service.trash(id!, viewer);
      if (body.title !== undefined) record = await service.rename(id!, viewer, body.title);
      if (body.trashed === undefined && body.title === undefined) fail(400, "invalid", "Send a title, or trashed true or false.");
      const { role, member } = await service.roleOf(record!, viewer);
      send(ctx.res, 200, { artifact: await service.meta(record!, role, member) });
    }),
    route<Ctx>("DELETE", R.one, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const record = await service.trash(id!, viewer);
      send(ctx.res, 200, record ? { artifact: await service.meta(record, "owner", null) } : { purged: true });
    }),
    route<Ctx>("GET", R.versions, async (ctx, { id }) => {
      const viewer = await ctx.viewer();
      send(ctx.res, 200, await service.versions(id!, viewer, { before: intParam(ctx.url.searchParams.get("before"), "before"), limit: intParam(ctx.url.searchParams.get("limit"), "limit"),
        all: ctx.url.searchParams.get("all") === "1" }));
    }),
    route<Ctx>("POST", R.versions, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const body = await ctx.body(BODY_MAX);
      if (body.content === undefined) fail(400, "invalid", "Send the content to save.");
      const { record, version, role, member } = await service.save(id!, viewer, body);
      send(ctx.res, 201, { artifact: await service.meta(record, role, member), version: await versionOf(record, version!.n, true) });
    }),
    route<Ctx>("GET", R.version, async (ctx, { id, n }) => {
      const viewer = await ctx.viewer();
      const { record, role, member } = await service.open(id!, viewer);
      const number = intParam(n, "version")!;
      const shown = await service.shownVersion(record, role);
      if (shown !== null && shown !== number) fail(404, "not_found", "That version does not exist.");
      const version = await deps.repo.getVersion(record._id, number);
      if (!version) fail(404, "not_found", "That version does not exist.");
      const { content, pm } = await service.contentOf(record, number);
      send(ctx.res, 200, { version: await service.versionMeta(version!, record, role === "owner" || !!member), content, ...(pm ? { pm } : {}) });
    }),
    route<Ctx>("POST", R.restore, async (ctx, { id, n }) => {
      const { viewer } = await ctx.mutation();
      const { record, version, role, member } = await service.restore(id!, viewer, intParam(n, "version")!);
      send(ctx.res, 201, { artifact: await service.meta(record, role, member), version: await versionOf(record, version.n, true) });
    }),
    route<Ctx>("POST", R.snapshot, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const body = await ctx.body();
      const { record, version } = await service.snapshot(id!, viewer, body);
      send(ctx.res, 201, { version: await service.versionMeta(version, record, true) });
    }),
    route<Ctx>("POST", R.liveToken, async (ctx, { id }) => {
      const viewer = await ctx.sameSite();
      const { record, role } = await service.open(id!, viewer);
      if (!deps.limiter.hit("liveTokens", viewer.accountId ?? viewer.ipHash)) fail(429, "rate_limited", "Too many requests. Try again in a little while.");
      const liveRole = record.state === "active" ? role : "viewer";
      const account = viewer.accountId ? (await ctx.signedIn())?.account ?? null : null;
      // someone not signed in names themselves only where they may write through the link; the token carries it as a
      // guest's picked name, never as an account
      const body = !viewer.accountId && record.kind === "doc" && (await service.liveAccess(record, viewer)).linkEdit ? await ctx.body(2048) : {};
      const { token, expiresAt } = deps.liveTokens.mint({ artifactId: record._id, accountId: viewer.accountId, role: liveRole as Exclude<Role, "none">,
        ...(account ? { name: account.name, ...(account.avatarUrl ? { avatarUrl: account.avatarUrl } : {}) } : {}),
        ...(!viewer.accountId && typeof body.name === "string" ? { guest: { name: body.name, ...(typeof body.color === "string" ? { color: body.color } : {}) } } : {}) });
      send(ctx.res, 200, { token, expiresAt, role: liveRole, name: account?.name ?? null, user: viewer.accountId ? service.pseudonym(viewer.accountId, record._id) : null });
    }),
    route<Ctx>("GET", R.exportFile, async (ctx, { id }) => {
      const viewer = await ctx.viewer();
      const { record, role } = await service.open(id!, viewer);
      if (!deps.limiter.hit("exports", viewer.accountId ?? viewer.ipHash)) fail(429, "rate_limited", "Too many downloads. Try again in a little while.");
      const format = (ctx.url.searchParams.get("as") ?? ctx.url.searchParams.get("format") ?? (record.kind === "app" ? "html" : "md")) as ExportFormat;
      // anyone below editor downloads only the version they see; ?n= picks from the history only for editors
      const shown = await service.shownVersion(record, role);
      const n = shown !== null ? shown : intParam(ctx.url.searchParams.get("n") ?? ctx.url.searchParams.get("version"), "version");
      const file = await exportFile(deps, record, format, n);
      sendBytes(ctx.res, 200, file.body, { "content-type": file.mime, "content-disposition": disposition(file.name), "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox" });
    }),
    route<Ctx>("POST", R.view, async (ctx, { id }) => {
      const viewer = await ctx.sameSite();
      await service.view(id!, viewer);
      send(ctx.res, 200, { ok: true });
    }),
  ];
}
