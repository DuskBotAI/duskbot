// Artifacts outside the chat, against a fixture server started with DUSK_ARTIFACTS=1: ?view=pane opens Settings on
// Artifacts, ?view=panel shows the bot panel's Artifacts line beside the Library. ?state=ready|empty|loading|signin|failed
// answers /api/artifacts, ?one=1 lists a single row, ?worst=1 lists worst-case rows, ?phone=1 renders as the phone app, ?skin=. Sample data is invented.
import { useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import type { ChatArtifactCard } from "../../shared/artifacts";
import { ArtifactsSection } from "../../src/components/artifacts/ArtifactsSection";
import type { ListedArtifact } from "../../src/components/artifacts/ArtifactsPane";
import { LibrarySection } from "../../src/components/bot-panel/LibraryTab";
import { DesktopCapabilitiesProvider } from "../../src/components/DesktopCapabilities";
import { PanelSections } from "../../src/components/ListRows";
import { SettingsModal } from "../../src/components/SettingsModal";
import { setEmailGateDone } from "../../src/lib/analytics";
import { initialDesktopCapabilities } from "../../src/lib/desktop";
import { setLocale } from "../../src/lib/i18n";
import { openSettings } from "../../src/lib/open-settings";
import { applySkin, type SkinId } from "../../src/lib/skins";
import { StoreProvider, useStore, type Message } from "../../src/state/store";
import "../../src/font-faces.css";
import "../../src/styles.css";
import "../../src/styles/overlays.css";
import "../../src/styles/motion.css";
import "../../src/styles/desktop-motion.css";

const params = new URLSearchParams(location.search);
const view = params.get("view") ?? "pane";
const state = params.get("state") ?? "ready";
if (params.has("phone")) document.documentElement.dataset.mobileApp = "ios";
else window.duskDesktop = { platform: "darwin", app: { version: "0.2.39", ownPage: true }, getCapabilities: async () => initialDesktopCapabilities() } as unknown as typeof window.duskDesktop;
setLocale("en");
setEmailGateDone("skipped");
applySkin((params.get("skin") ?? "grok") as SkinId);

const MIN = 60_000;
const now = Date.now();
const row = (id: string, title: string, format: ListedArtifact["format"], head: number, ago: number, extra: Partial<ListedArtifact> = {}): ListedArtifact => ({
  id, title, kind: format === "pm" ? "doc" : "app", format, head, role: "owner", state: "active", createdAt: now - ago - 86_400_000, updatedAt: now - ago,
  createdBy: { kind: "bot", botName: "Nova" }, owner: { id: "u_sid", name: "Sid" }, share: { level: "private", linkRole: "view", pinnedVersion: null }, viewCount: 0, ...extra,
} as ListedArtifact);
const READY: ListedArtifact[] = [
  row("aq4launchplan000000001", "Q4 launch plan", "pm", 12, 3 * MIN, { share: { level: "invited", linkRole: "view", pinnedVersion: null } }),
  row("agardenpricing00000001", "Garden plot pricing", "html", 4, 26 * MIN, { createdBy: { kind: "bot", botName: "Quill" }, share: { level: "link", linkRole: "view", pinnedVersion: null } }),
  row("aoffsiteagenda00000001", "Team offsite agenda", "pm", 6, 95 * MIN, { role: "editor", owner: { id: "u_priya", name: "Priya Raman" }, createdBy: { kind: "person" } }),
  row("ahabittracker000000001", "Habit tracker", "jsx", 7, 5 * 60 * MIN, { createdBy: { kind: "person" }, share: { level: "public", linkRole: "view", pinnedVersion: null } }),
  row("aonboardinglist0000001", "Onboarding checklist", "pm", 3, 26 * 60 * MIN, { createdBy: { kind: "bot", botName: "Rivet" } }),
  row("amayanotes00000000001", "Interview notes: Maya R.", "pm", 1, 3 * 1440 * MIN, { createdBy: { kind: "person" } }),
  row("abudgetsplit000000001", "Trip budget splitter", "html", 9, 2 * 1440 * MIN, { role: "viewer", owner: { id: "u_dev", name: "Dev Malhotra" }, createdBy: { kind: "bot", botName: "Juno" }, share: { level: "invited", linkRole: "view", pinnedVersion: null } }),
  row("arecipecards00000001", "Weeknight recipe cards", "jsx", 2, 9 * 1440 * MIN, { createdBy: { kind: "bot", botName: "Nova" }, state: "under_review", share: { level: "public", linkRole: "view", pinnedVersion: null } }),
  row("aflyerdraft000000001", "Street fair flyer", "html", 5, 21 * 1440 * MIN, { createdBy: { kind: "bot", botName: "Quill" }, state: "taken_down", share: { level: "link", linkRole: "view", pinnedVersion: null } }),
];
const WORST: ListedArtifact[] = [
  row("alongtitle00000000001", "Quarterly operating review for the northern region garden cooperative, with every appendix and the 2027 budget", "pm", 214, 2 * MIN,
    { role: "viewer", owner: { id: "u_x", name: "Maximiliana Oyelaran-Featherstonehaugh" }, createdBy: { kind: "person" }, share: { level: "invited", linkRole: "view", pinnedVersion: null } }),
  row("aone000000000000000001", "A", "html", 1, 0),
  row("aarabic00000000000001", "خطة الإطلاق للربع الرابع", "pm", 9, 40 * MIN, { createdBy: { kind: "bot", botName: "Nova" } }),
  ...READY.slice(0, 3),
];

const answer = (): { ok: boolean; reason?: string; artifacts: ListedArtifact[] } | null =>
  state === "ready" ? { ok: true, artifacts: params.has("worst") ? WORST : params.has("one") ? READY.slice(0, 1) : READY }
    : state === "empty" ? { ok: true, artifacts: [] }
      : state === "signin" ? { ok: false, reason: "sign_in", artifacts: [] }
        : state === "failed" ? { ok: false, reason: "unreachable", artifacts: [] }
          : null;
const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (new URL(url, location.href).pathname === "/api/artifacts") {
    const body = answer();
    if (!body) return new Promise(() => {});
    return new Promise((resolve) => setTimeout(() => resolve(new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } })), Number(params.get("delay") ?? 300)));
  }
  return realFetch(input, init);
};

