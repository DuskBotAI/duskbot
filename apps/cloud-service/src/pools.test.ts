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
  time += 3_600_000; answers = ["141.94.96.72"];
  expect(await names()).toEqual(["141.94.96.71"]); await vi.waitFor(async () => expect(await names()).toEqual(["141.94.96.72"]));
  time += 3_600_000; answers = []; await names(); await vi.waitFor(() => expect(v4.mock.calls.length).toBe(3 * asked));
  expect(await names()).toEqual(["141.94.96.72"]);
});

function guard(trial = true, on = true) {
  let time = 1_000_000, out = "pools 0 0 0\nminers 0 cpu 0 0", busy = 0, total = 0;
  const c = { id: "c".repeat(25), serverId: "m_1", suspended: null, powerSince: 0, managed: {} } as unknown as StoredCloud;
  const run = vi.fn(async (_id: string, _cmd: string, _seconds?: number) => ({ ok: !!out, stdout: `${out}\n` })), mining = vi.fn(() => true), alert = vi.fn();
  const deps = { on, provider: { run } as never, now: () => time, save: () => {}, log: () => {}, trial: () => trial, mining, alert, names: async () => [] };
  const g = createPoolGuard(deps);
  return { c, run, mining, alert, step: (up = true) => g.step(c, up), off() { deps.on = false; }, say(text: string) { out = text; }, advance(ms = POOLS_LOOK_MS) { time += ms; }, wake() { c.powerSince = time; },
    uses(share: number) { total += 1000; busy += 1000 * share; out = `pools 0 0 0\nminers 0 cpu ${busy} ${total}`; } };
}

it("a sleeping cloud is left alone, and switched off nothing runs and the rules come off once", async () => {
  const asleep = guard(); await asleep.step(false); expect(asleep.run).not.toHaveBeenCalled();
  const never = guard(true, false); await never.step(); expect(never.run).not.toHaveBeenCalled();
  const f = guard(); await f.step(); f.off(); f.advance(); await f.step(); f.advance(); await f.step();
  expect(f.run.mock.calls.map(call => call[1])).toEqual([expect.stringContaining("set always4"), POOL_LIFT_COMMAND]);
});

