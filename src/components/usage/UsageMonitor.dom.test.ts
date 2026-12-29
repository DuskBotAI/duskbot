// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setUsageDisplay } from "@/lib/usage-display";
import type { UsageMonitorReport } from "../../../shared/usage-monitor";
import type { PlanUsageReport } from "../PlanUsage";

const fixture = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return {
    ...original,
    api: fixture.api,
    useStore: () => ({ state: { ...original.initialState, instances: [] }, dispatch: vi.fn() }),
  };
});

import { UsageMonitor } from "./UsageMonitor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class ResizeObserverStub {
  observe() {}
  disconnect() {}
}

const SAMPLE_REPORT: UsageMonitorReport = {
  days: 30,
  resolution: "day",
  from: "2026-11-18T00:00:00.000Z",
  to: "2026-12-17T18:00:00.000Z",
  provider: null,
  availableProviders: ["antigravityAgent", "codex"],
  totals: {
    processedTokens: 723_000_000,
    uncachedInputTokens: 51_000_000,
    cachedInputTokens: 666_000_000,
    cacheWriteTokens: 0,
    outputTokens: 5_810_000,
    reasoningTokens: 0,
    costUsd: 285.18,
    reportedCostUsd: 0,
    estimatedCostUsd: 285.18,
    cacheSavingsUsd: 1619.82,
    turns: 120,
    sessions: 42,
    unpricedTurns: 3,
    unpricedTokens: 4_030_000,
  },
  categoryCost: { input: 133.11, cacheRead: 85.31, cacheWrite: 0, output: 66.76, unsplit: 0 },
  providers: [
    {
      provider: "antigravityAgent",
      turns: 118,
      sessions: 41,
      costUsd: 285.03,
      processedTokens: 712_000_000,
      costShare: 0.9995,
      tokenShare: 0.984,
      unpricedTurns: 3,
    },
    {
      provider: "codex",
      turns: 2,
      sessions: 1,
      costUsd: 0.16,
      processedTokens: 11_600_000,
      costShare: 0.0005,
      tokenShare: 0.016,
      unpricedTurns: 0,
    },
  ],
  models: [
    {
      key: "antigravityAgent/gemini-4-neon",
      provider: "antigravityAgent",
      model: "gemini-4-neon",
      turns: 80,
      costUsd: 112.14,
      costUnknown: false,
      processedTokens: 258_000_000,
      uncachedInputTokens: 20_000_000,
      cachedInputTokens: 235_000_000,
      outputTokens: 3_000_000,
      costShare: 0.393,
      tokenShare: 0.357,
      unpricedTurns: 0,
    },
    {
      key: "antigravityAgent/antigravity-unknown",
      provider: "antigravityAgent",
      model: "antigravity-unknown",
      turns: 3,
      costUsd: 0,
      costUnknown: true,
      processedTokens: 4_030_000,
      uncachedInputTokens: 1_000_000,
      cachedInputTokens: 3_000_000,
      outputTokens: 30_000,
      costShare: null,
      tokenShare: 0.006,
      unpricedTurns: 3,
    },
  ],
  buckets: [
    {
      key: "2026-12-16",
      costUsd: 120.0,
      processedTokens: 300_000_000,
      byProvider: { antigravityAgent: { costUsd: 120.0, processedTokens: 300_000_000 } },
    },
    {
      key: "2026-12-17",
      costUsd: 165.18,
      processedTokens: 423_000_000,
      byProvider: {
        antigravityAgent: { costUsd: 165.02, processedTokens: 411_400_000 },
        codex: { costUsd: 0.16, processedTokens: 11_600_000 },
      },
    },
  ],
};

const FUTURE_5H = new Date(Date.now() + 4 * 60 * 60_000 + 27 * 60_000).toISOString();
const FUTURE_WEEK = new Date(Date.now() + 2 * 24 * 60 * 60_000 + 9 * 60 * 60_000).toISOString();

