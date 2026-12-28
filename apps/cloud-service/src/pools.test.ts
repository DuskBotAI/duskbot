// the mining guard: the rules, the names behind them, and what a miner's refused tries lead to
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import { afterEach, expect, it, vi } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import type { MachineUse as TrialUse } from "../../dashboard/server/billing/trial-use.ts";
import { watchPackage, watchReadCommand, watchScope, type WatchMode } from "./watch.ts";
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

const WATCH = watchPackage();
function guard(trial = true, on = true, scope = "all") {
  let time = 1_000_000, out = "pools 0 0 0\nminers 0 cpu 0 0", busy = 0, total = 0;
  const c = { id: "c".repeat(25), serverId: "m_1", suspended: null, powerSince: 0, managed: {} } as unknown as StoredCloud;
  const run = vi.fn(async (_id: string, _cmd: string, _seconds?: number) => ({ ok: !!out, stdout: `${out}\n` })), installs = vi.fn(() => "watch installed"), mining = vi.fn(() => true), alert = vi.fn(), use = vi.fn((_c: StoredCloud, _use: TrialUse) => false);
  const deps = { on, provider: { run: async (id: string, cmd: string, seconds?: number) => cmd === WATCH.install ? { ok: true, stdout: `${installs()}\n` } : run(id, cmd, seconds) } as never, now: () => time, save: () => {}, log: () => {}, trial: () => trial, mining, alert, names: async () => [], watch: watchScope(scope), use };
  const g = createPoolGuard(deps);
  return { c, run, installs, mining, alert, use, scope(value: string) { deps.watch = watchScope(value); }, step: async (up = true) => { await g.step(c, up); await new Promise(resolve => setImmediate(resolve)); }, off() { deps.on = false; }, say(text: string) { out = text; }, advance(ms = POOLS_LOOK_MS) { time += ms; }, wake() { c.powerSince = time; },
    uses(share: number) { total += 1000; busy += 1000 * share; out = `pools 0 0 0\nminers 0 cpu ${busy} ${total}`; } };
}

