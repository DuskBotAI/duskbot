import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence } from "motion/react";
import { createPortal } from "react-dom";
import { Check, Copy } from "../../icons";

import { useBotFollowUps, type FollowUp } from "@/lib/bot-follow-ups";
import { automationSentence, automationsFrom, automationStatus, AUTOMATION_FIX_LABEL, lastWhen, nextWhen, plainWhen, runLine, runUnderway, type Automation, type AutomationFix } from "@/lib/automations";
import { appWhen } from "@/lib/app-automations";
import { useAppTriggers } from "@/lib/app-triggers";
import { botAccentScope } from "@/lib/bot-accent";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/plain-error";
import { t } from "@/lib/i18n";
import { lowerFirst, upperFirst } from "@/lib/lower-first";
import { routineRunsOn } from "@/lib/routine-display";
import { fetchForecast, forecastLine, forecastWarning, lessOften, pauseLine, periodLine, useLoaded, useLoadedState } from "@/lib/spend";
import { phoneApp } from "@/lib/store-app";
import { formatCost } from "@/lib/usage-trace";
import { isRoutineProblemRun, isPassedOnceRoutine, type Routine, type RoutineRun, type RoutineRunOn } from "@/lib/routines";
import { hoursLine, probeLine } from "@/lib/routine-display";
import { saveWebhookCredential, webhookCredentialStore } from "@/lib/webhook-credentials";
import { recentDeliveries } from "@/lib/webhooks";
import { SheetPush } from "@/mobile/SheetPush";
import { api, useStore, type Bot } from "@/state/store";
import { ROUTINE_RUNS_WINDOW_MS } from "@/state/routine-runs";
import { useAllAutomationActions } from "../automations/app-actions";
import { AppEventEditor } from "../automations/AppEventEditor";
import { WebhookEditor } from "../WebhookTrigger";
import { BotSwitch, buttonCls, Card, PanelEmpty, rowCls, RowText } from "../bot-panel/rows";
import { RoutineForm } from "./RoutineForm";
import { SpendCap } from "../usage/SpendCap";
import { GrokDialog } from "../ui/GrokDialog";

interface BotMailView {
  address: string;
  problem?: string;
  routes: Array<{ alias: string; targetId: string; from: string[]; address: string }>;
}

const termCls = "text-[12px] leading-4 tracking-[0.01em] text-ink-secondary";
const valueCls = "mt-0.5 text-[13px] leading-[18px] tracking-[0.015em] text-ink";
const RECENT_RUNS = 3;
/** The last routinesFocus a list acted on: the panel mounts its list after the request, and acts on each one once. */
let handledFocus = 0;

/** When it runs, in plain words: its schedule, the app event it waits for, or another app calling it. */
function whenLine(automation: Automation): string {
  if (automation.schedule) return plainWhen(automation.schedule);
  return automation.appTrigger ? appWhen(automation.appTrigger) : t("automations.newBox.whenApp");
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return <div><dt className={termCls}>{upperFirst(term)}</dt><dd className={cn(valueCls, "m-0 break-words")}>{children}</dd></div>;
}

/** A bot's routines and app automations as Grok's Details tab lists them: a short row with the name and when (or Paused)
 * and its switch. Clicking one opens a small sheet with when, what it does and its recent runs, and the run, edit and
 * delete actions; the address, weekly cap and test run live in its edit form. The list itself never grows. "Add a routine" opens the same small form at the end of the card. */
