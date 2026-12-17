import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AppWindow, Atom, FileText, Globe, Link2, Lock, Moon, Plus, Search, Sun, Users, X } from "lucide-react";

import { PendingInvites } from "../components/PendingInvites";
import { PeerStack } from "../components/Presence";
import { SHARE_LABEL } from "../components/ShareBadge";
import { VersionRun } from "../components/VersionRun";
import { Button, Dialog, DuskMark, IconButton, Kbd, Menu, cn } from "../components/ui";
import { api } from "../lib/client";
import type { ArtifactFormat, ArtifactListItem, ListTab, ShareLevel } from "../lib/contract";
import { agoShort } from "../lib/format";
import { joinAccepted } from "../lib/invites";
import { navigate } from "../lib/router";
import { BLANKS, STARTERS, type Starter } from "../lib/templates";
import { setThemeChoice, useTheme } from "../lib/theme";
import { toast } from "../lib/toast";
import { usePresence } from "../seams";

const TABS: Array<{ value: ListTab; label: string }> = [
  { value: "all", label: "Recent" },
  { value: "shared", label: "Shared with me" },
  { value: "bots", label: "From bots" },
];

const EMPTY_TAB: Record<ListTab, string> = {
  all: "",
  mine: "Nothing you made yet. Artifacts your bots make for you show up here too.",
  shared: "Nothing shared with you yet. When someone invites you, it shows up here.",
  bots: "No bot has made an artifact yet. Ask one in chat for a page, a doc or a small app.",
};

const KIND_ICON: Record<ArtifactFormat, typeof FileText> = { pm: FileText, html: AppWindow, jsx: Atom };
const SHARE_ICON: Record<ShareLevel, typeof Lock> = { private: Lock, invited: Users, link: Link2, public: Globe };
const SHARE_SAYS: Record<ShareLevel, string> = { private: "Only you", invited: "Shared with people", link: "Anyone with the link", public: "Public" };
const ARRIVE_STAGGER_MS = 30;
const ARRIVE_ROWS = 8;

/** "Nova made it", "You made it", "From Priya Raman": who an artifact comes from, as the person reads it. */
export function madeByLine(a: Pick<ArtifactListItem, "role" | "owner" | "createdBy">): string {
  if (a.role !== "owner") return `From ${a.owner?.name ?? "someone"}`;
  return a.createdBy.kind === "bot" && a.createdBy.botName ? `${a.createdBy.botName} made it` : "You made it";
}

export function KindTile({ format, className }: { format: ArtifactFormat; className?: string }) {
  const Icon = KIND_ICON[format] ?? FileText;
  return (
    <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-ink/[0.05] text-ink-secondary", className)}>
      <Icon size={16} strokeWidth={1.75} />
    </span>
  );
}

function rowClass(className?: string) {
  return cn(
    "group flex h-[52px] w-full items-center gap-3 rounded-[10px] px-2.5 text-start outline-none transition-colors duration-(--dur-quick) hover:bg-ink/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
    className,
  );
}

function arrive(index: number, animate: boolean) {
  return animate && index < ARRIVE_ROWS ? { className: "animate-row-in", style: { animationDelay: `${index * ARRIVE_STAGGER_MS}ms` } } : { className: "", style: undefined };
}

function ArtifactRow({ a, index, animate, fresh }: { a: ArtifactListItem; index: number; animate: boolean; fresh?: boolean }) {
  const peers = usePresence(a.id).filter((p) => !p.self);
  const Share = SHARE_ICON[a.share.level] ?? Lock;
  const enter = fresh ? { className: "animate-row-in", style: undefined } : arrive(index, animate);
  return (
    <a
      href={a.url}
      data-card={index}
      data-artifact={a.id}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); navigate(a.url); }}
      className={rowClass(enter.className)}
      style={enter.style}
    >
      <KindTile format={a.format} />
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-[13.5px] font-medium leading-[18px]">{a.title}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-ink-tertiary">
          <span className="truncate">{madeByLine(a)}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 tabular-nums">{agoShort(a.updatedAt)}</span>
        </span>
      </span>
      <PeerStack peers={peers} size={20} />
      <span data-share-badge={a.share.level} role="img" aria-label={SHARE_SAYS[a.share.level]} title={SHARE_LABEL[a.share.level]} className="flex shrink-0 text-ink-tertiary">
        <Share size={13} aria-hidden="true" />
      </span>
      <span className="flex shrink-0 items-center justify-end gap-2 min-[480px]:w-[124px]">
        <VersionRun count={a.head} className="max-[479px]:hidden" />
        <span className="w-7 text-end text-[12px] tabular-nums text-ink-secondary" aria-label={`Version ${a.head}`}>v{a.head}</span>
      </span>
    </a>
  );
}

