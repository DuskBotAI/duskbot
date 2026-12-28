// The mining guard. InstaBox forbids mining and pauses a machine that reaches a known pool, and repeated pauses put the
// whole workspace at risk, so no cloud may mine. Root on the machine does two things at every look, and bots there have
// no root to undo either: a firewall refuses the pools' servers and anything that opens with a miner's own hello
// (Stratum), whatever server it is for, and a busy process that is a miner is ended. InstaBox's network policy (read
// 2026-12-27) only takes a list of what is allowed, never of what is not. A free trial that mines is blocked; a paying
// customer's cloud keeps running and the operator is told.
import { resolve4, resolve6 } from "node:dns/promises";
import { isIP } from "node:net";
import { shellQuote } from "../../dashboard/server/clouds/bootstrap.ts";
import { visitorAddress } from "../../dashboard/server/billing/trial-risk.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { HOME_NODE_BIN } from "./home.ts";
import type { MachineProvider } from "./provider.ts";

/** servers used only for mining, refused on every port. Only tries at these block a trial by itself */
export const POOL_ADDRESSES: readonly string[] = [
  "69.164.251.242", // bntpool.com, reached by the trial miners of 2026-12-26 and 12-27
  "141.94.96.71", "141.94.96.144", "141.94.96.195", "104.243.43.115", "104.243.33.118", // supportxmr.com (2026-12-27)
  "139.99.69.109", "139.180.185.71", "139.180.209.157", "52.128.244.230", // moneroocean.stream, hashvault.pro, c3pool (2026-12-27)
  "43.134.54.114", // hands out the renamed miner and its settings to trial clouds (2026-12-28)
];
/** Security: these names' owners choose where they point, so an address learned from one is refused only on ports no
 *  ordinary service uses, and tries at it only tell the operator: a name pointed at GitHub blocks nobody */
export const POOL_HOSTS: readonly string[] = ("bntpool.com pool.supportxmr.com pool-fr.supportxmr.com pool-nyc.supportxmr.com gulf.moneroocean.stream xmr-eu1.nanopool.org xmr-us-east1.nanopool.org xmr-asia1.nanopool.org "
  + "pool.hashvault.pro xmrpool.eu mine.c3pool.com auto.c3pool.org rx.unmineable.com stratum-eu.rplant.xyz stratum-na.rplant.xyz stratum-asia.rplant.xyz de.monero.herominers.com de.zephyr.herominers.com "
  + "stratum.ravenminer.com eu.luckpool.net na.luckpool.net ap.luckpool.net mine.zpool.ca xmr.kryptex.network fr-zephyr.miningocean.org donate.v2.xmrig.com donate.ssl.xmrig.com stratum.vipor.net us.vipor.net pool.verus.io").split(" ");

/** how often a running cloud's rules are put back, its refused tries read and its processes looked at */
export const POOLS_LOOK_MS = 5 * 60_000;
/** a free trial is looked at every minute: the miners of 2026-12-28 started within two minutes of a cloud's first start */
export const TRIAL_LOOK_MS = 60_000;
const NAMES_FRESH_MS = 3_600_000, NAME_WAIT_MS = 3_000, NAMED_MAX = 400;
/** refused connections, added up over a machine's looks, that only a miner makes. Nothing else ever connects to these
 *  servers on these ports or says a miner's hello; more than one, so that a single stray packet decides nothing */
export const POOL_TRIES = 3;
/** tries that piled up over a longer gap (a service outage, looks that failed) say nothing about their pace */
const TRIES_WINDOW_MS = 2 * POOLS_LOOK_MS;
/** web, ssh, dns, mail, git, databases, brokers */
const ORDINARY_PORTS = "{ 21, 22, 25, 53, 80, 110, 143, 443, 465, 587, 853, 989, 990, 993, 995, 1433, 1521, 1883, 2525, 3306, 5222, 5432, 5671, 5672, 6379, 6380, 6543, 8883, 9092, 9418, 11211, 27015-27019 }";

export interface PoolState {
  serverId: string; at: number; tries: number;
  /** looks that found a miner running */
  miners?: number;
  /** of those, the looks where it was one beyond doubt, by its own words or the way it was started */
  sure?: number;
  /** looks in a row whose rules did not go in */
  failed?: number;
  /** mining was first seen: enough refused tries, or a miner running */
  seenAt: number | null;
  /** the operator heard of tries at a named pool */
  namedAt?: number | null;
  /** the machine's processor counters at the last look, and how many looks in a row it was flat out */
  cpu?: { busy: number; total: number; flat: number; at?: number } | null;
  /** the operator heard that it runs flat out */
  flatAt?: number | null;
}

