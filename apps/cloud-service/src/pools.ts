// The mining guard. InstaBox forbids mining and pauses a machine that reaches a known pool, and repeated pauses put the
// whole workspace at risk, so no cloud may mine. Root on the machine does two things at every look, and bots there have
// no root to undo either: a firewall refuses the pools' servers and anything that opens with a miner's own hello
// (Stratum), whatever server it is for, and a busy process that is a miner is ended. Between looks a service on the
// machine (watch.ts) does the ending within seconds; the look itself does it only where that service is not running. InstaBox's network policy (read
// 2026-12-27) only takes a list of what is allowed, never of what is not. A free trial that mines is blocked; a paying
// customer's cloud keeps running and the operator is told.
import { resolve4, resolve6 } from "node:dns/promises";
import { isIP } from "node:net";
import { shellQuote } from "../../dashboard/server/clouds/bootstrap.ts";
import { visitorAddress } from "../../dashboard/server/billing/trial-risk.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { HOME_NODE_BIN } from "./home.ts";
import type { MachineUse as TrialUse } from "../../dashboard/server/billing/trial-use.ts";
import type { MachineUse } from "./machine-use.ts";
import type { MachineProvider } from "./provider.ts";
import { ROUNDING_SCRIPT } from "./rounding.ts";
import { COIN_WORDS, FILES_READ, SERVICE_PORTS, TALK_WORDS } from "./mining-words.ts";
import { readWatch, trialUseOf, WATCH_REMOVE, watchPackage, watchReadCommand, type WatchMode, type WatchScope } from "./watch.ts";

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
  /** the machine's own watch, only while one may be there: the version put there, what its report had counted at the last look, and the tries to install it */
  watch?: { version: string | null; id: string | null; ended: number; sure: number; triedAt: number | null; tries: number } | null;
  /** what the machine's processor is spent on, from the watch's last report */
  use?: MachineUse | null;
  /** finds of the watch that were only reported and still run */
  spared?: number;
  /** and the proven ones among them */
  held?: number;
  /** what the watch was last told it may end */
  mode?: WatchMode;
  /** a paying customer's cloud: when a proven miner was last found there */
  provenAt?: number;
  /** endings on paying customers' clouds were stopped then, until this time */
  stoppedUntil?: number;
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

/** how a look tells a miner: `judge` defines the questions, `asks` puts them to one busy process, `found` holds the answer */
interface LookRules { judge: string; busy: number; asks: string; found: string; also: string }
/** Runs on the machine as root. A process is a miner when it is busy and its program holds a miner's words, a way to
 *  talk to a pool together with a coin's algorithm (a renamed one still does), it was started the way a miner is, with a
 *  pool's address and a user as switches, or it computes the way only RandomX does. Every word alone, and any text merely about mining, matches nothing. It is ended at
 *  once. Prints how many were ended and the machine's processor counters. */