function SkeletonRow() {
  return (
    <div aria-hidden="true" className="flex h-[52px] items-center gap-3 px-2.5">
      <span className="size-8 rounded-[8px] bg-ink/[0.05]" />
      <span className="flex-1">
        <span className="block h-2.5 w-40 rounded-full bg-ink/[0.06]" />
        <span className="mt-2 block h-2 w-24 rounded-full bg-ink/[0.045]" />
      </span>
      <span className="h-3 w-[90px] rounded-full bg-ink/[0.04] max-[479px]:hidden" />
    </div>
  );
}

function StarterRow({ s, onPick, busy, index }: { s: Starter; onPick: () => void; busy: boolean; index: number }) {
  const enter = arrive(index, true);
  return (
    <button type="button" onClick={onPick} disabled={busy} className={rowClass(cn("disabled:opacity-60", enter.className))} style={enter.style}>
      <KindTile format={s.format} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium leading-[18px]">{s.title}</span>
        <span className="block truncate text-[12px] leading-4 text-ink-tertiary">{s.blurb}</span>
      </span>
      <Plus size={15} aria-hidden="true" className="shrink-0 text-ink-tertiary opacity-0 transition-opacity duration-(--dur-quick) group-hover:opacity-100 group-focus-visible:opacity-100 touch:opacity-100" />
    </button>
  );
}

