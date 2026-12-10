// A Cloud home's last resort for a busy mark nothing will clear (cloud-power.ts CLOUD_STUCK_WORK_MS): what held the home
// goes to the log as ids and codes, never a message, then the server restarts, which drops every in-memory hold. The
// routines pick up as after any restart.

export interface StuckWorkView {
  /** each bot that still reads as working, with why: its own flag, a dispatch, a room turn, its busy threads */
  bots(): Array<{ id: string; busy: boolean; dispatch: boolean; room: boolean; threads: Array<{ id: string; activity: string; watched: boolean }> }>;
  rooms(): string[];
  runs(): Array<{ id: string; botId: string }>;
  vpsThreads(): number;
  log(line: string): void;
  restart(): void;
}

const short = (id: string) => id.slice(0, 8);

export function stuckWorkLine(view: Omit<StuckWorkView, "log" | "restart">): string {
  const bots = view.bots().map((bot) => `${short(bot.id)}(${[bot.busy ? "busy" : "", bot.dispatch ? "dispatch" : "", bot.room ? "room" : "",
    ...bot.threads.map((thread) => `task:${short(thread.id)}:${thread.activity}:${thread.watched ? "watched" : "unwatched"}`)].filter(Boolean).join(" ")})`);
  const rooms = view.rooms().map(short), runs = view.runs().map((run) => `${short(run.id)}:${short(run.botId)}`);
  return `[cloud power] stuck work: bots ${bots.join(", ") || "none"}; rooms ${rooms.join(", ") || "none"}; runs ${runs.join(", ") || "none"}; vps threads ${view.vpsThreads()}; restarting the home to clear it`;
}

export function healStuckWork(view: StuckWorkView): void {
  try { view.log(stuckWorkLine(view)); } catch (error) { view.log(`[cloud power] stuck work: could not say what held it (${error instanceof Error ? error.message : String(error)}); restarting the home to clear it`); }
  view.restart();
}
