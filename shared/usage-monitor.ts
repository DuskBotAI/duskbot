/** Wire contract for the desktop Usage monitor (`GET /api/usage/monitor`): Cost, Tokens, and model/time breakdowns. */

export const USAGE_MONITOR_WINDOWS = [1, 7, 30, 90] as const;
export type UsageMonitorWindow = (typeof USAGE_MONITOR_WINDOWS)[number];

export type UsageMonitorResolution = "hour" | "day";

export interface UsageMonitorTotals {
  processedTokens: number;
  uncachedInputTokens: number;
  cachedInputTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  costUsd: number;
  reportedCostUsd: number;
  estimatedCostUsd: number;
  cacheSavingsUsd: number;
  turns: number;
  sessions: number;
  unpricedTurns: number;
  unpricedTokens: number;
}

export interface UsageMonitorCategoryCost {
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  unsplit: number;
}

export interface UsageMonitorProviderSummary {
  provider: string;
  turns: number;
  sessions: number;
  costUsd: number;
  processedTokens: number;
  costShare: number;
  tokenShare: number;
  unpricedTurns: number;
}

export interface UsageMonitorModelRow {
  key: string;
  provider: string;
  model: string;
  turns: number;
  costUsd: number;
  costUnknown: boolean;
  processedTokens: number;
  uncachedInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  costShare: number | null;
  tokenShare: number;
  unpricedTurns: number;
}

export interface UsageMonitorBucketProvider {
  costUsd: number;
  processedTokens: number;
}

export interface UsageMonitorBucket {
  /** ISO hour start (UTC) when `resolution === "hour"`, or `YYYY-MM-DD` (viewer calendar day) when `"day"`. */
  key: string;
  costUsd: number;
  processedTokens: number;
  byProvider: Record<string, UsageMonitorBucketProvider>;
}

export interface UsageMonitorReport {
  days: UsageMonitorWindow;
  resolution: UsageMonitorResolution;
  from: string;
  to: string;
  provider: string | null;
  availableProviders: string[];
  totals: UsageMonitorTotals;
  categoryCost: UsageMonitorCategoryCost;
  providers: UsageMonitorProviderSummary[];
  models: UsageMonitorModelRow[];
  buckets: UsageMonitorBucket[];
}

export function isUsageMonitorWindow(value: number): value is UsageMonitorWindow {
  return value === 1 || value === 7 || value === 30 || value === 90;
}
