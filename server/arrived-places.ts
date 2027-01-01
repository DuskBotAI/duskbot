import type { Store } from "./store.ts";
import type { Surface } from "./surface.ts";

/** Whether a bot can ever work in `place` on this server. "This computer" exists only where the desktop app starts the
 * server; a Mac's or PC's data may be opened by the app again after a server run from it, so its choice is kept. */
export function placeExistsHere(place: Surface, server: { desktopApp: boolean; restoredNow: boolean; platform?: NodeJS.Platform; cloudOffers?: (place: Surface) => boolean }): boolean {
  if (server.cloudOffers) return server.cloudOffers(place);
  if (place !== "local" || server.desktopApp) return true;
  return !server.restoredNow && (server.platform ?? process.platform) !== "linux";
}

/** Bots and conversations moved here from another computer may still be set to a place this server never has, which
 * fails every turn. They go to Auto. */
export function settleArrivedPlaces(store: Pick<Store, "bots" | "tasks" | "patchBot" | "patchTask">, exists: (place: Surface) => boolean): string[] {
  const settled: string[] = [];
  for (const bot of store.bots) {
    const lacks = bot.computer !== undefined && bot.computer !== "off" && !exists(bot.computer);
    const pins = store.tasks(bot.id).filter((task) => task.surface !== undefined && !exists(task.surface));
    if (lacks) store.patchBot(bot.id, { computer: undefined });
    for (const task of pins) store.patchTask(bot.id, task.threadId, { surface: undefined, surfaceSource: undefined });
    if (lacks || pins.length) settled.push(bot.id);
  }
  return settled;
}
