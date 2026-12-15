import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ArtifactMeta, ShareLevel } from "../../../shared/artifacts";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { api } from "@/state/api";
import { useStore } from "@/state/store";
import { AppWindow, Atom, FileText, Globe, Link, Lock, Search, Users } from "../../icons";
import { shortAge } from "../bot-panel/LibraryTab";
import { Card, PanelEmpty, reducedMotion } from "../ListRows";
import { Segmented } from "../ui/Segmented";
import { linkThisServer, openListedArtifact, shareLabel } from "./artifact-data";
import { VersionRun } from "./VersionRun";

/** A row of GET /api/artifacts: the artifact, who last touched it and, for a doc, its first lines. */
export type ListedArtifact = ArtifactMeta & { lastEditedBy?: { name: string; bot?: string }; lines?: string[] };
type Listed = { state: "loading" } | { state: "ready"; artifacts: ListedArtifact[] } | { state: "signin" } | { state: "link" } | { state: "failed" };
type Who = "all" | "you" | "bots" | "shared";
type Kind = "all" | "app" | "doc";

const WHO: ReadonlyArray<{ id: Who; label: () => string }> = [
  { id: "all", label: () => t("artifacts.pane.all") },
  { id: "you", label: () => t("artifacts.pane.byYou") },
  { id: "bots", label: () => t("artifacts.pane.bots") },
  { id: "shared", label: () => t("artifacts.pane.shared") },
];
const KINDS: ReadonlyArray<{ id: Kind; label: () => string }> = [
  { id: "all", label: () => t("artifacts.pane.all") },
  { id: "app", label: () => t("artifacts.pane.apps") },
  { id: "doc", label: () => t("artifacts.pane.docs") },
];

const SHARE_ICON: Record<ShareLevel, typeof Lock> = { private: Lock, invited: Users, link: Link, public: Globe };
const KIND_ICON = { pm: FileText, html: AppWindow, jsx: Atom } as const;
const STATE_KEY = { under_review: "artifacts.pane.underReview", taken_down: "artifacts.pane.takenDown" } as const;
const ROW_STAGGER_MS = 30;
const STAGGERED_ROWS = 8;

export const inTab = (who: Who) => (a: ListedArtifact) =>
  who === "all" ? true : who === "shared" ? a.role !== "owner" : a.role === "owner" && (a.createdBy.kind === "bot") === (who === "bots");

const folded = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();

