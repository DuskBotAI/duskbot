import { useEffect, useRef, useState } from "react";
import { AppWindow, Code2, Eye, Flag, Link2, Maximize2, MoreHorizontal } from "lucide-react";

import { CodeView } from "../components/CodeView";
import { ReportDialog } from "../components/ReportDialog";
import { UserContentBanner } from "../components/UserContentBanner";
import { Button, DuskMark, IconButton, Menu, Segmented, buttonClass, cn, type MenuEntry } from "../components/ui";
import { CopyButton, OpenInBrowser, PanelClose, panelBarMenu } from "../components/ViewerBar";
import { errorsForBot } from "../components/ConsoleDrawer";
import { api } from "../lib/client";
import type { ArtifactMeta, ArtifactVersionMeta } from "../lib/contract";
import { absoluteUrl, copyText } from "../lib/copy";
import { countLabel } from "../lib/format";
import { askPanelToFix, openPanelWindow, panelMode, usePanelHash } from "../lib/panel";
import { navigate, signInUrl } from "../lib/router";
import { useSession } from "../lib/session";
import { useTheme } from "../lib/theme";
import { toast } from "../lib/toast";
import { useFrameDialogs } from "../components/FrameDialogs";
import { PreviewWell } from "../components/PreviewWell";
import { DocEditor, type PreviewFrameHandle } from "../seams";
import { GatePage, StatePage, useArtifact } from "./Editor";

type Ready = { state: "ready"; artifact: ArtifactMeta; version: ArtifactVersionMeta | null; content: string };

/** /p/:id, and /a/:id for anyone who can't edit: the artifact with as little around it as possible. */
export function PublicView({ id, preloaded, bare }: { id: string; preloaded?: Ready; bare?: boolean }) {
  const session = useSession();
  const fetched = useArtifact(preloaded ? null : id);
  const load = preloaded ?? fetched.load;
  const signedIn = session.state === "ready" && !!session.account;
  if (load.state !== "ready") return <StatePage load={load} onRetry={fetched.reload} signedIn={signedIn} />;
  const gate = GatePage({ artifact: load.artifact });
  if (gate) return gate;
  return <Viewer load={load} signedIn={signedIn} bare={!!bare} />;
}

function usePinnedContent(initial: Ready) {
  const [latest, setLatest] = useState(initial);
  const [pinned, setPinned] = useState<{ n: number; content: string } | null>(null);
  const { v } = usePanelHash();
  const head = latest.artifact.head;
  const id = latest.artifact.id;
  useEffect(() => {
    if (v === null || v <= head) return;
    let live = true;
    api.get(id).then((r) => { if (live) setLatest({ state: "ready", ...r }); }).catch(() => {});
    return () => { live = false; };
  }, [v, head, id]);
  useEffect(() => {
    if (v === null || v >= head || v === latest.version?.n) { setPinned(null); return; }
    let live = true;
    api.version(id, v).then((r) => { if (live) setPinned({ n: v, content: r.content }); }).catch(() => { if (live) setPinned(null); });
    return () => { live = false; };
  }, [v, head, id, latest.version?.n]);
  return { load: latest, content: pinned?.content ?? latest.content, version: pinned?.n ?? latest.version?.n ?? head };
}