export function BotRoutines({ bot, defaultRunOn, label = true }: { bot: Bot; defaultRunOn?: RoutineRunOn; label?: boolean }) {
  const { state } = useStore();
  const appTriggers = useAppTriggers();
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const remote = typeof window !== "undefined" && window.duskDesktop?.remoteClient?.active === true;
  const automations = useMemo(() => automationsFrom({
    routines: state.routines.filter((routine) => routine.botId === bot.id && !isPassedOnceRoutine(routine, state.routineRuns, Date.now())).sort((a, b) => a.createdAt - b.createdAt),
    webhooks: remote ? [] : state.webhooks.filter((webhook) => webhook.botId === bot.id),
    appTriggers: appTriggers.triggers.filter((trigger) => trigger.botId === bot.id),
    runs: state.routineRuns,
  }), [state.routines, state.webhooks, appTriggers.triggers, state.routineRuns, bot.id, remote]);
  const { followUps, cancel: cancelFollowUp } = useBotFollowUps(bot.id, state.routineRuns);

  // a chat card, a notice or a run's chat names a routine: open it here, or straight into its form
  const focus = state.routinesFocus;
  useEffect(() => {
    if (focus.nonce <= handledFocus || !focus.routineId) return;
    if (!automations.some((automation) => automation.id === focus.routineId)) return;
    handledFocus = focus.nonce;
    setOpenId(focus.routineId);
    setEditing(focus.edit ? focus.routineId : null);
    requestAnimationFrame(() => document.querySelector(`[data-panel-routine="${CSS.escape(focus.routineId!)}"]`)?.scrollIntoView({ block: "nearest" }));
  }, [focus, automations]);

  const phone = phoneApp();
  const actions = useAllAutomationActions();
  const openAutomation = openId ? automations.find((automation) => automation.id === openId) ?? null : null;
  const openRoutine = openAutomation?.kind === "schedule" ? state.routines.find((routine) => routine.id === openAutomation.id) : undefined;
  const lastOpen = useRef<{ automation: Automation; routine?: Routine } | null>(null);
  if (openAutomation) lastOpen.current = { automation: openAutomation, routine: openRoutine };
  const shown = openAutomation ? { automation: openAutomation, routine: openRoutine } : lastOpen.current;
  const shownName = shown ? shown.automation.name.trim() || automationSentence(shown.automation, bot.name) : undefined;
  const closePhoneRoutine = () => { setOpenId(null); setEditing(null); };

  const add = editing === "new"
    ? <RoutineForm bot={bot} defaultRunOn={defaultRunOn} onDone={(saved) => { setEditing(null); if (saved) setOpenId(saved.id); }} />
    : null;

  const phonePush = phone && shown ? (
    <SheetPush
      open={Boolean(openAutomation)}
      onClose={closePhoneRoutine}
      title={shownName}
      pageId="routine"
    >
      <div {...botAccentScope(bot.color)} data-panel-modal="routine" className="px-4 pb-8 pt-2">
        <AutomationDetail
          id={`routine-detail-${shown.automation.id}`}
          bot={bot}
          automation={shown.automation}
          routine={shown.routine}
          actions={actions}
          focusEdit={false}
          onEdit={() => setEditing(shown.automation.id)}
          onDuplicated={(copy) => { setOpenId(copy.id); setEditing(null); }}
        />
      </div>
      {shown.routine && (
        <SheetPush
          open={Boolean(openAutomation && editing === openAutomation.id && openRoutine)}
          onClose={() => setEditing(null)}
          title={t("automations.edit")}
          pageId="routine-edit"
        >
          <div {...botAccentScope(bot.color)} className="px-4 pb-8 pt-2">
            <RoutineForm bot={bot} routine={shown.routine} onDone={() => setEditing(null)} {...routineFormMore(shown.automation, shown.routine, actions)} />
          </div>
        </SheetPush>
      )}
      {openAutomation && editing === openAutomation.id && openAutomation.kind !== "schedule" && (
        <ForeignEditor automation={openAutomation} onClose={() => setEditing(null)} />
      )}
    </SheetPush>
  ) : null;

  const loadFailed = state.routinesLoadState === "error";
  if (automations.length === 0 && followUps.length === 0 && editing !== "new") {
    return (
      <>
        {loadFailed
          ? <RoutinesLoadFailed />
          : state.routinesLoadState === "ready"
            ? <PanelEmpty data-panel-empty="routines">{t("botPanel.routines.empty")}</PanelEmpty>
            : <PanelEmpty data-panel-empty="routines-loading">{t("botPanel.routines.loading")}</PanelEmpty>}
        {phonePush}
      </>
    );
  }
  return (
    <>
      <Card label={label ? t("botPanel.ui.botSettingsSimpleRoutines") : undefined} anchor="routines">
        {loadFailed && <RoutinesLoadFailed />}
        {automations.map((automation) => (
          <AutomationRow
            key={automation.id}
            bot={bot}
            automation={automation}
            routine={automation.kind === "schedule" ? state.routines.find((routine) => routine.id === automation.id) : undefined}
            open={openId === automation.id}
            editing={editing === automation.id}
            phone={phone}
            onOpen={() => { setOpenId(automation.id); setEditing(null); }}
            onClose={() => { setOpenId(null); setEditing(null); }}
            onEdit={(on) => setEditing(on ? automation.id : null)}
            onDuplicated={(copy) => { setOpenId(copy.id); setEditing(null); }}
          />
        ))}
        {followUps.map((item) => <FollowUpRow key={`${item.kind}:${item.id}`} item={item} color={bot.color} onCancel={() => cancelFollowUp(item)} />)}
        {add}
      </Card>
      {phonePush}
    </>
  );
}

