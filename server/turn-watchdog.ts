import type { RuntimeEvent } from "./contracts.ts";

// A turn whose thread emits nothing for stallMs is wedged; waiting on a person or a computer is not a stall.
// Drivers report a tool only when it starts and when it ends, so a turn with a tool running may stay silent for toolStallMs.
/** how many tool limits a running tool's signs of life may keep one turn going */
export const TOOL_LIFE_CEILING = 3;

export interface WatchedTurn {
  threadId: string;
  botId: string;
  startedAt: number;
  lastEventAt: number;
  waitingOnHuman: boolean;
  waitingOnComputer: boolean;
  runningTools: Set<string>;
  /** Stop was pressed: past this the turn is over, whatever its engine still says or waits on. */
  stopAt?: number;
  /** that Stop was the person's own, not the app's (a bot removed, every turn stopped at once) */
  stopByPerson?: boolean;
}

// Number() also reads "Infinity" and "1e309" as numbers, and an endless limit would switch the watchdog off.
export function stallLimitMs(raw: string | undefined, fallback: number): number {
  const ms = Number(raw);
  return Number.isFinite(ms) && ms > 0 ? ms : fallback;
}

const parked = (turn: WatchedTurn): boolean => turn.waitingOnHuman || turn.waitingOnComputer;

/** Why the watchdog ended a turn: it went silent, or the person's Stop never reached its end. */
export type StallReason = "silent" | "stopped";

export interface TurnWatchdogOptions {
  stallMs: number;
  toolStallMs: number;
  checkMs: number;
  /** silentMs: the silence that stopped the turn, stallMs or toolStallMs. */
  onStall: (turn: WatchedTurn, silentMs: number, reason: StallReason) => void;
  /** How long since a running tool of the thread last printed or used the CPU; null when it never has. */
  toolQuietMs?: (threadId: string) => number | null;
  now?: () => number;
}

export class TurnWatchdog {
  private turns = new Map<string, WatchedTurn>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private opts: TurnWatchdogOptions;

  // No parameter properties: Node's type-stripping cannot transform them.
  constructor(opts: TurnWatchdogOptions) {
    this.opts = opts;
  }

  /** Silence is measured on the monotonic clock: a wall clock set forward, or a machine that slept with the turn's engine
   * suspended too, is not silence (libuv's hrtime stops while macOS and Linux sleep). */
  private now(): number {
    return this.opts.now?.() ?? performance.now();
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.sweep(), this.opts.checkMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.turns.clear();
  }

  watch(threadId: string, botId: string): void {
    const at = this.now();
    this.turns.set(threadId, { threadId, botId, startedAt: at, lastEventAt: at, waitingOnHuman: false, waitingOnComputer: false,
      runningTools: new Set() });
  }

  observe(event: RuntimeEvent): void {
    const turn = this.turns.get(event.threadId);
    if (!turn) return;
    turn.lastEventAt = this.now();
    if ((event.type !== "item.started" && event.type !== "item.completed") || event.itemType !== "tool" || !event.itemId) return;
    if (event.type === "item.completed") turn.runningTools.delete(event.itemId);
    else turn.runningTools.add(event.itemId);
  }

  setWaitingOnHuman(threadId: string, waiting: boolean): void {
    const turn = this.turns.get(threadId);
    if (!turn) return;
    turn.waitingOnHuman = waiting;
    turn.lastEventAt = this.now();
  }

  setWaitingOnComputer(threadId: string, waiting: boolean): void {
    const turn = this.turns.get(threadId);
    if (!turn) return;
    turn.waitingOnComputer = waiting;
    turn.lastEventAt = this.now();
  }

  settle(threadId: string): void {
    this.turns.delete(threadId);
  }

  /** A Stop that discards the turn's later events leaves no way for a tool or a wait to report its end: watch the teardown as a fresh silent turn. */
  eventsDiscarded(threadId: string): void {
    const turn = this.turns.get(threadId);
    if (!turn) return;
    this.watch(threadId, turn.botId);
    if (turn.stopAt !== undefined) Object.assign(this.turns.get(threadId)!, { stopAt: turn.stopAt, stopByPerson: turn.stopByPerson });
  }

  /** A person's Stop frees the bot within graceMs even when the engine never reports the turn's end: an engine that
   * cannot be stopped must not keep the chat busy until the silence limit. */
  stopRequested(threadId: string, graceMs: number, byPerson = true): void {
    const turn = this.turns.get(threadId);
    if (!turn || turn.stopAt !== undefined) return;
    turn.stopAt = this.now() + graceMs;
    turn.stopByPerson = byPerson;
    const timer = setTimeout(() => this.sweep(), graceMs + 50);
    timer.unref?.();
  }

  watching(threadId: string): boolean {
    return this.turns.has(threadId);
  }

  waiting(threadId: string): boolean {
    const turn = this.turns.get(threadId);
    return turn !== undefined && parked(turn);
  }

  /** Some turn waits on a person's answer: that is not wedged work, however long it waits. */
  anyWaitingOnHuman(): boolean {
    for (const turn of this.turns.values()) if (turn.waitingOnHuman) return true;
    return false;
  }

  /** A turn of this bot is answering now: running and not parked on a person or a computer. One that goes silent is
   * stopped by the sweep, and a tool's signs of life keep one at most TOOL_LIFE_CEILING tool limits, so this is bounded. */
  answering(botId: string): boolean {
    for (const turn of this.turns.values()) if (turn.botId === botId && !parked(turn)) return true;
    return false;
  }

  sweep(): void {
    const at = this.now();
    for (const turn of this.turns.values()) {
      if (turn.stopAt !== undefined && at >= turn.stopAt) {
        this.turns.delete(turn.threadId);
        this.opts.onStall(turn, at - turn.lastEventAt, "stopped");
        continue;
      }
      if (parked(turn)) continue;
      const silentMs = turn.runningTools.size > 0 ? Math.max(this.opts.stallMs, this.opts.toolStallMs) : this.opts.stallMs;
      if (at - turn.lastEventAt < silentMs) continue;
      const quiet = turn.runningTools.size > 0 ? this.opts.toolQuietMs?.(turn.threadId) ?? null : null;
      // signs of life stretch a turn, never past TOOL_LIFE_CEILING tool limits from its start: a tool that prints forever ends too
      if (quiet !== null && quiet < silentMs && at - turn.startedAt < TOOL_LIFE_CEILING * this.opts.toolStallMs) {
        turn.lastEventAt = at - quiet;
        continue;
      }
      this.turns.delete(turn.threadId);
      this.opts.onStall(turn, silentMs, "silent");
    }
  }
}
