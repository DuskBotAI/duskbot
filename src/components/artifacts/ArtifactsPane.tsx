import { useCallback, useEffect, useRef, useState } from "react";

import type { ArtifactMeta, ShareLevel } from "../../../shared/artifacts";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { api } from "@/state/api";
import { useStore } from "@/state/store";
import { AppWindow, Atom, FileText, Globe, Link, Lock, Users } from "../../icons";
import { shortAge } from "../bot-panel/LibraryTab";
import { Card, PanelEmpty, reducedMotion } from "../ListRows";
import { openArtifact, shareLabel } from "./artifact-data";
import { VersionRun } from "./VersionRun";

/** A row of GET /api/artifacts: the artifact, who last touched it and, for a doc, its first lines. */
export type ListedArtifact = ArtifactMeta & { lastEditedBy?: { name: string; bot?: string }; lines?: string[] };
type Listed = { state: "loading" } | { state: "ready"; artifacts: ListedArtifact[] } | { state: "signin" } | { state: "failed" };
type Tab = "recent" | "shared" | "bots";

const TABS: ReadonlyArray<{ id: Tab; label: () => string; empty: () => string }> = [
  { id: "recent", label: () => t("artifacts.pane.recent"), empty: () => t("artifacts.pane.emptyRecent") },
  { id: "shared", label: () => t("artifacts.pane.shared"), empty: () => t("artifacts.pane.emptyShared") },
  { id: "bots", label: () => t("artifacts.pane.bots"), empty: () => t("artifacts.pane.emptyBots") },
];

const SHARE_ICON: Record<ShareLevel, typeof Lock> = { private: Lock, invited: Users, link: Link, public: Globe };
const KIND_ICON = { pm: FileText, html: AppWindow, jsx: Atom } as const;
const ROW_STAGGER_MS = 30;
const STAGGERED_ROWS = 8;

export const inTab = (tab: Tab) => (a: ListedArtifact) =>
  tab === "recent" ? true : tab === "shared" ? a.role !== "owner" : a.role === "owner" && a.createdBy.kind === "bot";

/** "Nova made it", "You made it", "From Priya Raman". */
export function madeByLine(a: Pick<ListedArtifact, "role" | "createdBy" | "owner">): string {
  if (a.role !== "owner") return t("artifacts.pane.from", { name: a.owner?.name ?? "" });
  return a.createdBy.kind === "bot" && a.createdBy.botName ? t("artifacts.pane.madeByBot", { name: a.createdBy.botName }) : t("artifacts.pane.madeByYou");
}

/** After a failed load the pane asks again by itself: 2s, 4s, 8s, then up to a minute apart, and at once when the
 * computer is back online. */
export const retryDelay = (failures: number) => Math.min(60_000, 2_000 * 2 ** Math.max(0, failures - 1));

/** The person's artifacts on this computer's dusk sign-in, or why there are none to show. */
export function useArtifactList() {
  const [listed, setListed] = useState<Listed>({ state: "loading" });
  // `fresh`: Try again and the background retries get a new credential too, not only a new request
  const [ask, setAsk] = useState({ n: 0, fresh: false, shown: true });
  const failures = useRef(0);
  useEffect(() => {
    let live = true, timer: ReturnType<typeof setTimeout> | undefined;
    const again = (shown: boolean) => setAsk((current) => ({ n: current.n + 1, fresh: true, shown }));
    const online = () => again(false);
    if (ask.shown) setListed((current) => (current.state === "ready" ? current : { state: "loading" }));
    // only what a retry can fix is asked again: the service or credential being unreachable, and signed out (a sign-in
    // elsewhere in the app then fills the pane without reopening it); a limit or a refusal waits for Try again
    const failed = (state: "failed" | "signin", retry = true) => {
      if (!live) return;
      setListed((current) => (current.state === "ready" && state === "failed" ? current : { state }));
      if (!retry) return;
      failures.current += 1;
      timer = setTimeout(() => again(false), retryDelay(failures.current));
      window.addEventListener("online", online);
    };
    api<{ ok: boolean; reason?: string; artifacts: ListedArtifact[] }>(ask.fresh ? "/api/artifacts?fresh=1" : "/api/artifacts")
      .then((answer) => {
        if (!live) return;
        if (!answer.ok) return failed(answer.reason === "sign_in" ? "signin" : "failed", answer.reason === "sign_in" || answer.reason === "unavailable");
        failures.current = 0;
        setListed({ state: "ready", artifacts: answer.artifacts });
      })
      .catch(() => failed("failed"));
    return () => { live = false; clearTimeout(timer); window.removeEventListener("online", online); };
  }, [ask]);
  const reload = useCallback(() => { failures.current = 0; setAsk((current) => ({ n: current.n + 1, fresh: true, shown: true })); }, []);
  return { listed, reload };
}

export function ArtifactKindTile({ format }: { format: ListedArtifact["format"] }) {
  const Icon = KIND_ICON[format] ?? FileText;
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-ink/[0.05] text-ink-secondary">
      <Icon size={16} aria-hidden="true" />
    </span>
  );
}

