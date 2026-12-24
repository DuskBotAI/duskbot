import { cloudAsleep, cloudWaking } from "../lib/cloud-power";
import { ApiError } from "./api";

/** How long the first snapshot waits on a waking dusk cloud before it says the load failed: as long as the clouds
 *  service itself keeps following a wake before it counts it as failed (apps/cloud-service lifecycle WAKE_PATIENCE_MS). */
export const WAKING_LOAD_MS = 10 * 60_000;

/** The first snapshot failed because the person's dusk cloud sleeps or is still starting, not because it broke.
 *  `waking`: an earlier answer already said it was waking, so a slow or cut-off answer is the same wake, unless this
 *  device is offline. */
export function cloudWakingLoad(error: unknown, waking = false): boolean {
  if (cloudAsleep() || cloudWaking()) return true;
  if (waking && globalThis.navigator?.onLine !== false && error instanceof DOMException && error.name === "TimeoutError") return true;
  if (!(error instanceof ApiError)) return false;
  const code = (error.body as { error?: unknown } | undefined)?.error;
  return code === "waking" || code === "asleep" || error.status === 502 || error.status === 504 || (waking && error.status === 503);
}