it("refuses a miner's hello at any public server, at every place the common openings put it", () => {
  const cmd = poolBlockCommand([]), hex = (text: string) => Buffer.from(text).toString("hex");
  for (const hello of ['{"id":1,"method":"mining.subscribe"', '{"id":12,"method":"mining.subscribe"', '{"id": 1, "method": "mining.subscribe"', '{"method":"mining.subscribe"', '{"jsonrpc":"2.0","method":"mining.hello"', '{"id":1,"jsonrpc":"2.0","method":"login","params":{"login":"4"',
    '{"jsonrpc":"2.0","id":1,"method":"login","params":{"login":"4"', '{"id": 1, "jsonrpc": "2.0", "method": "login", "params": {"login": "4"']) {
    const at = hello.search(/"method"/), rule = `@ih,${at * 8},128 0x${hex(hello.slice(at, at + 16))}`;
    expect(cmd, hello).toContain(rule);
  }
  expect(cmd).toMatch(/chain talk \{ ip daddr \{ 10\.0\.0\.0\/8.*127\.0\.0\.0\/8.*\} return;/);
});

it("a paying customer's cloud that mines is never blocked: the miner is ended, the tries refused and the operator told once", async () => {
  for (const said of ["pools 0 0 0\nminers 1 cpu 1 2", `pools 0 0 ${POOL_TRIES}\nminers 0 cpu 1 2`]) {
    const f = guard(false); await f.step(); f.say(said); f.advance(); await f.step(); f.advance(); await f.step();
    expect(f.mining).not.toHaveBeenCalled(); expect(f.alert).toHaveBeenCalledTimes(1); expect(f.alert.mock.calls[0]![3]).toBe(false);
  }
});

it("one program that looks like a miner is ended and costs a trial nothing more; found again, the trial is blocked", async () => {
  const f = guard(); f.say("pools 0 0 0\nminers 1 cpu 1 2"); await f.step();
  expect(f.alert).toHaveBeenCalledWith(f.c, expect.any(Number), "miner", false, 1);
  f.say("pools 0 0 0\nminers 0 cpu 2 4"); f.advance(); await f.step(); expect(f.mining).not.toHaveBeenCalled();
  f.say("pools 0 0 0\nminers 1 cpu 3 6"); f.advance(); await f.step();
  expect(f.mining).toHaveBeenCalledTimes(1); expect(f.alert).toHaveBeenCalledTimes(1);
});

it("rules that keep failing are told to the operator once, and a machine that does not answer is not a failure", async () => {
  const f = guard(false); f.say("miners 0 cpu 1 2"); for (let n = 0; n < 6; n++) { await f.step(); f.advance(); }
  expect(f.alert.mock.calls.map(call => call[2])).toEqual(["rules"]);
  const gone = guard(false); gone.run.mockRejectedValue(new Error("away")); for (let n = 0; n < 6; n++) { await gone.step(); gone.advance(); }
  expect(gone.alert).not.toHaveBeenCalled();
});

it("looks never hold up their caller, run a few at a time, and one cloud has one at once", async () => {
  let open = 0, most = 0; const release: Array<() => void> = [];
  const run = vi.fn(async () => { most = Math.max(most, ++open); await new Promise<void>(resolve => release.push(resolve)); open--; return { ok: true, stdout: "pools 0 0 0\nminers 0 cpu 1 2" }; });
  const g = createPoolGuard({ on: true, provider: { run } as never, now: () => 1_000_000, save: () => {}, log: () => {}, trial: () => false, mining: () => false, alert: () => {}, names: async () => [] });
  const clouds = Array.from({ length: 20 }, (_, n) => ({ id: `c${n}`, serverId: `m_${n}`, suspended: null, powerSince: 0, managed: {} }) as unknown as StoredCloud);
  for (const c of [...clouds, ...clouds]) expect(g.look(c, () => true)).toBeUndefined();
  while (clouds.some(c => !c.managed!.pools)) { await new Promise(resolve => setTimeout(resolve, 0)); release.splice(0).forEach(done => done()); }
  expect(run).toHaveBeenCalledTimes(20); expect(most).toBe(6);
});

it("a trial flat out for two hours only tells the operator, once; real work with pauses, or a customer's, tells nobody", async () => {
  const flat = guard(); for (let n = 0; n < 60; n++) { flat.uses(0.99); await flat.step(); flat.advance(); }
  expect(flat.mining).not.toHaveBeenCalled(); expect(flat.alert).toHaveBeenCalledTimes(1); expect(flat.alert.mock.calls[0]![2]).toBe("flat");
  const build = guard(); for (let n = 0; n < 60; n++) { build.uses(n % 12 === 11 ? 0.3 : 0.99); await build.step(); build.advance(); }
  const customer = guard(false); for (let n = 0; n < 60; n++) { customer.uses(0.99); await customer.step(); customer.advance(); }
  expect(build.alert).not.toHaveBeenCalled(); expect(customer.alert).not.toHaveBeenCalled();
});

it("puts the rules in at once, again after a wake, and otherwise every few minutes", async () => {
  const f = guard();
  await f.step(); await f.step(); expect(f.run).toHaveBeenCalledTimes(1);
  f.advance(1000); f.wake(); f.advance(1); await f.step(); expect(f.run).toHaveBeenCalledTimes(2);
  f.advance(); await f.step(); expect(f.run).toHaveBeenCalledTimes(3);
});

it("a few tries change nothing; a miner's, slow ones added up, block the trial, asked again until it holds, with one alert", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const f = guard(), part = POOL_TRIES / 4;
  await f.step(); f.say(`pools ${part} 0 ${part}`); f.advance(); await f.step();
  expect(f.mining).not.toHaveBeenCalled();
  f.mining.mockReturnValueOnce(false);
  f.advance(); await f.step(); f.say("pools 0 0 0"); f.advance(); await f.step();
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
