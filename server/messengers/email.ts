// A bot's chat email address (<handle>+chat@in.dusk.bot): mail to it opens or continues a conversation, and the bot's
// reply goes out from the person's own connected mailbox, threaded under the message it answers.
// Security: a From header can be forged, so a sender is believed only on the mail edge's verdict from the receiving
// MX (an aligned DKIM or SPF pass, or a DMARC pass for the From domain); mail without that verdict is dropped unread.
// Known open risk: a sender who controls the owner's own domain can still pass, so mail never answers an approval or
// question card, and replies go only to the claimed owner, one per message they send, capped per hour.
import { createHash, randomUUID } from "node:crypto";
import type { EdgeVerdict, ChatDelivery } from "../bot-mail.ts";
import { sendMessage } from "../email/client.ts";
import type { EmailService } from "../email/service.ts";
import type { InboundMessage, MessengerTransport } from "./bridge.ts";
import { conversationKey } from "./bridge.ts";
import type { MailThread, MessengerState } from "./state.ts";

export const EMAIL_REPLY_MAX = 8_000;
export const EMAIL_SENDS_PER_HOUR = 20;
const CUT_NOTE = "\n\n(The full reply is in dusk bot.)";
const MAX_TEXT = 20_000;
const MAX_FILES = 10;

/** What sending needs from the person's connected mailboxes. */
export interface ChatMailbox {
  /** The mailbox's address when it is connected and can send, else null. */
  sender(address: string): string | null;
  send(address: string, mail: { to: string; subject: string; text: string; inReplyTo?: string; references?: string; messageId: string; headers: Record<string, string> }): Promise<void>;
}

/** The person's connected mailboxes that can send, as Email replies use them. */
export function connectedMailboxes(service: Pick<EmailService, "store" | "guard">, allowed: () => boolean, send: typeof sendMessage = sendMessage): ChatMailbox & { addresses(): string[] } {
  const usable = (address: string) => {
    const account = allowed() ? service.store.get(address) : null;
    return account?.smtp ? account : null;
  };
  return {
    addresses: () => (allowed() ? service.store.list().filter((one) => one.smtp).map((one) => one.address) : []),
    sender: (address) => usable(address)?.address ?? null,
    async send(address, mail) {
      const account = usable(address);
      if (!account) throw new Error("That mailbox is no longer connected.");
      await send(account, service.guard, { to: [mail.to], subject: mail.subject, text: mail.text, messageId: mail.messageId, headers: mail.headers,
        ...(mail.inReplyTo ? { inReplyTo: mail.inReplyTo, references: mail.references ?? mail.inReplyTo } : {}) });
    },
  };
}

const domainOf = (address: string) => address.slice(address.lastIndexOf("@") + 1).toLowerCase();

/** Relaxed alignment without a public-suffix list: the same domain, or one inside the other. */
function aligned(a: string | undefined, b: string): boolean {
  if (!a) return false;
  const one = a.toLowerCase().replace(/^.*@/, "");
  return one === b || one.endsWith(`.${b}`) || b.endsWith(`.${one}`);
}

/** Whether the edge's verdict vouches for mail From this domain. No verdict, or a failed DMARC, never does. */
export function senderVerified(auth: EdgeVerdict | null | undefined, fromDomain: string): boolean {
  if (!auth || !fromDomain) return false;
  if (auth.dmarc?.result === "fail") return false;
  if (auth.dmarc?.result === "pass" && (!auth.dmarc.from || aligned(auth.dmarc.from, fromDomain))) return true;
  if (auth.dkim.some((one) => one.result === "pass" && aligned(one.domain, fromDomain))) return true;
  return auth.spf?.result === "pass" && aligned(auth.spf.mailfrom, fromDomain);
}

type Headers = Map<string, unknown>;
const headerText = (headers: Headers, name: string): string => {
  const value = headers.get(name);
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && "value" in (value as object)) return String((value as { value: unknown }).value);
  return String(value);
};

