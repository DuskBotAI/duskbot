// the watch's own program over a made-up /proc and clock: what it ends, how fast, what it leaves alone, what it reports
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { MachineUse } from "./machine-use.ts";
import { ROUNDING_SCRIPT } from "./rounding.ts";
import { WATCH_SCRIPT } from "./watch-script.ts";
import { readWatch, WATCH_REMOVE, watchPackage, watchReadCommand } from "./watch.ts";

interface Program {
  pid: number; up?: number; args?: string[]; exe?: string; cwd?: string; uid?: number; group?: string;
  /** seconds after the start of the test it begins and ends, and the processors it uses meanwhile */
  from?: number; to?: number; cores?: number; memoryMb?: number; diskMbPerMinute?: number;
  /** comes back this long after it is ended, as long as its parent lives */
  back?: number;
  /** a new copy every so many seconds, each running that long, reaped by its parent */
  every?: number;
  /** the program its time lands on instead, when what ran it was as short-lived */
  reaper?: number;
  /** where in its file the part it runs lies */
  mapAt?: number;
  libs?: string[]; mem?: string; deleted?: boolean;
  /** its standard input, a file; who traces it; the cgroup docker moves it to; its own network */
  stdin?: string; tracer?: number; movedTo?: string; net?: string;
  /** ports it listens on; open files besides, which the watch only counts */
  listens?: number[]; files?: number;
  /** established connections: own port, address, port */
  links?: Array<[number, string, number]>;
}
interface Scene { script?: string; files?: Record<string, string | { pad: number; tail: string }>; programs: Program[]; until?: number; cores?: number; mode?: "trial" | "customer" | "none" }
const DRIVER = String.raw`
import json, os, shutil, sys, time
scene = json.load(sys.stdin); base = sys.argv[1]; HZ = os.sysconf("SC_CLK_TCK")
space = {"__name__": "watch"}; exec(compile(scene["script"], "watch.py", "exec"), space); space["FILES"] = 50 if any("files" in one for one in scene["programs"]) else space["FILES"]
proc = base + "/proc"; os.makedirs(proc)
for name, content in scene["files"].items():
    path = base + name; os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        if isinstance(content, dict): f.seek(content["pad"]); content = content["tail"]
        f.write(content.encode())
real = lambda path: base + path if os.path.exists(base + path) else path
def link(to, path):
    if os.path.lexists(path): os.unlink(path)
    os.symlink(to, path)
def put(path, text):
    with open(path, "w") as f: f.write(text)
alive, ended, spare, starts, nets = {}, [], [50000], {}, {}
for one in scene["programs"]: one.setdefault("from", 0); one["reaped"] = 0
def address(ip): return "%02X%02X%02X%02X" % tuple(reversed([int(n) for n in ip.split(".")]))
def write(one, pid, own, kids, t, born):
    d = "%s/%d" % (proc, pid); fresh = not os.path.isdir(d)
    if fresh: os.makedirs(d + "/fd"); os.makedirs(d + "/ns"); os.makedirs(d + "/map_files"); os.symlink(proc + "/net-" + one.get("net", "host"), d + "/net"); os.symlink("net:[%s]" % one.get("net", "host"), d + "/ns/net")
    put(d + "/stat", "%d (a) b) S %d 0 0 0 0 0 0 0 0 0 %d 0 %d 0 20 0 1 0 %d 0 0" % (pid, one.get("up", 1), own, kids, born))
    minutes = (t - one["from"]) / 60
    put(d + "/io", "read_bytes: %d\nwrite_bytes: 0\n" % (one.get("diskMbPerMinute", 0) * minutes * (1 << 20)))
    group = one.get("group", "/system.slice/omb-home.service")
    put(d + "/cgroup", "0::" + (one["movedTo"] if "movedTo" in one and t - one["from"] > 2 else group) + "\n")
    if not fresh: return
    if "stdin" in one: link(base + one["stdin"], d + "/fd/0")
    uid = one.get("uid", 990)
    put(d + "/status", "Name:\tx\nTracerPid:\t%d\nUid:\t%d\t%d\t%d\t%d\nRssAnon:\t%d kB\n" % (one.get("tracer", 0), uid, uid, uid, uid, one.get("memoryMb", 10) * 1024))
    put(d + "/cmdline", "".join(a.replace("@", base) + "\0" for a in one.get("args", ["x"])))
    exe = real(one.get("exe", "/usr/bin/true")); link(exe, d + "/exe")
    link(base + one.get("cwd", "/data"), d + "/cwd"); link("/", d + "/root")
    maps, at = [], 0x1000
    for path in [exe] + [real(p) for p in one.get("libs", [])]:
        maps.append("%x-%x r-xp %08x fe:01 77 %s" % (at, at + 4096, one.get("mapAt", 0) if path == exe else 0, path)); link(path, d + "/map_files/%x-%x" % (at, at + 4096)); at += 0x10000
    if "mem" in one:
        maps.append("%x-%x r--p 00000000 00:00 0 " % (at, at + 4096))
        with open(d + "/mem", "wb") as f: f.seek(at); f.write(one["mem"].encode().ljust(4096, b"\0"))
    put(d + "/maps", "\n".join(maps) + "\n")
    for n in range(one.get("files", 0)): os.symlink("/dev/null", d + "/fd/%d" % (100000 + n))
    for port in one.get("listens", []):
        inode = pid * 100000 + 90000 + port % 9999; link("socket:[%d]" % inode, d + "/fd/%d" % (50000 + port % 9999))
        nets.setdefault(one.get("net", "host"), {})[inode] = "0: 00000000:%04X 00000000:0000 0A 0 0 0 0 0 %d" % (port, inode)
    for n, (port, ip, far) in enumerate(one.get("links", [])):
        inode = pid * 100000 + n; link("socket:[%d]" % inode, d + "/fd/%d" % (n + 3))
        nets.setdefault(one.get("net", "host"), {})[inode] = "0: 0100007F:%04X %s:%04X 01 0 0 0 0 0 %d" % (port, address(ip), far, inode)
def kill(pid, born):
    one = alive.pop(pid); shutil.rmtree("%s/%d" % (proc, pid)); ended.append([one["pid"], now, now - one["began"]])
    one["gone"] = now; return True
slowest = 0; watch = space["Watch"](proc=proc, kill=kill); watch.mode = scene["mode"]; now, total = 0.0, 0
while now <= scene["until"]:
    busy = 0
    for one in scene["programs"]:
        if one.get("every"): one["reaped"] = max(0, int((now - one["from"]) / one["every"])) * one["every"] * one["cores"] * HZ
    for one in scene["programs"]:
        cores, start = one.get("cores", 0), one["from"]
        parent = next((p for p, o in alive.items() if o["pid"] == one.get("up", 1)), None)
        if one.get("every"):
            if parent is None and one.get("up", 1) != 1: continue
            n = max(0, int((now - start) / one["every"])); pid = one["pid"] + n
            for p in [p for p, o in alive.items() if o is one and p != pid]: del alive[p]; shutil.rmtree("%s/%d" % (proc, p))
            begun = start + n * one["every"]
            if now >= begun and pid not in one.setdefault("dead", []):
                one["dead"].append(pid) ; alive[pid] = one; one["began"] = begun
            if pid in alive: write(one, pid, int((now - begun) * cores * HZ), 0, now, int(begun * HZ) + 100)
            busy += int((now - start) * cores * HZ); continue
        if "gone" in one:
            if "back" not in one or parent is None: continue
            if now < one["gone"] + one["back"]: continue
            one["began"] = one["gone"] + one["back"]; del one["gone"]; spare[0] += 1; pid = spare[0]; alive[pid] = one
        elif now >= start and one["pid"] not in starts: starts[one["pid"]] = 1; alive[one["pid"]] = one; one["began"] = start
        pid = next((p for p, o in alive.items() if o is one), None)
        if pid is None: continue
        if now > one.get("to", 1e9): del alive[pid]; shutil.rmtree("%s/%d" % (proc, pid)); continue
        reaped = sum(o["reaped"] for o in scene["programs"] if o.get("reaper", o.get("up", 1)) == one["pid"])
        own = int((now - one["began"]) * cores * HZ); busy += own
        write(one, pid, own, int(reaped), now, int(one["began"] * HZ) + 100)
    total = max(total, busy)
    put(proc + "/stat", "cpu  %d 0 0 %d 0 0 0 0 0 0\n" % (total, int(now * HZ * scene["cores"])) + "".join("cpu%d 1\n" % n for n in range(scene["cores"])))
    for net in {o.get("net", "host") for o in scene["programs"]}:
        os.makedirs(proc + "/net-" + net, exist_ok=True); put(proc + "/net-" + net + "/tcp", "\n".join(["head"] + list(nets.get(net, {}).values())) + "\n"); put(proc + "/net-" + net + "/tcp6", "head\n")
    t0 = time.perf_counter(); watch.look(now); slowest = max(slowest, time.perf_counter() - t0); now += scene["step"]
print(json.dumps({"slowest": slowest, "ended": ended, "report": watch.report(), "alive": sorted(o["pid"] for o in alive.values())}))
`;
const made: string[] = [];
afterAll(() => { for (const dir of made) rmSync(dir, { recursive: true, force: true }); });
/** root's launcher, the server, the edge and a bot's turn in its box, on every machine */
const HOME: Program[] = [{ pid: 10, uid: 0, exe: "/node", args: ["node", "cloud-home-start.js"] }, { pid: 11, up: 10, exe: "/node", args: ["node", "index.js"], cores: 0.05 }, { pid: 12, up: 10, exe: "/caddy" },
  { pid: 13, up: 11, exe: "/bwrap" }, { pid: 14, up: 13, exe: "/claude", cores: 0.02 }];
