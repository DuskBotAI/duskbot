import { activeLocale, t } from "@/lib/i18n";
import { formatPlanSpend } from "@/lib/plan-spend";
import type { PlanExtra, PlanProvider, PlanWindow } from "../PlanUsage";
import { resetDistance } from "./ProviderSummary";

export type MonitorMetric = "cost" | "tokens" | "limits";
export type MonitorBreakdown = "model" | "time";

export interface ProviderMeta {
  label: string;
  driverKind: string;
  color: string;
}

const PROVIDER_META: Record<string, ProviderMeta> = {
  antigravityAgent: { label: "Antigravity", driverKind: "antigravityAgent", color: "#818cf8" },
  antigravity: { label: "Antigravity", driverKind: "antigravityAgent", color: "#818cf8" },
  claudeAgent: { label: "Claude", driverKind: "claudeAgent", color: "#d97757" },
  claude: { label: "Claude", driverKind: "claudeAgent", color: "#d97757" },
  codex: { label: "Codex", driverKind: "codex", color: "#22c55e" },
  grokAgent: { label: "Grok", driverKind: "grokAgent", color: "#a1a1aa" },
  grok: { label: "Grok", driverKind: "grokAgent", color: "#a1a1aa" },
  cursorAgent: { label: "Cursor", driverKind: "cursorAgent", color: "#38bdf8" },
  cursor: { label: "Cursor", driverKind: "cursorAgent", color: "#38bdf8" },
  opencodeGo: { label: "OpenCode Go", driverKind: "opencodeGo", color: "#f59e0b" },
  opencode: { label: "OpenCode Go", driverKind: "opencodeGo", color: "#f59e0b" },
  geminiAgent: { label: "Gemini", driverKind: "geminiAgent", color: "#60a5fa" },
  minimax: { label: "MiniMax", driverKind: "minimax", color: "#f43f5e" },
  openrouter: { label: "OpenRouter", driverKind: "openrouter", color: "#14b8a6" },
  openaiCompat: { label: "OpenAI-compatible", driverKind: "codex", color: "#22c55e" },
  anthropic: { label: "Anthropic", driverKind: "claudeAgent", color: "#d97757" },
  openai: { label: "OpenAI", driverKind: "codex", color: "#22c55e" },
  qwenAgent: { label: "Qwen", driverKind: "qwenAgent", color: "#a78bfa" },
  kimiAgent: { label: "Kimi", driverKind: "kimiAgent", color: "#3b82f6" },
  deepseekAgent: { label: "DeepSeek", driverKind: "deepseekAgent", color: "#6366f1" },
  copilotAgent: { label: "GitHub Copilot", driverKind: "copilotAgent", color: "#8b5cf6" },
  piAgent: { label: "Pi", driverKind: "piAgent", color: "#ec4899" },
  droidAgent: { label: "Factory Droid", driverKind: "droidAgent", color: "#fb923c" },
};

const FALLBACK_COLORS = ["#818cf8", "#22c55e", "#d97757", "#38bdf8", "#f59e0b", "#f43f5e", "#14b8a6"];

export function providerMeta(provider: string): ProviderMeta {
  const known = PROVIDER_META[provider];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < provider.length; i += 1) hash = (hash * 31 + provider.charCodeAt(i)) | 0;
  const cleaned = provider.replace(/Agent$/i, "");
  const label = cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : provider;
  return { label, driverKind: provider, color: FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length]! };
}

