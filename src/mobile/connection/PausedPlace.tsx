import { useEffect, useRef, useState } from "react";
import { accountDashboardUrl } from "@/lib/account-dashboard";
import { t } from "@/lib/i18n";
import { pausedLine, trialHoldWords, type PausedKind } from "@/lib/paused-cloud";
import { TrialHoldHelp } from "@/components/TrialHoldHelp";
import type { MobileConnectionRecord } from "../../../shared/mobile-link";
import { useMobileAccount } from "../account/AccountGate";
import { HEADLINE, LINE, PRIMARY, QUIET, Screen, TONAL } from "../onboarding/parts";
import { usePlatform } from "../platform";
import { savedCloud, type AccountClouds } from "./places";

export type PausedPlaceCloud = { kind: PausedKind; deleteAt: number | null };

/** What the account a saved place belongs to says of it when it is a paused cloud: ended, unpaid, its trial over or paused early. */
export function pausedOf(record: Parameters<typeof savedCloud>[0], lists: readonly AccountClouds[]): PausedPlaceCloud | null {
  const cloud = savedCloud(record, lists);
  if (cloud?.status === "ended") return { kind: "ended", deleteAt: cloud.deleteAfter ?? null };
  if (cloud?.status === "payment_problem") return { kind: cloud.payment?.trialHold ? "hold" : cloud.payment?.trial ? "trial" : "payment", deleteAt: cloud.payment?.fixBy ?? null };
  return null;
}

/** How long the screen waits for the accounts' first answer before it says the place can't be reached. */
export const PAUSED_ASK_MS = 4_000;

/** The place that didn't answer, when one of the accounts signed in on the phone says it is a paused cloud of theirs; null
 * otherwise, and undefined while the first answer for this place is on its way. Asked again on every `attempt`, keeping the
 * last answer meanwhile, so a cloud bought back stops reading paused. */
export function usePausedPlace(record: MobileConnectionRecord | null, attempt = 0): PausedPlaceCloud | null | undefined {
  const account = useMobileAccount();
  const accountIds = (account?.accounts ?? []).map((one) => one.id).join(",");
  const [found, setFound] = useState<{ id: string; paused: PausedPlaceCloud | null } | null>(null);
  const latest = useRef({ record, account });
  latest.current = { record, account };
  const recordId = record?.id ?? null;
  useEffect(() => {
    const { record: place, account: client } = latest.current;
    if (!recordId || !place || !client || !accountIds) return;
    let live = true;
    const late = setTimeout(() => setFound((current) => (current?.id === recordId ? current : { id: recordId, paused: null })), PAUSED_ASK_MS);
    void Promise.all(accountIds.split(",").map((accountId) => client.places(accountId).then(
      (places): AccountClouds[] => (places ? [{ accountId, clouds: places.clouds, teams: places.teams }] : []), (): AccountClouds[] => [])))
      .then((lists) => { if (live) setFound({ id: recordId, paused: pausedOf(place, lists.flat()) }); });
    return () => { live = false; clearTimeout(late); };
  }, [recordId, accountIds, attempt]);
  if (!recordId || !accountIds) return null;
  return found?.id === recordId ? found.paused : undefined;
}

/**
 * A saved dusk cloud that is paused, in place of "can't reach" and its endless retries: paused, and until when its bots and
 * chats are kept. The store apps never link to where plans are paid (App Store 3.1.1, Play payments policy), so only the web
 * app has the buy-back button, and the store apps say only how long it is kept. It looks again when the phone comes back to
 * the front, so a cloud paid for meanwhile opens.
 */
export function PausedPlace({ paused, onRetry, onRemove, onAddPlace }: { paused: PausedPlaceCloud; onRetry(): void; onRemove?(): void; onAddPlace?(): void }) {
  const platform = usePlatform();
  useEffect(() => platform.onResume?.(onRetry), [platform, onRetry]);
  const buy = platform.native ? null : () => void accountDashboardUrl().then((url) => platform.openExternal(url));
  const held = paused.kind === "hold" ? trialHoldWords(paused.deleteAt, { plain: platform.native }) : null;
  const label = held ? t("trialHold.start") : paused.kind === "payment" ? t("cloudAccount.updateCard") : paused.kind === "trial" ? t("cloudHome.upgrade") : t("pausedCloud.buyBack");
  return (
    <main data-paused-place={paused.kind} className="dusk-mobile relative flex size-full flex-col overflow-hidden bg-app text-ink">
      <Screen align={held ? "top" : "center"} actions={<>
        {buy && <button type="button" data-paused-buy className={PRIMARY} onClick={buy}>{label}</button>}
        {onAddPlace && <button type="button" className={TONAL} onClick={onAddPlace}>{t("mobile.unreachable.otherPlace")}</button>}
        {onRemove && <button type="button" className={QUIET} onClick={onRemove}>{t("mobile.gone.remove")}</button>}
      </>}>
        {held ? <div className="my-auto">
          <h1 className={`${HEADLINE} text-balance`}><span className="block">{held.title}</span> <span className="block">{held.calm}</span></h1>
          <p className={LINE}>{held.why}</p>
          <p className={LINE}>{held.kept}</p>
          <TrialHoldHelp className="mx-auto mt-6 max-w-[310px] pb-2 text-[15px] leading-[1.5] text-ink-secondary" linkClassName="mobile-press inline-block py-2.5 -my-2.5" />
        </div> : paused.kind !== "hold" && <>
          <h1 className={HEADLINE}>{t("pausedCloud.title")}</h1>
          <p className={LINE}>{pausedLine(paused.kind, paused.deleteAt, { plain: platform.native })}</p>
        </>}
      </Screen>
    </main>
  );
}
