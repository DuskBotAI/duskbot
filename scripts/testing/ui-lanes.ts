// Lanes for the browser e2e galleries: several headless Chromes work through one ordered list at once. Each shot mostly
// waits on the page (fonts, arrivals, a hover card), so one Chrome leaves a CI runner's cores idle.
//
//   DUSK_UI_LANES=1 runs one Chrome, in the list's order.
import { availableParallelism } from "node:os";

export function uiLanes(env: NodeJS.ProcessEnv = process.env): number {
  const set = Number(env.DUSK_UI_LANES);
  if (Number.isInteger(set) && set >= 1) return set;
  return Math.max(1, Math.min(4, availableParallelism() - 1));
}

/** Hands `items` out in order to `lanes` workers; a lane takes the next item once its last one is done. The first error
 * stops every lane from taking more and is thrown once all have stopped. */
export async function runLanes<Lane, Item>(items: readonly Item[], lanes: readonly Lane[], work: (lane: Lane, item: Item, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  let failed: { error: unknown } | undefined;
  await Promise.all(lanes.map(async (lane) => {
    while (!failed && next < items.length) {
      const index = next++;
      try {
        await work(lane, items[index]!, index);
      } catch (error) {
        failed ??= { error };
      }
    }
  }));
  if (failed) throw failed.error;
}

export interface LanePool<Lane> {
  take(): Promise<Lane>;
  give(lane: Lane): void;
}

/** Lanes lent one at a time, first asked first served, to work that is found while it runs (a crawl's next screen). */
export function lanePool<Lane>(lanes: readonly Lane[]): LanePool<Lane> {
  const free = [...lanes];
  const asking: Array<(lane: Lane) => void> = [];
  return {
    take: () => free.length ? Promise.resolve(free.shift()!) : new Promise((done) => asking.push(done)),
    give(lane) {
      const next = asking.shift();
      if (next) next(lane); else free.push(lane);
    },
  };
}