const card = (id: string, title: string, format: ChatArtifactCard["format"], version: number): ChatArtifactCard =>
  ({ id, title, kind: format === "pm" ? "doc" : "app", format, version, url: `https://artifacts.dusk.bot/a/${id}`, change: "updated", share: "private", updatedAt: now });
const PANEL_CARDS = params.has("worst")
  ? [card("alongtitle00000000001", WORST[0]!.title, "pm", 214), card("aone000000000000000001", "A", "html", 1), card("aarabic00000000000001", "خطة الإطلاق للربع الرابع", "pm", 9), card("aq4launchplan000000001", "Q4 launch plan", "pm", 12)]
  : [card("aq4launchplan000000001", "Q4 launch plan", "pm", 12), card("agardenpricing00000001", "Garden plot pricing", "html", 4)];

function Pane() {
  const { state: store, dispatch } = useStore();
  useEffect(() => { dispatch(openSettings("artifacts")); }, [dispatch]);
  return <main data-preview-ready={store.config ? "" : undefined} className="min-h-[100dvh] bg-app"><SettingsModal /></main>;
}

function Panel() {
  const { state: store } = useStore();
  const base = store.bots[0];
  const bot = useMemo(() => base && {
    ...base, transcriptLoaded: true, hasMore: false,
    messages: PANEL_CARDS.map((artifact, index): Message => ({ id: `m${index}`, role: "bot", kind: "text", text: artifact.url, at: now - (PANEL_CARDS.length - index) * 7 * MIN, artifact })),
  }, [base]);
  if (!bot || !store.config) return null;
  return (
    <main data-preview-ready="" className="flex min-h-[100dvh] justify-end bg-app">
      <aside className="w-full max-w-[400px] bg-panel py-3">
        <PanelSections data-panel-tabpanel="advanced">
          <LibrarySection bot={bot} onOpen={() => {}} quietWhenEmpty />
          <ArtifactsSection bot={bot} />
        </PanelSections>
      </aside>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StoreProvider><DesktopCapabilitiesProvider>{view === "panel" ? <Panel /> : <Pane />}</DesktopCapabilitiesProvider></StoreProvider>);
