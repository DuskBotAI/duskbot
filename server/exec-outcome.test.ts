import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { EXEC_WRAPPER, execStop, execStopText, parseExecMarker } from "./exec-outcome.ts";

describe("why a bot's command stopped", () => {
  it("names an oom kill counted by the box's cgroup only when the command itself was SIGKILLed (exit 137)", () => {
    const memory = { oomKillsBefore: 2, oomKillsAfter: 3, limitBytes: null };
    expect(execStop({ exitCode: 137, seconds: 300, ranMs: 2_000, memory })).toBe("memory");
    // the kill hit another process in the box (a browser tab): this command failed on its own, its own error stands
    expect(execStop({ exitCode: 1, seconds: 300, ranMs: 2_000, memory })).toBeNull();
    expect(execStop({ exitCode: 124, seconds: 60, ranMs: 61_000, memory })).toBe("timeout");
    expect(execStop({ exitCode: 0, seconds: 300, ranMs: 2_000, memory })).toBeNull();
  });

  it("keeps 124 and a SIGKILL at the limit as the time limit, and a SIGKILL before it as killed", () => {
    expect(execStop({ exitCode: 124, seconds: 60, ranMs: 61_000 })).toBe("timeout");
    expect(execStop({ exitCode: 137, seconds: 60, ranMs: 66_000 })).toBe("timeout");
    expect(execStop({ exitCode: 137, seconds: 60, ranMs: 9_000 })).toBe("killed");
    expect(execStop({ exitCode: 137, seconds: 60, ranMs: 9_000, memory: { oomKillsBefore: 0, oomKillsAfter: 0, limitBytes: null } })).toBe("killed");
    expect(execStop({ exitCode: 2, seconds: 60, ranMs: 9_000 })).toBeNull();
  });

  it("parses the marker fields, '-' and 'max' as unknown", () => {
    expect(parseExecMarker("137 2 3 5905580032\n")).toEqual({ exitCode: 137, memory: { oomKillsBefore: 2, oomKillsAfter: 3, limitBytes: 5905580032 } });
    expect(parseExecMarker("0 - - max")).toEqual({ exitCode: 0, memory: { oomKillsBefore: null, oomKillsAfter: null, limitBytes: null } });
    expect(parseExecMarker("3\n").exitCode).toBe(3);
    expect(parseExecMarker("").exitCode).toBe(1);
  });

  it("tells the bot what to change, with the limit when known", () => {
    const text = execStopText("memory", 5.5 * 1024 ** 3);
    expect(text).toContain("ran out of memory (5.5 GB limit");
    expect(text).toContain("--maxsockets");
    expect(text).toContain("NODE_OPTIONS=--max-old-space-size");
    expect(execStopText("killed")).toContain("most likely because the computer ran out of memory.");
    expect(execStopText("timeout")).toBe("The command was stopped: it ran past its time limit.");
  });

  // the wrapper runs inside a bot's linux box, which has coreutils' timeout; a macos runner has none (sh exits 127)
  const hasTimeout = process.platform !== "win32" && spawnSync("sh", ["-c", "command -v timeout"]).status === 0;
  it.runIf(hasTimeout)("the wrapper reports a SIGKILLed command's code and runs where no cgroup can be read", () => {
    const { stderr } = spawnSync("sh", ["-c", EXEC_WRAPPER, "dusk-exec", "30", "echo out; kill -9 $$", "M:"], { encoding: "utf8" });
    const at = stderr.lastIndexOf("M:");
    expect(at).toBeGreaterThanOrEqual(0);
    expect(parseExecMarker(stderr.slice(at + 2)).exitCode).toBe(137);
  });
});
