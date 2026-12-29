import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";

import { t } from "@/lib/i18n";
import { EASE } from "@/lib/motion-presets";
import type { UsageMonitorBucket, UsageMonitorResolution } from "../../../shared/usage-monitor";
import { niceMax, smoothPath } from "./UsageGraph";
import {
  formatMonitorDay,
  formatMonitorDayLong,
  formatMonitorHour,
  formatMonitorTokens,
  formatMonitorUsd,
  providerMeta,
} from "./usage-monitor-helpers";

const H = 176;
const PAD = { top: 10, right: 10, bottom: 24, left: 52 };

interface ChartSeries {
  provider: string;
  label: string;
  color: string;
  values: number[];
}

export function UsageMonitorChart({
  buckets,
  providers,
  metric,
  resolution,
}: {
  buckets: readonly UsageMonitorBucket[];
  providers: readonly string[];
  metric: "cost" | "tokens";
  resolution: UsageMonitorResolution;
}) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(400);
  const [at, setAt] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setW(Math.max(240, el.clientWidth));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const series: ChartSeries[] = providers.map((provider) => {
    const meta = providerMeta(provider);
    return {
      provider,
      label: meta.label,
      color: meta.color,
      values: buckets.map((bucket) => {
        const entry = bucket.byProvider[provider];
        if (!entry) return 0;
        return metric === "cost" ? entry.costUsd : entry.processedTokens;
      }),
    };
  });

  const totals = buckets.map((bucket) => (metric === "cost" ? bucket.costUsd : bucket.processedTokens));
  const peak = Math.max(0, ...series.flatMap((one) => one.values), ...totals);
  const empty = peak <= 0;
  const top = niceMax(peak);
  const ticks = [0, top / 4, top / 2, (top * 3) / 4, top];
  const iw = Math.max(1, w - PAD.left - PAD.right);
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (buckets.length <= 1 ? iw / 2 : (i / (buckets.length - 1)) * iw);
  const y = (value: number) => PAD.top + ih - (value / top) * ih;

  const formatAmount = (value: number) => (metric === "cost" ? formatMonitorUsd(value) : formatMonitorTokens(value));
  const shortTick = (key: string) => (resolution === "hour" ? formatMonitorHour(key) : formatMonitorDay(key));
  const longTick = (key: string) => (resolution === "hour" ? formatMonitorHour(key) : formatMonitorDayLong(key));

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    if (empty || buckets.length === 0) return;
    const left = event.currentTarget.getBoundingClientRect().left;
    const ratio = (event.clientX - left - PAD.left) / iw;
    setAt(Math.max(0, Math.min(buckets.length - 1, Math.round(ratio * (buckets.length - 1)))));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (empty || buckets.length === 0) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setAt((current) => (current === null ? buckets.length - 1 : Math.max(0, current - 1)));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setAt((current) => (current === null ? 0 : Math.min(buckets.length - 1, current + 1)));
    } else if (event.key === "Escape") {
      setAt(null);
    }
  };

  const labelIndices = buckets.length <= 1
    ? [0]
    : [0, Math.floor((buckets.length - 1) / 2), buckets.length - 1];

  const tipW = Math.min(204, Math.max(152, w - 16));
  const tipLeft = at === null ? 0 : Math.min(Math.max(8, x(at) > w * 0.56 ? x(at) - tipW - 10 : x(at) + 10), w - tipW - 8);
  const shown = at === null ? [] : series.filter((one) => (one.values[at] ?? 0) > 0).sort((a, b) => (b.values[at] ?? 0) - (a.values[at] ?? 0));

  const title = resolution === "hour"
    ? t(metric === "cost" ? "usage.monitor.hourlyCost" : "usage.monitor.hourlyTokens")
    : t(metric === "cost" ? "usage.monitor.dailyCost" : "usage.monitor.dailyTokens");

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="text-[12px] font-medium leading-4 text-ink-secondary">{title}</div>
      <div
        ref={box}
        data-monitor-chart={metric}
        className="relative select-none rounded-[9px] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        tabIndex={empty ? -1 : 0}
        role="group"
        aria-label={title}
        onPointerMove={pick}
        onPointerLeave={() => setAt(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setAt(null)}
      >
        <svg width={w} height={H} className="block" aria-hidden="true">
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={w - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-ink/[0.08]"
                strokeDasharray={tick === 0 ? undefined : "2 3"}
              />
              {!empty && (
                <text x={PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-ink-tertiary text-[10.5px] tabular-nums">
                  {tick === 0 ? "0" : formatAmount(tick)}
                </text>
              )}
            </g>
          ))}
          {labelIndices.map((idx, pos) => {
            const bucket = buckets[idx];
            if (!bucket) return null;
            return (
              <text
                key={`${bucket.key}-${pos}`}
                x={x(idx)}
                y={H - 5}
                textAnchor={pos === 0 ? "start" : pos === labelIndices.length - 1 ? "end" : "middle"}
                className="fill-ink-tertiary text-[10.5px]"
              >
                {shortTick(bucket.key)}
              </text>
            );
          })}
          {!empty && (
            <motion.g
              initial={reduce ? false : { clipPath: "inset(0% 100% 0% 0%)" }}
              animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
              transition={{ duration: 0.45, ease: EASE.out }}
            >
              {[...series].reverse().map((one) => {
                const points = one.values.map((value, idx) => [x(idx), y(value)] as const);
                const line = smoothPath(points);
                const area = `${line}L${x(buckets.length - 1).toFixed(1)},${y(0).toFixed(1)}L${x(0).toFixed(1)},${y(0).toFixed(1)}Z`;
                return (
                  <g key={one.provider} data-monitor-series={one.provider}>
                    <path d={area} fill={one.color} opacity={0.14} />
                    <path d={line} fill="none" stroke={one.color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
                  </g>
                );
              })}
            </motion.g>
          )}
          {at !== null && (
            <g>
              <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={PAD.top + ih} className="stroke-ink/25" />
              {series.map((one) => (
                <circle key={one.provider} cx={x(at)} cy={y(one.values[at] ?? 0)} r={3.5} fill={one.color} className="stroke-composer" strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>
        {empty && (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 m-0 -translate-y-1/2 px-6 text-center text-[12px] leading-4 text-ink-tertiary">
            {t("usage.monitor.emptyWindow")}
          </p>
        )}
        {at !== null && buckets[at] && (
          <div
            aria-hidden="true"
            data-monitor-tip=""
            className="pointer-events-none absolute top-1 z-10 rounded-[10px] border-[0.5px] border-edge bg-menu px-2.5 py-2 text-[12px] leading-4 shadow-[0_10px_28px_-10px_rgb(0_0_0/0.28)]"
            style={{ left: tipLeft, width: tipW }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-ink-secondary">{longTick(buckets[at].key)}</span>
              <span className="tabular-nums text-ink">{formatAmount(totals[at] ?? 0)}</span>
            </div>
            {shown.length === 0 && <div className="mt-1 text-ink-tertiary">{t("usage.graph.quiet")}</div>}
            {shown.slice(0, 5).map((one) => (
              <div key={one.provider} className="mt-1 flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: one.color }} />
                <span className="min-w-0 flex-1 truncate text-ink-secondary">{one.label}</span>
                <span className="tabular-nums text-ink">{formatAmount(one.values[at] ?? 0)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