const LOOK: LookRules = { busy: 12, asks: "const known = asks(pid) || holds(pid);", found: "known", also: "", judge: `const TALK = ["stratum+tcp", "stratum+ssl", "mining.subscribe", "mining.authorize", "donate-level", "submit_claimed_hash"];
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
` };
/** the same on a cloud of the watch, by the watch's own rules */
const WATCH_LOOK: LookRules = { busy: 40, found: "what", also: '\nconsole.log("spared " + spared + " " + held);',
  asks: 'const what = Date.now() < until && mines(pid) || (odd.has(pid) ? "like" : ""), known = what === "proven" || what === "sure";\n  if (what && !ENDS.includes(what)) { spared++; if (what === "proven") held++; continue; }', judge: `const TALK = ${JSON.stringify(TALK_WORDS)}, COIN = ${JSON.stringify(COIN_WORDS)}, ORDINARY = new Set(${JSON.stringify(SERVICE_PORTS)}), FILES = ${FILES_READ}, until = Date.now() + 14000;
const link = (path) => { try { return fs.readlinkSync(path); } catch { return ""; } };
const letter = (code) => code >= 48 && code <= 57 || code >= 65 && code <= 90 || code >= 97 && code <= 122;
const whole = (bytes, word) => { for (let at = bytes.indexOf(word); at >= 0; at = bytes.indexOf(word, at + 1)) if (!letter(bytes[at - 1]) && !letter(bytes[at + word.length])) return true; return false; };
const known = new Map();
const holds = (pid) => {
  try {
    const path = "/proc/" + pid + "/exe", info = fs.statSync(path), key = [info.dev, info.ino, info.size].join();
    if (info.size > 64 * 1048576) return false;
    if (info.ino && known.has(key)) return known.get(key);
    const bytes = fs.readFileSync(path), has = TALK.some((word) => whole(bytes, word)) && COIN.some((word) => whole(bytes, word));
    known.set(key, has);
    return has;
  } catch { return false; }
};
const asks = (pid) => {
  const args = read("/proc/" + pid + "/cmdline").split(String.fromCharCode(0)), pool = /^(?:daemon[+])?stratum[0-9]?[+](?:tcp|ssl|tls|ws|wss)s?:[/][/]([^/ ]+):([0-9]+)/i, flag = /^(?:-o|-P|--(?:url|pool|pool-url|pool-address|server|proxy))$/;
  if (/^(?:python|pypy|node|nodejs|bun|deno|perl|ruby|php|lua|java)[0-9.]*$/.test(link("/proc/" + pid + "/exe").split("/").pop()) && args.length > 3 && !args[2].startsWith("-")) return null;
  if (!args.some((arg) => /^(?:-u|-O|--(?:user|userpass|address|wallet|worker|pool-worker|pool-user|pool-pass|rig-id|payout-address|mining-address))(?:=|$)/.test(arg))) return null;
  for (const [n, arg] of args.entries()) {
    const found = flag.test(args[n - 1] || "") ? pool.exec(arg) : /^-o/.test(arg) ? pool.exec(arg.slice(2)) : /^--[a-z-]+=/i.test(arg) ? pool.exec(arg.slice(arg.indexOf("=") + 1)) : null;
    if (found) return { host: found[1].split("@").pop(), port: Number(found[2]) };
  }
  return null;
};
const sockets = (pid) => {
  const out = { held: new Set(), many: false };
  try {
    const files = fs.opendirSync("/proc/" + pid + "/fd");
    let n = 0;
    for (let one = files.readSync(); one; one = files.readSync()) {
      if (++n > FILES) { out.many = true; break; }
      const to = link("/proc/" + pid + "/fd/" + one.name);
      if (to.startsWith("socket:[")) out.held.add(to.slice(8, -1));
    }
    files.closeSync();
  } catch {}
  return out;
};
const plain = (hex) => { const b = hex.match(/../g).map((two) => parseInt(two, 16)); return b.length === 4 ? b.reverse().join(".") : hex.startsWith("0000000000000000FFFF0000") ? b.slice(12).reverse().join(".") : ""; };
const open = (address) => { const ip = plain(address); return ip ? !/^(?:0|10|127|169[.]254|192[.]168|172[.](?:1[6-9]|2[0-9]|3[01])|100[.](?:6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7]))[.]/.test(ip) : !/^(?:0{24}|0{8}.*|.{6}F[CDcd]|.{4}[89ABab].FE)/.test(address); };
const tables = new Map();
const table = (pid) => {
  const net = link("/proc/" + pid + "/ns/net") || pid;
  if (!tables.has(net)) {
    const links = new Map(), ends = new Map(), listens = new Set();
    for (const file of ["tcp", "tcp6"]) for (const line of read("/proc/" + pid + "/net/" + file).split("\\n").slice(1)) {
      const f = line.trim().split(/ +/);
      if (f[3] === "0A") listens.add(f[1].split(":")[1]);
      if (f[3] !== "01") continue;
      const own = f[1].split(":")[1], [address, far] = f[2].split(":");
      links.set(f[9], { own, address, far });
      if (!open(address)) ends.set(own + far, f[9]);
    }
    tables.set(net, { links, ends, listens });
  }
  return tables.get(net);
};
const reaches = (pid, held) => { const { links, listens } = table(pid); return [...held].map((inode) => links.get(inode)).filter((one) => one && !listens.has(one.own)); };
const group = (pid) => read("/proc/" + pid + "/cgroup");
let spared = 0, held = 0, engines = null;
const file = (pid) => { try { const info = fs.statSync("/proc/" + pid + "/exe"); return [info.dev, info.ino].join(); } catch { return pid; } };
const wraps = (pid) => /^(?:(?:ba|da|z|a|k)?sh|bwrap|socat|nice|env|timeout|nohup|setsid)$/.test(link("/proc/" + pid + "/exe").split("/").pop());
/** the engine of a bot's turn: an agent may know the words from its own safety rules */
const engine = (pid) => {
  if (!engines) {
    engines = new Set();
    for (const one of all().keys()) {
      let at = row(one);
      if (!at || !at.home || at.main || wraps(one)) continue;
      let up = at.up, over = row(up);
      while (over && !over.main && !(row(over.up) || {}).main && wraps(up)) { up = over.up; over = row(up); }
      if (over && !over.main && (row(over.up) || {}).main) engines.add(file(one));
    }
  }
  return engines.has(file(pid));
};
/** as the watch's own judge (watch-script.ts) */
const mines = (pid) => {
  const told = asks(pid), words = !told && holds(pid);
  if (!told && !words || words && engine(pid)) return null;
  const mine = sockets(pid), odd = (one) => !ORDINARY.has(parseInt(one.far, 16));
  if (told) return mine.many || [...mine.held].some((inode) => { const one = table(pid).links.get(inode); return one && parseInt(one.far, 16) === told.port && (!/^[0-9.]+$/.test(told.host) || plain(one.address) === told.host); }) ? "proven" : null;
  const out = reaches(pid, mine.held), ends = (one) => table(pid).ends.get(one.far + one.own);
  if (out.some((one) => odd(one) && open(one.address))) return "sure";
  const oddly = new Set(out.filter(odd).map(ends)), wanted = new Set(out.map(ends).filter(Boolean)), unit = group(pid);
  for (const one of wanted.size ? all().keys() : []) {
    if (Date.now() > until) break;
    if (one === pid || group(one) !== unit) continue;
    const at = row(one);
    if (at && (at.main || (row(at.up) || {}).main)) continue;
    const theirs = sockets(one);
    const met = [...theirs.held].filter((inode) => wanted.has(inode)), beyond = reaches(one, theirs.held).filter((link) => open(link.address));
    if (theirs.many && oddly.size || beyond.length && met.some((inode) => oddly.has(inode))) return "sure";
    const taken = [...theirs.held].map((inode) => table(pid).links.get(inode)).filter((link) => link && table(pid).listens.has(link.own));
    if (met.length && beyond.length && beyond.length <= met.length && taken.length === met.length) return "like";
  }
  return mine.many ? "like" : null;
};
` };
/** runs on the machine as root, ends the miners among the busy processes and prints how many, and the processor counters */
const minerScript = (rules: LookRules) => `const fs = require("fs"), { spawnSync } = require("child_process");
const read = (path) => { try { return fs.readFileSync(path, "latin1"); } catch { return ""; } };
const stat = (pid) => { const text = read("/proc/" + pid + "/stat"), f = text.slice(text.lastIndexOf(")") + 2).split(" "); return f.length > 20 ? { cpu: Number(f[11]) + Number(f[12]), born: f[19] } : null; };
const all = () => new Map(fs.readdirSync("/proc").filter((name) => /^[0-9]+$/.test(name) && Number(name) > 1 && Number(name) !== process.pid).map((pid) => [pid, stat(pid)]));
${rules.judge}const before = all();
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
let ended = 0;
const busy = [...all()].map(([pid, now]) => ({ pid, now, was: before.get(pid) })).filter((p) => p.now && p.was && p.now.born === p.was.born && p.now.cpu - p.was.cpu >= 10 && p.now.cpu >= 1000)
  .sort((a, b) => (b.now.cpu - b.was.cpu) - (a.now.cpu - a.was.cpu)).slice(0, ${rules.busy});
const odd = new Set(process.arch === "x64" && busy.length ? String(spawnSync("/usr/bin/python3", ["-I", "-c", ${JSON.stringify(ROUNDING_SCRIPT)}, ...busy.slice(0, 6).map((p) => p.pid)], { timeout: 8000, encoding: "utf8" }).stdout || "").split(String.fromCharCode(10)) : []);
const row = (pid) => { const text = read("/proc/" + pid + "/stat"), at = text.lastIndexOf(")"); return text ? { name: text.slice(text.indexOf("(") + 1, at), up: text.slice(at + 2).split(" ")[1], home: read("/proc/" + pid + "/cgroup").includes("/omb-home.service"), main: read("/proc/" + pid + "/cmdline").includes("cloud-home-start.js") } : null; };
let sure = 0;
const loops = new Set();
for (const { pid, now } of busy) {
  ${rules.asks}
  if (!(${rules.found} || odd.has(pid)) || (stat(pid) || {}).born !== now.born) continue;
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
console.log("miners " + ended + " cpu " + (total - cpu[3] - cpu[4]) + " " + total + " sure " + sure);${rules.also}`;
/** `sweep`, on a free trial: everything the home was left running ends with a miner found beyond doubt. On a customer's cloud
 *  only the miner and the shell loop that starts it again do `watched`: whose cloud of the watch it is */