/** One artifact: its kind, title, who it is from and when, who can see it, and its run of versions. Opens it in the app. */
export function ArtifactRow({ a, index = 0, now = Date.now() }: { a: ListedArtifact; index?: number; now?: number }) {
  const Share = SHARE_ICON[a.share.level] ?? Lock;
  const arrive = !reducedMotion() && index < STAGGERED_ROWS;
  return (
    <button
      type="button"
      data-artifact-row={a.id}
      onClick={() => void openArtifact(a)}
      className="group flex h-[52px] w-full min-w-0 cursor-pointer items-center gap-3 rounded-[8px] px-2 text-start transition-[background-color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      style={arrive ? { animation: `dusk-card-in var(--dusk-duration-slow) var(--dusk-ease-out) ${index * ROW_STAGGER_MS}ms both` } : undefined}
    >
      <ArtifactKindTile format={a.format} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span dir="auto" className="max-w-full self-start truncate text-[13px] font-medium leading-[18px] text-ink">{a.title}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-ink-tertiary">
          <span className="truncate">{madeByLine(a)}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 tabular-nums">{shortAge(a.updatedAt, now)}</span>
        </span>
      </span>
      <Share size={13} aria-label={shareLabel(a.share.level)} className="shrink-0 text-ink-tertiary" />
      <span className="flex shrink-0 items-center justify-end gap-2 min-[480px]:w-[124px]">
        <VersionRun count={a.head} hover className="max-[479px]:hidden" />
        <span className="w-7 text-end text-[12px] leading-4 tabular-nums text-ink-secondary" aria-label={t("artifacts.pane.versionLabel", { n: a.head })}>v{a.head}</span>
      </span>
    </button>
  );
}

function Notice({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
  return (
    <div data-artifacts-notice="" className="flex flex-col items-start gap-1 rounded-[12px] bg-ink/[0.035] px-4 py-3.5">
      <p className="text-[13px] font-medium leading-[18px] text-ink">{title}</p>
      <p className="text-pretty text-[13px] leading-[18px] text-ink-secondary">{body}</p>
      <button type="button" onClick={onAction} className="ui-button ui-button-primary mt-2">{action}</button>
    </div>
  );
}

/** Settings' Artifacts: everything the person's bots made them, what they made and what was shared with them. */
export function ArtifactsPane() {
  const { dispatch } = useStore();
  const { listed, reload } = useArtifactList();
  const [tab, setTab] = useState<Tab>("recent");
  const now = Date.now();
  if (listed.state === "signin") {
    return <Notice title={t("artifacts.pane.signInTitle")} body={t("artifacts.pane.signInBody")} action={t("artifacts.pane.signIn")} onAction={() => dispatch({ type: "openCloudAdd", source: "app_settings", signIn: true })} />;
  }
  if (listed.state === "failed") return <Notice title={t("artifacts.pane.failedTitle")} body={t("artifacts.pane.failedBody")} action={t("artifacts.pane.retry")} onAction={reload} />;
  const current = TABS.find((entry) => entry.id === tab)!;
  const rows = listed.state === "ready" ? listed.artifacts.filter(inTab(tab)) : null;
  return (
    <div data-settings-block="artifacts" className="flex flex-col gap-3">
      <div role="tablist" aria-label={t("artifacts.pane.tabs")} className="flex gap-1 px-1">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={entry.id === tab}
            data-artifacts-tab={entry.id}
            onClick={() => setTab(entry.id)}
            className={cn(
              "h-7 shrink-0 rounded-full px-2.5 text-[13px] leading-[18px] transition-[background-color,color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              entry.id === tab ? "bg-ink/[0.07] font-medium text-ink" : "text-ink-secondary hover:bg-ink/[0.04] hover:text-ink",
            )}
          >
            {entry.label()}
          </button>
        ))}
      </div>
      {rows === null ? (
        <Card><div aria-busy="true" className="flex flex-col">{Array.from({ length: 4 }, (_, index) => <RowSkeleton key={index} />)}</div></Card>
      ) : rows.length === 0 ? (
        <PanelEmpty data-panel-empty="artifacts">{current.empty()}</PanelEmpty>
      ) : (
        <Card>
          <div key={tab} role="tabpanel" data-artifacts-list={tab} className="flex flex-col">
            {rows.map((a, index) => <ArtifactRow key={a.id} a={a} index={index} now={now} />)}
          </div>
        </Card>
      )}
    </div>
  );
}

function RowSkeleton() {
  return (
    <div aria-hidden="true" className="flex h-[52px] items-center gap-3 px-2">
      <span className="size-8 rounded-[8px] bg-ink/[0.05]" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-3 w-2/5 rounded-full bg-ink/[0.06]" />
        <span className="h-2.5 w-1/4 rounded-full bg-ink/[0.045]" />
      </span>
    </div>
  );
}
