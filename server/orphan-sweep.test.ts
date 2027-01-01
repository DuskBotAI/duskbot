import { describe, expect, it } from "vitest";

import { createOrphanSweep, type HomeProcess, type SweepHost } from "./orphan-sweep.ts";

const SERVER = 100, SUPERVISOR = 90, UID = 990;

/** A home's processes: killing one hands its children to pid 1, as the kernel does. */
function machine(rows: Array<Partial<HomeProcess> & { pid: number; file?: string; args?: string }>, onKill?: (pid: number, all: Map<number, HomeProcess>) => void) {
  const all = new Map(rows.map(({ file: _file, args: _args, ...row }) => [row.pid, { ppid: 1, session: row.pid, start: `s${row.pid}`, name: "sh", uid: UID, ...row }]));
  const files = new Map(rows.map((row) => [row.pid, row.file ?? "/usr/bin/bash"]));
  const args = new Map(rows.map((row) => [row.pid, row.args ?? ""]));
  const host: SweepHost = {
    self: { pid: SERVER, ppid: SUPERVISOR, uid: UID },
    processes: () => [...all.values()].map((one) => ({ ...one })),
    program: (pid) => files.get(pid) ?? null,
    trusted: (file) => !file.startsWith("/data/bots"),
    args: (pid) => args.get(pid) ?? "",
    kill: (pid) => {
      if (!all.delete(pid)) return;
      for (const one of all.values()) if (one.ppid === pid) one.ppid = 1;
      onKill?.(pid, all);
    },
  };
  return { host, all };
}
const sweepOf = (host: SweepHost, sessions: number[] = []) => {
  const lines: string[] = [];
  return { ...createOrphanSweep({ host, sessions: () => sessions, sshDir: "/data/.duskbot/ssh", log: (line) => lines.push(line) }), lines };
};
const base = [{ pid: SUPERVISOR, uid: 0, name: "node" }, { pid: SERVER, ppid: SUPERVISOR, name: "node" }];

describe("the program sweep of a Cloud home", () => {
  it("ends a program left behind, with what it started, on the second pass", () => {
    const { host, all } = machine([...base, { pid: 200, name: "loop" }, { pid: 201, ppid: 200, session: 200, name: "worker" }, { pid: 202, ppid: 201, session: 202, name: "relay" }]);
    const { sweep, lines } = sweepOf(host);
    expect(sweep()).toEqual([]);
    expect(all.size).toBe(5);
    expect(sweep()).toEqual(["loop", "relay", "worker"]);
    expect([...all.keys()]).toEqual([SUPERVISOR, SERVER]);
    expect(lines).toEqual(["cloud home: ended 3 programs left running with nothing behind them: loop, relay, worker"]);
  });

  it("follows one that starts itself again as it is stopped", () => {
    let next = 300;
    const { host, all } = machine([...base, { pid: 200, name: "loop" }], (pid, now) => {
      if (next < 302 && pid >= 200) { now.set(next, { pid: next, ppid: 1, session: 200, start: `s${next}`, name: "again", uid: UID }); next += 1; }
    });
    const { sweep } = sweepOf(host);
    sweep();
    expect(sweep()).toEqual(["again", "loop"]);
    expect([...all.keys()]).toEqual([SUPERVISOR, SERVER]);
  });

  it("never touches the server, the edge, the browser engine, a shared connection or what they run", () => {
    const { host, all } = machine([
      { pid: SUPERVISOR, uid: UID, name: "node" }, { pid: SERVER, ppid: 1, name: "node" },
      { pid: 110, name: "caddy", file: "/usr/local/bin/caddy" },
      { pid: 120, name: "agent-browser", file: "/data/.duskbot/tools/agent-browser/0.37.0/agent-browser-linux-x64" }, { pid: 121, ppid: 120, name: "chrome", file: "/opt/chrome/chrome" },
      { pid: 122, name: "chrome_crashpad", file: "/opt/chrome/chrome_crashpad_handler" },
      { pid: 130, name: "ssh", file: "/usr/bin/ssh", args: "ssh: /data/.duskbot/ssh/cm-0f [mux]" },
      { pid: 140, ppid: SERVER, name: "bwrap" }, { pid: 141, ppid: 140, name: "bwrap" }, { pid: 150, ppid: SERVER, name: "docker" },
      { pid: 160, uid: 0, name: "root-tool" },
    ]);
    const before = all.size, { sweep } = sweepOf(host);
    for (let pass = 0; pass < 3; pass += 1) expect(sweep()).toEqual([]);
    expect(all.size).toBe(before);
  });

  it("leaves alone what ran before the home did, as a test machine's own agent", () => {
    const { host, all } = machine([
      { pid: 40, name: "Runner.Listener", start: "900" }, { pid: 41, ppid: 40, name: "Runner.Worker", start: "950" },
      { pid: SUPERVISOR, uid: 0, name: "node", start: "1000" }, { pid: SERVER, ppid: SUPERVISOR, name: "node", start: "1010" },
      { pid: 200, name: "loop", start: "2000" },
    ]);
    const { sweep } = sweepOf(host);
    sweep();
    expect(sweep()).toEqual(["loop"]);
    expect([...all.keys()]).toEqual([40, 41, SUPERVISOR, SERVER]);
  });

  it("knows a kept program by its file, not by the name it gives itself", () => {
    const { host } = machine([...base, { pid: 200, name: "caddy", file: "/data/bots/caddy" }, { pid: 201, name: "chrome", file: "/usr/bin/python3" }, { pid: 202, name: "ssh", file: "/usr/bin/ssh", args: "ssh -N somewhere" }]);
    const { sweep } = sweepOf(host);
    sweep();
    expect(sweep()).toEqual(["caddy", "chrome", "ssh"]);
  });

  it("leaves a running turn's and a person's job's sessions alone", () => {
    const { host, all } = machine([...base, { pid: 200, session: 500, name: "dev-server" }, { pid: 201, session: 600, name: "watcher" }]);
    const { sweep } = sweepOf(host, [500, 600]);
    sweep();
    expect(sweep()).toEqual([]);
    expect(all.size).toBe(4);
  });

  it("waits a pass, and takes a reused pid for the new program it is", () => {
    const { host, all } = machine([...base, { pid: 200, name: "handover" }]);
    const { sweep } = sweepOf(host);
    sweep();
    all.set(200, { ...all.get(200)!, start: "later" });
    expect(sweep()).toEqual([]);
  });

  it("logs a program's name as a plain word only", () => {
    const { host } = machine([...base, { pid: 200, name: "a b\n[31m/etc" }]);
    const { sweep, lines } = sweepOf(host);
    sweep();
    sweep();
    expect(lines[0]).toMatch(/: ab31metc$/);
  });
});