function Tabs({ value, onChange }: { value: ListTab; onChange: (tab: ListTab) => void }) {
  return (
    <div role="tablist" aria-label="Which artifacts" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "h-7 shrink-0 rounded-full px-2.5 text-[13px] transition-[background-color,color,transform] duration-(--dur-quick) active:scale-[0.96]",
            value === t.value ? "bg-ink/[0.07] font-medium text-ink" : "text-ink-secondary hover:bg-ink/[0.04] hover:text-ink",
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function Quiet({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-14 flex flex-col items-center px-6 text-center animate-list-in">
      <p className="max-w-[360px] text-[13.5px] leading-5 text-ink-secondary">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

export function List() {
  const { theme } = useTheme();
  const [tab, setTab] = useState<ListTab>("all");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ArtifactListItem[] | null>(null);
  const [stale, setStale] = useState(false);
  const [shownKey, setShownKey] = useState("");
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [trashing, setTrashing] = useState<ArtifactListItem | null>(null);
  const [joined, setJoined] = useState<string | null>(null);
  const firstKey = useRef<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    setFailed(false);
    let live = true;
    const key = `${tab}:${query.trim()}`;
    api.list(tab, query.trim())
      .then((r) => { if (!live) return; firstKey.current ??= key; setItems(r.artifacts); setShownKey(key); setStale(false); })
      .catch(() => { if (live) { setFailed(true); setStale(false); } });
    return () => { live = false; };
  }, [tab, query]);
  useEffect(() => {
    const t = setTimeout(load, query ? 160 : 0);
    return () => clearTimeout(t);
  }, [load, query]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); search.current?.focus(); search.current?.select(); }
      else if (e.key === "/" && !typing(e.target)) { e.preventDefault(); search.current?.focus(); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const pickTab = (next: ListTab) => {
    if (next === tab) return;
    setStale(true);
    setTab(next);
  };

  const create = async (input: { title: string; kind: Starter["kind"]; format: Starter["format"]; content: string }) => {
    setCreating(true);
    try {
      const { artifact } = await api.create(input);
      navigate(artifact.url);
    } catch {
      toast("Couldn't make it. Try again.");
      setCreating(false);
    }
  };

  const moveFocus = (e: KeyboardEvent<HTMLDivElement>) => {
    const rows = [...(grid.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      rows[Math.min(rows.length - 1, Math.max(0, at + step))]?.focus();
    } else if ((e.key === "Delete" || e.key === "Backspace") && items?.[at]) {
      e.preventDefault();
      if (items[at].role === "owner") setTrashing(items[at]);
      else toast("Only the owner can move this to trash");
    }
  };

  const confirmTrash = async () => {
    const a = trashing;
    if (!a) return;
    setTrashing(null);
    setItems((list) => list?.filter((x) => x.id !== a.id) ?? null);
    try {
      await api.trash(a.id);
      toast(`Moved “${a.title}” to trash`);
    } catch {
      toast("Couldn't move it to trash");
      load();
    }
  };

  const newItems = [
    { key: "doc", label: "Document", icon: <FileText size={15} aria-hidden="true" />, onSelect: () => void create(BLANKS.doc) },
    { key: "html", label: "Web page (HTML)", icon: <AppWindow size={15} aria-hidden="true" />, onSelect: () => void create(BLANKS.html) },
    { key: "jsx", label: "React app", icon: <Atom size={15} aria-hidden="true" />, onSelect: () => void create(BLANKS.jsx) },
  ];

  const nothingAtAll = items?.length === 0 && tab === "all" && !query.trim();

  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-30 bg-app">
        <div className="mx-auto flex h-14 max-w-[760px] items-center gap-2 px-3 sm:px-4">
          <a href="/" onClick={(e) => { e.preventDefault(); pickTab("all"); setQuery(""); }} className="flex items-center gap-2 rounded-full pe-1 outline-none focus-visible:outline-2 focus-visible:outline-focus">
            <DuskMark size={20} />
            <span className="text-[14.5px] font-medium">Artifacts</span>
          </a>
          <div className="ms-auto flex min-w-0 items-center gap-1">
            <label className="group flex h-8 w-[clamp(112px,30vw,240px)] items-center gap-2 rounded-full bg-ink/[0.05] ps-3 pe-1 transition-colors duration-(--dur-quick) focus-within:bg-ink/[0.07] focus-within:outline-2 focus-within:outline-focus">
              <Search size={14} aria-hidden="true" className="shrink-0 text-ink-tertiary" />
              <span className="sr-only">Search artifacts</span>
              <input
                ref={search}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Escape") { setQuery(""); e.currentTarget.blur(); } }}
                placeholder="Search"
                className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-ink-tertiary [&::-webkit-search-cancel-button]:hidden"
              />
              {query ? (
                <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); search.current?.focus(); }} className="flex size-6 items-center justify-center rounded-full text-ink-tertiary hover:text-ink">
                  <X size={13} aria-hidden="true" />
                </button>
              ) : <span className="hidden pe-0.5 sm:inline-flex"><Kbd>⌘K</Kbd></span>}
            </label>
            <IconButton label={theme === "dark" ? "Use light theme" : "Use dark theme"} onClick={() => setThemeChoice(theme === "dark" ? "light" : "dark")}>
              {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            </IconButton>
            <Menu
              label="New artifact"
              width={208}
              items={newItems}
              trigger={({ ref, toggle, ...aria }) => (
                <Button ref={ref} tone="primary" size="sm" onClick={toggle} disabled={creating} {...aria} className="ps-2.5 max-[359px]:px-2">
                  <Plus size={15} aria-hidden="true" /><span className="max-[359px]:sr-only">New</span>
                </Button>
              )}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[760px] px-3 pb-24 sm:px-4">
        <div className="px-1 pb-2 pt-2"><Tabs value={tab} onChange={pickTab} /></div>
        {tab === "all" && !query.trim() && !failed && (
          <PendingInvites onAccepted={(a) => { setJoined(a.id); setItems((list) => joinAccepted(list, a)); }} />
        )}

        {failed ? (
          <div role="alert">
            <Quiet action={<Button size="sm" onClick={load}>Try again</Button>}>Your artifacts didn't load. Check your connection, then try again.</Quiet>
          </div>
        ) : nothingAtAll ? (
          <section className="mt-6" aria-labelledby="start-heading">
            <h2 id="start-heading" className="px-2.5 text-[15px] font-medium leading-[22px]">Nothing here yet</h2>
            <p className="mt-0.5 max-w-[460px] px-2.5 text-[13px] leading-5 text-ink-secondary">Ask a bot in chat for a page, a doc or a small app and it lands here. Or start from one of these.</p>
            <div className="mt-3 flex flex-col">
              {STARTERS.map((s, i) => <StarterRow key={s.key} s={s} index={i} busy={creating} onPick={() => void create(s)} />)}
            </div>
          </section>
        ) : items?.length === 0 ? (
          <Quiet>{query.trim() ? `No artifacts match “${query.trim()}”` : EMPTY_TAB[tab]}</Quiet>
        ) : (
          <div
            key={shownKey}
            ref={grid}
            onKeyDown={moveFocus}
            aria-busy={items === null || stale}
            className={cn("flex flex-col", stale ? "list-stale" : shownKey !== firstKey.current && "animate-list-in")}
          >
            {items === null ? Array.from({ length: 6 }, (_, i) => <SkeletonRow key={i} />) : items.map((a, i) => <ArtifactRow key={a.id} a={a} index={i} animate={shownKey === firstKey.current} fresh={a.id === joined} />)}
          </div>
        )}
      </main>

      <Dialog open={!!trashing} onClose={() => setTrashing(null)} label="Move to trash" width={380}>
        <div className="rounded-[22px] bg-panel p-1">
          <div className="rounded-[18px] bg-sheet px-5 py-5">
            <h2 className="text-[15px] font-medium leading-[22px]">Move “{trashing?.title}” to trash?</h2>
            <p className="mt-1 text-[13px] leading-5 text-ink-secondary">Its link stops working now. It's deleted for good after 30 days.</p>
          </div>
          <div className="flex justify-end gap-2 px-2 py-2">
            <Button tone="ghost" onClick={() => setTrashing(null)}>Cancel</Button>
            <Button tone="danger" onClick={() => void confirmTrash()}>Move to trash</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
