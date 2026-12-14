// The artifact flow on the desktop, against a fixture server: the real chat and the real side panel, with the panel's
// page drawn by a frame of the artifacts app (mock mode, ?web=<its origin>) laid where the panel's room is, as main lays
// its view. window.__flow.step() lands the next message: the ask, the made card (the panel opens by itself), a second
// ask and the updated card. ?skin=, ?steps=<n> lands that many at once. Sample data is invented.
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type { ChatArtifactCard } from "../../shared/artifacts";
import type { ArtifactsPanelBridge, ArtifactsPanelEvent } from "../../electron/cloud-account.mjs";
import { DRAWN_CHECK, DRAWN_MAX_MS, PAGE_FADE_IN_MS, PAGE_FADE_OUT_MS } from "../../electron/artifacts-panel-reveal.mjs";
import { ArtifactPanel } from "../../src/components/artifacts/ArtifactPanel";
import { useArtifactPanel } from "../../src/components/artifacts/panel-state";
import { BotSettingsDialog } from "../../src/components/BotSettingsDialog";
import { PanelSlot } from "../../src/components/PanelSlot";
import { ChatView } from "../../src/components/ChatView";
import { DesktopCapabilitiesProvider } from "../../src/components/DesktopCapabilities";
import { setEmailGateDone } from "../../src/lib/analytics";
import { initialDesktopCapabilities } from "../../src/lib/desktop";
import { applySkin, type SkinId } from "../../src/lib/skins";
import { StoreProvider, useStore, type Message } from "../../src/state/store";
import "../../src/font-faces.css";
import "../../src/styles.css";
import "../../src/styles/overlays.css";
import "../../src/styles/motion.css";
import "../../src/styles/desktop-motion.css";

const params = new URLSearchParams(location.search);
const WEB = params.get("web") ?? "http://127.0.0.1:5482";
const ID = "apricingcalc0000000000";
setEmailGateDone("skipped");
applySkin((params.get("skin") ?? "grok") as SkinId);

