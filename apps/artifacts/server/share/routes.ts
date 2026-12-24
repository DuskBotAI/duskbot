import { ARTIFACT_ROUTES as R, type ArtifactInviteResult, type ArtifactLookupResult, type ArtifactSignupInviteResult } from "../../../../shared/artifacts.ts";
import type { Ctx, Deps } from "../context.ts";
import { route, send, type Route } from "../http.ts";

/** Sharing and membership: the owner only, and only a person signed in on the web. Sharing reaches dusk bot accounts;
 * an address without one gets the sign-up invite, and its place is matched at sign-in. */
export function shareRoutes(deps: Deps): Route<Ctx>[] {
  const { service } = deps;
  return [
    route<Ctx>("PUT", R.share, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const record = await service.setShare(id!, viewer, await ctx.body());
      send(ctx.res, 200, { artifact: await service.meta(record, "owner", null), share: record.share });
    }),
    route<Ctx>("GET", R.members, async (ctx, { id }) => {
      const viewer = await ctx.viewer();
      send(ctx.res, 200, { members: await service.members(id!, viewer) });
    }),
    route<Ctx>("POST", R.members, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const result = await service.invite(id!, viewer, await ctx.body());
      if (result.status === "not_a_user") return send(ctx.res, 200, result satisfies ArtifactInviteResult);
      const members = await service.members(id!, viewer);
      send(ctx.res, 201, { status: "added", member: members.find(item => item.email === result.member.email)!, members } satisfies ArtifactInviteResult);
    }),
    route<Ctx>("POST", R.memberLookup, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      send(ctx.res, 200, await service.lookup(id!, viewer, await ctx.body()) satisfies ArtifactLookupResult);
    }),
    route<Ctx>("POST", R.signupInvite, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const result = await service.signupInvite(id!, viewer, await ctx.body());
      const members = await service.members(id!, viewer);
      const member = members.find(item => item.email === result.member.email)!;
      send(ctx.res, 201, (result.status === "invited" ? { status: "invited", mailed: result.mailed, member, members } : { status: "added", member, members }) satisfies ArtifactSignupInviteResult);
    }),
    route<Ctx>("PATCH", R.member, async (ctx, { id, memberId }) => {
      const { viewer } = await ctx.mutation();
      const body = await ctx.body();
      await service.changeRole(id!, viewer, memberId!, body.role);
      const members = await service.members(id!, viewer);
      send(ctx.res, 200, { member: members.find(item => item.email === memberId!.toLowerCase()), members });
    }),
    route<Ctx>("GET", R.invites, async ctx => {
      const viewer = await ctx.viewer();
      send(ctx.res, 200, { invites: await service.pendingInvites(viewer) });
    }),
    route<Ctx>("POST", R.inviteAccept, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      const { record, role, member } = await service.acceptInvite(id!, viewer);
      send(ctx.res, 200, { artifact: await service.meta(record, role, member) });
    }),
    route<Ctx>("POST", R.inviteDecline, async (ctx, { id }) => {
      const { viewer } = await ctx.mutation();
      await service.declineInvite(id!, viewer);
      send(ctx.res, 200, { ok: true });
    }),
    route<Ctx>("DELETE", R.member, async (ctx, { id, memberId }) => {
      const { viewer } = await ctx.mutation();
      await service.removeMember(id!, viewer, memberId!);
      send(ctx.res, 200, { ok: true });
    }),
  ];
}
