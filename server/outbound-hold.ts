import { randomUUID } from "node:crypto";

import { DECLINED_BEFORE, declinedBefore, sendKey } from "../shared/declined-sends.ts";

import { draftSent, editedEmailArguments, editedEmailReview, emailReviewOf, type EmailEdits, type EmailReview } from "../shared/email-review.ts";
import { editedMessageArguments, editedMessageReview, messageReviewOf, type MessageEdits, type MessageReview } from "../shared/message-review.ts";
import type { CheckEdits, CheckFields, CheckReview } from "../shared/check-extract.ts";
import type { ConnectorCall, OutboundPolicy } from "../shared/outbound.ts";
import { DEFAULT_OUTBOUND_POLICY, OUTBOUND_DEFAULT_CAP } from "../shared/outbound.ts";
import type { Notification } from "../shared/notification.ts";
import { isPurchaseTool, type PurchaseSummary } from "../shared/purchase.ts";
import { qboReviewText, type QboReview } from "../shared/qbo.ts";
import type { OptionCardData } from "../shared/wire.ts";
import { HELD_NOTE } from "./auto-approve.ts";
import { appendDecision } from "./decision-log.ts";
import { buildNotification } from "./notify.ts";
import { serverLine } from "./server-lines.ts";
import type { OutboundCounts } from "./outbound-counts.ts";
import type { CardEdits, OutboundRequestService } from "./outbound-requests.ts";
import { outboundCard } from "./outbound-requests.ts";
import type { BotRecord, GroupRecord, Store } from "./store.ts";
import { turnWaitedOnPerson } from "./waiting-on-person.ts";
import { PURCHASE_PASS_MS } from "./purchase-gate.ts";

/** How long a "Send on your behalf?" card waits on the person before it times out. */
export const OUTBOUND_HOLD_MS = 9 * 60_000;

/** The bot fields the hold reads. */
export type OutboundHoldBot = Pick<BotRecord, "id" | "name" | "color" | "outbound" | "avatarUrl" | "notifications">;

export interface OutboundHoldDeps {
  store: Pick<Store, "appendMessage" | "bot" | "messagesFor" | "patchMessage" | "setActivity" | "setTaskActivity" | "taskByThread">;
  dataDir: string;
  outboundRequests: OutboundRequestService;
  outboundCounts: OutboundCounts;
  /** How long a "Send on your behalf?" card waits before it times out. */
  holdMs: number;
  connectorThread: (botId: string, threadId: string) => { group?: GroupRecord } | null;
  activeGroupTurnForBot: (botId: string) => { threadId: string } | null;
  notify: (notification: Notification | null) => void;
}

export type OutboundHoldAnswer = { ok: true; approved: boolean } | { ok: false; text: string };
export type CheckHoldAnswer =
  | { ok: true; approved: boolean; edits: CheckEdits | null }
  | { ok: false; text: string };

export const CONFIRM_PURCHASE_TOOL = "confirm_purchase";
export const CONFIRM_CHECK_TOOL = "confirm_check";
export const CONFIRM_QBO_TOOL = "qbo_post_approved";
const PURCHASE_TITLE = serverLine(undefined, "server.purchase.title");
const PURCHASE_OPTIONS = ["Confirm purchase", "Cancel"];
const CHECK_TITLE = "Confirm check";
const CHECK_OPTIONS = ["Approve check", "Cancel"];
const QBO_TITLE = "Post to QuickBooks?";
const QBO_OPTIONS = ["Post to QuickBooks", "Cancel"];
const EMAIL_TITLE = serverLine(undefined, "server.emailReview.title");
const EMAIL_OPTIONS = ["Send email", "Don't send"];
const MESSAGE_TITLE = serverLine(undefined, "server.messageReview.title");
const POST_TITLE = serverLine(undefined, "server.messageReview.postTitle");
const MESSAGE_OPTIONS = ["Send", "Don't send"];
const POST_OPTIONS = ["Post", "Don't send"];
const SEND_TITLE = "Send on your behalf?";
export const APP_PURCHASE_REFUSAL = "dusk bot did not do this: it buys, books, subscribes or pays, which needs the person's confirmation first. Call confirm_purchase with the order summary (items and quantities, total with shipping, masked payment method, delivery address, expected delivery; a total of Free when nothing is paid). It shows the person a card and waits for their tap; once they confirm, make this call again, once. If they cancel, do not buy.";

