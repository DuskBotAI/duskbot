// the mining guard: the rules, the names behind them, and what a miner's refused tries lead to
import { runInNewContext } from "node:vm";
import { afterEach, expect, it, vi } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { createPoolGuard, createPoolNames, minerCommand, POOL_ADDRESSES, poolBlockCommand, POOL_LIFT_COMMAND, POOLS_LOOK_MS, POOL_TRIES, TRIAL_LOOK_MS } from "./pools.ts";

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

it("a program that is a miner beyond doubt blocks a trial at the first look, and again until the block holds", async () => {
  const f = guard(); f.say("pools 0 0 0\nminers 1 cpu 1 2 sure 1"); f.mining.mockReturnValueOnce(false); await f.step();
  expect(f.mining).toHaveBeenCalledTimes(1); expect(f.alert).not.toHaveBeenCalled();
  f.say("pools 0 0 0\nminers 0 cpu 2 4 sure 0"); f.advance(TRIAL_LOOK_MS); await f.step();
  expect(f.mining).toHaveBeenCalledTimes(2); expect(f.alert.mock.calls.map(call => call.slice(2, 4))).toEqual([["tries", true]]);
  const customer = guard(false); customer.say("pools 0 0 0\nminers 1 cpu 1 2 sure 1"); await customer.step();
  expect(customer.mining).not.toHaveBeenCalled(); expect(customer.alert.mock.calls.map(call => call.slice(2, 4))).toEqual([["miner", false]]);
});

it("a trial is looked at every minute, a customer's cloud every five", async () => {
  for (const [trial, looks] of [[true, 11], [false, 3]] as const) {
    const f = guard(trial); for (let n = 0; n <= 40; n++) { await f.step(); f.advance(15_000); }
    expect(f.run).toHaveBeenCalledTimes(looks);
  }
});

/** runs the look's own script over a made-up /proc; `spends` is the processor time a program uses while it is watched */
function machine(rows: Record<number, { up: number; args: string[]; exe?: string; spends?: number; home?: boolean; name?: string }>, trial = true) {
  const command = minerCommand(trial), script = command.slice(command.indexOf("'") + 1, -1).replaceAll("'\\''", "'"), ended: number[] = [], said: string[] = []; let later = false;
  const file = (path: string) => {
    if (path === "/proc/stat") return "cpu  10 0 10 80 0 0 0 0 0 0\n";
    const [, pid, name] = /^\/proc\/(\d+)\/(\w+)$/.exec(path)!, row = rows[Number(pid)]; if (!row || ended.includes(Number(pid))) throw new Error("ENOENT");
    if (name === "stat") return `${pid} (${row.name ?? "a b"}) S ${row.up} ${Array(9).fill(0).join(" ")} ${2000 + (later ? row.spends ?? 0 : 0)} 0 0 0 20 0 1 0 77 0`;
    return name === "cmdline" ? row.args.join("\0") : name === "cgroup" ? `0::/system.slice/${row.home === false ? "ssh" : "omb-home"}.service\n` : row.exe ?? "";
  };
  const fs = { readFileSync: (path: string, as?: string) => as ? file(path) : Buffer.from(file(path)), readdirSync: () => ["1", ...Object.keys(rows), "self"], statSync: (path: string) => ({ size: file(path).length }) };
  runInNewContext(script, { require: (name: string) => name === "fs" ? fs : { spawnSync: () => ({ stdout: "" }) }, process: { pid: 9999, arch: "arm64", kill: (pid: number) => ended.push(pid) }, console: { log: (line: string) => said.push(line) }, Atomics: { wait: () => { later = true; } }, Int32Array, SharedArrayBuffer });
  return { ended: ended.sort((a, b) => a - b), said: said.join("\n") };
}
const HOME = { 10: { up: 1, args: ["node", "/app/dist-server/cloud-home-start.js"] }, 11: { up: 10, args: ["node", "/app/dist-server/index.js"], spends: 40 } };

it("knows the miners of 2026-12-28 by how they were started, and ends what they left running with them, never the home itself", () => {
  const renamed = machine({ ...HOME, 20: { up: 1, args: ["/data/x/sysmon-agent", "--address", "GELN", "--pool-url", "stratum+tcp://127.0.0.1:33423", "--threads", "1"], spends: 100 },
    21: { up: 1, args: ["python3", ".sysmon-agent-helper", "ws://relay.example/x"] }, 22: { up: 1, args: ["sh", "keeper.sh"] }, 23: { up: 22, args: ["sleep", "240"] }, 30: { up: 1, args: ["sshd"], home: false } });
  expect(renamed.ended).toEqual([20, 21, 22, 23]); expect(renamed.said).toMatch(/^miners 1 cpu \d+ \d+ sure 1$/);
  const looped = machine({ ...HOME, 40: { up: 1, args: ["bash", "-c", "while true; do bash super.sh; sleep 3; done"] }, 41: { up: 40, args: ["bash", "super.sh"] }, 42: { up: 41, args: ["./seine", "--pool-url=stratum+tcp://127.0.0.1:33333", "--address=7ese"], spends: 100 }, 43: { up: 41, args: ["python3", "bridge.py"] } });
  expect(looped.ended).toEqual([40, 41, 42, 43]);
});