/** Why this is machine mail the bot must never answer (auto-replies, bounces, lists and bulk mail), or null. */
export function machineMail(headers: Headers, envelopeFrom: string | undefined): string | null {
  const auto = headerText(headers, "auto-submitted").trim().toLowerCase();
  if (auto && !auto.startsWith("no")) return "auto-submitted";
  if (/^(?:bulk|list|junk|auto_reply)$/i.test(headerText(headers, "precedence").trim())) return "bulk";
  // mailparser 3 gathers every List-* header under one "list" key
  if (["list", "list-id", "list-unsubscribe", "list-post"].some((name) => headers.has(name))) return "list";
  if (["x-autoreply", "x-autorespond"].some((name) => headers.has(name))) return "auto-submitted";
  const envelope = (envelopeFrom ?? "").trim();
  if (envelope === "" || envelope === "<>" || /^(?:mailer-daemon|postmaster)@/i.test(envelope)) return "bounce";
  return null;
}

/** The new part of a reply: quoted lines and the client's "On … wrote:" tail cut off. */
export function freshText(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*On .{4,300}wrote:\s*$/i.test(line) || /^-{2,}\s*Original Message\s*-{2,}$/i.test(line.trim()) || /^_{8,}$/.test(line.trim())) break;
    if (/^\s*>/.test(line)) continue;
    out.push(line);
  }
  return out.join("\n").trim();
}

const ids = (value: string) => [...value.matchAll(/<[^<>\s]{1,250}>/g)].map((one) => one[0]);

/** Where a message sits: the first message of its thread, so a reply to the bot's reply lands in the same conversation. */
export function threadRoot(messageId: string, inReplyTo: string, references: string): string {
  return ids(references)[0] ?? ids(inReplyTo)[0] ?? messageId;
}

export function emailChatId(sender: string, root: string): string {
  return `m${createHash("sha256").update(`${sender.toLowerCase()}|${root}`).digest("hex").slice(0, 32)}`;
}

export interface ReadChatMail {
  message: InboundMessage;
  thread: MailThread;
}

