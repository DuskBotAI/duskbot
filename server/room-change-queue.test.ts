import { describe, expect, it } from "vitest";

import { createRoomChangeQueue, mergeRoomChange, ROOM_CHANGE_DROPPED_LINE, type QueuedRoomChange } from "./room-change-queue.ts";

function fixture() {
  const rooms: Array<{ id: string; threadId: string; queuedChange?: QueuedRoomChange; bulletin: string; memberIds: string[]; name: string }> = [
    { id: "r1", threadId: "t1", bulletin: "old", memberIds: ["a", "b"], name: "One" },
    { id: "r2", threadId: "t2", bulletin: "old", memberIds: ["a"], name: "Two" },
  ];
  const busy = new Map<string, string>();
  const notes: string[] = [];
  const managers = new Set(["chief"]);
  const queue = createRoomChangeQueue({
    rooms: () => rooms,
    busy: (id) => busy.get(id) ?? null,
    apply: (id, change) => {
      const room = rooms.find((one) => one.id === id)!;
      if (change.memberIds?.length === 0) throw new Error("a room needs a member");
      if (change.bulletin !== undefined) room.bulletin = change.bulletin;
      if (change.memberIds) room.memberIds = change.memberIds;
    },
    store: (id, change) => {
      const room = rooms.find((one) => one.id === id)!;
      if (change) room.queuedChange = change;
      else delete room.queuedChange;
    },
    stillManages: (botId) => managers.has(botId),
    note: (threadId, line) => { notes.push(`${threadId}: ${line}`); },
    log: () => {},
    now: () => 7,
  });
  /** What a channel update does with a patch: hold, then write what is left. */
  const ask = (id: string, patch: Record<string, unknown>, byBotId?: string) => {
    const room = rooms.find((one) => one.id === id)!;
    const queued = queue.hold(room, patch, busy.get(id) ?? null, byBotId);
    if ("queuedChange" in patch) {
      if (patch.queuedChange) room.queuedChange = patch.queuedChange as QueuedRoomChange;
      else delete room.queuedChange;
      delete patch.queuedChange;
    }
    Object.assign(room, patch);
    return queued;
  };
  return { rooms, busy, notes, managers, queue, ask };
}

describe("room changes asked while a room works", () => {
  it("applies what does not shape the room now, holds the rest while busy, and applies it once free", () => {
    const { rooms, busy, queue, ask } = fixture();
    busy.set("r1", "Ada is answering in this room right now");
    expect(ask("r1", { bulletin: "new", name: "Renamed" })).toBe("Ada is answering in this room right now");
    expect(rooms[0]).toMatchObject({ name: "Renamed", bulletin: "old", queuedChange: { bulletin: "new", at: 7 } });
    expect(queue.drain()).toBe(0);
    busy.delete("r1");
    expect(queue.drain()).toBe(1);
    expect(rooms[0]!.bulletin).toBe("new");
    expect(rooms[0]!.queuedChange).toBeUndefined();
    expect(queue.pending()).toBe(false);
  });

  it("lets a change made on a free room win over an older ask for the same field", () => {
    const { rooms, busy, ask } = fixture();
    busy.set("r1", "busy");
    ask("r1", { bulletin: "queued", memberIds: ["a"] });
    busy.delete("r1");
    expect(ask("r1", { bulletin: "now" })).toBeNull();
    expect(rooms[0]).toMatchObject({ bulletin: "now", queuedChange: { memberIds: ["a"] } });
    expect(rooms[0]!.queuedChange).not.toHaveProperty("bulletin");
  });

  it("merges later asks field by field, keeping when it was first asked", () => {
    const first = mergeRoomChange(undefined, { bulletin: "one", memberIds: ["a"] }, 5, "chief");
    const second = mergeRoomChange(first, { bulletin: "two" }, 9);
    expect(second).toEqual({ bulletin: "two", memberIds: ["a"], at: 5 });
    expect(mergeRoomChange(first, { bulletin: "three" }, 9, "deputy")).toMatchObject({ byBotId: "deputy" });
    expect(mergeRoomChange(second, { bulletin: "four" }, 9, "chief")).not.toHaveProperty("byBotId");
  });

  it("drops a change that no longer fits or whose Chief was demoted, says so once, and leaves other rooms going", () => {
    const { rooms, busy, notes, managers, queue, ask } = fixture();
    busy.set("r1", "busy");
    busy.set("r2", "busy");
    ask("r1", { memberIds: [] });
    ask("r2", { bulletin: "from a Chief" }, "chief");
    managers.delete("chief");
    busy.clear();
    expect(queue.drain()).toBe(0);
    expect(notes).toEqual([`t1: ${ROOM_CHANGE_DROPPED_LINE}`, `t2: ${ROOM_CHANGE_DROPPED_LINE}`]);
    expect(rooms[0]).toMatchObject({ memberIds: ["a", "b"] });
    expect(rooms[1]).toMatchObject({ bulletin: "old" });
    expect(rooms.every((room) => room.queuedChange === undefined)).toBe(true);
    expect(queue.drain()).toBe(0);
    expect(notes).toHaveLength(2);
  });
});
