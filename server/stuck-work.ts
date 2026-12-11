// A Cloud home's last resort for a busy mark nothing will clear (cloud-power.ts CLOUD_STUCK_WORK_MS): what held the home
// goes to the log as ids and codes, never a message, the routine runs still marked running fail for good, then the server
// restarts, which drops every in-memory hold. At most one such restart per HEAL_EVERY_MS, kept across restarts: after
// that a stuck mark is only logged, so a wedge that comes straight back never restarts the home in a loop.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "./atomic.ts";
import { CLOUD_STUCK_WORK_MS } from "./cloud-power.ts";

export const HEAL_EVERY_MS = 12 * 60 * 60_000;
const HEAL_FILE = "stuck-work-heal.json";
/** Past the server's longest own stall limit: a tool running, a computer waited on. */
const STALL_MARGIN_MS = 30 * 60_000;
/** The message a routine run cut by this restart keeps: it is not started again, since its work may have gone out. */
export const STUCK_RUN_FAILED = "dusk bot stopped this run after it made no progress for hours";

/** The stuck limit for this server: CLOUD_STUCK_WORK_MS, or longer than its own stall limits when those were raised. */
export function stuckWorkLimitMs(toolStallMs: number, computerWaitMs: number): number {
  return Math.max(CLOUD_STUCK_WORK_MS, toolStallMs + STALL_MARGIN_MS, computerWaitMs + STALL_MARGIN_MS);
}

/** When a bot's work last moved here (cloud-power.ts `progressAt`): every engine event, and now while a turn waits on a
 * person's answer, however long that is. */
export function workProgress(options: { waitingOnPerson(): boolean; now?: () => number }) {
  const now = options.now ?? Date.now;
  let movedAt: number | null = null;
  return { note() { movedAt = now(); }, progressAt: (): number | null => (options.waitingOnPerson() ? now() : movedAt) };
}

export interface StuckWorkView {
  dataDir: string;
  now?: () => number;
  /** each bot that still reads as working, with why: its own flag, a dispatch, a room turn, its busy threads */
  bots(): Array<{ id: string; busy: boolean; dispatch: boolean; room: boolean; threads: Array<{ id: string; activity: string; watched: boolean }> }>;
  rooms(): string[];
  runs(): Array<{ id: string; botId: string; status: string }>;
  vpsThreads(): number;
  /** fails every routine run still marked running, with no second start, and saves at once; how many */
  failRunning(message: string): number;
  log(line: string): void;
  restart(): void;
}

const short = (id: string) => id.slice(0, 8);

export function stuckWorkLine(view: Pick<StuckWorkView, "bots" | "rooms" | "runs" | "vpsThreads">): string {
  const bots = view.bots().map((bot) => `${short(bot.id)}(${[bot.busy ? "busy" : "", bot.dispatch ? "dispatch" : "", bot.room ? "room" : "",
    ...bot.threads.map((thread) => `task:${short(thread.id)}:${thread.activity}:${thread.watched ? "watched" : "unwatched"}`)].filter(Boolean).join(" ")})`);
  const rooms = view.rooms().map(short);
  const runs = view.runs().filter((run) => run.status === "running" || run.status === "queued").map((run) => `${short(run.id)}:${short(run.botId)}:${run.status}`);
  return `[cloud power] stuck work: bots ${bots.join(", ") || "none"}; rooms ${rooms.join(", ") || "none"}; runs ${runs.join(", ") || "none"}; vps threads ${view.vpsThreads()}`;
}

function lastHealAt(dataDir: string): number | null {
  try { const at = (JSON.parse(readFileSync(join(dataDir, HEAL_FILE), "utf8")) as { at?: unknown }).at; return typeof at === "number" ? at : null; } catch { return null; }
}

/** "restarted", or "held" when this home already restarted for stuck work within HEAL_EVERY_MS. */
export function healStuckWork(view: StuckWorkView): "restarted" | "held" {
  const now = (view.now ?? Date.now)();
  let line: string;
  try { line = stuckWorkLine(view); } catch (error) { line = `[cloud power] stuck work: could not say what held it (${error instanceof Error ? error.message : String(error)})`; }
  const last = lastHealAt(view.dataDir);
  if (last !== null && now >= last && now - last < HEAL_EVERY_MS) {
    view.log(`${line}; not restarting, the home restarted for stuck work ${Math.round((now - last) / 60_000)} minutes ago`);
    return "held";
  }
  view.log(`${line}; restarting the home to clear it`);
  try { writeFileAtomic(join(view.dataDir, HEAL_FILE), JSON.stringify({ at: now })); }
  catch (error) { view.log(`[cloud power] stuck work: could not record the restart, so it is not made (${error instanceof Error ? error.message : String(error)})`); return "held"; }
  // a run left running would start again after the restart (routines.ts boot recovery) and could send its work twice
  try { const failed = view.failRunning(STUCK_RUN_FAILED); if (failed) view.log(`[cloud power] stuck work: ${failed} routine run(s) failed for good before the restart`); }
  catch (error) { view.log(`[cloud power] stuck work: could not settle running routine runs, so the home is not restarted (${error instanceof Error ? error.message : String(error)})`); return "held"; }
  view.restart();
  return "restarted";
}