export function formatMonitorUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "$0.00";
  const locale = activeLocale();
  if (value < 0.01) {
    return new Intl.NumberFormat(locale, { style: "currency", currency: "USD", minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(value);
  }
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export function formatMonitorTokens(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const rounded = Math.round(value);
  if (rounded < 1_000) return String(rounded);
  if (rounded < 1_000_000) return `${trimCompact(rounded / 1_000)}K`;
  if (rounded < 1_000_000_000) return `${trimCompact(rounded / 1_000_000)}M`;
  return `${trimCompact(rounded / 1_000_000_000)}B`;
}

function trimCompact(n: number): string {
  if (n >= 100) return String(Math.round(n));
  if (n >= 10) return n.toFixed(1).replace(/\.0$/, "");
  return n.toFixed(2).replace(/\.?0+$/, "");
}

export function formatMonitorShare(share: number): string {
  if (!Number.isFinite(share) || share <= 0) return "0%";
  if (share < 0.001) return "<0.1%";
  if (share > 0.999 && share < 1) return ">99.9%";
  return `${(share * 100).toFixed(1).replace(/\.0$/, "")}%`;
}

export function formatMonitorDay(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString(activeLocale(), { month: "short", day: "numeric" });
}

export function formatMonitorDayLong(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString(activeLocale(), { weekday: "short", month: "short", day: "numeric" });
}

export function formatMonitorHour(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString(activeLocale(), { hour: "numeric", minute: "2-digit" });
}

export interface LimitMemberWindow {
  accountId: string;
  accountName: string;
  plan: string | null;
  remainingPercent: number;
  usedPercent: number;
  resetsAt: number | null;
  spendText: string | null;
}

export interface PooledLimitWindow {
  id: string;
  label: string;
  durationMs: number | null;
  remainingPercent: number;
  usedPercent: number;
  resetsAt: number | null;
  nextRecovery: { gainPercent: number; resetsAt: number } | null;
  members: LimitMemberWindow[];
}

export interface ProviderLimitGroup {
  driver: string;
  driverKind: string;
  label: string;
  color: string;
  okAccounts: number;
  windows: PooledLimitWindow[];
  errors: Array<{ id: string; name: string; message: string }>;
}

const FIVE_HOUR_MS = 5 * 60 * 60_000;
const WEEKLY_MS = 7 * 24 * 60 * 60_000;
const MONTHLY_MS = 30 * 24 * 60 * 60_000;

function durationForLabel(label: string): number | null {
  const lower = label.toLowerCase();
  if (lower.includes("5-hour") || lower.includes("5 hour")) return FIVE_HOUR_MS;
  if (lower.includes("week")) return WEEKLY_MS;
  if (lower.includes("month")) return MONTHLY_MS;
  return null;
}

function parseResetMs(value: string | null): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function localizeWindowPart(label: string): string {
  if (label === "5-hour") return t("planUsage.fiveHour");
  if (label === "Weekly") return t("planUsage.weekly");
  if (label === "Monthly") return t("planUsage.monthly");
  if (label === "Monthly spend") return t("planUsage.monthlySpend");
  return label;
}

function addMember(
  bucketMap: Map<string, { label: string; durationMs: number | null; members: LimitMemberWindow[] }>,
  key: string,
  label: string,
  durationMs: number | null,
  member: LimitMemberWindow,
): void {
  let entry = bucketMap.get(key);
  if (!entry) {
    entry = { label, durationMs, members: [] };
    bucketMap.set(key, entry);
  }
  entry.members.push(member);
}

function memberFromWindow(provider: PlanProvider, window: PlanWindow): LimitMemberWindow | null {
  if (!window.available || window.remainingPercent === null || window.usedPercent === null) return null;
  return {
    accountId: provider.id,
    accountName: provider.name,
    plan: provider.plan,
    remainingPercent: clampPct(window.remainingPercent),
    usedPercent: clampPct(window.usedPercent),
    resetsAt: parseResetMs(window.resetsAt),
    spendText: null,
  };
}

function memberFromExtra(provider: PlanProvider, extra: PlanExtra): LimitMemberWindow {
  return {
    accountId: provider.id,
    accountName: provider.name,
    plan: provider.plan,
    remainingPercent: clampPct(extra.remainingPercent),
    usedPercent: clampPct(extra.usedPercent),
    resetsAt: parseResetMs(extra.resetsAt),
    spendText: extra.spend ? formatPlanSpend(extra.spend) : null,
  };
}

/** Expected remaining share if usage were spread evenly over the window, or null when duration/reset is unknown. */
export function paceRemainingPercent(durationMs: number | null, resetsAt: number | null, now: number): number | null {
  if (!durationMs || resetsAt === null) return null;
  const remainingMs = resetsAt - now;
  if (remainingMs <= 0 || remainingMs >= durationMs) return null;
  return Math.round(clampPct((remainingMs / durationMs) * 100));
}

export function formatResetPill(resetsAt: number | null, now: number): string | null {
  if (resetsAt === null) return null;
  const distance = resetDistance(resetsAt, now);
  return distance ?? t("usage.monitor.resetsNow");
}

/** Group `/api/plan-usage` rows by driver and pool windows across multiple accounts of the same provider. */
export function buildLimitGroups(providers: readonly PlanProvider[], now: number): ProviderLimitGroup[] {
  const byDriver = new Map<string, PlanProvider[]>();
  for (const provider of providers) {
    const list = byDriver.get(provider.driver) ?? [];
    list.push(provider);
    byDriver.set(provider.driver, list);
  }

  const groups: ProviderLimitGroup[] = [];
  for (const [driver, rows] of byDriver.entries()) {
    const meta = providerMeta(driver);
    const okRows = rows.filter((row) => row.ok);
    const errors = rows
      .filter((row) => !row.ok)
      .map((row) => ({ id: row.id, name: row.name, message: row.error ?? t("planUsage.fetchError") }));

    const windowsMap = new Map<string, { label: string; durationMs: number | null; members: LimitMemberWindow[] }>();
    const mainPrefix = driver === "antigravity" ? `${t("usage.monitor.geminiModels")} · ` : "";

    for (const row of okRows) {
      const fiveHour = memberFromWindow(row, row.fiveHour);
      if (fiveHour) {
        addMember(windowsMap, "fiveHour", `${mainPrefix}${t("planUsage.fiveHour")}`, FIVE_HOUR_MS, fiveHour);
      }
      const weekly = memberFromWindow(row, row.weekly);
      if (weekly) {
        addMember(windowsMap, "weekly", `${mainPrefix}${t("planUsage.weekly")}`, WEEKLY_MS, weekly);
      }
      for (const extra of row.extra) {
        addMember(
          windowsMap,
          `extra:${extra.label.toLowerCase()}`,
          localizeWindowPart(extra.label),
          durationForLabel(extra.label),
          memberFromExtra(row, extra),
        );
      }
      for (const model of row.models ?? []) {
        for (const win of model.windows) {
          addMember(
            windowsMap,
            `model:${model.name.toLowerCase()}:${win.label.toLowerCase()}`,
            `${model.name} · ${localizeWindowPart(win.label)}`,
            durationForLabel(win.label),
            memberFromExtra(row, win),
          );
        }
      }
    }

    const windows: PooledLimitWindow[] = [...windowsMap.entries()].map(([id, entry]) => {
      const count = entry.members.length;
      const avgRemaining = Math.round(entry.members.reduce((sum, item) => sum + item.remainingPercent, 0) / count);
      const avgUsed = Math.round(entry.members.reduce((sum, item) => sum + item.usedPercent, 0) / count);
      const futureResets = entry.members
        .map((item) => item.resetsAt)
        .filter((value): value is number => value !== null && value > now)
        .sort((a, b) => a - b);

      let nextRecovery: { gainPercent: number; resetsAt: number } | null = null;
      if (count > 1) {
        const soonest = entry.members
          .filter((item) => item.remainingPercent < 100 && item.resetsAt !== null && item.resetsAt > now)
          .sort((a, b) => a.resetsAt! - b.resetsAt!)[0];
        if (soonest && soonest.resetsAt !== null) {
          const gainPercent = Math.max(1, Math.round((100 - soonest.remainingPercent) / count));
          nextRecovery = { gainPercent, resetsAt: soonest.resetsAt };
        }
      }

      return {
        id,
        label: entry.label,
        durationMs: entry.durationMs,
        remainingPercent: avgRemaining,
        usedPercent: avgUsed,
        resetsAt: futureResets[0] ?? entry.members[0]?.resetsAt ?? null,
        nextRecovery,
        members: entry.members,
      };
    });

    groups.push({
      driver,
      driverKind: meta.driverKind,
      label: meta.label,
      color: meta.color,
      okAccounts: okRows.length,
      windows,
      errors,
    });
  }

  return groups;
}
