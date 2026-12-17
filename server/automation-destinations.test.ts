import { describe, expect, it } from "vitest";

import { createAutomationDestinations, type AutomationDestinationDeps } from "./automation-destinations.ts";
import { CLOUD_OUTSIDE_KEY } from "./cloud-sharing.ts";
import type { Routine, RoutineRun } from "./routines.ts";

function world(writer: string) {
  const tasks = new Map<string, { threadId: string; title: string; createdAt: number; updatedAt?: number; archivedAt?: number; background?: true }>([
    ["person-chat", { threadId: "person-chat", title: "Person", createdAt: 1 }], ["hook-chat", { threadId: "hook-chat", title: "Hook · Results", createdAt: 2 }],
    ["guest-chat", { threadId: "guest-chat", title: "Guest", createdAt: 3, updatedAt: 30 }], ["guest-older", { threadId: "guest-older", title: "Older", createdAt: 4, updatedAt: 10 }],
    ["guest-apart", { threadId: "guest-apart", title: "Apart", createdAt: 5, updatedAt: 99, background: true }]]);
  const starters: Record<string, string> = { "guest-chat": "p_someone", "guest-older": "p_someone", "guest-apart": "p_someone" };
  const store = {
    bot: () => ({ id: "bot" }),
    tasks: () => [...tasks.values()],
    taskByThread: (_botId: string, threadId: string) => tasks.get(threadId),
  } as unknown as AutomationDestinationDeps["store"];
  const destinations = createAutomationDestinations({ store, mainThread: () => "main",
    cloud: { owner: "owner", opener: () => writer, ownersChat: (threadId) => !threadId.startsWith("guest"), starter: (threadId) => starters[threadId] } });
  return { destinations, tasks };
}
const routine = { id: "r", name: "Daily", botId: "bot", resultsThreadId: "person-chat" } as Routine;

describe("where an automation reports on a Cloud", () => {
  it("keeps the chat a person's routine chose", () => {
    expect(world("p_someone").destinations.routine(routine, false)).toEqual({ threadId: "person-chat" });
  });

  it("makes no chat for a routine outside work wrote: it keeps its result to itself", () => {
    const w = world(CLOUD_OUTSIDE_KEY);
    expect(w.destinations.routine(routine, false)).toBeUndefined();
    expect(w.tasks.size).toBe(5);
  });

  it("names an event's own chat from an older version, never a person's or the chat a wait reports to", () => {
    const { destinations } = world("owner");
    expect(destinations.eventChat({ botId: "bot", routineName: "Hook", resultsThreadId: "hook-chat" })).toBe("hook-chat");
    expect(destinations.eventChat({ botId: "bot", routineName: "Hook", resultsThreadId: "person-chat" })).toBeUndefined();
    expect(destinations.eventChat({ botId: "bot", routineName: "Hook", resultsThreadId: "hook-chat", eventSource: "wait" })).toBeUndefined();
  });

  it("makes no chat for an outside event's run: it keeps its result in its own hidden conversation", () => {
    const w = world("owner");
    expect(w.destinations.event({ webhookId: "w", webhookName: "Hook", botId: "bot" })).toBeUndefined();
    expect(w.tasks.size).toBe(5);
  });
});

function home(tasks: Array<{ threadId: string; title: string; archivedAt?: number; routineRunId?: string }>, team = false) {
  const byThread = new Map(tasks.map((task) => [task.threadId, task]));
  const store = {
    bot: (id: string) => (id === "bot" ? { id: "bot" } : { id }),
    taskByThread: (botId: string, threadId: string) => (botId === "bot" ? byThread.get(threadId) : undefined),
    groupByThread: () => undefined,
  } as unknown as AutomationDestinationDeps["store"];
  return createAutomationDestinations({ store, mainThread: () => "last-written", cloud: null, team });
}