/** A follow-up the bot set itself: its name, when it fires, and Cancel. */
function FollowUpRow({ item, color, onCancel }: { item: FollowUp; color: Bot["color"]; onCancel: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hint = upperFirst(item.at !== undefined ? nextWhen(item.at) : t("botPanel.followUp.until", { when: nextWhen(item.kind === "wait" ? item.until : item.at) }));
  const cancel = () => {
    setBusy(true);
    setError(null);
    onCancel().catch((cause: unknown) => setError(friendlyError(cause))).finally(() => setBusy(false));
  };
  return (
    <div data-panel-follow-up={item.id} className="rounded-lg">
      <div className={rowCls}>
        <RowText title={<span className="block truncate">{item.name}</span>} hint={<span className="block truncate">{hint}</span>} />
        <BotSwitch color={color} checked={!busy} disabled={busy} aria-label={t("botPanel.followUp.cancel", { name: item.name })} onClick={cancel} />
      </div>
      {error && <p role="alert" className="m-0 px-2 pb-1.5 text-[12px] leading-4 text-danger">{error}</p>}
    </div>
  );
}

function RoutinesLoadFailed() {
  const { dispatch } = useStore();
  const [trying, setTrying] = useState(false);
  const retry = () => {
    const since = Date.now() - ROUTINE_RUNS_WINDOW_MS;
    setTrying(true);
    void api<{ routines: Routine[]; runs: RoutineRun[] }>(`/api/routines?since=${since}`)
      .then(({ routines, runs }) => dispatch({ type: "routinesHydrated", routines, runs, since }), () => {})
      .finally(() => setTrying(false));
  };
  return (
    <div role="alert" data-panel-empty="routines-error" className="flex flex-col items-center gap-2.5 px-4 py-4">
      <p className="text-pretty text-center text-[13px] leading-[18px] tracking-[0.015em] text-ink/[0.56]">{t("botPanel.routines.loadError")}</p>
      <button type="button" className={buttonCls} disabled={trying} onClick={retry}>{t("botPanel.routines.retry")}</button>
    </div>
  );
}

function AutomationRow({ bot, automation, routine, open, editing, phone, onOpen, onClose, onEdit, onDuplicated }: {
  bot: Bot;
  automation: Automation;
  routine?: Routine;
  open: boolean;
  editing: boolean;
  phone: boolean;
  onOpen: () => void;
  onClose: () => void;
  onEdit: (on: boolean) => void;
  onDuplicated: (copy: Routine) => void;
}) {
  const { dispatch } = useStore();
  const actions = useAllAutomationActions();
  const [backFromForm, setBackFromForm] = useState(false);
  const status = automationStatus(automation);
  const done = status.state === "done";
  const when = whenLine(automation);
  // the panel reads in sentence case; the routine words are shared lowercase fragments, so the row's line takes the capital
  const hint = upperFirst(status.state === "needs-you" ? t("automations.needsYou", { reason: status.reason ?? "" }) : automation.enabled || done ? when : t("automations.status.paused"));
  const detailId = `routine-detail-${automation.id}`;
  const name = automation.name.trim() || automationSentence(automation, bot.name);

  // opening one marks its failed runs seen, which clears the dot on the sidebar row
  useEffect(() => {
    if (!open) return;
    for (const run of automation.runs) if (isRoutineProblemRun(run) && !run.seenAt) dispatch({ type: "markRoutineRunSeen", runId: run.id });
  }, [open, automation.runs, dispatch]);

  return (
    <div data-panel-routine={automation.id} data-routine-open={open || undefined} className="rounded-lg">
      <div className={cn(rowCls, "relative transition-colors duration-100 hover:bg-ink/[0.035]")}>
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-label={`${name}, ${hint}`}
          className="min-w-0 flex-1 text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
        >
          <RowText
            title={<span className="block truncate">{name}</span>}
            hint={<span className={cn("block truncate", status.state === "needs-you" && "text-warning")}>{hint}</span>}
          />
        </button>
        <BotSwitch
          color={bot.color}
          checked={automation.enabled}
          aria-label={t(automation.enabled ? "botPanel.routine.pause" : "botPanel.routine.resume", { name, schedule: lowerFirst(when) })}
          disabled={actions.busy === `toggle:${automation.id}`}
          onClick={() => void actions.toggle(automation)}
          className="relative z-[1]"
        />
      </div>
      {!open && actions.error && <p role="alert" className="m-0 px-2 pb-1.5 text-[12px] leading-4 text-danger">{actions.error}</p>}
      {!phone && (
        <>
          <AnimatePresence>{open && !(editing && automation.kind !== "schedule") && (
            <GrokDialog key="routine" data-panel-modal="routine" title={name} onClose={() => { setBackFromForm(false); onClose(); }}>
              {editing && routine
                ? <RoutineForm bot={bot} routine={routine} onDone={() => { setBackFromForm(true); onEdit(false); }} {...routineFormMore(automation, routine, actions)} />
                : <AutomationDetail id={detailId} bot={bot} automation={automation} routine={routine} actions={actions} focusEdit={backFromForm} onEdit={() => onEdit(true)} onDuplicated={(copy) => { setBackFromForm(false); onDuplicated(copy); }} />}
            </GrokDialog>
          )}</AnimatePresence>
          {editing && automation.kind !== "schedule" && <ForeignEditor automation={automation} onClose={() => onEdit(false)} />}
        </>
      )}
    </div>
  );
}

/** Webhooks and app events keep their own editors: they have fields a routine has none of. */
function ForeignEditor({ automation, onClose }: { automation: Automation; onClose: () => void }) {
  const { state } = useStore();
  const bots = state.bots.filter((bot) => !bot.hidden);
  return createPortal(
    automation.kind === "app"
      ? <AppEventEditor trigger={automation.appTrigger} bots={bots} onClose={onClose} />
      : <WebhookEditor webhook={state.webhooks.find((webhook) => webhook.id === automation.id)} bots={bots} onClose={onClose} onCredential={(credential, id) => saveWebhookCredential(webhookCredentialStore(), id, credential)} />,
    document.body,
  );
}

function AutomationDetail({ id, bot, automation, routine, actions, focusEdit, onEdit, onDuplicated }: {
  id: string;
  bot: Bot;
  automation: Automation;
  routine?: Routine;
  actions: ReturnType<typeof useAllAutomationActions>;
  focusEdit: boolean;
  onEdit: () => void;
  onDuplicated: (copy: Routine) => void;
}) {
  const { state, dispatch } = useStore();
  const [confirming, setConfirming] = useState(false);
  const [capSaved, setCapSaved] = useState(0);
  const forecast = useLoaded(() => (routine ? fetchForecast(routine.id) : Promise.resolve(null)), `${routine?.id}:${routine?.updatedAt}:${capSaved}:${automation.runs[0]?.status}`);
  const mail = useLoaded(() => (routine ? api(`/api/webhooks/mail/${encodeURIComponent(bot.id)}`).then((body) => body.mail as BotMailView | null).catch(() => null) : Promise.resolve(null)), `${bot.id}:${routine?.id}`);
  const mailRoutes = mail?.routes?.filter((route) => route.targetId === automation.id) ?? [];
  const slower = routine && forecast?.warnings?.some((warning) => warning === "frequent" || warning === "spike") ? lessOften(routine.schedule) : null;
  const [slowing, setSlowing] = useState(false);
  const runLessOften = async () => {
    if (!routine || !slower || slowing) return;
    setSlowing(true);
    actions.setError("");
    try {
      const response = await api(`/api/routines/${routine.id}`, { method: "PATCH", body: JSON.stringify({ schedule: slower }) });
      dispatch({ type: "routinePatched", routine: response.routine });
    } catch (failure) {
      actions.setError(friendlyError(failure));
    } finally {
      setSlowing(false);
    }
  };
  const status = automationStatus(automation);
  const runs = automation.runs.filter((run) => run.status !== "queued" || Boolean(run.attention?.trim())).slice(0, RECENT_RUNS);
  const deliveries = useMemo(() => automation.kind === "webhook" ? recentDeliveries(state.webhookAttempts, automation.id) : null, [automation.kind, automation.id, state.webhookAttempts]);
  const roomGoal = routine?.target === "room-goal";
  const worksOn = routineRunsOn({ roomGoal, runOn: routine?.runOn ?? automation.appTrigger?.runOn, computer: bot.computer, cloudHome: state.config?.cloudHome === true });
  const resultsTo = roomGoal ? state.groups.find((group) => group.id === routine?.groupId)?.name : undefined;
  const notes = [
    status.state === "needs-you" ? status.reason : null,
    routine?.warning,
    routine && !routine.enabled && routine.pausedFor ? pauseLine(routine.pausedFor) : null,
  ].filter((note): note is string => Boolean(note));
  const looksAt = routine?.checks?.map((check) => (check === "probe" && routine.probe ? probeLine(routine.probe) : t(`routines.inline.check.${check}`)));
  const hours = routine ? hoursLine(routine.schedule) : null;
  const busy = Boolean(actions.busy);
  const fix = (kind: AutomationFix) => {
    if (kind === "usage") dispatch({ type: "toggleAppSettings", open: true, section: "usage" });
    else if (kind === "reconnect") dispatch({ type: "togglePlugins", open: true, surface: "apps" });
    else if (kind === "answer") actions.answerRun(automation);
    else actions.openRun(automation, automation.runs.find((run) => run.status !== "queued"));
  };

  return (
    <div id={id} data-routine-detail="" className="flex flex-col gap-3">
      <dl className="m-0 flex flex-col gap-2.5">
        <Fact term={t("routines.inline.when")}>
          {upperFirst(whenLine(automation))}
          {routine?.timing === "around" && <span className="text-ink-secondary" data-routine-timing="around"> · {t("routines.timing.aroundShort")}</span>}
          {automation.enabled && automation.nextRunAt != null && <span className="text-ink-secondary"> · {t("automations.next", { when: nextWhen(automation.nextRunAt) })}</span>}
        </Fact>
        {hours && <Fact term={t("routines.hours.term")}><span data-routine-hours="">{hours}</span></Fact>}
        {automation.instructions.trim() && <Fact term={t("routines.inline.what")}><span className="whitespace-pre-wrap">{automation.instructions.trim()}</span></Fact>}
        {worksOn.label !== t("routines.runsOn.local") && <Fact term={t("routines.inline.worksOn")}>{upperFirst(worksOn.label)}</Fact>}
        {resultsTo && <Fact term={t("routines.inline.resultsTo")}>{upperFirst(resultsTo)}</Fact>}
        {routine && forecast?.warnings && (
          <Fact term={t("routines.usage.term")}>
            {forecast.usage && (forecast.usage.month.runs > 0 || !forecast.warnings.length) ? (
              <>
                <span data-routine-usage="" className="block">{upperFirst(t("routines.usage.week", { line: periodLine(forecast.usage.week) }))}</span>
                <span className="block text-ink-secondary">{upperFirst(t("routines.usage.month", { line: periodLine(forecast.usage.month) }))}</span>
              </>
            ) : <span data-routine-forecast="">{upperFirst(forecastLine(forecast))}</span>}
            {forecastWarning(forecast) && <span data-routine-warning="" className="block text-[12px] leading-4 text-warning">{forecastWarning(forecast)}</span>}
            {slower && (
              <button type="button" data-routine-action="less-often" disabled={slowing} onClick={() => void runLessOften()} className={cn(buttonCls, "mt-1.5")}>
                {upperFirst(t("routines.lessOften"))}
              </button>
            )}
          </Fact>
        )}
        {routine && automation.addressId && <AddressFact automation={automation} actions={actions} />}
        {mailRoutes.length > 0 && (
          <Fact term={t("routines.email.term")}>
            {mailRoutes.map((route) => (
              <span key={route.address} data-routine-mail="" className="block select-text">
                {route.address}
                <span className="text-ink-secondary"> · {lowerFirst(t("routines.email.from", { senders: route.from.join(", ") }))}</span>
              </span>
            ))}
            {mail?.problem && <span className="block text-[12px] leading-4 text-warning">{mail.problem}</span>}
          </Fact>
        )}
        {routine && forecast?.capUsd ? <CapFact routine={routine} capUsd={forecast.capUsd} onSaved={() => setCapSaved((n) => n + 1)} /> : null}
        {(looksAt?.length || automation.readsAndDrafts) && (
          <Fact term={t("routines.inline.uses")}>{[looksAt?.join(", "), automation.readsAndDrafts ? t("automations.readsAndDrafts") : null].filter(Boolean).join(" · ")}</Fact>
        )}
        {routine?.attachments?.length ? <Fact term={t("routines.inline.files")}>{routine.attachments.map((file) => file.name).join(", ")}</Fact> : null}
        <Fact term={t("automations.panel.recent")}>
          {runs.length === 0 ? <span className="text-ink-secondary">{t("automations.panel.noRuns")}</span> : (
            <ul className="m-0 mt-0.5 flex list-none flex-col p-0">
              {runs.map((run) => {
                const line = runLine(run);
                return (
                  <li key={run.id}>
                    <button
                      type="button"
                      disabled={!run.threadId}
                      onClick={() => actions.openRun(automation, run)}
                      title={run.threadId ? t("automations.panel.open") : undefined}
                      data-routine-run={run.id}
                      className="-mx-1 flex w-[calc(100%+8px)] items-baseline gap-1.5 rounded-md px-1 py-0.5 text-left enabled:cursor-pointer enabled:hover:bg-ink/[0.06] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                    >
                      <span className="shrink-0 text-ink-secondary">{line.when}</span>
                      <span aria-hidden="true" className={cn("shrink-0", line.mark === "✓" ? "text-success" : line.mark === "✗" ? "text-danger" : line.mark === "–" ? "text-ink-tertiary" : "text-warning")}>{line.mark}</span>
                      {line.mark === "✓" && <span className="sr-only">{t("automations.run.done")}</span>}
                      {line.mark === "✗" && <span className="sr-only">{t("routines.strip.failed")}</span>}
                      {run.dryRun && <span className="shrink-0 rounded bg-ink/6 px-1 text-[11px] leading-4 text-ink-secondary">{t("automations.run.test")}</span>}
                      <span className="min-w-0 truncate" title={line.detail}>{line.text}</span>
                      {forecast?.runCosts?.[run.id] ? <span className="ms-auto shrink-0 tabular-nums text-ink-secondary">{formatCost(forecast.runCosts[run.id])}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Fact>
        {deliveries && (
          <Fact term={t("automations.panel.deliveries")}>
            {deliveries.length === 0 ? <span className="text-ink-secondary">{t("automations.panel.noDeliveries")}</span> : (
              <ul className="m-0 mt-0.5 flex list-none flex-col p-0" data-webhook-deliveries="">
                {deliveries.map((delivery) => (
                  <li key={delivery.id} data-webhook-delivery={delivery.ok ? "ok" : "refused"} className="flex items-baseline gap-1.5 py-0.5">
                    <span className="shrink-0 text-ink-secondary">{lastWhen(delivery.at)}</span>
                    <span className={cn("shrink-0", delivery.ok ? "text-success" : "text-danger")} aria-hidden="true">{delivery.ok ? "✓" : "✗"}</span>
                    <span className="min-w-0 truncate">{t(delivery.key)}{delivery.count ? <span className="text-ink-secondary"> · {t("automations.delivery.count", { count: delivery.count })}</span> : null}</span>
                  </li>
                ))}
              </ul>
            )}
          </Fact>
        )}
      </dl>
      {notes.map((note) => <p key={note} className="m-0 text-[12px] leading-4 text-warning">{note}</p>)}
      {status.state === "needs-you" && (status.fix === "answer" || status.fix === "sign-in" || status.fix === "usage" || status.fix === "reconnect") && (
        <button type="button" data-routine-action="fix" onClick={() => fix(status.fix!)} className={cn(buttonCls, "self-start")}>{upperFirst(t(AUTOMATION_FIX_LABEL[status.fix]))}</button>
      )}
      {automation.kind === "webhook" && (
        <button type="button" disabled={busy} onClick={() => void actions.copyAddress(automation.id)} className={cn(buttonCls, "self-start")}>
          {actions.copied === automation.id ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {upperFirst(actions.copied === automation.id ? t("automations.address.copied") : t("automations.address.copy"))}
        </button>
      )}
      {actions.error && <p role="alert" className="m-0 text-[12px] leading-4 text-danger">{actions.error}</p>}
      <div className="flex flex-wrap items-center gap-1.5">
        {confirming ? (
          <>
            <button type="button" data-routine-action="confirm-delete" disabled={busy} onClick={() => void actions.remove(automation, null)} className={cn(buttonCls, "bg-danger/12 text-danger enabled:hover:bg-danger/20")}>
              {upperFirst(t("routines.inline.deleteConfirm", { name: automation.name }))}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={buttonCls}>{upperFirst(t("common.cancel"))}</button>
          </>
        ) : (
          <>
            <button type="button" data-routine-action="run" disabled={busy || (automation.kind === "schedule" && runUnderway(automation))} onClick={() => void actions.runNow(automation)} className={buttonCls}>
              {upperFirst(actions.busy === `run:${automation.id}` ? t("automations.starting") : t("automations.runNow"))}
            </button>
            <button type="button" data-routine-action="edit" autoFocus={focusEdit} onClick={onEdit} className={buttonCls}>{upperFirst(t("automations.edit"))}</button>
            {routine && (
              <button type="button" data-routine-action="duplicate" disabled={busy} onClick={() => void actions.duplicate(routine).then((copy) => { if (copy) onDuplicated(copy); })} className={buttonCls}>
                {upperFirst(t("automations.duplicate"))}
              </button>
            )}
            <button type="button" data-routine-action="delete" disabled={busy} onClick={() => setConfirming(true)} className={buttonCls}>{upperFirst(t("common.delete"))}</button>
          </>
        )}
      </div>
    </div>
  );
}

type Actions = ReturnType<typeof useAllAutomationActions>;

function AddressFact({ automation, actions }: { automation: Automation; actions: Actions }) {
  const copied = actions.copied === automation.id || (automation.addressId !== undefined && actions.copied === automation.addressId);
  return (
    <Fact term={t("routines.address.term")}>
      <span className="block text-ink-secondary">{upperFirst(t("routines.address.hint"))}</span>
      <button type="button" data-routine-action="address" disabled={Boolean(actions.busy)} onClick={() => void actions.copyRoutineAddress(automation)} className={cn(buttonCls, "mt-1.5")}>
        {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        {upperFirst(copied ? t("automations.address.copied") : automation.addressId ? t("automations.address.copy") : t("routines.address.get"))}
      </button>
    </Fact>
  );
}

function CapFact({ routine, capUsd, onSaved }: { routine: Routine; capUsd?: number; onSaved: () => void }) {
  return <Fact term={t("usage.cap.label")}><SpendCap kind="routine" id={routine.id} capUsd={capUsd} onSaved={onSaved} className="mt-0.5" sentence /></Fact>;
}

/** The edit form's address, weekly cap and test run: set up once, so they stay out of the routine's sheet. */
function RoutineSetup({ automation, routine, actions }: { automation: Automation; routine: Routine; actions: Actions }) {
  const [capSaved, setCapSaved] = useState(0);
  const forecast = useLoadedState(() => fetchForecast(routine.id), `${routine.id}:${routine.updatedAt}:${capSaved}`);
  return (
    <dl className="m-0 flex flex-col gap-2.5">
      <AddressFact automation={automation} actions={actions} />
      {(forecast.value || forecast.failed) && <CapFact routine={routine} capUsd={forecast.value?.capUsd} onSaved={() => setCapSaved((n) => n + 1)} />}
    </dl>
  );
}

function routineFormMore(automation: Automation, routine: Routine, actions: Actions) {
  return {
    more: <RoutineSetup automation={automation} routine={routine} actions={actions} />,
    footerStart: (
      <button type="button" data-routine-action="test" disabled={Boolean(actions.busy)} onClick={() => void actions.test(automation)} title={t("automations.testHint")} className={buttonCls}>
        {upperFirst(actions.busy === `test:${automation.id}` ? t("automations.starting") : t("automations.test"))}
      </button>
    ),
  };
}
