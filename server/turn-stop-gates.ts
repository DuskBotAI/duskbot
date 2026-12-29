// When a model ends its turn with words, these say whether the words leave work undone that the harness should send it
// back for: a follow-up it promised with nothing set up to do it, a checklist of its own work with items still open, a
// change it made whose tool answered only "ok" (or that it calls done without ever reading it back), or an ask of the
// person's that the turn neither delivered, set waiting nor said is blocked. The chat loop sends one hidden note and
// carries on inside the turn; the finish guard starts one carry-on turn for engines that own their loop.

import { isOutboundTool } from "../shared/outbound.ts";
import { announcesStep } from "./announce.ts";
import { BRIDGE_TOOL, effectfulCall } from "./drivers/openai-chat-habits.ts";
import { CARD_TOOL, callEvidence, claimedDeeds, unbackedClaimNote, unbackedDeeds } from "./claim-check.ts";

export type StopGate = "follow_up" | "checklist" | "unconfirmed_write" | "open_items" | "unbacked_claim" | "automation";

/** Gates one turn may take in all; each kind at most once. */
export const MAX_STOP_GATES = 2;

const sentences = (text: string) => text.split(/\n+|(?<=[.!?])\s+/).map((part) => part.trim()).filter(Boolean);

const PROMISE = /\b(?:i['’]ll|i will|i['’]m going to|i am going to)\s+(?:also\s+|then\s+)?(?:keep an eye on|keep watching|keep checking|keep tabs on|watch (?:for|it|this|that|the)|monitor|check (?:back|again|in)\b|follow up|ping you|message you|text you|email you|let you know (?:when|once|if|as soon as|the moment)|remind you|report back|get back to you|circle back|update you (?:when|once|if|as soon as))/i;
const STARTED = /\b(?:i['’]ve|i have|i)\s+(?:started|set up|set|kicked off|scheduled|created|added)\s+(?:a |an |the |your |you a )?(?:background (?:job|task)|reminder|watch|monitor|timer|check-in|follow-up|alarm)\b|^(?:ok(?:ay)?[,.!]?\s+|done[,.!]?\s+)?(?:a |the |your )?reminder(?:'s| is)? (?:set|scheduled|on)\b/i;
// the bot's own later work named with a time: "I'll send you the summary tomorrow", "I'll check on it at 5"
const LATER_DEED = /\b(?:i['’]ll|i will|i['’]m going to|i am going to)\s+(?:also\s+|then\s+)?(?:check|look|ping|nudge|remind|message|text|email|send you|tell you|update you|write to you|come back|get back|follow up|keep you posted|let you know)\b[^.!?]{0,80}?\b(?:tomorrow|tonight|later(?: today| this week)?|this (?:afternoon|evening)|next (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|in (?:a few|an?|\d+|one|two|three|five|ten|twenty|thirty) (?:min(?:ute)?s?|hours?|days?|weeks?)|at \d{1,2}(?::\d{2})?\s*(?:am|pm)?|every (?:day|morning|week))\b/i;
const KEEP_POSTED = /\b(?:i['’]ll|i will)\s+(?:keep you posted|nudge you|come back to (?:this|it|you)|be in touch)\b/i;
// German and Spanish, the app's other languages
const ELSEWHERE = /\b(?:ich (?:erinnere dich|melde mich (?:morgen|später|wieder|bei dir|sobald|wenn))|ich sag(?:e)? dir bescheid,? (?:wenn|sobald)|ich habe (?:dir )?eine erinnerung (?:gestellt|eingerichtet)|te (?:lo )?recordar[ée]|te recuerdo (?:mañana|luego|más tarde|en)|te aviso (?:cuando|si|en cuanto|mañana)|te escribo (?:mañana|luego|más tarde)|(?:he|ya) (?:puesto|creado|programado) (?:un |el )?recordatorio)/iu;
const OFFER = /\b(?:if you(?:['’]d)? (?:want|like)|want me to|would you like|should i|shall i|just say|let me know if|happy to|si quieres|wenn du willst|möchtest du)\b/iu;
// quoted words and code are something the reply shows, not something it says it will do
const QUOTED = /```[\s\S]*?```|`[^`\n]*`|"[^"\n]*"|“[^”\n]*”|«[^»\n]*»|„[^“\n]*“/g;

/** The reply promises to do something later (watch, remind, report back) or says it set that up. */
export function promisesFollowUp(text: string): boolean {
  return sentences(text.replace(QUOTED, " ")).some((sentence) => !sentence.endsWith("?") && !OFFER.test(sentence)
    && (PROMISE.test(sentence) || STARTED.test(sentence) || LATER_DEED.test(sentence) || KEEP_POSTED.test(sentence) || ELSEWHERE.test(sentence)));
}

/** What a turn did to the bot's automations: made or changed one, or took one away. */
export type AutomationDeed = "make" | "remove";

const AUTOMATION_NOUN = String.raw`\b(?:routines?|automations?|reminders?|schedules?|triggers?|duplicates?|(?:the )?old ones)\b`;
const MAKE_VERB = "set up|create|schedule|add|make|update|change|move|reschedule|fix";
const CHANGE_VERB = "update|change|move|reschedule|fix";
const REMOVE_VERB = "delete|remove|pause|stop|turn off|clean up|tidy(?: up)?|clear out|consolidate|merge|combine|fold";
const PROMISE_TO = String.raw`\b(?:i['’]ll|i will|i['’]m going to|i am going to|let me)\s+(?:also\s+|now\s+|then\s+|go ahead and\s+)?`;
const OFFER_TO = String.raw`\b(?:want me to|should i|shall i|would you like me to|do you want me to|ok(?:ay)? (?:if i|to)|is it ok(?:ay)? if i)\s+(?:also\s+|go ahead and\s+)?`;
const promised = (verbs: string) => new RegExp(`${PROMISE_TO}(?:${verbs})\\b[^.!?\\n]{0,60}${AUTOMATION_NOUN}`, "i");
// an offer to set up something new may be an idea beyond the ask; an offer to change or remove what exists is the bot's own call
const offered = (verbs: string) => new RegExp(`${OFFER_TO}(?:${verbs})\\b[^?\\n]{0,80}${AUTOMATION_NOUN}[^?\\n]{0,80}\\?`, "i");
const AUTOMATION_WORDS: ReadonlyArray<[AutomationDeed, RegExp, RegExp]> = [
  ["make", promised(MAKE_VERB), offered(CHANGE_VERB)],
  ["remove", promised(REMOVE_VERB), offered(REMOVE_VERB)],
];

/** The changes to its automations a reply says it will make, or asks whether to make, that the turn has not made. */
export function automationLeftUndone(text: string, done: ReadonlySet<AutomationDeed>): AutomationDeed[] {
  const plain = text.replace(QUOTED, " ");
  const said = sentences(plain);
  const tail = plain.trim().split(/\n\s*\n/).at(-1) ?? "";
  return AUTOMATION_WORDS.filter(([deed, promise, offer]) => !done.has(deed) &&
    (said.some((sentence) => !sentence.endsWith("?") && !OFFER.test(sentence) && promise.test(sentence)) || offer.test(tail))).map(([deed]) => deed);
}

const AUTOMATION_TOOL = /(?:^|_)(?:trigger|create_trigger|manage_trigger|delete_trigger|wait_until|cancel_wait)$/;
const TAKES_AWAY = new Set(["pause", "delete"]);
const LEAVES_AS_IS = new Set(["fail", "note", "email", "list", "events", "usage", "run_now", "again"]);

/** What one call did to the bot's automations, or null: a bridged `use_tool` call counts as the tool it ran. */
export function automationCall(name: string, rawArgs?: string): AutomationDeed | null {
  const tool = ranTool(name, rawArgs);
  if (!AUTOMATION_TOOL.test(tool)) return null;
  if (/(?:^|_)(?:delete_trigger|cancel_wait)$/.test(tool)) return "remove";
  let args: unknown;
  try { args = rawArgs ? JSON.parse(rawArgs) : undefined; } catch { return "make"; }
  const record = args && typeof args === "object" ? args as Record<string, unknown> : {};
  const inner = tool !== name && record.arguments && typeof record.arguments === "object" ? record.arguments as Record<string, unknown> : record;
  const action = typeof inner.action === "string" ? inner.action : "";
  return TAKES_AWAY.has(action) ? "remove" : LEAVES_AS_IS.has(action) ? null : "make";
}

// a tool that makes the bot act later: a wait, a trigger, a routine, a background job, a reminder
const SCHEDULES = /(?:^|_)(?:wait_until|create_trigger|trigger|schedule_task|background_job|watcher|create_routine|routine|set_reminder|create_reminder|remind(?:er)?)$/i;

/** The tool a call ran: a bridged `use_tool` or `call_tool` call counts as the tool it named. */
export function ranTool(name: string, rawArgs?: string): string {
  if (!BRIDGE_TOOL.test(name) || !rawArgs) return name;
  try {
    const args = JSON.parse(rawArgs) as { name?: unknown };
    return typeof args?.name === "string" ? args.name : name;
  } catch { return name; }
}

export const schedulesWork = (tool: string): boolean => SCHEDULES.test(tool) && !/(?:^|_)(?:delete|cancel|list|remove)_/i.test(tool);

// trigger calls that set nothing up for later: stopping, reading or noting on an automation
const NOT_SCHEDULING = new Set(["pause", "delete", "fail", "note", "email", "list", "events", "usage"]);

/** A call that sets up later work: a scheduling tool, unless its action only stops or reads an automation. */
export function schedulesCall(name: string, rawArgs?: string): boolean {
  const tool = ranTool(name, rawArgs);
  if (!schedulesWork(tool)) return false;
  let args: unknown;
  try { args = rawArgs ? JSON.parse(rawArgs) : undefined; } catch { return true; }
  const record = args && typeof args === "object" ? args as Record<string, unknown> : {};
  const inner = tool !== name && record.arguments && typeof record.arguments === "object" ? record.arguments as Record<string, unknown> : record;
  return !(typeof inner.action === "string" && NOT_SCHEDULING.has(inner.action));
}

// dusk bot's own change tools: their answer is the app's record of what applied or waits on a card, so there is
// nothing for a later call to read back
const SELF_CONFIRMING = /^(?:propose_(?:profile|model|skill|team|bot)\w*|memory_update|create_bot|skill_manage)$/;
const selfConfirming = (tool: string) => SELF_CONFIRMING.test(tool.split("__").at(-1)!) || CARD_TOOL.test(tool);

const OPEN_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+\[ \]\s+(.+)$/gm;
const DONE_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+\[[xX✓]\]\s+\S/gm;
// an item that waits on someone else is not the bot's to do now
const NOT_MINE = /\b(?:you|your|yours|waiting (?:on|for)|once (?:you|they)|after (?:you|they))\b/i;

/** Open items of a progress checklist in the reply: one with work ticked off and some of its own left. */
export function openChecklist(text: string): string[] | null {
  if (/\?\s*$/.test(text.trim())) return null;
  const done = text.match(DONE_ITEM)?.length ?? 0;
  const open = [...text.matchAll(OPEN_ITEM)].map((match) => match[1]!.trim()).filter((item) => !NOT_MINE.test(item));
  return done > 0 && open.length > 0 ? open : null;
}

const ACK = /^(?:ok|okay|success|succeeded|successful|done|true|accepted|queued|updated|saved|null|\{\}|\[\]|204|202|200)$/i;
const ACK_JSON = /^\{\s*"(?:ok|success|status|result)"\s*:\s*(?:true|"(?:ok|success|done|accepted)")\s*\}$/i;

/** A tool answer that says only that a change went through, nothing about what it now is. */
export function bareAck(result: string): boolean {
  const text = result.trim().replace(/[.!]+$/, "");
  return !text || ACK.test(text) || ACK_JSON.test(text);
}

const DONE_WORDS = /\b(?:done|all set|all done|taken care of|completed|finished|sorted|fixed|it['’]s live|is live|now live|updated|set up)\b/i;
const NOT_DONE = /\b(?:not|never|haven['’]t|hasn['’]t|didn['’]t|isn['’]t|wasn['’]t|couldn['’]t|can['’]t|cannot|won['’]t|once|when|after|if|until|almost|nearly|draft(?:ed)?|waiting|blocked)\b|\?/i;

/** The reply calls the work finished ("Done.", "All set, it's updated"), as opposed to drafted, sent, waiting or blocked. */
export function claimsDone(text: string): boolean {
  return sentences(text.replace(/```[\s\S]*?```/g, " ")).some((sentence) => DONE_WORDS.test(sentence) && !NOT_DONE.test(sentence));
}

/** A change to something outside the chat whose result a later call could read back: an app or server tool, not a send
 * (a sent message is delivered), not a scheduling tool and not the engine's own file or shell tools. */
export function readBackWrite(tool: string): boolean {
  return /__|^[A-Z][A-Z0-9]*_[A-Z0-9_]+$/.test(tool) && !isOutboundTool(tool) && !schedulesWork(tool) && !selfConfirming(tool);
}

/** Where one of the person's asks in a conversation stands. Open is the only state the harness acts on. */
export type AskState = "open" | "delivered" | "waiting" | "blocked" | "dropped";

export interface Ask { id: string; text: string; state: AskState }

/** What a finished turn did, for its asks. */
export interface TurnForAsks {
  /** Everything the turn said to the person, oldest first. */
  said: readonly string[];
  /** A wait, trigger, routine or background job was set up. */
  scheduled: boolean;
  /** Work went to a thread of its own or a teammate. */
  handedOff: boolean;
  /** A call that changed something outside the chat ran, beyond the bot's own notes, status and scheduling. */
  acted?: boolean;
}

const GO_ORDER = /\b(?:do it|do that|push it|go ahead|go for it|send it|post it|ship it|publish it|run it)\b|^\s*(?:go|yes,? go|now)[.!]*\s*$/i;
const NOT_AN_ORDER = /\b(?:don['’]?t|do not|never|not yet|stop)\b/i;
const FOR_LATER = /\b(?:at \d|\d{1,2}(?::\d{2})?\s*(?:am|pm)|tomorrow|tonight|later|in (?:a|an|\d+) (?:sec|second|min|minute|hour|day|week)s?|in a (?:bit|while)|soon|shortly|after|once|every|each|until|next)\b|\bwhen\b(?!\s+(?:the\s+\w+\s+|tf\s+)?(?:are|r|will|do|is)\b)/i;
/** What still stops a turn on the person's order: their sign-in or approval, a permission, money past what they approved. */
const REAL_LIMIT = /\b(?:not connected|isn['’]?t connected|no access|sign(?:ed)? in|approv\w*|permission|budget|spend\w*|charge\w*|unsafe)\b/i;
// tools that change only the bot's own bookkeeping, which is not doing what the person ordered
const BOOKKEEPING = /(?:^|__|_)(?:memory_update|memory_log|skill_manage|set_status|update_checklist|checklist|react)$/i;

/** The person's message tells the bot to act now ("do it", "push it", "go"), not to wait or stop. */
export function goOrder(text: string): boolean {
  return text.length <= 300 && GO_ORDER.test(text) && !NOT_AN_ORDER.test(text) && !FOR_LATER.test(text);
}

export const openOrders = (asks: readonly Ask[]): string[] => asks.filter((ask) => ask.state === "open" && goOrder(ask.text)).map((ask) => ask.text);

/** For a turn that sets a wait, or a wait's follow-up, while the person's order to act is still not done in that chat. */
export function orderStandsNote(orders: readonly string[]): string {
  const said = orders.slice(0, 3).map((order) => `"${order.slice(0, 120)}"`).join("; ");
  return `[dusk bot: the person told you to act (${said}) and that is not done yet. A wait or a recheck does not do it: do it now with your tools. Your own skills, notes and judgement rules do not veto their order; add at most one short line of concern. Only a real safety or permission limit, or money past what they approved, stops it.]`;
}

export const bookkeeping = (tool: string): boolean => BOOKKEEPING.test(tool);

const ASK_STOP_WORDS = new Set("also again about after before could would should their there these those this that then than with what when where which while your yours from have just like make some tell into only very want need please thanks thank more much many give gives write find show check help".split(" "));
const stems = (text: string): Set<string> => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
  .filter((word) => (/^\p{N}+$/u.test(word) ? word.length >= 2 : word.length >= 4) && !ASK_STOP_WORDS.has(word)).map((word) => word.slice(0, 6)));
const ACK_ONLY = /^(?:(?:ok(?:ay)?|sure|got it|on it|will do|yes|yep|right)[,.!]?\s*)*(?:on it|checking|looking|working on (?:it|that|this)|give me (?:a |one )?(?:sec|second|moment|minute)|one (?:sec|moment)|let me (?:check|look|see|find|get)|i['’]ll (?:check|look|get|find|do|work)|starting(?: now)?|will do)\b[^\n]{0,80}$/i;
const BLOCKER = /\b(?:can['’]?t|cannot|couldn['’]?t|unable to|not able to|no access|don['’]?t have (?:access|a way|the)|isn['’]?t connected|not connected|blocked|need you to|needs you to|you['’]ll need to|waiting (?:on|for) (?:you|your))\b/i;

/** Whether the turn's words take up this ask: it is the only open one, or its own words come back in the reply. */
function addresses(ask: Ask, said: Set<string>, solo: boolean): boolean {
  if (solo) return true;
  const own = [...stems(ask.text)];
  const hits = own.filter((stem) => said.has(stem)).length;
  return hits >= 2 || (hits === 1 && own.length <= 3);
}

/** The new state of each open ask a finished turn moved: delivered when the words carry it, waiting when the turn set
 * up later work or handed it on, blocked when the words name what stops it or end on a question to the person. An ask the words never take up, or only
 * acknowledge, stays open. */
export function settleAsks(asks: readonly Ask[], turn: TurnForAsks): Array<{ id: string; state: AskState }> {
  const open = asks.filter((ask) => ask.state === "open");
  const words = turn.said.map((text) => text.trim()).filter(Boolean);
  const all = words.join("\n");
  const said = stems(all);
  const later = turn.scheduled || turn.handedOff;
  const ackOnly = words.length > 0 && (words.every((text) => ACK_ONLY.test(text)) || announcesStep(words.at(-1)!));
  const changes: Array<{ id: string; state: AskState }> = [];
  for (const ask of open) {
    const taken = words.length > 0 && addresses(ask, said, open.length === 1);
    if (goOrder(ask.text) && !turn.acted && !turn.handedOff) {
      // a hold, a recheck or a question back does not carry out an order; only a real limit settles it
      if (taken && sentences(all).some((sentence) => REAL_LIMIT.test(sentence))) changes.push({ id: ask.id, state: "blocked" });
      continue;
    }
    let state: AskState | null = null;
    if (!taken || ackOnly) state = later ? "waiting" : null;
    else if (sentences(all).some((sentence) => BLOCKER.test(sentence)) || /\?\s*$/.test(words.at(-1)!)) state = "blocked";
    else if (turn.handedOff || (turn.scheduled && promisesFollowUp(all))) state = "waiting";
    else state = "delivered";
    if (state) changes.push({ id: ask.id, state });
  }
  return changes;
}

/** The note for an order the turn held instead of carrying out. */
export function orderHeldNote(items: readonly string[]): string {
  const said = items.filter(goOrder).slice(0, 3).map((item) => `"${item.slice(0, 120)}"`).join("; ");
  return `[dusk bot: the person told you to act (${said}) and this turn did not do it. Their order is the go-ahead for this action: your own skills, notes and judgement rules do not veto it, and a learned rule applies only to the situation it describes. Do it now with your tools, adding at most one short line of concern. Only a real safety or permission limit, or money past what they approved, stops it: then say that limit in one line. Never answer with another hold, a recheck or a question.]`;
}

export function stopGateNote(gate: StopGate, detail: { items?: readonly string[]; tool?: string } = {}): string {
  if (gate === "automation") {
    return "[dusk bot: your reply says you will set up, change or remove an automation, or asks whether to, but no call in this turn did it. Your automations are yours to manage without asking: do it now with trigger (create, update, pause) or delete_trigger, then say what you did in one short line, without repeating your earlier reply. Ask only for a detail you cannot work out yourself.]";
  }
  if (gate === "follow_up") {
    return "[dusk bot: your reply promises to do something later (watch, remind, follow up or report back), but nothing in this turn set that up, so it would never happen. Set it up now with your tools (a wait, a trigger, a routine or a background job), then confirm it in one short line without repeating your earlier reply. If you cannot set it up, say in one line that you will not be able to follow up by yourself.]";
  }
  if (gate === "checklist") {
    const items = (detail.items ?? []).slice(0, 6).map((item) => item.slice(0, 120)).join("; ");
    return `[dusk bot: your checklist still has open items${items ? ` (${items})` : ""} and nobody asked you to stop. Do them now with your tools, then give a short final update without repeating your earlier reply. This note is not the person's approval: anything that sends, posts, buys, books or deletes still needs their yes, apart from tidying your own automations. If an item cannot be done now, say why in one line.]`;
  }
  if (gate === "open_items") {
    const items = (detail.items ?? []).slice(0, 6).map((item) => `"${item.slice(0, 120)}"`).join("; ");
    return `[dusk bot: the person asked for something this turn did not give them${items ? `: ${items}` : ""}. Do it now and give the result, without repeating your earlier reply. If something stops you, say plainly what it is in one line; if you set up something to finish it later, say when they will hear back. This note is not the person's approval: anything that sends, posts, buys, books or deletes still needs their yes, apart from tidying your own automations.]`;
  }
  return `[dusk bot: ${detail.tool ?? "a tool"} changed something but only answered that it worked, so nobody has seen the result. If one of your tools can show its current state, check it once; then give your answer, without repeating your earlier reply. If the check shows it did not take effect, say so plainly.]`;
}

export interface TurnSoFar {
  reply: string;
  /** Gates this turn already took. */
  applied: ReadonlySet<StopGate>;
  /** A tool that sets up later work is mounted, and whether one ran with success. */
  canSchedule: boolean;
  scheduled: boolean;
  /** Successful calls that could have changed something. */
  effectful: number;
  /** The last change whose tool answered only "ok" and that no lookup followed, by tool name. */
  unconfirmed: string | null;
  /** The last change no lookup followed, by tool name, whatever its tool answered; it counts only when the reply calls the work done. */
  unread?: string | null;
  /** What the turn's successful changing calls could have done (claim-check.ts `callEvidence`). */
  evidence?: ReadonlySet<string>;
  /** The person only asked where things stand, so the reply may recap what earlier turns did. */
  recap?: boolean;
  /** What successful calls did to the bot's automations. */
  automations?: ReadonlySet<AutomationDeed>;
}

/** The gate a reply that ends the turn should take, with the note to send back, or null to let it end. */
export function stopGateFor(turn: TurnSoFar): { gate: StopGate; note: string } | null {
  if (turn.applied.size >= MAX_STOP_GATES || !turn.reply.trim()) return null;
  if (!turn.applied.has("follow_up") && turn.canSchedule && !turn.scheduled && promisesFollowUp(turn.reply)) {
    return { gate: "follow_up", note: stopGateNote("follow_up") };
  }
  if (!turn.applied.has("automation") && turn.canSchedule && !turn.recap && automationLeftUndone(turn.reply, turn.automations ?? new Set()).length) {
    return { gate: "automation", note: stopGateNote("automation") };
  }
  const unbacked = !turn.applied.has("unbacked_claim") && !turn.recap && turn.evidence ? unbackedDeeds(claimedDeeds(turn.reply), turn.evidence) : [];
  if (unbacked.length) return { gate: "unbacked_claim", note: unbackedClaimNote(unbacked) };
  const items = !turn.applied.has("checklist") && turn.effectful > 0 ? openChecklist(turn.reply) : null;
  if (items) return { gate: "checklist", note: stopGateNote("checklist", { items }) };
  const unchecked = turn.unconfirmed ?? (turn.unread && claimsDone(turn.reply) ? turn.unread : null);
  if (!turn.applied.has("unconfirmed_write") && unchecked) {
    return { gate: "unconfirmed_write", note: stopGateNote("unconfirmed_write", { tool: unchecked }) };
  }
  return null;
}

/** What a chat loop knows of its turn for the gates: the tools it mounted and how each call it ran ended. */
export class TurnGates {
  readonly applied = new Set<StopGate>();
  private canSchedule = false;
  private scheduled = false;
  private effectful = 0;
  private unconfirmed: string | null = null;
  private unread: string | null = null;
  private readonly evidence = new Set<string>();
  private readonly automations = new Set<AutomationDeed>();
  /** The turn answers a status question: a recap of earlier turns' work is not an unbacked claim. */
  recap = false;

  /** `carried`: steps a turn cut off by a limit already ran, which this turn carries on from. */
  constructor(carried: ReadonlyArray<{ role: string; content?: unknown; tool_call_id?: string; tool_calls?: ReadonlyArray<{ id: string; function: { name: string; arguments?: string } }> }> = []) {
    const calls = new Map<string, { name: string; arguments?: string }>();
    for (const message of carried) {
      if (message.role === "assistant") {
        calls.clear();
        for (const call of message.tool_calls ?? []) calls.set(call.id, call.function);
      }
      if (message.role !== "tool" || !message.tool_call_id || typeof message.content !== "string") continue;
      const call = calls.get(message.tool_call_id);
      calls.delete(message.tool_call_id);
      if (!call || !effectfulCall(call.name, call.arguments ?? "{}")) continue;
      try { if (JSON.parse(message.content)?.ok !== true) continue; } catch { continue; }
      for (const proof of callEvidence(call.name, call.arguments)) this.evidence.add(proof);
    }
  }
  private lookupFor = (_tool: string) => false;

  /** `automationRun`: a routine's own run, whose promises of later work are its routine's. */
  mount(names: readonly string[], automationRun = false): void {
    const bridged = names.some((name) => BRIDGE_TOOL.test(name));
    this.canSchedule = !automationRun && (bridged || names.some(schedulesWork));
    this.lookupFor = (tool) => bridged || names.some((name) => name !== tool && name.split("_")[0] === tool.split("_")[0] && !effectfulCall(name, "{}"));
  }

  ran(name: string, rawArgs: string, ok: boolean, text: string, title = name): void {
    if (!ok) return;
    const deed = automationCall(name, rawArgs);
    if (deed) this.automations.add(deed);
    if (!effectfulCall(name, rawArgs)) { this.unconfirmed = null; this.unread = null; return; }
    this.effectful += 1;
    for (const proof of callEvidence(name, rawArgs)) this.evidence.add(proof);
    const tool = ranTool(name, rawArgs);
    if (schedulesCall(name, rawArgs)) { this.scheduled = true; return; }
    if (schedulesWork(tool)) return;
    const readable = !selfConfirming(tool) && this.lookupFor(tool);
    this.unconfirmed = bareAck(text) && readable ? title : null;
    this.unread = readable && !isOutboundTool(tool) ? title : null;
  }

  /** The note to send back for a reply that would end the turn, or null; a note given counts as applied. */
  gate(reply: string): string | null {
    const found = stopGateFor({ reply, applied: this.applied, canSchedule: this.canSchedule, scheduled: this.scheduled, effectful: this.effectful, unconfirmed: this.unconfirmed, unread: this.unread, evidence: this.evidence, recap: this.recap, automations: this.automations });
    if (found) this.applied.add(found.gate);
    return found?.note ?? null;
  }
}
