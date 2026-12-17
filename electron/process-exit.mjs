import { scrubText } from "./error-report.mjs";

// NTSTATUS and C runtime codes a crashed Windows process exits with (winnt.h / ntstatus.h)
const WINDOWS_CODES = new Map([
  [0xC0000005, "access violation"], [0xC0000409, "fail-fast"], [0xC00000FD, "stack overflow"], [0xC0000374, "heap corruption"],
  [0xC000001D, "illegal instruction"], [0xC0000135, "dll not found"], [0xC0000142, "dll init failed"], [0x80000003, "breakpoint"],
  [0xE06D7363, "c++ exception"], [0xC0000017, "no memory"], [0xC0000420, "assertion failure"],
  // crashpad's kTerminationCodeNotConnectedToHandler (util/win/termination_codes.h): a native crash in a process whose
  // crash handler was never started, so the original exception code is gone
  [0xFFFF7003, "native crash, no crash handler"],
]);

/** An exit code as people and tools name it. Electron sign-extends the 32-bit Windows code (-36861 is 0xFFFF7003), and
 * elsewhere child-process-gone carries the raw waitpid status (Electron 43), so exit 1 arrives as 256. */
export function exitCodeText(code, platform = process.platform) {
  if (!Number.isInteger(code)) return "none";
  if (platform !== "win32") return String(code > 255 && code <= 0xffff && (code & 0xff) === 0 ? code >> 8 : code);
  if (code >= 0 && code < 256) return String(code);
  const unsigned = code >>> 0;
  const hex = `0x${unsigned.toString(16).toUpperCase().padStart(8, "0")}`;
  const known = WINDOWS_CODES.get(unsigned);
  return known ? `${hex} ${known}` : `${code} ${hex}`;
}

/** One of our own children that stopped: `what` names it and when, then its exit code and its last failing stderr line. */
export function stoppedText(what, { code, problem } = {}, platform = process.platform) {
  return `${what} (exit ${exitCodeText(code, platform)})${problem ? `: ${problem}` : ""}`;
}

/** A process name as one analytics word: "Network Service" is network_service. */
export function serviceWord(name) {
  const slug = String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return slug || null;
}

const PROBLEM = /\b(error|fatal|abort(ed)?|panic|exception|assert(ion)?|segmentation|terminat(e|ing)|mutex|out of memory|oom)\b/i;
// the header Node prints for an uncaught throw or rejection: TypeError, RangeError, DataDirLeaseError, with or without a
// [code]; the words above miss them
const THROWN = /^\s*(?:Uncaught\s+)?(?:[A-Z][\w$]*)?(?:Error|Exception)(?:\s*\[[\w-]+\])?:/;
// the server's own lines when it cannot open its port, after which it exits 1
const NO_LISTEN = /\b(?:cannot|failed to) listen\b|\bE(?:ADDRINUSE|ACCES)\b/;
// a stack frame names a function, not the failure
const FRAME = /^\s+at\s/;
// the crashpad client's own line on Windows when a process crashes with no crash handler; it says only that, and would
// hide the line that named the failure
const CRASHPAD_NOISE = /crashpad[\\/]client[\\/]crashpad_client_win\.cc:\d+\] not connected\s*$/;

// the properties Node prints under a thrown error's header ({ code: ..., errcode: 10, errstr: 'disk I/O error' }) describe
// that header: on their own the scrub turns node:sqlite's errstr into "errstr: [text]" (#521)
const PROPERTY = /^\s+[A-Za-z_$][\w$]*: /;
// SQLite's own fixed wording (sqlite3_errstr) and result code, which carry nothing of the person's: kept as they are
const SQLITE_ERRSTR = /^\s+errstr: '([A-Za-z][A-Za-z /]{2,60})',?$/;
const SQLITE_ERRCODE = /^\s+errcode: (\d{1,6}),?$/;

/** The last lines a child wrote to stderr; problem() is the latest that names a failure, scrubbed and short. */
export function createStderrTail(limit = 40) {
  const lines = [];
  return {
    push(chunk) {
      for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) lines.push(line);
      if (lines.length > limit) lines.splice(0, lines.length - limit);
    },
    problem() {
      let errstr = null, errcode = null;
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i];
        if (PROPERTY.test(line) && lines.slice(0, i).some((before) => THROWN.test(before))) {
          errstr ??= SQLITE_ERRSTR.exec(line)?.[1] ?? null;
          errcode ??= SQLITE_ERRCODE.exec(line)?.[1] ?? null;
          continue;
        }
        if (FRAME.test(line) || CRASHPAD_NOISE.test(line) || !(PROBLEM.test(line) || THROWN.test(line) || NO_LISTEN.test(line))) continue;
        const sqlite = THROWN.test(line) && errstr ? ` (SQLite: ${errstr}${errcode ? `, errcode ${errcode}` : ""})` : "";
        return `${scrubText(line).slice(0, 160 - sqlite.length)}${sqlite}`;
      }
      return null;
    },
  };
}
