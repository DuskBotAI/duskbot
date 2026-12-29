import { useState } from "react";
import { RotateCcw } from "../../icons";

import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { useUsageDisplay, type UsageDisplay } from "@/lib/usage-display";
import type { PlanUsageReport } from "../PlanUsage";
import { Card as RowsCard, NoteRow } from "../ListRows";
import { ProviderMark } from "../ProviderIcons";
import { ArtState } from "../ui/Art";
import { resetDistance } from "./ProviderSummary";
import {
  buildLimitGroups,
  formatResetPill,
  paceRemainingPercent,
  type LimitMemberWindow,
  type PooledLimitWindow,
  type ProviderLimitGroup,
} from "./usage-monitor-helpers";

function barFillStyle(color: string, remaining: number): { backgroundColor: string } {
  if (remaining <= 0) return { backgroundColor: "color-mix(in srgb, var(--color-danger) 38%, transparent)" };
  if (remaining <= 15) return { backgroundColor: "color-mix(in srgb, var(--color-warning) 34%, transparent)" };
  return { backgroundColor: `color-mix(in srgb, ${color} 32%, var(--color-composer))` };
}

function depletedTrackStyle(): { backgroundImage: string } {
  return {
    backgroundImage:
      "repeating-linear-gradient(-45deg, color-mix(in srgb, var(--color-ink) 5%, transparent) 0px, color-mix(in srgb, var(--color-ink) 5%, transparent) 4px, transparent 4px, transparent 8px)",
  };
}

