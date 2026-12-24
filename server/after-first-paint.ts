import type { Server } from "node:http";

export const AFTER_FIRST_PAINT_DELAY_MS = 2_500;

/** The paths the app reads to paint its first screen: the start-up snapshot, and the chat list older clients read alone. */
const FIRST_SNAPSHOT_PATHS = new Set(["/api/boot", "/api/bots"]);

/** Settles once the server has finished its first reply to a start-up snapshot read. */
export function whenFirstSnapshotServed(server: Server): Promise<void> {
  return new Promise((resolve) => {
    const onRequest: Parameters<Server["on"]>[1] = (req, res) => {
      const path = (req.url ?? "").split("?")[0];
      if (!FIRST_SNAPSHOT_PATHS.has(path)) return;
      server.off("request", onRequest);
      res.once("close", resolve);
    };
    server.on("request", onRequest);
  });
}

/**
 * Runs start-up work no request waits on once the first snapshot is served or `delayMs` has passed, whichever comes
 * first. One step runs per turn of the event loop so no single step holds requests for long. A step that throws is
 * logged and the others still run. Stops early when `stopped()` is true.
 */
export async function afterFirstPaint(
  steps: ReadonlyArray<() => void>,
  options: { served: Promise<void>; delayMs?: number; stopped?: () => boolean },
): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([
    options.served,
    new Promise<void>((resolve) => { timer = setTimeout(resolve, options.delayMs ?? AFTER_FIRST_PAINT_DELAY_MS); }),
  ]);
  clearTimeout(timer);
  for (const step of steps) {
    await new Promise<void>((resolve) => setImmediate(resolve));
    if (options.stopped?.()) return;
    try {
      step();
    } catch (error) {
      console.warn(`start-up work failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