it("a sleeping cloud is left alone, and switched off nothing runs and the rules come off once", async () => {
  const asleep = guard(); await asleep.step(false); expect(asleep.run).not.toHaveBeenCalled();
  const never = guard(true, false); await never.step(); expect(never.run).not.toHaveBeenCalled();
  const f = guard(); await f.step(); f.off(); f.advance(); await f.step(); f.advance(); await f.step();
  expect(f.run.mock.calls.map(call => call[1])).toEqual([expect.stringContaining("set always4"), expect.stringMatching(/disable --now dusk-watch[^]*echo lifted$/)]);
  const plain = guard(true, true, "off"); await plain.step(); plain.off(); plain.advance(); await plain.step(); expect(plain.run.mock.calls.at(-1)).toEqual(["m_1", POOL_LIFT_COMMAND, 15]);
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
function machine(rows: Record<number, { up: number; args: string[]; exe?: string; spends?: number; home?: boolean; name?: string; links?: Array<[number, string, number]>; listens?: number[]; files?: number }>, trial = true, watched: boolean | WatchMode = true) {
  const command = minerCommand(trial, watched === true ? (trial ? "trial" : "customer") : watched || undefined), script = command.slice(command.indexOf("'") + 1, -1).replaceAll("'\\''", "'"), ended: number[] = [], said: string[] = []; let later = false;
  const hex = (port: number) => port.toString(16).toUpperCase().padStart(4, "0"), far = (ip: string) => ip.split(".").reverse().map(n => Number(n).toString(16).toUpperCase().padStart(2, "0")).join("");
  const net = Object.entries(rows).flatMap(([pid, one]) => [...(one.links ?? []).map(([own, ip, port], n) => ` 0: 0100007F:${hex(own)} ${far(ip)}:${hex(port)} 01 0 0 0 0 0 ${pid}0${n}`), ...(one.listens ?? []).map((port, n) => ` 0: 00000000:${hex(port)} 00000000:0000 0A 0 0 0 0 0 ${pid}5${n}`)]);
  const fds = (pid: number) => [...Array.from({ length: rows[pid]!.files ?? 0 }, () => "/dev/null"), ...(rows[pid]!.links ?? []).map((_, n) => `socket:[${pid}0${n}]`), ...(rows[pid]!.listens ?? []).map((_, n) => `socket:[${pid}5${n}]`)];
  const file = (path: string) => {
    if (/\/net\/tcp6?$/.test(path)) return path.endsWith("6") ? "head\n" : ["head", ...net, ""].join("\n");
    if (path === "/proc/stat") return "cpu  10 0 10 80 0 0 0 0 0 0\n";
    const [, pid, name] = /^\/proc\/(\d+)\/(\w+)$/.exec(path)!, row = rows[Number(pid)]; if (!row || ended.includes(Number(pid))) throw new Error("ENOENT");
    if (name === "stat") return `${pid} (${row.name ?? "a b"}) S ${row.up} ${Array(9).fill(0).join(" ")} ${2000 + (later ? row.spends ?? 0 : 0)} 0 0 0 20 0 1 0 77 0`;
    return name === "cmdline" ? row.args.join("\0") : name === "cgroup" ? `0::/system.slice/${row.home === false ? "ssh" : "omb-home"}.service\n` : row.exe ?? "";
  };
  const fs = { readFileSync: (path: string, as?: string) => as ? file(path) : Buffer.from(file(path)), readdirSync: () => ["1", ...Object.keys(rows), "self"], statSync: (path: string) => ({ size: file(path).length, dev: 1, ino: Number(/\d+/.exec(path)![0]) }),
    readlinkSync: (path: string) => { const [, pid, name, fd] = /^\/proc\/(\d+)\/(\w+)(?:\/(\w+))?$/.exec(path)!; return name === "fd" ? fds(Number(pid))[Number(fd)]! : name === "ns" ? "net:[1]" : `/x/${rows[Number(pid)]!.args[0]!.split("/").pop()}`; },
    opendirSync: (path: string) => { const all = fds(Number(/\d+/.exec(path)![0])); let n = 0; return { readSync: () => n < all.length ? { name: String(n++) } : null, closeSync: () => {} }; } };
  runInNewContext(script, { require: (name: string) => name === "fs" ? fs : { spawnSync: () => ({ stdout: "" }) }, process: { pid: 9999, arch: "arm64", kill: (pid: number) => ended.push(pid) }, console: { log: (line: string) => said.push(line) }, Atomics: { wait: () => { later = true; } }, Int32Array, SharedArrayBuffer });
  return { ended: ended.sort((a, b) => a - b), said: said.join("\n") };
}
/** a local program it talks through, and a stand-in for a pool */
const RELAYED = (port: number): { links: Array<[number, string, number]> } => ({ links: [[4000, "127.0.0.1", port]] }), OUT: Array<[number, string, number]> = [[4000, "203.0.113.9", 3333]];
const HOME = { 10: { up: 1, args: ["node", "/app/dist-server/cloud-home-start.js"] }, 11: { up: 10, args: ["node", "/app/dist-server/index.js"], spends: 40 } };

it.each([[true], [false]])("knows the miners of 2026-12-28 by how they were started, and ends what they left running with them, never the home itself (watched: %s)", watched => {
  const look = (rows: Parameters<typeof machine>[0], trial = true) => machine(rows, trial, watched);
  const second = look({ ...HOME, 20: { up: 1, args: ["/data/x/sysmon-agent", "--address", "GELN", "--pool-url", "stratum+tcp://127.0.0.1:33423", "--threads", "1"], spends: 100, ...RELAYED(33423) },
    21: { up: 1, args: ["python3", ".sysmon-agent-helper", "ws://relay.example/x"] }, 22: { up: 1, args: ["sh", "keeper.sh"] }, 23: { up: 22, args: ["sleep", "240"] }, 30: { up: 1, args: ["sshd"], home: false } });
  expect(second.ended).toEqual([20, 21, 22, 23]); expect(second.said).toMatch(/^miners 1 cpu \d+ \d+ sure 1$/m);
  const looped = look({ ...HOME, 40: { up: 1, args: ["bash", "-c", "while true; do bash super.sh; sleep 3; done"] }, 41: { up: 40, args: ["bash", "super.sh"] }, 42: { up: 41, args: ["./seine", "--pool-url=stratum+tcp://127.0.0.1:33333", "--address=7ese"], spends: 100, ...RELAYED(33333) }, 43: { up: 41, args: ["python3", "bridge.py"] } });
  expect(looped.ended).toEqual([40, 41, 42, 43]);
});

it.each([[true], [false]])("on a customer's cloud ends the miner and the shell loop that starts it again, and none of the customer's own programs (watched: %s)", watched => {
  const look = (rows: Parameters<typeof machine>[0], trial = true) => machine(rows, trial, watched);
  const miner = { args: ["./x", "--pool-url", "stratum+tcp://127.0.0.1:33333", "--address", "7ese"], spends: 100, ...RELAYED(33333) };
  const customer = look({ ...HOME, 40: { up: 1, name: "bash", args: ["bash", "-c", "while true; do ./x; done"] }, 41: { up: 40, name: "sh", args: ["sh", "run.sh"] }, 42: { up: 41, ...miner }, 50: { up: 1, name: "node", args: ["node", "shop.js"] }, 51: { up: 50, args: ["postgres"] } }, false);
  expect(customer.ended).toEqual([40, 41, 42]);
  const underNode = look({ ...HOME, 50: { up: 1, name: "node", args: ["node", "agent.js"] }, 51: { up: 50, ...miner }, 52: { up: 50, args: ["postgres"] } }, false);
  expect(underNode.ended).toEqual([51]);
});

it.each([[true], [false]])("never takes a search or a text about mining for a miner (watched: %s)", watched => {
  const look = (rows: Parameters<typeof machine>[0], trial = true) => machine(rows, trial, watched);
  const POOL = "stratum+tcp://pool.example:3333", words = ["rg", "-u", "stratum+tcp://", "."];
  const found = look({ ...HOME, 20: { up: 11, args: words, exe: "ripgrep gethash", spends: 100 }, 21: { up: 11, args: ["rg", "-u", POOL, "."], exe: "ripgrep", spends: 100 }, 22: { up: 11, args: ["git", "log", "-S", POOL, "--user=x"], exe: "git sha256digest", spends: 100 },
    23: { up: 11, args: ["python3", "article.py", `--about=how ${POOL} works`, "--user=me"], spends: 100 }, 24: { up: 11, args: ["./engine"], exe: "stratum+tcp gethash sha256digest", spends: 100 } });
  expect(found).toEqual({ ended: [], said: expect.stringMatching(/ sure 0$/m) });
});

it("knows a miner by its own program", () => {
  expect(machine({ ...HOME, 20: { up: 1, args: ["./a"], exe: "..stratum+tcp..argon2id_fill_kernel..", spends: 100, links: OUT } })).toEqual({ ended: [20], said: expect.stringMatching(/^miners 1 .* sure 1$/m) });
});

it("the look leaves the same honest programs alone as the watch: a hosted database, a scanner with miner rules, a server that teaches the protocol, an agent quoting a command", () => {
  const words = "rule miner: stratum+tcp xmrig randomx cryptonight", at = (port: number, own = 4000) => ({ links: [[own, "203.0.113.7", port]] as Array<[number, string, number]> });
  const honest = machine({ ...HOME, 20: { up: 11, args: ["scanner"], exe: words, spends: 100, ...at(443) }, 21: { up: 11, args: ["scanner"], exe: words, spends: 100, ...at(25060) }, 22: { up: 11, args: ["scanner"], exe: words, spends: 100, ...RELAYED(3128) }, 23: { up: 11, args: ["scanner"], exe: words, spends: 100 },
    24: { up: 1, args: ["server"], exe: words, spends: 100, listens: [3000], ...at(51532, 3000) }, 25: { up: 11, args: ["node", "agent.js", "./seine", "--pool-url", "stratum+tcp://203.0.113.7:3333", "--address", "x"], spends: 100, ...at(3333) },
    26: { up: 11, args: ["scanner"], exe: words, spends: 100, links: [[4001, "127.0.0.1", 8799]] }, 28: { up: 11, args: ["tool"], exe: "stratum+tcpdump prerandomxed hashrates", spends: 100, links: OUT }, 27: { up: 11, args: ["q", "-o", "stratum+tcp://203.0.113.9:3333", "-u", "me"], spends: 100, ...at(443) } });
  expect(honest).toEqual({ ended: [], said: expect.stringMatching(/^miners 0 .* sure 0$/m) });
});

it("whose cloud it is decides what a find of the look leads to, and it says how many it left", () => {
  const rows = { ...HOME, 20: { up: 1, args: ["./a"], exe: "stratum+tcp argon2id_fill", spends: 100, links: OUT }, 21: { up: 1, args: ["q", "-o", "stratum+tcp://203.0.113.9:3333", "-u", "me"], spends: 100, links: OUT } };
  expect(machine(rows, false, "customer")).toEqual({ ended: [21], said: expect.stringMatching(/^miners 1 .* sure 1\nspared 1 0$/) }); expect(machine(rows, false, "none")).toEqual({ ended: [], said: expect.stringMatching(/^miners 0 .* sure 0\nspared 2 1$/) }); expect(machine(rows, true, "trial").ended).toEqual([20, 21]);
});

it("finds at three different paying customers within an hour stop endings for an hour after the last one, with one alert, also over a restart; one customer's many clouds and trials change nothing", async () => {
  let time = 1_000_000; const alert = vi.fn(), log = vi.fn(), modes: string[] = [], answer = new Map<string, string>(), trials = new Set(["t"]);
  const run = async (id: string, cmd: string) => { if (cmd === WATCH.install) return { ok: true, stdout: "watch installed" }; modes.push(`${id} ${/echo (trial|customer|none) >/.exec(cmd)![1]}`); return { ok: true, stdout: answer.get(id) ?? said(0) }; };
  const clouds = ["a", "b", "c", "d", "t"].map(id => ({ id, serverId: id, accountId: `account-${id}`, suspended: null, powerSince: 0, managed: {} }) as unknown as StoredCloud);
  const make = () => createPoolGuard({ on: true, provider: { run } as never, now: () => time, save: () => {}, log, trial: c => trials.has(c.id), mining: () => true, alert, names: async () => [], watch: watchScope("all"), clouds: () => clouds }); let g = make();
  const round = async () => { modes.length = 0; for (const c of clouds) await g.step(c, true); time += POOLS_LOOK_MS; return modes.join(); }, brakes = () => alert.mock.calls.filter(call => call[2] === "brake").length;
  const calm = "a customer,b customer,c customer,d customer,t trial", stopped = "a none,b none,c none,d none,t trial", held = said(1).replace('"spared":0,"held":0', '"spared":1,"held":1');
  // one customer's three clouds
  for (const c of clouds.slice(0, 3)) (c as { accountId: string }).accountId = "one"; await round();
  for (const id of ["a", "b", "c"]) answer.set(id, said(1)); await round(); expect(await round()).toBe(calm); expect(brakes()).toBe(0);
  time += 61 * 60_000; for (const c of clouds) (c as { accountId: string }).accountId = `account-${c.id}`; await round();
  for (const id of ["a", "b"]) answer.set(id, said(2)); await round(); expect(await round()).toBe(calm);
  answer.set("c", said(2)); await round(); expect(await round()).toBe(stopped); expect(brakes()).toBe(1); expect(log.mock.calls.filter(call => call[2] === "endings_stopped")).toHaveLength(1);
  // the service starts again: nothing is forgotten, and nothing is said again
  time += 30 * 60_000; g = make(); expect(await round()).toBe(stopped); expect(brakes()).toBe(1);
  // one left running is a find once, not at every look
  answer.set("d", held); await round(); const last = time - POOLS_LOOK_MS; expect(clouds[3]!.managed!.pools).toMatchObject({ spared: 1, provenAt: last });
  answer.set("d", "none"); await round(); answer.set("d", held); while (time < last + 60 * 60_000) expect(await round()).toBe(stopped);
  expect(await round()).toBe(calm); expect(log.mock.calls.filter(call => call[2] === "spared")).toHaveLength(1); expect(brakes()).toBe(1);
});

it("a cloud whose trial turned into a plan is looked at at once, as a paying customer's", async () => {
  let time = 1_000_000, trial = true; const modes: string[] = [];
  const run = async (_id: string, cmd: string) => { if (cmd === WATCH.install) return { ok: true, stdout: "watch installed" }; modes.push(/echo (trial|customer|none) >/.exec(cmd)?.[1] ?? "plain"); return { ok: true, stdout: said(0) }; };
  const guards = (scope: string) => createPoolGuard({ on: true, provider: { run } as never, now: () => time, save: () => {}, log: () => {}, trial: () => trial, mining: () => true, alert: () => {}, names: async () => [], watch: watchScope(scope) });
  const c = { id: "c", serverId: "m_1", accountId: "x", suspended: null, powerSince: 0, managed: {} } as unknown as StoredCloud, g = guards("all");
  await g.step(c, true); time += 15_000; await g.step(c, true); expect(modes).toEqual(["trial"]);
  trial = false; await g.step(c, true); expect(modes).toEqual(["trial", "customer"]); time += 15_000; await g.step(c, true); expect(modes).toHaveLength(2);
  // without the watch the times stay what they were
  trial = true; const plain = { ...c, managed: {} } as unknown as StoredCloud, h = guards("off"); await h.step(plain, true); trial = false; time += 15_000; await h.step(plain, true); expect(modes.slice(2)).toEqual(["plain"]);
});

it("a cloud that does not answer after its rules changed is asked again once a minute, not at every pass", async () => {
  let time = 1_000_000, trial = true, answers = true, looks = 0;
  const run = async (_id: string, cmd: string) => { if (cmd === WATCH.install) return { ok: true, stdout: "watch installed" }; looks++; if (!answers) throw new Error("no answer"); return { ok: true, stdout: said(0) }; };
  const g = createPoolGuard({ on: true, provider: { run } as never, now: () => time, save: () => {}, log: () => {}, trial: () => trial, mining: () => true, alert: () => {}, names: async () => [], watch: watchScope("all") });
  const c = { id: "c", serverId: "m_1", accountId: "x", suspended: null, powerSince: 0, managed: {} } as unknown as StoredCloud;
  await g.step(c, true); trial = false; answers = false; looks = 0;
  for (let pass = 0; pass < 28; pass++) { time += 10_000; await g.step(c, true); }
  expect(looks).toBe(5);
  answers = true; time += 60_000; await g.step(c, true); expect(looks).toBe(6);
  // it answered: the ordinary times are back
  time += 60_000; await g.step(c, true); expect(looks).toBe(6);
});

it("the look ends a miner that talks through a local program or has very many open files", () => {
  const miner = { up: 1, args: ["./a"], exe: "stratum+tcp argon2id_fill", spends: 100, ...RELAYED(3333) };
  for (const out of [1, 2]) for (const name of ["python3", "socat"]) expect(machine({ ...HOME, 20: miner, 21: { up: 1, args: [name], listens: [3333], links: [[3333, "127.0.0.1", 4000], ...Array.from({ length: out }, (_, n) => [5000 + n, "203.0.113.9", 443] as [number, string, number])] } }, false, "trial")).toEqual({ ended: [20], said: expect.stringMatching(/ sure 1$/m) });
  const at8080 = { ...miner, ...RELAYED(8080) }, relay = { up: 1, args: ["python3"], listens: [8080], links: [[8080, "127.0.0.1", 4000], [5000, "203.0.113.9", 443]] as Array<[number, string, number]> };
  expect(machine({ ...HOME, 20: at8080, 21: relay })).toEqual({ ended: [20], said: expect.stringMatching(/^miners 1 .* sure 0\n/) }); expect(machine({ ...HOME, 20: at8080, 21: { ...relay, links: [...relay.links, [8080, "127.0.0.1", 4009]] } }).ended).toEqual([]);
  const engine = machine({ ...HOME, 20: { ...miner, up: 11, args: ["/e/engine"], links: OUT } }), below = machine({ ...HOME, 19: { up: 11, args: ["claude"] }, 20: { ...miner, up: 19, links: OUT } }); expect(engine.ended).toEqual([]); expect(below.ended).toEqual([20]);
  const home = machine({ ...HOME, 11: { up: 10, args: ["node", "/app/dist-server/index.js"], listens: [3333], links: [[3333, "127.0.0.1", 4000], [5000, "203.0.113.9", 443]] }, 20: miner }, false); expect(home.ended).toEqual([]);
  expect(machine({ ...HOME, 20: { ...miner, links: [], files: 9000 } })).toEqual({ ended: [20], said: expect.stringMatching(/^miners 1 .* sure 0$/m) });
  expect(machine({ ...HOME, 20: { up: 11, args: ["q", "-o", "stratum+tcp://a.example:3333", "-u", "me"], spends: 100, files: 9000 } }).said).toMatch(/ sure 1$/m);
});

it.each([[true], [false]])("leaves ordinary work alone: builds, browsers, models, pool words in a shell or an idle program (watched: %s)", watched => {
  const look = (rows: Parameters<typeof machine>[0], trial = true) => machine(rows, trial, watched);
  const honest = look({ ...HOME, 20: { up: 11, args: ["cargo", "build"], exe: "rustc llvm", spends: 100 }, 21: { up: 11, args: ["chrome", "--type=renderer"], exe: "ethash word only", spends: 100 }, 22: { up: 11, args: ["ollama", "serve"], exe: "ggml", spends: 100 },
    23: { up: 11, args: ["rg", "-u", "stratum"], exe: "ripgrep", spends: 100 }, 24: { up: 11, args: ["bash", "-c", "grep -r stratum+tcp://pool --user x"], spends: 100 }, 25: { up: 1, args: ["python3", "server.py"], spends: 100 }, 26: { up: 11, args: ["./idle"], exe: "stratum+tcp randomx" } });
  expect(honest).toEqual({ ended: [], said: expect.stringMatching(/^miners 0 .* sure 0$/m) });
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
  const run = vi.fn(async (_id: string, cmd: string) => { if (cmd === WATCH.install) return { ok: true, stdout: "watch installed" }; most = Math.max(most, ++open); await new Promise<void>(resolve => release.push(resolve)); open--; return { ok: true, stdout: "pools 0 0 0\nminers 0 cpu 1 2" }; });
  const g = createPoolGuard({ on: true, provider: { run } as never, now: () => 1_000_000, save: () => {}, log: () => {}, trial: () => false, mining: () => false, alert: () => {}, names: async () => [], watch: watchScope("all") });
  const clouds = Array.from({ length: 20 }, (_, n) => ({ id: `c${n}`, serverId: `m_${n}`, suspended: null, powerSince: 0, managed: {} }) as unknown as StoredCloud);
  for (const c of [...clouds, ...clouds]) expect(g.look(c, () => true)).toBeUndefined();
  while (clouds.some(c => !c.managed!.pools)) { await new Promise(resolve => setTimeout(resolve, 0)); release.splice(0).forEach(done => done()); }
  expect(run.mock.calls.filter(call => call[1] !== WATCH.install)).toHaveLength(20); expect(most).toBe(6);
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

const NOTHING = { minutes: 10, home: 20, turns: 5, computers: 0, browsers: 0, other: 0, top: null };
const said = (ended: number, sure = ended, id = "a".repeat(16), other = 0) => `pools 0 0 0\nwatch ${JSON.stringify({ v: WATCH.version, id, ended, sure, cpu: [10, 100], cores: 2, traced: false, unjudged: false, spared: 0, held: 0, ten: { ...NOTHING, other }, hour: NOTHING })}`;

it("puts the watch on a machine at the first look, leaves one that is only starting alone, and replaces one that stays silent", async () => {
  const f = guard(); await f.step(); expect(f.installs).toHaveBeenCalledTimes(1);
  f.say(said(0)); for (let n = 0; n < 30; n++) { f.advance(TRIAL_LOOK_MS); await f.step(); } expect(f.installs).toHaveBeenCalledTimes(1);
  f.say("pools 0 0 0\nminers 0 cpu 1 2"); f.wake(); f.advance(1); await f.step(); f.advance(TRIAL_LOOK_MS); await f.step(); expect(f.installs).toHaveBeenCalledTimes(1);
  f.advance(10 * TRIAL_LOOK_MS); await f.step(); expect(f.installs).toHaveBeenCalledTimes(2);
  f.c.serverId = "m_2"; await f.step(); expect(f.installs).toHaveBeenCalledTimes(3);
});

it("a slow install holds up no look", async () => {
  const asked: string[] = [], run = async (id: string, cmd: string) => { if (cmd === WATCH.install) return new Promise<never>(() => {}); asked.push(id); return { ok: true, stdout: "pools 0 0 0\nminers 0 cpu 1 2" }; };
  const g = createPoolGuard({ on: true, provider: { run } as never, now: () => 1_000_000, save: () => {}, log: () => {}, trial: () => true, mining: () => false, alert: () => {}, names: async () => [], watch: watchScope("all") });
  for (let n = 0; n < 30; n++) g.look({ id: `c${n}`, serverId: `m_${n}`, suspended: null, powerSince: 0, managed: {} } as unknown as StoredCloud, () => true);
  await vi.waitFor(() => expect(asked).toHaveLength(30));
});

it("four machines that never answer hold up the others' installs for a minute at most, and one that fell asleep is not woken", async () => {
  vi.useFakeTimers();
  try {
    const got: string[] = [], asleep = new Set(["m_6"]), run = async (id: string, cmd: string) => { if (cmd !== WATCH.install) return { ok: true, stdout: "pools 0 0 0\nminers 0 cpu 1 2" }; got.push(id); return Number(id.slice(2)) < 4 ? new Promise<never>(() => {}) : { ok: true, stdout: "watch installed" }; };
    const g = createPoolGuard({ on: true, provider: { run } as never, now: () => 1_000_000, save: () => {}, log: () => {}, trial: () => true, mining: () => false, alert: () => {}, names: async () => [], watch: watchScope("all") });
    const clouds = Array.from({ length: 9 }, (_, n) => ({ id: `c${n}`, serverId: `m_${n}`, suspended: null, powerSince: 0, managed: {} }) as unknown as StoredCloud); let slept = false;
    for (const c of clouds) g.look(c, () => !(slept && asleep.has(c.serverId!)));
    await vi.advanceTimersByTimeAsync(1000); expect(got).toEqual(["m_0", "m_1", "m_2", "m_3"]); slept = true;
    await vi.advanceTimersByTimeAsync(60_000); expect(got.slice(4)).toEqual(["m_4", "m_5", "m_7", "m_8"]);
    expect(clouds[0]!.managed!.pools!.watch!.triedAt).toBe(0); expect(clouds[6]!.managed!.pools!.watch!.triedAt).toBe(0); expect(clouds[8]!.managed!.pools!.watch!.triedAt).toBe(1_000_000);
  } finally { vi.useRealTimers(); }
});

it("an install that ends after the service closed saves nothing, and a record that cannot be saved brings nothing down", async () => {
  const warned = vi.spyOn(console, "warn").mockImplementation(() => {}), lost = vi.fn(); process.on("unhandledRejection", lost);
  try {
    for (const close of [true, false]) {
      let answer: (said: { ok: boolean; stdout: string }) => void = () => {}, broken = false; const save = vi.fn(() => { if (broken) throw new Error("ENOENT"); });
      const run = (_id: string, cmd: string) => cmd === WATCH.install ? new Promise<{ ok: boolean; stdout: string }>(resolve => { answer = resolve; }) : Promise.resolve({ ok: true, stdout: "pools 0 0 0\nminers 0 cpu 1 2" });
      const g = createPoolGuard({ on: true, provider: { run } as never, now: () => 1_000_000, save, log: () => {}, trial: () => true, mining: () => false, alert: () => {}, names: async () => [], watch: watchScope("all") });
      await g.step({ id: "c", serverId: "m_1", suspended: null, powerSince: 0, managed: {} } as unknown as StoredCloud, true);
      const saved = save.mock.calls.length; broken = true; if (close) g.close(); answer({ ok: false, stdout: "no" }); await new Promise(resolve => setTimeout(resolve, 5));
      expect(save.mock.calls.length - saved).toBe(close ? 0 : 1);
    }
    expect(lost).not.toHaveBeenCalled(); expect(warned).toHaveBeenCalledTimes(1);
  } finally { process.off("unhandledRejection", lost); }
});

it("when the watch cannot judge everything the look ends miners as well, in the same visit, and both count", async () => {
  const read = (json: string) => { const command = watchReadCommand(WATCH.version, "echo LOOKED", "trial").replace(/sudo -n sh -c '[^]*?' 2>\/dev\/null/, `printf %s '${json}'`); return spawnSync("bash", ["-c", command], { encoding: "utf8" }).stdout; };
  const report = (unjudged: boolean, v = WATCH.version) => JSON.stringify({ v, id: "a", traced: false, unjudged });
  expect(read(report(false))).toBe(`watch ${report(false)}\n`); expect(read(report(true))).toBe(`watch ${report(true)}\nLOOKED\n`); expect(read(report(false, "x"))).toBe("LOOKED\n"); expect(read("")).toBe("LOOKED\n");
  const f = guard(); f.say(said(0)); await f.step(); f.say(`${said(0)}\nminers 1 cpu 1 2 sure 1`); f.advance(); await f.step();
  expect(f.mining).toHaveBeenCalledTimes(1); expect(f.c.managed!.pools).toMatchObject({ miners: 1, sure: 1, use: { cores: 2 } }); expect(f.installs).not.toHaveBeenCalled();
});

it("an install that failed is tried at the next looks, then seldom, and the look goes on ending miners itself", async () => {
  const f = guard(); f.installs.mockReturnValue("no"); for (let n = 0; n < 9; n++) { await f.step(); f.advance(TRIAL_LOOK_MS); }
  expect(f.installs).toHaveBeenCalledTimes(4); f.advance(2 * TRIAL_LOOK_MS); await f.step(); expect(f.installs).toHaveBeenCalledTimes(4); f.advance(10 * TRIAL_LOOK_MS); await f.step(); expect(f.installs).toHaveBeenCalledTimes(5);
  f.say("pools 0 0 0\nminers 1 cpu 1 2 sure 1"); f.advance(TRIAL_LOOK_MS); await f.step(); expect(f.mining).toHaveBeenCalledTimes(1);
  const away = guard(); away.say(""); await away.step(); expect(away.installs).not.toHaveBeenCalled();
});

it("a miner the watch ended between two looks blocks a trial, tells of a customer's cloud once, and counts once", async () => {
  const f = guard(); f.say(said(0)); await f.step(); f.say(said(2)); f.advance(); await f.step();
  expect(f.mining).toHaveBeenCalledTimes(1); expect(f.alert.mock.calls.map(call => call.slice(2))).toEqual([["miner", true, 2]]); expect(f.c.managed!.pools).toMatchObject({ miners: 1, sure: 1 });
  f.advance(); await f.step(); expect(f.c.managed!.pools).toMatchObject({ miners: 1, sure: 1, watch: { ended: 2 } });
  const customer = guard(false); for (const n of [0, 1, 1, 3]) { customer.say(said(n)); await customer.step(); customer.advance(); }
  expect(customer.mining).not.toHaveBeenCalled(); expect(customer.alert).toHaveBeenCalledTimes(1);
  const moved = guard(); moved.say(said(1, 0)); await moved.step(); moved.c.serverId = "m_2"; await moved.step(); expect(moved.c.managed!.pools!.miners).toBe(0);
  const like = guard(); like.say(said(1, 0)); await like.step(); expect(like.mining).not.toHaveBeenCalled(); like.say(said(2, 0)); like.advance(); await like.step(); expect(like.mining).toHaveBeenCalledTimes(1);
});

it("the cloud's record holds what its processor is spent on, only while the watch says so", async () => {
  const f = guard(); f.say(said(0, 0, "a".repeat(16), 540)); await f.step();
  expect(f.c.managed!.pools!.use).toEqual({ at: 1_000_000, cores: 2, traced: false, unjudged: false, ten: { ...NOTHING, other: 540 }, hour: NOTHING }); expect(f.installs).not.toHaveBeenCalled();
  f.say("pools 0 0 0\nminers 0 cpu 1 2"); f.advance(); await f.step(); expect(f.c.managed!.pools!.use).toBeUndefined();
});

it("without the switch no cloud gets, reads or records a watch, and its look is the one it had", async () => {
  const id = `c${"0".repeat(24)}`;
  for (const scope of ["", "off", "trials", id]) {
    const f = guard(false, true, scope); f.say(said(3)); for (let n = 0; n < 4; n++) { await f.step(); f.advance(); }
    for (const [, command, seconds] of f.run.mock.calls) { expect(command).toBe(`${poolBlockCommand([])}; ${minerCommand(false)}`); expect(seconds).toBe(25); }
    expect(f.installs).not.toHaveBeenCalled(); expect(f.use).not.toHaveBeenCalled(); expect(f.alert).not.toHaveBeenCalled(); expect(Object.keys(f.c.managed!.pools!).filter(key => key === "watch" || key === "use")).toEqual([]);
  }
  expect(minerCommand(true)).not.toContain("opendirSync"); expect(minerCommand(true, "trial")).toContain("opendirSync");
});

it("the switch takes off, trials, all or cloud ids, and refuses anything else", () => {
  const one = `c${"a1".repeat(12)}`, two = `c${"b2".repeat(12)}`, who = (value?: string) => [[one, true], [one, false], [two, true], [two, false]].map(([id, trial]) => watchScope(value)(id as string, trial as boolean));
  expect(who()).toEqual([false, false, false, false]); expect(who(" off ")).toEqual([false, false, false, false]); expect(who("trials")).toEqual([true, false, true, false]); expect(who("all")).toEqual([true, true, true, true]); expect(who(`${one}, `.replace(", ", ""))).toEqual([true, true, false, false]); expect(who(`${one}, ${two}`)).toEqual([true, true, true, true]);
  for (const bad of ["on", "1", "ALL", "trials,all", `${one},`, "c123", `${one} ${two}`]) expect(() => watchScope(bad), bad).toThrow("Invalid DUSK_MINING_WATCH.");
});

it("a cloud that leaves the scope loses the watch at its next look, tried until it is gone, and an upgrade still queued never lands", async () => {
  const f = guard(true, true, "trials"); f.say(said(0)); await f.step(); expect(f.c.managed!.pools!.watch).toBeTruthy();
  f.scope("off"); f.advance(1000); await f.step(false); expect(f.run).toHaveBeenCalledTimes(1);
  f.say("pools 0 0 0\nminers 0 cpu 1 2"); f.advance(); await f.step(); expect(f.run.mock.calls.at(-1)![1]).toMatch(/disable --now dusk-watch[^]*echo "watch gone"$/); expect(f.c.managed!.pools).toHaveProperty("watch"); expect(f.c.managed!.pools).not.toHaveProperty("use");
  f.say("pools 0 0 0\nminers 0 cpu 1 2\nwatch gone"); f.advance(); await f.step(); expect(f.c.managed!.pools).not.toHaveProperty("watch");
  f.advance(); await f.step(); expect(f.run.mock.calls.at(-1)![1]).toBe(`${poolBlockCommand([])}; ${minerCommand(true)}`); expect(f.installs).not.toHaveBeenCalled();
  f.scope("all"); f.advance(); await f.step(); expect(f.installs).toHaveBeenCalledTimes(1);
});

it("each reading goes to billing in its shape: only full windows, and nothing from a look without one", async () => {
  const f = guard(); f.say(said(0, 0, "a".repeat(16), 540)); await f.step();
  expect(f.use).toHaveBeenCalledTimes(1); expect(f.use.mock.calls[0]![1]).toEqual({ serverId: "m_1", at: 1_000_000, cores: 2, tenMinutes: { from: 1_000_000 - 600_000, to: 1_000_000, seconds: { home: 20, bots: 5, docker: 0, browser: 0, other: 540 } }, hour: null, top: null, traced: false, unjudged: false });
  f.say("pools 0 0 0\nminers 0 cpu 1 2"); f.advance(); await f.step(); expect(f.use).toHaveBeenCalledTimes(1);
  const top = { name: "x", seconds: 500, cores: 0.9, memoryMb: 300, orphan: true, outside: true, steady: true }, young = said(0).replace('"minutes":10', '"minutes":8.9').replace('"top":null', `"top":${JSON.stringify(top)}`);
  f.say(young); f.advance(); await f.step(); expect(f.use.mock.calls[1]![1]).toMatchObject({ tenMinutes: null, top: { seconds: 500, cores: 0.9, memoryMb: 300, orphan: true, longConnection: true } }); expect(f.use.mock.calls[1]![1].top).not.toHaveProperty("name");
  // a miner beyond doubt is blocked, and a blocked trial is not scored
  f.mining.mockImplementation(() => { (f.c as { suspended: string | null }).suspended = "abuse_auto"; return true; }); f.say(said(1)); f.advance(); await f.step(); expect(f.mining).toHaveBeenCalled(); expect(f.use).toHaveBeenCalledTimes(2);
});
