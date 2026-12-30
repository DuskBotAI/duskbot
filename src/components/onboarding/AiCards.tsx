// The AIs people already use, as a grid of cards with their own logos. A press starts that AI's connect under the grid
// (connect-flow: getting it ready, its own sign-in in the browser, the code to enter), or shows its setup where it has
// no sign-in (EngineSetup: an API key, a local endpoint). One connect runs at a time: pressing another card cancels the
// running one. A connected AI turns green with a check and can't be pressed again; the window comes back to the front
// when a sign-in finishes. The first run, the Connect an AI dialog and Settings > Models all show this one grid.
import { useEffect, useRef, useState } from "react";
import { Check, Server } from "../../icons";
import { EngineSetupCard } from "@/components/lazy-screens";
import { engineReady } from "@/components/EngineLibrary";
import { CursorMark, PresetProviderMark, ProviderMark } from "@/components/ProviderIcons";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { plainSignIn } from "@/lib/onboarding";
import { api, useStore, type InstanceInfo } from "@/state/store";
import { AI_TILES, aiName, aiTiles, tileMatches, type AiTile, type AiTileId } from "./funnel";
import { TILE } from "./FunnelSteps";
import { connectsInApp, type ConnectInstance } from "./connect-flow";
import { CONNECT_LEAVE_MS, Reveal, StageSwap } from "./ConnectMotion";
import { ConnectPanel, revealIfCovered, useConnectFlow, type ConnectFlowHandle } from "./SignInPill";
import type { WelcomeAiNow } from "./welcome-ai";
import { connectedCards, readConnectedCache, writeConnectedCache } from "./ai-connected-cache";
import { disconnectedAi, useConnectedBefore } from "@/lib/ai-connected-before";

const ready = (instance: InstanceInfo) => engineReady(instance);

function TileMark({ tile, size }: { tile: { id: AiTileId }; size: number }) {
  switch (tile.id) {
    case "chatgpt": return <ProviderMark driverKind="codex" size={size} />;
    case "claude": return <ProviderMark driverKind="claudeAgent" size={size} />;
    case "grok": return <ProviderMark driverKind="grokAgent" size={size} />;
    case "antigravity": return <ProviderMark driverKind="antigravityAgent" size={size} />;
    case "cursor": return <CursorMark size={size} />;
    case "copilot": return <ProviderMark driverKind="copilotAgent" size={size} />;
    case "openrouter": return <PresetProviderMark preset="openrouter" size={size} />;
    case "local": return <Server size={size - 4} strokeWidth={1.5} className="text-ink-secondary" />;
  }
}

const label = (tile: { id: AiTileId; label: string }) => (tile.id === "local" ? t("funnel.ai.local") : tile.label);

/** A card for one of the eight whose AI this server doesn't list (switched off in Settings, an older setup): a tap brings
 * it back and opens its connect, or opens every other provider where it can't. */
function MissingCard({ tile, busy, onPick }: { tile: { id: AiTileId; label: string }; busy: boolean; onPick: () => void }) {
  return (
    <div role="listitem" className="flex">
      <button type="button" data-funnel-ai={tile.id} data-missing="" disabled={busy} aria-busy={busy || undefined} onClick={onPick}
        className={cn(TILE, "relative flex h-[96px] w-full flex-col items-center justify-center gap-2 px-2 disabled:opacity-60")}>
        <span className="grid size-7 place-items-center"><TileMark tile={tile} size={26} /></span>
        <span className="max-w-full truncate text-[13px] leading-[18px] text-ink">{label(tile)}</span>
      </button>
    </div>
  );
}

/** One of the eight cards whose AI this server doesn't list: one switched off in Settings comes back (and its card then
 * connects as usual, installing first where it needs to); anything else opens every other provider, where it can be added. */
export async function bringBackAi(id: AiTileId, refresh: (() => Promise<unknown>) | undefined, openMore: () => void): Promise<void> {
  const hidden = await api<{ instances?: Array<{ instanceId: string; driverKind: string }> }>("/api/instances/hidden", { signal: AbortSignal.timeout(10_000) })
    .catch(() => ({ instances: [] as Array<{ instanceId: string; driverKind: string }> }));
  const entry = hidden.instances?.find((one) => tileMatches(id, one));
  if (!entry) { openMore(); throw new Error("not listed here"); }
  await api(`/api/instances/${encodeURIComponent(entry.instanceId)}`, { method: "PATCH", body: JSON.stringify({ hidden: false }), signal: AbortSignal.timeout(10_000) });
  await Promise.resolve(refresh?.()).catch(() => {});
}

/** A local endpoint or a step finished in Terminal keeps its own words; a website sign-in says the plain line. */
export function setupFor(instance: InstanceInfo) {
  if (instance.access === "custom") return { intent: "inject" as const };
  return plainSignIn(instance)
    ? { intent: "cloud" as const, description: t("onboarding.engines.signInHint", { name: instance.displayName }) }
    : { intent: "cloud" as const };
}

