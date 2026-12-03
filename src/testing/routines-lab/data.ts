// The routines lab's working copy of the shop's routines: edits, links and the chain rules the server enforces.
import { useReducer } from "react";
import { MAX_CHAIN_HOPS, MAX_CHAIN_LINKS, type Routine, type RoutineChain, type RoutineSchedule } from "../../../shared/routines";
import { BOTS, ROOM, ROUTINES, RUNS, botOf } from "../shop-lab-data";

export const WEEK_START = new Date(2026, 10, 30, 0, 0).getTime();
export const DAY = 86_400_000;
export const WEEK = 7 * DAY;
export { MAX_CHAIN_HOPS, MAX_CHAIN_LINKS };

export type LinkKind = "reads" | "after";
export type Destination = NonNullable<RoutineChain["handTo"]>;
export interface Link { kind: LinkKind | "hands"; from: string; to: string }

/** What each routine does, as the words a sentence or a slip shows. */
export const TASKS: Record<string, string> = {
  r_price: "checks Glaze & Co's mug prices",
  r_watch: "watches Glaze & Co for new mugs",
  r_news: "drafts the newsletter",
  r_sweep: "sorts new support mail",
  r_refund: "logs each refund",
  r_month: "sums up the month",
  r_deps: "checks the storefront's updates",
};

export type Action =
  | { type: "schedule"; id: string; schedule: RoutineSchedule }
  | { type: "enabled"; id: string; on: boolean }
  | { type: "link"; kind: LinkKind; from: string; to: string }
  | { type: "unlink"; kind: LinkKind; from: string; to: string }
  | { type: "handTo"; id: string; to: Destination | null }
  | { type: "edit"; id: string; patch: Partial<Pick<Routine, "name" | "prompt" | "botId">> }
  | { type: "add"; routine: Routine };

const chainOf = (routine: Routine) => ({ readFrom: routine.chain?.readFrom ?? [], after: routine.chain?.after ?? [], handTo: routine.chain?.handTo });
const field = (kind: LinkKind) => (kind === "reads" ? "readFrom" : "after");

function reduce(routines: Routine[], action: Action): Routine[] {
  const patch = (id: string, change: (routine: Routine) => Routine) => routines.map((routine) => (routine.id === id ? change(routine) : routine));
  switch (action.type) {
    case "schedule": return patch(action.id, (routine) => ({ ...routine, schedule: action.schedule }));
    case "enabled": return patch(action.id, (routine) => ({ ...routine, enabled: action.on, ...(action.on ? { pausedFor: undefined } : {}) }));
    case "edit": return patch(action.id, (routine) => ({ ...routine, ...action.patch }));
    case "add": return [...routines, action.routine];
    case "handTo": return patch(action.id, (routine) => {
      const { handTo: _drop, ...rest } = chainOf(routine);
      return { ...routine, chain: action.to ? { ...rest, handTo: action.to } : rest };
    });
    case "link": return patch(action.to, (routine) => {
      const chain = chainOf(routine);
      const list = chain[field(action.kind)];
      return list.includes(action.from) ? routine : { ...routine, chain: { ...chain, [field(action.kind)]: [...list, action.from] } };
    });
    case "unlink": return patch(action.to, (routine) => {
      const chain = chainOf(routine);
      return { ...routine, chain: { ...chain, [field(action.kind)]: chain[field(action.kind)].filter((id) => id !== action.from) } };
    });
  }
}

export function useRoutines() {
  return useReducer(reduce, ROUTINES, (initial) => initial.map((routine) => structuredClone(routine)));
}

export function linksOf(routines: Routine[]): Link[] {
  const links: Link[] = [];
  for (const routine of routines) {
    const chain = chainOf(routine);
    for (const from of chain.readFrom) links.push({ kind: "reads", from, to: routine.id });
    for (const from of chain.after) links.push({ kind: "after", from, to: routine.id });
    if (chain.handTo) links.push({ kind: "hands", from: routine.id, to: destinationKey(chain.handTo) });
  }
  return links;
}

export const destinationKey = (to: Destination) => ("botId" in to ? `bot:${to.botId}` : `room:${to.groupId}`);
export const destinationName = (to: Destination) => ("botId" in to ? `${botOf(to.botId).name}'s chat` : ROOM.name);
export const DESTINATIONS: Destination[] = [{ groupId: ROOM.id }, ...BOTS.map((bot) => ({ botId: bot.id }))];

/** Routine-to-routine edges plus a hand-off to a bot, which starts that bot's turn and so is a step too. */
function graph(routines: Routine[]) {
  const out = new Map<string, string[]>();
  const into = new Map<string, string[]>();
  for (const routine of routines) { out.set(routine.id, []); into.set(routine.id, []); }
  for (const link of linksOf(routines)) {
    if (link.kind === "hands") continue;
    out.get(link.from)?.push(link.to);
    into.get(link.to)?.push(link.from);
  }
  const handsToBot = (id: string) => { const to = routines.find((routine) => routine.id === id)?.chain?.handTo; return Boolean(to && "botId" in to); };
  return { out, into, handsToBot };
}

export function reaches(routines: Routine[], from: string, to: string): boolean {
  const { out } = graph(routines);
  const seen = new Set<string>();
  const walk = (id: string): boolean => {
    if (id === to) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return (out.get(id) ?? []).some(walk);
  };
  return walk(from);
}

export function componentOf(routines: Routine[], id: string): string[] {
  const { out, into } = graph(routines);
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const next = stack.pop()!;
    if (seen.has(next)) continue;
    seen.add(next);
    stack.push(...(out.get(next) ?? []), ...(into.get(next) ?? []));
  }
  return routines.filter((routine) => seen.has(routine.id)).map((routine) => routine.id);
}

