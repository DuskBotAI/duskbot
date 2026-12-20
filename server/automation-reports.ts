// A bot's automations work in its starred chat as its own turns there. A run that keeps a conversation of its own (a
// webhook or an app's event, a read-and-draft run, one that delivers to the brief, one someone else wrote on a Cloud)
// reports into that chat instead: when it ends with something to say, its last reply lands there as one bot message
// named after the automation, and a run with nothing to tell writes nothing. A card a run waits on is copied there, and answering
// the copy answers the run. Nothing is written into a chat while a turn runs or settles in it: a line waits for the
// next flush, which the server runs whenever it releases what was queued behind a turn, ahead of that queue. A routine
// that delivers to the brief posts no line: its answer goes to the brief, which reads it as a small JSON result.
import { liveCardKind } from "../shared/live-approval.ts";
import { SILENT_LINE, type AutomationLine } from "../shared/routine-run.ts";
import { signInWaits } from "../shared/sign-in-request.ts";
import { intlLocale } from "./language.ts";
import { needsInputQuestion } from "./runtime-coordinator.ts";
import type { RoutineManager, RoutineRun } from "./routines.ts";
import { serverLine } from "./server-lines.ts";
import { failedReplyReason } from "./failed-reply-reason.ts";
import { failurePlan } from "../shared/failure-plan.ts";
import type { BotRecord, Message, Store } from "./store.ts";
import { hostTimeZone } from "./turn-clock.ts";
import { AUTHORITY, botWho, fromNote, routineWho, webhookWho } from "./provenance-label.ts";
import { createBackgroundReports } from "./background-threads.ts";

const NEEDS_INPUT = /^\s*needs input:\s*/i;

export type RunReply = { quiet: true } | { quiet: false; text: string; question?: string };

// "Checked 14 emails." or "No new invoices." above the token narrates the check; any other line is a finding. A "no" or
// "still" line with a figure or a date ("No payment for invoice 1042", "Still waiting since Dec 12") is a finding, and so is
// a "still" line naming someone ("Still no reply from Priya").
const CHECKED = /^(?:[-*>\d.)\s]*)(?:i\s+)?(?:checked|looked|scanned|reviewed|went through|searched|read|ran)\b/i;
const QUIET = /^(?:[-*>\s]*)(?:no|nothing|none|all quiet|still|same as|everything)\b/i;
const STILL = /^(?:[-*>\s]*)still\b/i;
const FIGURE_OR_DATE = /\d|[$€£¥₹]|\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
const NAMES_SOMEONE = /\s(?!I\b)\p{Lu}\p{Ll}/u;
const narratesCheck = (line: string) => CHECKED.test(line)
  || (QUIET.test(line) && !FIGURE_OR_DATE.test(line) && !(STILL.test(line) && NAMES_SOMEONE.test(line)));

const silentEdge = (lines: readonly string[]) => SILENT_LINE.test(lines[0] ?? "") || SILENT_LINE.test(lines.at(-1) ?? "");

/** A reply opening or ending on NOTHING NEW beside a real finding: the finding without the token, or null when nothing
 * else in it is more than a note of what was checked (Hermes Agent: never combine [SILENT] with content). */
export function findingBesideSilence(lines: readonly string[]): string | null {
  const rest = lines.filter((line, at) => !((at === 0 || at === lines.length - 1) && SILENT_LINE.test(line)));
  const said = rest.map((line) => line.trim()).filter((line) => line && !SILENT_LINE.test(line));
  return said.some((line) => !narratesCheck(line)) ? rest.join("\n").trim() : null;
}

/** What a run's last reply says to the person. Its first or last line being NOTHING NEW keeps the run quiet, unless a
 * finding stands beside it. */
