import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { appendUsage, flushUsageLedger, type UsageRow } from "./usage-ledger.ts";
import { buildUsageMonitorReport, parseMonitorWindow } from "./usage-monitor.ts";
import { createUsageRoutes } from "./routes/usage.ts";
import { createTraceRecorder } from "./usage-trace/recorder.ts";

function row(overrides: Partial<UsageRow> = {}): UsageRow {
  return {
    at: "2026-12-17T12:00:00.000Z",
    botId: "bot-1",
    botName: "Scout",
    threadId: "thread-1",
    instanceId: "codex",
    driverKind: "codex",
    model: "gpt-5.5",
    input: 1_000_000,
    cachedInput: 600_000,
    output: 100_000,
    costUsd: null,
    trigger: { kind: "owner" },
    ...overrides,
  };
}

const NOW = Date.parse("2026-12-17T18:30:00.000Z");

describe("parseMonitorWindow", () => {
  it("accepts 1, 7, 30, and 90 and defaults invalid inputs to 30", () => {
    expect(parseMonitorWindow("1")).toBe(1);
    expect(parseMonitorWindow("7")).toBe(7);
    expect(parseMonitorWindow("30")).toBe(30);
    expect(parseMonitorWindow("90")).toBe(90);
    expect(parseMonitorWindow("14")).toBe(30);
    expect(parseMonitorWindow(null)).toBe(30);
  });
});

describe("buildUsageMonitorReport", () => {
  it("estimates API cost, splits categories, computes cache savings, and flags unpriced models", () => {
    // gpt-5.5 list price: $5/M input, $0.50/M cached, $30/M output
    // row 1: 400k fresh ($2.00) + 600k cached ($0.30) + 100k output ($3.00) = $5.30; cache savings = 0.6 * ($5 - $0.50) = $2.70
    const rows: UsageRow[] = [
      row({ threadId: "t-1", driverKind: "codex", model: "gpt-5.5", input: 1_000_000, cachedInput: 600_000, output: 100_000, costUsd: null }),
      row({ threadId: "t-2", driverKind: "claudeAgent", model: "claude-sonnet-5", input: 500_000, cachedInput: 0, output: 50_000, costUsd: 1.5, costSource: "reported" }),
      row({ threadId: "t-3", driverKind: "antigravityAgent", model: "unlisted-model", input: 200_000, cachedInput: 100_000, output: 20_000, costUsd: null }),
    ];

    const report = buildUsageMonitorReport(rows, { now: NOW, days: 30, offsetMinutes: 0 });
    expect(report.resolution).toBe("day");
    expect(report.buckets).toHaveLength(30);
    expect(report.availableProviders).toEqual(["antigravityAgent", "claudeAgent", "codex"]);

    expect(report.totals.turns).toBe(3);
    expect(report.totals.sessions).toBe(3);
    expect(report.totals.processedTokens).toBe(1_870_000);
    expect(report.totals.cachedInputTokens).toBe(700_000);
    expect(report.totals.uncachedInputTokens).toBe(1_000_000);
    expect(report.totals.outputTokens).toBe(170_000);
    expect(report.totals.costUsd).toBeCloseTo(6.8, 6);
    expect(report.totals.estimatedCostUsd).toBeCloseTo(5.3, 6);
    expect(report.totals.reportedCostUsd).toBeCloseTo(1.5, 6);
    expect(report.totals.cacheSavingsUsd).toBeCloseTo(2.7, 6);
    expect(report.totals.unpricedTurns).toBe(1);
    expect(report.totals.unpricedTokens).toBe(220_000);

    expect(report.categoryCost.input).toBeCloseTo(3.0, 6);
    expect(report.categoryCost.cacheRead).toBeCloseTo(0.3, 6);
    expect(report.categoryCost.output).toBeCloseTo(3.5, 6);

    const unlisted = report.models.find((entry) => entry.model === "unlisted-model");
    expect(unlisted).toMatchObject({ costUnknown: true, costShare: null, unpricedTurns: 1, processedTokens: 220_000 });
    expect(report.models[0]?.model).toBe("gpt-5.5");
  });

  it("produces 24 hourly buckets for Past 24h and keeps availableProviders when filtered", () => {
    const rows: UsageRow[] = [
      row({ at: "2026-12-17T16:15:00.000Z", driverKind: "codex", threadId: "t-a", costUsd: 1.2, costSource: "reported" }),
      row({ at: "2026-12-17T17:45:00.000Z", driverKind: "claudeAgent", model: "claude-sonnet-5", threadId: "t-b", costUsd: 2.4, costSource: "reported" }),
      row({ at: "2026-12-15T10:00:00.000Z", driverKind: "grokAgent", threadId: "t-old", costUsd: 9.0, costSource: "reported" }),
    ];

    const report = buildUsageMonitorReport(rows, { now: NOW, days: 1, offsetMinutes: 0, provider: "claudeAgent" });
    expect(report.resolution).toBe("hour");
    expect(report.buckets).toHaveLength(24);
    expect(report.provider).toBe("claudeAgent");
    expect(report.availableProviders).toEqual(["claudeAgent", "codex"]);
    expect(report.totals.turns).toBe(1);
    expect(report.totals.costUsd).toBeCloseTo(2.4, 6);
    const activeHour = report.buckets.find((bucket) => bucket.costUsd > 0);
    expect(activeHour?.key).toBe("2026-12-17T17:00:00.000Z");
  });
});

describe("GET /api/usage/monitor route", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("reads ledger rows and returns the monitor payload", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "dusk-usage-monitor-"));
    dirs.push(dataDir);
    await appendUsage(dataDir, row({ at: new Date().toISOString(), costUsd: 0.42, costSource: "reported" }));
    await flushUsageLedger(dataDir);

    const handler = createUsageRoutes({
      dataDir,
      prices: () => null,
      currency: () => "USD",
      recorder: createTraceRecorder({ dataDir }),
      messages: () => [],
      liveBot: () => null,
      canSee: () => () => true,
    });

    let status = 0;
    let payload: unknown = null;
    const headers: Record<string, string> = {};
    const res = {
      setHeader: (name: string, value: string) => { headers[name.toLowerCase()] = value; },
    } as never;

    await handler({
      req: {} as never,
      res,
      url: new URL("http://local/api/usage/monitor?days=7&tz=0"),
      path: "/api/usage/monitor",
      method: "GET",
      auth: { kind: "loopback", trust: "owner", scopes: ["admin", "client"] } as never,
      json: (_res, code, body) => { status = code; payload = body; },
      readBody: async () => ({}),
    });

    expect(status).toBe(200);
    expect(headers["cache-control"]).toBe("no-store");
    expect(payload).toMatchObject({
      days: 7,
      resolution: "day",
      totals: { turns: 1, sessions: 1, costUsd: 0.42 },
    });
  });
});