function Viewer({ load: initial, signedIn, bare }: { load: Ready; signedIn: boolean; bare: boolean }) {
  const { theme } = useTheme();
  const { load, content, version } = usePinnedContent(initial);
  const { artifact } = load;
  const owner = artifact.role === "owner";
  const isApp = artifact.kind === "app";
  const [mode, setMode] = useState<"preview" | "code">("preview");
  const [reportOpen, setReportOpen] = useState(false);
  const frame = useRef<PreviewFrameHandle>(null);
  const asks = useFrameDialogs();
  const counted = useRef(false);

  useEffect(() => {
    if (owner || counted.current) return;
    counted.current = true;
    api.view(artifact.id).catch(() => {});
  }, [artifact.id, owner]);

  const copyLink = async () => toast((await copyText(absoluteUrl(artifact.url))) ? "Link copied" : "Couldn't copy. Select the address bar instead.");
  const fullScreen = () => void frame.current?.enterFullscreen().catch(() => toast("Full screen isn't available here"));
  const menu: MenuEntry[] = [
    ...(panelMode ? [...panelBarMenu({ isApp, code: mode === "code", onCode: (on) => setMode(on ? "code" : "preview"), read: () => content }), { key: "window", label: "Open in a window", icon: <AppWindow size={15} />, onSelect: openPanelWindow }] : []),
    ...(isApp && mode === "preview" ? [{ key: "full", label: "Full screen", icon: <Maximize2 size={15} />, onSelect: fullScreen }] : []),
    { key: "link", label: "Copy link", icon: <Link2 size={15} />, onSelect: () => void copyLink() },
    ...(!owner ? ["divider" as const, { key: "report", label: "Report", icon: <Flag size={15} />, onSelect: () => setReportOpen(true) }] : []),
  ];
  const [errors, setErrors] = useState<string[]>([]);
  const fix = () => askPanelToFix(version, errorsForBot(artifact.title, version, errors.map((message) => ({ message, at: 0 }))));

  return (
    <div className="flex h-[100dvh] flex-col">
      <header className={cn("no-print flex shrink-0 items-center gap-2", panelMode ? "h-12 px-2" : "h-14 px-3")}>
        {panelMode ? <PanelClose /> : (
          <a href={signedIn ? "/" : "https://dusk.bot"} onClick={(e) => { if (signedIn) { e.preventDefault(); navigate("/"); } }} aria-label={signedIn ? "Your artifacts" : "dusk bot"} className="rounded-[6px]">
            <DuskMark size={20} />
          </a>
        )}
        <h1 dir="auto" className="min-w-0 flex-1 truncate ps-1 text-[14px] font-medium leading-[18px]">{artifact.title}</h1>
        <div className="flex shrink-0 items-center gap-1">
          {owner && artifact.viewCount > 0 && (
            <span className="inline-flex items-center gap-1 pe-2 text-[12.5px] tabular-nums text-ink-tertiary" title="Views by different people, counted once a day">
              <Eye size={13} aria-hidden="true" />{countLabel(artifact.viewCount, "view")}
            </span>
          )}
          {isApp && !panelMode && <span className="hidden sm:inline-flex"><Segmented label="View" value={mode} onChange={setMode} options={[{ value: "preview", label: "Preview" }, { value: "code", label: "Code" }]} /></span>}
          {isApp && (
            <IconButton label={mode === "code" ? "Show preview" : "Show code"} onClick={() => setMode(mode === "code" ? "preview" : "code")} className="sm:hidden">
              {mode === "code" ? <Eye size={16} aria-hidden="true" /> : <Code2 size={16} aria-hidden="true" />}
            </IconButton>
          )}
          {panelMode ? <OpenInBrowser /> : <CopyButton label={isApp ? "Copy code" : "Copy as Markdown"} read={() => content} />}
          <Menu label="More" items={menu} width={220} trigger={({ ref, toggle, ...aria }) => (
            <IconButton ref={ref} label="More" onClick={toggle} {...aria}><MoreHorizontal size={17} aria-hidden="true" /></IconButton>
          )} />
          {!signedIn && !panelMode && <a href={signInUrl()} className={buttonClass("primary", "sm", "ms-1")}>Sign in</a>}
          {owner && !bare && <a href={`/a/${artifact.id}`} className={buttonClass("quiet", "sm", "ms-1")}>Edit</a>}
        </div>
      </header>
      {!owner && <UserContentBanner author={artifact.owner?.name ?? null} onReport={() => setReportOpen(true)} />}
      <div className="relative min-h-0 flex-1">
        {isApp ? (<div className="size-full overflow-hidden bg-panel">{
          mode === "code"
            ? <CodeView label={`${artifact.title} source`} value={content} language={artifact.format === "jsx" ? "tsx" : "html"} readOnly />
            : <PreviewWell ref={frame} source={content} format={artifact.format === "jsx" ? "jsx" : "html"} title={artifact.title} theme={theme} user={null}
                confirmDownload={asks.confirmDownload} confirmLink={asks.confirmLink} notice={asks.notice}
                onError={(e) => setErrors((list) => [...list.slice(-49), e.message])}
                failAction={panelMode ? <Button tone="primary" size="sm" onClick={fix}>Ask to fix it</Button> : undefined}
                failSecondary={!panelMode} />
        }</div>) : (
          <div className="h-full overflow-y-auto bg-app"><DocEditor id={artifact.id} role={artifact.role} title={artifact.title} /></div>
        )}
      </div>
      {asks.element}
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} id={artifact.id} version={version} />
    </div>
  );
}
