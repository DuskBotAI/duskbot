import { randomUUID } from "node:crypto";
import { lstatSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

// Windows: the native rmSync of Electron 43's Node fails with ENOTEMPTY, EBUSY or EPERM while another process
// (antivirus, the search indexer) still holds a file it just watched being written, which is right after a staging or restore.
export function removeTree(path: string): void {
  rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

/** Cleanup after work that already failed or finished: it never replaces that outcome, and what stays is reclaimed with its job. */
export function cleanUp(path: string, remove: (path: string) => void = removeTree): void {
  try { remove(path); }
  catch (error) { console.warn(`[workspace-backup] left ${path} to remove later: ${error instanceof Error ? error.message : String(error)}`); }
}

/** A restore's earlier preparation goes, or is moved aside within its job when it cannot be removed yet. */
export function clearPreparation(job: string): void {
  for (const name of readdirSync(job)) if (name.startsWith("apply-stale-")) cleanUp(join(job, name));
  const apply = join(job, "apply");
  try { lstatSync(apply); } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return; throw error; }
  try { removeTree(apply); }
  catch (error) {
    console.warn(`[workspace-backup] moved ${apply} aside: ${error instanceof Error ? error.message : String(error)}`);
    renameSync(apply, join(job, `apply-stale-${randomUUID()}`));
  }
}