function checkText(review: CheckReview): string {
  const f = review.fields;
  const flags = review.flags.length ? `Flags: ${review.flags.map((flag) => flag.code).join(", ")}` : "No validation flags";
  return [
    f.payee ? `Payee ${f.payee}` : "",
    f.amount_numeric != null ? `Amount ${f.amount_numeric}` : "",
    f.amount_written ? `Written ${f.amount_written}` : "",
    f.date ? `Date ${f.date}` : "",
    f.check_number ? `Check # ${f.check_number}` : "",
    f.memo ? `Memo ${f.memo}` : "",
    flags,
  ].filter(Boolean).join("\n");
}

/** What the card asks: a purchase to confirm, an email or a message to review, or any other send. */
type CardAsk = { kind: "purchase" } | { kind: "email"; email: EmailReview } | { kind: "draft"; draftId: string } | { kind: "message"; message: MessageReview } | { kind: "send" };

function cardAsk(calls: ConnectorCall[]): CardAsk {
  if (calls.some((call) => isPurchaseTool(call.slug))) return { kind: "purchase" };
  const email = emailReviewOf(calls);
  if (email) return { kind: "email", email };
  const draftId = draftSent(calls);
  if (draftId) return { kind: "draft", draftId };
  const message = messageReviewOf(calls);
  return message ? { kind: "message", message } : { kind: "send" };
}

/** How many sends a day go out on their own, or null when each waits on the card. At Full access a bot with no sending
 * rule of its own sends without asking, up to the default cap, except an email, which the person reviews first; a stored
 * rule is kept exactly as set. A purchase always waits on the card. */
function outboundDailyCap(rule: OutboundPolicy | undefined, fullAccess: boolean, opaque: boolean, ask: CardAsk): { cap: number; fullAccess: boolean } | null {
  if (ask.kind === "purchase") return null;
  if (fullAccess && rule === undefined) return ask.kind === "email" || ask.kind === "draft" ? null : { cap: OUTBOUND_DEFAULT_CAP, fullAccess: true };
  const policy = rule ?? DEFAULT_OUTBOUND_POLICY;
  return policy.policy === "allow" && !opaque ? { cap: policy.dailyCap, fullAccess: false } : null;
}

export function purchaseText(summary: PurchaseSummary): string {
  const items = summary.items.map((item) => `${item.quantity} × ${item.name}${item.price ? ` (${item.price})` : ""}`);
  return [summary.merchant, ...items, `Total ${summary.total}${summary.shipping ? `, shipping ${summary.shipping}` : ""}`,
    summary.paymentMethod ? `Paid with ${summary.paymentMethod}` : "", summary.address ? `Deliver to ${summary.address}` : "",
    summary.delivery ? `Arrives ${summary.delivery}` : ""].filter(Boolean).join("\n");
}

function emailText(email: EmailReview): string {
  const head = [`To ${email.to.join(", ")}`, email.cc?.length ? `Cc ${email.cc.join(", ")}` : "", email.subject ? `Subject ${email.subject}` : ""];
  return `${head.filter(Boolean).join("\n")}\n\n${email.body}`;
}

function messageText(message: MessageReview): string {
  return `${message.to ? `To ${message.to}\n\n` : ""}${message.text}`;
}

type CardInput = Pick<OptionCardData, "title" | "subtitle" | "options" | "email" | "messageReview" | "purchase" | "checkReview" | "qboReview" | "send"> & { outboundRequest: NonNullable<OptionCardData["outboundRequest"]> };
type Asked = { ok: true; messageId: string; edits: CardEdits | null } | { ok: false; text: string };

