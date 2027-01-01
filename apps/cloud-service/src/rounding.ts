/** Miners of RandomX switch the processor's rounding mode all the time, which hardly any other software has a use for
 *  (github.com/tevador/randomx-sniffer). Reads the mode of each process's busiest threads and prints the processes that do.
 *  Only a thread that is computing is ever stopped, for well under a millisecond: one waiting in a call would see it
 *  interrupted. A traced thread also stops at every signal it gets, so those are handed on at once. Each thread has its own
 *  child of this script, whose end frees it whatever happened. */
export const ROUNDING_SCRIPT = `import ctypes, os, sys, time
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
