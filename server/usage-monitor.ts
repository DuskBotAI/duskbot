import {
  isUsageMonitorWindow,
  type UsageMonitorBucket,
  type UsageMonitorCategoryCost,
  type UsageMonitorModelRow,
  type UsageMonitorProviderSummary,
  type UsageMonitorReport,
  type UsageMonitorTotals,
  type UsageMonitorWindow,
} from "../shared/usage-monitor.ts";
import { estimatePriceFor } from "./model-prices.ts";
import type { PriceList } from "./prices.ts";
import { dailyStart, dayKey } from "./usage-daily.ts";
import type { UsageRow } from "./usage-ledger.ts";

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

const clean = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0;

const finiteCost = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

export function parseMonitorWindow(raw: unknown): UsageMonitorWindow {
  const value = Math.round(Number(raw));
  return isUsageMonitorWindow(value) ? value : 30;
}

export function monitorDateRange(options: { now: number; days: UsageMonitorWindow; offsetMinutes: number }): {
  from: Date;
  to: Date;
  bucketKeys: string[];
  resolution: "hour" | "day";
  windowStartMs: number;
  windowEndMs: number;
} {
  const { now, days, offsetMinutes } = options;
  if (days === 1) {
    const currentHourStart = Math.floor(now / HOUR_MS) * HOUR_MS;
    const windowStartMs = currentHourStart - 23 * HOUR_MS;
    const windowEndMs = now;
    const bucketKeys = Array.from({ length: 24 }, (_, index) => new Date(windowStartMs + index * HOUR_MS).toISOString());
    return {
      from: new Date(windowStartMs - DAY_MS),
      to: new Date(windowEndMs + DAY_MS),
      bucketKeys,
      resolution: "hour",
      windowStartMs,
      windowEndMs,
    };
  }
  const windowStartMs = dailyStart(now, days, offsetMinutes);
  const bucketKeys = Array.from({ length: days }, (_, index) => dayKey(windowStartMs + index * DAY_MS + 12 * HOUR_MS, offsetMinutes));
  return {
    from: new Date(windowStartMs - DAY_MS),
    to: new Date(now + DAY_MS),
    bucketKeys,
    resolution: "day",
    windowStartMs,
    windowEndMs: now,
  };
}

interface ProviderAcc {
  provider: string;
  turns: number;
  sessions: Set<string>;
  costUsd: number;
  processedTokens: number;
  unpricedTurns: number;
}

interface ModelAcc {
  key: string;
  provider: string;
  model: string;
  turns: number;
  costUsd: number;
  processedTokens: number;
  uncachedInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  unpricedTurns: number;
}