export const minerCommand = (sweep: boolean, watched?: WatchMode) => `sudo -n ${HOME_NODE_BIN} -e ${shellQuote(`const SWEEP = ${sweep};\n${watched ? `const ENDS = ${JSON.stringify(WATCH_ENDS[watched])};\n` : ""}${minerScript(watched ? WATCH_LOOK : LOOK)}`)}`;
/** as the watch's own ENDS */
const WATCH_ENDS: Record<WatchMode, string[]> = { trial: ["proven", "sure", "like"], customer: ["proven"], none: [] };

/** a trial that used nearly the whole processor this many looks in a row (two hours): only the operator hears of it */
const FLAT_SHARE = 0.9, FLAT_LOOKS = 24;
/** a program that only computes like a miner may be an honest one: it is ended, and a trial is blocked when it is back.
 *  One that is a miner by its own words, or was started as one, blocks a trial at once */
const MINER_LOOKS = 2;
/** the operator hears once that a machine's rules keep failing */
const RULES_FAILED = 3;
/** finds at this many paying customers at once are more likely our mistake than theirs: endings stop there for a while */
const BRAKE_CUSTOMERS = 3, BRAKE_MS = 60 * 60_000;
/** a cloud whose trial became a plan, or whose endings are stopped, is told so at once; one that does not answer, this often */
const MODE_WAIT_MS = 10_000;
/** a watch that did not start is installed again this often, and the log says so once after WATCH_FAILED tries in a row */
const WATCH_AGAIN_MS = 10 * 60_000, WATCH_FAILED = 3;
/** looks running at once; the rest wait their turn */
const LOOKS_AT_ONCE = 6;
/** installs run beside the looks, so a slow one holds none up */
const INSTALLS_AT_ONCE = 4, INSTALL_SECONDS = 60;
/** the answer, or null once it took too long: its slot is free again then, whatever becomes of it */
async function within<T>(seconds: number, work: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([work, new Promise<null>(resolve => { timer = setTimeout(resolve, seconds * 1000, null); timer.unref?.(); })]); }
  finally { clearTimeout(timer); }
}
function turns(most: number) {
  const waiting: Array<() => void> = [];
  let running = 0;
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (running >= most) await new Promise<void>(resolve => waiting.push(resolve)); else running++;
    try { return await work(); }
    finally { const next = waiting.shift(); if (next) next(); else running--; }
  };
}
export type MiningFound = "tries" | "named" | "miner" | "flat" | "rules" | "brake";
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
  /** the clouds the watch looks after (DUSK_MINING_WATCH); none by default */
  watch?: WatchScope;
  /** every cloud, to know after a restart what was found just before it */
  clouds?(): readonly StoredCloud[];
  /** a reading of the watch, for billing; true when it paused the trial */
  use?(c: StoredCloud, use: TrialUse): boolean;
}
export function createPoolGuard(deps: PoolGuardDeps) {
  const looking = new Set<string>(), looks = turns(LOOKS_AT_ONCE), installs = turns(INSTALLS_AT_ONCE);
  let closed = false;
  const watch = watchPackage(), watched = (c: StoredCloud) => deps.watch?.(c.id, deps.trial(c)) ?? false;
  /** clouds whose last look brought no answer */
  const silent = new Set<string>();
  /** paying customers with a find within the hour, and until when endings are stopped */
  const finds = new Map<string, number>();
  let stoppedUntil: number | null = null;
  const stopped = () => {
    if (stoppedUntil === null) {
      stoppedUntil = 0;
      for (const { accountId, managed } of deps.clouds?.() ?? []) {
        const { provenAt = -Infinity, stoppedUntil: until = 0 } = managed?.pools ?? {};
        if (deps.now() - provenAt < BRAKE_MS) finds.set(accountId, Math.max(provenAt, finds.get(accountId) ?? 0));
        stoppedUntil = Math.max(stoppedUntil, until);
      }
    }
    return deps.now() < stoppedUntil;
  };
  /** a proven miner on a paying customer's cloud */
  const found = (c: StoredCloud, state: PoolState) => {
    const on = stopped(), t = deps.now();
    state.provenAt = t; finds.set(c.accountId, t);
    for (const [id, at] of finds) if (t - at >= BRAKE_MS) finds.delete(id);
    if (!on && finds.size < BRAKE_CUSTOMERS) return;
    state.stoppedUntil = stoppedUntil = t + BRAKE_MS;
    if (!on) { deps.log(c, "mining_refused", "endings_stopped", { customers: finds.size }); deps.alert(c, t, "brake", false, finds.size); }
  };
  const modeOf = (c: StoredCloud): WatchMode => deps.trial(c) ? "trial" : stopped() ? "none" : "customer";
  const guard = {
    close() { closed = true; },
    /** a look on its own time, so no pass over the clouds ever waits for one */
    look(c: StoredCloud, up: () => boolean): void {
      if (closed || looking.has(c.id) || !up() || !due(c)) return;
      looking.add(c.id);
      void looks(() => guard.step(c, up(), up)).catch(error => { console.warn(`managed: the mining check of ${c.id} failed: ${(error as Error).message}`); }).finally(() => { looking.delete(c.id); });
    },
    /** one look at a running cloud: right after each wake, then every POOLS_LOOK_MS, a free trial every TRIAL_LOOK_MS */
    async step(c: StoredCloud, up: boolean, awake: () => boolean = () => up): Promise<void> {
      const b = c.managed, serverId = c.serverId;
      if (closed || !b || !serverId || !up || c.suspended !== null) return;
      const last = b.pools?.serverId === serverId ? b.pools : null, t = deps.now();
      if (!deps.on) {
        if (!b.pools || last && t - last.at < 60_000) return;
        const lifted = last ? await (last.watch ? deps.provider.run(serverId, `${WATCH_REMOVE}; ${POOL_LIFT_COMMAND}`, 30) : deps.provider.run(serverId, POOL_LIFT_COMMAND, 15)).catch(() => null) : null;
        if (last && !lifted?.ok) last.at = t; else b.pools = null;
        deps.save(c);
        return;
      }
      if (!due(c)) return;
      const kept = b.pools?.watch ?? null, scoped = watched(c), sweep = deps.trial(c), mode = scoped ? modeOf(c) : "customer";
      const rest = scoped ? watchReadCommand(watch.version, minerCommand(sweep, mode), mode) : `${minerCommand(sweep)}${kept ? `; ${WATCH_REMOVE}; echo "watch gone"` : ""}`;
      const done = await deps.provider.run(serverId, `${poolBlockCommand(await deps.names())}; ${rest}`, 25).catch(() => null);
      if (closed || c.serverId !== serverId || c.managed !== b || c.suspended !== null) return;
      const out = done?.stdout ?? "", read = /^pools (\d+) (\d+)(?: (\d+))?$/m.exec(out), look = /^miners (\d+) cpu (\d+) (\d+)(?: sure (\d+))?$/m.exec(out), recent = !!last && t - last.at <= TRIES_WINDOW_MS;
      const report = scoped ? readWatch(out, watch.version, t) : null, gone = !scoped && /^watch gone$/m.test(out), since = report && kept?.id === report.id ? kept : { ended: 0, sure: 0 };
      const tries = read && recent ? Number(read[1]) + Number(read[3] ?? 0) : 0, named = read && recent ? Number(read[2]) : 0;
      const miners = (report ? Math.max(0, report.ended - since.ended) : 0) + Number(look?.[1] ?? 0), sure = !!report && report.sure > since.sure || Number(look?.[4] ?? 0) > 0;
      const counters = report ? { busy: report.busy, total: report.total } : look ? { busy: Number(look[2]), total: Number(look[3]) } : null;
      if (counters) silent.delete(c.id); else silent.add(c.id);
      const next: PoolState = { serverId, at: t, tries: (last?.tries ?? 0) + tries, seenAt: last?.seenAt ?? null, miners: (last?.miners ?? 0) + (miners ? 1 : 0), sure: (last?.sure ?? 0) + (sure ? 1 : 0),
        failed: read ? 0 : (last?.failed ?? 0) + (counters ? 1 : 0), namedAt: last?.namedAt ?? null, flatAt: last?.flatAt ?? null, cpu: null };
      const there = report ? { version: watch.version, id: report.id, ended: report.ended, sure: report.sure, triedAt: null, tries: 0 } : gone ? null : last || !kept ? kept : { ...kept, version: null, triedAt: null, tries: 0 };
      if (there) next.watch = there;
      if (report) next.use = report.use;
      if (scoped) {
        const left = /^spared (\d+) (\d+)$/m.exec(out), before = b.pools;
        // one that did not answer was not told
        const told = counters ? mode : last?.mode;
        if (told) next.mode = told;
        const spared = counters ? Math.max(report?.spared ?? 0, Number(left?.[1] ?? 0)) : last?.spared ?? 0, held = counters ? Math.max(report?.held ?? 0, Number(left?.[2] ?? 0)) : last?.held ?? 0;
        if (spared) next.spared = spared;
        if (held) next.held = held;
        if (spared && !last?.spared) deps.log(c, "mining_refused", "spared", { programs: spared });
        if (before?.provenAt !== undefined) next.provenAt = before.provenAt;
        if (before?.stoppedUntil !== undefined) next.stoppedUntil = before.stoppedUntil;
        if (!sweep && (sure || held > (last?.held ?? 0))) found(c, next);
      }
      b.pools = next;
      if (counters) {
        const { busy, total } = counters, was = recent ? last?.cpu : null, spent = was ? total - was.total : 0;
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
      if (scoped && counters && !report && c.suspended === null) install(c, next, awake);
      if (report && c.suspended === null) deps.use?.(c, trialUseOf(report.use, serverId));
    },
  };
  /** puts the watch on a machine without this version of it at once; one that has it may only be starting, so it gets a while */
  function install(c: StoredCloud, state: PoolState, awake: () => boolean): void {
    const t = deps.now(), had = state.watch, wait = had?.version === watch.version;
    if (wait && had.triedAt !== null && t - had.triedAt < WATCH_AGAIN_MS) return;
    // the version is what was sent last; triedAt starts the wait for its first report, also after a wake
    const next = state.watch = { version: watch.version, id: had?.id ?? null, ended: had?.ended ?? 0, sure: had?.sure ?? 0, triedAt: t, tries: wait ? had.tries + 1 : 0 };
    deps.save(c);
    if (next.tries === WATCH_FAILED) deps.log(c, "mining_refused", "watch_failed", { tries: WATCH_FAILED });
    if (wait && had.triedAt === null) return;
    void installs(async () => {
      // a command would wake a machine that went to sleep while this waited
      if (closed || c.suspended !== null || c.serverId !== state.serverId || !watched(c) || !awake()) return false;
      return (await within(INSTALL_SECONDS, deps.provider.run(state.serverId, watch.install, INSTALL_SECONDS)))?.stdout.includes("watch installed") ?? false;
    }).catch(error => { console.warn(`managed: installing the watch on ${c.id} failed: ${(error as Error).message}`); return false; }).then(done => {
      const now = c.managed?.pools?.watch;
      if (closed || done || next.tries >= WATCH_FAILED || !now || now.triedAt !== t) return;
      now.triedAt = 0;
      deps.save(c);
    }).catch(error => { console.warn(`managed: the watch of ${c.id} could not be recorded: ${(error as Error).message}`); });
  }
  function due(c: StoredCloud) {
    const last = c.managed?.pools;
    if (deps.on && last?.mode && last.serverId === c.serverId && watched(c) && last.mode !== modeOf(c)
      && deps.now() - last.at >= (silent.has(c.id) ? TRIAL_LOOK_MS : MODE_WAIT_MS)) return true;
    return !deps.on || !last || last.serverId !== c.serverId || last.at < c.powerSince || deps.now() - last.at >= (deps.trial(c) ? TRIAL_LOOK_MS : POOLS_LOOK_MS);
  }
  return guard;
}