function SingleWindowRow({
  window,
  color,
  now,
  display,
}: {
  window: PooledLimitWindow;
  color: string;
  now: number;
  display: UsageDisplay;
}) {
  const member = window.members[0]!;
  const shown = display === "left" ? window.remainingPercent : window.usedPercent;
  const resetText = formatResetPill(member.resetsAt, now);
  const pace = paceRemainingPercent(window.durationMs, member.resetsAt, now);
  const pacePos = pace === null ? null : display === "left" ? pace : 100 - pace;
  const out = window.remainingPercent <= 0;

  return (
    <div
      data-monitor-limit-window={window.id}
      className="flex flex-col gap-2.5 rounded-[9px] border-[0.5px] border-edge bg-app/45 px-3 py-2.5"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[12px] font-medium leading-4 text-ink-secondary">{window.label}</span>
        {member.spendText && <span className="shrink-0 text-[11.5px] tabular-nums text-ink-tertiary">{member.spendText}</span>}
      </div>
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)]">
        <div className="flex items-baseline gap-1.5">
          <span className={cn("text-[22px] font-semibold leading-6 tabular-nums", out ? "text-danger" : "text-ink")}>
            {shown}%
          </span>
          <span className="text-[12px] leading-4 text-ink-secondary">
            {t(display === "left" ? "usage.summary.left" : "usage.summary.used").toLowerCase()}
          </span>
        </div>
        <div
          role="meter"
          aria-label={window.label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={shown}
          className="relative flex h-8 items-center overflow-hidden rounded-[7px] border-[0.5px] border-edge bg-ink/[0.04]"
          style={depletedTrackStyle()}
        >
          <div
            className="absolute inset-y-0 left-0 transition-[width] duration-200"
            style={{ width: `${Math.max(0, Math.min(100, shown))}%`, ...barFillStyle(color, window.remainingPercent) }}
          />
          {pacePos !== null && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 z-10 w-[1.5px] rounded-full bg-ink/45"
              style={{ left: `${pacePos}%` }}
              title={t("usage.monitor.paceHint", { percent: String(pacePos) })}
            />
          )}
          <div className="relative z-10 ms-auto flex items-center gap-1.5 pe-2">
            {resetText && (
              <span className="inline-flex items-center gap-1 rounded-[5px] bg-menu/90 px-1.5 py-0.5 text-[11px] leading-3.5 tabular-nums text-ink-secondary">
                <RotateCcw size={10} aria-hidden="true" />
                <span>{resetText}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PooledWindowRow({
  window,
  color,
  now,
  display,
}: {
  window: PooledLimitWindow;
  color: string;
  now: number;
  display: UsageDisplay;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const shown = display === "left" ? window.remainingPercent : window.usedPercent;
  const out = window.remainingPercent <= 0;
  const nextWhen = window.nextRecovery ? resetDistance(window.nextRecovery.resetsAt, now) : null;
  const activeMember: LimitMemberWindow | undefined = selected
    ? window.members.find((member) => member.accountId === selected)
    : undefined;

  return (
    <div
      data-monitor-limit-pooled={window.id}
      className="flex flex-col gap-2.5 rounded-[9px] border-[0.5px] border-edge bg-app/45 px-3 py-2.5"
    >
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[12px] font-medium leading-4 text-ink-secondary">{window.label}</span>
          <div className="flex items-baseline gap-1.5">
            <span className={cn("text-[22px] font-semibold leading-6 tabular-nums", out ? "text-danger" : "text-ink")}>
              {shown}%
            </span>
            <span className="text-[12px] leading-4 text-ink-secondary">
              {t(display === "left" ? "usage.summary.left" : "usage.summary.used").toLowerCase()}
            </span>
          </div>
          {window.nextRecovery && nextWhen && (
            <span
              data-monitor-next-recovery=""
              className="inline-flex items-center gap-1 text-[11px] leading-4 tabular-nums text-ink-tertiary"
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span>{t("usage.monitor.nextRecovery", { percent: String(window.nextRecovery.gainPercent), when: nextWhen })}</span>
            </span>
          )}
        </div>
        <div className="grid min-w-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${window.members.length}, minmax(0, 1fr))` }}>
          {window.members.map((member) => {
            const memberShown = display === "left" ? member.remainingPercent : member.usedPercent;
            const memberReset = formatResetPill(member.resetsAt, now);
            const pace = paceRemainingPercent(window.durationMs, member.resetsAt, now);
            const pacePos = pace === null ? null : display === "left" ? pace : 100 - pace;
            const isSelected = selected === member.accountId;
            return (
              <button
                key={member.accountId}
                type="button"
                data-monitor-pool-member={member.accountId}
                aria-pressed={isSelected}
                onClick={() => setSelected(isSelected ? null : member.accountId)}
                className={cn(
                  "relative flex h-8 min-w-0 cursor-pointer items-center justify-between gap-1 overflow-hidden rounded-[7px] border-[0.5px] px-2 text-start text-[11.5px] leading-4 transition-colors focus-visible:outline-2 focus-visible:outline-focus",
                  isSelected ? "border-focus" : "border-edge",
                )}
                style={depletedTrackStyle()}
                title={`${member.accountName}: ${memberShown}%${memberReset ? ` · ${memberReset}` : ""}`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0"
                  style={{ width: `${Math.max(0, Math.min(100, memberShown))}%`, ...barFillStyle(color, member.remainingPercent) }}
                />
                {pacePos !== null && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-1 z-10 w-[1.5px] rounded-full bg-ink/45"
                    style={{ left: `${pacePos}%` }}
                  />
                )}
                <span className="relative z-10 flex min-w-0 items-center gap-1">
                  <span className="truncate font-medium text-ink">{member.accountName}</span>
                  <span className="shrink-0 tabular-nums text-ink">{memberShown}%</span>
                </span>
                {memberReset && (
                  <span className="relative z-10 hidden shrink-0 rounded-[4px] bg-menu/85 px-1 py-px text-[10px] leading-3.5 tabular-nums text-ink-secondary sm:inline-block">
                    {memberReset}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {activeMember && (
        <div
          data-monitor-member-detail={activeMember.accountId}
          className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] bg-ink/[0.035] px-2.5 py-1.5 text-[12px] leading-4"
        >
          <span className="font-medium text-ink">
            {activeMember.accountName}
            {activeMember.plan ? <span className="ms-1.5 font-normal text-ink-secondary">{activeMember.plan}</span> : null}
          </span>
          <span className="tabular-nums text-ink-secondary">
            {t("planUsage.left", { remaining: String(activeMember.remainingPercent) })}
            {activeMember.resetsAt !== null
              ? ` · ${formatResetPill(activeMember.resetsAt, now)}`
              : ""}
            {activeMember.spendText ? ` · ${activeMember.spendText}` : ""}
          </span>
        </div>
      )}
    </div>
  );
}

function ProviderLimitSection({
  group,
  now,
  display,
}: {
  group: ProviderLimitGroup;
  now: number;
  display: UsageDisplay;
}) {
  return (
    <RowsCard data-monitor-limit-group={group.driver}>
      <div className="flex flex-col gap-2.5 p-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <ProviderMark driverKind={group.driverKind} size={15} className="shrink-0" />
            <span className="truncate text-[13px] font-medium leading-[18px] text-ink">{group.label}</span>
          </div>
          {group.okAccounts > 1 && (
            <span className="shrink-0 text-[11.5px] leading-4 tabular-nums text-ink-tertiary">
              {t("usage.monitor.accountsCount", { count: String(group.okAccounts) })}
            </span>
          )}
        </div>
        {group.windows.map((window) =>
          window.members.length > 1 ? (
            <PooledWindowRow key={window.id} window={window} color={group.color} now={now} display={display} />
          ) : (
            <SingleWindowRow key={window.id} window={window} color={group.color} now={now} display={display} />
          ),
        )}
        {group.errors.map((err) => (
          <div key={err.id} className="flex items-center justify-between gap-2 rounded-[7px] bg-danger/8 px-2.5 py-1.5 text-[12px] leading-4">
            <span className="truncate text-ink">{err.name}</span>
            <span className="text-danger">{err.message}</span>
          </div>
        ))}
      </div>
    </RowsCard>
  );
}

export function UsageMonitorLimits({
  report,
  loading,
  error,
  providerFilter,
  now = Date.now(),
}: {
  report: PlanUsageReport | null;
  loading: boolean;
  error: string | null;
  providerFilter: string | null;
  now?: number;
}) {
  const display = useUsageDisplay();

  if (loading && !report) {
    return (
      <RowsCard>
        <NoteRow>{t("planUsage.loading")}</NoteRow>
      </RowsCard>
    );
  }
  if (error && !report) {
    return (
      <RowsCard>
        <NoteRow tone="danger">{error}</NoteRow>
      </RowsCard>
    );
  }

  const allGroups = buildLimitGroups(report?.providers ?? [], now);
  const groups = providerFilter
    ? allGroups.filter((group) => group.driver === providerFilter || group.driverKind === providerFilter)
    : allGroups;

  if (!groups.length) {
    return (
      <RowsCard>
        <ArtState data-art-state="monitor-limits" art="coins" title={t("empty.planUsage.title")} className="py-6">
          {t("empty.planUsage.hint")}
        </ArtState>
      </RowsCard>
    );
  }

  return (
    <div data-monitor-limits="" className="flex flex-col gap-4">
      {groups.map((group) => (
        <ProviderLimitSection key={group.driver} group={group} now={now} display={display} />
      ))}
    </div>
  );
}