const SAMPLE_LIMITS: PlanUsageReport = {
  fetchedAt: new Date().toISOString(),
  providers: [
    {
      id: "codex",
      name: "Codex",
      driver: "codex",
      plan: "Pro",
      ok: true,
      error: null,
      fiveHour: { available: false, remainingPercent: null, usedPercent: null, resetsAt: null },
      weekly: { available: false, remainingPercent: null, usedPercent: null, resetsAt: null },
      extra: [{ label: "Monthly", remainingPercent: 100, usedPercent: 0, resetsAt: FUTURE_WEEK }],
      models: [],
    },
    {
      id: "agy-1",
      name: "Andes Google",
      driver: "antigravity",
      plan: null,
      ok: true,
      error: null,
      fiveHour: { available: true, remainingPercent: 75, usedPercent: 25, resetsAt: FUTURE_5H },
      weekly: { available: true, remainingPercent: 80, usedPercent: 20, resetsAt: FUTURE_WEEK },
      extra: [],
      models: [{ name: "Claude and GPT models", windows: [{ label: "5-hour", remainingPercent: 100, usedPercent: 0, resetsAt: null }] }],
    },
    {
      id: "agy-2",
      name: "Antigravity",
      driver: "antigravity",
      plan: null,
      ok: true,
      error: null,
      fiveHour: { available: true, remainingPercent: 100, usedPercent: 0, resetsAt: null },
      weekly: { available: true, remainingPercent: 60, usedPercent: 40, resetsAt: FUTURE_WEEK },
      extra: [],
      models: [{ name: "Claude and GPT models", windows: [{ label: "5-hour", remainingPercent: 100, usedPercent: 0, resetsAt: null }] }],
    },
  ],
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  setUsageDisplay("left");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fixture.api.mockImplementation(async (path: string) => {
    if (path.startsWith("/api/usage/monitor")) return SAMPLE_REPORT;
    if (path.startsWith("/api/plan-usage")) return SAMPLE_LIMITS;
    return {};
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  setUsageDisplay("used");
  document.body.innerHTML = "";
});

describe("UsageMonitor", () => {
  it("renders Cost and Tokens views with totals, cache savings, share bar, and Model/Day breakdowns", async () => {
    await act(async () => {
      root.render(createElement(UsageMonitor));
    });

    expect(host.querySelector("[data-monitor-headline]")?.textContent).toBe("$285.18");
    expect(host.textContent).toContain("42 sessions");
    expect(host.textContent).toContain("API estimate");
    expect(host.textContent).toContain("723M");
    expect(host.textContent).toContain("$1,619.82");
    expect(host.textContent).toContain("Cost by type");
    expect(host.querySelector('[data-monitor-model-row="antigravity-unknown"]')?.textContent).toContain("Unpriced");

    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-monitor-metric="tokens"]')?.click();
    });
    expect(host.querySelector("[data-monitor-headline]")?.textContent).toBe("723M");
    expect(host.textContent).toContain("Tokens by type");

    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-monitor-breakdown-tab="time"]')?.click();
    });
    expect(host.textContent).toContain("Dec 17");

    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-monitor-window="7"]')?.click();
    });
    expect(fixture.api).toHaveBeenCalledWith(expect.stringContaining("/api/usage/monitor?days=7"));
  });

  it("renders single-account and multi-account pooled Limits with next-recovery details and refresh", async () => {
    await act(async () => {
      root.render(createElement(UsageMonitor));
    });
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-monitor-metric="limits"]')?.click();
    });

    expect(host.querySelector('[data-monitor-limit-group="codex"]')?.textContent).toContain("Monthly");
    const agyGroup = host.querySelector('[data-monitor-limit-group="antigravity"]');
    expect(agyGroup?.textContent).toContain("2 accounts");
    expect(agyGroup?.textContent).toContain("Gemini models · 5-hour");
    expect(agyGroup?.textContent).toContain("88%");
    expect(agyGroup?.querySelector("[data-monitor-next-recovery]")?.textContent).toContain("+13%");
    expect(agyGroup?.textContent).toContain("Claude and GPT models · 5-hour");

    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-monitor-pool-member="agy-1"]')?.click();
    });
    expect(host.querySelector('[data-monitor-member-detail="agy-1"]')?.textContent).toContain("Andes Google");

    await act(async () => {
      host.querySelector<HTMLButtonElement>("[data-monitor-refresh]")?.click();
    });
    expect(fixture.api).toHaveBeenCalledWith("/api/plan-usage?refresh=1");
  });
});
