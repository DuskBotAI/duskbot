import { useCallback, useEffect, useMemo, useState } from "react";
import { Info, Loader2, RefreshCw } from "../../icons";

import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { friendlyError } from "@/lib/plain-error";
import { api, useStore } from "@/state/store";
import type { LocaleKey } from "@/locales";
import { USAGE_MONITOR_WINDOWS, type UsageMonitorReport, type UsageMonitorWindow } from "../../../shared/usage-monitor";
import { Card as RowsCard, NoteRow } from "../ListRows";
import type { PlanUsageReport } from "../PlanUsage";
import { ProviderMark } from "../ProviderIcons";
import { Select } from "../Select";
import { modelName } from "./TraceWaterfall";
import { UsageMonitorChart } from "./UsageMonitorChart";
import { UsageMonitorLimits } from "./UsageMonitorLimits";
import { MONITOR_TYPE_COLORS, UsageMonitorShareBar, type MonitorShareSegment } from "./UsageMonitorShareBar";
import {
  formatMonitorDay,
  formatMonitorHour,
  formatMonitorShare,
  formatMonitorTokens,
  formatMonitorUsd,
  providerMeta,
  type MonitorBreakdown,
  type MonitorMetric,
} from "./usage-monitor-helpers";

const WINDOW_LABELS: Record<UsageMonitorWindow, LocaleKey> = {
  1: "usage.monitor.window.24h",
  7: "usage.monitor.window.7d",
  30: "usage.monitor.window.30d",
  90: "usage.monitor.window.90d",
};

const METRIC_LABELS: Record<MonitorMetric, LocaleKey> = {
  cost: "usage.monitor.metric.cost",
  tokens: "usage.monitor.metric.tokens",
  limits: "usage.monitor.metric.limits",
};

const segGroupCls = "inline-flex items-center rounded-[8px] bg-ink/[0.05] p-0.5";
const segBtnCls = (active: boolean) =>
  cn(
    "cursor-pointer rounded-[6px] px-2 py-1 text-[12px] leading-4 transition-colors focus-visible:outline-2 focus-visible:outline-focus",
    active ? "bg-composer font-medium text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-ink-secondary hover:text-ink",
  );

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="truncate text-[11.5px] leading-4 text-ink-secondary">{label}</dt>
      <dd className="m-0 text-[15px] font-medium leading-5 tabular-nums text-ink">{value}</dd>
    </div>
  );
}

