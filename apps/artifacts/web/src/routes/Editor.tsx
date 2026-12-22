import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppWindow, ArrowLeft, Code2, Copy, Download, Eye, FileDown, Flag, History, Maximize2, Minimize2, MoreHorizontal, RotateCcw, Trash2,
} from "lucide-react";

import { CodeView } from "../components/CodeView";
import { ConsoleDrawer, copyErrorsForBot, errorsForBot, type FrameError } from "../components/ConsoleDrawer";
import { Crossfade } from "../components/Crossfade";
import { Notice } from "../components/Notice";
import { Presence } from "../components/Presence";
import { ReportDialog } from "../components/ReportDialog";
import { ShareDialog } from "../components/ShareDialog";
import { DocPage } from "../components/DocPage";
import { printDocument } from "../components/DocEditor";
import { PreviewWell } from "../components/PreviewWell";
import { Button, Dialog, IconButton, Menu, Segmented, Spinner, buttonClass, cn, usePresenceState, type MenuEntry } from "../components/ui";
import { RollingLabel } from "../components/VersionRun";
import { VersionSwitcher, showsVersions } from "../components/VersionSwitcher";
import { CopyButton, LeaveButton, OpenInBrowser, PanelClose, panelBarMenu } from "../components/ViewerBar";
import { ApiError, type ArtifactWithContent } from "../lib/api";
import { loadFailure, type LoadFailure } from "../lib/load-state";
import { api } from "../lib/client";
import type { ArtifactMeta, ArtifactVersionMeta } from "../lib/contract";
import { lineDiff } from "../lib/diff";
import { countLabel } from "../lib/format";
import { headBehind, pinFor, viewedVersion } from "../lib/follow";
import { frameUser } from "../lib/frame-user";
import { askPanelToFix, openPanelWindow, panelMode, usePanelHash, writePanelVersion } from "../lib/panel";
import { navigate, signInUrl, switchAccountUrl } from "../lib/router";
import { useSession } from "../lib/session";
import { useTheme } from "../lib/theme";
import { toast } from "../lib/toast";
import { useFrameDialogs } from "../components/FrameDialogs";
import { DocEditor, type PreviewFrameHandle } from "../seams";
import { PublicView } from "./PublicView";

type Load =
  | { state: "loading" }
  | { state: LoadFailure }
  | ({ state: "ready" } & ArtifactWithContent);

export function useArtifact(id: string | null) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const fetchIt = useCallback(() => {
    if (!id) return;
    let live = true;
    setLoad({ state: "loading" });
    api.get(id)
      .then((r) => { if (live) setLoad({ state: "ready", ...r }); })
      .catch((e) => { if (live) setLoad({ state: loadFailure(e) }); });
    return () => { live = false; };
  }, [id]);
  useEffect(fetchIt, [fetchIt]);
  return { load, setLoad, reload: fetchIt };
}

export function StatePage({ load, onRetry, signedIn }: { load: Exclude<Load, { state: "ready" }>; onRetry: () => void; signedIn: boolean }) {
  const session = useSession();
  const email = session.state === "ready" ? session.account?.email : undefined;
  if (load.state === "loading") return <EditorSkeleton />;
  if (load.state === "review") return <ReviewNotice />;
  if (load.state === "removed") return <RemovedNotice owner={false} />;
  if (load.state === "failed") return <Notice title="This artifact didn't load" body="Check your connection, then try again." action={<Button tone="primary" onClick={onRetry}>Try again</Button>} />;
  if (load.state === "signin" || (load.state === "missing" && !signedIn)) {
    return <Notice title="Sign in to open this" body="If it was shared with you, sign in with that account to open it." action={<a href={signInUrl()} className={buttonClass("primary")}>Sign in</a>} />;
  }
  if (signedIn && email && !panelMode) {
    return (
      <Notice
        title="This artifact isn't here"
        body={<>You're signed in as <span className="text-ink [overflow-wrap:anywhere]">{email}</span>, and this link doesn't open for that account.</>}
        action={<><a href={switchAccountUrl()} className={buttonClass("primary")}>Use another account</a><Button tone="quiet" onClick={() => navigate("/")}>Go to your artifacts</Button></>}
      />
    );
  }
  return <Notice title="This artifact isn't here" body="It was deleted, or the link is wrong, or it isn't shared with you." action={signedIn || panelMode ? <LeaveButton /> : undefined} />;
}