const listeners = new Set<(event: ArtifactsPanelEvent) => void>();
const tell = (event: ArtifactsPanelEvent) => { for (const listener of listeners) listener(event); };
const frame = document.createElement("iframe");
frame.title = "Artifact";
// as main lays its view: see-through until the artifacts app has drawn the artifact, then faded in over the panel's
// placeholder, and faded out before it goes
Object.assign(frame.style, {
  position: "fixed", border: "0", borderRadius: "14px", zIndex: "40", display: "none", background: "transparent", opacity: "0", filter: "blur(2px)",
  transition: `opacity ${PAGE_FADE_IN_MS}ms ease-in-out, filter ${PAGE_FADE_IN_MS}ms ease-in-out`,
});
frame.setAttribute("data-flow-frame", "");
document.body.append(frame);
let shownId: string | null = null, expectLoad = false, drawn = false, revealed = false, rect: { x: number; y: number; width: number; height: number } | null = null;
let leaving: ReturnType<typeof setTimeout> | null = null, probe: ReturnType<typeof setInterval> | null = null;
/** The drawn check main runs in its view; it needs the recorder's browser to let this page read the frame. */
const frameDrawn = (): boolean => {
  try { return Boolean((frame.contentWindow as (Window & { eval(code: string): unknown }) | null)?.eval(DRAWN_CHECK)); } catch { return false; }
};
const detach = () => { if (leaving) { clearTimeout(leaving); leaving = null; } frame.style.display = "none"; frame.style.opacity = "0"; frame.style.filter = "blur(2px)"; revealed = false; };
const layout = () => {
  if (!shownId || !drawn || !rect || rect.width <= 0) { if (!leaving) detach(); return; }
  if (leaving) { clearTimeout(leaving); leaving = null; }
  Object.assign(frame.style, { display: "block", left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  if (revealed) return;
  revealed = true;
  frame.style.transitionDuration = `${PAGE_FADE_IN_MS}ms`;
  requestAnimationFrame(() => requestAnimationFrame(() => { frame.style.opacity = "1"; frame.style.filter = "none"; }));
  tell({ type: "shown", id: shownId });
};
const watchDrawn = () => {
  if (probe) clearInterval(probe);
  const started = Date.now();
  probe = setInterval(() => {
    if (!frameDrawn() && Date.now() - started < DRAWN_MAX_MS) return;
    clearInterval(probe!);
    probe = null;
    drawn = true;
    layout();
  }, 80);
};
frame.addEventListener("load", () => {
  if (expectLoad) { expectLoad = false; watchDrawn(); return; }
  // the artifacts app went to one of its /__panel/ addresses, which main would have caught; here that is a close. The
  // app's page holds its sandbox frame and that address's page holds none, which is all a frame on another origin shows.
  setTimeout(() => {
    if (!shownId || (frame.contentWindow?.length ?? 0) > 0) return;
    const id = shownId;
    shownId = null;
    detach();
    tell({ type: "closed", id });
  }, 400);
});
const bridge: ArtifactsPanelBridge = {
  async open(id, version, theme) {
    const hash = `#v=${version}&theme=${theme}`;
    const next = `${WEB}/a/${id}?panel=1${hash}`;
    // the same page with another hash is an in-page change, as main's loadURL makes it; a new page loads
    if (shownId !== id || frame.style.display === "none" && !frame.src.startsWith(`${WEB}/a/${id}?`)) expectLoad = true;
    // main compares with the address the page shows, which the artifacts app keeps up to date; a frame on another origin
    // hides its address, so the harness always sends the hash and the app ignores one that changes nothing
    if (expectLoad) { drawn = false; detach(); frame.src = next; } else frame.contentWindow!.location.href = next;
    shownId = id;
    layout();
    await new Promise((resolve) => setTimeout(resolve, 200));
    return { opened: true, panel: true };
  },
  async place(next) { rect = next; layout(); },
  async hide() {
    shownId = null;
    if (!revealed || leaving) { if (!leaving) detach(); return; }
    revealed = false;
    frame.style.transitionDuration = `${PAGE_FADE_OUT_MS}ms`;
    frame.style.opacity = "0";
    frame.style.filter = "blur(2px)";
    leaving = setTimeout(() => { leaving = null; if (!shownId) detach(); else layout(); }, PAGE_FADE_OUT_MS + 20);
  },
  async focus() { frame.focus(); },
  onEvent(callback) { listeners.add(callback); return () => listeners.delete(callback); },
};
// run inside the Electron runner: main's real panel, a WebContentsView over the room
const electronPanel = (window as { __electronPanel?: ArtifactsPanelBridge & { closeLikePage(): Promise<void> } }).__electronPanel;
const panelInUse: ArtifactsPanelBridge = electronPanel ?? bridge;
window.duskDesktop = {
  platform: "darwin", app: { version: "0.2.44", ownPage: true }, getCapabilities: async () => initialDesktopCapabilities(),
  cloudAccount: { artifactsPanel: panelInUse, openPage: async () => ({ opened: true }) },
} as unknown as typeof window.duskDesktop;

const card = (version: number, change: ChatArtifactCard["change"]): ChatArtifactCard =>
  ({ id: ID, title: "Garden plot pricing", kind: "app", format: "html", version, change, url: `${WEB}/a/${ID}`, share: "link", updatedAt: Date.now() });
let n = 0;
const user = (text: string): Message => ({ id: `fu${n++}`, role: "user", kind: "text", text, at: Date.now() });
const made = (text: string, artifact: ChatArtifactCard): Message => ({ id: `fb${n++}`, role: "bot", kind: "text", text, at: Date.now(), turnTerminal: true, artifact });
// ?link=1: the bot's reply carries only a markdown link to an artifact this chat never showed as a card
const LINKED = "alaunchplan00000000000";
const SCRIPT: Array<() => Message> = params.has("link") ? [
  () => user("Compare the two launch plans and give me a prompt I can paste."),
  () => ({ id: `fb${n++}`, role: "bot", kind: "text", text: `Done. [Q4 launch plan](${WEB}/a/${LINKED}#v=3) has both plans side by side.`, at: Date.now(), turnTerminal: true }),
] : [
  () => user("Make a little pricing calculator for the garden plots."),
  () => made("Here it is. Drag the sliders and the yearly price updates.", card(3, "created")),
  () => user("Round the totals to whole dollars."),
  () => made("Done. Totals are whole dollars now.", card(4, "updated")),
];

function Flow() {
  const { state, dispatch } = useStore();
  const base = state.bots.find((one) => one.name === "Pepper") ?? state.bots[0];
  const [messages, setMessages] = useState<Message[]>([]);
  useEffect(() => {
    const step = () => setMessages((now) => (now.length < SCRIPT.length ? [...now, SCRIPT[now.length]!()] : now));
    // what the artifact's own close button does in the panel
    const close = () => {
      if (electronPanel) { void electronPanel.closeLikePage(); return; }
      const id = shownId;
      if (!id) return;
      void bridge.hide();
      tell({ type: "closed", id });
    };
    Object.assign(window, { __flow: { step, close } });
    for (let i = 0; i < Number(params.get("steps") ?? 0); i++) step();
  }, []);
  const bot = useMemo(() => base && { ...base, messages, hasMore: false, transcriptLoaded: true }, [base, messages]);
  // ?side=1: the app's sidebar and the bot's own panel open, as the owner had them
  const side = params.has("side");
  const { holding } = useArtifactPanel();
  useEffect(() => { if (side && base) dispatch({ type: "toggleSettings", open: true, botId: base.id }); }, [side, base?.id]);
  if (!bot) return <p>Waiting for the fixture's bot</p>;
  return (
    <div data-flow-ready="" className="flex h-dvh bg-app text-ink">
      {side && <div data-flow-sidebar="" className="h-full w-[288px] shrink-0 bg-panel" />}
      <div className="min-w-0 flex-1"><ChatView bot={bot} /></div>
      <ArtifactPanel bridge={panelInUse} threadId={bot.threadId} back={{ panel: side && Boolean(state.settingsOpen), inbox: false }} />
      {side && !holding && <PanelSlot open={Boolean(state.settingsOpen)}><BotSettingsDialog bot={bot} /></PanelSlot>}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<DesktopCapabilitiesProvider><StoreProvider><Flow /></StoreProvider></DesktopCapabilitiesProvider>);