export function buildUsageMonitorReport(
  rows: readonly UsageRow[],
  options: {
    now: number;
    days: UsageMonitorWindow;
    offsetMinutes: number;
    provider?: string | null;
    prices?: PriceList | null;
  },
): UsageMonitorReport {
  const { now, days, offsetMinutes } = options;
  const filterProvider = options.provider?.trim() || null;
  const prices = options.prices ?? null;
  const range = monitorDateRange({ now, days, offsetMinutes });
  const slot = new Map(range.bucketKeys.map((key, index) => [key, index]));

  const buckets: UsageMonitorBucket[] = range.bucketKeys.map((key) => ({
    key,
    costUsd: 0,
    processedTokens: 0,
    byProvider: {},
  }));

  const availableProviders = new Set<string>();
  const allSessions = new Set<string>();
  const providerAccs = new Map<string, ProviderAcc>();
  const modelAccs = new Map<string, ModelAcc>();

  const totals: UsageMonitorTotals = {
    processedTokens: 0,
    uncachedInputTokens: 0,
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    costUsd: 0,
    reportedCostUsd: 0,
    estimatedCostUsd: 0,
    cacheSavingsUsd: 0,
    turns: 0,
    sessions: 0,
    unpricedTurns: 0,
    unpricedTokens: 0,
  };

  const categoryCost: UsageMonitorCategoryCost = {
    input: 0,
    cacheRead: 0,
    cacheWrite: 0,
    output: 0,
    unsplit: 0,
  };

  for (const row of rows) {
    const at = Date.parse(row.at);
    if (!Number.isFinite(at) || at < range.windowStartMs || at > range.windowEndMs) continue;
    const bucketKey = range.resolution === "hour"
      ? new Date(Math.floor(at / HOUR_MS) * HOUR_MS).toISOString()
      : dayKey(at, offsetMinutes);
    const bucketIndex = slot.get(bucketKey);
    if (bucketIndex === undefined) continue;

    const provider = row.driverKind || "other";
    availableProviders.add(provider);
    if (filterProvider && provider !== filterProvider) continue;

    const input = clean(row.input);
    const cachedInput = Math.min(clean(row.cachedInput), input);
    const uncachedInput = input - cachedInput;
    const cacheWrite = clean(row.cacheWrite);
    const output = clean(row.output);
    const reasoning = Math.min(clean(row.reasoning), output);
    const processed = input + output;

    const unit = estimatePriceFor(row, prices, new Date(at));
    const reported = finiteCost(row.costUsd);
    const isReported = reported !== null && row.costSource !== "estimated";

    let rowCost: number | null = reported;
    let estimated = reported !== null && row.costSource === "estimated";

    if (unit) {
      const cacheReadRate = unit.cachedInputPerMillion ?? unit.inputPerMillion;
      const inputCost = (uncachedInput * unit.inputPerMillion) / 1_000_000;
      const cacheReadCost = (cachedInput * cacheReadRate) / 1_000_000;
      const outputCost = (output * unit.outputPerMillion) / 1_000_000;
      const unitTotal = inputCost + cacheReadCost + outputCost;
      totals.cacheSavingsUsd += (cachedInput * Math.max(0, unit.inputPerMillion - cacheReadRate)) / 1_000_000;

      if (rowCost === null) {
        rowCost = unitTotal;
        estimated = true;
      }

      if (rowCost > 0) {
        if (unitTotal > 0) {
          const scale = rowCost / unitTotal;
          categoryCost.input += inputCost * scale;
          categoryCost.cacheRead += cacheReadCost * scale;
          categoryCost.output += outputCost * scale;
        } else {
          categoryCost.unsplit += rowCost;
        }
      }
    } else if (rowCost !== null && rowCost > 0) {
      categoryCost.unsplit += rowCost;
    }

    totals.turns += 1;
    totals.processedTokens += processed;
    totals.uncachedInputTokens += uncachedInput;
    totals.cachedInputTokens += cachedInput;
    totals.cacheWriteTokens += cacheWrite;
    totals.outputTokens += output;
    totals.reasoningTokens += reasoning;

    const sessionId = row.threadId || `${row.botId}:${row.at}`;
    allSessions.add(sessionId);

    if (rowCost === null) {
      totals.unpricedTurns += 1;
      totals.unpricedTokens += processed;
    } else {
      totals.costUsd += rowCost;
      if (isReported) totals.reportedCostUsd += rowCost;
      else if (estimated) totals.estimatedCostUsd += rowCost;
    }

    let prov = providerAccs.get(provider);
    if (!prov) {
      prov = { provider, turns: 0, sessions: new Set(), costUsd: 0, processedTokens: 0, unpricedTurns: 0 };
      providerAccs.set(provider, prov);
    }
    prov.turns += 1;
    prov.sessions.add(sessionId);
    prov.processedTokens += processed;
    if (rowCost === null) prov.unpricedTurns += 1;
    else prov.costUsd += rowCost;

    const modelName = row.model || "unknown";
    const modelKey = `${provider}/${modelName}`;
    let model = modelAccs.get(modelKey);
    if (!model) {
      model = {
        key: modelKey,
        provider,
        model: modelName,
        turns: 0,
        costUsd: 0,
        processedTokens: 0,
        uncachedInputTokens: 0,
        cachedInputTokens: 0,
        outputTokens: 0,
        unpricedTurns: 0,
      };
      modelAccs.set(modelKey, model);
    }
    model.turns += 1;
    model.processedTokens += processed;
    model.uncachedInputTokens += uncachedInput;
    model.cachedInputTokens += cachedInput;
    model.outputTokens += output;
    if (rowCost === null) model.unpricedTurns += 1;
    else model.costUsd += rowCost;

    const bucket = buckets[bucketIndex]!;
    bucket.processedTokens += processed;
    if (rowCost !== null) bucket.costUsd += rowCost;
    const entry = bucket.byProvider[provider] ?? (bucket.byProvider[provider] = { costUsd: 0, processedTokens: 0 });
    entry.processedTokens += processed;
    if (rowCost !== null) entry.costUsd += rowCost;
  }

  totals.sessions = allSessions.size;

  const providers: UsageMonitorProviderSummary[] = [...providerAccs.values()]
    .map((entry) => ({
      provider: entry.provider,
      turns: entry.turns,
      sessions: entry.sessions.size,
      costUsd: entry.costUsd,
      processedTokens: entry.processedTokens,
      costShare: totals.costUsd > 0 ? entry.costUsd / totals.costUsd : 0,
      tokenShare: totals.processedTokens > 0 ? entry.processedTokens / totals.processedTokens : 0,
      unpricedTurns: entry.unpricedTurns,
    }))
    .sort((left, right) =>
      right.costUsd - left.costUsd || right.processedTokens - left.processedTokens || left.provider.localeCompare(right.provider),
    );

  const models: UsageMonitorModelRow[] = [...modelAccs.values()]
    .map((entry) => {
      const costUnknown = entry.turns > 0 && entry.unpricedTurns >= entry.turns;
      return {
        key: entry.key,
        provider: entry.provider,
        model: entry.model,
        turns: entry.turns,
        costUsd: entry.costUsd,
        costUnknown,
        processedTokens: entry.processedTokens,
        uncachedInputTokens: entry.uncachedInputTokens,
        cachedInputTokens: entry.cachedInputTokens,
        outputTokens: entry.outputTokens,
        costShare: costUnknown ? null : totals.costUsd > 0 ? entry.costUsd / totals.costUsd : 0,
        tokenShare: totals.processedTokens > 0 ? entry.processedTokens / totals.processedTokens : 0,
        unpricedTurns: entry.unpricedTurns,
      };
    })
    .sort((left, right) => {
      if (left.costUnknown !== right.costUnknown) return left.costUnknown ? 1 : -1;
      return right.costUsd - left.costUsd || right.processedTokens - left.processedTokens || left.model.localeCompare(right.model);
    });

  return {
    days,
    resolution: range.resolution,
    from: new Date(range.windowStartMs).toISOString(),
    to: new Date(range.windowEndMs).toISOString(),
    provider: filterProvider,
    availableProviders: [...availableProviders].sort((left, right) => left.localeCompare(right)),
    totals,
    categoryCost,
    providers,
    models,
    buckets,
  };
}