function RemovedNotice({ owner }: { owner: boolean }) {
  return <Notice title="This artifact was removed" body={owner ? "It broke the dusk bot terms, so nobody can open it. We emailed you the reason." : "It was removed for breaking the dusk bot terms."} />;
}

function ReviewNotice() {
  return <Notice title="This artifact is being reviewed" body="Someone reported it. It's hidden until we've looked at it." />;
}

export function GatePage({ artifact }: { artifact: ArtifactMeta }) {
  if (artifact.state === "taken_down") return <RemovedNotice owner={artifact.role === "owner"} />;
  if (artifact.state === "under_review" && artifact.role !== "owner" && artifact.role !== "editor") return <ReviewNotice />;
  if (artifact.state === "trashed") {
    return <Notice title="This artifact is in the trash" body="Its link doesn't work for anyone else. It's deleted for good 30 days after it was trashed." action={<LeaveButton />} />;
  }
  return null;
}

function EditorSkeleton() {
  return (
    <div aria-busy="true" className="flex h-[100dvh] flex-col">
      <div className={cn("flex items-center gap-3 px-3", panelMode ? "h-12 ps-2" : "h-14")}>
        {panelMode ? <PanelClose /> : <span className="size-8 rounded-full bg-ink/[0.05]" />}
        <span className="h-3 w-40 rounded-full bg-ink/[0.06]" />
        <span className="h-3 w-24 rounded-full bg-ink/[0.04] max-sm:hidden" />
        <span className="ms-auto h-8 w-32 rounded-full bg-ink/[0.05] max-sm:hidden" />
        <span className="h-8 w-16 rounded-full bg-ink/[0.08]" />
      </div>
      <div className={cn("flex-1", !panelMode && "px-3 pb-3")}><div className={cn("size-full bg-panel", !panelMode && "rounded-[14px]")} /></div>
    </div>
  );
}

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/** /a/:id: the editor for its owner and editors, the reading view for everyone else. */
export function ArtifactPage({ id }: { id: string }) {
  const session = useSession();
  const { load, setLoad, reload } = useArtifact(id);
  const signedIn = session.state === "ready" && !!session.account;
  if (load.state !== "ready") return <StatePage load={load} onRetry={reload} signedIn={signedIn} />;
  const gate = GatePage({ artifact: load.artifact });
  if (gate) return gate;
  if (load.artifact.role !== "owner" && load.artifact.role !== "editor") return <PublicView id={id} preloaded={load} />;
  return <Editor key={id} initial={load} onArtifact={(artifact) => setLoad({ ...load, artifact })} />;
}

function TitleField({ value, onSave, readOnly }: { value: string; onSave: (title: string) => void; readOnly?: boolean }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const next = draft.trim().slice(0, 120);
    if (!next) { setDraft(value); return; }
    if (next !== value) onSave(next);
  };
  return (
    <span className="relative inline-grid min-w-0 max-w-[min(360px,30vw)] max-sm:max-w-[42vw]">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 truncate whitespace-pre px-1.5 text-[14.5px] font-medium">{draft || " "}</span>
      <input
        aria-label="Title"
        size={1}
        value={draft}
        readOnly={readOnly}
        maxLength={120}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") { setDraft(value); requestAnimationFrame(() => (e.target as HTMLInputElement).blur()); }
        }}
        className="col-start-1 row-start-1 h-8 w-full min-w-0 truncate rounded-[8px] bg-transparent px-1.5 text-[14.5px] font-medium outline-none transition-colors duration-(--dur-quick) hover:bg-ink/[0.04] focus:bg-ink/[0.06]"
      />
    </span>
  );
}


type Mode = "preview" | "code";

