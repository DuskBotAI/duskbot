import type { GroupDefaultResponder } from "../shared/wire.ts";

/** manage_room set_responder's word for who answers the person's messages in a room. */
export const ROOM_RESPONDER_WORDS = ["everyone", "mentions", "auto"] as const;

/** How a Chief's "auto" can route: the room-routing decider, else the quick model of the Chief's own engine. */
export interface AutoRouting { decider: boolean; quickModel: boolean; fallbackBotId: string }

export function roomResponderFromTool(value: string | undefined, memberIds: readonly string[], auto: AutoRouting):
  { responder: GroupDefaultResponder } | { error: string } {
  const word = value?.trim();
  if (!word) return { error: "set_responder requires responder: everyone, mentions, auto, or one member's bot id from list_rooms" };
  if (word === "everyone") return { responder: { kind: "everyone" } };
  if (word === "mentions") return { responder: { kind: "mentions" } };
  if (word === "auto") {
    const fallback = memberIds.includes(auto.fallbackBotId) ? { fallbackBotId: auto.fallbackBotId } : {};
    if (auto.decider) return { responder: { kind: "auto", ...fallback } };
    if (auto.quickModel && fallback.fallbackBotId) return { responder: { kind: "auto", by: "dusk", ...fallback } };
    return { error: "auto needs a model to pick who answers, and neither room routing nor your own engine offers one here; pick everyone, mentions or one member" };
  }
  if (memberIds.includes(word)) return { responder: { kind: "member", botId: word } };
  return { error: "responder must be everyone, mentions, auto, or the bot id of one of this room's members" };
}

/** manage_room move_section: an existing sidebar section by name (any case), or General for none. */
export function roomSectionFromTool(value: string | undefined, sections: readonly string[]): { section: string | undefined } | { error: string } {
  const wanted = value?.trim();
  if (wanted === undefined) return { error: "move_section requires section: the name of an existing sidebar section from list_team_setup, or General" };
  if (!wanted || wanted.toLowerCase() === "general") return { section: undefined };
  const found = sections.find((name) => name === wanted) ?? sections.find((name) => name.toLowerCase() === wanted.toLowerCase());
  return found ? { section: found } : { error: `there is no sidebar section named "${wanted.slice(0, 60)}": use one from list_team_setup, or General; a new section is made with propose_team_setup` };
}

export function roomResponderLine(responder: GroupDefaultResponder, name: (botId: string) => string): string {
  switch (responder.kind) {
    case "everyone": return "every member answers the person's messages";
    case "mentions": return "only the members a message @mentions answer";
    case "auto": return "dusk bot picks who answers each message";
    case "member": return `${name(responder.botId)} answers the person's messages`;
  }
}