export interface PoolResolver { v4(host: string): Promise<string[]>; v6(host: string): Promise<string[]> }
const system: PoolResolver = { v4: resolve4, v6: resolve6 };
export function createPoolNames(resolver: PoolResolver = system, now: () => number = Date.now) {
  const known = new Map<string, string[]>();
  let readAt = -Infinity, reading: Promise<void> | null = null;
  const answer = async (ask: Promise<string[]>) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try { return await Promise.race([ask, new Promise<null>(resolve => { timer = setTimeout(resolve, NAME_WAIT_MS, null); timer.unref?.(); })]); }
    catch { return null; }
    finally { clearTimeout(timer); }
  };
  async function read() {
    await Promise.all(POOL_HOSTS.map(async host => {
      const [v4, v6] = await Promise.all([answer(resolver.v4(host)), answer(resolver.v6(host))]);
      const found = [...v4 ?? [], ...v6 ?? []].filter(address => visitorAddress(address) !== null);
      if (found.length) known.set(host, found);
    }));
    readAt = now();
  }
  /** the servers behind the names, a name that does not answer keeping its last ones; only the very first read is waited for */
  return async (): Promise<string[]> => {
    if (now() - readAt >= NAMES_FRESH_MS) reading ??= read().finally(() => { reading = null; });
    if (readAt === -Infinity) await reading;
    return [...new Set([...known.values()].flat())].sort().slice(0, NAMED_MAX);
  };
}

/** what a miner says first, as text at a fixed place in a packet: Stratum's `mining.*` calls, and the login of the Monero
 *  kind, whose `params` open with a `login`. The places are where the common openings before it end */
const HELLOS: ReadonlyArray<{ at: readonly number[]; text: string }> = [
  { at: [1, 8, 9, 17, 24, 25], text: '"method":"mining.' }, { at: [1, 8, 9, 17, 24, 25], text: '"method":"login","params":{"login"' },
  { at: [1, 10, 11, 18, 28, 29], text: '"method": "mining.' }, { at: [1, 10, 11, 18, 28, 29], text: '"method": "login", "params": {"login"' },
];
/** nft compares at most 16 bytes at once */
const bytesAt = (at: number, text: string) => (text.match(/[^]{1,16}/g) ?? []).map((part, n) => `@ih,${(at + n * 16) * 8},${part.length * 8} 0x${Buffer.from(part, "latin1").toString("hex")}`).join(" ");
const HELLO_RULES = HELLOS.flatMap(({ at, text }) => at.map(place => ` ${bytesAt(place, text)} jump refuse_hello;`)).join("");
/** the machine itself, its containers and private networks */
const NEAR4 = "{ 10.0.0.0/8, 100.64.0.0/10, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12, 192.168.0.0/16 }", NEAR6 = "{ ::1, fc00::/7, fe80::/10 }";

const TABLE = "inet dusk_pools";
const setOf = (name: string, type: string, addresses: string[]) => ` set ${name} { type ${type}; ${addresses.length ? `elements = { ${addresses.join(", ")} }; ` : ""}}\\n`;
/** the rules replaced whole in one transaction, so there is no moment without them; prints the tries the old ones refused:
 *  at a mining-only server, at a named pool, and with a miner's hello */