/** The rows the search and both filters keep, most recently changed first. */
export function shownArtifacts(all: ListedArtifact[], who: Who, kind: Kind, query: string): ListedArtifact[] {
  const words = folded(query).split(/\s+/).filter(Boolean);
  return all
    .filter((a) => inTab(who)(a) && (kind === "all" || a.kind === kind) && words.every((word) => folded(a.title).includes(word)))
    .sort((x, y) => y.updatedAt - x.updatedAt);
}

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
    const failed = (state: "failed" | "signin" | "link", retry = true) => {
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
        if (!answer.ok) return failed(answer.reason === "sign_in" ? "signin" : answer.reason === "link" ? "link" : "failed", answer.reason === "sign_in" || answer.reason === "link" || answer.reason === "unavailable");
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
export function ArtifactRow({ a, index = 0, now = Date.now(), arrive: arriving = true }: { a: ListedArtifact; index?: number; now?: number; arrive?: boolean }) {
  const Share = SHARE_ICON[a.share.level] ?? Lock;
  const arrive = arriving && !reducedMotion() && index < STAGGERED_ROWS;
  const held = a.state === "under_review" || a.state === "taken_down" ? t(STATE_KEY[a.state]) : null;
  return (
    <button
      type="button"
      data-artifact-row={a.id}
      data-artifact-state={held ? a.state : undefined}
      onClick={() => void openListedArtifact(a)}
      className="group flex h-[52px] w-full min-w-0 cursor-pointer items-center gap-3 rounded-[8px] px-2 text-start transition-[background-color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      style={arrive ? { animation: `dusk-card-in var(--dusk-duration-slow) var(--dusk-ease-out) ${index * ROW_STAGGER_MS}ms both` } : undefined}
    >
      <ArtifactKindTile format={a.format} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span dir="auto" className={cn("min-w-0 truncate text-[13px] font-medium leading-[18px]", held ? "text-ink-secondary" : "text-ink")}>{a.title}</span>
          {held && <span data-artifact-held="" className="inline-flex h-[18px] shrink-0 items-center rounded-full bg-ink/[0.05] px-1.5 text-[11px] font-medium leading-4 text-ink-secondary">{held}</span>}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-ink-tertiary">
          <span className="truncate">{madeByLine(a)}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 tabular-nums">{shortAge(a.updatedAt, now)}</span>
        </span>
      </span>
      <span data-artifact-share={a.share.level} className="flex shrink-0 items-center gap-1.5 text-[12px] leading-4 text-ink-tertiary @min-[34rem]:w-[68px]">
        <Share size={13} aria-hidden="true" className="shrink-0" />
        <span className="@max-[34rem]:sr-only">{shareLabel(a.share.level)}</span>
      </span>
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

function Filter<Id extends string>({ label, options, value, counts, onPick, name }: {
  label: string;
  options: ReadonlyArray<{ id: Id; label: () => string }>;
  value: Id;
  counts?: Record<Id, number> | null;
  onPick: (id: Id) => void;
  name: string;
}) {
  return (
    <div role="group" aria-label={label} className="-m-0.5 flex min-w-0 max-w-full items-center gap-1 overflow-x-auto p-0.5 [scrollbar-width:none]">
      {options.map((entry) => (
        <button
          key={entry.id}
          type="button"
          aria-pressed={entry.id === value}
          data-artifacts-filter={`${name}:${entry.id}`}
          onClick={() => onPick(entry.id)}
          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[13px] leading-[18px] text-ink-secondary transition-[background-color,color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.04] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-pressed:bg-ink/[0.07] aria-pressed:font-medium aria-pressed:text-ink"
        >
          {entry.label()}
          {counts !== undefined && <span className={cn("min-w-[1ch] font-normal tabular-nums text-ink/[0.48]", !counts && "invisible")}>{counts?.[entry.id] ?? 0}</span>}
        </button>
      ))}
    </div>
  );
}

/** Settings' Artifacts: everything the person's bots made them, what they made and what was shared with them. */
export function ArtifactsPane() {
  const { dispatch } = useStore();
  const { listed, reload } = useArtifactList();
  const [who, setWho] = useState<Who>("all");
  const [kind, setKind] = useState<Kind>("all");
  const [query, setQuery] = useState("");
  const arrived = useRef(false);
  const all = listed.state === "ready" ? listed.artifacts : null;
  const counts = useMemo(() => all && Object.fromEntries(WHO.map((entry) => [entry.id, shownArtifacts(all, entry.id, kind, query).length])) as Record<Who, number>, [all, kind, query]);
  const rows = useMemo(() => all && shownArtifacts(all, who, kind, query), [all, who, kind, query]);
  useEffect(() => { if (rows) arrived.current = true; }, [rows]);
  const now = Date.now();
  if (listed.state === "signin") {
    return <Notice title={t("artifacts.pane.signInTitle")} body={t("artifacts.pane.signInBody")} action={t("artifacts.pane.signIn")} onAction={() => dispatch({ type: "openCloudAdd", source: "app_settings", signIn: true })} />;
  }
  if (listed.state === "link") {
    const app = Boolean(window.duskDesktop?.artifactsLink);
    return <Notice title={t("artifacts.pane.linkTitle")} body={t(app ? "artifacts.pane.linkBody" : "artifacts.pane.linkBodyBrowser")} action={t(app ? "artifacts.pane.link" : "artifacts.pane.retry")} onAction={() => void linkThisServer().finally(reload)} />;
  }
  if (listed.state === "failed") return <Notice title={t("artifacts.pane.failedTitle")} body={t("artifacts.pane.failedBody")} action={t("artifacts.pane.retry")} onAction={reload} />;
  if (all && all.length === 0) {
    return <PanelEmpty data-panel-empty="artifacts" art="folder" title={t("artifacts.pane.emptyTitle")}>{t("artifacts.pane.emptyBody")}</PanelEmpty>;
  }
  const clear = () => { setWho("all"); setKind("all"); setQuery(""); };
  const trimmed = query.trim();
  const quietEmpty = !trimmed && kind === "all" && (who === "shared" || who === "bots" || who === "you");
  return (
    <div data-settings-block="artifacts" className="flex flex-col gap-3">
      <label className="flex h-8 min-w-0 items-center gap-2 rounded-full bg-ink/[0.04] ps-2.5 pe-3 text-ink-secondary focus-within:ring-2 focus-within:ring-focus">
        <Search size={14} aria-hidden="true" className="shrink-0" />
        <input
          type="search"
          data-artifacts-search=""
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Escape" && query) { event.preventDefault(); setQuery(""); } }}
          aria-label={t("artifacts.pane.search")}
          placeholder={t("artifacts.pane.search")}
          className="h-full min-w-0 flex-1 border-0! bg-transparent p-0 text-[13px] leading-[18px] text-ink outline-none placeholder:text-ink-secondary [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Filter name="who" label={t("artifacts.pane.whoFilter")} options={WHO} value={who} counts={counts} onPick={setWho} />
        <Segmented aria-label={t("artifacts.pane.kindFilter")} data-panel-select="artifacts-kind" options={KINDS.map((entry) => ({ value: entry.id, label: entry.label() }))} value={kind} onChange={setKind} />
      </div>
      <Card>
        <div aria-busy={rows === null} data-artifacts-list={who} className="@container flex min-h-[208px] flex-col">
          {rows === null ? Array.from({ length: 4 }, (_, index) => <RowSkeleton key={index} />)
            : rows.length === 0 ? (
              <div data-artifacts-nomatch="" className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-6 text-center">
                <p className="text-pretty text-[13px] leading-[18px] text-ink-secondary">
                  {quietEmpty ? t(who === "shared" ? "artifacts.pane.emptyShared" : who === "bots" ? "artifacts.pane.emptyBots" : "artifacts.pane.emptyYou")
                    : trimmed ? t("artifacts.pane.noMatch", { query: trimmed }) : t("artifacts.pane.noMatchFilters")}
                </p>
                {!quietEmpty && <button type="button" data-artifacts-clear="" onClick={clear} className="ui-button">{t("artifacts.pane.clearFilters")}</button>}
              </div>
            )
              : rows.map((a, index) => <ArtifactRow key={a.id} a={a} index={index} now={now} arrive={!arrived.current} />)}
        </div>
      </Card>
    </div>
  );
}

function RowSkeleton() {
  return (
    <div aria-hidden="true" className="flex h-[52px] items-center gap-3 px-2">
      <span className="size-8 shrink-0 rounded-[8px] bg-ink/[0.05]" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-3 w-2/5 rounded-full bg-ink/[0.06]" />
        <span className="h-2.5 w-1/4 rounded-full bg-ink/[0.045]" />
      </span>
      <span className="h-2.5 w-12 shrink-0 rounded-full bg-ink/[0.045]" />
      <span className="h-2.5 w-7 shrink-0 rounded-full bg-ink/[0.045]" />
    </div>
  );
}
