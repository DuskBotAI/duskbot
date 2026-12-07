import type { VisibleSet } from "../bot-visibility.ts";
import type { Coordinator, LiveHandoffEdge } from "../coordinator.ts";
import type { RequestAuth } from "../request-auth.ts";
import type { Store } from "../store.ts";
import { PASS, type RouteHandler } from "./table.ts";

export function createTeamMapRoutes({ store, coordinator, lastRowAt, visibility }: {
  store: Pick<Store, "bots" | "groups">;
  coordinator: Pick<Coordinator, "liveEdges">;
  lastRowAt(threadId: string): number | null | undefined;
  visibility(auth: RequestAuth): VisibleSet;
}): RouteHandler {
  return async ({ method, path, auth, res, json }) => {
    if (method !== "GET" || path !== "/api/team-map") return PASS;
    const visible = visibility(auth);
    const mapped = new Set(store.bots.filter((bot) => !bot.hidden && visible.bot(bot.id)).map((bot) => bot.id));
    const collaborations = store.groups
      .filter((group) => group.dm === true && group.memberIds.length === 2 && group.memberIds.every((id) => mapped.has(id)))
      .map((group) => ({
        groupId: group.id,
        botIds: [group.memberIds[0]!, group.memberIds[1]!] as [string, string],
        lastAt: lastRowAt(group.threadId) ?? group.createdAt,
      }))
      .sort((a, b) => b.lastAt - a.lastAt);
    const handoffs = coordinator.liveEdges().filter((edge) =>
      mapped.has(edge.sourceBotId) && mapped.has(edge.targetBotId)
      && visible.thread(edge.threadId) && (!edge.groupId || visible.group(edge.groupId)));
    const links = (state: LiveHandoffEdge["state"]) =>
      handoffs.flatMap(({ state: edgeState, ...link }) => edgeState === state ? [link] : []);
    return json(res, 200, { collaborations, queued: links("queued"), running: links("running"), waiting: links("waiting") });
  };
}
