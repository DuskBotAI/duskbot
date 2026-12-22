// What a person can do to an automation, the same from the page, its panel and the chat card.
import { useRef, useState } from "react";

import { runUnderway, runWaitingOnYou, type Automation } from "@/lib/automations";
import { t } from "@/lib/i18n";
import { copyText } from "@/lib/copy-text";
import { confirmWithSystem } from "@/lib/system-dialog";
import type { Routine, RoutineRun } from "@/lib/routines";
import { duplicateRoutineInput } from "@/lib/routine-duplicate";
import { keptWebhookAddress, loadWebhookCredentials, removeWebhookCredential, saveWebhookCredential, webhookCredentialStore } from "@/lib/webhook-credentials";
import type { WebhookCredential } from "@/lib/webhooks";
import { api, openBot, openBotThread, useStore, type Bot } from "@/state/store";
import { friendlyError } from "@/lib/plain-error";
import { apartThread } from "../../../shared/wire";

export function useAutomationActions() {
  const { state, dispatch } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  /** What the error is about, e.g. "toggle:<id>", so it shows beside the thing that was clicked. */
  const [errorFor, setErrorFor] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const inFlight = useRef(false);
  const attempt = async (key: string, work: () => Promise<unknown>) => {
    if (busy || inFlight.current) return;
    inFlight.current = true;
    setBusy(key);
    setError("");
    setErrorFor(null);
    try { await work(); }
    catch (failure) { setError(friendlyError(failure)); setErrorFor(key); }
    finally { inFlight.current = false; setBusy(null); }
  };

  const toggle = (automation: Automation) => attempt(`toggle:${automation.id}`, async () => {
    if (automation.kind === "schedule") {
      const response = await api(`/api/routines/${automation.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !automation.enabled }) });
      dispatch({ type: "routinePatched", routine: response.routine });
      return;
    }
    const response = await api(`/api/webhooks/${automation.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !automation.enabled, verificationPending: false }) });
    dispatch({ type: "webhookPatched", webhook: response.webhook });
  });

  const test = (automation: Automation) => attempt(`test:${automation.id}`, () =>
    new Promise<void>((resolve, reject) => dispatch({ type: "runRoutine", routineId: automation.id, test: true, onStarted: () => resolve(), onError: reject })));

  const runNow = (automation: Automation) => automation.kind === "schedule" && runUnderway(automation) ? Promise.resolve() : attempt(`run:${automation.id}`, () => automation.kind === "schedule"
    ? new Promise<void>((resolve, reject) => dispatch({ type: "runRoutine", routineId: automation.id, onStarted: () => resolve(), onError: reject }))
    : api(`/api/webhooks/${automation.id}/test`, { method: "POST", body: JSON.stringify({ event: "dusk.test", message: "A test run from Automations" }) }));

  /** Asks once (a person deleting their own automation), then deletes it; `null` when the caller already asked. */
  const remove = async (automation: Automation, question: string | null): Promise<boolean> => {
    if (question !== null && !(await confirmWithSystem(question, t("common.delete"), { cancelLabel: t("common.cancel") }))) return false;
    if (automation.kind === "schedule") {
      await attempt(`delete:${automation.id}`, async () => {
        await api(`/api/routines/${automation.id}`, { method: "DELETE" });
        dispatch({ type: "routineDeleted", routineId: automation.id });
      });
      return true;
    }
    await attempt(`delete:${automation.id}`, async () => {
      await api(`/api/webhooks/${automation.id}`, { method: "DELETE" });
      dispatch({ type: "webhookDeleted", webhookId: automation.id });
      removeWebhookCredential(webhookCredentialStore(), automation.id);
    });
    return true;
  };

  /** Makes a paused copy of a routine; resolves to the copy, or null when it could not be made. */
  const duplicate = async (routine: Routine): Promise<Routine | null> => {
    let copy: Routine | null = null;
    await attempt(`duplicate:${routine.id}`, async () => {
      const response = await api<{ routine: Routine }>("/api/routines", { method: "POST", body: JSON.stringify(duplicateRoutineInput(routine)) });
      dispatch({ type: "routinePatched", routine: response.routine });
      copy = response.routine;
    });
    return copy;
  };

  /** The address another app sends to, as the server keeps it: the owning bot may already have given it to an app, so
   * copying never replaces it. Only one from before addresses were kept, and not copied here before, gets a new one. */
  const copyAddress = (webhookId: string, replace = false) => attempt(`copy:${webhookId}`, async () => {
    let credential: WebhookCredential | undefined;
    if (!replace) {
      credential = await keptWebhookAddress(() => api(`/api/webhooks/${webhookId}/address`), loadWebhookCredentials(webhookCredentialStore())[webhookId]);
      if (credential) saveWebhookCredential(webhookCredentialStore(), webhookId, credential);
    }
    if (!credential) {
      const response = await api(`/api/webhooks/${webhookId}/rotate`, { method: "POST" });
      credential = response.credential as WebhookCredential;
      dispatch({ type: "webhookPatched", webhook: response.webhook });
      saveWebhookCredential(webhookCredentialStore(), webhookId, credential);
    }
    if (await copyText(credential.url) !== "copied") throw new Error("Couldn't copy the address");
    setCopied(webhookId);
    setTimeout(() => setCopied((current) => (current === webhookId ? null : current)), 1_800);
  });

  /** A routine's own address: the one it has, or a new one made now. */
  const copyRoutineAddress = (automation: Automation) => automation.addressId
    ? copyAddress(automation.addressId)
    : attempt(`copy:${automation.id}`, async () => {
      const response = await api("/api/webhooks", { method: "POST", body: JSON.stringify({ name: automation.name.slice(0, 80) || "Routine", prompt: "", botId: automation.botId, routineId: automation.id }) });
      const credential = response.credential as WebhookCredential;
      dispatch({ type: "webhookPatched", webhook: response.webhook });
      saveWebhookCredential(webhookCredentialStore(), response.webhook.id, credential);
      if (await copyText(credential.url) !== "copied") throw new Error("Couldn't copy the address");
      setCopied(automation.id);
      setTimeout(() => setCopied((current) => (current === automation.id ? null : current)), 1_800);
    });

  /** The chat a run speaks in: the one it worked in, or for a run that worked apart, the chat it reported to. */
  const runChat = (bot: Bot | undefined, run: RoutineRun | null | undefined) => {
    const chat = (threadId: string | undefined) => threadId && bot?.tasks?.some((task) => task.threadId === threadId && !apartThread(task)) ? threadId : undefined;
    return chat(run?.threadId) ?? chat(run?.resultsThreadId);
  };

  const openRun = (automation: Automation, run: RoutineRun | undefined) => {
    const bot = state.bots.find((candidate) => candidate.id === automation.botId);
    const chat = runChat(bot, run);
    if (bot && chat) openBotThread(dispatch, bot, chat);
    else if (bot && run?.threadId) openBot(dispatch, bot);
  };

  /** Answer: the chat its waiting run asks in, or a plain word that nothing there waits on the person any more. */
  const answerRun = (automation: Automation) => {
    const run = runWaitingOnYou(automation);
    const bot = state.bots.find((candidate) => candidate.id === automation.botId);
    const thread = run?.threadId ? bot?.tasks?.find((task) => task.threadId === run.threadId) : undefined;
    const chat = runChat(bot, run);
    if (bot && thread && chat) openBotThread(dispatch, bot, chat);
    if (!thread || thread.activity !== "waiting-on-you") dispatch({ type: "notice", notice: { kind: "note", botName: bot?.name ?? null, text: t("automations.answer.nothingWaiting") } });
  };

  return { busy, error, errorFor, setError, copied, toggle, runNow, test, remove, duplicate, copyAddress, copyRoutineAddress, openRun, answerRun };
}
