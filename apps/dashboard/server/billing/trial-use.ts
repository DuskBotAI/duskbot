// The second half of the trial rules: what a running trial's machine does. It scores use, not people. Counts and times only;
// nothing here ever reads what anyone writes to a bot.
import type { ClientFacts, TrialLevel, TrialRules, UseSignal } from "./trial-risk.ts";

/** processor seconds by who spent them */
export interface UseSplit { home: number; bots: number; docker: number; browser: number; other: number }
export interface UseWindow { from: number; to: number; seconds: UseSplit }
/** one look's answer of the watcher on a cloud's machine. A local copy of the watcher's `MachineUse`: the join is this type alone */
export interface MachineUse {
  serverId: string; at: number;
  /** the machine's processors */
  cores: number;
  /** rolling windows, each ending at this look; null until one is full */
  tenMinutes: UseWindow | null; hour: UseWindow | null;
  /** the program that spent the most of `other` in the ten minutes; `orphan`: whoever started it is gone; `longConnection`: it
   *  holds a long-lived connection to the outside */
  top: { seconds: number; cores: number; memoryMb: number; orphan: boolean; longConnection: boolean } | null;
  /** what the watcher adds about its own look (machine-use.ts there) */
  traced?: boolean; unjudged?: boolean;
}
/** when the cloud's home last said a bot, a job, a call or a computer worked (`workAt`), and an update or a transfer (`upkeepAt`) */
export interface HomeWork { readAt: number; workAt: number | null; upkeepAt: number | null }
const WORK = new Set(["turn", "run", "job", "live-call", "computer"]);
export const noteWork = (before: HomeWork | null | undefined, busy: readonly string[], at: number): HomeWork => ({
  readAt: at, workAt: busy.some(code => WORK.has(code)) ? at : before?.workAt ?? null, upkeepAt: busy.includes("maintenance") ? at : before?.upkeepAt ?? null });

const MINUTE = 60_000, HOUR = 60 * MINUTE;
/** a window this much shorter than its name still counts, and an answer of the home older than READ_FRESH_MS says nothing */
const FULL = 0.9, READ_FRESH_MS = 10 * MINUTE;
/** looks closer than this are one look; further apart than this, the row starts over */
export const LOOK_APART_MS = 45_000, LOOK_ROW_MS = 15 * MINUTE;

export interface UseInput {
  use: MachineUse; work: HomeWork | null | undefined; at: number;
  /** the machine runs since */
  upSince: number;
  /** the cloud was made at */
  createdAt: number;
  client: ClientFacts; desktop: boolean;
  signup: TrialLevel; caught: boolean;
}
const explains = (work: HomeWork, window: UseWindow) => [work.workAt, work.upkeepAt].some(time => time !== null && time >= window.from);
/** the share of the machine, in percent, that went to programs nobody asked for */
export function unexplainedPercent(use: MachineUse, window: UseWindow | null, minutes: number, input: Pick<UseInput, "work" | "upSince">): number | null {
  if (!window || !input.work || !(use.cores > 0) || window.from < input.upSince || window.to - window.from < minutes * MINUTE * FULL) return null;
  if (explains(input.work, window)) return 0;
  return (window.seconds.other + window.seconds.docker) / ((window.to - window.from) / 1000 * use.cores) * 100;
}
/** the facts that hold at this look */
export function useSignals(input: UseInput, rules: TrialRules): UseSignal[] {
  const { use, work, at } = input, limit = rules.use.busyPercent;
  if (!work || at - work.readAt > READ_FRESH_MS || (unexplainedPercent(use, use.tenMinutes, 10, input) ?? 0) < limit) return [];
  const found: UseSignal[] = ["unexplained_use"], { other, docker } = use.tenMinutes!.seconds, half = (other + docker) / 2;
  if ((unexplainedPercent(use, use.hour, 60, input) ?? 0) >= limit) found.push("unexplained_hour");
  // a container goes on without whoever started it
  if (use.top?.orphan && use.top.seconds >= half || docker >= half) found.push("detached_program");
  if (use.top?.longConnection && use.top.seconds >= half) found.push("long_connection");
  const since = at - rules.use.turnHours * HOUR;
  if (use.traced) found.push("traced_program");
  if (use.unjudged) found.push("unjudged_use");
  // the account's own turn count has no time: it speaks while the window reaches back to the cloud's start
  if (!(work.workAt !== null && work.workAt >= since) && !(input.client.bots === true && input.createdAt >= since)) found.push("no_bot_turn");
  if (input.client.seen === false) found.push("no_client_activity");
  else if (input.client.app === false && input.desktop) found.push("silent_app");
  if (input.signup !== "low") found.push(input.signup === "high" ? "signup_high" : "signup_medium");
  if (input.caught) found.push("caught_trait");
  return found;
}
export const useScore = (signals: readonly UseSignal[], rules: TrialRules) => signals.reduce((sum, signal) => sum + rules.use.weights[signal], 0);
/** whether these facts may pause a trial: a bot's work for its person speaks for it */
export const overLine = (signals: readonly UseSignal[], rules: TrialRules) => signals.includes("unexplained_use") && signals.includes("no_bot_turn") && useScore(signals, rules) >= rules.use.line;
/** a trial's looks in a row over the line, kept with its account's check */
export interface UseLook { cloudId: string; at: number; score: number; signals: string[]; over: number; percent: number;
  /** counted while the score may pause; a count from the other time starts over */
  acts?: true;
  /** mode `watch`: when it would have been paused */
  wouldAt?: number;
  /** and what the look showed then */
  would?: { score: number; signals: string[]; percent: number } }
export function nextLook(before: UseLook | undefined, cloudId: string, input: UseInput, rules: TrialRules, acts = false): UseLook | null {
  const last = before?.cloudId === cloudId ? before : undefined, { use } = input;
  if (last && use.at - last.at < LOOK_APART_MS) return null;
  const signals = useSignals(input, rules), score = useScore(signals, rules), over = overLine(signals, rules), counted = last && use.at - last.at <= LOOK_ROW_MS && (last.acts === true) === acts ? last.over : 0;
  return { cloudId, at: use.at, score, signals, over: over ? counted + 1 : 0, ...(acts ? { acts: true as const } : {}),
    percent: Math.min(100, Math.round(unexplainedPercent(use, use.tenMinutes, 10, input) ?? 0)), ...(last?.wouldAt !== undefined ? { wouldAt: last.wouldAt } : {}), ...(last?.would ? { would: last.would } : {}) };
}