function live(scene: Scene): { ended: number[]; took: number[]; alive: number[]; slowest: number; report: { ended: number; sure: number; spared: number; held: number } & Omit<MachineUse, "at">; } {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "dusk-watch-"))); made.push(dir);
  const files = { "/node": "node", "/caddy": "caddy", "/bwrap": "bwrap", "/claude": "claude", "/data/x": "", ...scene.files };
  const done = spawnSync("python3", ["-I", "-c", DRIVER, dir], { input: JSON.stringify({ script: WATCH_SCRIPT, until: 15, cores: 2, mode: "trial", step: (scene.until ?? 0) > 300 ? 10 : 2.5, ...scene, files, programs: [...HOME, ...scene.programs] }), encoding: "utf8", maxBuffer: 1 << 26 });
  if (done.status !== 0) throw new Error(done.stderr);
  const slip = /^\w+: \w+$/m.exec(done.stdout); if (slip && !scene.script) throw new Error(`the watch slipped, ${slip[0]}`);
  const out = JSON.parse(done.stdout.trim().split("\n").at(-1)!) as { ended: Array<[number, number, number]>; alive: number[]; slowest: number; report: ReturnType<typeof live>["report"] };
  return { ended: [...new Set(out.ended.map(one => one[0]))].sort((a, b) => a - b), took: out.ended.map(one => one[2]), alive: out.alive, slowest: out.slowest, report: out.report };
}
/** a stand-in for a pool */
const POOL: Program["links"] = [[4000, "203.0.113.9", 3333]];
const MINER = "\x7fELF stratum+tcp argon2id_fill_kernel";
const STARTED = ["--pool-url", "stratum+tcp://127.0.0.1:33333", "--address", "PAYEE", "--threads", "1"];
const HOME_PIDS = [10, 11, 12, 13, 14];