/** The longest run of steps through the chain this routine belongs to. */
export function stepsOf(routines: Routine[], id: string): number {
  const { out, into, handsToBot } = graph(routines);
  const ahead = new Map<string, number>();
  const behind = new Map<string, number>();
  const forward = (node: string): number => {
    if (ahead.has(node)) return ahead.get(node)!;
    ahead.set(node, 0);
    const value = Math.max(handsToBot(node) ? 1 : 0, ...(out.get(node) ?? []).map((next) => 1 + forward(next)));
    ahead.set(node, value);
    return value;
  };
  const back = (node: string): number => {
    if (behind.has(node)) return behind.get(node)!;
    behind.set(node, 0);
    const value = Math.max(0, ...(into.get(node) ?? []).map((prev) => 1 + back(prev)));
    behind.set(node, value);
    return value;
  };
  return Math.max(0, ...componentOf(routines, id).map((node) => forward(node) + back(node)));
}

/** Why a link can't be made, in the words the editor shows, or null when it can. */
export function linkProblem(routines: Routine[], kind: LinkKind, from: string, to: string): string | null {
  if (from === to) return "Can't read from itself";
  const target = routines.find((routine) => routine.id === to);
  if (!target) return "Not a routine";
  const chain = chainOf(target);
  if (chain.readFrom.includes(from) || chain.after.includes(from)) return "Already linked";
  if (reaches(routines, to, from)) return "That would loop";
  if (chain.readFrom.length + chain.after.length >= MAX_CHAIN_LINKS) return `Already reads ${MAX_CHAIN_LINKS}`;
  const next = reduce(routines, { type: "link", kind, from, to });
  if (stepsOf(next, to) > MAX_CHAIN_HOPS) return `Over ${MAX_CHAIN_HOPS} steps`;
  return null;
}

/** The weekday (Sunday = 0) of a time in the lab's week, which starts on a Monday. */
export const weekdayAt = (at: number) => (Math.floor((at - WEEK_START) / DAY) + 1) % 7;

export interface Occurrence { at: number; tick: boolean }

/** When a routine runs this week. A routine that runs after another runs a few minutes after each of its runs. */
export function occurrences(routines: Routine[], routine: Routine): Occurrence[] {
  const after = routine.chain?.after ?? [];
  if (after.length) {
    const source = routines.find((one) => one.id === after[0]);
    return source ? occurrences(routines, source).map((one) => ({ at: one.at + 3 * 60_000, tick: true })) : [];
  }
  const schedule = routine.schedule;
  const list: Occurrence[] = [];
  if (schedule.type === "daily") {
    const [hh, mm] = schedule.time.split(":").map(Number) as [number, number];
    for (let day = 0; day < 7; day++) {
      const weekday = (day + 1) % 7;
      if (schedule.weekdays.includes(weekday)) list.push({ at: WEEK_START + day * DAY + (hh * 60 + mm) * 60_000, tick: false });
    }
  } else if (schedule.type === "interval") {
    const step = schedule.everyMinutes * 60_000;
    const [startH, startM] = (schedule.window?.start ?? "00:00").split(":").map(Number) as [number, number];
    const [endH, endM] = (schedule.window?.end ?? "24:00").split(":").map(Number) as [number, number];
    for (let at = schedule.anchorAt; at < WEEK_START + WEEK; at += step) {
      if (at < WEEK_START) continue;
      const minutes = Math.round(((at - WEEK_START) % DAY) / 60_000);
      if (schedule.weekdays && !schedule.weekdays.includes(weekdayAt(at))) continue;
      if (minutes < startH * 60 + startM || minutes > endH * 60 + endM) continue;
      list.push({ at, tick: true });
    }
  } else if (schedule.type === "cron") {
    list.push({ at: WEEK_START + DAY + 17 * 3_600_000, tick: false });
  }
  return list;
}

export const lastRunLine = (routine: Routine): string => {
  const run = RUNS.find((one) => one.routineId === routine.id);
  if (run?.status === "running") return "Running now";
  if (routine.pausedFor?.by === "failures") return routine.pausedFor.error;
  if (run?.output) return run.output;
  if (run?.error) return run.error;
  return routine.strip?.at(-1)?.outcome === "quiet" ? "Last run found nothing new" : "Ran on time";
};

export const isRunning = (id: string) => RUNS.some((run) => run.routineId === id && run.status === "running");

export const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The schedule in the words a sentence starts with. */
export function whenWords(routine: Routine): string {
  const schedule = routine.schedule;
  if (schedule.type === "daily") {
    const days = schedule.weekdays.length === 7 ? "Every night" : schedule.weekdays.length === 1 ? `Every ${WEEKDAY_LONG[schedule.weekdays[0]!]}` : `Every ${schedule.weekdays.map((day) => WEEKDAY_SHORT[day]).join(", ")}`;
    return `${days} at ${schedule.time}`;
  }
  if (schedule.type === "interval") {
    const every = schedule.everyMinutes % 60 === 0 ? `Every ${schedule.everyMinutes / 60} hours` : `Every ${schedule.everyMinutes} minutes`;
    const weekdays = schedule.weekdays?.length === 5 ? " on weekdays" : "";
    return schedule.window ? `${every}${weekdays}, ${schedule.window.start} to ${schedule.window.end}` : `${every}${weekdays}`;
  }
  if (schedule.type === "cron") return "On the 1st of each month at 17:00";
  return "Once";
}
