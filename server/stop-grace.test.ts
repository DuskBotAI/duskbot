import { expect, it } from "vitest";
import { killStuckEngine } from "./stop-grace.ts";

it("kills the engine's whole group, the process alone where it has none, and never this server or nothing", () => {
  const sent: Array<[number, string]> = [];
  expect(killStuckEngine(4242, (pid, signal) => { sent.push([pid, signal]); })).toBe(true);
  expect(sent).toEqual([[-4242, "SIGKILL"]]);
  sent.length = 0;
  expect(killStuckEngine(4242, (pid, signal) => { if (pid < 0) throw new Error("ESRCH"); sent.push([pid, signal]); })).toBe(true);
  expect(sent).toEqual([[4242, "SIGKILL"]]);
  for (const pid of [undefined, 0, 1, process.pid, 1.5]) expect(killStuckEngine(pid, () => { throw new Error("never"); })).toBe(false);
});
