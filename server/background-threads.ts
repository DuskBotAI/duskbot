// A thread a bot works in apart (task.background): work another bot handed it, a Bot API caller's ask, a webhook's post,
// a job it opened from a room. No list shows it. What each of its turns ends with lands as one line in the bot's starred
// chat (a job opened from a room: in that room), and a card it waits on is copied there; answering the copy answers it.
// Nothing is written into a chat while a turn runs or settles there: a line waits for the next flush.
// Security invariant: the line is an automation line, so the chat's session reads it as information only
// (automationContextText) and nothing counts it as the person's words; it never marks the chat it lands in as outside.
import { liveCardKind } from "../shared/live-approval.ts";
import type { AutomationLine } from "../shared/routine-run.ts";
import type { BotRecord, Message, Store, TaskRecord } from "./store.ts";

type BackgroundStore = Pick<Store, "appendMessage" | "bot" | "botByThread" | "groupByThread" | "messagesFor" | "onChange" | "patchMessage" | "patchTask" | "taskByThread">;

export interface BackgroundReportDeps {
  store: BackgroundStore;
  /** The bot's starred chat. */
  mainThread(botId: string): string | undefined;
  busy(botId: string, threadId: string): boolean;
  /** After a line this conversation's session did not write: it reaches the next turn. */
  wrote(bot: BotRecord, threadId: string): void;
  notify(kind: "done" | "question", bot: BotRecord, threadId: string, detail: string): void;
  /** What a turn's last line tells the person, or null when it says nothing to them (a NOTHING NEW reply). */
  reportText(message: Message): string | null;
  /** Security invariant: false where the line would bring words from outside, or from a guest, into the starred chat of a
   * Cloud home, which must stay the owner's alone; the thread then keeps its result to itself. */
  mayReport(threadId: string): boolean;
  /** The card's plain words when it is a sign-in, connection or credential card still waiting on the person. */
  waitingCardText(message: Message, threadId: string): string | null;
}

type Target = { bot: BotRecord; threadId: string; room?: true };
type Held = { kind: "reply" | "card"; threadId: string; messageId: string };

const said = (message: Message) => message.role === "bot" && message.kind === "text" && Boolean(message.text?.trim() || message.attachments?.length);

export function backgroundTrigger(task: Pick<TaskRecord, "botApi" | "openedBy">, botId: string): AutomationLine["trigger"] {
  if (task.botApi) return "api";
  if (!task.openedBy) return "post";
  return task.openedBy.botId === botId ? "thread" : "teammate";
}

