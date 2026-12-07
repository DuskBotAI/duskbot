import { useEffect, useState } from "react";
import type { CloudFind, CloudFirstRunBringBridge } from "../../electron/cloud-firstrun-bring.mjs";
import type { LocaleKey } from "@/locales";
import { api, type Action, type Bot } from "@/state/store";
import { planBotMove } from "./bot-move";
import { bringChosen, localFinds, sourceScore, type LocalFind } from "./first-run-import";
import { t } from "./i18n";

/** The first run's bring bridge, on My Cloud's page in the desktop app only: never in a browser. */
export function firstRunBringBridge(): CloudFirstRunBringBridge | undefined {
  return typeof window !== "undefined" && !window.duskDesktop?.remoteClient?.active ? window.duskDesktop?.cloudFirstRunBring : undefined;
}

export const FINDS_LOOK_MS = 4_000;

/** A find as the step lists it: the app's name, what it holds, and how worth bringing it is. */
export function cloudFindRows(finds: readonly CloudFind[], now = Date.now()): LocalFind[] {
  return finds.map((find) => ({
    id: find.id,
    app: find.app ?? t(`onboarding.import.source.${find.source}` as LocaleKey),
    summary: "",
    amount: find.amount,
    ...(find.source ? { source: find.source } : {}),
    lastUsed: find.lastUsed,
    activeDays: find.activeDays,
    ...sourceScore(find.amount, find.lastUsed, now),
  })).sort((a, b) => Number(b.strong) - Number(a.strong) || b.score - a.score);
}

let looked: Promise<LocalFind[]> | null = null;

/** What this computer holds, looked for once per page: an empty list when nothing is there, main doesn't answer in
 * time, or this is no desktop window. */
export function lookForCloudFinds(bridge = firstRunBringBridge(), ms = FINDS_LOOK_MS): Promise<LocalFind[]> {
  if (!bridge) return Promise.resolve([]);
  looked ??= Promise.race([
    bridge.finds().then((answer) => cloudFindRows(Array.isArray(answer?.finds) ? answer.finds : []), () => []),
    new Promise<LocalFind[]>((resolve) => setTimeout(() => resolve([]), ms)),
  ]);
  return looked;
}
export function forgetCloudFindsForTests() { looked = null; }

/** null while still looking. */
export function useCloudFinds(enabled: boolean): LocalFind[] | null {
  const [finds, setFinds] = useState<LocalFind[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void lookForCloudFinds().then((found) => { if (alive) setFinds(found); });
    return () => { alive = false; };
  }, [enabled]);
  return enabled ? finds : [];
}

/** Adds the chosen apps' bots, as main handed them over, to this cloud: the same move Settings runs, going on while the
 * first run does. */
export async function bringAppsHere(apps: Parameters<typeof planBotMove>[0]["bots"]["apps"], context: {
  bots: readonly Bot[]; dispatch: (action: Action) => void; firstBotId: string | null; aboutMe: string; team: boolean;
}): Promise<void> {
  if (!apps.length) return;
  const servers = await api<{ servers?: Array<{ name: string }> }>("/api/mcp/servers", { timeoutMs: FINDS_LOOK_MS }).then((answer) => answer.servers ?? [], () => []);
  const plan = planBotMove({ bots: { apps }, grok: { files: [], bots: [] } },
    { bots: context.bots, servers: new Set(servers.map((server) => server.name)), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  await bringChosen(localFinds(plan, null), { dispatch: context.dispatch, firstBotId: context.firstBotId, aboutMe: context.aboutMe, team: context.team, memory: false });
}