export function readRunReply(text: string, attached = false): RunReply {
  let lines = text.trim().split(/\r?\n/);
  if (!text.trim() && !attached) return { quiet: true };
  if (silentEdge(lines)) {
    const finding = findingBesideSilence(lines);
    if (finding === null) return { quiet: true };
    console.warn("automation: a reply ended on NOTHING NEW after a finding; the finding is delivered");
    text = finding;
    lines = finding.split(/\r?\n/);
  }
  const question = needsInputQuestion(text);
  if (question === undefined) return { quiet: false, text: text.trim() };
  const at = lines.findLastIndex((line) => NEEDS_INPUT.test(line));
  return { quiet: false, text: [...lines.slice(0, at), lines[at]!.replace(NEEDS_INPUT, ""), ...lines.slice(at + 1)].join("\n").trim(), question };
}

function inHostZone(at: number, locale: string, options: Intl.DateTimeFormatOptions): string {
  const format = (timeZone: string) => new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(at);
  try { return format(hostTimeZone()); } catch { return format("UTC"); }
}

const localTime = (at: number) =>
  inHostZone(at, "en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).replace(",", "");

// ICU 72+ puts a narrow no-break space (U+202F) before AM/PM.
const clockTime = (at: number, language?: string) =>
  inHostZone(at, intlLocale(language), { hour: "numeric", minute: "2-digit", timeZoneName: "short" }).replace(/\s/g, " ");

/** The line a run with nothing new posts when the automation's line before it in the chat said a run failed, in the
 * language of the chat's person. */
export function recoveredText(name: string, at: number, language?: string): string {
  return serverLine(language, "server.runs.recovered", { name, time: clockTime(at, language) });
}

/** How the chat's own session reads an automation's line: as its own report, named and dated. */
const APART_WHO: Partial<Record<AutomationLine["trigger"], (name: string) => string>> = {
  teammate: (name) => `your work for ${botWho(name)}`, api: () => "a Bot API caller's ask", post: (name) => webhookWho(name), thread: (name) => `your own thread ${JSON.stringify(name)}`,
};

export function automationContextText(line: AutomationLine, at: number, text: string): string {
  const apart = APART_WHO[line.trigger];
  if (apart) return `${fromNote(apart(line.name), `${line.copyOf ? "asked" : "reported"} at ${localTime(at)}`, AUTHORITY.info)}\n${text}`;
  const what = line.partial ? "was partly done" : line.failed ? "could not finish" : line.needsYou ? "asked" : line.recovered ? "recovered" : "reported";
  return `${fromNote(routineWho(line.name), `run, ${what} at ${localTime(at)}`, AUTHORITY.info)}\n${text}`;
}

/** A sign-in, connection or credential card still waiting on the person, in plain words in their language; null once
 * it is settled. */
export function waitingCardText(message: Pick<Message, "kind" | "signIn" | "connector" | "secret">, language?: string): string | null {
  const { signIn, connector, secret } = message;
  if (message.kind === "signin" && signIn && signInWaits(signIn) && !signIn.resumed && !signIn.stopped) {
    const reason = signIn.reason?.trim();
    return reason ? serverLine(language, "server.connect.signInWhy", { site: signIn.site, reason: /[.!?]$/.test(reason) ? reason : `${reason}.` })
      : serverLine(language, "server.connect.signIn", { site: signIn.site });
  }
  if (message.kind === "connector" && connector && connector.status !== "connected" && !connector.dismissed && !connector.resumed && !connector.stopped) {
    return serverLine(language, "server.connect.app", { app: connector.label });
  }
  if (message.kind === "secret" && secret && !secret.provided && !secret.dismissed && !secret.superseded && !secret.resumed && !secret.stopped) {
    return serverLine(language, "server.connect.secret", { label: secret.label });
  }
  return null;
}

/** The newest line of each automation: whatever else is dropped for room, the chat's session always gets these. */
export function newestAutomationLines(messages: readonly Pick<Message, "id" | "automation">[]): Set<string> {
  const newest = new Map<string, string>();
  for (const message of messages) if (message.automation) newest.set(message.automation.routineId, message.id);
  return new Set(newest.values());
}

type Waiting =
  | { kind: "reply"; run: RoutineRun; messageId?: string }
  | { kind: "failure"; run: RoutineRun; detail: string; inOwnChat?: true }
  | { kind: "card"; run: RoutineRun; threadId: string; messageId: string };

export interface AutomationReportDeps {
  store: Pick<Store, "activePath" | "appendMessage" | "bot" | "botByThread" | "groupByThread" | "messagesFor" | "onChange" | "patchMessage" | "patchTask" | "taskByThread">;
  routines(): Pick<RoutineManager, "listRuns" | "noteReport" | "runForThread"> | null;
  /** A turn runs or settles in this conversation. */
  busy(botId: string, threadId: string): boolean;
  /** After a line this conversation's session did not write: it reaches the next turn. The chat is marked unread here. */
  wrote(bot: BotRecord, threadId: string): void;
  notify(kind: "done" | "question", bot: BotRecord, threadId: string, detail: string): void;
  /** A run that delivers to the brief completed: its answer is the brief's to read. */
  brief?(run: RoutineRun, turnId?: string): void;
  /** The language a line in this conversation is written in (server/server-lines.ts); absent, English. */
  threadLanguage?(threadId: string): string | undefined;
  /** The bot's starred chat, where a thread it works in apart reports (server/background-threads.ts). */
  mainThread?(botId: string): string | undefined;
  /** Security invariant: see BackgroundReportDeps.mayReport. */
  apartMayReport?(threadId: string): boolean;
}

export function createAutomationReports(deps: AutomationReportDeps) {
  const { store } = deps;
  const waiting = new Map<string, Waiting>();
  let resumed = false;
  let flushing = false;
  const background = deps.mainThread ? createBackgroundReports({ store, mainThread: deps.mainThread, mayReport: (threadId) => deps.apartMayReport?.(threadId) ?? true, busy: deps.busy, wrote: deps.wrote, notify: deps.notify,
    reportText: (message) => { const reply = readRunReply(message.text ?? "", Boolean(message.attachments?.length)); return reply.quiet ? null : reply.text; },
    waitingCardText: (message, threadId) => waitingCardText(message, deps.threadLanguage?.(threadId)) }) : null;

  const destination = (run: RoutineRun): { bot: BotRecord; threadId: string; room?: true } | null => {
    const bot = run.resultsThreadId && run.resultsThreadId !== run.threadId ? store.bot(run.botId) : undefined;
    if (!bot || bot.hidden) return null;
    const task = store.taskByThread(bot.id, run.resultsThreadId!);
    if (task) return task.routineRunId ? null : { bot, threadId: task.threadId };
    const room = store.groupByThread(run.resultsThreadId!);
    return room && !room.dm && room.memberIds.includes(bot.id) ? { bot, threadId: run.resultsThreadId!, room: true } : null;
  };
  /** In a room a line says which member wrote it. */
  const speaker = (target: { bot: BotRecord; room?: true }) =>
    target.room ? { from: { botId: target.bot.id, name: target.bot.name, color: target.bot.color } } : {};

  /** A run in the bot's own chat that failed before that chat showed any failure of it: the line goes there. */
  const ownChat = (run: RoutineRun): { bot: BotRecord; threadId: string; room?: true } | null => {
    if (!run.threadId || (run.resultsThreadId && run.resultsThreadId !== run.threadId)) return null;
    const bot = store.bot(run.botId);
    const task = bot && !bot.hidden ? store.taskByThread(bot.id, run.threadId) : undefined;
    if (!bot || !task || task.routineRunId) return null;
    const since = run.startedAt ?? run.scheduledFor;
    const shown = store.messagesFor(run.threadId).some((message) => message.at >= since && message.kind === "activity" && message.tool?.ok === false);
    return shown ? null : { bot, threadId: task.threadId };
  };

  const lineOf = (run: RoutineRun, extra: Pick<AutomationLine, "needsYou" | "failed" | "partial" | "recovered" | "copyOf">): AutomationLine => ({
    routineId: run.routineId, runId: run.id, name: run.routineName, trigger: run.eventSource ?? run.triggerSource ?? (run.manual ? "manual" : "schedule"),
    executionThreadId: run.threadId!, scheduledFor: run.scheduledFor, ...extra,
  });

  /** The reply a run ends with: its last turn's last text, or after a restart the last one a turn settled on. */
  const replyOf = (run: RoutineRun, messageId?: string) => {
    const path = run.threadId ? store.activePath(run.threadId) : [];
    const said = (message: Message) => message.role === "bot" && message.kind === "text";
    return messageId ? path.find((message) => message.id === messageId) : path.findLast((message) => said(message) && message.turnTerminal) ?? path.findLast(said);
  };

  const read = (message: Message | undefined) => readRunReply(message?.text ?? "", Boolean(message?.attachments?.length));

  /** The automation's line before this run's in the chat, written or still waiting ahead of it, says a run failed. */
  const lastSaidFailed = (run: RoutineRun, threadId: string): boolean => {
    let queued: Waiting | undefined;
    for (const [key, line] of waiting) {
      if (key === run.id) break;
      if (line.kind !== "card" && line.run.routineId === run.routineId && destination(line.run)?.threadId === threadId) queued = line;
    }
    if (queued) return queued.kind === "failure";
    const newest = store.messagesFor(threadId).findLast((message) => message.automation?.routineId === run.routineId && !message.automation.copyOf);
    return newest?.automation?.failed === true;
  };

  const copyOf = (run: RoutineRun, threadId: string, originalId: string) =>
    store.messagesFor(threadId).find((message) => message.automation?.runId === run.id && message.automation.copyOf === originalId);

  /** An option card is copied whole and answered through its request; any other card the run waits on is named. */
  const writeCopy = (line: Extract<Waiting, { kind: "card" }>, target: { bot: BotRecord; threadId: string; room?: true }) => {
    const original = store.messagesFor(line.threadId).find((message) => message.id === line.messageId);
    const named = original ? waitingCardText(original, deps.threadLanguage?.(target.threadId)) : null;
    if (!original || (!named && !liveCardKind(original.card))) return;
    const automation = lineOf(line.run, { needsYou: true, copyOf: original.id });
    store.appendMessage(target.threadId, named ? { role: "bot", kind: "text", text: named, automation, ...speaker(target) } : { role: "bot", kind: "options", card: { ...original.card! }, automation, ...speaker(target) });
    if (named) deps.wrote(target.bot, target.threadId);
    if (!target.room) store.patchTask(target.bot.id, target.threadId, { unread: true });
  };

  /** False while the chat it goes to is busy. */
  const write = (line: Waiting): boolean => {
    const { run } = line;
    const target = line.kind === "failure" && line.inOwnChat ? ownChat(run) : destination(run);
    if (!target) {
      if (line.kind !== "card") deps.routines()?.noteReport(run.id, undefined);
      return true;
    }
    if (deps.busy(target.bot.id, target.threadId)) return false;
    if (line.kind === "card") {
      writeCopy(line, target);
      return true;
    }
    const written = store.messagesFor(target.threadId).find((message) =>
      (message.automation?.runId === run.id && message.kind === "text" && !message.automation.copyOf) || message.routineRun?.runId === run.id);
    if (written) {
      deps.routines()?.noteReport(run.id, { state: "posted", threadId: target.threadId, messageId: written.id });
      return true;
    }
    const source = line.kind === "reply" ? replyOf(run, line.messageId) : undefined;
    const language = deps.threadLanguage?.(target.threadId);
    const said: RunReply = line.kind === "reply" ? read(source)
      : { quiet: false, text: line.detail ? serverLine(language, run.partial ? "server.runs.partlyDoneWhy" : "server.runs.didNotFinishWhy", { detail: plainRunDetail(line.detail) }) : serverLine(language, "server.runs.didNotFinish") };
    const recovered = said.quiet && lastSaidFailed(run, target.threadId);
    if (said.quiet && !recovered) {
      deps.routines()?.noteReport(run.id, { state: "quiet" });
      return true;
    }
    const reply: Extract<RunReply, { quiet: false }> = said.quiet ? { quiet: false, text: recoveredText(run.routineName, run.finishedAt ?? Date.now(), language) } : said;
    const posted = store.appendMessage(target.threadId, {
      role: "bot", kind: "text", text: reply.text, ...speaker(target),
      ...(source?.attachments?.length && !recovered ? { attachments: source.attachments } : {}),
      automation: lineOf(run, line.kind === "failure" ? { failed: true, ...(run.partial ? { partial: true as const } : {}) } : recovered ? { recovered: true } : reply.question ? { needsYou: true } : {}),
    });
    deps.routines()?.noteReport(run.id, { state: "posted", threadId: target.threadId, messageId: posted.id });
    deps.wrote(target.bot, target.threadId);
    if (!target.room) store.patchTask(target.bot.id, target.threadId, { unread: true });
    if (line.kind === "reply" && !recovered) deps.notify(reply.question ? "question" : "done", target.bot, target.threadId, `${run.routineName}: ${reply.question ?? reply.text}`);
    return true;
  };

  const flush = () => {
    const manager = deps.routines();
    if (flushing || !manager) return;
    flushing = true;
    try {
      if (!resumed) {
        resumed = true;
        for (const run of manager.listRuns().reverse()) {
          if (run.report?.state !== "pending" || waiting.has(run.id)) continue;
          waiting.set(run.id, run.status === "failed" ? { kind: "failure", run, detail: run.error ?? "" } : { kind: "reply", run });
        }
      }
      for (const [key, line] of waiting) if (write(line)) waiting.delete(key);
      background?.flush();
    } finally {
      flushing = false;
    }
  };

  const hold = (key: string, line: Waiting) => {
    if (line.kind !== "card") deps.routines()?.noteReport(line.run.id, { state: "pending" });
    waiting.set(key, line);
    flush();
  };

  store.onChange((change) => {
    if (change.type !== "message" && change.type !== "message.patch") return;
    const { message } = change;
    const option = message.kind === "options" && Boolean(message.card?.requestId);
    if (message.automation || (!option && message.kind !== "signin" && message.kind !== "connector" && message.kind !== "secret")) return;
    const run = deps.routines()?.runForThread(change.threadId);
    const target = run?.target === "bot" && store.taskByThread(run.botId, change.threadId)?.routineRunId === run.id ? destination(run) : null;
    if (!run || !target) return;
    if (change.type === "message") {
      if (option ? !message.card!.autoApplied : waitingCardText(message)) {
        hold(`card:${message.id}`, { kind: "card", run, threadId: change.threadId, messageId: message.id });
      }
      return;
    }
    const copy = copyOf(run, target.threadId, message.id);
    if (!copy) return;
    if (option && JSON.stringify(copy.card) !== JSON.stringify(message.card)) store.patchMessage(target.threadId, copy.id, { card: { ...message.card! } });
    if (!option && copy.automation?.needsYou && !waitingCardText(message)) {
      const { needsYou: _settled, ...line } = copy.automation;
      store.patchMessage(target.threadId, copy.id, { automation: line });
    }
  });

  return {
    flush,
    /** A run's turn ended: once the run is complete, its reply becomes one line in the chat it reports to, or nothing. */
    runSettled(run: RoutineRun, turnId?: string): void {
      if (run.target !== "bot" || run.status !== "completed" || !run.threadId) return;
      if (run.deliver === "brief") return deps.brief?.(run, turnId);
      const said = turnId ? store.activePath(run.threadId).findLast((message) => message.role === "bot" && message.kind === "text" && message.turnId === turnId) : replyOf(run);
      const reply = read(said);
      if (reply.quiet && said) store.patchMessage(run.threadId, said.id, { quietRun: true });
      const bot = store.bot(run.botId);
      const target = destination(run);
      if (target && (!reply.quiet || lastSaidFailed(run, target.threadId))) hold(run.id, { kind: "reply", run, ...(said ? { messageId: said.id } : {}) });
      else if (reply.quiet) deps.routines()?.noteReport(run.id, { state: "quiet" });
      else if (bot) deps.notify("done", bot, run.threadId, reply.text);
    },
    /** A run that worked in the person's own chat and found nothing new: its NOTHING NEW line is hidden, nobody is
     * told, and it counts as quiet. False when it had something to say. */
    quietInItsChat(run: RoutineRun, turnId?: string): boolean {
      if (run.target !== "bot" || run.status !== "completed" || !run.threadId || run.deliver === "brief") return false;
      const said = turnId ? store.activePath(run.threadId).findLast((message) => message.role === "bot" && message.kind === "text" && message.turnId === turnId) : replyOf(run);
      const reply = read(said);
      if (!reply.quiet) {
        if (said?.text && (reply.question !== undefined || silentEdge(said.text.trim().split(/\r?\n/)))) store.patchMessage(run.threadId, said.id, { text: reply.text });
        return false;
      }
      if (said) store.patchMessage(run.threadId, said.id, { quietRun: true });
      deps.routines()?.noteReport(run.id, { state: "quiet" });
      return true;
    },
    /** A run failed in a way the person is told about: one line says so where its reports go. */
    runFailed(run: RoutineRun, detail: string): void {
      if (run.target !== "bot" || run.status !== "failed" || run.deliver === "brief" || !run.threadId) return;
      if (destination(run)) hold(run.id, { kind: "failure", run, detail });
      else if (ownChat(run)) hold(run.id, { kind: "failure", run, detail, inOwnChat: true });
    },
    /** This run's result, questions and failure come to its bot's chat as lines of their own, or through the brief.
     * A missed run, or one that failed before it had a conversation, has no line to say so, and keeps its card,
     * unless it delivers to the brief, which lists it as missed. */
    speaksFor(run: RoutineRun): boolean {
      return run.target === "bot" && destination(run) !== null
        && (run.deliver === "brief" || (run.status !== "missed" && (run.status !== "failed" || Boolean(run.threadId))));
    },
    /** A bot's run works in this chat now, and its replies are its report. */
    answersHere(threadId: string): boolean {
      const run = deps.routines()?.runForThread(threadId);
      return run?.target === "bot" && run.deliver !== "brief" && run.threadId === threadId && run.resultsThreadId === threadId;
    },
    /** This conversation is a run's own, and only its last reply reaches the chat the run reports to. */
    reportsElsewhere(threadId: string): boolean {
      const run = deps.routines()?.runForThread(threadId);
      return run?.target === "bot" && run.deliver !== "brief" && destination(run) !== null;
    },
    /** Where an answer to this card goes: a copy of a run's card answers it in the run's own conversation. */
    answeredIn(threadId: string, requestId: string): string {
      const owner = store.botByThread(threadId);
      const execution = owner && store.messagesFor(threadId).find((message) => message.card?.requestId === requestId && message.automation)?.automation?.executionThreadId;
      return owner && execution && store.taskByThread(owner.id, execution) ? execution : threadId;
    },
  };
}

/** A run's failure as its chat line says it: a provider's refusal to serve the AI's region in plain words, never the
 * provider's own text (that stays in the run's record and the log). */
export function plainRunDetail(detail: string): string {
  return failedReplyReason(detail, {}) === "region_blocked" ? failurePlan("region_blocked").line : detail;
}