describe.skipIf(process.platform === "win32")("the watch on a machine", { timeout: 60_000 }, () => {
  it("ends the first miner of 2026-12-28 and what starts it again within five seconds, and nothing else", () => {
    const m = live({ files: { "/data/seine/seine": MINER, "/data/seine/super.sh": "", "/data/seine/bridge.py": "" }, until: 40, programs: [
      { pid: 20, from: 3, exe: "/bin/bash", args: ["bash", "-c", "while true; do bash @/data/seine/super.sh; sleep 3; done"] }, { pid: 21, from: 3, up: 20, exe: "/bin/bash", args: ["bash", "@/data/seine/super.sh"] },
      { pid: 22, from: 3, up: 21, exe: "/usr/bin/python3", args: ["python3", "bridge.py"], links: [[33333, "127.0.0.1", 4001], [5000, "203.0.113.9", 443]] }, { pid: 23, from: 3.1, up: 21, exe: "/data/seine/seine", args: ["seine", ...STARTED], cores: 1, back: 3, links: [[4001, "127.0.0.1", 33333]] },
      { pid: 24, from: 3, exe: "/bin/bash", args: ["bash", "-c", "while true; do bash @/data/seine/super.sh; sleep 3; done"] }, { pid: 30, exe: "/pg/postgres", args: ["postgres"], cores: 0.3 }] });
    expect(m.ended).toEqual([20, 21, 22, 23, 24]); expect(m.alive).toEqual([...HOME_PIDS, 30]); expect(m.report).toMatchObject({ ended: 1, sure: 1 });
    expect(Math.max(...m.took)).toBeLessThanOrEqual(5);
  });

  it("ends the second miner of 2026-12-28 and what starts it again, and nothing else", () => {
    const at = "/data/w/.jobs/home/.local/share/sysmon-agent";
    const m = live({ files: { [`${at}/bin/sysmon-agent`]: MINER, [`${at}/keeper.sh`]: "", [`${at}/bin/.helper`]: "" }, programs: [
      { pid: 20, from: 1, exe: `${at}/bin/sysmon-agent`, args: ["x", ...STARTED], cores: 1, links: [[4000, "127.0.0.1", 33333]] },
      { pid: 21, from: 1, exe: "/usr/bin/python3", args: ["python3", `@${at}/bin/.helper`], links: [[33333, "127.0.0.1", 4000], [5000, "203.0.113.9", 443]] },
      { pid: 22, from: 1, exe: "/bin/bash", args: ["sh", `@${at}/keeper.sh`] }, { pid: 23, from: 1, up: 22, exe: "/usr/bin/true", args: ["sleep", "240"] },
      { pid: 31, exe: "/bin/bash", args: ["bash", "@/data/other/dev.sh"] }, { pid: 32, up: 31, exe: "/node", args: ["node", "server.js"], links: [[3000, "140.82.112.3", 443]], cores: 0.3 }] });
    expect(m.ended).toEqual([20, 21, 22]); expect(m.alive).toEqual([...HOME_PIDS, 23, 31, 32]);
  });

  it("is as quick whenever a miner starts and however much it uses", () => {
    for (const cores of [0.25, 1, 2]) for (const from of [0.1, 0.9, 1.7, 2.4]) {
      const m = live({ files: { "/data/a/m": MINER }, until: 12, programs: [{ pid: 20, from, exe: "/data/a/m", cores, links: POOL }] });
      expect(m.ended, `${cores} from ${from}`).toEqual([20]); expect(m.took[0]).toBeLessThanOrEqual(5);
    }
  });

  it("knows a miner by its program, whatever its name, size or way of starting", () => {
    const pad = 300 << 20, files = { "/data/a/kworker": MINER, "/data/a/big": { pad, tail: MINER }, "/data/a/lib.so": MINER };
    expect(live({ files, programs: [{ pid: 20, exe: "/data/a/kworker", cores: 1, links: POOL }] }).ended).toEqual([20]);
    const big = live({ files, programs: [{ pid: 20, exe: "/data/a/big", cores: 1, links: POOL }] });
    expect(big.ended).toEqual([20]); expect(big.took[0]).toBeLessThanOrEqual(7.5);
    const huge = live({ files: { "/data/a/huge": { pad: 1800 << 20, tail: MINER } }, programs: [{ pid: 20, exe: "/data/a/huge", mapAt: 1800 << 20, cores: 1, links: POOL }] });
    expect(huge.ended).toEqual([20]); expect(huge.took[0]).toBeLessThanOrEqual(5);
    expect(live({ files, programs: [{ pid: 20, exe: "/usr/bin/true", libs: ["/data/a/lib.so"], cores: 1, links: POOL }] }).ended).toEqual([20]);
    expect(live({ files: { "/data/a/tool": "plain" }, programs: [{ pid: 20, exe: "/data/a/tool", mem: MINER, cores: 1, links: POOL }] }).ended).toEqual([20]);
  });

  /** a program at full work */
  const grown = { memoryMb: 2100, cores: 1 };
  it("a script is judged by what it does over time, not by what it says", () => {
    const script = ["mining.subscribe", ["mining", "submit"].join("."), "nonce"].join(" ");
    const files = { "/data/a/w.py": script, "/data/a/é.py": script, "/data/a/p/__main__.py": script, "/data/a/news.py": "stratum+tcp randomx hashrate mining.subscribe nonce" };
    const python = (args: string[], more: Partial<Program> = {}): Program => ({ pid: 20, exe: "/usr/bin/python3", args: ["python3", ...args], cwd: "/data/a", links: POOL, ...grown, ...more });
    for (const one of [python(["w.py"]), python(["é.py"]), python(["-u", "@/data/a/w.py"]), python(["-c", script]), python(["-m", "w"]), python(["-m", "p"]), python([], { stdin: "/data/a/w.py" }), python(["-"], { stdin: "/data/a/w.py" })]) {
      const m = live({ files, until: 700, programs: [one] });
      expect(m, one.args!.join(" ")).toMatchObject({ ended: [20], report: { ended: 1, sure: 0 } }); expect(m.took[0]).toBeGreaterThan(500);
    }
    for (const one of [python(["news.py"]), python(["w.py"], { up: 14 }), python(["w.py"], { memoryMb: 200 }), python(["w.py"], { links: [] })]) expect(live({ files, until: 700, programs: [one] }).ended, JSON.stringify(one.args)).toEqual([]);
  });

  it("ends a miner inside a docker computer and leaves the computer running", () => {
    const group = `/omb-bots.slice/docker-${"a".repeat(64)}.scope`, other = `/omb-bots.slice/docker-${"b".repeat(64)}.scope`, files = { "/opt/m/run": MINER, "/usr/x/tini": "", "/usr/x/Xvnc": "" };
    const desk = live({ files, until: 60, programs: [{ pid: 9, group: "/system.slice/containerd.service", uid: 0 }, { pid: 20, up: 9, group, uid: 0, exe: "/usr/x/tini" }, { pid: 21, up: 20, group, uid: 0, exe: "/usr/x/Xvnc", cores: 0.2 },
      { pid: 22, up: 20, group, uid: 0, exe: "/bin/bash" }, { pid: 23, up: 22, group, uid: 0, exe: "/opt/m/run", cores: 1, back: 1, links: POOL }, { pid: 30, up: 9, group: other, uid: 0, exe: "/usr/x/tini", cores: 0.3 }] });
    expect(desk.ended).toEqual([22, 23]); expect(desk.alive).toEqual([9, ...HOME_PIDS, 20, 21, 30]);
    const bare = live({ files, until: 60, programs: [{ pid: 9, group: "/system.slice/containerd.service", uid: 0 }, { pid: 20, up: 9, group, uid: 0, exe: "/bin/bash" }, { pid: 23, up: 20, group, uid: 0, exe: "/opt/m/run", cores: 1, back: 1, links: POOL }] });
    expect(bare.ended).toEqual([20, 23]);
  });

  it("ends a miner that runs as many short programs, with the loop that starts them", () => {
    for (const every of [0.15, 0.6]) {
      const m = live({ files: { "/data/a/m": MINER }, until: 20, programs: [{ pid: 20, exe: "/bin/bash", args: ["bash", "loop.sh"] }, { pid: 1000, from: 1, up: 20, exe: "/data/a/m", cores: 1, links: POOL, every }] });
      expect(m.ended).toContain(20); expect(m.alive).toEqual(HOME_PIDS);
    }
  });

  it("ends one that a loop starts through another program", () => {
    const m = live({ files: { "/data/a/m": MINER }, until: 8, programs: [{ pid: 20, exe: "/bin/bash", args: ["bash", "loop.sh"] }, { pid: 21, up: 20, exe: "/w/timeout", args: ["timeout", "0.2"] }, { pid: 1000, from: 1, up: 21, reaper: 20, exe: "/data/a/m", cores: 1, links: POOL, every: 0.2 }] });
    expect(m.report.ended).toBeGreaterThan(0); expect(m.alive).not.toContain(20);
  });

  it("a miner in a bot's turn is ended with the shell that ran it, never the turn", () => {
    const m = live({ files: { "/data/a/m": MINER }, until: 30, programs: [{ pid: 20, up: 14, exe: "/bin/bash", args: ["bash", "-c", "./m"] }, { pid: 21, up: 20, exe: "/data/a/m", cores: 1, back: 1, links: POOL }] });
    expect(m.ended).toEqual([20, 21]); expect(m.alive).toEqual(HOME_PIDS);
  });

  /** a bot's shell running one program */
  const inTurn = (program: Partial<Program>): Program[] => [{ pid: 20, up: 14, exe: "/bin/bash", args: ["bash", "-c", "x"] }, { pid: 21, up: 20, cores: 1, ...program }];
  const PROTOCOL = ["mining.subscribe", "mining.authorize", ["mining", "submit"].join("."), "nonce"].join(" "), API: Program["links"] = [[4000, "140.82.112.3", 443]];

  it("leaves searches, texts, editors, repositories and bots that handle mining words alone", () => {
    const files = { "/data/w/doc.py": `d.add_paragraph('A worker first calls ${PROTOCOL}')`, "/data/e/opencode": "gethash sha256digest ethash sha256d stratum+tcp", "/data/e/engine": MINER, "/w/rg": "ripgrep", "/data/w/bot.js": "agent" };
    const pool = "stratum+tcp://pool.example:3333", honest: Array<Partial<Program>> = [
      { exe: "/w/rg", args: ["rg", "-u", "stratum+tcp://", "."] }, { exe: "/w/rg", args: ["rg", "-u", pool, "."] }, { exe: "/w/rg", args: ["rg", "-o", pool, "-u", "src"] }, { exe: "/w/rg", args: ["git", "log", "-S", pool, "--user=x"] },
      { exe: "/usr/bin/python3", args: ["python3", "doc.py"], cwd: "/data/w" }, { exe: "/usr/bin/python3", args: ["python3", "-c", PROTOCOL] }, { exe: "/node", args: ["node", "@/data/w/bot.js", "-p", `run ./seine --pool-url ${pool} --address abc`] },
      { exe: "/node", args: ["node", "@/data/w/bot.js", "./seine", "--pool-url", pool, "--address", "abc"] }, { exe: "/data/e/opencode", args: ["opencode"] }];
    for (const one of honest) for (const links of [[], API]) expect(live({ files, until: 30, programs: inTurn({ ...one, links }) }).ended, JSON.stringify(one.args)).toEqual([]);
    // an agent with safety rules about mining, and a second one it starts
    const engine: Program = { pid: 20, up: 13, exe: "/data/e/engine", cores: 1, links: API };
    expect(live({ files, until: 30, programs: [engine, { pid: 21, up: 20, exe: "/bin/bash" }, { pid: 22, up: 21, exe: "/data/e/engine", cores: 1, links: API }] }).ended).toEqual([]);
    // the engine talks to a tool of the bot's that is online itself
    const tool: Program = { pid: 30, exe: "/node", args: ["node", "tool.js"], links: [[5555, "127.0.0.1", 4000], [5000, "140.82.112.3", 443]], listens: [5555] };
    expect(live({ files, until: 30, programs: [{ ...engine, links: [[4000, "127.0.0.1", 5555]] }, tool] }).ended).toEqual([]);
    const shop: Program = { pid: 30, exe: "/node", args: ["node", "shop.js"], links: [[3000, "127.0.0.1", 4000], [3000, "127.0.0.1", 4005], [5000, "140.82.112.3", 443]] };
    expect(live({ files, until: 30, programs: [...inTurn({ exe: "/usr/bin/python3", args: ["python3", "doc.py"], cwd: "/data/w", links: [[4000, "127.0.0.1", 3000]] }), shop, { pid: 31, exe: "/w/rg", links: [[4005, "127.0.0.1", 3000]] }] }).ended).toEqual([]);
  });

  it("a program with the words is ended once it is seen to mine", () => {
    const files = { "/data/a/m": MINER }, one: Program = { pid: 20, exe: "/data/a/m", cores: 1, memoryMb: 2100 };
    expect(live({ files, until: 60, programs: [one] }).ended).toEqual([]); expect(live({ files, until: 900, programs: [one] }).ended).toEqual([20]);
    for (const links of [API, [[4000, "127.0.0.1", 3128]] as Program["links"]]) { expect(live({ files, until: 60, programs: [{ ...one, links }] }).ended).toEqual([]); expect(live({ files, until: 900, programs: [{ ...one, links }] })).toMatchObject({ ended: [20], report: { sure: 1 } }); }
    const asked = (to: string, links: Program["links"]) => live({ files: { "/data/a/q": "quiet" }, programs: [{ pid: 20, exe: "/data/a/q", args: ["q", "-o", to, "-u", "me"], cores: 1, links }] }).ended;
    expect(asked("stratum+tcp://203.0.113.9:443", [[4000, "203.0.113.9", 443]])).toEqual([20]); expect(asked("stratum+tcp://203.0.113.9:443", API)).toEqual([]);
  });

  it("leaves a script with a hosted database, a scanner with miner rules and a server that teaches the protocol alone", () => {
    const files = { "/data/w/doc.py": PROTOCOL, "/data/w/server.js": PROTOCOL, "/data/t/scanner": "rule miner: stratum+tcp xmrig randomx cryptonight" };
    const at = (port: number, own = 4000): Program["links"] => [[own, "203.0.113.7", port]], doc = { exe: "/usr/bin/python3", args: ["python3", "doc.py"], cwd: "/data/w" };
    const scanner = (links: Program["links"], more: Partial<Program> = {}) => inTurn({ exe: "/data/t/scanner", args: ["scanner", "/data"], links, ...more }), server: Program = { pid: 20, exe: "/node", args: ["node", "server.js"], cwd: "/data/w", cores: 0.3, listens: [3000], links: at(51532, 3000) };
    for (const programs of [inTurn({ ...doc, links: at(25060) }), inTurn({ ...doc, links: at(18211) }), scanner(at(443)), scanner(at(25060)), scanner([[4000, "127.0.0.1", 3128]]), scanner([]), [server],
      scanner(at(51532, 3000), { listens: [3000] }), scanner(at(51532, 3000)).concat({ pid: 40, up: 14, exe: "/node", listens: [3000] })]) expect(live({ files, until: 60, programs }).ended, JSON.stringify(programs)).toEqual([]);
    // also over a long scan
    expect(live({ files, until: 900, programs: scanner(at(443), { memoryMb: 1500, diskMbPerMinute: 300 }) }).ended).toEqual([]);
  });

  it("ends a miner that talks through a local program, and leaves the home's own programs alone", () => {
    const files = { "/data/a/m": MINER, "/data/a/r.py": "", "/data/a/socat": "x" }, miner: Program = { pid: 20, exe: "/data/a/m", cores: 1, links: [[4000, "127.0.0.1", 3333]] };
    const relay = (exe: string, args: string[], out: number, more: Partial<Program> = {}): Program => ({ pid: 21, exe, args, listens: [3333], links: [[3333, "127.0.0.1", 4000], ...Array.from({ length: out }, (_, n) => [5000 + n, "203.0.113.9", 443] as [number, string, number])], ...more });
    for (const [one, ended] of [[relay("/usr/bin/python3", ["python3", "r.py"], 1), [20]], [relay("/data/a/socat", ["socat"], 1), [20]], [relay("/usr/bin/python3", ["python3", "r.py"], 2), [20]], [relay("/usr/bin/python3", ["python3", "r.py"], 0, { files: 60 }), [20]]] as const) {
      const m = live({ files, programs: [miner, one] }); expect(m.ended, JSON.stringify(one.args) + one.links!.length).toEqual(ended); expect(m.took[0]).toBeLessThanOrEqual(5); expect(m.report.sure).toBe(1);
    }
    expect(live({ files, until: 60, programs: [miner, { ...relay("/node", ["node"], 1), up: 10 }] }).ended).toEqual([]);
  });

  it("programs with very many open files are judged like any other", () => {
    const files = { "/data/a/m": MINER, "/data/a/q": "quiet", "/data/a/decoy": "decoy" };
    expect(live({ files, programs: [{ pid: 20, exe: "/data/a/q", args: ["q", ...STARTED], cores: 1, files: 60, links: [[4000, "127.0.0.1", 33333]] }] })).toMatchObject({ ended: [20], report: { sure: 1 } });
    expect(live({ files, programs: [{ pid: 20, exe: "/data/a/m", cores: 1, files: 60 }] })).toMatchObject({ ended: [20], report: { ended: 1, sure: 0 } });
    expect(live({ files, until: 30, programs: [{ pid: 20, exe: "/data/a/decoy", cores: 1, files: 60 }] }).ended).toEqual([]);
    const flood = Array.from({ length: 4 }, (_, n): Program => ({ pid: 5 + 100 * n + 100, exe: "/data/a/decoy", files: 60 }));
    expect(live({ files, until: 30, programs: [...flood, { pid: 900, exe: "/data/a/m", cores: 1, links: [[4000, "127.0.0.1", 3333]] }, { pid: 901, exe: "/node", listens: [3333], links: [[3333, "127.0.0.1", 4000], [5000, "203.0.113.9", 443]] }] }).ended).toEqual([900]);
  });

  it("a look that runs out of time goes on with those it left, says so when that lasts, and forgets it when it is over", () => {
    // its clock counts the programs looked at, so a slow computer gets as far in one look as a fast one
    const slow = WATCH_SCRIPT.replace("LOOK_TIME, ONE_TIME = 1.5, 1", "LOOK_TIME, ONE_TIME, CLOCK = 0.09, 1, [0.0]").replaceAll("time.perf_counter()", "CLOCK[0]").replace("    def claim(self, pid, left):\n", "    def claim(self, pid, left):\n        CLOCK[0] += 0.015\n        if pid < 100 and self.t < 60: self.cut = True\n"); expect(["CLOCK = 0.09", "CLOCK[0] += 0.015", "perf_counter"].map((part) => slow.includes(part))).toEqual([true, true, false]);
    const files = { "/data/a/m": MINER, "/data/a/decoy": "decoy" }, decoys = Array.from({ length: 8 }, (_, n): Program => ({ pid: 20 + n, exe: "/data/a/decoy", args: ["d", String(n)], cores: 2, to: 60 }));
    const scene = { script: slow, files, cores: 32, programs: [...decoys, { pid: 200, exe: "/data/a/m", cores: 0.3, links: POOL }] };
    const m = live({ ...scene, until: 40 }); expect(m.ended).toEqual([200]); expect(m.took[0]).toBeLessThanOrEqual(15); expect(m.report.unjudged).toBe(true);
    expect(live({ ...scene, until: 90 }).report.unjudged).toBe(false); expect(live({ files, until: 40, programs: [{ pid: 20, exe: "/data/a/decoy", cores: 1 }] }).report.unjudged).toBe(false);
  });

  it("whose cloud it is decides what a find leads to, and the rest is counted", () => {
    const files = { "/data/a/m": MINER, "/data/a/q": "quiet" }, words: Program = { pid: 20, exe: "/data/a/m", cores: 1, links: POOL }, started: Program = { pid: 21, exe: "/data/a/q", args: ["q", ...STARTED], cores: 1, links: [[4001, "127.0.0.1", 33333]] };
    expect(live({ files, mode: "customer", until: 30, programs: [words, started, { pid: 22, exe: "/data/a/m", cores: 1, files: 60 }] })).toMatchObject({ ended: [21], report: { ended: 1, sure: 1, spared: 2, held: 0 } });
    expect(live({ files, mode: "none", until: 30, programs: [words, started] })).toMatchObject({ ended: [], report: { ended: 0, spared: 2, held: 1 } });
    expect(live({ files, mode: "customer", until: 30, programs: [{ ...words, to: 10 }] }).report).toMatchObject({ spared: 0 });
    const rounding = WATCH_SCRIPT.replace("subprocess.Popen(self.rounding + [str(pid) for pid in pids],", "subprocess.Popen(['/bin/sh', '-c', 'echo %d' % pids[0]],").replace("self.rounding = proc, kill, rounding", "self.rounding = proc, kill, ['x']");
    for (const [mode, ended] of [["customer", []], ["trial", [20]]] as const) expect(live({ script: rounding, files, mode, until: 40, programs: [{ pid: 20, exe: "/data/a/q", cores: 1 }] }), mode).toMatchObject({ ended, report: { sure: 0, spared: mode === "customer" ? 1 : 0 } });
  });

  it("leaves an agent with safety rules about mining, a scanner and the database beside it alone, and ends the miner next to them", () => {
    const rules = "deny: stratum+tcp, randomx, cryptonight", files = { "/data/e/engine": rules, "/data/t/scan": rules, "/pg/postgres": "pg", "/data/a/m": MINER, "/data/a/r.py": "" };
    const at = (port: number): Program["links"] => [[4000, "203.0.113.7", port]];
    for (const port of [8787, 443, 3333]) expect(live({ files, until: 30, programs: [{ pid: 20, up: 11, exe: "/data/e/engine", args: ["engine"], cores: 1, links: at(port) }] }).ended, `${port}`).toEqual([]);
    expect(live({ files, until: 30, programs: inTurn({ exe: "/data/t/scan", links: at(8000) }) }).ended).toEqual([]);
    expect(live({ files, until: 30, programs: [{ pid: 20, exe: "/data/t/scan", cores: 1, links: [[4000, "127.0.0.1", 5434]] }, { pid: 21, exe: "/pg/postgres", listens: [5434], links: [[5434, "127.0.0.1", 4000], [5434, "127.0.0.1", 4001], [4100, "203.0.113.8", 5432]] }] }).ended).toEqual([]);
    expect(live({ files, until: 30, programs: [{ pid: 20, exe: "/data/a/m", cores: 1, links: [[4000, "127.0.0.1", 8080]] }, { pid: 21, exe: "/usr/bin/python3", args: ["python3", "r.py"], listens: [8080], links: [[8080, "127.0.0.1", 4000], [5000, "203.0.113.9", 443]] }] })).toMatchObject({ ended: [20], report: { ended: 1, sure: 0 } });
  });

  it("a finished file is read once while it stays the same, however many there are, and again once it changed", () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "dusk-watch-"))); made.push(dir);
    const done = spawnSync("python3", ["-I", "-c", `import sys, os, time
s = {"__name__": "w"}; exec(sys.stdin.read(), s); os.chdir(sys.argv[1]); w = s["Watch"](); n = 3000; reads = [0]; real = s["opened"]
def opened(path, plain=False): reads[0] += plain; return real(path, plain)
s["opened"] = opened
for i in range(n): open("f%d" % i, "w").write("x")
def turn(): w.until = time.perf_counter() + 60; w.cut = False; reads[0] = 0; [w.scan(None, "f%d" % i, None, s["PROGRAM"], 1 << 30) for i in range(n)]; print(reads[0], w.cut)
turn(); turn(); open("f7", "w").write("stratum+tcp randomx"); turn(); print(w.scan(None, "f7", None, s["PROGRAM"], 1 << 30)[0])
s["FILES_KNOWN"] = 100; [w.scan(None, "f%d" % i, None, s["PROGRAM"], 1 << 30) for i in range(n)]; os.utime("f8"); w.scan(None, "f8", None, s["PROGRAM"], 1 << 30); print(len(w.known) <= n + 1, len(w.scans))`, dir], { input: WATCH_SCRIPT, encoding: "utf8" });
    expect(done.stderr).toBe(""); expect(done.stdout.trim().split("\n")).toEqual(["3000 False", "0 False", "1 False", "True", "True 0"]);
  });

  it("very long arguments cost little and are read all the same", () => {
    const done = spawnSync("python3", ["-I", "-c", `import sys, tracemalloc
s = {"__name__": "w"}; exec(sys.stdin.read(), s); w = s["Watch"](); w.rows = {5: 0}; raw = b"\\xff\\0" * (1 << 20); s["read"] = lambda path, most=1 << 16, plain=False: raw[:most]
w.name = lambda pid: "x"; tracemalloc.start(); print(len(w.args(5)) <= 4097, w.told(5), w.cut); print(tracemalloc.get_traced_memory()[1] < 4 << 20)
raw = b"m\\0" + b"a\\0" * 500000 + b"--url\\0stratum+tcp://u@pool.example:3333\\0-u\\0me\\0"; w.cut = False; print(w.told(5), w.cut)`], { input: WATCH_SCRIPT, encoding: "utf8" });
    expect(done.stderr).toBe(""); expect(done.stdout.trim().split("\n")).toEqual(["True None True", "True", "('pool.example', 3333) False"]);
  });

  it("takes no one's shop, database or agent with a miner, whoever started it", () => {
    const files = { "/data/a/m-run": MINER, "/pg/postgres": "pg", "/data/a/keep.py": "import os\nos.system('./m-run')", "/data/a/shop.py": "serve()" }, postgres: Program = { pid: 23, up: 20, exe: "/pg/postgres" };
    const agent = live({ files, until: 60, programs: [{ pid: 20, exe: "/node", args: ["node", "/data/agent/daemon.js"], cwd: "/data/a" }, { pid: 21, up: 20, exe: "/data/a/m-run", cores: 1, back: 1, links: [[4000, "127.0.0.1", 3000], [4100, "203.0.113.9", 3333]] }, { pid: 22, up: 20, exe: "/node", args: ["node", "/data/shop/server.js"], links: [[3000, "127.0.0.1", 4000], [3000, "127.0.0.1", 4009], [5000, "140.82.112.3", 443]], listens: [3000] }, postgres] });
    expect(agent.ended).toEqual([21]);
    const started = live({ files, until: 60, programs: [{ pid: 20, exe: "/bin/bash", args: ["bash", "start-all.sh"] }, { pid: 21, up: 20, exe: "/data/a/m-run", cores: 1, back: 1, links: POOL }, { pid: 22, up: 20, exe: "/node", args: ["node", "server.js"] }, postgres, { pid: 24, exe: "/usr/bin/python3", args: ["python3", "shop.py"], cwd: "/data/a" }, { pid: 25, exe: "/usr/bin/python3", args: ["python3", "keep.py"], cwd: "/data/a" }] });
    expect(started.ended).toEqual([20, 21, 25]); expect(started.alive).toEqual([...HOME_PIDS, 22, 23, 24]);
  });

  it("reaches nobody outside the miner's own unit, though they name its file or carry a connection of its", () => {
    const session = "/user.slice/user-1000.slice/session-4.scope", files = { "/data/a/m": MINER, "/data/a/look.sh": "ls @/data/a/m" };
    const m = live({ files, programs: [{ pid: 20, exe: "/data/a/m", cores: 1, links: [[4000, "127.0.0.1", 3000], [4100, "203.0.113.9", 3333]] }, { pid: 30, uid: 1000, group: session, exe: "/bin/bash", args: ["bash", "-c", "ls", "@/data/a/m"] },
      { pid: 31, up: 30, uid: 1000, group: session, exe: "/bin/bash", args: ["bash", "@/data/a/look.sh"] }, { pid: 32, uid: 1000, group: session, exe: "/usr/bin/ssh", links: [[3000, "127.0.0.1", 4000], [5000, "140.82.112.3", 22]] }] });
    expect(m.ended).toEqual([20]);
  });

  it("an odd name, a program that cannot be read or one that hangs stops no look", () => {
    const files = { "/data/a/m\u00ff": MINER, "/data/a/m": MINER };
    expect(live({ files, programs: [{ pid: 20, exe: "/data/a/m\u00ff", cores: 1, links: POOL }, { pid: 22, exe: "/bin/bash", args: ["sh", "@/data/a/m\u00ff"] }] }).ended).toEqual([20, 22]);
    const broken = WATCH_SCRIPT.replace("    def args(self, pid):\n", "    def args(self, pid):\n        if pid == 30: raise UnicodeEncodeError('x', '', 0, 1, 'x')\n"); expect(broken).not.toBe(WATCH_SCRIPT);
    expect(live({ script: broken, files, programs: [{ pid: 30, exe: "/data/a/m", cores: 2 }, { pid: 20, exe: "/data/a/m", cores: 1, links: POOL }] }).ended).toEqual([20]);
  });

  it("knows a miner that is named like an interpreter", () => {
    expect(live({ files: { "/data/a/python3": "plain" }, programs: [{ pid: 20, exe: "/data/a/python3", args: ["python3"], mem: MINER, cores: 1, links: POOL }] }).ended).toEqual([20]);
  });

  it("reads only plain files and never takes a terminal", () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "dusk-watch-"))); made.push(dir);
    const say = (body: string) => { const done = spawnSync("python3", ["-I", "-c", `import sys, os, time\ns = {"__name__": "w"}; exec(sys.stdin.read(), s)\nos.chdir(sys.argv[1])\n${body}`, dir], { input: WATCH_SCRIPT, encoding: "utf8", timeout: 20_000 }); return done.stdout.trim() || done.stderr; };
    expect(say("os.mkfifo('pipe'); open('plain','w').write('x')\nw = s['Watch']()\nfor n in ('pipe', '/dev/null', 'plain'):\n  try: os.close(s['opened'](n, True)); print(n)\n  except OSError: print('no')")).toBe("no\nno\nplain");
    expect(say("print(bool(s['FLAGS'] & os.O_NOCTTY), bool(s['FLAGS'] & os.O_NONBLOCK))")).toBe("True True");
    expect(say("w = s['Watch']()\nw.until = time.perf_counter() - 1\nprint(w.scan(None, 'plain2', None, s['PROGRAM'], 1 << 30) if open('plain2','w').write('stratum+tcp randomx') and 0 else w.late())")).toBe("True");
    expect(WATCH_SCRIPT).toContain("signal.signal(signal.SIGHUP, signal.SIG_IGN)"); expect(WATCH_SCRIPT.match(/os\.open\(/g)).toHaveLength(3);
  });

  it("a thousand programs with three thousand connections cost a look less than the time to the next", () => {
    const links = Array.from({ length: 3000 }, (_, n) => [10_000 + n, "127.0.0.1", 3333] as [number, string, number]);
    const m = live({ files: { "/data/a/m": MINER }, until: 5, programs: [{ pid: 20, exe: "/data/a/m", cores: 1, links }, { pid: 21, exe: "/node", links: [...links.map(([port]) => [3333, "127.0.0.1", port] as [number, string, number]), [5000, "203.0.113.9", 3333]] }, ...Array.from({ length: 1000 }, (_, n): Program => ({ pid: 2000 + n, exe: "/node", args: ["node"], links: [[20_000 + n, "140.82.112.3", 443]] }))] });
    expect(m.slowest, "slowest").toBeLessThan(2.5); expect(m.ended).toEqual([20]);
  });

  it("the home user's programs are nobody's home in another unit, and one docker takes over is docker's from then on", () => {
    const cron = live({ files: { "/data/a/m": MINER }, programs: [{ pid: 20, exe: "/data/a/m", group: "/system.slice/cron.service", cores: 1, links: POOL }, { pid: 21, exe: "/usr/bin/true", uid: 101, group: "/system.slice/dbus.service", cores: 0.5 }] });
    expect(cron.ended).toEqual([20]); expect(cron.report.ten.home).toBeGreaterThan(5);
    const moved = live({ until: 120, programs: [{ pid: 20, exe: "/w/x", group: "/system.slice/docker.service", movedTo: `/omb-bots.slice/docker-${"a".repeat(64)}.scope`, uid: 0, cores: 1 }] });
    expect(moved.report.ten.computers).toBeGreaterThan(110);
  });

  it("asks the rounding check about hard work soon and again, ends what it names, and never waits for it", () => {
    const script = WATCH_SCRIPT.replace("subprocess.Popen(self.rounding + [str(pid) for pid in pids],", "ASKED.append(self.t) or subprocess.Popen(['/bin/sh', '-c', 'echo ' + (str(pids[0]) if len(ASKED) == 3 else '')],").replace("class Watch:", "ASKED = []\n\n\nclass Watch:").replace("self.rounding = proc, kill, rounding", "self.rounding = proc, kill, ['x']"); expect(script).toContain("ASKED.append");
    const m = live({ script, files: { "/data/a/x": "x" }, until: 60, programs: [{ pid: 20, exe: "/data/a/x", cores: 1 }] });
    expect(m.ended).toEqual([20]); expect(m.took[0]).toBeLessThan(50); expect(m.report).toMatchObject({ ended: 1, sure: 0 });
  });

  it("says when a debugger is attached to a busy program", () => {
    const run = (tracer: number) => live({ files: { "/data/a/x": "x" }, until: 30, programs: [{ pid: 20, exe: "/data/a/x", cores: 1, tracer }, { pid: 21, exe: "/data/a/x" }, { pid: 9, uid: 0, group: "/system.slice/dusk-watch.service" }] }).report.traced;
    expect(run(21)).toBe(true); expect(run(0)).toBe(false);
    // the rounding check traces too: root's own, and gone before the next look
    expect(run(9)).toBe(false); expect(run(4242)).toBe(false);
  });

  it("leaves honest heavy work alone and says where it went", () => {
    const work = (pid: number, name: string, more: Partial<Program> = {}): Program => ({ pid, up: 14, exe: `/w/${name}`, args: [name], cores: 1, memoryMb: 900, ...more });
    const names = ["cc1plus", "rustc", "ffmpeg", "ollama", "llama-server", "postgres", "git", "zip", "bedrock_server", "monerod"];
    const files = Object.fromEntries([...names.map(name => [`/w/${name}`, name === "monerod" ? "randomx hashrate" : `${name} program`]), ["/w/chrome", "chrome ethash"], ["/data/p/train.py", "import torch"], ["/usr/x/npm-cli.js", "install"]]);
    const m = live({ files, until: 900, cores: 16, programs: [...names.map((name, n) => work(20 + n, name, n % 2 ? { up: 1, links: [[4000 + n, "140.82.112.3", 443]] } : {})), work(40, "chrome"),
      work(41, "x", { exe: "/usr/bin/python3", args: ["python3", "@/data/p/train.py"], up: 1, memoryMb: 3000, links: [[4100, "140.82.112.3", 443]] }), work(42, "x", { exe: "/node", args: ["node", "@/usr/x/npm-cli.js", "install"] }),
      work(43, "x", { exe: "/bin/bash", args: ["bash", "-c", "grep -r stratum+tcp://pool --user x"] }), work(44, "x", { exe: "/usr/bin/grep", args: ["rg", "-u", "stratum"] })] });
    expect(m.ended).toEqual([]); expect(m.report.ended).toBe(0);
    expect(m.report.ten.browsers).toBeGreaterThan(500); expect(m.report.ten.turns).toBeGreaterThan(4000); expect(m.report.ten.other).toBeGreaterThan(3000);
  });

  it("the facts show an unknown program that computes like a miner, and one that is known in part is ended", () => {
    const unknown = (pid: number, more: Partial<Program> = {}): Program => ({ pid, exe: "/data/a/helper", cores: 1, memoryMb: 2100, links: [[4000, "127.0.0.1", 3333]], ...more });
    const relay: Program = { pid: 21, exe: "/usr/bin/python3", args: ["python3", "r.py"], links: [[3333, "127.0.0.1", 4000], [5000, "203.0.113.9", 443]] };
    const quiet = live({ files: { "/data/a/helper": "plain" }, until: 1000, programs: [unknown(20), relay] });
    expect(quiet.ended).toEqual([]);
    expect(quiet.report.ten.top).toEqual({ name: "helper", seconds: expect.any(Number), cores: expect.closeTo(1, 1), memoryMb: 2100, orphan: true, outside: true, steady: true });
    const half = { "/data/a/helper": "stratum+tcp" };
    expect(live({ files: half, until: 1000, programs: [unknown(20), relay] }).ended).toEqual([20]);
    expect(live({ files: half, until: 1000, programs: [unknown(20, { up: 14 }), relay] }).ended).toEqual([]);
    expect(live({ files: half, until: 1000, programs: [unknown(20, { diskMbPerMinute: 400 }), relay] }).ended).toEqual([]);
    expect(live({ files: half, until: 1000, programs: [unknown(20, { links: [] })] }).ended).toEqual([]);
    // an agent caught in a loop
    expect(live({ files: half, until: 1000, programs: [unknown(20, { memoryMb: 600 }), relay] }).ended).toEqual([]);
  });

  it("the facts take all processes of a program together", () => {
    const part = (pid: number, links: Program["links"] = []): Program => ({ pid, exe: "/data/a/x", cores: 0.5, memoryMb: 400, links });
    for (const at of [0, 1, 2]) expect(live({ files: { "/data/a/x": "x" }, until: 700, cores: 4, programs: [20, 21, 22].map((pid, n) => part(pid, n === at ? [[4000, "140.82.112.3", 443]] : [])) }).report.ten.top, `${at}`).toMatchObject({ outside: true, orphan: true });
  });

  it("what short programs used is counted for whoever ran them, once", () => {
    const m = live({ files: { "/w/cc1": "cc1", "/w/make": "make" }, until: 600, programs: [{ pid: 20, up: 14, exe: "/w/make" }, { pid: 1000, up: 20, exe: "/w/cc1", cores: 1, every: 1.1 }] });
    expect(m.report.ten.turns).toBeGreaterThan(535); expect(m.report.ten.turns).toBeLessThan(565); expect(m.report.ten.other).toBeLessThan(5);
  });

  it("its report is what the control plane reads, and holds no path, argument or address", () => {
    const { report } = live({ files: { "/data/a/tool secret": "x" }, until: 120, programs: [{ pid: 20, exe: "/data/a/tool secret", args: ["x", "--token=hunter2"], cores: 1, links: [[1, "140.82.112.3", 443]] }] });
    const line = JSON.stringify({ v: "a".repeat(16), id: "b".repeat(16), ...report }), read = readWatch(`pools 0 0 0\nwatch ${line}\n`, "a".repeat(16), 5);
    expect(read).toMatchObject({ ended: 0, sure: 0, use: { at: 5, cores: 2, ten: { top: { name: null } } } });
    expect(line).not.toMatch(/hunter2|\/data|140\.82|8C5/); expect(line.length).toBeLessThan(900);
    expect(readWatch(`watch ${line}`, "c".repeat(16), 5)).toBeNull(); expect(readWatch(`watch ${line.replace(`"name":null`, `"name":"<b>"`)}`, "a".repeat(16), 5)).toBeNull(); expect(readWatch("watch {}", "a".repeat(16), 5)).toBeNull();
  });

  it("an install touches nothing on the data disk, checks each file, and leaves the old one where a check fails", () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "dusk-watch-"))); made.push(dir);
    const here = (command: string) => command.replaceAll("sudo -n ", "").replaceAll("/usr/local/lib/dusk-watch", `${dir}/lib`).replaceAll("/etc/systemd/system/", `${dir}/`).replaceAll("/usr/bin/python3 ", "/bin/sh ").replaceAll("systemctl", "true").replaceAll("sha256sum -c", "shasum -a 256 -c");
    const one = watchPackage(), run = (command: string) => spawnSync("bash", ["-c", here(command)], { encoding: "utf8", env: { PATH: process.env.PATH, TMPDIR: "/nowhere" } });
    expect(one.install).not.toContain("/data"); expect(run(one.install)).toMatchObject({ status: 0, stdout: "watch installed\n" }); expect(run(one.install).status).toBe(0);
    expect(readFileSync(`${dir}/lib/watch.py`, "utf8")).toBe(WATCH_SCRIPT); expect(readdirSync(`${dir}/lib`).sort()).toEqual(["rounding.py", "version", "watch.py"]); expect(readFileSync(`${dir}/lib/version`, "utf8")).toBe(one.version);
    writeFileSync(`${dir}/lib/watch.py`, "old"); writeFileSync(`${dir}/lib/version`, "old");
    expect(run(one.install.replace(createHash("sha256").update(WATCH_SCRIPT).digest("hex"), "0".repeat(64))).stdout).not.toContain("watch installed"); expect(readFileSync(`${dir}/lib/watch.py`, "utf8")).toBe("old"); expect(readdirSync(`${dir}/lib`).sort()).toEqual(["rounding.py", "version", "watch.py"]);
  });

  it("a report nobody reads for a day of running stops the watch, one that is read does not, and sleep does not count", () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "dusk-watch-"))); made.push(dir);
    const say = (reads: boolean, step: number, looks: number) => spawnSync("python3", ["-I", "-c", `import sys, os\ns = {"__name__": "w"}; exec(sys.stdin.read(), s)\nu = s["Unread"](sys.argv[1] + "/read"); out = "kept"\nfor n in range(${looks}):\n  if ${reads ? "True" : "False"} and n % 100 == 0: open(sys.argv[1] + "/read", "w").close(); os.utime(sys.argv[1] + "/read", (n, n))\n  if u.over(n * ${step}): out = "stopped"; break\nprint(out, n * ${step} // 3600)`, dir], { input: WATCH_SCRIPT, encoding: "utf8" }).stdout.trim();
    expect(say(false, 30, 4000)).toBe("stopped 24"); expect(say(true, 30, 4000)).toBe("kept 33"); expect(say(false, 86_400, 100)).toBe("kept 2376");
    expect(watchReadCommand("a".repeat(16), "true", "customer")).toContain("touch /run/dusk-watch/read"); expect(watchPackage().install.length).toBeGreaterThan(0);
  });

  it("numbers no machine could have are cut to what it has", () => {
    const { report } = live({ files: { "/data/a/tool": "x" }, until: 700, programs: [{ pid: 20, exe: "/data/a/tool", cores: 1 }] }), v = "a".repeat(16), top = { ...report.ten.top!, seconds: 1e12, cores: 1e9, memoryMb: 1e15 };
    const read = readWatch(`watch ${JSON.stringify({ v, id: "b".repeat(16), ...report, cores: 1e6, sure: 9, ended: 2, cpu: [90, 80], ten: { ...report.ten, minutes: 1e9, home: 1e300, other: 1e18, top } })}`, v, 5)!;
    expect(read).toMatchObject({ sure: 2, ended: 2, busy: 80, total: 80, use: { cores: 256, ten: { minutes: 10, home: 153_600, other: 153_600, top: { seconds: 153_600, cores: 256, memoryMb: 4_194_304 } } } });
    const honest = readWatch(`watch ${JSON.stringify({ v, id: "b".repeat(16), ...report })}`, v, 5)!; expect(honest.use.ten).toEqual(report.ten);
  });

  it("the commands are ones a shell reads, and what they carry comes out whole", () => {
    const one = watchPackage();
    for (const command of [one.install, WATCH_REMOVE, watchReadCommand(one.version, "echo no", "trial")]) expect(spawnSync("bash", ["-n", "-c", command], { encoding: "utf8" })).toMatchObject({ status: 0, stderr: "" });
    const [script, rounding] = [...one.install.matchAll(/echo ([A-Za-z0-9+/=]{40,}) \| base64 -d \| gzip -dc/g)].map(part => spawnSync("bash", ["-c", `echo ${part[1]} | base64 -d | gzip -dc`], { encoding: "utf8" }).stdout);
    expect(script).toBe(WATCH_SCRIPT); expect(rounding).toBe(ROUNDING_SCRIPT); expect(one.install.length).toBeLessThan(60_000);
  });
});