export interface OutboundHold {
  /** A send spends the day's allowance (Full access with no rule of its own, or "allow") or waits on the "Send on your behalf?" card. `fullAccess`: the turn runs at Full access.
   * An email the person edited on its card before Send goes out as edited: its call's arguments are rewritten in place. */
  hold(input: { bot: OutboundHoldBot; threadId: string; tool: string; calls: ConnectorCall[]; opaque: boolean; fullAccess: boolean; active: () => boolean;
    /** Reads a Gmail draft sent by id, so its card shows the text that goes out; null when it cannot be read. */
    readDraft?: (draftId: string) => Promise<EmailReview | null>;
    /** The mailbox an email goes out from, named on its card instead of the app. */
    emailApp?: string }): Promise<OutboundHoldAnswer>;
  /** At dispatch time: a send with an allowance reserves against its cap; otherwise the hold must have been approved. Throws the refusal text. */
  reserve(input: { bot: OutboundHoldBot; threadId: string; tool: string; calls: ConnectorCall[]; opaque: boolean; fullAccess: boolean; approved: boolean }): void;
  /** The "Confirm purchase" card for a purchase the bot makes in its browser. `recorded`: the person said to buy without
   * asking, so the card is posted as the receipt and nothing waits. */
  confirmPurchase(input: { bot: OutboundHoldBot; threadId: string; summary: PurchaseSummary; recorded: boolean; active: () => boolean }): Promise<OutboundHoldAnswer>;
  /** Side-by-side check review: image + editable fields; approve before any ledger write. */
  confirmCheck(input: {
    bot: OutboundHoldBot;
    threadId: string;
    review: CheckReview;
    /** Full fields including account number for edit application; never placed on the card. */
    privateFields: CheckFields;
    active: () => boolean;
  }): Promise<CheckHoldAnswer>;
  /** QBO posting preview: Purchase/Deposit lines; approve before any Intuit write. */
  confirmQboPost(input: {
    bot: OutboundHoldBot;
    threadId: string;
    review: QboReview;
    active: () => boolean;
  }): Promise<OutboundHoldAnswer>;
}

