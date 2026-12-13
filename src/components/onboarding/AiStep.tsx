// The first run's AI step, a connections screen: the grid of AIs (AiCards), where every AI already signed in on this
// computer is connected the moment the step opens (marked as the person's own, on this computer's server only; nothing
// new is sent anywhere), any other connects in place with one tap, and Continue goes on with what is connected, or on the
// free model when nothing is. More providers or an API key opens every other provider.
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, RefreshCw } from "../../icons";
import { engineReady } from "@/components/EngineLibrary";
import { activeLocale, t } from "@/lib/i18n";
import { api, useStore, type InstanceInfo } from "@/state/store";
import { freeFallback } from "../../../shared/ai-ranking";
import { AiCards, bringBackAi } from "./AiCards";
import { ConnectAiDialog } from "./ConnectAi";
import { aiTileOf, aiTiles, autoConnects, freeModel, type AiTileId } from "./funnel";
import { PRIMARY, QUIET, StepArt, StepFrame, TILE } from "./FunnelSteps";
import { InlineKeyConnect } from "./InlineKeyConnect";
import type { WelcomeAiNow } from "./welcome-ai";
import { cn } from "@/lib/cn";
import { Sparkles, KeyRound } from "../../icons";

export type AiChoice = "connected" | "free" | "later";

/** Marks each AI found here as the person's own, once per step, then reads the list again: from then on it counts as
 * connected everywhere (the new-bot default, Dusk's first chat), exactly as if its card had been tapped. */