export function poolBlockCommand(named: readonly string[], always: readonly string[] = POOL_ADDRESSES): string {
  for (const address of [...named, ...always]) if (!isIP(address) || address.includes("%")) throw new Error("pools: bad address");
  const of = (list: readonly string[], kind: number) => list.filter(address => isIP(address) === kind);
  const match = ` ip daddr @always4 jump refuse; ip6 daddr @always6 jump refuse; ip daddr @named4 tcp dport != ${ORDINARY_PORTS} jump refuse_named; ip6 daddr @named6 tcp dport != ${ORDINARY_PORTS} jump refuse_named; meta l4proto tcp @ih,0,8 0x7b jump talk; `;
  const rules = `table ${TABLE}\\ndelete table ${TABLE}\\ntable ${TABLE} {\\n counter tries { }\\n counter named { }\\n counter hello { }\\n`
    + setOf("always4", "ipv4_addr", of(always, 4)) + setOf("always6", "ipv6_addr", of(always, 6)) + setOf("named4", "ipv4_addr", of(named, 4)) + setOf("named6", "ipv6_addr", of(named, 6))
    + ` chain refuse { tcp dport != { 80, 443 } ct state new counter name tries; meta l4proto tcp reject with tcp reset; drop; }\\n`
    + ` chain refuse_named { ct state new counter name named; reject with tcp reset; }\\n`
    + ` chain refuse_hello { counter name hello; reject with tcp reset; }\\n`
    + ` chain talk { ip daddr ${NEAR4} return; ip6 daddr ${NEAR6} return;${HELLO_RULES} }\\n`
    + ` chain sent { type filter hook output priority -10; policy accept;${match}}\\n`
    + ` chain passed { type filter hook forward priority -10; policy accept;${match}}\\n}\\n`;
  const count = (name: string) => `$(sudo -n nft list counter ${TABLE} ${name} 2>/dev/null | sed -n 's/.*packets \\([0-9]*\\).*/\\1/p')`;
  return `export PATH="$PATH:/usr/sbin:/sbin"; tries=${count("tries")}; named=${count("named")}; hello=${count("hello")}; printf '${rules}' | sudo -n nft -f - && echo "pools \${tries:-0} \${named:-0} \${hello:-0}"`;
}

export const POOL_LIFT_COMMAND = `export PATH="$PATH:/usr/sbin:/sbin"; if sudo -n nft list table ${TABLE} >/dev/null 2>&1; then sudo -n nft delete table ${TABLE} || exit 1; fi; echo lifted`;

/** RandomX, the algorithm of the coins worth mining on a processor, switches the processor between all four of its rounding
 *  modes all the time, and hiding that costs a miner nearly all of its speed (github.com/tevador/randomx-sniffer). Other
 *  software stays on one, or on two or three for interval arithmetic. Reads the mode of each process's busiest threads up
 *  to 40 times and prints the processes that use all four. Only a thread that is computing is ever stopped, for well under
 *  a millisecond: one waiting in a call would see it interrupted. A traced thread also stops at every signal it gets, so
 *  those are handed on at once. Each thread has its own child of this script, whose end frees it whatever happened. */
const ROUNDING_SCRIPT = `import ctypes, os, sys, time
libc = ctypes.CDLL(None, use_errno=True)
libc.ptrace.argtypes = [ctypes.c_long, ctypes.c_long, ctypes.c_void_p, ctypes.c_void_p]
libc.ptrace.restype = ctypes.c_long
SEIZE, INTERRUPT, GETFPREGS, CONT, DETACH, WALL = 0x4206, 0x4207, 14, 7, 17, 0x40000000
end = time.monotonic() + 4
def state(pid, tid):
    try:
        f = open("/proc/%s/task/%s/stat" % (pid, tid)).read().rsplit(")", 1)[1].split()
        return f[0], int(f[11]) + int(f[12])
    except (OSError, IndexError, ValueError):
        return "X", 0
def stopped(tid):
    got, status = os.waitpid(tid, WALL | os.WNOHANG)
    if not got:
        return None
    if not os.WIFSTOPPED(status):
        os._exit(0)
    event, signal = status >> 16, os.WSTOPSIG(status)
    if event and signal != 5:
        libc.ptrace(DETACH, tid, None, None)
        os._exit(0)
    return 0 if event else signal
def watch(pid, tid):
    seen, regs, asked, ready = [], ctypes.create_string_buffer(512), False, 0
    if libc.ptrace(SEIZE, tid, None, None) != 0:
        os._exit(0)
    until = time.monotonic() + 0.5
    while True:
        now = time.monotonic()
        over = len(seen) >= 40 or now >= until
        signal = stopped(tid)
        if signal is not None:
            if signal == 0:
                asked = False
                if libc.ptrace(GETFPREGS, tid, None, regs) == 0:
                    seen.append(int.from_bytes(regs.raw[24:28], "little") >> 13 & 3)
            libc.ptrace(DETACH if over else CONT, tid, None, ctypes.c_void_p(signal))
            if over:
                break
            ready = now + 0.004
        elif not asked and (over or now >= ready):
            if state(pid, tid)[0] == "R":
                asked = libc.ptrace(INTERRUPT, tid, None, None) == 0
            elif over and state(pid, tid)[0] != "t":
                break
        if now >= until + 0.1:
            break
        time.sleep(0.0003)
    os._exit(9 if len(seen) >= 12 and len(set(seen)) == 4 and sum(mode != 0 for mode in seen) * 3 >= len(seen) else 0)
def odd(pid, tid):
    child = os.fork()
    if child == 0:
        try:
            watch(pid, tid)
        finally:
            os._exit(0)
    return os.waitstatus_to_exitcode(os.waitpid(child, 0)[1]) == 9
def threads(pid):
    try:
        return {tid: state(pid, tid)[1] for tid in os.listdir("/proc/%s/task" % pid)}
    except OSError:
        return {}
first = {pid: threads(pid) for pid in sys.argv[1:]}
time.sleep(0.3)
for pid, was in first.items():
    now = threads(pid)
    for tid in sorted(now, key=lambda tid: was.get(tid, now[tid]) - now[tid])[:2]:
        if time.monotonic() >= end:
            os._exit(0)
        if now[tid] - was.get(tid, now[tid]) < 3:
            break
        if odd(pid, int(tid)):
            print(pid, flush=True)
            break
`;
/** Runs on the machine as root. A process is a miner when it is busy and its program holds a miner's words, a way to
 *  talk to a pool together with a coin's algorithm (a renamed one still does), it was started the way a miner is, with a
 *  pool's address and a user as switches, or it computes the way only RandomX does. Every word alone, and any text merely about mining, matches nothing. It is ended at
 *  once. Prints how many were ended and the machine's processor counters. */
