// Twilio Programmable Messaging (SMS) on the person's own Account SID, Auth Token and number.
// Security: an inbound post is trusted only after X-Twilio-Signature matches the public https hook URL Twilio was given.
// Known open risk: an SMS sender number can be spoofed, so a text never answers an approval or question card, and
// every reply is capped and rate limited so a loop cannot run up the person's Twilio bill.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { InboundMessage, MessengerTransport } from "./bridge.ts";

export class SmsError extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.name = "SmsError";
    this.code = code;
  }
}

export const SMS_HOOK_PATH = /^\/hooks\/sms\/([\w-]{1,128})$/;
export const TWILIO_ACCOUNT_SID = /^AC[0-9a-fA-F]{32}$/;
export const TWILIO_AUTH_TOKEN = /^[0-9a-fA-F]{32}$/;
export const E164_PHONE = /^\+[1-9]\d{6,14}$/;
/** About five GSM-7 or ten UCS-2 segments. */
export const SMS_REPLY_MAX = 640;
const CUT_NOTE = " (Full reply in dusk bot.)";
export const SMS_SENDS_PER_HOUR = 30;
const HOOK_BODY_MAX = 64 * 1024;

export function twilioApiBase(env: NodeJS.ProcessEnv = process.env): string {
  const value = env.DUSK_TWILIO_API_URL;
  return value && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(value) ? value : "https://api.twilio.com";
}

export function normalizeE164(value: string): string | null {
  const trimmed = value.trim().replace(/[\s()-]/g, "");
  if (E164_PHONE.test(trimmed)) return trimmed;
  if (/^\d{10}$/.test(trimmed)) return `+1${trimmed}`;
  if (/^00[1-9]\d{6,14}$/.test(trimmed)) return `+${trimmed.slice(2)}`;
  return null;
}

/** Twilio signs `url + name + value` for each POST field in name order, HMAC-SHA1 under the Auth Token (API 2010-04-01). */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = url + Object.keys(params).sort().map((name) => name + params[name]).join("");
  return createHmac("sha1", authToken).update(data, "utf8").digest("base64");
}

