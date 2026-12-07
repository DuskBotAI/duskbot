import { useEffect, useState } from "react";
import { Loader2 } from "../../icons";
import { track } from "@/lib/analytics";
import { moveOfferBridge, offerAsk } from "@/lib/cloud-move-offer";
import { bringAppsHere, firstRunBringBridge, useCloudFinds } from "@/lib/cloud-firstrun-bring";
import { myDefaultBot, useViewerEmail } from "@/lib/default-bot";
import { amountLine, type LocalFind } from "@/lib/first-run-import";
import { t } from "@/lib/i18n";
import { useStore } from "@/state/store";
import { FindMark } from "../BringIn";
import { useCloudSendNotice } from "../CloudSendStrip";
import { CloudMoveScene } from "../CloudMoveScene";
import { PixelIcon } from "../ui/PixelIcon";
import { WhatMovesLine } from "../WhatMoves";
import { PRIMARY, QUIET, StepFrame } from "./FunnelSteps";

const COMPUTER = "computer";

/** The computer that set this cloud up has bots the move would carry: its offer's count, or null when it asks nothing. */
function useComputerBots(enabled: boolean): number | null {
  const bridge = enabled ? moveOfferBridge() : undefined;
  const [notice] = useCloudSendNotice(bridge);
  return bridge?.moveOfferAccept && offerAsk(notice) !== null ? notice?.offer?.bots ?? 0 : null;
}

/** The computer that set this cloud up has bots the move would carry, or other AI apps whose things could come along. */
export function useCloudBringOffered(enabled: boolean): boolean {
  const computer = useComputerBots(enabled);
  const finds = useCloudFinds(enabled && Boolean(firstRunBringBridge()));
  const now = enabled && (computer !== null || Boolean(finds?.length));
  // stays a step once offered, so answering it doesn't pull the step out from under the person
  const [offered, setOffered] = useState(now);
  useEffect(() => { if (now) setOffered(true); }, [now]);
  return now || offered;
}

const ROW = "flex min-w-0 cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-start transition-[background-color] duration-150 ease-[ease] motion-reduce:transition-none [@media(hover:hover)]:hover:bg-ink/[0.035]";

function Row({ id, mark, name, line, on, disabled, onToggle }: { id: string; mark: React.ReactNode; name: string; line: string; on: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <li>
      <label data-cloud-bring-row={id} className={ROW}>
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-ink/[0.05]">{mark}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[14px] font-medium leading-5 text-ink">{name}</span>
          {line && <span className="truncate text-[12px] leading-4 text-ink-tertiary">{line}</span>}
        </span>
        <input type="checkbox" data-cloud-bring-pick={id} checked={on} disabled={disabled} onChange={onToggle} className="size-4 shrink-0 cursor-pointer accent-accent" />
      </label>
    </li>
  );
}

/** The first run's bring step on a new cloud: this computer's bots (the same move the computer offers) and every other AI
 * app found here, all chosen. Continue brings the chosen ones and goes on; the move and the bots run on after the step. */
export function CloudBringStep({ onNext }: { onNext: () => void }) {
  const { state, dispatch } = useStore();
  const viewer = useViewerEmail();
  const moveBridge = moveOfferBridge();
  const bringBridge = firstRunBringBridge();
  const computerBots = useComputerBots(true);
  const finds = useCloudFinds(Boolean(bringBridge));
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const computer = computerBots !== null;
  const on = (id: string) => !off.has(id);
  const toggle = (id: string) => setOff((was) => { const next = new Set(was); if (!next.delete(id)) next.add(id); return next; });

  const later = () => {
    track("onboarding_bring", { action: "later", place: "cloud" });
    if (computer) void moveBridge?.moveOfferDismiss?.("prompt").catch(() => {});
    onNext();
  };
  const bring = () => {
    if (busy) return;
    const chosen = (finds ?? []).filter((find) => on(find.id));
    const move = computer && on(COMPUTER);
    if (!chosen.length && !move) { later(); return; }
    setBusy(true); setFailed(false);
    track("onboarding_bring", { action: "move", place: "cloud", apps: chosen.length, computer: move });
    const asked = chosen.length && bringBridge
      ? bringBridge.bring({ ids: chosen.map((find) => find.id), move }).then((result) => {
        const first = myDefaultBot(state.bots, viewer);
        void bringAppsHere(result.apps, { bots: state.bots, dispatch, firstBotId: first?.id ?? null, aboutMe: state.config?.profile?.aboutMe ?? "", team: Boolean(state.config?.team) });
        if (move && !result.moved) throw new Error("the move didn't start");
      })
      : moveBridge?.moveOfferAccept?.("prompt").then(() => {}) ?? Promise.reject(new Error("no move"));
    void asked.then(onNext, () => { setFailed(true); setBusy(false); });
  };

  return (
    <StepFrame title={t("funnel.cloudBring.title")} sub={computer ? t("cloudMoveOffer.ask") : t("bring.sub")}
      footer={<>
        <button type="button" data-primary="" data-funnel-cloud-move="" disabled={busy} aria-busy={busy || undefined} onClick={bring} className={PRIMARY}>
          {busy && <Loader2 size={14} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}{t("funnel.next")}
        </button>
        <button type="button" data-funnel-later="" disabled={busy} onClick={later} className={QUIET}>{t("funnel.skip")}</button>
      </>}>
      <CloudMoveScene progress={0} done={false} className="mb-4 w-full max-w-[380px] rounded-[18px] pt-3" />
      <ul data-cloud-bring-list="" className="m-0 flex w-full max-w-[380px] list-none flex-col gap-0.5 p-0">
        {computer && (
          <Row id={COMPUTER} mark={<PixelIcon name="laptop" size={16} />} name={t("funnel.cloudBring.computer")}
            line={computerBots ? amountLine({ bots: computerBots }) : ""} on={on(COMPUTER)} disabled={busy} onToggle={() => toggle(COMPUTER)} />
        )}
        {(finds ?? []).map((find: LocalFind) => (
          <Row key={find.id} id={find.id} mark={<FindMark find={find} size={16} />} name={find.app} line={amountLine(find.amount, 2)}
            on={on(find.id)} disabled={busy} onToggle={() => toggle(find.id)} />
        ))}
      </ul>
      {finds === null && <p role="status" data-cloud-bring-looking="" className="m-0 mt-2 text-[13px] leading-[18px] text-ink-tertiary">{t("bring.looking")}</p>}
      {computer && <div className="mt-4 w-full max-w-[380px]"><WhatMovesLine /></div>}
      {failed && <p role="alert" className="mt-3 text-[13px] text-danger">{t("cloudMoveOffer.failed")}</p>}
    </StepFrame>
  );
}