const MINER_SCRIPT = `const fs = require("fs"), { spawnSync } = require("child_process");
const read = (path) => { try { return fs.readFileSync(path, "latin1"); } catch { return ""; } };
const stat = (pid) => { const text = read("/proc/" + pid + "/stat"), f = text.slice(text.lastIndexOf(")") + 2).split(" "); return f.length > 20 ? { cpu: Number(f[11]) + Number(f[12]), born: f[19] } : null; };
const all = () => new Map(fs.readdirSync("/proc").filter((name) => /^[0-9]+$/.test(name) && Number(name) > 1 && Number(name) !== process.pid).map((pid) => [pid, stat(pid)]));
const TALK = ["stratum+tcp", "stratum+ssl", "mining.subscribe", "mining.authorize", "donate-level", "submit_claimed_hash"];
const COIN = ["randomx", "cryptonight", "ghostrider", "verushash", "yespower", "yescrypt", "kawpow", "argon2/chukwa", "argon2id_fill", "heavyhash", "astrobwt", "minotaurx", "hashrate"];
const holds = (pid) => {
  try {
    const path = "/proc/" + pid + "/exe", size = fs.statSync(path).size;
    if (size > 64 * 1048576) return false;
    const bytes = fs.readFileSync(path);
    return TALK.some((word) => bytes.includes(word)) && COIN.some((word) => bytes.includes(word));
  } catch { return false; }
};
const asks = (pid) => {
  const args = read("/proc/" + pid + "/cmdline").split(String.fromCharCode(0)), pool = /^(?:daemon[+])?stratum[0-9]?[+](?:tcp|ssl|tls|ws|wss)s?:[/][/][^/ ]+:[0-9]+/i, flag = /^(?:-o|-P|--(?:url|pool|pool-url|pool-address|server|proxy))$/;
  const points = args.some((arg, n) => pool.test(arg) && flag.test(args[n - 1] || "") || /^-o/.test(arg) && pool.test(arg.slice(2)) || /^--[a-z-]+=/i.test(arg) && pool.test(arg.slice(arg.indexOf("=") + 1)));
  return points && args.some((arg) => /^(?:-u|-O|--(?:user|userpass|address|wallet|worker|pool-worker|pool-user|pool-pass|rig-id|payout-address|mining-address))(?:=|$)/.test(arg));
};
const before = all();
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
let ended = 0;
const busy = [...all()].map(([pid, now]) => ({ pid, now, was: before.get(pid) })).filter((p) => p.now && p.was && p.now.born === p.was.born && p.now.cpu - p.was.cpu >= 10 && p.now.cpu >= 1000)
  .sort((a, b) => (b.now.cpu - b.was.cpu) - (a.now.cpu - a.was.cpu)).slice(0, 12);
const odd = new Set(process.arch === "x64" && busy.length ? String(spawnSync("/usr/bin/python3", ["-I", "-c", ${JSON.stringify(ROUNDING_SCRIPT)}, ...busy.slice(0, 6).map((p) => p.pid)], { timeout: 8000, encoding: "utf8" }).stdout || "").split(String.fromCharCode(10)) : []);
const row = (pid) => { const text = read("/proc/" + pid + "/stat"), at = text.lastIndexOf(")"); return text ? { name: text.slice(text.indexOf("(") + 1, at), up: text.slice(at + 2).split(" ")[1], home: read("/proc/" + pid + "/cgroup").includes("/omb-home.service"), main: read("/proc/" + pid + "/cmdline").includes("cloud-home-start.js") } : null; };
let sure = 0;
const loops = new Set();
for (const { pid, now } of busy) {
  const known = asks(pid) || holds(pid);
  if (!(known || odd.has(pid)) || (stat(pid) || {}).born !== now.born) continue;
  if (known) for (let up = (row(pid) || {}).up, one = row(up); one && one.home && !one.main && /^(?:ba|da|z|a|k)?sh$/.test(one.name); up = one.up, one = row(up)) loops.add(up);
  try { process.kill(Number(pid), "SIGKILL"); ended++; if (known) sure++; } catch {}
}
for (const pid of loops) try { process.kill(Number(pid), "SIGKILL"); } catch {}
if (sure && SWEEP) {
  const rows = new Map([...all().keys()].map((pid) => [pid, row(pid)]).filter(([, one]) => one));
  const left = new Set([...rows].filter(([, one]) => one.home && one.up === "1" && !one.main).map(([pid]) => pid));
  for (let grew = left.size > 0; grew;) { grew = false; for (const [pid, one] of rows) if (left.has(one.up) && !left.has(pid)) { left.add(pid); grew = true; } }
  for (const pid of left) try { process.kill(Number(pid), "SIGKILL"); } catch {}
}
const cpu = read("/proc/stat").split("\\n")[0].trim().split(/ +/).slice(1, 9).map(Number), total = cpu.reduce((sum, n) => sum + n, 0);
console.log("miners " + ended + " cpu " + (total - cpu[3] - cpu[4]) + " " + total + " sure " + sure);`;
/** `sweep`, on a free trial: everything the home was left running ends with a miner found beyond doubt. On a customer's cloud
 *  only the miner and the shell loop that starts it again do */
