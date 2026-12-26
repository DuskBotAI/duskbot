// A saved place whose dusk cloud's plan ended and was archived (the account lists it ended, with no address), as the phone
// shows it. Query: ?case=own|other|settings&native=1&theme=light|dark
// own: the account in use owns the cloud; other: another account signed in on the phone owns it, the one in use has a
// running cloud; settings: Settings' places with both.
import { createRoot } from "react-dom/client";
import type { MobileConnectionRecord } from "../../shared/mobile-link";
import { applySkin, THEME_SKINS } from "../lib/skins";
import { setLocale } from "../lib/i18n";
import type { AccountPlaces } from "../mobile/account/account-client";
import { parseOwnClouds } from "../mobile/account/account-client";
import { PausedPlace, pausedOf } from "../mobile/connection/PausedPlace";
import { mergePlaces } from "../mobile/connection/places";
import { Unreachable } from "../mobile/connection/Unreachable";
import { PlatformContext, webPlatform } from "../mobile/platform";
import { SettingsSection } from "../mobile/sheets/SettingsRow";
import { PlacesList } from "../mobile/sheets/SettingsSheet";
import { t } from "../lib/i18n";
import "../font-faces.css";
import "../styles.css";
import "../styles/motion.css";
import "../mobile/styles.css";
import "../mobile/mobile.css";

const query = new URLSearchParams(location.search);
const kept = Date.UTC(2027, 0, 19, 9);
const ENDED_A = "https://d0a1b2c3d4e5f6a7b8c9d.dusk.bot";
const ENDED_B = "https://d1a1b2c3d4e5f6a7b8c9e.dusk.bot";
const RUNNING = "https://d2a1b2c3d4e5f6a7b8c9f.dusk.bot";
const ended = (id: string) => ({ id, name: "My Cloud", role: "owner", teamId: null, status: "ended", origin: null, primary: true, deleteAfter: kept });
const places = (clouds: unknown[]): AccountPlaces => ({ clouds: parseOwnClouds(clouds), teams: [], computers: [] });
const ACCOUNTS = {
  own: places([ended("c0a1b2c3d4e5f")]),
  other: places([ended("c1a1b2c3d4e5f")]),
  inUse: places([{ id: "c2a1b2c3d4e5f", name: "Work", role: "owner", teamId: null, status: "ready", origin: RUNNING, primary: true }]),
};
const record = (id: string, origin: string, label: string, account: string): MobileConnectionRecord => ({
  id, environmentId: `env-${id}`, label, transport: "https", origin, via: [{ kind: "https", url: origin }], sessionRef: `token.${id}`,
  capabilities: { chat: true } as MobileConnectionRecord["capabilities"], account: { id: account, email: `${account}@example.test` }, addedAt: 1, lastUsedAt: 1,
});
const own = record("a", ENDED_A, "My Cloud", "acct-own");
const other = record("b", ENDED_B, "My Cloud", "acct-other");
const running = record("c", RUNNING, "Work", "acct-work");

setLocale("en");
applySkin(query.get("theme") === "dark" ? THEME_SKINS.dark : THEME_SKINS.light);
document.documentElement.dataset.mobileApp = "";
const platform = { ...webPlatform(), native: query.get("native") === "1" };
const which = query.get("case") ?? "own";
const noop = () => {};

const SIGNED_IN = [{ accountId: "acct-work", clouds: ACCOUNTS.inUse.clouds }, { accountId: "acct-own", clouds: ACCOUNTS.own.clouds }, { accountId: "acct-other", clouds: ACCOUNTS.other.clouds }];

function Gate({ saved }: { saved: MobileConnectionRecord }) {
  // what usePausedPlace gets: every account signed in on the phone
  const paused = pausedOf(saved, SIGNED_IN);
  if (paused) return <PausedPlace paused={paused} onRetry={noop} onRemove={noop} onAddPlace={noop} />;
  return <Unreachable record={saved} others={[running]} attempts={3} trying={false} onRetry={noop} onSwitch={noop} onRemove={noop} onAddPlace={noop} />;
}

function Settings() {
  const list = mergePlaces({ records: [running, own, other], activeId: "c", connected: true, account: ACCOUNTS.inUse, accountId: "acct-work", others: [{ accountId: "acct-own", places: ACCOUNTS.own }, { accountId: "acct-other", places: ACCOUNTS.other }] });
  return <main className="dusk-mobile size-full overflow-auto bg-app pt-10 text-ink">
    <SettingsSection card title={t("mobile.settings.workspaces")}><PlacesList places={list} expected={3} opening={null} onChoose={noop} onRename={noop} onRemove={noop} /></SettingsSection>
  </main>;
}

createRoot(document.getElementById("root")!).render(
  <PlatformContext.Provider value={platform}>
    <div style={{ height: "100dvh" }}>
      {which === "settings" ? <Settings /> : which === "other" ? <Gate saved={other} /> : <Gate saved={own} />}
    </div>
  </PlatformContext.Provider>,
);