describe("where a bot's routine works and reports", () => {
  const made = { id: "r", name: "Stretch", botId: "bot", sourceThreadId: "set-here" } as Routine;
  const chats = [{ threadId: "set-here", title: "Planning" }, { threadId: "last-written", title: "Later" },
    { threadId: "archived", title: "Old", archivedAt: 5 }, { threadId: "a-run", title: "Run", routineRunId: "x" }];

  it("reports to the starred chat, whatever chat it was set in or reported to before, never keeping one as its own", () => {
    expect(home(chats).routine(made, false)).toEqual({ threadId: "last-written", main: true });
    expect(home(chats).routine({ ...made, resultsThreadId: "a-run" }, false)).toEqual({ threadId: "last-written", main: true });
    // a routine from before, whose runs reported to a chat of their own, moves to the starred chat
    expect(home(chats).routine({ ...made, resultsThreadId: "set-here" }, false)).toEqual({ threadId: "last-written", main: true });
    for (const gone of ["archived", "a-run", "deleted"]) expect(home(chats).routine({ ...made, sourceThreadId: gone }, false)).toEqual({ threadId: "last-written", main: true });
    expect(home(chats).routine({ ...made, sourceThreadId: undefined }, false)).toEqual({ threadId: "last-written", main: true });
    expect(home(chats).routine(made, true)).toEqual({ threadId: "last-written", main: true });
    expect(home(chats).sourceRoom(made)).toBeUndefined();
  });

  it("on a Team Cloud reports to the shared chat as before", () => {
    expect(home(chats, true).routine(made, false)).toEqual({ threadId: "last-written", main: true });
  });

  it("on a workspace several people use, keeps the chat a routine was given", () => {
    const byThread = new Map(chats.map((task) => [task.threadId, task]));
    const store = { bot: () => ({ id: "bot" }), taskByThread: (_botId: string, threadId: string) => byThread.get(threadId), groupByThread: () => undefined } as unknown as AutomationDestinationDeps["store"];
    const shared = createAutomationDestinations({ store, mainThread: () => "last-written", cloud: null, onePerson: () => false });
    expect(shared.routine({ ...made, resultsThreadId: "last-written" }, false)).toEqual({ threadId: "last-written" });
    expect(shared.routine(made, false)).toEqual({ threadId: "last-written", main: true });
  });

  it("on a Cloud, reports to the starred chat for the owner's routine, and to the writer's own chat for anyone else's", () => {
    const owners = { ...made, sourceThreadId: "person-chat", resultsThreadId: undefined } as Routine;
    expect(world("owner").destinations.routine(owners, false)).toEqual({ threadId: "main", main: true });
    expect(world("owner").destinations.routine({ ...owners, sourceThreadId: "guest-chat" }, false)).toEqual({ threadId: "main", main: true });
    expect(world("p_someone").destinations.routine(owners, false)).toEqual({ threadId: "guest-chat" });
    expect(world("p_someone").destinations.routine({ ...owners, sourceThreadId: "guest-older" }, false)).toEqual({ threadId: "guest-older" });
    expect(world("p_nobody").destinations.routine(owners, false)).toBeUndefined();
  });
});

describe("where a bot's run works", () => {
  const run = { target: "bot", botId: "bot", routineId: "r", triggerSource: "schedule" } as const;
  const owned = (onePerson: boolean, team = false) => {
    const store = { bot: () => ({ id: "bot" }), taskByThread: () => undefined, groupByThread: () => undefined } as unknown as AutomationDestinationDeps["store"];
    return createAutomationDestinations({ store, mainThread: () => "starred", cloud: null, team, onePerson: () => onePerson });
  };

  it("works in the starred chat for the owner's routine, a Run now, a wait's follow-up and a routine handing on", () => {
    expect(owned(true).runChat(run)).toBe("starred");
    expect(owned(true).runChat({ ...run, triggerSource: "manual" })).toBe("starred");
    expect(owned(true).runChat({ ...run, triggerSource: "webhook", eventSource: "wait" })).toBe("starred");
    expect(owned(true).runChat({ ...run, triggerSource: "webhook", eventSource: "routine" })).toBe("starred");
  });

  it("works apart for words from outside, read-and-draft, the brief, a room goal, a shared workspace and a Team Cloud", () => {
    expect(owned(true).runChat({ ...run, triggerSource: "webhook" })).toBeUndefined();
    expect(owned(true).runChat({ ...run, triggerSource: "webhook", eventSource: "app" })).toBeUndefined();
    expect(owned(true).runChat({ ...run, access: "read-and-draft" })).toBeUndefined();
    expect(owned(true).runChat({ ...run, deliver: "brief" })).toBeUndefined();
    expect(owned(true).runChat({ ...run, target: "room-goal" })).toBeUndefined();
    expect(owned(false).runChat(run)).toBeUndefined();
    expect(owned(true, true).runChat(run)).toBeUndefined();
  });

  it("works in the starred chat, else the open chat its routine was made in", () => {
    const chats = new Map<string, { threadId: string; archivedAt?: number; background?: true }>([["set-here", { threadId: "set-here" }],
      ["archived", { threadId: "archived", archivedAt: 5 }], ["apart", { threadId: "apart", background: true }]]);
    const store = { bot: () => ({ id: "bot" }), taskByThread: (_botId: string, threadId: string) => chats.get(threadId), groupByThread: () => undefined } as unknown as AutomationDestinationDeps["store"];
    const mine = (onePerson: boolean, team = false) => createAutomationDestinations({ store, mainThread: () => "starred", cloud: null, team, onePerson: () => onePerson });
    expect(mine(true).runChat({ ...run, sourceThreadId: "set-here" })).toBe("starred");
    expect(mine(true).runChat({ ...run, triggerSource: "manual", sourceThreadId: "set-here" })).toBe("starred");
    const unstarred = createAutomationDestinations({ store, mainThread: () => undefined, cloud: null, onePerson: () => true });
    expect(unstarred.runChat({ ...run, sourceThreadId: "set-here" })).toBe("set-here");
    for (const gone of ["archived", "apart", "deleted"]) expect(mine(true).runChat({ ...run, sourceThreadId: gone })).toBe("starred");
    expect(mine(true).runChat({ ...run, triggerSource: "webhook", sourceThreadId: "set-here" })).toBeUndefined();
    expect(mine(false).runChat({ ...run, sourceThreadId: "set-here" })).toBeUndefined();
    expect(mine(true, true).runChat({ ...run, sourceThreadId: "set-here" })).toBeUndefined();
  });

  it("on a Cloud, joins the starred chat for the owner's routine wherever it was made, never for anyone else's", () => {
    expect(world("owner").destinations.runChat({ ...run, sourceThreadId: "person-chat" })).toBe("main");
    expect(world("owner").destinations.runChat({ ...run, sourceThreadId: "guest-chat" })).toBe("main");
    expect(world("p_someone").destinations.runChat({ ...run, sourceThreadId: "person-chat" })).toBeUndefined();
  });

  it("on a Cloud, works in the starred chat only for the owner's routine and only while no guest wrote there", () => {
    expect(world("owner").destinations.runChat(run)).toBe("main");
    expect(world("p_someone").destinations.runChat(run)).toBeUndefined();
    expect(world("owner").destinations.runChat({ ...run, triggerSource: "webhook" })).toBeUndefined();
  });

  it("on a Cloud, a wait's follow-up or a routine's hand-on set in the owner's chat joins the starred chat, else works apart", () => {
    expect(world("owner").destinations.runChat({ ...run, triggerSource: "webhook", eventSource: "job", resultsThreadId: "person-chat" })).toBeUndefined();
    for (const eventSource of ["wait", "routine"] as const) {
      expect(world("owner").destinations.runChat({ ...run, triggerSource: "webhook", eventSource, resultsThreadId: "person-chat" })).toBe("main");
      expect(world("owner").destinations.runChat({ ...run, triggerSource: "webhook", eventSource, resultsThreadId: "guest-chat" })).toBeUndefined();
      expect(world("owner").destinations.runChat({ ...run, triggerSource: "webhook", eventSource })).toBeUndefined();
    }
  });
});

