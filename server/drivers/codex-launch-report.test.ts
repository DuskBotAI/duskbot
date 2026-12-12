import { afterEach, describe, expect, it } from "vitest";
import { onCodexRun, type CodexRun } from "../codex-launch-watch.ts";
import { initializeCodexAppServer, noteCodexTurnFailure, reportCodexTurn } from "./codex-launch-report.ts";

const runs: CodexRun[] = [];
const unwatch = onCodexRun((run) => runs.push(run));
afterEach(() => { runs.length = 0; });

describe("codex launch report", () => {
  it("reports an app-server that answered initialize with its version, and one that did not unless the turn was dropped", async () => {
    await initializeCodexAppServer(async () => ({ userAgent: "duskbot/0.177.3 (x)" }), "codex", () => false);
    await expect(initializeCodexAppServer(async () => { throw new Error("closed"); }, "codex", () => false)).rejects.toThrow("closed");
    await expect(initializeCodexAppServer(async () => { throw new Error("closed"); }, "codex", () => true)).rejects.toThrow("closed");
    expect(runs).toEqual([
      { kind: "launch", started: true, version: "0.177.3", cli: "codex" },
      { kind: "launch", started: false, version: null, cli: "codex" },
    ]);
  });

  it("counts a crash and a failure the build may cause, and nothing a limit, sign-in, network or provider caused", () => {
    const server = { initialized: { userAgent: "duskbot/0.177.3 (x)" } };
    reportCodexTurn(server, "codex", true, null);
    reportCodexTurn(server, "codex", false, "exit_before_result");
    noteCodexTurnFailure(server, "unknown");
    reportCodexTurn(server, "codex", false, "rpc_error");
    for (const reason of ["quota", "rate_limited", "auth", "connection_reset", "timeout", "server_error", "overloaded", "region_blocked"]) {
      noteCodexTurnFailure(server, reason);
      reportCodexTurn(server, "codex", false, "rpc_error");
    }
    reportCodexTurn(server, "codex", false, "rpc_error");
    for (const reason of ["interrupted", "auth_required", "provider_safety"]) reportCodexTurn(server, "codex", false, reason);
    expect(runs.map((run) => run.kind === "turn" && run.outcome)).toEqual(["ok", "crashed", "failed"]);
    unwatch();
  });
});
