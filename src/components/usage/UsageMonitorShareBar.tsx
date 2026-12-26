import { formatMonitorShare } from "./usage-monitor-helpers";

export interface MonitorShareSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

const inkMix = (percent: number) => `color-mix(in srgb, var(--color-ink) ${percent}%, var(--color-composer))`;

export const MONITOR_TYPE_COLORS = {
  input: inkMix(58),
  cacheRead: inkMix(28),
  cacheWrite: inkMix(72),
  output: inkMix(94),
  other: inkMix(42),
} as const;

export function UsageMonitorShareBar({
  label,
  segments,
  format,
}: {
  label: string;
  segments: readonly MonitorShareSegment[];
  format: (value: number) => string;
}) {
  const visible = segments.filter((segment) => segment.value > 0);
  const total = visible.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) return null;

  return (
    <div className="flex min-w-0 flex-col gap-2" data-monitor-share-bar={label}>
      <div className="text-[12px] font-medium leading-4 text-ink-secondary">{label}</div>
      <div aria-hidden="true" className="flex h-2 gap-0.5">
        {visible.map((segment) => {
          const share = segment.value / total;
          return (
            <div
              key={segment.key}
              className="h-full min-w-1 rounded-[2px] first:rounded-l-full last:rounded-r-full"
              style={{ flex: `${share * 100} 1 0`, backgroundColor: segment.color }}
              title={`${segment.label} · ${format(segment.value)} · ${formatMonitorShare(share)}`}
            />
          );
        })}
      </div>
      <ul aria-label={label} className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[12px] leading-4">
        {visible.map((segment) => (
          <li key={segment.key} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: segment.color }} />
            <span className="text-ink-secondary">{segment.label}</span>
            <span className="tabular-nums text-ink">{format(segment.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