/** One message for the chat address, read into what the bridge takes; a string says why it was dropped. */
export async function readChatMail(
  delivery: ChatDelivery,
  context: { botId: string; edgeDomain: string; sentByBot(messageId: string): boolean; now(): number },
): Promise<ReadChatMail | string> {
  const { simpleParser } = await import("mailparser");
  const parsed = await simpleParser(delivery.raw, { skipImageLinks: true, skipTextLinks: true, skipHtmlToText: false });
  const headers = parsed.headers as unknown as Headers;
  const machine = machineMail(headers, delivery.from);
  if (machine) return machine;
  const senders = parsed.from?.value ?? [];
  const address = senders.length === 1 ? senders[0]!.address?.trim().toLowerCase() ?? "" : "";
  if (!/^[^\s@<>()",;:]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(address)) return "no sender";
  const fromDomain = domainOf(address);
  if (fromDomain === context.edgeDomain.toLowerCase() || fromDomain.endsWith(`.${context.edgeDomain.toLowerCase()}`)) return "from a bot address";
  if (!senderVerified(delivery.auth, fromDomain)) return "failed authentication";
  const messageId = ids(parsed.messageId ?? "")[0] ?? `<${createHash("sha256").update(delivery.raw).digest("hex").slice(0, 40)}@dusk.invalid>`;
  if (context.sentByBot(messageId)) return "own reply";
  const inReplyTo = headerText(headers, "in-reply-to");
  const references = ids(headerText(headers, "references")).slice(-20);
  const root = threadRoot(messageId, inReplyTo, references.join(" "));
  const chatId = emailChatId(address, root);
  const subject = (parsed.subject ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 300);
  const body = freshText(parsed.text ?? "").slice(0, MAX_TEXT);
  const files = parsed.attachments.filter((file) => file.contentDisposition !== "inline" || file.filename).slice(0, MAX_FILES).map((file, index) => ({
    name: file.filename || `attachment-${index + 1}`,
    mime: file.contentType || "application/octet-stream",
    size: file.size,
    fetch: async () => ({ bytes: file.content, mime: file.contentType || "application/octet-stream" }),
  }));
  const firstLine = body.split("\n").find((line) => line.trim())?.trim() ?? "";
  const text = [subject && !/^(?:re|fwd?|aw|sv)\s*:/i.test(subject) && body ? `Subject: ${subject}` : "", body || (files.length ? "" : subject)].filter(Boolean).join("\n\n");
  if (!text && !files.length) return "empty";
  const name = senders[0]!.name?.trim().slice(0, 200) || address;
  return {
    message: {
      platform: "email", botId: context.botId, chatId, chatKind: "dm", messageId, sender: { id: address, name }, text, files, addressed: true,
      pairText: /^[A-Za-z0-9]{6,32}$/.test(firstLine) ? firstLine : subject,
    },
    thread: {
      botId: context.botId, chatId, to: address, subject: subject || "dusk bot",
      messageId, references: [...references.filter((one) => one !== messageId), messageId].slice(-20), at: context.now(),
    },
  };
}

/** One reply per message: cut to a readable length, with a pointer to the rest. */
export function emailBody(text: string): string {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (clean.length <= EMAIL_REPLY_MAX) return clean;
  const room = EMAIL_REPLY_MAX - CUT_NOTE.length;
  let cut = clean.lastIndexOf("\n", room);
  if (cut < room / 2) cut = clean.lastIndexOf(" ", room);
  if (cut < room / 2) cut = room;
  return clean.slice(0, cut).trimEnd() + CUT_NOTE;
}

const replySubject = (subject: string) => (/^re\s*:/i.test(subject) ? subject : `Re: ${subject}`);

export function createEmailTransport(deps: {
  state: MessengerState;
  mailbox: ChatMailbox;
  /** The bot's owner address and the connected mailbox replies go out from, once claimed. */
  route(botId: string): { owner?: string; mailbox?: string; botName: string } | null;
  edgeDomain(): string;
  now?: () => number;
  log?: (line: string) => void;
}): MessengerTransport {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? (() => {});
  const sends = new Map<string, number[]>();
  function spend(botId: string): boolean {
    const recent = (sends.get(botId) ?? []).filter((at) => now() - at < 3_600_000);
    if (recent.length >= EMAIL_SENDS_PER_HOUR) { sends.set(botId, recent); return false; }
    sends.set(botId, [...recent, now()]);
    return true;
  }
  return {
    typingEveryMs: 0,
    async sendText(botId, chatId, text) {
      const route = deps.route(botId);
      const body = emailBody(text);
      if (!route || !body) return;
      const key = conversationKey("email", botId, chatId);
      const thread = deps.state.mailThread(key);
      const to = thread?.to ?? chatId;
      if (!route.owner || to !== route.owner) { log("Email: a reply to someone other than the bot's owner stays in dusk bot."); return; }
      if (domainOf(to) === deps.edgeDomain().toLowerCase()) return;
      const from = route.mailbox ? deps.mailbox.sender(route.mailbox) : null;
      if (!from) { log("Email: no connected mailbox can send this reply, so it stays in dusk bot."); return; }
      if (thread && thread.answered === thread.messageId) { log("Email: that message was already answered; this reply stays in dusk bot."); return; }
      if (!spend(botId)) { log(`Email: ${EMAIL_SENDS_PER_HOUR} replies in the last hour; this one stays in dusk bot.`); return; }
      if (thread && !deps.state.claimMailReply(key)) return;
      const messageId = `<${randomUUID()}@${domainOf(from)}>`;
      deps.state.addMailSent(messageId);
      await deps.mailbox.send(from, {
        to,
        subject: thread ? replySubject(thread.subject) : `From ${route.botName}`,
        text: body,
        ...(thread ? { inReplyTo: thread.messageId, references: thread.references.join(" ") } : {}),
        messageId,
        headers: { "Auto-Submitted": "auto-replied" },
      });
    },
    async sendChoices(botId, chatId, text) {
      await this.sendText(botId, chatId, `${text.trim()}\n\nAnswer it in dusk bot.`);
      return null;
    },
    async settleChoices() {},
    async sendFile() {},
    async typing() {},
  };
}
