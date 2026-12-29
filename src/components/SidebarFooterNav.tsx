import { useMemo } from "react";

import { useAppTriggers, type AppTrigger } from "@/lib/app-triggers";
import { automationsFrom, hasUnseenProblemRun, type AutomationKind } from "@/lib/automations";
import { isPassedOnceRoutine, type Routine, type RoutineRun } from "@/lib/routines";
import type { WebhookTrigger } from "@/lib/webhooks";
import { useStore } from "@/state/store";

export interface AutomationNeedingYou {
  kind: AutomationKind;
  id: string;
  botId: string;
}

/** The first automation the account's dot is raised for: an unseen failed run of one the bot panels list (opening it
 * there clears the dot), or an app trigger in trouble. Passed one-time routines are excluded to match `BotRoutines`,
 * which leaves them out even after a missed or failed run so the dot never opens an empty panel. */
export function automationNeedingYou(sources: {
  routines: readonly Routine[];
  webhooks: readonly WebhookTrigger[];
  appTriggers: readonly AppTrigger[];
  runs: readonly RoutineRun[];
  bots: readonly { id: string }[];
  routinesOnly?: boolean;
  now?: number;
}): AutomationNeedingYou | null {
  const now = sources.now ?? Date.now();
  const unseen = automationsFrom({
    routines: sources.routines.filter((routine) => !isPassedOnceRoutine(routine, sources.runs, now)),
    webhooks: sources.routinesOnly ? [] : sources.webhooks,
    appTriggers: sources.appTriggers,
    runs: sources.runs,
    bots: sources.bots,
  }).find((automation) => hasUnseenProblemRun([automation]));
  const trouble = unseen ? null : sources.appTriggers.find((trigger) => trigger.enabled && trigger.problem);
  const found = unseen ?? (trouble ? { kind: "app" as const, id: trouble.id, botId: trouble.botId } : null);
  return found ? { kind: found.kind, id: found.id, botId: found.botId } : null;
}

export function useAutomationNeedingYou(): AutomationNeedingYou | null {
  const { state } = useStore();
  const appTriggers = useAppTriggers();
  const routinesOnly = typeof window !== "undefined" && window.duskDesktop?.remoteClient?.active === true;
  return useMemo(() => automationNeedingYou({
    routines: state.routines,
    webhooks: state.webhooks,
    appTriggers: appTriggers.triggers,
    runs: state.routineRuns,
    bots: state.bots,
    routinesOnly,
  }), [state.routines, state.webhooks, appTriggers.triggers, state.routineRuns, state.bots, routinesOnly]);
}