/** Desktop Usage monitor: estimated API cost, processed tokens, provider/model/day breakdowns, and pooled plan limits. */
export function UsageMonitor() {
  const { state } = useStore();
  const [metric, setMetric] = useState<MonitorMetric>("cost");
  const [days, setDays] = useState<UsageMonitorWindow>(30);
  const [provider, setProvider] = useState<string>("");
  const [breakdown, setBreakdown] = useState<MonitorBreakdown>("model");

  const [report, setReport] = useState<UsageMonitorReport | null>(null);
  const [usageLoading, setUsageLoading] = useState(true);
  const [usageError, setUsageError] = useState<string | null>(null);

  const [limitsReport, setLimitsReport] = useState<PlanUsageReport | null>(null);
  const [limitsLoading, setLimitsLoading] = useState(false);
  const [limitsError, setLimitsError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const loadUsage = useCallback(async () => {
    setUsageLoading(true);
    try {
      const tz = new Date().getTimezoneOffset();
      const params = new URLSearchParams({ days: String(days), tz: String(tz) });
      if (provider) params.set("provider", provider);
      const next = await api<UsageMonitorReport>(`/api/usage/monitor?${params.toString()}`);
      setReport(next);
      setUsageError(null);
    } catch (cause) {
      setUsageError(friendlyError(cause, t("usage.monitor.loadFailed")));
    } finally {
      setUsageLoading(false);
    }
  }, [days, provider]);

  const loadLimits = useCallback(async (refresh = false) => {
    setLimitsLoading(true);
    try {
      const next = await api<PlanUsageReport>(refresh ? "/api/plan-usage?refresh=1" : "/api/plan-usage");
      setLimitsReport(next);
      setLimitsError(null);
      setNow(Date.now());
    } catch (cause) {
      setLimitsError(friendlyError(cause, t("planUsage.fetchError")));
    } finally {
      setLimitsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (metric !== "limits") void loadUsage();
  }, [metric, loadUsage]);

  useEffect(() => {
    if (metric === "limits") void loadLimits(false);
  }, [metric, loadLimits]);

  const providerOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const id of report?.availableProviders ?? []) ids.add(id);
    if (metric === "limits") {
      for (const row of limitsReport?.providers ?? []) ids.add(providerMeta(row.driver).driverKind);
    }
    if (provider) ids.add(provider);
    return [...ids]
      .map((id) => ({ id, label: providerMeta(id).label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [report?.availableProviders, limitsReport?.providers, metric, provider]);

  const showingLimits = metric === "limits";
  const refreshing = showingLimits ? limitsLoading : usageLoading;

  const handleRefresh = () => {
    if (showingLimits) void loadLimits(true);
    else void loadUsage();
  };

  const rankedProviders = useMemo(() => {
    if (!report) return [];
    const copy = [...report.providers];
    if (metric === "tokens") {
      copy.sort((a, b) => b.processedTokens - a.processedTokens || b.costUsd - a.costUsd);
    }
    return copy;
  }, [report, metric]);

  const rankedModels = useMemo(() => {
    if (!report) return [];
    const copy = [...report.models];
    if (metric === "tokens") {
      copy.sort((a, b) => b.processedTokens - a.processedTokens || b.costUsd - a.costUsd);
    }
    return copy;
  }, [report, metric]);

  const modelPeak = useMemo(() => {
    return rankedModels.reduce((peak, row) => {
      const value = metric === "tokens" ? row.processedTokens : row.costUnknown ? 0 : row.costUsd;
      return Math.max(peak, value);
    }, 0);
  }, [rankedModels, metric]);

  const shareSegments: MonitorShareSegment[] = useMemo(() => {
    if (!report) return [];
    if (metric === "tokens") {
      const thinking = Math.min(report.totals.outputTokens, report.totals.reasoningTokens);
      const otherOutput = Math.max(0, report.totals.outputTokens - thinking);
      return [
        { key: "input", label: t("usage.monitor.segment.input"), value: report.totals.uncachedInputTokens, color: MONITOR_TYPE_COLORS.input },
        { key: "cacheRead", label: t("usage.monitor.segment.cacheRead"), value: report.totals.cachedInputTokens, color: MONITOR_TYPE_COLORS.cacheRead },
        { key: "cacheWrite", label: t("usage.monitor.segment.cacheWrite"), value: report.totals.cacheWriteTokens, color: MONITOR_TYPE_COLORS.cacheWrite },
        { key: "thinking", label: t("usage.monitor.segment.thinking"), value: thinking, color: MONITOR_TYPE_COLORS.other },
        {
          key: "output",
          label: t(thinking > 0 ? "usage.monitor.segment.otherOutput" : "usage.monitor.segment.output"),
          value: otherOutput,
          color: MONITOR_TYPE_COLORS.output,
        },
      ];
    }
    return [
      { key: "input", label: t("usage.monitor.segment.input"), value: report.categoryCost.input, color: MONITOR_TYPE_COLORS.input },
      { key: "cacheRead", label: t("usage.monitor.segment.cacheRead"), value: report.categoryCost.cacheRead, color: MONITOR_TYPE_COLORS.cacheRead },
      { key: "cacheWrite", label: t("usage.monitor.segment.cacheWrite"), value: report.categoryCost.cacheWrite, color: MONITOR_TYPE_COLORS.cacheWrite },
      { key: "output", label: t("usage.monitor.segment.output"), value: report.categoryCost.output, color: MONITOR_TYPE_COLORS.output },
      { key: "other", label: t("usage.monitor.segment.other"), value: report.categoryCost.unsplit >= 0.005 ? report.categoryCost.unsplit : 0, color: MONITOR_TYPE_COLORS.other },
    ];
  }, [report, metric]);

  const timeRows = useMemo(() => {
    if (!report) return [];
    return [...report.buckets].reverse().filter((bucket) => bucket.processedTokens > 0 || bucket.costUsd > 0);
  }, [report]);

  const activeProviderIds = useMemo(() => rankedProviders.map((entry) => entry.provider), [rankedProviders]);

  return (
    <div data-usage-monitor="" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select
          variant="quiet"
          size="sm"
          aria-label={t("usage.monitor.providerFilter")}
          value={provider}
          onChange={(event) => setProvider(event.target.value)}
          className="max-w-[11rem]"
        >
          <option value="">{t("usage.monitor.allProviders")}</option>
          {providerOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Select>

        <div className="flex flex-wrap items-center gap-1.5">
          {!showingLimits && (
            <div role="group" aria-label={t("usage.history.period")} className={segGroupCls}>
              {USAGE_MONITOR_WINDOWS.map((option) => (
                <button
                  key={option}
                  type="button"
                  data-monitor-window={option}
                  aria-pressed={days === option}
                  onClick={() => setDays(option)}
                  className={segBtnCls(days === option)}
                >
                  {t(WINDOW_LABELS[option])}
                </button>
              ))}
            </div>
          )}

          <div role="group" aria-label={t("usage.monitor.metricLabel")} className={segGroupCls}>
            {(["cost", "tokens", "limits"] as const).map((option) => (
              <button
                key={option}
                type="button"
                data-monitor-metric={option}
                aria-pressed={metric === option}
                onClick={() => setMetric(option)}
                className={segBtnCls(metric === option)}
              >
                {t(METRIC_LABELS[option])}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-monitor-refresh=""
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label={t("planUsage.refresh")}
            title={t("planUsage.refresh")}
            className="flex size-7 cursor-pointer items-center justify-center rounded-[7px] bg-ink/[0.05] text-ink-secondary transition-colors hover:bg-ink/[0.09] hover:text-ink focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-50"
          >
            {refreshing ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          </button>
        </div>
      </div>

      {showingLimits ? (
        <UsageMonitorLimits
          report={limitsReport}
          loading={limitsLoading}
          error={limitsError}
          providerFilter={provider || null}
          now={now}
        />
      ) : usageError && !report ? (
        <RowsCard>
          <NoteRow tone="danger">{usageError}</NoteRow>
        </RowsCard>
      ) : !report ? (
        <RowsCard>
          <NoteRow>{t("common.checking")}</NoteRow>
        </RowsCard>
      ) : (
        <>
          <RowsCard data-monitor-hero="">
            <div className="grid grid-cols-1 gap-5 p-3 md:grid-cols-[minmax(0,13.5rem)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-col gap-0.5">
                  <p data-monitor-headline="" className="m-0 text-[28px] font-semibold leading-8 tracking-tight tabular-nums text-ink">
                    {metric === "cost"
                      ? formatMonitorUsd(report.totals.costUsd)
                      : formatMonitorTokens(report.totals.processedTokens)}
                  </p>
                  <p className="m-0 inline-flex items-center gap-1 text-[12px] leading-4 text-ink-secondary">
                    <span className="tabular-nums">
                      {t(report.totals.sessions === 1 ? "usage.monitor.session.one" : "usage.monitor.sessions", {
                        count: String(report.totals.sessions),
                      })}
                    </span>
                    {metric === "cost" && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t("usage.monitor.apiEstimate")}</span>
                        {report.totals.unpricedTurns > 0 && (
                          <span
                            title={t("usage.monitor.unpricedNote", {
                              count: String(report.totals.unpricedTurns),
                            })}
                            className="inline-flex text-ink-tertiary"
                          >
                            <Info size={12} aria-hidden="true" />
                          </span>
                        )}
                      </>
                    )}
                  </p>
                </div>

                {rankedProviders.length > 0 && (
                  <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {rankedProviders.map((entry) => {
                      const meta = providerMeta(entry.provider);
                      const share = metric === "cost" ? entry.costShare : entry.tokenShare;
                      return (
                        <li key={entry.provider} data-monitor-provider={entry.provider} className="flex flex-col gap-0.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-1.5 text-[13px] leading-[18px] text-ink">
                              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
                              <ProviderMark driverKind={meta.driverKind} size={13} className="shrink-0" />
                              <span className="truncate font-medium">{meta.label}</span>
                              <span className="shrink-0 text-[11px] tabular-nums text-ink-tertiary">
                                {t(entry.sessions === 1 ? "usage.monitor.session.one" : "usage.monitor.sessions", {
                                  count: String(entry.sessions),
                                })}
                              </span>
                            </span>
                            <span className="shrink-0 text-[13px] font-medium tabular-nums text-ink">
                              {metric === "cost" ? formatMonitorUsd(entry.costUsd) : formatMonitorTokens(entry.processedTokens)}
                            </span>
                          </div>
                          <div className="ps-3.5 text-[11.5px] leading-4 tabular-nums text-ink-secondary">
                            {metric === "cost"
                              ? t("usage.monitor.costSubline", {
                                  share: formatMonitorShare(share),
                                  tokens: formatMonitorTokens(entry.processedTokens),
                                })
                              : t("usage.monitor.tokensSubline", {
                                  share: formatMonitorShare(share),
                                  cost: formatMonitorUsd(entry.costUsd),
                                })}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <UsageMonitorChart
                buckets={report.buckets}
                providers={activeProviderIds}
                metric={metric}
                resolution={report.resolution}
              />
            </div>
          </RowsCard>

          <RowsCard label={t("settings.s2.usage.totals")} data-monitor-totals="">
            <div className="flex flex-col gap-4 p-3">
              <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
                <MetricTile label={t("usage.monitor.processedTokens")} value={formatMonitorTokens(report.totals.processedTokens)} />
                <MetricTile label={t("usage.monitor.cachedInput")} value={formatMonitorTokens(report.totals.cachedInputTokens)} />
                <MetricTile label={t("usage.monitor.uncachedInput")} value={formatMonitorTokens(report.totals.uncachedInputTokens)} />
                <MetricTile label={t("usage.monitor.output")} value={formatMonitorTokens(report.totals.outputTokens)} />
                <MetricTile label={t("usage.monitor.cacheSavings")} value={formatMonitorUsd(report.totals.cacheSavingsUsd)} />
              </dl>
              {report.totals.processedTokens > 0 && (
                <div className="border-t border-edge pt-3">
                  <UsageMonitorShareBar
                    label={t(metric === "cost" ? "usage.monitor.costByType" : "usage.monitor.tokensByType")}
                    segments={shareSegments}
                    format={(value) => (metric === "cost" ? formatMonitorUsd(value) : formatMonitorTokens(value))}
                  />
                </div>
              )}
            </div>
          </RowsCard>

          <RowsCard
            label={t("settings.usage.breakdown")}
            data-monitor-breakdown=""
            action={(
              <div role="group" aria-label={t("settings.usage.breakdown")} className={segGroupCls}>
                <button
                  type="button"
                  data-monitor-breakdown-tab="model"
                  aria-pressed={breakdown === "model"}
                  onClick={() => setBreakdown("model")}
                  className={segBtnCls(breakdown === "model")}
                >
                  {t("usage.history.byModel")}
                </button>
                <button
                  type="button"
                  data-monitor-breakdown-tab="time"
                  aria-pressed={breakdown === "time"}
                  onClick={() => setBreakdown("time")}
                  className={segBtnCls(breakdown === "time")}
                >
                  {t(report.resolution === "hour" ? "usage.monitor.hour" : "usage.history.byDay")}
                </button>
              </div>
            )}
          >
            {breakdown === "model" ? (
              <div className="overflow-x-auto px-2 py-1">
                <table className="w-full border-collapse text-[12.5px] leading-[18px]">
                  <thead>
                    <tr className="border-b border-edge text-left text-[11.5px] text-ink-tertiary">
                      <th className="w-7 py-1.5 pe-2 font-normal">#</th>
                      <th className="py-1.5 pe-3 font-normal">{t("usage.history.byModel")}</th>
                      <th className="py-1.5 ps-3 text-right font-normal">{t("usage.colCost")}</th>
                      <th className="py-1.5 ps-3 text-right font-normal">{t("usage.monitor.share")}</th>
                      <th className="py-1.5 ps-3 text-right font-normal">{t("usage.colTokens")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedModels.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-ink-secondary">
                          {t("usage.monitor.emptyWindow")}
                        </td>
                      </tr>
                    ) : (
                      rankedModels.map((row, index) => {
                        const meta = providerMeta(row.provider);
                        const barValue = metric === "tokens" ? row.processedTokens : row.costUnknown ? 0 : row.costUsd;
                        const width = modelPeak > 0 && barValue > 0 ? Math.max(2, (barValue / modelPeak) * 100) : 0;
                        const share = metric === "tokens" ? row.tokenShare : row.costShare;
                        return (
                          <tr
                            key={row.key}
                            data-monitor-model-row={row.model}
                            className="border-b border-edge/60 last:border-b-0 hover:bg-ink/[0.025]"
                          >
                            <td className="py-2 pe-2 align-top tabular-nums text-ink-tertiary">{index + 1}</td>
                            <td className="max-w-[16rem] py-2 pe-3">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <ProviderMark driverKind={meta.driverKind} size={13} className="shrink-0" />
                                <span className="truncate text-ink">{modelName(row.model, state.instances)}</span>
                              </div>
                              <div className="mt-1 h-[2px] w-full overflow-hidden rounded-full bg-ink/[0.06]">
                                {width > 0 && (
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${width}%`, backgroundColor: meta.color }}
                                  />
                                )}
                              </div>
                            </td>
                            <td className={cn("py-2 ps-3 text-right align-top tabular-nums", row.costUnknown ? "text-ink-tertiary" : "font-medium text-ink")}>
                              {row.costUnknown ? t("usage.monitor.unpriced") : formatMonitorUsd(row.costUsd)}
                            </td>
                            <td className="py-2 ps-3 text-right align-top tabular-nums text-ink-secondary">
                              {share === null ? "-" : formatMonitorShare(share)}
                            </td>
                            <td className="py-2 ps-3 text-right align-top tabular-nums text-ink-secondary">
                              {formatMonitorTokens(row.processedTokens)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto px-2 py-1">
                <table className="w-full border-collapse text-[12.5px] leading-[18px] whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-edge text-left text-[11.5px] text-ink-tertiary">
                      <th className="py-1.5 pe-3 font-normal">
                        {t(report.resolution === "hour" ? "usage.monitor.hour" : "usage.history.byDay")}
                      </th>
                      {activeProviderIds.map((id) => (
                        <th key={id} className="py-1.5 ps-3 text-right font-normal">
                          {providerMeta(id).label}
                        </th>
                      ))}
                      <th className="py-1.5 ps-3 text-right font-normal">{t("usage.monitor.total")}</th>
                      <th className="py-1.5 ps-3 text-right font-normal">{t("usage.colTokens")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeRows.length === 0 ? (
                      <tr>
                        <td colSpan={activeProviderIds.length + 3} className="py-6 text-center text-ink-secondary">
                          {t("usage.monitor.emptyWindow")}
                        </td>
                      </tr>
                    ) : (
                      timeRows.map((bucket) => (
                        <tr key={bucket.key} className="border-b border-edge/60 last:border-b-0 hover:bg-ink/[0.025]">
                          <td className="py-2 pe-3 text-ink">
                            {report.resolution === "hour" ? formatMonitorHour(bucket.key) : formatMonitorDay(bucket.key)}
                          </td>
                          {activeProviderIds.map((id) => {
                            const entry = bucket.byProvider[id];
                            return (
                              <td key={id} className="py-2 ps-3 text-right tabular-nums text-ink-secondary">
                                {formatMonitorUsd(entry?.costUsd ?? 0)}
                              </td>
                            );
                          })}
                          <td className="py-2 ps-3 text-right font-medium tabular-nums text-ink">
                            {formatMonitorUsd(bucket.costUsd)}
                          </td>
                          <td className="py-2 ps-3 text-right tabular-nums text-ink-secondary">
                            {formatMonitorTokens(bucket.processedTokens)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </RowsCard>
        </>
      )}
    </div>
  );
}