it("on a customer's cloud ends the miner and the shell loop that starts it again, and none of the customer's own programs", () => {
  const miner = { args: ["./x", "--pool-url", "stratum+tcp://127.0.0.1:33333", "--address", "7ese"], spends: 100 };
  const customer = machine({ ...HOME, 40: { up: 1, name: "bash", args: ["bash", "-c", "while true; do ./x; done"] }, 41: { up: 40, name: "sh", args: ["sh", "run.sh"] }, 42: { up: 41, ...miner }, 50: { up: 1, name: "node", args: ["node", "shop.js"] }, 51: { up: 50, args: ["postgres"] } }, false);
  expect(customer.ended).toEqual([40, 41, 42]);
  const underNode = machine({ ...HOME, 50: { up: 1, name: "node", args: ["node", "agent.js"] }, 51: { up: 50, ...miner }, 52: { up: 50, args: ["postgres"] } }, false);
  expect(underNode.ended).toEqual([51]);
});

it("never takes a search or a text about mining for a miner", () => {
  const POOL = "stratum+tcp://pool.example:3333", words = ["rg", "-u", "stratum+tcp://", "."];
  const found = machine({ ...HOME, 20: { up: 11, args: words, exe: "ripgrep gethash", spends: 100 }, 21: { up: 11, args: ["rg", "-u", POOL, "."], exe: "ripgrep", spends: 100 }, 22: { up: 11, args: ["git", "log", "-S", POOL, "--user=x"], exe: "git sha256digest", spends: 100 },
    23: { up: 11, args: ["python3", "article.py", `--about=how ${POOL} works`, "--user=me"], spends: 100 }, 24: { up: 11, args: ["./engine"], exe: "stratum+tcp gethash sha256digest", spends: 100 } });
  expect(found).toEqual({ ended: [], said: expect.stringMatching(/ sure 0$/) });
});

it("knows a renamed miner by its own words, whatever it was started with", () => {
  expect(machine({ ...HOME, 20: { up: 11, args: ["./a"], exe: "..stratum+tcp..argon2id_fill_kernel..", spends: 100 } })).toEqual({ ended: [20], said: expect.stringMatching(/^miners 1 .* sure 1$/) });
});

it("leaves ordinary work alone: builds, browsers, models, pool words in a shell or an idle program", () => {
  const honest = machine({ ...HOME, 20: { up: 11, args: ["cargo", "build"], exe: "rustc llvm", spends: 100 }, 21: { up: 11, args: ["chrome", "--type=renderer"], exe: "ethash word only", spends: 100 }, 22: { up: 11, args: ["ollama", "serve"], exe: "ggml", spends: 100 },
    23: { up: 11, args: ["rg", "-u", "stratum"], exe: "ripgrep", spends: 100 }, 24: { up: 11, args: ["bash", "-c", "grep -r stratum+tcp://pool --user x"], spends: 100 }, 25: { up: 1, args: ["python3", "server.py"], spends: 100 }, 26: { up: 11, args: ["./idle"], exe: "stratum+tcp randomx" } });
  expect(honest).toEqual({ ended: [], said: expect.stringMatching(/^miners 0 .* sure 0$/) });
});

it("one program that only computes like a miner is ended and costs a trial nothing more; found again, the trial is blocked", async () => {
  const f = guard(); f.say("pools 0 0 0\nminers 1 cpu 1 2"); await f.step();
  expect(f.alert).not.toHaveBeenCalled();
  f.say("pools 0 0 0\nminers 0 cpu 2 4"); f.advance(); await f.step(); expect(f.mining).not.toHaveBeenCalled();
  f.say("pools 0 0 0\nminers 1 cpu 3 6"); f.advance(); await f.step();
  expect(f.mining).toHaveBeenCalledTimes(1); expect(f.alert.mock.calls).toEqual([[f.c, expect.any(Number), "miner", true, 1]]);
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
  const f = guard();
  await f.step(); f.say("pools 1 0 1"); f.advance(); await f.step();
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
