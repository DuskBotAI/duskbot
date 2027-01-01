import { inspect } from "node:util";

// Node (24, lib/internal/child_process.js) reports only EACCES, EAGAIN, EMFILE, ENFILE and ENOENT as a child's "error"
// event; any other refusal is thrown from spawn() itself as `spawn <CODE>` with syscall "spawn". On Windows an
// antivirus or Smart App Control block, a policy, or a machine out of commit memory reads as spawn UNKNOWN, and one
// spawn call reached from a timer or an event that does not catch it ends the whole server.

/** The synchronous throw Node makes when the system refuses to start a program. */
export function isRefusedSpawn(error: unknown): error is NodeJS.ErrnoException {
  if (!(error instanceof Error)) return false;
  const { syscall, errno } = error as NodeJS.ErrnoException;
  return syscall === "spawn" && typeof errno === "number";
}

/** The first frame of our own code under Node's: the call that tried to start the program. */
export function spawnSite(error: Error): string | null {
  for (const line of (error.stack ?? "").split("\n").slice(1)) {
    const frame = line.trim();
    if (frame.startsWith("at ") && !/\(node:|^at node:/.test(frame)) return frame.slice(3, 200);
  }
  return null;
}

type ProcessLike = Pick<NodeJS.Process, "on" | "exit">;

/** A refused spawn costs only the program that could not start; any other uncaught throw still ends the process with
 *  exit 1, printed as Node prints it, so the desktop app's crash report keeps naming it. */
export function keepRunningOnRefusedSpawns({ proc = process, warn = console.warn, fail = console.error }: {
  proc?: ProcessLike; warn?: (line: string) => void; fail?: (value: unknown) => void;
} = {}): void {
  proc.on("uncaughtException", (error: unknown) => {
    if (isRefusedSpawn(error)) {
      const site = spawnSite(error);
      warn(`server: a program could not start (${error.code ?? error.errno}); the server keeps running${site ? ` [${site}]` : ""}`);
      return;
    }
    fail(error instanceof Error ? error : `Uncaught ${inspect(error)}`);
    proc.exit(1);
  });
}