export const minerCommand = (sweep: boolean) => `sudo -n ${HOME_NODE_BIN} -e ${shellQuote(`const SWEEP = ${sweep};\n${MINER_SCRIPT}`)}`;

/** a trial that used nearly the whole processor this many looks in a row (two hours): only the operator hears of it */
const FLAT_SHARE = 0.9, FLAT_LOOKS = 24;
/** a program that only computes like a miner may be an honest one: it is ended, and a trial is blocked when it is back.
 *  One that is a miner by its own words, or was started as one, blocks a trial at once */
const MINER_LOOKS = 2;
/** the operator hears once that a machine's rules keep failing */
const RULES_FAILED = 3;
/** looks running at once; the rest wait their turn */
const LOOKS_AT_ONCE = 6;
export type MiningFound = "tries" | "named" | "miner" | "flat" | "rules";
export interface PoolGuardDeps {
  /** false: nothing is looked at, and the rules already in place come off (DUSK_MINING_GUARD=off) */
  on: boolean;
  provider: Pick<MachineProvider, "run">;
  now(): number;
  save(c: StoredCloud): void;
  log(c: StoredCloud, action: string, reason: string, detail?: Record<string, string | number | boolean | null>): void;
  /** on a free trial, and not an account the trial rules leave alone */
  trial(c: StoredCloud): boolean;
  /** blocks the trial; true when it is blocked now */
  mining(c: StoredCloud, since: number): boolean;
  alert(c: StoredCloud, since: number, found: MiningFound, blocked: boolean, count: number): void;
  names(): Promise<string[]>;
}
export function createPoolGuard(deps: PoolGuardDeps) {
  const looking = new Set<string>(), waiting: Array<() => void> = [];
  let running = 0, closed = false;
  const guard = {
    close() { closed = true; },
    /** a look on its own time, so no pass over the clouds ever waits for one */
    look(c: StoredCloud, up: () => boolean): void {
      if (closed || looking.has(c.id) || !up() || !due(c)) return;
      looking.add(c.id);
      void (async () => {
        if (running >= LOOKS_AT_ONCE) await new Promise<void>(resolve => waiting.push(resolve)); else running++;
        try { await guard.step(c, up()); }
        catch (error) { console.warn(`managed: the mining check of ${c.id} failed: ${(error as Error).message}`); }
        finally { looking.delete(c.id); const next = waiting.shift(); if (next) next(); else running--; }
      })();
    },
    /** one look at a running cloud: right after each wake, then every POOLS_LOOK_MS, a free trial every TRIAL_LOOK_MS */
    async step(c: StoredCloud, up: boolean): Promise<void> {
      const b = c.managed, serverId = c.serverId;
      if (closed || !b || !serverId || !up || c.suspended !== null) return;
      const last = b.pools?.serverId === serverId ? b.pools : null, t = deps.now();
      if (!deps.on) {
        if (!b.pools || last && t - last.at < 60_000) return;
        const lifted = last ? await deps.provider.run(serverId, POOL_LIFT_COMMAND, 15).catch(() => null) : null;
        if (last && !lifted?.ok) last.at = t; else b.pools = null;
        deps.save(c);
        return;
      }
      if (!due(c)) return;
      const done = await deps.provider.run(serverId, `${poolBlockCommand(await deps.names())}; ${minerCommand(deps.trial(c))}`, 25).catch(() => null);
      if (closed || c.serverId !== serverId || c.managed !== b || c.suspended !== null) return;
      const out = done?.stdout ?? "", read = /^pools (\d+) (\d+)(?: (\d+))?$/m.exec(out), look = /^miners (\d+) cpu (\d+) (\d+)(?: sure (\d+))?$/m.exec(out), recent = !!last && t - last.at <= TRIES_WINDOW_MS;
      const tries = read && recent ? Number(read[1]) + Number(read[3] ?? 0) : 0, named = read && recent ? Number(read[2]) : 0, miners = look ? Number(look[1]) : 0;
      const next: PoolState = { serverId, at: t, tries: (last?.tries ?? 0) + tries, seenAt: last?.seenAt ?? null, miners: (last?.miners ?? 0) + (miners ? 1 : 0), sure: (last?.sure ?? 0) + (Number(look?.[4] ?? 0) ? 1 : 0),
        failed: read ? 0 : (last?.failed ?? 0) + (look ? 1 : 0), namedAt: last?.namedAt ?? null, flatAt: last?.flatAt ?? null, cpu: null };
      b.pools = next;
      if (look) {
        const busy = Number(look[2]), total = Number(look[3]), was = recent ? last?.cpu : null, spent = was ? total - was.total : 0;
        // measured over whole POOLS_LOOK_MS stretches, however often it is looked at
        next.cpu = was?.at !== undefined && t - was.at < POOLS_LOOK_MS ? was : { busy, total, at: t, flat: was && spent > 0 && (busy - was.busy) / spent >= FLAT_SHARE ? was.flat + 1 : 0 };
      }
      const trial = deps.trial(c);
      if (next.tries >= POOL_TRIES || miners > 0 || next.seenAt !== null) {
        const first = next.seenAt === null, count = miners || next.tries;
        next.seenAt ??= t;
        const blocked = trial && (next.tries >= POOL_TRIES || next.sure! > 0 || next.miners! >= MINER_LOOKS) && deps.mining(c, next.seenAt);
        if (first || blocked) deps.log(c, "mining_refused", blocked ? "blocked" : "seen", { tries: next.tries, miners });
        // a trial's one alert is its block; a paying customer's cloud is never blocked, so it tells at once
        if (trial ? blocked : first) deps.alert(c, next.seenAt, miners ? "miner" : "tries", blocked, count);
      } else if (named >= POOL_TRIES && next.namedAt === null) {
        next.namedAt = t;
        deps.log(c, "mining_refused", "seen", { tries: named }); deps.alert(c, t, "named", false, named);
      } else if (trial && (next.cpu?.flat ?? 0) >= FLAT_LOOKS && !next.flatAt) {
        next.flatAt = t;
        deps.log(c, "mining_refused", "flat_out", { looks: next.cpu!.flat }); deps.alert(c, t, "flat", false, next.cpu!.flat);
      }
      if (next.failed === RULES_FAILED && last?.failed !== RULES_FAILED) { deps.log(c, "mining_refused", "rules_failed", {}); deps.alert(c, t, "rules", false, RULES_FAILED); }
      deps.save(c);
    },
  };
  function due(c: StoredCloud) {
    const last = c.managed?.pools;
    return !deps.on || !last || last.serverId !== c.serverId || last.at < c.powerSince || deps.now() - last.at >= (deps.trial(c) ? TRIAL_LOOK_MS : POOLS_LOOK_MS);
  }
  return guard;
}