function useWide(min: number) {
  const [wide, setWide] = useState(() => matchMedia(`(min-width: ${min}px)`).matches);
  useEffect(() => {
    const m = matchMedia(`(min-width: ${min}px)`);
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [min]);
  return wide;
}

interface Conflict { theirs: string; head: number; by: string }

function Editor({ initial, onArtifact }: { initial: Extract<Load, { state: "ready" }>; onArtifact: (a: ArtifactMeta) => void }) {
  const session = useSession();
  const { theme } = useTheme();
  const artifact = initial.artifact;
  const isApp = artifact.kind === "app";
  const [headContent, setHeadContent] = useState(initial.content);
  const [draft, setDraft] = useState(initial.content);
  const [versions, setVersions] = useState<ArtifactVersionMeta[]>(initial.version ? [initial.version] : []);
  const hash = usePanelHash();
  const [pinned, setPinned] = useState<number | null>(() => (hash.v === null ? null : pinFor(hash.v, artifact.head)));
  const [oldContent, setOldContent] = useState<{ n: number; content: string } | null>(null);
  const [mode, setMode] = useState<Mode>("preview");
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [historySignal, setHistorySignal] = useState(0);
  const [errors, setErrors] = useState<FrameError[]>([]);
  const [full, setFull] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<PreviewFrameHandle>(null);
  const asks = useFrameDialogs();
  const wide = useWide(1200);
  const phone = !useWide(640);
  const dirty = isApp && draft !== headContent;
  const { viewing, atHead } = viewedVersion(pinned, artifact.head);
  const setViewing = (n: number) => setPinned(pinFor(n, artifact.head));
  useEffect(() => { writePanelVersion(viewing); }, [viewing]);
  const dirtyNow = useRef(dirty);
  dirtyNow.current = dirty;
  const account = session.state === "ready" ? session.account : null;
  const artifactNow = useRef(artifact);
  artifactNow.current = artifact;

  const catchUp = useCallback(() => {
    const known = artifactNow.current;
    api.versions(known.id).then((r) => {
      setVersions(r.versions);
      if (!headBehind(artifactNow.current.head, r.versions)) return;
      if (!isApp) { onArtifact({ ...artifactNow.current, head: r.versions[0]!.n }); return; }
      api.get(known.id).then((latest) => {
        onArtifact(latest.artifact);
        if (!dirtyNow.current) { setHeadContent(latest.content); setDraft(latest.content); }
      }).catch(() => {});
    }).catch(() => {});
  }, [isApp, onArtifact]);
  useEffect(catchUp, [artifact.id]);

  const hashV = useRef(hash.v);
  useEffect(() => {
    if (hash.v === hashV.current) return;
    hashV.current = hash.v;
    if (hash.v !== null && hash.v > artifactNow.current.head) catchUp();
    setPinned(hash.v === null ? null : pinFor(hash.v, artifactNow.current.head));
  }, [hash.v, catchUp]);

  const listedHead = versions[0]?.n ?? 0;
  useEffect(() => {
    if (artifact.head <= listedHead) return;
    let live = true;
    api.versions(artifact.id).then((r) => { if (live) setVersions(r.versions); }).catch(() => {});
    return () => { live = false; };
  }, [artifact.id, artifact.head, listedHead]);

  useEffect(() => {
    if (atHead) { setOldContent(null); return; }
    let live = true;
    api.version(artifact.id, viewing).then((r) => { if (live) setOldContent({ n: viewing, content: r.content }); }).catch(() => { if (live) toast(`Couldn't open v${viewing}`); });
    return () => { live = false; };
  }, [viewing, atHead, artifact.id]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const toggleFull = useCallback(async () => {
    if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return; }
    const enter = frame.current ? frame.current.enterFullscreen() : stage.current?.requestFullscreen?.();
    await enter?.catch(() => toast("Full screen isn't available here"));
  }, []);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement && (document.fullscreenElement === stage.current || !!stage.current?.contains(document.fullscreenElement)));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "f" || e.key === "F") { e.preventDefault(); void toggleFull(); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [toggleFull]);

  const landed = (a: ArtifactMeta, v: ArtifactVersionMeta, content: string) => {
    onArtifact(a);
    setVersions((list) => [v, ...list.filter((x) => x.n !== v.n)]);
    setHeadContent(content);
    setDraft(content);
    setPinned(null);
  };

  const save = async (base = artifact.head, content = draft) => {
    if (saving || (!dirty && content === draft)) return;
    setSaving(true);
    try {
      const r = await api.save(artifact.id, { content, baseVersion: base });
      landed(r.artifact, r.version, content);
      setConflict(null);
      toast(`Saved as v${r.version.n}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "conflict") {
        try {
          const latest = await api.get(artifact.id);
          onArtifact(latest.artifact);
          const head = latest.version;
          if (head) setVersions((list) => [head, ...list.filter((x) => x.n !== head.n)]);
          setHeadContent(latest.content);
          setPinned(null);
          setConflict({ theirs: latest.content, head: latest.artifact.head, by: head ? head.author.bot ?? head.author.name : "Someone" });
        } catch {
          toast("Someone saved first, and their version didn't load. Try saving again.");
        }
      } else {
        toast(e instanceof ApiError && e.code === "too_large" ? "This is over the 2 MB limit for one version" : "Didn't save. Try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const restore = async (n: number) => {
    try {
      const r = await api.restore(artifact.id, n);
      const content = n === viewing && oldContent ? oldContent.content : (await api.get(artifact.id)).content;
      landed(r.artifact, r.version, content);
      toast(`Restored v${n} as v${r.version.n}`);
    } catch {
      toast(`Couldn't restore v${n}`);
    }
  };

  const rename = async (title: string) => {
    const before = artifact;
    onArtifact({ ...artifact, title });
    try { await api.rename(artifact.id, title); } catch { onArtifact(before); toast("Couldn't rename it"); }
  };

  const moveToTrash = async () => {
    try {
      await api.trash(artifact.id);
      toast(`Moved “${artifact.title}” to trash`);
      navigate("/");
    } catch { toast("Couldn't move it to trash"); }
  };
  const [trashAsk, setTrashAsk] = useState(false);

  const duplicate = async () => {
    try {
      const { artifact: copy } = await api.create({ title: `${artifact.title} (copy)`.slice(0, 120), kind: artifact.kind, format: artifact.format, content: headContent });
      navigate(copy.url);
      toast("Made a copy");
    } catch { toast("Couldn't make a copy"); }
  };

  const download = (as: "md" | "docx" | "html") => {
    const a = document.createElement("a");
    a.href = api.exportUrl(artifact.id, as, atHead ? undefined : viewing);
    a.rel = "noopener";
    a.click();
  };

  const owner = artifact.role === "owner";
  const menu: MenuEntry[] = [
    ...(panelMode ? [...panelBarMenu({ isApp, code: mode === "code", onCode: (on) => setMode(on ? "code" : "preview"), read: () => copySource() }), { key: "window", label: "Open in a window", icon: <AppWindow size={15} />, onSelect: openPanelWindow }, "divider" as const] : []),
    ...(isApp
      ? [{ key: "html", label: "Download as HTML", icon: <Download size={15} />, onSelect: () => download("html") }]
      : [
        { key: "pdf", label: "Download as PDF", icon: <FileDown size={15} />, onSelect: () => printDocument() },
        { key: "docx", label: "Download as Word", icon: <Download size={15} />, onSelect: () => download("docx") },
        { key: "md", label: "Download as Markdown", icon: <Download size={15} />, onSelect: () => download("md") },
      ]),
    "divider",
    { key: "dup", label: "Duplicate", icon: <Copy size={15} />, onSelect: () => void duplicate() },
    { key: "history", label: "Version history", icon: <History size={15} />, onSelect: () => setHistorySignal((n) => n + 1) },
    { key: "full", label: full ? "Exit full screen" : "Full screen", hint: "F", icon: <Maximize2 size={15} />, onSelect: () => void toggleFull() },
    ...(!owner ? [{ key: "report", label: "Report", icon: <Flag size={15} />, onSelect: () => setReportOpen(true) }] : []),
    ...(owner ? ["divider" as const, { key: "trash", label: "Move to trash", danger: true, icon: <Trash2 size={15} />, onSelect: () => setTrashAsk(true) }] : []),
  ];

  const shown = atHead ? (isApp ? draft : headContent) : oldContent?.content ?? null;
  const previewSource = atHead && isApp ? draft : shown;
  const user = frameUser(initial.viewer);
  const showCode = isApp && mode === "code";
  const split = showCode && wide && atHead;
  const shared = artifact.share.level === "link" || artifact.share.level === "public";

  const stageKey = atHead ? "head" : `v${viewing}`;
  const stagePending = !atHead && oldContent?.n !== viewing;
  const preview = previewSource === null ? <div className="size-full bg-panel" /> : isApp ? (
    <PreviewWell
      source={previewSource}
      format={artifact.format === "jsx" ? "jsx" : "html"}
      title={artifact.title}
      theme={theme}
      user={user}
      ref={frame}
      onError={(e) => setErrors((list) => [...list.slice(-199), { ...e, at: Date.now() }])}
      confirmDownload={asks.confirmDownload}
      confirmLink={asks.confirmLink}
      notice={asks.notice}
      failAction={panelMode
        ? <Button tone="primary" size="sm" onClick={() => askPanelToFix(viewing, errorsForBot(artifact.title, viewing, errors))}>Ask to fix it</Button>
        : <Button tone="primary" size="sm" onClick={() => void copyErrorsForBot(artifact.title, viewing, errors)}>Copy for your bot</Button>}
      failSecondary={!panelMode}
    />
  ) : atHead ? <div className="h-full overflow-y-auto"><DocEditor id={artifact.id} role={artifact.role} title={artifact.title} /></div> : <div className="h-full overflow-y-auto"><DocPage markdown={shown} /></div>;

  const copySource = async () => {
    if (isApp || !atHead) return shown ?? "";
    try { return (await api.get(artifact.id)).content; } catch { return headContent; }
  };

  return (
    <div className="flex h-[100dvh] flex-col">
      <header className={cn("no-print relative z-30 flex shrink-0 items-center gap-1", panelMode ? "h-12 px-2" : "h-14 px-2 sm:px-3")}>
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {panelMode
            ? <PanelClose />
            : <IconButton label="Back to artifacts" onClick={() => navigate("/")}><ArrowLeft size={17} aria-hidden="true" /></IconButton>}
          <TitleField value={artifact.title} onSave={(t) => void rename(t)} />
          <span aria-hidden="true" className="mx-1 hidden h-4 w-px shrink-0 bg-ink/10 sm:block" />
          {showsVersions(versions.length, panelMode) && <VersionSwitcher versions={versions} head={artifact.head} viewing={viewing} onView={setViewing} onRestore={(n) => void restore(n)} openSignal={historySignal} compact={phone || panelMode} steps={panelMode || !phone} short={panelMode} />}
          {dirty && <span className="hidden shrink-0 ps-1 text-[12.5px] text-ink-tertiary animate-fade-in min-[860px]:inline" aria-live="polite">Unsaved</span>}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5 max-sm:gap-1">
          <Presence id={artifact.id} className="me-1 max-md:hidden" />
          {owner && shared && artifact.viewCount > 0 && (
            <span className="hidden items-center gap-1 pe-1 text-[12.5px] tabular-nums text-ink-tertiary xl:inline-flex" title="Views by different people, counted once a day">
              <Eye size={13} aria-hidden="true" />{countLabel(artifact.viewCount, "view")}
            </span>
          )}
          {isApp && !panelMode && (phone ? (
            <IconButton label={mode === "code" ? "Show preview" : "Show code"} onClick={() => setMode(mode === "code" ? "preview" : "code")}>
              {mode === "code" ? <Eye size={16} aria-hidden="true" /> : <Code2 size={16} aria-hidden="true" />}
            </IconButton>
          ) : (
            <Segmented label="View" value={mode} onChange={setMode} options={[{ value: "preview", label: "Preview" }, { value: "code", label: "Code" }]} />
          ))}
          {dirty && (
            <Button tone="quiet" size="sm" onClick={() => void save()} disabled={saving} aria-busy={saving} title="Save (⌘S)" className="animate-pop-in">
              {saving && <Spinner size={12} />}Save
            </Button>
          )}
          {panelMode ? <OpenInBrowser /> : <CopyButton label={isApp ? "Copy code" : "Copy as Markdown"} read={copySource} />}
          {!panelMode && (
            <IconButton label={full ? "Exit full screen" : "Full screen (F)"} onClick={() => void toggleFull()} className="max-sm:hidden">
              {full ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
            </IconButton>
          )}
          {owner ? (
            <Button tone="primary" size="sm" onClick={() => setShareOpen(true)} className="px-3.5">Share</Button>
          ) : null}
          <Menu label="More" items={menu} width={236} trigger={({ ref, toggle, ...aria }) => (
            <IconButton ref={ref} label="More" onClick={toggle} {...aria}><MoreHorizontal size={17} aria-hidden="true" /></IconButton>
          )} />
        </div>
      </header>

      <div ref={stage} data-stage className={cn("relative min-h-0 flex-1 bg-app", isApp && !full && !panelMode && "px-3 pb-3 max-sm:px-2 max-sm:pb-2")}>
        <Crossfade k={stageKey} pending={stagePending} className={cn("grid size-full overflow-hidden", isApp && !full && "bg-panel", isApp && !full && !panelMode && "rounded-[14px]", split ? "grid-cols-2" : "grid-cols-1")}>
          {showCode && (
            <div className="min-h-0 min-w-0">
              <CodeView
                label={`${artifact.title} source`}
                value={shown ?? ""}
                language={artifact.format === "jsx" ? "tsx" : "html"}
                readOnly={!atHead}
                onChange={setDraft}
                onSave={() => void save()}
              />
            </div>
          )}
          {(!showCode || split) && <div className="relative min-h-0 min-w-0">{preview}</div>}
        </Crossfade>

        <OldVersionBar
          viewing={atHead ? null : viewing}
          canRestore={owner || artifact.role === "editor"}
          onRestore={(n) => void restore(n)}
          onLatest={() => setPinned(null)}
        />

        <ConsoleDrawer errors={errors} title={artifact.title} version={viewing} onClear={() => setErrors([])} onFix={panelMode ? () => askPanelToFix(viewing, errorsForBot(artifact.title, viewing, errors)) : undefined} />
      </div>

      {account && (
        <ShareDialog
          open={shareOpen}
          prefetch={owner}
          onClose={() => setShareOpen(false)}
          artifact={artifact}
          owner={account}
          shareGate={session.state === "ready" ? session.shareGate : null}
          onShareChange={(share) => onArtifact({ ...artifact, share })}
        />
      )}
      {asks.element}
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} id={artifact.id} version={viewing} />
      <ConflictDialog conflict={conflict} mine={draft} onKeepMine={() => conflict && void save(conflict.head, draft)} onDiscard={() => { if (conflict) { setDraft(conflict.theirs); setConflict(null); } }} saving={saving} />
      <Dialog open={trashAsk} onClose={() => setTrashAsk(false)} label="Move to trash" width={380}>
        <div className="rounded-[22px] bg-panel p-1">
          <div className="rounded-[18px] bg-sheet px-5 py-5">
            <h2 className="text-[16px] font-medium leading-6">Move “{artifact.title}” to trash?</h2>
            <p className="mt-1 text-[13.5px] leading-5 text-ink-secondary">Its link stops working now. It's deleted for good after 30 days.</p>
          </div>
          <div className="flex justify-end gap-2 px-2 py-2">
            <Button tone="ghost" onClick={() => setTrashAsk(false)}>Cancel</Button>
            <Button tone="danger" onClick={() => { setTrashAsk(false); void moveToTrash(); }}>Move to trash</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

/** "Viewing v12 · Restore · Back to latest", only while the person has chosen an older version. */
function OldVersionBar({ viewing, canRestore, onRestore, onLatest }: { viewing: number | null; canRestore: boolean; onRestore: (n: number) => void; onLatest: () => void }) {
  const { mounted, leaving } = usePresenceState(viewing !== null, 150);
  const last = useRef(viewing);
  if (viewing !== null) last.current = viewing;
  const n = last.current;
  if (!mounted || n === null) return null;
  return (
    <div className="no-print pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-3">
      <div data-viewing-pill className={cn("pop-surface pointer-events-auto flex items-center gap-1 rounded-full py-1 pe-1 ps-4 text-[13px]", leaving ? "animate-sink-out" : "animate-rise-in")}>
        <span className="inline-flex items-baseline gap-1 pe-1 tabular-nums text-ink-secondary">Viewing <RollingLabel text={`v${n}`} reserve={`v${n}`} className="font-medium text-ink" /></span>
        {canRestore ? (
          <button type="button" onClick={() => onRestore(n)} className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 font-medium transition-[background-color,transform] duration-(--dur-quick) hover:bg-ink/[0.06] active:scale-[0.96]">
            <RotateCcw size={13} aria-hidden="true" />Restore
          </button>
        ) : null}
        <button type="button" onClick={onLatest} className="inline-flex h-7 items-center rounded-full bg-ink px-3 font-medium text-app transition-[background-color,transform] duration-(--dur-quick) hover:bg-ink/[0.885] active:scale-[0.96]">Back to latest</button>
      </div>
    </div>
  );
}

type DiffRow = ReturnType<typeof lineDiff>[number] | { kind: "gap"; count: number };

function withContext(diff: ReturnType<typeof lineDiff>, around: number): DiffRow[] {
  const near = diff.map((_, i) => diff.slice(Math.max(0, i - around), i + around + 1).some((d) => d.kind !== "same"));
  const out: DiffRow[] = [];
  diff.forEach((d, i) => {
    if (near[i]) { out.push(d); return; }
    const last = out[out.length - 1];
    if (last?.kind === "gap") last.count += 1;
    else out.push({ kind: "gap", count: 1 });
  });
  return out;
}

function ConflictDialog({ conflict, mine, onKeepMine, onDiscard, saving }: { conflict: Conflict | null; mine: string; onKeepMine: () => void; onDiscard: () => void; saving: boolean }) {
  const diff = useMemo(() => (conflict ? lineDiff(conflict.theirs, mine) : []), [conflict, mine]);
  const changes = diff.filter((d) => d.kind !== "same").length;
  const rows = useMemo(() => withContext(diff, 2), [diff]);
  return (
    <Dialog open={!!conflict} onClose={onDiscard} label="Someone saved first" width={640}>
      <div className="rounded-[22px] bg-panel p-1">
        <div className="rounded-[18px] bg-sheet px-5 pb-4 pt-5">
          <h2 className="text-[16px] font-medium leading-6">Updated by {conflict?.by}. Review changes</h2>
          <p className="mt-1 text-[13.5px] leading-5 text-ink-secondary">
            {conflict?.by} saved v{conflict?.head} while you were editing. Lines marked + are yours, lines marked − are only in theirs.
          </p>
          <pre data-conflict-diff className="mt-4 max-h-[46dvh] overflow-auto rounded-[12px] bg-ink/[0.04] py-2 font-mono text-[12px] leading-5">
            {rows.map((d, i) => d.kind === "gap" ? (
              <div key={i} className="px-3 py-0.5 font-sans text-[12px] text-ink-tertiary">{countLabel(d.count, "unchanged line")}</div>
            ) : (
              <div key={i} className={cn("px-3", d.kind === "add" && "bg-success/[0.1] text-ink", d.kind === "del" && "bg-danger/[0.08] text-ink-secondary", d.kind === "same" && "text-ink-tertiary")}>
                <span aria-hidden="true" className="inline-block w-4 select-none">{d.kind === "add" ? "+" : d.kind === "del" ? "−" : " "}</span>
                {d.kind === "add" ? <ins className="no-underline">{d.text}</ins> : d.kind === "del" ? <del className="no-underline">{d.text}</del> : d.text}
              </div>
            ))}
          </pre>
          <p className="mt-2 text-[12.5px] tabular-nums text-ink-tertiary">{countLabel(changes, "changed line")}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 px-2 py-2">
          <Button tone="ghost" onClick={onDiscard}>Discard</Button>
          <Button tone="primary" onClick={onKeepMine} disabled={saving} aria-busy={saving}>{saving && <Spinner />}Keep mine as new version</Button>
        </div>
      </div>
    </Dialog>
  );
}
