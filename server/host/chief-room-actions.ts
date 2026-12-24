import { redactSecretsInText } from "../redact.ts";
import { roomChangeQueuedNote } from "../room-busy.ts";
import { roomResponderFromTool, roomResponderLine, roomSectionFromTool, type AutoRouting } from "../room-responder-tool.ts";
import type { GroupRecord } from "../store.ts";

export type ChiefRoomAction = "add_members" | "remove_members" | "set_members" | "rename" | "set_bulletin" | "set_responder" | "set_description" | "move_section";
export interface ChiefRoomAsk { action: ChiefRoomAction; memberIds?: string[]; name?: string; bulletin?: string; responder?: string; description?: string; section?: string }
type Answer = { status: number; body: Record<string, unknown> };
const refuse = (status: number, error: string): Answer => ({ status, body: { error } });

/** manage_room's change for one room as a channel patch, or the refusal; members build on a roster still queued. */
export function chiefRoomPatch(ask: ChiefRoomAsk, room: GroupRecord, ctx: {
  chiefId: string; reachable: (id: string) => boolean; sections: readonly string[]; auto: AutoRouting;
}): { patch: Record<string, unknown> } | Answer {
  const { action, memberIds, name, bulletin, responder, description, section } = ask;
  if (section !== undefined && action !== "move_section") return refuse(400, "section goes with action move_section only");
  if (action === "rename") return name === undefined ? refuse(400, "rename requires a name") : { patch: { name: redactSecretsInText(name) } };
  if (action === "set_bulletin") {
    return bulletin === undefined ? refuse(400, "set_bulletin requires bulletin text; use an empty string to clear it") : { patch: { bulletin: redactSecretsInText(bulletin) } };
  }
  if (action === "set_description") {
    return description === undefined ? refuse(400, "set_description requires description: one line, at most 120 characters; an empty string clears it")
      : { patch: { description: redactSecretsInText(description) } };
  }
  const roster = room.queuedChange?.memberIds ?? room.memberIds;
  if (action === "set_responder") {
    const picked = roomResponderFromTool(responder, roster, ctx.auto);
    return "error" in picked ? refuse(400, picked.error) : { patch: { defaultResponder: picked.responder } };
  }
  if (action === "move_section") {
    const moved = roomSectionFromTool(section, ctx.sections);
    return "error" in moved ? refuse(400, moved.error) : { patch: { section: moved.section ?? null } };
  }
  if (!memberIds || memberIds.some((id) => !ctx.reachable(id))) return refuse(403, "memberIds must name only yourself or active bots you can reach (list_bots)");
  const next = action === "add_members" ? [...new Set([...roster, ...memberIds])]
    : action === "remove_members" ? roster.filter((id) => !memberIds.includes(id)) : memberIds;
  if (!next.includes(ctx.chiefId) || !next.every(ctx.reachable)) return refuse(403, "keep yourself in the room; only the user can remove its managing Chief");
  return { patch: { memberIds: next } };
}

export function chiefRoomAnswer(action: ChiefRoomAction, updated: GroupRecord, queued: string | null, name: (botId: string) => string): Answer {
  const counts = { ok: true, memberIds: updated.memberIds, memberCount: updated.memberIds.length };
  if (queued) return { status: 202, body: { ...counts, queued: true, message: roomChangeQueuedNote(queued) } };
  const detail = action === "set_responder" ? `: ${roomResponderLine(updated.defaultResponder, name)}`
    : action === "move_section" ? `: it is now under ${updated.section || "General"} in the sidebar` : "";
  return { status: 200, body: { ...counts, message: `Updated room “${updated.name}”${detail}.` } };
}
