// The chat gallery: the real ChatView, against the disposable fixture server, showing one scenario's transcript
// (?scenario=, ?skin=). Served only by scripts/testing/chat-gallery.e2e.test.ts; window.__galleryAudit runs the check.
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ChatView } from "../../src/components/ChatView";
import { DesktopCapabilitiesProvider } from "../../src/components/DesktopCapabilities";
import { StoreProvider, useStore, type Bot } from "../../src/state/store";
import { applySkin, SKINS } from "../../src/lib/skins";
import { setEmailGateDone } from "../../src/lib/analytics";
import { SCENARIOS } from "./chat-gallery/fixtures";
import { liveEvents } from "./chat-gallery/advanced-fixtures";
import { noteTurnEvent } from "../../src/state/turn-status";
import { noteContextEvent } from "../../src/state/thread-context";
import { auditLayout } from "./chat-gallery/layout-audit";
import "../../src/styles.css";
import "../../src/styles/overlays.css";
import "../../src/styles/motion.css";

const params = new URLSearchParams(location.search);
const scenario = SCENARIOS.find((one) => one.id === params.get("scenario")) ?? SCENARIOS[0]!;
const skin = SKINS.find((one) => one.id === params.get("skin"))?.id ?? "grok";
setEmailGateDone("skipped");
applySkin(skin);
Object.assign(window, { __galleryAudit: auditLayout, __galleryScenarios: SCENARIOS.map(({ id, title }) => ({ id, title })) });

/** A running turn, on the bot and on its open thread's task, which is what the chat reads. */
function busyTurn(bot: Bot, turnStartedAt: number): Partial<Bot> {
  return { turnStartedAt, tasks: bot.tasks?.map((task) => task.threadId === bot.threadId ? { ...task, busy: true, activity: "working" as const, turnStartedAt } : task) };
}

function Gallery() {
  const { state } = useStore();
  const base = state.bots.find((one) => one.name === "Pepper") ?? state.bots[0];
  // built once per bot, so a store update never hands the chat new ids (which would remount every row as an arrival)
  // ?churn=1: the same transcript handed over again with new ids a few times, as a reload that re-keys every row would
  const [round, setRound] = useState(0);
  const churn = params.has("churn");
  useEffect(() => {
    if (!churn || round >= 3) return;
    const timer = setTimeout(() => setRound((value) => value + 1), 400);
    return () => clearTimeout(timer);
  }, [churn, round]);
  // ?fresh=1: the transcript is dated from now, so with ?arrive=1 each row lands as a new one in an open chat does
  const all = useMemo(() => {
    const messages = base ? scenario.messages(base.id, base.threadId) : [];
    const now = Date.now();
    return params.has("fresh") ? messages.map((one, index) => ({ ...one, at: now + (index + 1) * 1000 })) : messages;
  }, [base?.id, round]);
  // ?arrive=1: the chat opens on the first rows, then the rest land one by one while it follows, as a live turn's do
  const live = params.has("arrive") || Boolean(scenario.stream);
  const [count, setCount] = useState(live ? 2 : Infinity);
  useEffect(() => {
    if (!live || !all.length || count >= all.length) return;
    const timer = setTimeout(() => setCount((value) => value + 1), scenario.stream ? Number(params.get("arriveMs") ?? 900) : 350);
    return () => clearTimeout(timer);
  }, [live, all.length, count]);
  const streaming = Boolean(scenario.stream) && count < all.length;
  const messages = useMemo(() => all.slice(0, count).map((one, index, shown) =>
    streaming && index === shown.length - 1 && one.tool ? { ...one, tool: { name: one.tool.name, input: one.tool.input } } : one), [all, count, streaming]);
  const busy = (scenario.busy ?? false) || streaming;
  const bot = useMemo(() => base && { ...base, messages, hasMore: false, transcriptLoaded: true, busy,
    ...(busy ? busyTurn(base, messages.findLast((one) => one.role === "user")?.at ?? Date.now()) : {}) }, [base, messages, busy]);
  useEffect(() => {
    if (!scenario.live || !base) return;
    for (const event of liveEvents(base.threadId)) { noteTurnEvent(event); noteContextEvent(event); }
  }, [base?.threadId]);
  const [opened, setOpened] = useState(!scenario.openExchanges);
  useEffect(() => {
    if (opened || !all.length) return;
    const timer = setTimeout(() => {
      for (const chip of document.querySelectorAll<HTMLButtonElement>('[data-peer-exchange] button[aria-expanded="false"]')) chip.click();
      setOpened(true);
    }, 200);
    return () => clearTimeout(timer);
  }, [opened, all.length]);
  if (!bot) return <p data-gallery-waiting="">Waiting for the fixture's bot</p>;
  const done = count >= all.length && (!churn || round >= 3) && opened;
  return <div data-gallery-ready={done ? scenario.id : undefined} className="flex h-dvh flex-col bg-app text-ink"><div className="min-h-0 flex-1"><ChatView bot={bot} /></div></div>;
}

createRoot(document.getElementById("root")!).render(<DesktopCapabilitiesProvider><StoreProvider><Gallery /></StoreProvider></DesktopCapabilitiesProvider>);