export function createBackgroundReports(deps: BackgroundReportDeps) {
  const { store } = deps;
  const held = new Map<string, Held>();

  const apart = (threadId: string): { bot: BotRecord; task: TaskRecord } | null => {
    const bot = store.botByThread(threadId);
    const task = bot && !bot.hidden ? store.taskByThread(bot.id, threadId) : undefined;
    return bot && task?.background && !task.routineRunId && !task.openedBy?.roomLane && deps.mayReport(threadId) ? { bot, task } : null;
  };

  const targetOf = (bot: BotRecord, task: TaskRecord): Target | null => {
    const opener = task.openedBy;
    if (opener?.botId === bot.id && opener.threadId) {
      const room = store.groupByThread(opener.threadId);
      if (room && !room.dm && room.memberIds.includes(bot.id)) return { bot, threadId: opener.threadId, room: true };
    }
    const main = deps.mainThread(bot.id);
    const chat = main ? store.taskByThread(bot.id, main) : undefined;
    return chat && !chat.background && !chat.routineRunId && chat.threadId !== task.threadId ? { bot, threadId: chat.threadId } : null;
  };

  const lineOf = (bot: BotRecord, task: TaskRecord, source: Message, extra: Pick<AutomationLine, "needsYou" | "copyOf"> = {}): AutomationLine => ({
    routineId: task.threadId, runId: source.id, name: task.openedBy && task.openedBy.botId !== bot.id ? task.openedBy.name : task.title,
    trigger: backgroundTrigger(task, bot.id), executionThreadId: task.threadId, scheduledFor: source.at, ...extra,
  });

  const already = (target: Target, line: Held) => store.messagesFor(target.threadId).some((message) =>
    message.automation?.executionThreadId === line.threadId && (line.kind === "reply" ? message.automation.runId === line.messageId && !message.automation.copyOf : message.automation.copyOf === line.messageId));

  /** False while the chat it goes to is busy. */
  const write = (line: Held): boolean => {
    const owner = apart(line.threadId);
    const target = owner ? targetOf(owner.bot, owner.task) : null;
    const source = owner ? store.messagesFor(line.threadId).find((message) => message.id === line.messageId) : undefined;
    if (!owner || !target || !source) return true;
    if (deps.busy(target.bot.id, target.threadId)) return false;
    if (already(target, line)) return true;
    const speaker = target.room ? { from: { botId: target.bot.id, name: target.bot.name, color: target.bot.color } } : {};
    if (line.kind === "card") {
      const named = deps.waitingCardText(source, target.threadId);
      if (!named && !source.card) return true;
      const automation = lineOf(owner.bot, owner.task, source, { needsYou: true, copyOf: source.id });
      store.appendMessage(target.threadId, named ? { role: "bot", kind: "text", text: named, automation, ...speaker } : { role: "bot", kind: "options", card: { ...source.card! }, automation, ...speaker });
      if (named) deps.wrote(target.bot, target.threadId);
      store.patchTask(target.bot.id, target.threadId, { unread: true });
      deps.notify("question", target.bot, target.threadId, named ?? source.card!.title);
      return true;
    }
    const text = deps.reportText(source);
    if (text === null) return true;
    store.appendMessage(target.threadId, {
      role: "bot", kind: "text", text, ...speaker,
      ...(source.attachments?.length ? { attachments: source.attachments } : {}),
      automation: lineOf(owner.bot, owner.task, source),
    });
    deps.wrote(target.bot, target.threadId);
    if (!target.room) store.patchTask(target.bot.id, target.threadId, { unread: true });
    deps.notify("done", target.bot, target.threadId, text);
    return true;
  };

  const flush = () => { for (const [key, line] of held) if (write(line)) held.delete(key); dropAfterTurns(); };
  const hold = (line: Held) => { held.set(`${line.kind}:${line.messageId}`, line); flush(); };

  /** The person dropped a card's copy (wrote past it, or it closed) once the thread that asked had stopped working: the
   * card it copies is dropped too, so that thread no longer waits on them where they can't see it. */
  const dropSource = (copy: Message, copyThread: string) => {
    const sourceThread = copy.automation?.executionThreadId, copyOf = copy.automation?.copyOf;
    if (!sourceThread || !copyOf || !copy.card?.dismissed || liveCardKind(copy.card) !== null) return;
    const owner = apart(sourceThread);
    const source = owner && store.messagesFor(sourceThread).find((line) => line.id === copyOf);
    if (!owner || !source?.card || liveCardKind(source.card) === null) return;
    if (deps.busy(owner.bot.id, sourceThread)) { droppedWhileBusy.set(copy.id, copyThread); return; }
    store.patchMessage(sourceThread, source.id, { card: { ...copy.card } });
  };
  const droppedWhileBusy = new Map<string, string>();
  const dropAfterTurns = () => {
    const waiting = [...droppedWhileBusy];
    droppedWhileBusy.clear();
    for (const [copyId, copyThread] of waiting) {
      const copy = store.messagesFor(copyThread).find((line) => line.id === copyId);
      if (copy) dropSource(copy, copyThread);
    }
  };

  store.onChange((change) => {
    if (change.type !== "message" && change.type !== "message.patch") return;
    const { message, threadId } = change;
    if (change.type === "message.patch" && message.kind === "options") dropSource(message, threadId);
    if (message.automation) return;
    const owner = apart(threadId);
    if (!owner) return;
    const ended = said(message) && (message.turnTerminal === true || message.webhookPost === true);
    if (ended && !held.has(`reply:${message.id}`)) return hold({ kind: "reply", threadId, messageId: message.id });
    const option = message.kind === "options" && Boolean(message.card?.requestId);
    if (!option && message.kind !== "signin" && message.kind !== "connector" && message.kind !== "secret") return;
    const target = targetOf(owner.bot, owner.task);
    if (!target || target.room) return;
    if (change.type === "message") {
      if (option ? !message.card!.autoApplied : deps.waitingCardText(message, target.threadId)) hold({ kind: "card", threadId, messageId: message.id });
      return;
    }
    const copy = store.messagesFor(target.threadId).find((line) => line.automation?.executionThreadId === threadId && line.automation.copyOf === message.id);
    if (!copy) return;
    if (option && JSON.stringify(copy.card) !== JSON.stringify(message.card)) store.patchMessage(target.threadId, copy.id, { card: { ...message.card! } });
    if (!option && copy.automation?.needsYou && !deps.waitingCardText(message, target.threadId)) {
      const { needsYou: _settled, ...line } = copy.automation;
      store.patchMessage(target.threadId, copy.id, { automation: line });
    }
  });

  return { flush };
}

const BOT_MADE_TITLE = /^(?:Updates|What .+ can do|.+ · Results)$/u;

/** A chat a bot made by itself before only the person made chats: one a bot opened, one a Bot API caller opened, and the
 * automatic results, updates and intro chats. Hidden only while the person never wrote there; nothing is deleted. */
export function botMadeChat(task: TaskRecord): boolean {
  if (task.background || task.routineRunId || task.askedAt !== undefined || task.pinned || task.sharedChat || task.private) return false;
  return Boolean(task.openedBy || task.botApi || BOT_MADE_TITLE.test(task.title));
}

export function hideBotMadeChats(store: Pick<Store, "bots" | "patchTask">, mainThread: (botId: string) => string | undefined): number {
  let hidden = 0;
  for (const bot of store.bots) {
    const keep = new Set([bot.threadId, mainThread(bot.id)]);
    for (const task of bot.tasks ?? []) {
      if (keep.has(task.threadId) || !botMadeChat(task)) continue;
      store.patchTask(bot.id, task.threadId, { background: true });
      hidden += 1;
    }
  }
  return hidden;
}
