import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { createStderrTail, exitCodeText, serviceWord, stoppedText } from "./process-exit.mjs";

test("exit codes read the way Windows names them", () => {
  assert.equal(exitCodeText(-36861, "win32"), "0xFFFF7003 native crash, no crash handler");
  assert.equal(exitCodeText(-36862, "win32"), "-36862 0xFFFF7002");
  assert.equal(exitCodeText(-1073741819, "win32"), "0xC0000005 access violation");
  assert.equal(exitCodeText(3221226505, "win32"), "0xC0000409 fail-fast");
  assert.equal(exitCodeText(1, "win32"), "1");
  assert.equal(exitCodeText(-36861, "linux"), "-36861");
  assert.equal(exitCodeText(undefined, "win32"), "none");
});

test("a process name becomes one analytics word", () => {
  assert.equal(serviceWord("Network Service"), "network_service");
  assert.equal(serviceWord("dusk bot server"), "dusk_bot_server");
  assert.equal(serviceWord(""), null);
  assert.equal(serviceWord(undefined), null);
});

test("the stderr tail keeps the latest failure line, scrubbed", () => {
  const tail = createStderrTail(5);
  tail.push("listening on 8811\nError: boom\n");
  tail.push("libc++abi: terminating due to uncaught exception of type std::system_error: mutex lock failed\nbye\n");
  assert.equal(tail.problem(), "libc++abi: terminating due to uncaught exception of type std::system_error: mutex lock failed");
  const quiet = createStderrTail(2);
  quiet.push("Error: early\na\nb\n");
  assert.equal(quiet.problem(), null);
  const pathy = createStderrTail();
  pathy.push("Error: cannot open C:\\Users\\Ravi\\notes.txt for ravi@example.com");
  assert.equal(pathy.problem(), "Error: cannot open ~\\notes.txt for [email]");
});

test("a raw waitpid status off Windows reads as the exit code it carries", () => {
  assert.equal(exitCodeText(256, "darwin"), "1");
  assert.equal(exitCodeText(19968, "darwin"), "78");
  assert.equal(exitCodeText(1, "darwin"), "1");
  assert.equal(exitCodeText(15, "linux"), "15");
  assert.equal(exitCodeText(-36861, "linux"), "-36861");
});

test("a crash with no crash handler names the line before crashpad's own", () => {
  const tail = createStderrTail();
  tail.push("FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory\n");
  tail.push("[9616:1203/043147.934:ERROR:third_party\\crashpad\\crashpad\\client\\crashpad_client_win.cc:867] not connected\r\n");
  assert.equal(tail.problem(), "FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory");
  const bare = createStderrTail();
  bare.push("listening on 8811\n[43884:1202/083049.663:ERROR:third_party\\crashpad\\crashpad\\client\\crashpad_client_win.cc:867] not connected\n");
  assert.equal(bare.problem(), null);
  assert.equal(stoppedText("server process stopped while starting", { code: -36861, problem: bare.problem() }, "win32"),
    "server process stopped while starting (exit 0xFFFF7003 native crash, no crash handler)");
  assert.equal(stoppedText("server process stopped", { code: 1, problem: "Error: boom" }, "win32"), "server process stopped (exit 1): Error: boom");
});

test("a server that throws while starting is named by the error Node printed, not left as a bare exit 1 (#521)", () => {
  const thrown = (source) => {
    const run = spawnSync(process.execPath, ["-e", source], { encoding: "utf8" });
    assert.equal(run.status, 1);
    const tail = createStderrTail();
    tail.push(run.stderr);
    return tail.problem();
  };
  assert.equal(thrown("class DataDirLeaseError extends Error { name = 'DataDirLeaseError' }; function leaseError(m) { return new DataDirLeaseError(m) }; throw leaseError('The dusk bot desktop lease delegation is invalid; refusing to start to protect its state.')"),
    "DataDirLeaseError: The dusk bot desktop lease delegation is invalid; refusing to start to protect its state.");
  assert.equal(thrown("const store = {}; store.bots.map(String)"), "TypeError: Cannot read properties of undefined (reading [text])");
  assert.equal(thrown("Promise.reject(new RangeError('Invalid time value'))"), "RangeError: Invalid time value");
  const listen = createStderrTail();
  listen.push("dusk bot cannot listen on 127.0.0.1:18799: the port is already in use, often by another dusk bot server on the same host. Stop that program, or set DUSK_PORT to another port.\n");
  assert.match(listen.problem() ?? "", /^dusk bot cannot listen on \[ip\]:18799: the port is already in use/);
  const denied = createStderrTail();
  denied.push("dusk bot's server failed to listen on 127.0.0.1:8799: listen EACCES: permission denied 127.0.0.1:8799\n");
  assert.equal(denied.problem(), "dusk bot's server failed to listen on [ip]:8799: listen EACCES: permission denied [ip]:8799");
});

test("a SQLite error at start is named by its message and SQLite's wording, not by its errstr line scrubbed to [text] (#521)", () => {
  const thrown = (source) => {
    const run = spawnSync(process.execPath, ["-e", source], { encoding: "utf8" });
    assert.equal(run.status, 1);
    const tail = createStderrTail();
    tail.push(run.stderr);
    return tail.problem();
  };
  assert.equal(thrown("new (require('node:sqlite').DatabaseSync)(':memory:').exec('CREATE VIRTUAL TABLE t USING nosuchmod(x)')"),
    "Error: no such module: nosuchmod (SQLite: SQL logic error, errcode 1)");
  assert.equal(thrown("Promise.reject(Object.assign(new Error('disk I/O error'), { code: 'ERR_SQLITE_ERROR', errcode: 522, errstr: 'disk I/O error' }))"),
    "Error: disk I/O error (SQLite: disk I/O error, errcode 522)");
  // properties under a header never name the failure themselves, whatever their words
  const other = createStderrTail();
  other.push("Error: boom\n    at x (y.js:1:1) {\n  reason: 'an error deep inside'\n}\n");
  assert.equal(other.problem(), "Error: boom");
});
