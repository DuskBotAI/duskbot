// Twilio Programmable Messaging (SMS). Bring-your-own Account SID, auth token and Twilio number.
// Inbound: Twilio POSTs form fields to /hooks/sms/:botId; X-Twilio-Signature is checked against the
// public hook URL before the body is trusted. Outbound: Messages.json with HTTP Basic (SID:token).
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
/** Twilio Account SID. */
export const TWILIO_ACCOUNT_SID = /^AC[0-9a-fA-F]{32}$/;
/** Twilio auth tokens are 32 hex characters. */
export const TWILIO_AUTH_TOKEN = /^[0-9a-fA-F]{32}$/;
/** E.164 phone number. */
export const E164_PHONE = /^\+[1-9]\d{6,14}$/;
const TEXT_MAX = 1600;
const HOOK_BODY_MAX = 256 * 1024;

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

/** Twilio signs `url + name + value` for each POST field in lexicographic name order (docs 2010-04-01). */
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
  /** Validates SID+token and returns the account friendly name when present. */
  account(accountSid: string, authToken: string): Promise<{ sid: string; name: string }>;
  /** Confirms the Twilio number is on this account (Incoming Phone Numbers). */
  phoneOnAccount(accountSid: string, authToken: string, phoneNumber: string): Promise<boolean>;
  /** Points the Twilio number's SMS webhook at our public door (best-effort). */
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
    async phoneOnAccount(accountSid, authToken, phoneNumber) {
      const row = await call<{ incoming_phone_numbers?: Array<{ phone_number?: string; sid?: string }> }>(
        accountSid, authToken, "GET",
        `/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(phoneNumber)}`,
      );
      return (row.incoming_phone_numbers ?? []).some((one) => normalizeE164(one.phone_number ?? "") === phoneNumber);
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

export async function smsMe(api: TwilioApi, accountSid: string, authToken: string, phoneNumber: string): Promise<SmsAccount> {
  const account = await api.account(accountSid, authToken);
  if (!(await api.phoneOnAccount(accountSid, authToken, phoneNumber))) {
    throw new SmsError(422, "That Twilio number is not on this Account SID. Buy or move the number in Twilio, then try again.");
  }
  return { id: phoneNumber, username: phoneNumber, name: account.name };
}

function splitSms(text: string): string[] {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  if (clean.length <= TEXT_MAX) return [clean];
  const parts: string[] = [];
  let rest = clean;
  while (rest.length > TEXT_MAX) {
    let cut = rest.lastIndexOf("\n", TEXT_MAX);
    if (cut < TEXT_MAX / 2) cut = rest.lastIndexOf(" ", TEXT_MAX);
    if (cut < TEXT_MAX / 2) cut = TEXT_MAX;
    parts.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts.slice(0, 4);
}

export function createSmsTransport(
  api: TwilioApi,
  credentials: (botId: string) => { accountSid: string; authToken: string; phoneNumber: string } | null,
): MessengerTransport {
  return {
    typingEveryMs: 0,
    async sendText(botId, chatId, text) {
      const one = credentials(botId);
      if (!one) throw new SmsError(401, "No Twilio credentials.");
      for (const part of splitSms(text)) await api.sendSms(one.accountSid, one.authToken, one.phoneNumber, chatId, part);
    },
    async sendChoices(botId, chatId, text, buttons) {
      const lines = [text.trim(), ...buttons.map((one, index) => `${index + 1}. ${one.label}`)].filter(Boolean).join("\n");
      await this.sendText(botId, chatId, lines);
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
  context: { botId: string; twilioNumber: string },
): InboundMessage | null {
  const from = normalizeE164(params.From ?? "");
  const to = normalizeE164(params.To ?? "");
  const sid = (params.MessageSid ?? params.SmsSid ?? "").trim();
  if (!from || !to || !sid || to !== context.twilioNumber) return null;
  const body = (params.Body ?? "").replace(/\r\n/g, "\n").trim();
  const media = Number(params.NumMedia ?? "0");
  if (!body && !(media > 0)) return null;
  // Media URLs need Basic auth to fetch; Slice 1 keeps text-only and names the count.
  const text = body || (media > 0 ? `(${media} media attachment${media === 1 ? "" : "s"} — open dusk bot after we add MMS.)` : "");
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

export function smsHookAnswer(res: ServerResponse, status: number, twiml = ""): void {
  if (twiml) {
    res.writeHead(status, { "content-type": "text/xml; charset=utf-8", "cache-control": "no-store" });
    res.end(twiml);
    return;
  }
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

export { HOOK_BODY_MAX as SMS_HOOK_BODY_MAX };