export const inAppConnect = (instance: InstanceInfo) => connectsInApp(instance as unknown as ConnectInstance);
const inApp = inAppConnect;

/** Claude's sign-in takes a paid plan, and only its own page says so, once the browser is open. This says it beside the
 * sign-in the whole way, with the free AI a tap away (`onFree`, left out when that one is connected or not offered). A
 * narrow screen breaks it between its two sentences. */
function PlanNote({ onFree }: { onFree?: () => void }) {
  const [before, after = ""] = t("connect.plan.free", { name: "\u0000" }).split("\u0000");
  return (
    <p data-connect-plan="" className="m-0 text-center text-[13px] leading-[18px] text-ink-secondary">
      <span className="inline-block">{t("connect.plan.paid", { name: "Claude" })}</span>
      {onFree && <> <span className="inline-block">{before}<button type="button" onClick={onFree} className="text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{FREE_AI.label}</button>{after}</span></>}
    </p>
  );
}

const FREE_AI = AI_TILES.find((tile) => tile.id === "antigravity")!;
const SIGNING_IN: ReadonlySet<ConnectFlowHandle["state"]["stage"]> = new Set(["waking", "preparing", "installing", "opening", "waiting", "failed"]);

/** The pressed AI's way in: its connect, stage by stage, or the setup for an AI without a sign-in. "Try another way"
 * after a failure shows that setup too. */
export function AiConnect({ tile, flow, plan }: { tile: AiTile<InstanceInfo>; flow: ConnectFlowHandle; plan?: { onFree?: () => void } }) {
  const [trouble, setTrouble] = useState(false);
  const instance = tile.instance;
  const inAppConnect = !trouble && tile.candidates.some(inApp);
  return (
    <StageSwap stage={inAppConnect ? "connect" : "setup"} className="w-full">
      {inAppConnect
        ? <>
            <Reveal className="pb-3">{plan && SIGNING_IN.has(flow.state.stage) && <PlanNote onFree={plan.onFree} />}</Reveal>
            <ConnectPanel flow={flow} name={aiName(instance)} driverKind={instance.driverKind} onTrouble={() => setTrouble(true)} />
          </>
        : <EngineSetupCard instance={instance} {...setupFor(instance)} className="w-full rounded-2xl border-0 bg-ink/[0.035] p-4 text-start" />}
    </StageSwap>
  );
}

function AiCard({ tile, connected, arrived, picked, suggested, found = false, disconnected = false, onPick, onManage }: { tile: AiTile<InstanceInfo>; connected: boolean; arrived: boolean; picked: boolean; suggested: boolean;
  /** connected here before and not now: it says so, and a press reconnects it */
  disconnected?: boolean;
  /** connected on arrival from what this computer already had: a soft green fill sets it apart */
  found?: boolean; onPick: () => void; onManage?: () => void }) {
  if (connected) {
    const name = t("funnel.ai.connectedName", { name: label(tile) });
    const body = <>
        <span className="grid size-7 place-items-center"><TileMark tile={tile} size={26} /></span>
        <span className="flex max-w-full flex-col items-center">
          <span className="max-w-full truncate text-[13px] leading-[18px] text-ink">{label(tile)}</span>
          <span className={cn("flex items-center gap-1 text-[12px] leading-4 text-success", arrived && "connect-label-in")}>
            <Check size={12} strokeWidth={2.5} aria-hidden="true" className="shrink-0" />{t("funnel.ai.ready")}
          </span>
        </span>
    </>;
    const look = cn("ai-connected relative flex h-[96px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2", found ? "bg-success/[0.08]" : "bg-ink/[0.035]");
    return onManage
      ? <div role="listitem" className="flex">
        <button type="button" data-funnel-ai={tile.id} data-connected="" aria-label={name} onClick={onManage}
          className={cn(look, "w-full transition-colors hover:bg-ink/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", arrived && "place-reveal")}>{body}</button>
      </div>
      : <div data-funnel-ai={tile.id} data-connected="" role="listitem" aria-label={name}
        className={cn(look, arrived && "place-reveal")}>{body}</div>;
  }
  return (
    <div role="listitem" className="flex">
      <button type="button" data-funnel-ai={tile.id} data-disconnected={disconnected ? "" : undefined} aria-pressed={picked} onClick={onPick}
        aria-label={disconnected ? t("model.picker.reconnectName", { name: label(tile) }) : undefined}
        className={cn(TILE, "relative flex h-[96px] w-full flex-col items-center justify-center gap-2 px-2", picked && "bg-ink/[0.08] hover:bg-ink/[0.08]")}>
        <span className="grid size-7 place-items-center"><TileMark tile={tile} size={26} /></span>
        <span className="flex max-w-full flex-col items-center">
          <span className="max-w-full truncate text-[13px] leading-[18px] text-ink">{label(tile)}</span>
          {disconnected
            ? <span className="flex max-w-full items-center gap-1.5 text-[12px] leading-4 text-ink-secondary">
                <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-warning" />
                <span className="truncate">{t("model.picker.disconnectedStatus")}</span>
              </span>
            : suggested && <span data-ai-on-computer="" className="max-w-full truncate text-[12px] leading-4 text-ink-tertiary">{t("funnel.ai.onComputer")}</span>}
        </span>
      </button>
    </div>
  );
}

/** Brings the app back to the front when an AI becomes connected while the grid is open (a sign-in in the browser). */
function useFocusOnConnect(connectedIds: readonly string[]) {
  const seen = useRef<Set<string> | null>(null);
  const key = connectedIds.join(",");
  useEffect(() => {
    const now = new Set(key ? key.split(",") : []);
    const before = seen.current;
    seen.current = now;
    if (before && [...now].some((id) => !before.has(id))) void window.duskDesktop?.focusWindow?.().catch(() => {});
  }, [key]);
}

/** An opened card's first field takes focus at once; once it has grown in, the card is scrolled clear of the pinned
 * Continue (on a phone it opens below the fold). */
function useOpenedCard(panel: { current: HTMLElement | null }, opened: AiTileId | undefined) {
  useEffect(() => {
    const element = panel.current;
    if (!opened || !element) return;
    const FIELD = "input:not([type=hidden]), textarea, select";
    const focusField = () => { const field = element.querySelector<HTMLElement>(FIELD); field?.focus({ preventScroll: true }); return !!field; };
    // a setup card still loading draws its field a little later
    const watch = focusField() ? null : new MutationObserver(() => { if (focusField()) watch?.disconnect(); });
    watch?.observe(element, { childList: true, subtree: true });
    const timer = setTimeout(() => { watch?.disconnect(); revealIfCovered(element); }, CONNECT_LEAVE_MS);
    return () => { clearTimeout(timer); watch?.disconnect(); };
  }, [opened]);
}

/** The AIs that are connected here now, by their card. */
export function connectedAiCards(instances: readonly InstanceInfo[]): AiTileId[] {
  return aiTiles(instances, ready).filter((tile) => ready(tile.instance)).map((tile) => tile.id);
}

/** The grid of popular AIs and, under it, the pressed one's way in. `onMore`: the small link to every other provider and
 * API keys (the model directory). Nothing runs until a card is pressed. `onConnected`: called once when the AI pressed
 * here becomes connected. */
export function AiCards({ onMore, className, onConnected, onManage, suggested = [], foundFirst = false, onMissing }: { tested: WelcomeAiNow | null; onMore?: () => void; className?: string;
  onConnected?: (tile: AiTileId) => void;
  /** makes a connected card a button that opens its AI's accounts */
  onManage?: (instance: InstanceInfo) => void;
  /** cards marked as used on the person's computer */
  suggested?: readonly AiTileId[];
  /** the first run: the cards already connected when the grid opened lead it, tinted (the order holds while it is open) */
  foundFirst?: boolean;
  /** the first run and the Connect an AI dialog: all eight cards always show; one this server doesn't list calls this (it resolves once handled) */
  onMissing?: (tile: AiTileId) => Promise<void> }) {
  const { state, refreshInstances } = useStore();
  const [picked, setPicked] = useState<AiTileId | null>(null);
  const connectedBefore = useConnectedBefore();
  const flow = useConnectFlow();
  const tiles = aiTiles(state.instances, ready, inApp);
  const [cached] = useState(readConnectedCache);
  const { shown, next } = connectedCards(tiles, (tile) => ready(tile.instance), cached);
  const nextKey = [...next].sort().join(",");
  useEffect(() => { writeConnectedCache(new Set(nextKey ? nextKey.split(",") as AiTileId[] : [])); }, [nextKey]);
  useEffect(() => { void Promise.resolve(refreshInstances?.({ cached: true })).catch(() => {}); }, [refreshInstances]);
  // the setup card is its own chunk: fetched with the grid, so an opened card can draw its field in the same frame
  useEffect(() => { void EngineSetupCard.preload().catch(() => {}); }, []);
  // a card drawn connected in the first frame stays still; only one that connects while the grid is open fades in
  const [firstShown] = useState(() => new Set(shown));
  const ordered = foundFirst ? [...tiles.filter((tile) => firstShown.has(tile.id)), ...tiles.filter((tile) => !firstShown.has(tile.id))] : tiles;
  const [restoring, setRestoring] = useState<AiTileId | null>(null);
  const missing = onMissing ? AI_TILES.filter((tile) => !tiles.some((shown) => shown.id === tile.id)) : [];
  // the found cards first (foundFirst), then the rest in the grid's own order, the missing ones in their places
  const rank = (id: AiTileId) => AI_TILES.findIndex((tile) => tile.id === id);
  const lead = ordered.filter((tile) => foundFirst && firstShown.has(tile.id));
  const cards: Array<AiTile<InstanceInfo> | { id: AiTileId; label: string }> = [...lead,
    ...[...ordered.filter((tile) => !lead.includes(tile)), ...missing].sort((x, y) => rank(x.id) - rank(y.id))];
  // a card brought back by its tap opens its connect as soon as the server lists it
  const [wanted, setWanted] = useState<AiTileId | null>(null);
  useEffect(() => {
    const tile = wanted ? tiles.find((one) => one.id === wanted) : undefined;
    if (!tile) return;
    setWanted(null);
    if (!ready(tile.instance)) pick(tile);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, tiles.map((tile) => tile.id).join(",")]);
  const restore = (id: AiTileId) => {
    if (!onMissing || restoring) return;
    setRestoring(id);
    void onMissing(id).then(() => setWanted(id), () => {}).finally(() => setRestoring(null));
  };
  const pick = (tile: AiTile<InstanceInfo>) => {
    flow.cancel();
    if (picked === tile.id) return setPicked(null);
    setPicked(tile.id);
    if (tile.candidates.some(inApp)) flow.start({ tile: tile.id, candidates: tile.candidates.map((candidate) => candidate.instanceId) });
  };
  const chosen = tiles.find((tile) => tile.id === picked && !shown.has(tile.id));
  const hadBefore = (tile: AiTile<InstanceInfo>) => !shown.has(tile.id) && tile.candidates.some((one) => disconnectedAi(one, connectedBefore));
  const freeAi = tiles.find((tile) => tile.id === FREE_AI.id && !shown.has(tile.id) && tile.candidates.some(inApp));
  // someone who had Claude connected here, or uses it on the computer this cloud came from, has the plan
  const needsPlan = chosen?.id === "claude" && !hadBefore(chosen) && !suggested.includes("claude");
  const connectPanel = useRef<HTMLDivElement>(null);
  useOpenedCard(connectPanel, chosen?.id);
  useFocusOnConnect(tiles.filter((tile) => ready(tile.instance)).map((tile) => tile.id));
  const told = useRef(false);
  const pickedReady = Boolean(picked && tiles.some((tile) => tile.id === picked && ready(tile.instance)));
  // a sign-in still confirming has not finished: telling now would close the dialog and cancel it mid-way
  const settled = flow.state.stage === "connected" || flow.state.stage === "idle" || flow.state.stage === "failed";
  useEffect(() => {
    if (told.current || !picked || !settled || !(pickedReady || flow.state.stage === "connected")) return;
    told.current = true;
    onConnected?.(picked);
  }, [picked, pickedReady, settled, flow.state.stage]);

  return (
    <div data-ai-cards="" className={cn("@container flex w-full flex-col items-center", className)}>
      <div role="list" aria-label={t("funnel.ai.title")} className="grid w-full grid-cols-2 gap-2.5 @min-[400px]:grid-cols-4">
        {cards.map((tile) => "instance" in tile ? (
          <AiCard key={tile.id} tile={tile} connected={shown.has(tile.id)} arrived={!firstShown.has(tile.id)} picked={picked === tile.id}
            found={foundFirst && firstShown.has(tile.id)}
            disconnected={hadBefore(tile)}
            suggested={suggested.includes(tile.id)} onPick={() => pick(tile)}
            onManage={onManage && (() => onManage(tile.instance))} />
        ) : <MissingCard key={tile.id} tile={tile} busy={restoring === tile.id} onPick={() => restore(tile.id)} />)}
      </div>
      <Reveal className="pt-5">
        {chosen && (
          <StageSwap stage={chosen.id}>
            <div ref={connectPanel} data-funnel-ai-connect={chosen.id} className="flex w-full flex-col items-center">
              <AiConnect key={chosen.id} tile={chosen} flow={{ ...flow, cancel: () => { flow.cancel(); setPicked(null); } }}
                plan={needsPlan ? { onFree: freeAi && (() => pick(freeAi)) } : undefined} />
            </div>
          </StageSwap>
        )}
      </Reveal>
      {/* while a sign-in runs, nothing else to pick */}
      {onMore && !(chosen && flow.state.stage !== "idle" && flow.state.stage !== "failed") && (
        <button type="button" data-ai-more="" onClick={onMore}
          className="mt-3 min-h-9 rounded-full px-3 text-[13px] leading-[18px] text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none">
          {t("connectAi.more")}
        </button>
      )}
    </div>
  );
}