describe("where a routine made in a room reports", () => {
  const room = { id: "room", threadId: "room-main", memberIds: ["bot", "other"], tasks: [{ threadId: "room-main" }, { threadId: "room-side" }, { threadId: "room-old", archivedAt: 1 }] };
  const inRoom = (rooms: Array<typeof room & { dm?: boolean }>) => {
    const roomOf = (threadId: string) => rooms.find((candidate) => candidate.tasks.some((task) => task.threadId === threadId.replace(/:member:.*$/, "")));
    const store = {
      bot: (id: string) => ({ id }),
      taskByThread: () => undefined,
      groupByThread: roomOf,
      roomThreadOf: (threadId: string) => threadId.replace(/:member:.*$/, ""),
      groupTaskByThread: (groupId: string, threadId: string) => rooms.find((candidate) => candidate.id === groupId)?.tasks.find((task) => task.threadId === threadId),
    } as unknown as AutomationDestinationDeps["store"];
    return createAutomationDestinations({ store, mainThread: () => "main", cloud: null });
  };
  const made = (sourceThreadId: string, botId = "bot") => ({ id: "r", name: "Standup", botId, sourceThreadId }) as Routine;

  it("reports to the room conversation it was made in, from a member's own run of it too", () => {
    expect(inRoom([room]).routine(made("room-main"), false)).toEqual({ threadId: "room-main" });
    expect(inRoom([room]).routine(made("room-side:member:bot"), false)).toEqual({ threadId: "room-side" });
  });

  it("falls back to the bot's main chat once the room or its conversation is gone, archived or the bot left", () => {
    expect(inRoom([room]).routine(made("room-old"), false)).toEqual({ threadId: "main", main: true });
    expect(inRoom([]).routine(made("room-main"), false)).toEqual({ threadId: "main", main: true });
    expect(inRoom([room]).routine(made("room-main", "left"), false)).toEqual({ threadId: "main", main: true });
    expect(inRoom([{ ...room, dm: true }]).routine(made("room-main"), false)).toEqual({ threadId: "main", main: true });
  });

  it("keeps a run from an open room apart, even one stored before it carried where it reports", () => {
    const run = { target: "bot", botId: "bot", routineId: "r", triggerSource: "schedule" } as RoutineRun;
    const store = {
      bot: (id: string) => ({ id }),
      taskByThread: () => undefined,
      groupByThread: (threadId: string) => room.tasks.some((task) => task.threadId === threadId) ? room : undefined,
      roomThreadOf: (threadId: string) => threadId,
      groupTaskByThread: (_: string, threadId: string) => room.tasks.find((task) => task.threadId === threadId),
    } as unknown as AutomationDestinationDeps["store"];
    const destinations = createAutomationDestinations({ store, mainThread: () => "main", cloud: null, onePerson: () => true });
    expect(destinations.runChat({ ...run, resultsThreadId: "room-main" })).toBeUndefined();
    expect(destinations.runChat({ ...run, sourceThreadId: "room-side" })).toBeUndefined();
    expect(destinations.runChat({ ...run, sourceThreadId: "room-old" })).toBe("main");
    expect(destinations.runChat(run)).toBe("main");
  });
});
