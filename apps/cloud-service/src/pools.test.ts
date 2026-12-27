// the mining guard: the rules, the names behind them, and what a miner's refused tries lead to
import { afterEach, expect, it, vi } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { createPoolGuard, createPoolNames, POOL_ADDRESSES, poolBlockCommand, POOL_LIFT_COMMAND, POOLS_LOOK_MS, POOL_TRIES } from "./pools.ts";

afterEach(() => { vi.restoreAllMocks(); });

it("refuses a mining-only server on every port, and a named one only on ports no ordinary service uses", () => {
  const cmd = poolBlockCommand(["141.94.96.71", "2001:db8::1"]);
  expect(cmd).toContain(`set always4 { type ipv4_addr; elements = { ${POOL_ADDRESSES.join(", ")} }; }`);
  expect(cmd).toContain("set always6 { type ipv6_addr; }");
  expect(cmd).toContain("ip daddr @always4 jump refuse;"); expect(cmd).toMatch(/ip daddr @named4 tcp dport != \{ 21, 22, .*443, .*5432.*\} jump refuse_named;/);
  expect(cmd).toContain("hook output"); expect(cmd).toContain("hook forward");
  for (const bad of ["1.2.3.4; reboot", "pool.example", "fe80::1%'x"]) expect(() => poolBlockCommand([bad])).toThrow();
});

it("takes public addresses only, keeps the last answer of a name that stops answering, and asks once an hour", async () => {
  let time = 0, answers: string[] = ["141.94.96.71", "127.0.0.1", "10.0.0.4", "104.16.0.1"];
  const v4 = vi.fn(async (host: string) => { if (host !== "bntpool.com") throw new Error("ENOTFOUND"); return answers; });
  const names = createPoolNames({ v4, v6: async () => [] }, () => time);
  expect(await names()).toEqual(["141.94.96.71"]);
  const asked = v4.mock.calls.length; await names(); expect(v4.mock.calls.length).toBe(asked);
  time += 3_600_000; answers = [];
  expect(await names()).toEqual(["141.94.96.71"]); expect(v4.mock.calls.length).toBe(2 * asked);
});

function guard(trial = true) {
  let onTrial = trial;
  let time = 1_000_000, out = "pools 0 0";
  const c = { id: "c".repeat(25), serverId: "m_1", suspended: null, powerSince: 0, managed: {} } as unknown as StoredCloud;
  const run = vi.fn(async (_id: string, _cmd: string, _seconds?: number) => ({ ok: !!out, stdout: `${out}\n` })), mining = vi.fn(() => true), alert = vi.fn();
  const g = createPoolGuard({ provider: { run } as never, now: () => time, save: () => {}, log: () => {}, trial: () => onTrial, mining, alert, names: async () => [] });
  return { c, run, mining, alert, step: (up = true) => g.step(c, up), pays() { onTrial = false; }, say(text: string) { out = text; }, advance(ms = POOLS_LOOK_MS) { time += ms; }, wake() { c.powerSince = time; } };
}

it("leaves a paying customer's machine alone, and a sleeping one", async () => {
  const paid = guard(false); await paid.step(); expect(paid.run).not.toHaveBeenCalled();
  const asleep = guard(); await asleep.step(false); expect(asleep.run).not.toHaveBeenCalled();
});

it("puts the rules in at once, again after a wake, and otherwise every few minutes", async () => {
  const f = guard();
  await f.step(); await f.step(); expect(f.run).toHaveBeenCalledTimes(1);
  f.advance(1000); f.wake(); f.advance(1); await f.step(); expect(f.run).toHaveBeenCalledTimes(2);
  f.advance(); await f.step(); expect(f.run).toHaveBeenCalledTimes(3);
});

it("a few tries change nothing; a miner's stream of them blocks the trial, asked again until it holds, with one alert", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const f = guard();
  await f.step(); f.say(`pools ${POOL_TRIES - 1} 0`); f.advance(); await f.step(); f.advance(); await f.step();
  expect(f.mining).not.toHaveBeenCalled();
  f.mining.mockReturnValueOnce(false);
  f.say(`pools ${POOL_TRIES} 0`); f.advance(); await f.step(); f.advance(); await f.step();
  expect(f.mining).toHaveBeenCalledTimes(2); expect(f.alert).toHaveBeenCalledTimes(1);
  expect(new Set(f.mining.mock.calls.map(call => (call as unknown[])[1])).size).toBe(1);
});

it("tries at a named pool only tell the operator, once", async () => {
  const f = guard();
  await f.step(); f.say("pools 0 500"); f.advance(); await f.step(); f.advance(); await f.step();
  expect(f.mining).not.toHaveBeenCalled(); expect(f.alert).toHaveBeenCalledTimes(1);
});

it("tries that piled up over a long gap block nobody", async () => {
  const f = guard();
  await f.step(); f.say("pools 500 0"); f.advance(3 * POOLS_LOOK_MS); await f.step();
  expect(f.mining).not.toHaveBeenCalled();
});

it("a trial that became a customer gets its rules taken off, once", async () => {
  const f = guard();
  await f.step(); f.pays(); f.advance(); await f.step(); f.advance(); await f.step();
  expect(f.run.mock.calls.map(call => call[1]).filter(cmd => cmd === POOL_LIFT_COMMAND)).toHaveLength(1); expect(f.run).toHaveBeenCalledTimes(2);
});
