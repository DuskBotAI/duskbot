// The paused cloud's screen as it ships, desktop and phone, every state. Query:
// ?kind=ended|payment|trial|hold|offline|member&layout=desktop|phone&native=1&theme=light|dark&lang=de&offline=1
import { createRoot } from "react-dom/client";
import type { HomeView } from "../../electron/home-window.mjs";
import { HomeScreen } from "../components/HomeScreen";
import { loadLocale } from "../lib/i18n";
import type { PausedKind } from "../lib/paused-cloud";
import { applySkin, THEME_SKINS } from "../lib/skins";
import { PausedPlace } from "../mobile/connection/PausedPlace";
import { PlatformContext, webPlatform } from "../mobile/platform";
import "../font-faces.css";
import "../styles.css";
import "../styles/motion.css";
import "../mobile/styles.css";
import "../mobile/mobile.css";

const query = new URLSearchParams(location.search);
const kind = (query.get("kind") ?? "ended") as PausedKind;
const deleteAt = kind === "hold" ? Date.now() + 14 * 86_400_000 : kind === "payment" ? Date.UTC(2026, 11, 31, 9) : Date.UTC(2026, 11, 8, 9);
const view: HomeView = (kind as string) === "offline" ? { screen: "offline" } : (kind as string) === "member" ? { screen: "plan", machine: "payment-problem", name: "Field team", member: true } : kind === "ended" ? { screen: "ended", name: "My Cloud", deleteAt, removable: true, tier: "pro" }
  : { screen: "payment", name: "My Cloud", deleteAt, ...(kind === "trial" || kind === "hold" ? { trial: true as const } : {}), ...(kind === "hold" ? { trialHold: { since: Date.now() } } : {}) };
const bridge = { state: async () => view, onState: () => () => {}, retry: async () => view, signIn: async () => {}, repair: async () => {},
  remove: async () => "failed" as const, buyBack: async () => "opened" };

await loadLocale(query.get("lang") ?? "en");
applySkin(query.get("theme") === "dark" ? THEME_SKINS.dark : THEME_SKINS.light);
const phone = query.get("layout") === "phone";
if (phone) document.documentElement.dataset.mobileApp = "";
createRoot(document.getElementById("root")!).render(phone
  ? <PlatformContext.Provider value={{ ...webPlatform(), native: query.get("native") === "1" }}>
    <div style={{ height: "100dvh" }}><PausedPlace paused={{ kind, deleteAt }} onRetry={() => {}} onRemove={() => {}} onAddPlace={() => {}} /></div>
  </PlatformContext.Provider>
  : <HomeScreen bridge={bridge} manage={async () => { if (query.get("offline") === "1") throw new Error("offline"); }} />);