function useAutoConnect(instances: readonly InstanceInfo[], failed: readonly string[]) {
  const { refreshInstances } = useStore();
  const asked = useRef(new Set<string>());
  const due = autoConnects(instances, engineReady, failed).filter((instance) => !asked.current.has(instance.instanceId));
  const key = due.map((instance) => instance.instanceId).join(",");
  useEffect(() => {
    if (!key) return;
    const ids = key.split(",");
    for (const id of ids) asked.current.add(id);
    void Promise.allSettled(ids.map((id) => api(`/api/instances/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ chosen: true }), signal: AbortSignal.timeout(10_000) })))
      .then(() => Promise.resolve(refreshInstances?.()).catch(() => {}));
  }, [key, refreshInstances]);
}

/** `onNext` says how the person went on, for the funnel's numbers. `cloud`: the person's dusk cloud is being made
 * meanwhile, which the line says, with the AIs whose sign-in goes along. */
export function AiStep({ tested, cloud = false, computerAis = [], onNext, onPickPlan, planNoticeUrl = null }: { tested: WelcomeAiNow | null; cloud?: boolean;
  /** on a cloud the desktop app set up: the AIs signed in on that computer, by instance id */
  computerAis?: readonly string[]; onNext: (how: AiChoice) => void;
  /** routes to Silas plan (Dodo checkout via apps/dashboard billing) without blocking free fallback */
  onPickPlan?: () => void;
  /** browser fallback billing link shown when Electron cloud bridge is unavailable */
  planNoticeUrl?: string | null }) {
  const { state, refreshInstances } = useStore();
  const [more, setMore] = useState(false);
  const [showInlineKey, setShowInlineKey] = useState(false);
  const [mode, setMode] = useState<"byo" | "plan">("byo");
  const failed = tested?.state === "failed" ? [tested.instance.instanceId] : [];
  useAutoConnect(state.instances, failed);
  const tiles = aiTiles(state.instances, engineReady);
  const connected = tiles.filter((tile) => engineReady(tile.instance) && !failed.includes(tile.instance.instanceId));
  const extraConnected = state.instances.some(
    (inst) => engineReady(inst) && !freeFallback(inst) && !failed.includes(inst.instanceId),
  );
  // a dusk cloud being made brings free models of its own
  const free = cloud ? "ready" : freeOffer(state.instances, state.config?.freeBackupDownloading === true);
  const used = computerTiles(computerAis, state.instances);
  const usedLeft = tiles.filter((tile) => used.includes(tile.id) && !engineReady(tile.instance));
  const carried = useCarriedTiles(cloud && connected.length > 0, connected.map((tile) => tile.instance.instanceId).join(","));
  const staysHere = carried ? connected.filter((tile) => !carried.includes(tile.id)).map((tile) => tile.id) : [];
  const sub = usedLeft.length ? t("funnel.ai.subComputer", { ais: list(usedLeft) })
    : cloud && carried && connected.length ? carriedLine(connected, staysHere)
    : cloud ? t(free ? "funnel.ai.subCloud" : "funnel.ai.subCloudNoFree")
    : connected.length ? t("funnel.ai.connectSubFound", { ais: list(connected) }) : t("funnel.ai.connectSub");
  const hasConnected = connected.length > 0 || extraConnected;
  const goes = hasConnected || free === "ready";
  return (
    <StepFrame art={<StepArt art="plug" />} title={t("funnel.ai.connectTitle")} sub={sub} wide
      footer={<>
        <button type="button" data-primary="" data-funnel-ai-continue="" autoFocus={goes} disabled={!goes}
          onClick={() => onNext(hasConnected ? "connected" : "free")} className={PRIMARY}>{t("funnel.next")}</button>
        {!connected.length && free === "ready" && !cloud && <p data-funnel-free-line="" className="text-center text-[13px] leading-[18px] text-ink-tertiary">{t("funnel.ai.freeUntil")}</p>}
        {!connected.length && free === "downloading" && (
          <p role="status" data-funnel-free-line="" className="flex items-center gap-1.5 text-[13px] leading-[18px] text-ink-tertiary">
            <LoaderCircle size={13} aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" />{t("funnel.ai.freeGettingReady")}
          </p>
        )}
        {!goes && !free && <button type="button" data-funnel-later="" onClick={() => onNext("later")} className={QUIET}>{t("funnel.ai.later")}</button>}
      </>}>
      {!cloud && (
        <div data-funnel-plan-fork="" role="group" aria-label={t("funnel.ai.forkLabel")} className="mb-5 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            data-funnel-plan-choice="subscription"
            aria-pressed={mode === "plan"}
            onClick={() => {
              setMode("plan");
              onPickPlan?.();
            }}
            className={cn(
              TILE,
              "flex flex-col items-start gap-1 rounded-[20px] p-4 text-start",
              mode === "plan" && "bg-ink/[0.08] ring-1 ring-ink/15",
            )}
          >
            <span className="flex items-center gap-2 text-[14px] font-medium leading-5 text-ink">
              <Sparkles size={15} aria-hidden="true" className="shrink-0 text-ink-secondary" />
              {t("funnel.ai.silasPlanTitle")}
            </span>
            <span className="text-[12.5px] leading-[18px] text-ink-secondary">
              {t("funnel.ai.silasPlanSub")}
            </span>
          </button>
          <button
            type="button"
            data-funnel-plan-choice="byo"
            aria-pressed={mode === "byo"}
            onClick={() => setMode("byo")}
            className={cn(
              TILE,
              "flex flex-col items-start gap-1 rounded-[20px] p-4 text-start",
              mode === "byo" && "bg-ink/[0.08] ring-1 ring-ink/15",
            )}
          >
            <span className="flex items-center gap-2 text-[14px] font-medium leading-5 text-ink">
              <KeyRound size={15} aria-hidden="true" className="shrink-0 text-ink-secondary" />
              {t("funnel.ai.byoKeysTitle")}
            </span>
            <span className="text-[12.5px] leading-[18px] text-ink-secondary">
              {t("funnel.ai.byoKeysSub")}
            </span>
          </button>
        </div>
      )}

      {planNoticeUrl && (
        <div
          role="status"
          data-funnel-plan-notice=""
          className="mb-4 flex w-full flex-wrap items-center justify-between gap-2 rounded-[14px] bg-ink/[0.045] px-4 py-2.5 text-start text-[12.5px] leading-[18px] text-ink-secondary"
        >
          <span>
            Silas plan checkout opens in your browser — you can also continue right now with your own keys or the free fallback.
          </span>
          <a
            href={planNoticeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-full bg-ink/[0.08] px-3 py-1 text-[12px] font-medium text-ink no-underline hover:bg-ink/[0.14]"
          >
            Open billing
          </a>
        </div>
      )}

      <AiCards tested={tested} onMore={() => setMore(true)} suggested={used} staysHere={staysHere} foundFirst
        onMissing={(id) => bringBackAi(id, refreshInstances, () => setMore(true))} />

      <div className="mt-2 flex justify-center">
        <button
          type="button"
          data-funnel-inline-key-toggle=""
          aria-expanded={showInlineKey}
          onClick={() => setShowInlineKey((open) => !open)}
          className="min-h-9 rounded-full px-3 text-[13px] leading-[18px] text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
        >
          {t("funnel.ai.inlineKeyTitle")}
        </button>
      </div>

      {showInlineKey && (
        <InlineKeyConnect
          onMore={() => setMore(true)}
          onConnected={() => {
            void Promise.resolve(refreshInstances?.()).catch(() => {});
          }}
        />
      )}

      {tested?.state === "failed" && (
        <div role="alert" data-ai-silent="" className="mt-5 flex flex-col items-center gap-2 text-[13px] leading-5 text-ink">
          <p>{tested.error ?? t("onboarding.engines.noAnswer", { name: tested.instance.displayName })}</p>
          <button type="button" onClick={tested.retry} className="ui-button ui-button-pill ui-button-sm"><RefreshCw size={12} aria-hidden="true" />{t("common.checkAgain")}</button>
        </div>
      )}
      {more && <ConnectAiDialog tested={tested} directory onClose={() => setMore(false)} />}
    </StepFrame>
  );
}

/** Free models as a choice: "ready" to pick, "downloading" while they arrive (shown, not yet pickable), or null when
 * none is coming, so nobody picks free models only to be told to sign in somewhere. */
export function freeOffer(instances: readonly InstanceInfo[], downloading: boolean): "ready" | "downloading" | null {
  if (freeModel(instances, engineReady)) return "ready";
  return downloading ? "downloading" : null;
}

const list = (tiles: readonly { label: string }[]) => new Intl.ListFormat(activeLocale(), { style: "long", type: "conjunction" }).format(tiles.map((tile) => tile.label));

/** On the way to dusk cloud: which of the AIs connected here go along, and which the cloud asks for once more. */
function carriedLine(connected: readonly { id: AiTileId; label: string }[], staysHere: readonly AiTileId[]): string {
  const stay = connected.filter((tile) => staysHere.includes(tile.id));
  if (!stay.length) return t("funnel.ai.subCarry");
  return t(stay.length === connected.length ? "funnel.ai.subCarryNone" : "funnel.ai.subCarrySome", { ais: list(stay) });
}

/** The grid's AIs whose sign-in on this computer goes along to the person's dusk cloud, asked again as `connected`
 * changes; null until known, or where this app can't say. */
function useCarriedTiles(on: boolean, connected: string): AiTileId[] | null {
  const { state } = useStore();
  const [ids, setIds] = useState<string[] | null>(null);
  const bridge = window.duskDesktop?.cloudAccount;
  useEffect(() => {
    if (!on || !bridge?.carriedAis) return;
    let live = true;
    void bridge.carriedAis().then((answer) => { if (live) setIds(answer.instanceIds); }, () => {});
    return () => { live = false; };
  }, [on, connected, bridge]);
  return ids ? computerTiles(ids, state.instances) : null;
}

/** The grid's cards for the AIs signed in on the computer that set this cloud up. */
export function computerTiles(ids: readonly string[], instances: readonly { instanceId: string; driverKind: string }[]): AiTileId[] {
  const tiles = ids.map((id) => aiTileOf(instances.find((instance) => instance.instanceId === id) ?? { instanceId: id, driverKind: "" }));
  return [...new Set(tiles.filter((tile): tile is AiTileId => Boolean(tile)))];
}
