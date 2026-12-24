import type { GroupDefaultResponder } from "../shared/wire.ts";

/** The room-shaping part of a change (who is in it, who answers, its bulletin) that waits for the room's turns to end. */
export interface QueuedRoomChange {
  memberIds?: string[];
  defaultResponder?: GroupDefaultResponder;
  bulletin?: string;
  at: number;
  byBotId?: string;
}

export const ROOM_SHAPING_KEYS = ["memberIds", "defaultResponder", "bulletin"] as const;
export type RoomShapingPatch = Partial<Pick<QueuedRoomChange, (typeof ROOM_SHAPING_KEYS)[number]>>;
export const ROOM_CHANGE_DRAIN_MS = 3_000;
export const ROOM_CHANGE_DROPPED_LINE = "A room change asked while the room was busy was not made: it no longer fits the room";

/** A later ask overrides the same field of an earlier one; fields it does not name stay queued. A Chief's change is checked
 * again when it applies; once the person has asked for one too, the whole change is theirs. */
export function mergeRoomChange(previous: QueuedRoomChange | undefined, next: RoomShapingPatch, at: number, byBotId?: string): QueuedRoomChange {
  const merged: QueuedRoomChange = { ...previous, at: previous?.at ?? at };
  for (const key of ROOM_SHAPING_KEYS) if (next[key] !== undefined) Object.assign(merged, { [key]: next[key] });
  if (byBotId && (!previous || previous.byBotId)) merged.byBotId = byBotId;
  else delete merged.byBotId;
  return merged;
}

export function shapingPart(patch: object): RoomShapingPatch {
  const part: Record<string, unknown> = {};
  for (const key of ROOM_SHAPING_KEYS) if ((patch as Record<string, unknown>)[key] !== undefined) part[key] = (patch as Record<string, unknown>)[key];
  return part as RoomShapingPatch;
}

interface QueuedRoom { id: string; threadId: string; queuedChange?: QueuedRoomChange }

export interface RoomChangeQueueDeps {
  rooms(): QueuedRoom[];
  /** Null when nothing in the room is running, lined up or waiting on a card. */
  busy(groupId: string): string | null;
  /** Applies a change the room is now free for, validating it again against the room as it is now; throws when it no longer fits. */
  apply(groupId: string, change: RoomShapingPatch): void;
  store(groupId: string, change: QueuedRoomChange | undefined): void;
  /** Whether the Chief that asked may still manage rooms. */
  stillManages(botId: string): boolean;
  /** One room line the person reads; the cause goes to `log`. */
  note(threadId: string, line: string): void;
  log(event: "room.change.queued" | "room.change.dropped", data: Record<string, string>): void;
  now?(): number;
}

export function createRoomChangeQueue(deps: RoomChangeQueueDeps) {
  let timer: NodeJS.Timeout | null = null;
  const pending = (): boolean => deps.rooms().some((room) => room.queuedChange !== undefined);
  const drain = (): number => {
    let applied = 0;
    for (const room of deps.rooms()) {
      const change = room.queuedChange;
      if (!change || deps.busy(room.id)) continue;
      deps.store(room.id, undefined);
      try {
        if (change.byBotId && !deps.stillManages(change.byBotId)) throw new Error("the Chief that asked for it no longer manages rooms");
        deps.apply(room.id, shapingPart(change));
        applied += 1;
      } catch (error) {
        console.warn(`[rooms] a queued change to ${room.id} was not made: ${error instanceof Error ? error.message : String(error)}`);
        deps.log("room.change.dropped", { group: room.id, fields: Object.keys(shapingPart(change)).join(",") });
        deps.note(room.threadId, ROOM_CHANGE_DROPPED_LINE);
      }
    }
    return applied;
  };
  /** Turn ends drain at once; an answered card or a stopped turn is caught by the next tick, until nothing waits. */
  const drainSoon = (): void => {
    setImmediate(drain);
    if (timer) return;
    timer = setInterval(() => {
      drain();
      if (!pending() && timer) { clearInterval(timer); timer = null; }
    }, ROOM_CHANGE_DRAIN_MS);
    timer.unref();
  };
  return {
    pending,
    drain,
    drainSoon,
    /** Takes the members, responder and bulletin out of `patch`: queued on the room while it is `busy`, else applied with the
     * rest, clearing an older queued ask for the same fields. Returns `busy` when something was queued. */
    hold(room: QueuedRoom, patch: Record<string, unknown>, busy: string | null, byBotId?: string): string | null {
      const shaping = shapingPart(patch);
      if (!Object.keys(shaping).length) return null;
      if (busy) {
        for (const key of ROOM_SHAPING_KEYS) delete patch[key];
        patch.queuedChange = mergeRoomChange(room.queuedChange, shaping, deps.now?.() ?? Date.now(), byBotId);
        deps.log("room.change.queued", { group: room.id, fields: Object.keys(shaping).join(","), ...(byBotId ? { by: byBotId } : {}) });
        drainSoon();
        return busy;
      }
      if (room.queuedChange) {
        const rest = Object.fromEntries(Object.entries(room.queuedChange).filter(([key]) => !(key in shaping)));
        patch.queuedChange = Object.keys(shapingPart(rest)).length ? { ...rest, at: room.queuedChange.at } : undefined;
      }
      return null;
    },
  };
}