export function createOutboundHold(deps: OutboundHoldDeps): OutboundHold {
  const { store, outboundRequests, outboundCounts, connectorThread, activeGroupTurnForBot, notify } = deps;
  const DATA_DIR = deps.dataDir;
  const { holdMs } = deps;
  /** Per conversation, until when a confirmed purchase lets one app call that buys go ahead. */
  const purchasePasses = new Map<string, number>();
  const from = (bot: OutboundHoldBot, threadId: string) =>
    connectorThread(bot.id, threadId)?.group ? { from: { botId: bot.id, name: bot.name, color: bot.color } } : {};

  async function askOnCard(bot: OutboundHoldBot, threadId: string, tool: string, summary: string, active: () => boolean, input: CardInput): Promise<Asked> {
    const owner = connectorThread(bot.id, threadId);
    const reviews = input.checkReview ? "check" as const : input.messageReview ? "message" as const : "email" as const;
    const held = outboundRequests.open({ botId: bot.id, threadId, tool, timeoutMs: holdMs, reviews });
    const card = store.appendMessage(threadId, {
      role: "bot",
      kind: "options",
      ...from(bot, threadId),
      card: { ...input, requestId: held.requestId, tool, held: HELD_NOTE["approval.held.outbound"], heldCode: "approval.held.outbound" },
    });
    appendDecision(DATA_DIR, {
      threadId, requestId: held.requestId, botId: bot.id, botName: bot.name,
      tool, summary, decision: "card-shown", source: "outbound",
    });
    if (owner?.group) {
      if (activeGroupTurnForBot(bot.id)?.threadId === threadId) store.setActivity(bot.id, "waiting-on-you");
    } else if (store.taskByThread(bot.id, threadId)?.busy) {
      store.setTaskActivity(bot.id, threadId, "waiting-on-you");
    }
    notify(buildNotification("approval", bot, threadId, input.title === SEND_TITLE ? summary : `${input.title}\n${input.subtitle}`, { avatarUrl: bot.avatarUrl }));
    const answer = await held.answer;
    const edits = outboundRequests.edits(held.requestId);
    outboundRequests.forget(held.requestId);
    if (active()) {
      const waiting = store.bot(bot.id);
      if (owner?.group) {
        if (activeGroupTurnForBot(bot.id)?.threadId === threadId && turnWaitedOnPerson(waiting)) store.setActivity(waiting.id, "working");
      } else if (turnWaitedOnPerson(store.taskByThread(bot.id, threadId))) {
        store.setTaskActivity(bot.id, threadId, "working");
      }
    }
    if (answer === "allow") return { ok: true, messageId: card.id, edits };
    if (answer === "deny" && input.send) {
      const row = store.messagesFor(threadId).find((message) => message.id === card.id);
      if (row?.card?.send) store.patchMessage(threadId, row.id, { card: { ...row.card, send: { ...row.card.send, declined: true } } });
    }
    if (answer === "timeout" || answer === "replied") {
      const stale = store.messagesFor(threadId).find((message) => message.id === card.id);
      if (stale?.card && !stale.card.answered) {
        store.patchMessage(threadId, stale.id, { card: { ...stale.card, answered: "unavailable", dismissed: true } });
      }
    }
    const what = input.title === PURCHASE_TITLE ? "buy this" : input.title === CHECK_TITLE ? "approve this check" : "send this";
    return {
      ok: false,
      text: answer === "replied"
        ? `dusk bot did not ${what}: the person wrote in the chat instead of answering the card. Read their message and do what it says; if they clearly said to go ahead, ask again on a new card.`
        : answer === "timeout"
        ? `dusk bot did not ${what}: nobody answered the approval in time. Ask the user before trying again.`
        : `dusk bot did not ${what}: the user declined. Do not retry it; ask the user what they would like instead.`,
    };
  }

  /** The person's edits, written into the call that goes out and onto the card that stays in the chat. */
  function applyEdits(threadId: string, messageId: string, call: ConnectorCall, edited: Record<string, unknown> | null, shown: Pick<OptionCardData, "email" | "messageReview" | "subtitle">): void {
    if (!edited) return;
    const args = call.arguments as Record<string, unknown>;
    for (const key of Object.keys(args)) if (!(key in edited)) delete args[key];
    Object.assign(args, edited);
    const card = store.messagesFor(threadId).find((message) => message.id === messageId)?.card;
    if (card) store.patchMessage(threadId, messageId, { card: { ...card, ...shown } });
  }

  return {
    async hold({ bot: currentSender, threadId, tool: outboundTool, calls: outboundCalls, opaque, fullAccess, active, readDraft, emailApp }) {
      const refuseOutbound = (text: string): OutboundHoldAnswer => ({ ok: false, text });
      const ask = cardAsk(outboundCalls);
      const sent = sendKey(outboundCalls);
      if (declinedBefore(store.messagesFor(threadId), sent)) {
        appendDecision(DATA_DIR, { threadId, botId: currentSender.id, botName: currentSender.name, tool: outboundTool, decision: "auto-denied", source: "outbound", rule: "declined-before" });
        return refuseOutbound(DECLINED_BEFORE);
      }
      if (ask.kind === "purchase") {
        const until = purchasePasses.get(threadId);
        purchasePasses.delete(threadId);
        const confirmed = until !== undefined && until > Date.now();
        appendDecision(DATA_DIR, { threadId, botId: currentSender.id, botName: currentSender.name, tool: outboundTool,
          decision: confirmed ? "auto-approved" : "auto-denied", source: "outbound", rule: confirmed ? "purchase-confirmed" : "purchase-needs-summary" });
        return confirmed ? { ok: true, approved: true } : refuseOutbound(APP_PURCHASE_REFUSAL);
      }
      const allowance = outboundDailyCap(currentSender.outbound, fullAccess, opaque, ask);
      const { app, calls, summary } = outboundCard(outboundCalls);
      const capNote = (count: number, full: boolean) =>
        `dusk bot did not send this. ${currentSender.name} has reached its daily limit of ${count} outbound action${count === 1 ? "" : "s"}${full ? " at Full access" : ""}. Tell the user it was not sent, and ask them to ${full ? "set a sending rule" : "raise the limit"} under the bot's Permissions before trying again.`;
      if (allowance) {
        let today: number;
        try { today = outboundCounts.today(currentSender.id); }
        catch { return refuseOutbound("dusk bot did not send this: the daily allowance could not be read. Nothing was sent."); }
        if (today + outboundCalls.length > allowance.cap) {
          appendDecision(DATA_DIR, {
            threadId, botId: currentSender.id, botName: currentSender.name,
            tool: outboundTool, summary, decision: "auto-denied", source: "outbound", rule: `${allowance.fullAccess ? "full-access-cap" : "daily-cap"}:${allowance.cap}`,
          });
          return refuseOutbound(capNote(allowance.cap, allowance.fullAccess));
        }
        return { ok: true, approved: false };
      }
      const outboundRequest = { tool: outboundTool, app, calls };
      const draft = ask.kind === "draft" ? await readDraft?.(ask.draftId).catch(() => null) ?? null : null;
      const reviewed = ask.kind === "email" ? { ...ask.email, ...(emailApp ? { app: emailApp } : {}) } : null;
      const email = reviewed ?? (draft ? { ...draft, draft: true as const } : null);
      const card: CardInput = email
        ? { title: EMAIL_TITLE, subtitle: emailText(email), options: EMAIL_OPTIONS, email, outboundRequest }
        : ask.kind === "message"
          ? { title: ask.message.post ? POST_TITLE : MESSAGE_TITLE, subtitle: messageText(ask.message), options: ask.message.post ? POST_OPTIONS : MESSAGE_OPTIONS, messageReview: ask.message, outboundRequest }
        : { title: SEND_TITLE, subtitle: summary, options: ["Allow", "Deny"], outboundRequest };
      const asked = await askOnCard(currentSender, threadId, outboundTool, summary, active, { ...card, send: { key: sent } });
      if (!asked.ok) return refuseOutbound(asked.text);
      if (ask.kind === "draft" && asked.edits) return refuseOutbound("dusk bot did not send this: a saved draft goes out as saved, and the person changed it on the card. Update the draft with their changes first, then send it again.");
      if (ask.kind === "message" && asked.edits && ask.message.fixed) return refuseOutbound("dusk bot did not send this: its text is formatted for the app, and the person changed it on the card. Write it again with their changes, then send it.");
      if (reviewed && asked.edits) {
        const shown = editedEmailReview(reviewed, asked.edits as EmailEdits);
        applyEdits(threadId, asked.messageId, outboundCalls[0]!, editedEmailArguments(outboundCalls[0]!, asked.edits as EmailEdits), { email: shown, subtitle: emailText(shown) });
      }
      if (ask.kind === "message" && asked.edits) {
        const shown = editedMessageReview(ask.message, asked.edits as MessageEdits);
        applyEdits(threadId, asked.messageId, outboundCalls[0]!, editedMessageArguments(outboundCalls[0]!, asked.edits as MessageEdits), { messageReview: shown, subtitle: messageText(shown) });
      }
      return { ok: true, approved: true };
    },
    reserve({ bot: fresh, threadId, tool: outboundTool, calls: outboundCalls, opaque, fullAccess, approved: outboundApproved }) {
      const refuseDispatch: (text: string) => never = (text) => {
        throw new Error(text);
      };
      const allowance = outboundDailyCap(fresh.outbound, fullAccess, opaque, cardAsk(outboundCalls));
      if (allowance) {
        let reserved: number | null;
        try { reserved = outboundCounts.reserve(fresh.id, outboundCalls.length, allowance.cap); }
        catch { refuseDispatch("The daily allowance could not be saved. Nothing was sent."); }
        if (reserved === null) refuseDispatch("This bot has reached its daily outbound limit. Nothing was sent.");
        appendDecision(DATA_DIR, { threadId, botId: fresh.id, botName: fresh.name,
          tool: outboundTool, decision: "auto-approved", source: "outbound", rule: `${allowance.fullAccess ? "full-access" : "daily-allowance"}:${reserved}/${allowance.cap}` });
      } else if (!outboundApproved) {
        refuseDispatch("The outbound policy changed. Ask for approval again before sending.");
      }
    },
    async confirmPurchase({ bot, threadId, summary, recorded, active }) {
      const text = purchaseText(summary);
      if (recorded) {
        store.appendMessage(threadId, {
          role: "bot",
          kind: "options",
          ...from(bot, threadId),
          card: { title: "Purchase", subtitle: text, options: [], requestId: randomUUID(), tool: CONFIRM_PURCHASE_TOOL, purchase: { ...summary, recorded: true }, answered: "allow" },
        });
        appendDecision(DATA_DIR, { threadId, botId: bot.id, botName: bot.name, tool: CONFIRM_PURCHASE_TOOL, summary: text.slice(0, 240),
          decision: "auto-approved", source: "outbound", rule: "person-said-no-confirmation" });
        purchasePasses.set(threadId, Date.now() + PURCHASE_PASS_MS);
        return { ok: true, approved: true };
      }
      const asked = await askOnCard(bot, threadId, CONFIRM_PURCHASE_TOOL, text, active, {
        title: PURCHASE_TITLE, subtitle: text, options: PURCHASE_OPTIONS, purchase: summary, outboundRequest: { tool: CONFIRM_PURCHASE_TOOL, app: null, purchase: true },
      });
      if (!asked.ok) return { ok: false, text: asked.text };
      purchasePasses.set(threadId, Date.now() + PURCHASE_PASS_MS);
      return { ok: true, approved: true };
    },
    async confirmCheck({ bot, threadId, review, privateFields: _privateFields, active }) {
      const summary = checkText(review);
      const asked = await askOnCard(bot, threadId, CONFIRM_CHECK_TOOL, summary, active, {
        title: CHECK_TITLE,
        subtitle: summary,
        options: CHECK_OPTIONS,
        checkReview: review,
        outboundRequest: { tool: CONFIRM_CHECK_TOOL, app: null },
      });
      if (!asked.ok) {
        return {
          ok: false,
          text: asked.text
            .replace("buy this", "approve this check")
            .replace("send this", "approve this check"),
        };
      }
      const checkEdits = asked.edits && ("payee" in asked.edits || "amount_numeric" in asked.edits || "amount_written" in asked.edits
        || "date" in asked.edits || "memo" in asked.edits || "check_number" in asked.edits || "payer_bank" in asked.edits
        || "routing_number" in asked.edits || "account_number" in asked.edits || "micr_line" in asked.edits)
        ? asked.edits as CheckEdits
        : null;
      if (asked.messageId && checkEdits) {
        const card = store.messagesFor(threadId).find((message) => message.id === asked.messageId)?.card;
        if (card?.checkReview) {
          const nextFields = {
            ...card.checkReview.fields,
            ...checkEdits,
            account_number: card.checkReview.fields.account_number_masked,
            account_number_masked: card.checkReview.fields.account_number_masked,
          };
          store.patchMessage(threadId, asked.messageId, {
            card: {
              ...card,
              checkReview: { ...card.checkReview, fields: nextFields },
              subtitle: checkText({ ...card.checkReview, fields: nextFields }),
            },
          });
        }
      }
      return { ok: true, approved: true, edits: checkEdits };
    },
    async confirmQboPost({ bot, threadId, review, active }) {
      const summary = qboReviewText(review);
      const asked = await askOnCard(bot, threadId, CONFIRM_QBO_TOOL, summary, active, {
        title: QBO_TITLE,
        subtitle: summary,
        options: QBO_OPTIONS,
        qboReview: review,
        outboundRequest: { tool: CONFIRM_QBO_TOOL, app: "qbo" },
      });
      return asked.ok ? { ok: true, approved: true } : { ok: false, text: asked.text };
    },
  };
}

/** A send through the person's own mailbox: its review card, then the day's allowance. The refusal text, or null to send. */
export async function holdOwnEmail(hold: OutboundHold, input: { bot: OutboundHoldBot | null | undefined; threadId: string; call: ConnectorCall; mailbox: string; fullAccess: boolean; active: () => boolean }): Promise<string | null> {
  if (!input.bot) return "This bot no longer exists.";
  const base = { bot: input.bot, threadId: input.threadId, tool: input.call.slug, calls: [input.call], opaque: false, fullAccess: input.fullAccess };
  const answer = await hold.hold({ ...base, emailApp: input.mailbox, active: input.active });
  if (!answer.ok) return answer.text;
  try {
    hold.reserve({ ...base, approved: answer.approved });
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return null;
}
