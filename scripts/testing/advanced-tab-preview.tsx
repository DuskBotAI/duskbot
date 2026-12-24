// Settings as the desktop app shows it, opened on ?pane= (advanced by default), against a fixture server. ?skin=.
// Served only by scripts/verify-advanced-tab.ts.
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { DesktopCapabilitiesProvider } from "../../src/components/DesktopCapabilities";
import { SettingsModal } from "../../src/components/SettingsModal";
import { setEmailGateDone } from "../../src/lib/analytics";
import { initialDesktopCapabilities } from "../../src/lib/desktop";
import { setLocale } from "../../src/lib/i18n";
import { openSettings, type SettingsPane } from "../../src/lib/open-settings";
import { applySkin, type SkinId } from "../../src/lib/skins";
import { StoreProvider, useStore } from "../../src/state/store";
import "../../src/font-faces.css";
import "../../src/styles.css";
import "../../src/styles/overlays.css";
import "../../src/styles/motion.css";
import "../../src/styles/desktop-motion.css";

const params = new URLSearchParams(location.search);
setLocale("en");
setEmailGateDone("skipped");
applySkin((params.get("skin") ?? "grok") as SkinId);
window.duskDesktop = { platform: "darwin", app: { version: "0.2.34", ownPage: true }, getCapabilities: async () => initialDesktopCapabilities() } as unknown as typeof window.duskDesktop;

function Preview() {
  const { state, dispatch } = useStore();
  useEffect(() => { dispatch(openSettings((params.get("pane") ?? "advanced") as SettingsPane)); }, [dispatch]);
  return <main data-preview-ready={state.config ? "" : undefined} className="min-h-[100dvh] bg-app"><SettingsModal /></main>;
}
createRoot(document.getElementById("root")!).render(<StoreProvider><DesktopCapabilitiesProvider><Preview /></DesktopCapabilitiesProvider></StoreProvider>);