export function twilioSignatureMatches(authToken: string | undefined, url: string, params: Record<string, string>, header: string | undefined): boolean {
  if (!authToken || !header || !url.startsWith("https://")) return false;
  const expected = Buffer.from(twilioSignature(authToken, url, params));
  const given = Buffer.from(header);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export interface TwilioApi {
  account(accountSid: string, authToken: string): Promise<{ sid: string; name: string }>;
  /** The account's numbers in E.164; only `phoneNumber` when it is given. */
  phoneNumbers(accountSid: string, authToken: string, phoneNumber?: string): Promise<string[]>;
  setSmsWebhook(accountSid: string, authToken: string, phoneNumber: string, smsUrl: string): Promise<void>;
  sendSms(accountSid: string, authToken: string, from: string, to: string, body: string): Promise<{ sid: string }>;
}

function basicAuth(accountSid: string, authToken: string): string {
  return `Basic ${Buffer.from(`${accountSid}:${authToken}`, "utf8").toString("base64")}`;
}

export function createTwilioApi(options: { env?: NodeJS.ProcessEnv; fetch?: typeof fetch } = {}): TwilioApi {
  const base = twilioApiBase(options.env);
  const fetcher = options.fetch ?? fetch;
  async function call<T>(accountSid: string, authToken: string, method: string, path: string, body?: URLSearchParams): Promise<T> {
    let response: Response;
    try {
      response = await fetcher(`${base}${path}`, {
        method,
        redirect: "error",
        headers: {
          authorization: basicAuth(accountSid, authToken),
          ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}),
          accept: "application/json",
        },
        ...(body ? { body: body.toString() } : {}),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new SmsError(0, "Twilio could not be reached.");
    }
    let json: { message?: string; code?: number; sid?: string; friendly_name?: string; incoming_phone_numbers?: Array<{ phone_number?: string }> };
    try { json = await response.json() as typeof json; } catch { throw new SmsError(response.status || 502, "Twilio answered with something that isn't JSON."); }
    if (!response.ok) throw new SmsError(response.status, json.message ?? "Twilio refused the request.");
    return json as T;
  }
  return {
    async account(accountSid, authToken) {
      const row = await call<{ sid: string; friendly_name?: string }>(accountSid, authToken, "GET", `/2010-04-01/Accounts/${encodeURIComponent(accountSid)}.json`);
      return { sid: row.sid, name: row.friendly_name?.trim() || "Twilio" };
    },
    async phoneNumbers(accountSid, authToken, phoneNumber) {
      const filter = phoneNumber ? `?PhoneNumber=${encodeURIComponent(phoneNumber)}` : "?PageSize=50";
      const row = await call<{ incoming_phone_numbers?: Array<{ phone_number?: string }> }>(
        accountSid, authToken, "GET", `/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/IncomingPhoneNumbers.json${filter}`,
      );
      return (row.incoming_phone_numbers ?? []).map((one) => normalizeE164(one.phone_number ?? "")).filter((one): one is string => one !== null && (!phoneNumber || one === phoneNumber));
    },
    async setSmsWebhook(accountSid, authToken, phoneNumber, smsUrl) {
      const row = await call<{ incoming_phone_numbers?: Array<{ phone_number?: string; sid?: string }> }>(
        accountSid, authToken, "GET",
        `/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(phoneNumber)}`,
      );
      const sid = (row.incoming_phone_numbers ?? []).find((one) => normalizeE164(one.phone_number ?? "") === phoneNumber)?.sid;
      if (!sid) throw new SmsError(422, "That Twilio number is not on this Account SID.");
      const params = new URLSearchParams({ SmsUrl: smsUrl, SmsMethod: "POST" });
      await call(accountSid, authToken, "POST", `/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/IncomingPhoneNumbers/${encodeURIComponent(sid)}.json`, params);
    },
    async sendSms(accountSid, authToken, from, to, body) {
      const params = new URLSearchParams({ From: from, To: to, Body: body });
      const row = await call<{ sid: string }>(accountSid, authToken, "POST", `/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, params);
      if (!row.sid) throw new SmsError(502, "Twilio did not return a message id.");
      return { sid: row.sid };
    },
  };
}

export interface SmsAccount { id: string; username: string; name: string }

/** The account's name and the number to answer on: `phoneNumber`, or the account's only number when it has one. */
export async function smsMe(api: TwilioApi, accountSid: string, authToken: string, phoneNumber?: string): Promise<SmsAccount> {
  const account = await api.account(accountSid, authToken);
  const numbers = await api.phoneNumbers(accountSid, authToken, phoneNumber);
  if (phoneNumber && !numbers.includes(phoneNumber)) {
    throw new SmsError(422, "That Twilio number is not on this Account SID. Buy or move the number in Twilio, then try again.");
  }
  if (!numbers.length) throw new SmsError(422, "This Twilio account has no phone number yet. Buy one that can send SMS in the Twilio Console, then try again.");
  if (numbers.length > 1 && !phoneNumber) throw new SmsError(422, `This Twilio account has ${numbers.length} numbers. Say which one the bot should answer on.`);
  const number = phoneNumber ?? numbers[0]!;
  return { id: number, username: number, name: account.name };
}

/** One message per reply: a long one is cut at a line or word and points to dusk bot. */
export function smsBody(text: string): string {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (clean.length <= SMS_REPLY_MAX) return clean;
  const room = SMS_REPLY_MAX - CUT_NOTE.length;
  let cut = clean.lastIndexOf("\n", room);
  if (cut < room / 2) cut = clean.lastIndexOf(" ", room);
  if (cut < room / 2) cut = room;
  return clean.slice(0, cut).trimEnd() + CUT_NOTE;
}

export function createSmsTransport(
  api: TwilioApi,
  credentials: (botId: string) => { accountSid: string; authToken: string; phoneNumber: string } | null,
  options: { now?: () => number; log?: (line: string) => void } = {},
): MessengerTransport {
  const now = options.now ?? Date.now;
  const sends = new Map<string, number[]>();
  function spend(botId: string): boolean {
    const recent = (sends.get(botId) ?? []).filter((at) => now() - at < 3_600_000);
    if (recent.length >= SMS_SENDS_PER_HOUR) { sends.set(botId, recent); return false; }
    sends.set(botId, [...recent, now()]);
    return true;
  }
  return {
    typingEveryMs: 0,
    async sendText(botId, chatId, text) {
      const one = credentials(botId);
      if (!one) throw new SmsError(401, "No Twilio credentials.");
      const body = smsBody(text);
      if (!body) return;
      if (!spend(botId)) { options.log?.(`SMS: ${SMS_SENDS_PER_HOUR} texts in the last hour; this reply stays in dusk bot.`); return; }
      await api.sendSms(one.accountSid, one.authToken, one.phoneNumber, chatId, body);
    },
    async sendChoices(botId, chatId, text) {
      await this.sendText(botId, chatId, `${text.trim()}\nAnswer it in dusk bot.`);
      return null;
    },
    async settleChoices() {},
    async sendFile(botId, chatId, file) {
      await this.sendText(botId, chatId, `File: ${file.name} (${file.mime}). Open dusk bot to see it.`);
    },
    async typing() {},
  };
}

export function parseTwilioForm(raw: Buffer, contentType: string | undefined): Record<string, string> | null {
  const type = (contentType ?? "").split(";")[0]!.trim().toLowerCase();
  if (type && type !== "application/x-www-form-urlencoded") return null;
  const params = new URLSearchParams(raw.toString("utf8"));
  const out: Record<string, string> = {};
  for (const [name, value] of params.entries()) out[name] = value;
  return out;
}

/** One inbound SMS as the bridge reads it, or null when the POST is not a message we handle. */
export function readSmsWebhook(
  params: Record<string, string>,
  context: { botId: string; twilioNumber: string; accountSid: string },
): InboundMessage | null {
  const from = normalizeE164(params.From ?? "");
  const to = normalizeE164(params.To ?? "");
  const sid = (params.MessageSid ?? params.SmsSid ?? "").trim();
  if (!from || !to || !/^[A-Z]{2}[0-9a-fA-F]{32}$/.test(sid) || to !== context.twilioNumber || params.AccountSid !== context.accountSid) return null;
  const body = (params.Body ?? "").replace(/\r\n/g, "\n").trim();
  const media = Number(params.NumMedia ?? "0");
  if (!body && !(media > 0)) return null;
  const text = body || `(Sent ${media === 1 ? "a picture or file" : `${media} pictures or files`} by MMS, which dusk bot can't open yet.)`;
  return {
    platform: "sms",
    botId: context.botId,
    chatId: from,
    chatKind: "dm",
    messageId: sid,
    sender: { id: from, name: from },
    text,
    files: [],
    addressed: true,
  };
}

/** An empty answer: Twilio sends no TwiML reply, the bot's answer goes out later through the Messages API. */
export function smsHookAnswer(res: ServerResponse, status: number): void {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
  res.end();
}

export async function readHookBody(req: IncomingMessage, maxBytes: number = HOOK_BODY_MAX): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > maxBytes) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

/** The newest Account SID and Auth Token in the person's own messages, so the model never has to copy the token. */
export function pastedTwilioCredentials(texts: readonly string[]): { accountSid?: string; authToken?: string } {
  const found: { accountSid?: string; authToken?: string } = {};
  for (const text of [...texts].reverse()) {
    found.accountSid ??= [...text.matchAll(/(?<![\w.-])(AC[0-9a-fA-F]{32})(?![\w.-])/g)].at(-1)?.[1];
    found.authToken ??= [...text.matchAll(/(?<![\w.-])([0-9a-fA-F]{32})(?![\w.-])/g)].at(-1)?.[1];
    if (found.accountSid && found.authToken) break;
  }
  return found;
}
