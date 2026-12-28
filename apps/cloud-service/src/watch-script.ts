import { COIN_WORDS, FILES_READ, SERVICE_PORTS, TALK_WORDS } from "./mining-words.ts";

/** The watch service's program, for the machine's own python3 (`-I -S`, standard library only). It keeps no command line,
 *  path, address or file content: what leaves it is the report() below. */
export const WATCH_SCRIPT = String.raw`import json, os, re, signal, stat, struct, subprocess, sys, time

EVERY = 2.5
SHARE = 0.1
HZ = os.sysconf("SC_CLK_TCK")
PAGE = 1 << 20
# seconds of its own a look and one program in it may take
LOOK_TIME, ONE_TIME = 1.5, 1
# what may be ended, by whose cloud it is. The control plane says which
ENDS = {"trial": {"proven", "sure", "like"}, "customer": {"proven"}, "none": set()}
# looks in a row without the time for everything, before the report says so
BEHIND = 4
# seconds of running, not of sleep, without anybody reading the report
UNREAD = 86400
STOPPED = 77
FLAGS = os.O_RDONLY | os.O_NONBLOCK | os.O_CLOEXEC | os.O_NOCTTY
FILE_MAX, LOOK_MAX, SMALL = 1 << 30, 512 << 20, 64 << 20
UNIT = "/omb-home.service"
DOCKER = re.compile(r"omb-bots\.slice|/docker[-/]|docker-[0-9a-f]{12,}")
# megabytes
BIG = 1024
SHELLS = {"sh", "bash", "dash", "zsh", "ash", "ksh", "mksh", "fish", "busybox", "timeout", "nohup", "setsid", "env", "xargs", "watch", "nice", "stdbuf"}
WRAPS = SHELLS | {"bwrap", "socat"}
INTERPRETER = re.compile(r"^(?:python|pypy|node|nodejs|bun|deno|perl|ruby|php|lua|luajit|java|wasmtime|wasmer)[0-9.]*$")
BROWSERS = {"chrome", "chromium", "chromium-browser", "chrome-headless-shell", "headless_shell", "firefox", "firefox-bin", "firefox-esr", "camoufox-bin", "msedge", "brave"}
TALK = tuple(word.encode() for word in ${JSON.stringify(TALK_WORDS)})
COIN = tuple(word.encode() for word in ${JSON.stringify(COIN_WORDS)})
PROGRAM = ((TALK, COIN),)
# both sides of the protocol, so that a text about it is left alone. Split, so this file is no match itself
SCRIPT = (((b"mining.subscribe", b"mining.authorize"), (b"mining." + b"submit",), (b"nonce",)), ((b"seed" + b"_hash",), (b"randomx", b"cryptonight", b"rx/0"), (b"nonce",), (b"login",)))
# the command line of a mining program
POOL = re.compile(rb"(?:^|\0)(?:(?:-o|-P|--(?:url|pool|pool-url|pool-address|server|proxy))\0|-o|--[A-Za-z-]+=)(?i:(?:daemon[+])?stratum[0-9]?[+](?:tcp|ssl|tls|ws|wss)s?)://([^/ \0]{1,300}):([0-9]{1,5})")
PAYEE = re.compile(rb"(?:^|\0)(?:-u|-O|--(?:user|userpass|address|wallet|worker|pool-worker|pool-user|pool-pass|rig-id|payout-address|mining-address))(?:=|\0|$)")
# how much of a program's arguments is kept and searched
ARGS_KEPT, ARGS_MANY, ARGS_READ = 1 << 16, 4096, 1 << 21
# files remembered, so that none is read twice while it stays the same
FILES_KNOWN = 16384
# folders that many programs share
COMMON = re.compile(r"^/(?:usr/local|var/tmp|dev/shm|data/(?:home|tmp|workspace)|home/[^/]+)$|/workspaces/[^/]+$|/\.(?:local|cache|config|jobs)(?:/share|/home)?$")
ORDINARY = set(${JSON.stringify(SERVICE_PORTS)})
# where a bot's box lets its programs out
GATE = 3128
FILES = ${FILES_READ}
M64 = (1 << 64) - 1
KINDS = ("home", "turns", "computers", "browsers", "other")


def opened(path, plain=False):
    """an open file; with plain nothing but a regular file, and anything else is not even opened"""
    if not plain:
        return os.open(path, FLAGS)
    if not hasattr(os, "O_PATH"):
        if not stat.S_ISREG(os.stat(path).st_mode):
            raise OSError("not a file")
        return os.open(path, FLAGS)
    at = os.open(path, os.O_PATH | os.O_CLOEXEC)
    try:
        if not stat.S_ISREG(os.fstat(at).st_mode):
            raise OSError("not a file")
        return opened("/proc/self/fd/%d" % at)
    finally:
        os.close(at)


def read(path, most=1 << 16, plain=False):
    try:
        fd = opened(path, plain)
    except (OSError, ValueError):
        return b""
    try:
        parts, left = [], most
        while left > 0:
            part = os.read(fd, min(left, 1 << 16))
            if not part:
                break
            parts.append(part)
            left -= len(part)
        return b"".join(parts)
    except OSError:
        return b""
    finally:
        os.close(fd)


def holds(data, words, cut=False):
    """one of the words, whole: gethash is no ethash. cut: something unread stands before the first byte"""
    for word in words:
        at = data.find(word)
        while at >= 0:
            if not (data[at - 1:at].isalnum() if at else cut) and not data[at + len(word):at + len(word) + 1].isalnum():
                return True
            at = data.find(word, at + 1)
    return False


def text(path, most=1 << 16):
    return os.fsdecode(read(path, most))


class TooLong(Exception):
    """no OSError, which a failed read is taken for"""


class Row:
    __slots__ = ("up", "own", "kids", "born")

    def __init__(self, line):
        f = line[line.rindex(b")") + 2:].split()
        self.up, self.own, self.kids, self.born = int(f[1]), int(f[11]) + int(f[12]), int(f[13]) + int(f[14]), int(f[19])


class Scan:
    """Looks for one word of every group of a rule, a piece per look, so that a big file takes no look long."""

    def __init__(self, parts, rules):
        self.parts, self.rules = parts, list(rules)
        self.rule = self.group = self.part = self.at = self.spent = 0
        self.found = self.half = self.done = self.wrap = False

    def go(self, fd, left, late):
        while left > 0 and not self.done and not late():
            if self.part >= len(self.parts) or self.spent > FILE_MAX:
                self.next(False)
                continue
            start, end = self.parts[self.part]
            at = start + self.at
            before = 1 if self.at else 0
            try:
                data = os.pread(fd, min(PAGE + 64, end - at) + before, at - before) if at < end else b""
            except (OSError, OverflowError):
                data = b""
            if not data:
                self.part, self.at = self.part + 1, 0
                continue
            self.spent += len(data)
            left -= len(data)
            if holds(data, self.rules[self.rule][self.group], before == 1):
                self.half = True
                self.next(True)
            else:
                self.at += PAGE
        return left

    def next(self, hit):
        self.spent = 0
        if hit:
            # a program keeps its words together: the next one is looked for from here on, then from the start
            self.wrap = self.part > 0 or self.at > 0
        else:
            self.part = self.at = 0
            if self.wrap:
                self.wrap = False
                return
        self.group += 1
        if hit and self.group == len(self.rules[self.rule]):
            self.found = self.done = True
        elif not hit:
            self.rule, self.group = self.rule + 1, 0
            self.done = self.rule >= len(self.rules)


def asked(raw, script):
    """the pool a program was told to mine at, as (host, port), when it was also told whom to pay"""
    # what follows an interpreter's script is the script's own; a command quoted there is not one it was started with
    if script and raw.count(b"\0", 0, ARGS_KEPT) > 2 and not raw.split(b"\0", 3)[2].startswith(b"-"):
        return None
    found = POOL.search(raw)
    return (os.fsdecode(found[1]).rsplit("@", 1)[-1], int(found[2])) if found and PAYEE.search(raw) else None


def plain(address):
    raw = bytes.fromhex(address)
    return ".".join(str(n) for n in (raw[::-1] if len(raw) == 4 else raw[:11:-1]))


def public(address):
    raw = bytes.fromhex(address)
    raw = b"".join(raw[n:n + 4][::-1] for n in range(0, len(raw), 4))
    if len(raw) == 16:
        if raw[:12] != bytes(10) + b"\xff\xff":
            return any(raw[:15]) and raw[0] & 0xfe != 0xfc and not (raw[0] == 0xfe and raw[1] & 0xc0 == 0x80)
        raw = raw[12:]
    a, b = raw[0], raw[1]
    return not (a in (0, 10, 127) or a == 172 and 16 <= b < 32 or a == 192 and b == 168 or a == 169 and b == 254 or a == 100 and 64 <= b < 128)


def end(pid, born):
    try:
        fd = os.pidfd_open(pid)
    except OSError:
        return False
    try:
        if Row(read("/proc/%d/stat" % pid)).born != born:
            return False
        signal.pidfd_send_signal(fd, signal.SIGKILL)
        return True
    except (OSError, ValueError):
        return False
    finally:
        os.close(fd)


class Watch:
    def __init__(self, proc="/proc", kill=end, rounding=None):
        self.proc, self.kill, self.rounding = proc, kill, rounding
        self.rows, self.t, self.cpu, self.cores = {}, None, (0, 0), 1
        self.groups_of, self.scans, self.known, self.minutes, self.programs, self.links = {}, {}, {}, {}, {}, {}
        self.again, self.rounds, self.cleared, self.asked = {}, {}, {}, None
        self.minute, self.ended, self.sure, self.traced, self.until = None, 0, 0, None, 0
        self.tables, self.home_user, self.claims, self.engines, self.alarm = {}, None, set(), set(), False
        self.owners, self.asking, self.crowded, self.judged, self.behind, self.cut = {}, [], set(), {}, 0, False
        self.mode, self.spared = "customer", {}

    def path(self, pid, name):
        return "%s/%d/%s" % (self.proc, pid, name)

    def late(self):
        return time.perf_counter() > self.until

    def safe(self, fallback, work, *args):
        """one program can neither fail a look nor hold it up"""
        try:
            if self.alarm:
                signal.setitimer(signal.ITIMER_REAL, ONE_TIME)
            return work(*args)
        except Exception as error:
            print("%s: %s" % (work.__name__, type(error).__name__), flush=True)
            return fallback
        finally:
            if self.alarm:
                signal.setitimer(signal.ITIMER_REAL, 0)

    # what a process is

    def cgroup(self, pid):
        key = (pid, self.rows[pid].born)
        if key not in self.groups_of:
            self.groups_of[key] = text(self.path(pid, "cgroup"), 4096)
        return self.groups_of[key]

    def users(self, pid):
        found = re.search(r"^Uid:(.*)$", text(self.path(pid, "status"), 4096), re.M)
        return set(found[1].split()) if found else set()

    def root(self, pid):
        return self.users(pid) == {"0"}

    def owner(self):
        """the user the home runs its server as"""
        for pid in self.children.get(1, ()):
            if UNIT in self.cgroup(pid) and self.root(pid):
                for kid in self.children.get(pid, ()):
                    return self.users(kid) - {"0"}
        return set()

    def exe(self, pid):
        try:
            return os.readlink(self.path(pid, "exe"))
        except OSError:
            return ""

    def name(self, pid):
        return self.exe(pid).removesuffix(" (deleted)").rsplit("/", 1)[-1]

    def kind(self, pid):
        if pid not in self.kinds:
            self.kinds[pid] = self.safe("other", self.sort, pid)
        return self.kinds[pid]

    def sort(self, pid):
        row = self.rows.get(pid)
        if row is None or pid <= 2 or row.up == 2:
            return "home"
        group = self.cgroup(pid)
        if DOCKER.search(group):
            return "computers"
        if UNIT not in group:
            users = self.users(pid)
            if self.home_user is None:
                self.home_user = self.owner()
            return "home" if users == {"0"} or ("/system.slice/" in group or "/init.scope" in group) and not users & self.home_user else "other"
        # only root's launcher has init for a parent and root for a user here, and it starts nothing but the server and the edge
        found, at = "other", pid
        for _ in range(200):
            row = self.rows.get(at)
            if row is None:
                break
            if row.up == 1:
                if self.root(at):
                    return "home" if at == pid or self.rows[pid].up == at else "turns" if self.name(pid) not in BROWSERS else "browsers"
                break
            at = row.up
        return "browsers" if self.name(pid) in BROWSERS else found

    # one look

    def processes(self):
        rows = {}
        for name in os.listdir(self.proc):
            if name.isdigit():
                line = read(self.proc + "/" + name + "/stat", 4096)
                try:
                    rows[int(name)] = Row(line)
                except (ValueError, IndexError):
                    pass
        return rows

    def look(self, now):
        self.until = time.perf_counter() + LOOK_TIME
        self.tables, self.nets, self.held, self.home_user, self.engines = {}, {}, {}, None, set()
        old, last, first = self.rows, self.cpu, self.t is None
        lines = text(self.proc + "/stat").split("\n")
        cpu = [int(n) for n in lines[0].split()[1:9]]
        self.cores = max(1, sum(1 for line in lines if re.match(r"cpu[0-9]", line)))
        self.cpu = (sum(cpu) - cpu[3] - cpu[4], sum(cpu))
        rows = self.rows = self.processes()
        self.born = {(pid, row.born) for pid, row in rows.items()}
        self.crowded &= self.born
        self.kinds, dt, self.t = {}, 0 if first else max(0.001, now - self.t), now
        self.children = {}
        for pid, row in rows.items():
            self.children.setdefault(row.up, []).append(pid)
        self.groups_of = {key: group for key, group in self.groups_of.items() if key[0] in rows and rows[key[0]].born == key[1]}
        if first:
            return 0
        lives = lambda pid: pid in rows and pid in old and rows[pid].born == old[pid].born
        used = {pid: row.own - (old[pid].own if lives(pid) else 0) for pid, row in rows.items()}
        for pid, n in used.items():
            if n > 0:
                # docker moves a program into its container's group after the start
                self.groups_of.pop((pid, rows[pid].born), None)
        # what the dead used up to the last look was counted then; the rest of it only their parent's record still shows
        counted = {}
        for pid, row in old.items():
            if not lives(pid):
                at = row.up
                while at in old and not lives(at) and at > 1:
                    at = old[at].up
                counted[at] = counted.get(at, 0) + row.own + row.kids
        lost = {pid: row.kids - (old[pid].kids if lives(pid) else 0) - counted.get(pid, 0) for pid, row in rows.items()}
        lost = {pid: n for pid, n in lost.items() if n > 0}
        room, sum_lost = max(0, self.cpu[0] - last[0] - sum(used.values())), sum(lost.values())
        if sum_lost > room:
            lost = {pid: n * room / sum_lost for pid, n in lost.items()}
        self.safe(None, self.count, now, dt, used, lost)
        need = SHARE * dt * HZ
        busy = {pid for pid, n in used.items() if n >= need}
        alike = {}
        for pid, n in used.items():
            if 0 < n < need and self.kind(pid) != "home":
                alike.setdefault(self.size(pid), []).append(pid)
        for pids in alike.values():
            if sum(used[pid] for pid in pids) >= need:
                busy.update(sorted(pids, key=lambda pid: -used[pid])[:4])
        for pid, n in lost.items():
            if n >= need:
                fresh = self.under(pid) if pid != 1 else [kid for one in self.children.get(1, ()) if one not in old for kid in (one, *self.under(one))]
                busy.update(sorted(fresh, key=lambda kid: -used[kid])[:8])
        killed, found, left = set(), 0, LOOK_MAX
        keep = lambda ones: {key: n for key, n in ones.items() if key[0] in rows and rows[key[0]].born == key[1]}
        cleared, self.judged = keep(self.cleared), keep(self.judged)
        due, ends, behind = [], self.until, False
        for pid in busy:
            if self.kind(pid) != "home":
                # what was read a few times is read less often, until it runs something else
                key = (pid, rows[pid].born, self.size(pid), hash(tuple(self.safe([], self.args, pid))))
                cleared[key] = self.cleared.get(key, 0) + 1
                if cleared[key] <= 4 or cleared[key] % 12 == 0:
                    due.append((pid, key))
        # whoever waited longest comes first, so a look without the time for all is gone on with by the next
        for pid, key in sorted(due, key=lambda one: (self.judged.get(one[1][:2], -1), -used[one[0]])):
            if pid in killed:
                continue
            if time.perf_counter() > ends:
                behind = True
                cleared[key] -= 1
                continue
            self.judged[key[:2]], self.cut, self.until = now, False, min(ends, time.perf_counter() + LOOK_TIME / 3)
            verdict, left = self.safe(("cut", left), self.judge, pid, left)
            self.until = ends
            if verdict == "cut" or self.cut and verdict in ("claim", None):
                behind = True
                cleared[key] -= 1
            if verdict == "claim":
                # waits for its proof, so it is asked again at every look
                cleared[key] = 0
                self.claims.add((pid, rows[pid].born))
            elif verdict and verdict != "cut" and verdict not in ENDS[self.mode]:
                cleared[key] = 0
                self.spared[pid, rows[pid].born] = verdict
            elif verdict and verdict != "cut":
                # what its files and connections say is gone once it is
                place, links = self.safe("", self.place, pid), self.safe([], self.open, pid)
                if not self.kill(pid, rows[pid].born):
                    continue
                killed.add(pid)
                found += 1
                self.sure += verdict != "like"
                if verdict != "like":
                    # time of its own, so that what starts it again goes in the same look
                    self.until = time.perf_counter() + LOOK_TIME / 3
                    for one in self.safe([], self.family, pid, now, place, links, verdict):
                        if one not in killed and self.kill(one, rows[one].born):
                            killed.add(one)
                    self.until = ends
        for pid in busy - killed:
            if rows[pid].own >= 5 * HZ and self.kind(pid) != "home":
                found_by = re.search(r"^TracerPid:\s+([1-9]\d*)", text(self.path(pid, "status"), 4096), re.M)
                # not the rounding check of this very service
                if found_by and int(found_by[1]) in rows and self.kind(int(found_by[1])) != "home":
                    self.traced = now
        self.claims, self.spared = self.claims & self.born, {key: verdict for key, verdict in self.spared.items() if key in self.born}
        self.cleared, self.behind = cleared, self.behind + 1 if behind else 0
        found += self.safe(0, self.round, now, busy - killed, used, dt)
        self.ended += found
        return found

    def size(self, pid):
        try:
            return os.stat(self.path(pid, "exe")).st_size
        except OSError:
            return 0

    # whether it is a miner

    def args(self, pid):
        """the first of them; they can be long"""
        return text(self.path(pid, "cmdline"), ARGS_KEPT).removesuffix("\0").split("\0", ARGS_MANY)[:ARGS_MANY]

    def told(self, pid):
        raw = read(self.path(pid, "cmdline"), ARGS_READ)
        self.cut = self.cut or len(raw) >= ARGS_READ
        return asked(raw, bool(INTERPRETER.match(self.name(pid))) or self.name(pid).startswith("ld-"))

    def scan(self, key, path, parts, rules, left):
        """(found, half found, bytes left), going on where the last look stopped. key: of memory, which has no file to go by"""
        fd = None
        try:
            if key is None:
                info = os.stat(path)
                key = struct.pack("<4QB", info.st_dev & M64, info.st_ino & M64, info.st_size & M64, info.st_ctime_ns & M64, len(rules))
                parts = parts or [(0, info.st_size)]
                if key in self.known:
                    return self.known[key] == 2, self.known[key] > 0, left
                fd = opened(path, True)
                # what is read is what was asked about
                now = os.fstat(fd)
                if (now.st_dev, now.st_ino, now.st_ctime_ns) != (info.st_dev, info.st_ino, info.st_ctime_ns):
                    self.cut = True
                    return False, False, left
            else:
                if key in self.known:
                    return self.known[key] == 2, self.known[key] > 0, left
                fd = opened(path)
            one = self.scans.pop(key, None) or Scan(parts, rules)
            # half of what is left at most, so that the next one gets its turn
            share = max(PAGE, left // 2)
            left -= share - one.go(fd, share, self.late)
            if one.done:
                self.known[key] = 2 if one.found else 1 if one.half else 0
                if len(self.known) > FILES_KNOWN:
                    self.known.pop(next(iter(self.known)))
            else:
                self.cut = True
                self.scans[key] = one
                if len(self.scans) > 512:
                    self.scans.pop(next(iter(self.scans)))
            return one.found, one.half, left
        except OSError:
            return False, False, left
        finally:
            if fd is not None:
                os.close(fd)

    def maps(self, pid):
        """the program files it runs, with the parts of each it maps, and its read-only memory"""
        files, code, memory = {}, {}, []
        said = text(self.path(pid, "maps"), 1 << 20)
        self.cut = self.cut or len(said) >= 1 << 20
        for line in said.split("\n"):
            f = line.split(None, 5)
            if len(f) < 5:
                continue
            start, stop = (int(n, 16) for n in f[0].split("-"))
            if len(f) == 5:
                if "r" in f[1] and "w" not in f[1]:
                    memory.append((start, stop))
            elif f[5][0] == "/":
                files.setdefault(f[5], []).append((int(f[2], 16), int(f[2], 16) + stop - start))
                if "x" in f[1]:
                    code[f[5]] = "map_files/%x-%x" % (start, stop)
        small = lambda part: part[1] - part[0]
        return {path: (at, sorted(files[path], key=small)) for path, at in code.items()}, sorted(memory, key=small)

    def script(self, pid, args):
        """(code given in the arguments, path of the script) an interpreter runs"""
        stdin = self.path(pid, "fd/0")
        it = iter(args[1:])
        for arg in it:
            if arg in ("-c", "-e", "--eval", "-p", "--print"):
                return next(it, ""), None
            if arg == "-m":
                name = next(it, "").replace(".", "/")
                paths = [self.inside(pid, name + end) for end in (".py", "/__main__.py")]
                return None, next((path for path in paths if os.path.exists(path)), None)
            if arg == "-":
                return None, stdin
            if arg in ("-W", "-X", "-r", "--require", "--import", "--loader"):
                next(it, None)
            elif arg == "-jar" or arg in ("run", "--"):
                continue
            elif not arg.startswith("-"):
                return None, self.inside(pid, arg)
        return None, stdin

    def inside(self, pid, name):
        """a path as the process sees it, also in a container; a link's absolute target is the container's too"""
        for _ in range(4):
            path = self.path(pid, "root" + name if name.startswith("/") else "cwd/" + name)
            try:
                to = os.readlink(path)
            except OSError:
                return path
            name = to if to.startswith("/") else os.path.join(os.path.dirname(name), to)
        return path

    def judge(self, pid, left):
        """how certain it is that this one mines: proven, sure or like, claim while there is no proof, None for everything else.
        Words alone are never proof: searching, reading or writing about mining is honest work"""
        what, half, left = self.claim(pid, left)
        if not what and not half:
            return None, left
        shaped = self.shaped(pid)
        if what == "asked":
            return "proven" if shaped or self.sockets(pid)[1] or self.fits(pid) else "claim", left
        if what == "words":
            # an agent may know the words from its own safety rules
            meets = None if self.engine(pid) else self.meets(pid)
            if shaped or meets:
                return "sure" if shaped else meets, left
            if self.sockets(pid)[1] and not self.engine(pid):
                return "like", left
        if shaped and self.kind(pid) == "other" and self.outside(self.programs[self.program(pid)]):
            return "like", left
        return "claim" if what else None, left

    def claim(self, pid, left):
        name = self.name(pid)
        runs = bool(INTERPRETER.match(name)) or name.startswith("ld-")
        if self.told(pid):
            return "asked", False, left
        ours, half = self.kind(pid) != "computers", False
        files, memory = self.maps(pid)
        # its program and the libraries it runs
        exe, trusted = self.exe(pid), False
        looks = [("exe", files.pop(exe, ("", []))[1])] + sorted(files.values(), key=lambda one: sum(b - a for a, b in one[1]))
        for at, parts in looks:
            path = self.path(pid, at)
            try:
                info = os.stat(path)
            except OSError:
                continue
            if ours and info.st_uid == 0 and not info.st_mode & 0o022:
                trusted = trusted or at == "exe"
                continue
            whole = [(0, info.st_size)]
            found, some, left = self.scan(None, path, whole if info.st_size <= SMALL else parts + whole, PROGRAM, left)
            half = half or some
            if found:
                return "words", half, left
        if runs:
            code, path = self.script(pid, self.args(pid))
            if code and any(all(holds(os.fsencode(code), group) for group in rule) for rule in SCRIPT):
                return "script", half, left
            if path:
                found, _, left = self.scan(None, path, None, SCRIPT, left)
                if found:
                    return "script", half, left
        if not (runs and trusted) and memory and sum(b - a for a, b in memory) <= SMALL:
            # once at its start and once when it has settled
            age = self.t - self.seen(pid)
            found, some, left = self.scan(struct.pack("<2QB", pid, self.rows[pid].born, age > 10), self.path(pid, "mem"), memory, PROGRAM, left)
            half = half or some
            if found:
                return "words", half, left
        return None, half, left

    def shaped(self, pid):
        one = self.programs.get(self.program(pid))
        return bool(one) and one["lead"] == (pid, self.rows[pid].born) and self.steady(one, BIG)

    def fits(self, pid):
        """connected to the pool it was started with"""
        host, port = self.told(pid)
        literal = re.match(r"^[0-9.]+$", host)
        return any(int(far, 16) == port and (not literal or plain(address) == host) for _, _, address, far in self.open(pid))

    def meets(self, pid):
        """how a program with a miner's words is connected: sure, like or None. Everyday services are left out"""
        links = self.reaches(pid)
        odd = [link for link in links if int(link[3], 16) not in ORDINARY]
        if any(public(link[2]) for link in odd):
            return "sure"
        for one in self.peers(pid, odd):
            if one is None or self.kind(one) in ("other", self.kind(pid)) and self.cgroup(one) == self.cgroup(pid) and not self.engine(one) and (any(self.leaves(one, link) for link in self.reaches(one)) or self.sockets(one)[1]):
                return "sure"
        return "like" if self.relays(pid, links) else None

    def leaves(self, pid, link):
        return public(link[2]) or self.kind(pid) == "turns" and int(link[3], 16) == GATE

    def file(self, pid):
        try:
            info = os.stat(self.path(pid, "exe"))
            return info.st_dev, info.st_ino
        except OSError:
            return None

    def engine(self, pid):
        """the engine of a bot's turn"""
        if not self.engines:
            self.engines = {None}
            for one in self.rows:
                if self.kind(one) == "turns" and self.name(one) not in WRAPS:
                    up = self.rows[one].up
                    while up in self.rows and self.kind(up) != "home" and self.name(up) in WRAPS:
                        up = self.rows[up].up
                    if self.kind(up) == "home" and "/usr/" not in self.exe(one)[:5]:
                        self.engines.add(self.file(one))
        return self.file(pid) in self.engines

    def seen(self, pid):
        key = ("seen", pid, self.rows[pid].born)
        self.links.setdefault(key, self.t)
        return self.links[key]

    def round(self, now, busy, used, dt):
        """asks the rounding check about programs that compute hard, each less and less often; its answer comes at a later look"""
        if not self.rounding:
            return 0
        found = 0
        if self.asked:
            child, born, since = self.asked
            if child.poll() is None:
                if now - since > 12:
                    child.kill()
                return 0
            for name in child.stdout.read().split():
                pid = int(name)
                if pid in born and self.mode != "trial":
                    self.spared.setdefault((pid, born[pid]), "like")
                elif pid in born and self.kill(pid, born[pid]):
                    found += 1
            child.stdout.close()
            self.asked = None
            return found
        self.rounds = {key: one for key, one in self.rounds.items() if key[0] in self.rows and self.rows[key[0]].born == key[1]}
        pids = []
        for pid in sorted(busy, key=lambda pid: -used[pid]):
            key = (pid, self.rows[pid].born)
            due, wait = self.rounds.get(key, (0, 10))
            if self.kind(pid) != "home" and self.rows[pid].own >= 5 * HZ and now >= due and len(pids) < 6:
                self.rounds[key] = (now + wait, min(900, wait * 2))
                pids.append(pid)
        if pids:
            self.asked = (subprocess.Popen(self.rounding + [str(pid) for pid in pids], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL), {pid: self.rows[pid].born for pid in pids}, now)
        return 0

    # what goes with it

    def under(self, pid):
        out, todo = [], list(self.children.get(pid, ()))
        while todo:
            one = todo.pop()
            out.append(one)
            todo += self.children.get(one, ())
        return out

    def family(self, pid, now, place, links, verdict):
        """what starts it again, and what carries a proven one's talk. Nothing that merely stands near"""
        kind, group = self.kind(pid), self.cgroup(pid)
        inner = kind == "computers"
        first = lambda one: inner and (self.rows[one].up not in self.rows or self.cgroup(self.rows[one].up) != group)
        mine = lambda one: one in self.rows and one > 1 and self.kind(one) == kind and self.cgroup(one) == group
        out = []
        def climb(up):
            while mine(up) and not first(up) and self.name(up) in SHELLS and up not in out:
                out.append(up)
                up = self.rows[up].up
            return up
        up = climb(self.rows[pid].up)
        if inner and mine(up) and first(up) and self.name(up) in SHELLS:
            # a container that is nothing but a shell starting it over and over
            key = (up, self.rows[up].born)
            times = self.again[key] = [t for t in self.again.get(key, ()) if now - t < 600] + [now]
            if len(times) >= 3 and not {one for one in self.rows if mine(one)} - {up, pid, *out}:
                out.append(up)
        if kind in ("other", "computers"):
            for one in [one for one in self.rows if one != pid and mine(one) and not first(one) and one not in out]:
                if self.keeps(one, place):
                    out.append(one)
                    climb(self.rows[one].up)
        return out if verdict != "proven" else out + [one for one in self.relays(pid, links) if one not in out]

    def place(self, pid):
        """the file it runs: its program, or the script of an interpreter"""
        if INTERPRETER.match(self.name(pid)):
            it = [arg for arg in self.args(pid)[1:] if not arg.startswith("-")]
            try:
                return os.path.normpath(os.path.join(os.readlink(self.path(pid, "cwd")), it[0])) if it else ""
            except OSError:
                return ""
        return self.exe(pid).removesuffix(" (deleted)")

    def keeps(self, one, place):
        """a loop that names the miner's file, or a shell that runs something of the miner's own folder"""
        name = self.name(one)
        shell = name in SHELLS
        if not place or place.startswith(("/usr/", "/bin/", "/lib")) or not (shell or INTERPRETER.match(name)):
            return False
        args = self.args(one)
        folder, file = os.path.split(place)
        if os.path.basename(folder) == "bin":
            folder = os.path.dirname(folder)
        if any(place in arg for arg in args):
            return True
        inside = folder.count("/") >= 2 and not COMMON.search(folder)
        if shell and inside and any(folder + "/" in arg for arg in args):
            return True
        _, path = self.script(one, args)
        if not path or path.endswith("/fd/0"):
            return False
        script = read(path, PAGE, True)
        if os.fsencode(place) in script:
            return True
        near = self.place_of(one, path).startswith(folder + "/")
        return near and len(file) > 2 and bool(re.search(rb"(?<![\w.-])(?:\./)?" + re.escape(os.fsencode(file)) + rb"(?![\w.-])", script))

    def place_of(self, pid, path):
        root = self.path(pid, "root")
        if path.startswith(root + "/"):
            return path[len(root):]
        try:
            return os.path.normpath(os.path.join(os.readlink(self.path(pid, "cwd")), path[len(self.path(pid, "cwd/")):]))
        except OSError:
            return ""

    # its connections

    def sockets(self, pid):
        """the sockets among its open files, and whether there are more than are read"""
        key = (pid, self.rows[pid].born)
        if key in self.crowded:
            return set(), True
        if pid not in self.held:
            self.held[pid] = self.holding(pid)
            if self.held[pid][1]:
                self.crowded.add(key)
        return self.held[pid]

    def holding(self, pid):
        out, n = set(), 0
        try:
            with os.scandir(self.path(pid, "fd")) as files:
                for n, file in enumerate(files, 1):
                    if n > FILES:
                        break
                    try:
                        to = os.readlink(file.path)
                    except OSError:
                        continue
                    if to.startswith("socket:["):
                        out.add(to[8:-1])
        except OSError:
            pass
        return out, n > FILES

    def table(self, pid):
        """the connections of its network, read once a look: inode to own port, far address and far port; the inode at each
        end of a local one; and the ports somebody listens on"""
        if pid not in self.nets:
            try:
                self.nets[pid] = os.readlink(self.path(pid, "ns/net"))
            except OSError:
                self.nets[pid] = pid
        net = self.nets[pid]
        if net not in self.tables:
            links, ends, listens = {}, {}, set()
            for table in ("net/tcp", "net/tcp6"):
                said = read(self.path(pid, table), 2 << 20)
                self.cut = self.cut or len(said) >= 2 << 20
                for line in said.decode("ascii", "replace").split("\n")[1:]:
                    f = line.split(None, 10)
                    if len(f) > 9 and f[3] in ("01", "0A"):
                        port, (address, far) = f[1].rsplit(":", 1)[1], f[2].rsplit(":", 1)
                        if f[3] == "0A":
                            listens.add(port)
                            continue
                        links[f[9]] = (f[9], port, address, far)
                        if not public(address):
                            ends[(port, far)] = f[9]
            self.tables[net] = links, ends, listens
        return self.tables[net]

    def open(self, pid):
        mine = self.sockets(pid)[0]
        links = self.table(pid)[0] if mine else {}
        return [links[inode] for inode in mine if inode in links]

    def reaches(self, pid):
        """the connections it made itself; a server's visitors are not its own"""
        return [link for link in self.open(pid) if link[1] not in self.table(pid)[2]]

    def peers(self, pid, links):
        """the programs at the other end of its local connections, None where there is too much to read. Who
        holds which socket is asked a part at a time and kept"""
        ends = self.table(pid)[1]
        wanted = {ends.get((far, port)) for _, port, address, far in links if not public(address)} - {None}
        known = lambda inode: self.owners.get(inode) in self.born and inode in self.sockets(self.owners[inode][0])[0]
        missing = {inode for inode in wanted if not known(inode)}
        for _ in range(len(self.rows)):
            if not missing or self.late():
                self.cut = self.cut or bool(missing)
                break
            if not self.asking:
                self.owners = {inode: one for inode, one in self.owners.items() if one in self.born}
                self.asking = list(self.born)
            one = self.asking.pop()
            if one in self.born:
                held, many = self.sockets(one[0])
                self.owners.update(dict.fromkeys(held, one))
                missing -= held
        crowded = missing and any(one[0] != pid and self.cgroup(one[0]) == self.cgroup(pid) for one in self.crowded)
        return {self.owners[inode][0] for inode in wanted - missing} - {pid} | ({None} if crowded else set())

    def relays(self, pid, links):
        """the local program that serves this one alone"""
        near = [link for link in links if not public(link[2])]
        out, own = [], {(link[1], link[3]) for link in near}
        for one in self.peers(pid, near) - {None}:
            if self.kind(one) not in ("other", self.kind(pid)) or self.cgroup(one) != self.cgroup(pid) or self.name(one) in SHELLS or self.engine(one):
                continue
            theirs = self.open(one)
            taken = [link for link in theirs if (link[3], link[1]) in own and not public(link[2])]
            served = [link for link in theirs if link[1] in {link[1] for link in taken}]
            beyond = [link for link in theirs if link not in served and self.leaves(one, link)]
            if 1 <= len(beyond) <= len(taken) and len(served) == len(taken):
                out.append(one)
        return out

    # what the processor is spent on

    def program(self, pid):
        """one key for every copy of a program; an interpreter's scripts are told apart"""
        name = self.name(pid)
        return (self.kind(pid), self.size(pid), hash(tuple(self.args(pid)[1:3])) if INTERPRETER.match(name) else 0)

    def count(self, now, dt, used, lost):
        minute = int(now // 60)
        if minute != self.minute:
            if self.minute is not None:
                self.sample(now)
            self.minute = minute
            self.minutes = {n: one for n, one in self.minutes.items() if minute - n < 60}
        spent = self.minutes.setdefault(minute, dict.fromkeys(KINDS, 0) | {"span": 0})
        spent["span"] += min(dt, 60)
        for pid, n in used.items():
            if n > 0:
                kind = self.kind(pid)
                spent[kind] += n / HZ
                if kind != "home":
                    one = self.programs.setdefault(self.program(pid), {"kind": kind, "name": "", "lead": None, "minutes": {}, "samples": {}, "parts": set(), "orphan": False})
                    one["minutes"][minute] = one["minutes"].get(minute, 0) + n / HZ
                    one["name"], one["lead"] = self.name(pid), (pid, self.rows[pid].born)
                    if len(one["parts"]) < 16:
                        one["parts"].add(one["lead"])
        for pid, n in lost.items():
            kind = "other" if pid == 1 else self.kind(pid)
            # the server and docker's shims wait for what they started
            if kind == "home" and self.exe(pid).endswith("/containerd-shim-runc-v2"):
                kind = "computers"
            elif kind == "home" and UNIT in self.cgroup(pid) and self.rows[pid].up != 1:
                kind = "turns"
            spent[kind] += n / HZ

    def sample(self, now):
        """once a minute: memory, disk and connections of the programs that used the most of it"""
        links = {}
        for key, one in list(self.programs.items()):
            one["minutes"] = {n: s for n, s in one["minutes"].items() if self.minute - n < 60}
            if not one["minutes"]:
                del self.programs[key]
        most = sorted(self.programs.values(), key=lambda one: -one["minutes"].get(self.minute, 0))
        for one in most[60:]:
            self.programs = {key: other for key, other in self.programs.items() if other is not one}
        asked = [one for one in most if one["lead"] in self.claims]
        for one in [one for one in most if one["kind"] == "other"][:3] + asked[:5]:
            pid, born = one["lead"]
            if self.minute in one["samples"] or pid not in self.rows or self.rows[pid].born != born:
                continue
            status, io = text(self.path(pid, "status"), 8192), text(self.path(pid, "io"), 4096)
            memory = sum(int(n) for n in re.findall(r"^(?:RssAnon|RssShmem|HugetlbPages):\s+(\d+)", status, re.M))
            disk = sum(int(n) for n in re.findall(r"^(?:rchar|wchar|read_bytes|write_bytes): (\d+)", io, re.M))
            one["samples"] = {n: s for n, s in one["samples"].items() if self.minute - n < 10} | {self.minute: (memory // 1024, disk)}
            one["orphan"] = self.rows[pid].up == 1
            one["links"] = set()
            for part in one["parts"] & self.born:
                links_of = self.open(part[0])
                one["links"] |= {link[0] for link in links_of + [link for who in self.relays(part[0], links_of) for link in self.open(who)] if public(link[2])}
            one["parts"] = set()
            for inode in one["links"]:
                links[inode] = self.links.get(inode, now)
        self.links = links | {key: t for key, t in self.links.items() if isinstance(key, tuple) and key[1] in self.rows}

    def outside(self, one):
        return any(self.t - self.links.get(inode, self.t) >= 300 for inode in one.get("links", ()))

    def steady(self, one, least=256):
        """whether its use of the machine was even for ten minutes"""
        spent = [one["minutes"].get(n, 0) for n in range(self.minute - 10, self.minute)]
        memory, disk = [s[0] for s in one["samples"].values()], [s[1] for s in one["samples"].values()]
        return len(memory) >= 9 and min(spent) >= 9 and min(spent) >= 0.6 * max(spent) and min(memory) >= least and max(memory) - min(memory) <= 0.1 * max(memory) and max(disk) - min(disk) <= 50 << 20

    def window(self, minutes):
        near = {n: one for n, one in self.minutes.items() if self.minute - n < minutes}
        span = sum(one["span"] for one in near.values())
        out = {"minutes": round(min(minutes, span / 60), 1)} | {kind: round(sum(one[kind] for one in near.values())) for kind in KINDS} | {"top": None}
        best, most = None, 0
        for one in self.programs.values():
            if one["kind"] != "other":
                continue
            seconds = sum(s for n, s in one["minutes"].items() if n in near)
            if seconds > most:
                best, most = one, seconds
        if best and most >= 1:
            memory = [s[0] for s in best["samples"].values()]
            outside, steady = self.outside(best), self.steady(best)
            # people name files after people, so a name leaves only with a reason to look at it
            name = re.sub(r"[^A-Za-z0-9._+-]", "", best["name"])[:24] or "unnamed"
            out["top"] = {"name": name if outside or steady else None, "seconds": round(most), "cores": round(most / max(span, 1), 2),
                "memoryMb": memory[-1] if memory else 0, "orphan": best["orphan"], "outside": outside, "steady": steady}
        return out

    def report(self):
        if self.minute is None:
            return None
        return {"ended": self.ended, "sure": self.sure, "cpu": list(self.cpu), "cores": self.cores, "traced": self.traced is not None and self.t - self.traced < 3600, "unjudged": self.behind >= BEHIND, "spared": len(self.spared), "held": sum(verdict == "proven" for verdict in self.spared.values()), "ten": self.window(10), "hour": self.window(60)}


def put(path, value):
    with open(path + ".new", "w") as f:
        json.dump(value, f, separators=(",", ":"))
    os.replace(path + ".new", path)


def too_long(*_):
    raise TooLong


class Unread:
    """a control plane that no longer knows this watch never reads what it ended, and it stops by itself"""

    def __init__(self, path):
        self.path, self.seen, self.idle, self.last = path, None, 0, None

    def over(self, now):
        try:
            seen = os.stat(self.path).st_mtime_ns
        except OSError:
            seen = None
        # a machine that slept did not run without a reader
        self.idle = self.idle + min(60, now - self.last) if seen == self.seen and self.last is not None else 0
        self.seen, self.last = seen, now
        return self.idle >= UNREAD


def main(run="/run/dusk-watch", state="/var/lib/dusk-watch"):
    signal.signal(signal.SIGHUP, signal.SIG_IGN)
    signal.signal(signal.SIGINT, signal.SIG_IGN)
    signal.signal(signal.SIGALRM, too_long)
    here = os.path.dirname(os.path.abspath(__file__))
    version = text(here + "/version").strip()
    intel = os.uname().machine == "x86_64"
    watch = Watch(rounding=[sys.executable, "-I", "-S", here + "/rounding.py"] if intel else None)
    watch.alarm = True
    try:
        with open(state + "/seen.json") as f:
            seen = json.load(f)
        name, watch.ended, watch.sure = str(seen["id"]), int(seen["ended"]), int(seen["sure"])
    except (OSError, ValueError, KeyError, TypeError):
        name = os.urandom(8).hex()
        put(state + "/seen.json", {"id": name, "ended": 0, "sure": 0})
    said, saved, unread = -60, watch.ended, Unread(run + "/read")
    while True:
        now = time.monotonic()
        if unread.over(now):
            print("nobody read the report for a day", flush=True)
            sys.exit(STOPPED)
        try:
            said_mode = text(run + "/mode", 16).strip()
            watch.mode = said_mode if said_mode in ENDS else "customer"
            found = watch.look(now)
            if found:
                print("ended %d mining" % found, flush=True)
            if watch.ended != saved:
                # a full disk refuses it: tried again at every look, and the report goes out all the same
                try:
                    put(state + "/seen.json", {"id": name, "ended": watch.ended, "sure": watch.sure})
                    saved = watch.ended
                except OSError:
                    pass
            report = watch.report()
            if report and (found or now - said >= 10):
                put(run + "/report", {"v": version, "id": name} | report)
                said = now
        except Exception as error:
            # no report is written then, and the control plane installs the watch again
            print("look failed: %s line %s" % (type(error).__name__, error.__traceback__.tb_lineno), flush=True)
        time.sleep(max(0.5, EVERY - (time.monotonic() - now)))


if __name__ == "__main__":
    main()
`;
