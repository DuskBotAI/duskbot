import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BotPanel } from "../../src/components/bot-panel/PanelShell";
import { useBotSettingsDerived } from "../../src/components/bot-settings/useBotSettingsDerived";
import type { Bot } from "../../src/state/store";
import { ComputerPanel } from "../../src/components/ComputerPanel";
import { ComputerLingerHost } from "../../src/components/bot-panel/computer-linger";
import { StoreProvider, useStore } from "../../src/state/store";
import { applySkin, readSkin } from "../../src/lib/skins";
import "../../src/styles.css";

const stats = { status: {} as Record<string, unknown>, screenshots: 0, requests: [] as Array<{ url: string; method: string; status: number }> };
Object.assign(window, { liveComputerFixture: stats });
const originalFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  if (typeof input === "string" && input.includes("/screenshot")) stats.screenshots++;
  return originalFetch(input, init).then(async response => {
    if (typeof input === "string" && /\/computer\?/.test(input)) {
      const body = await response.clone().json();
      stats.status = { configured: body.configured, ready: body.ready, container: body.container };
    }
    if (typeof input === "string" && (input.includes("/computer") || input.includes("/desktop-viewer/"))) stats.requests.push({ url: input, method: init?.method ?? "GET", status: response.status });
    return response;
  });
};

function ComputerTabFixture({ bot }: { bot: Bot }) {
  const derived = useBotSettingsDerived(bot);
  return <BotPanel bot={bot} derived={derived} linkedSection={null} onClose={() => {}} />;
}

function Fixture() {
  const { state, dispatch } = useStore();
  // ?home=cloud: the page acts as a dusk cloud home, where a bot's Computer tab shows its own cloud screen
  const cloudHome = new URLSearchParams(location.search).get("home") === "cloud";
  useEffect(() => { if (cloudHome && state.config && !state.config.cloudHome) dispatch({ type: "configStatus", config: { ...state.config, cloudHome: true } }); }, [cloudHome, state.config, dispatch]);
  const id = new URLSearchParams(location.search).get("bot");
  const bot = state.bots.find(bot => bot.id === id);
  const inline = new URLSearchParams(location.search).has("inline");
  return <>
    {bot ? <div className="mx-auto flex h-screen w-[420px] flex-col">{inline ? <ComputerTabFixture bot={bot} /> : <ComputerPanel bot={bot} />}</div> : <p>Loading fixture</p>}
    <ComputerLingerHost />
  </>;
}

applySkin(readSkin());
createRoot(document.getElementById("root")!).render(<StoreProvider><Fixture /></StoreProvider>);
