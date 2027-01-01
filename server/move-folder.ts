import { rename } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

const RETRY_DELAYS_MS = [100, 250, 500, 1_000, 2_000, 4_000];

/** Windows refuses to rename a folder while anything holds a file in it: a program that ran there and just exited, or a
 * virus scanner reading what was just written. Both let go within seconds. */
export async function moveFolder(from: string, to: string, options: { platform?: NodeJS.Platform; move?: typeof rename; wait?: (ms: number) => Promise<unknown> } = {}): Promise<void> {
  const { platform = process.platform, move = rename, wait = sleep } = options;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await move(from, to);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const held = code === "EPERM" || code === "EACCES" || code === "EBUSY";
      if (platform !== "win32" || !held || attempt >= RETRY_DELAYS_MS.length) throw error;
      await wait(RETRY_DELAYS_MS[attempt]!);
    }
  }
}
