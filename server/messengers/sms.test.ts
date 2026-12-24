import { createHmac, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Message } from "../store.ts";
import { startFakeTwilio, type FakeTwilio } from "../testing/fake-twilio.ts";
import { createMessengerHost, type MessengerHost } from "./host.ts";
import {
  normalizeE164, pastedTwilioCredentials, readSmsWebhook, smsBody, SMS_REPLY_MAX, SMS_SENDS_PER_HOUR, twilioSignature, twilioSignatureMatches,
} from "./sms.ts";

const ACCOUNT_SID = "AC" + "a".repeat(32);
const AUTH_TOKEN = "b".repeat(32);
const TWILIO_NUMBER = "+15550001111";
const OWNER_PHONE = "+15550002222";
const STRANGER = "+15550003333";

const cleanups: Array<() => unknown> = [];
afterEach(async () => { while (cleanups.length) await cleanups.pop()!(); });

async function until<T>(read: () => T | undefined | null | false, ms = 8_000): Promise<T> {
  const deadline = Date.now() + ms;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error("timed out");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

interface Sent { botId: string; threadId: string; text: string; sendId: string; outside: boolean; person: { name: string } }

async function fixture(options: { fake?: FakeTwilio; hookBase?: string | null } = {}) {
  const fake = options.fake ?? await startFakeTwilio({ accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN, phoneNumber: TWILIO_NUMBER });
  if (!options.fake) cleanups.push(() => fake.close());
  const dataDir = mkdtempSync(join(tmpdir(), "dusk-sms-"));
  cleanups.push(() => rmSync(dataDir, { recursive: true, force: true }));
  const keyValue = "k".repeat(64);
  const threads = new Map<string, Message[]>();
  const titles = new Map<string, string>();
  const listeners = new Set<(change: { type: string; threadId?: string; botId?: string }) => void>();
  const sent: Sent[] = [];
  let threadCount = 0;
  const change = (threadId: string) => { for (const listener of listeners) listener({ type: "message", threadId }); };
  const hookBase = options.hookBase === undefined ? "https://home.example.test" : options.hookBase;
  const make = (): MessengerHost => createMessengerHost({
    dataDir, key: { get: () => keyValue, peek: () => keyValue },
    env: { DUSK_TWILIO_API_URL: fake.origin },
    bot: (id) => (id === "bot-nova" ? { id, name: "Nova" } : null),
    onStoreChange: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    messages: (threadId) => threads.get(threadId) ?? [],
    createThread: (_botId, title) => { const id = `thread-${++threadCount}`; threads.set(id, []); titles.set(id, title); return id; },
    threadExists: (_botId, threadId) => threads.has(threadId),
    saveAttachment: async (_bytes, name, mime) => ({ path: `/attachments/${name}`, kind: mime.startsWith("image/") ? "image" : "file", name }),
    readAttachment: (path) => ({ bytes: Buffer.from("png"), mime: "image/png", name: path.split("/").pop()! }),
    send: async (input) => {
      sent.push(input);
      threads.get(input.threadId)!.push({ id: `m-${sent.length}`, role: "user", kind: "text", text: input.text, sendId: input.sendId } as unknown as Message);
      change(input.threadId);
    },
    answerCard: async () => ({ ok: true }),
    hookBase: () => hookBase,
    settleMs: 10,
    log: () => {},
  });
  let host = make();
  cleanups.push(() => host.stop());
  host.start();
  const restart = async () => { await host.stop(); host = make(); host.start(); return host; };
  const reply = (threadId: string, text: string) => {
    threads.get(threadId)!.push({ id: `r-${randomBytes(4).toString("hex")}`, role: "bot", kind: "text", text, turnTerminal: true } as unknown as Message);
    change(threadId);
  };
  const connect = () => host.connectSms("bot-nova", { accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN, phoneNumber: TWILIO_NUMBER });
  const claim = async () => {
    const code = (await connect()).pairCode!;
    expect((await postSms(host, { botId: "bot-nova", from: OWNER_PHONE, body: code })).status).toBe(200);
    await until(() => host.status("bot-nova").platforms.find((one) => one.platform === "sms")?.owner?.id === OWNER_PHONE);
  };
  return { fake, get host() { return host; }, restart, connect, claim, sent, threads, titles, reply, hookBase };
}

async function postSms(host: MessengerHost, options: {
  botId: string;
  from: string;
  body: string;
  authToken?: string;
  hookBase?: string | null;
  sid?: string;
  badSignature?: boolean;
}): Promise<{ status: number; text: string }> {
  const server = await listen(host);
  cleanups.push(() => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))));
  const params: Record<string, string> = {
    AccountSid: ACCOUNT_SID,
    MessageSid: options.sid ?? `SM${randomBytes(16).toString("hex")}`,
    From: options.from,
    To: TWILIO_NUMBER,
    Body: options.body,
    NumMedia: "0",
  };
  const path = `/hooks/sms/${options.botId}`;
  const publicUrl = `${options.hookBase ?? "https://home.example.test"}${path}`;
  const token = options.authToken ?? AUTH_TOKEN;
  const signature = options.badSignature ? "bogus" : twilioSignature(token, publicUrl, params);
  const body = new URLSearchParams(params).toString();
  const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": signature,
    },
    body,
  });
  return { status: response.status, text: await response.text() };
}

function listen(host: MessengerHost): Promise<Server> {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      void host.door(req, res, url).then((handled) => {
        if (!handled) { res.writeHead(404); res.end(); }
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

describe("SMS helpers", () => {
  it("normalizes E.164 and verifies Twilio signatures only over https", () => {
    expect(normalizeE164("+1 (555) 000-1111")).toBe("+15550001111");
    expect(normalizeE164("5550001111")).toBe("+15550001111");
    expect(normalizeE164("not-a-phone")).toBeNull();
    const params = { Body: "hi", From: OWNER_PHONE, To: TWILIO_NUMBER };
    const url = "https://home.example.test/hooks/sms/bot-nova";
    const sig = twilioSignature(AUTH_TOKEN, url, params);
    expect(twilioSignatureMatches(AUTH_TOKEN, url, params, sig)).toBe(true);
    expect(twilioSignatureMatches(AUTH_TOKEN, "http://home.example.test/hooks/sms/bot-nova", params, sig)).toBe(false);
    expect(twilioSignatureMatches(AUTH_TOKEN, url, params, "nope")).toBe(false);
    expect(createHmac("sha1", AUTH_TOKEN).update(url + "BodyhiFrom" + OWNER_PHONE + "To" + TWILIO_NUMBER, "utf8").digest("base64")).toBe(sig);
  });

  it("reads an inbound SMS webhook into a bridge message", () => {
    const sid = "SM" + "c".repeat(32);
    const context = { botId: "bot-nova", twilioNumber: TWILIO_NUMBER, accountSid: ACCOUNT_SID };
    const message = readSmsWebhook({ AccountSid: ACCOUNT_SID, MessageSid: sid, From: OWNER_PHONE, To: TWILIO_NUMBER, Body: "Hello Nova", NumMedia: "0" }, context);
    expect(message).toMatchObject({
      platform: "sms", botId: "bot-nova", chatId: OWNER_PHONE, chatKind: "dm",
      messageId: sid, sender: { id: OWNER_PHONE }, text: "Hello Nova", addressed: true,
    });
    expect(readSmsWebhook({ AccountSid: ACCOUNT_SID, MessageSid: sid, From: OWNER_PHONE, To: "+19999999999", Body: "x" }, context)).toBeNull();
    expect(readSmsWebhook({ AccountSid: "AC" + "f".repeat(32), MessageSid: sid, From: OWNER_PHONE, To: TWILIO_NUMBER, Body: "x" }, context)).toBeNull();
  });

  it("caps a reply at one message and finds pasted Twilio keys without the model copying them", () => {
    const long = smsBody("word ".repeat(400));
    expect(long.length).toBeLessThanOrEqual(SMS_REPLY_MAX);
    expect(long.endsWith("(Full reply in dusk bot.)")).toBe(true);
    expect(smsBody("short")).toBe("short");
    expect(pastedTwilioCredentials([`sid ${ACCOUNT_SID}`, `token: ${AUTH_TOKEN} thanks`])).toEqual({ accountSid: ACCOUNT_SID, authToken: AUTH_TOKEN });
    expect(pastedTwilioCredentials([`only the sid ${ACCOUNT_SID}`])).toEqual({ accountSid: ACCOUNT_SID });
  });
});

describe("SMS chat channel", () => {
  it("connects with Twilio credentials, sets the webhook, is claimed by texting the code, and only the owner reaches the bot", async () => {
    const f = await fixture();
    const status = await f.connect();
    expect(status.platform).toBe("sms");
    expect(status.state).toBe("online");
    expect(status.handle).toBe(TWILIO_NUMBER);
    expect(status.owner).toBeUndefined();
    expect(status.pairCode).toMatch(/^[A-Z0-9]{8}$/);
    expect(status.delivery).toBe("webhook");
    expect(f.fake.smsUrl()).toBe("https://home.example.test/hooks/sms/bot-nova");

    await postSms(f.host, { botId: "bot-nova", from: STRANGER, body: "WRONGCODE" });
    await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: status.pairCode!.toLowerCase() });
    await until(() => f.host.status("bot-nova").platforms.find((one) => one.platform === "sms")?.owner?.id === OWNER_PHONE);
    await until(() => f.fake.messages().find((one) => one.to === OWNER_PHONE && one.body.startsWith("Connected.")));

    const ok = await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: "Ping from owner" });
    expect(ok.status).toBe(200);
    await until(() => f.sent.find((one) => one.text.includes("Ping from owner")));
    expect(f.sent[0]?.outside).toBe(false);
    expect(f.titles.get(f.sent[0]!.threadId)).toBe(`SMS · ${OWNER_PHONE}`);

    f.reply(f.sent[0]!.threadId, "Hello back");
    await until(() => f.fake.messages().find((one) => one.body === "Hello back" && one.to === OWNER_PHONE));

    const denied = await postSms(f.host, { botId: "bot-nova", from: STRANGER, body: "Let me in" });
    expect(denied.status).toBe(200);
    await until(() => f.host.status("bot-nova").platforms.find((one) => one.platform === "sms")?.knocked.some((k) => k.id === STRANGER));
    expect(f.fake.messages().some((one) => one.to === STRANGER)).toBe(false);
    expect(f.sent.some((one) => one.text.includes("Let me in"))).toBe(false);
  });

  it("rejects a bad Twilio signature and refuses connect without a public https hook", async () => {
    const f = await fixture();
    await f.claim();
    const bad = await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: "Nope", badSignature: true });
    expect(bad.status).toBe(401);
    expect(f.sent).toHaveLength(0);

    const wrongUrl = await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: "Signed for another host", hookBase: "https://attacker.example.test" });
    expect(wrongUrl.status).toBe(401);
    const unknown = await postSms(f.host, { botId: "bot-ghost", from: OWNER_PHONE, body: "hi" });
    expect(unknown).toEqual({ status: 404, text: "" });
    expect(f.sent).toHaveLength(0);

    const local = await fixture({ hookBase: null });
    const status = await local.connect();
    expect(status.state).toBe("error");
    expect(status.error).toMatch(/public https/i);
  });

  it("lets the owner allow another E.164 number after a knock", async () => {
    const f = await fixture();
    await f.claim();
    await postSms(f.host, { botId: "bot-nova", from: STRANGER, body: "knock" });
    await until(() => f.host.status("bot-nova").platforms.find((p) => p.platform === "sms")?.knocked.some((k) => k.id === STRANGER));
    const after = f.host.allow("bot-nova", "sms", STRANGER);
    expect(after.allowed.some((one) => one.id === STRANGER)).toBe(true);
    expect(after.knocked.some((one) => one.id === STRANGER)).toBe(false);

    const ok = await postSms(f.host, { botId: "bot-nova", from: STRANGER, body: "Thanks" });
    expect(ok.status).toBe(200);
    await until(() => f.sent.find((one) => one.text.includes("Thanks") && one.outside));
    expect(f.sent.find((one) => one.text.includes("Thanks"))?.outside).toBe(true);
  });

  it("answers a message Twilio delivers twice only once, also after a restart", async () => {
    const f = await fixture();
    await f.claim();
    const sid = `SM${"d".repeat(32)}`;
    await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: "Once please", sid });
    const first = await until(() => f.sent.find((one) => one.text.includes("Once please")));
    f.reply(first.threadId, "Answered once");
    await until(() => f.fake.messages().find((one) => one.body === "Answered once"));
    expect((await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: "Once please", sid })).status).toBe(200);
    await f.restart();
    expect((await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: "Once please", sid })).status).toBe(200);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(f.sent.filter((one) => one.text.includes("Once please"))).toHaveLength(1);
    expect(f.fake.messages().filter((one) => one.body === "Answered once")).toHaveLength(1);
  });

  it("stops texting a bot's replies after the hourly cap", async () => {
    const f = await fixture();
    await f.claim();
    const before = f.fake.messages().length;
    for (let i = 0; i < SMS_SENDS_PER_HOUR + 5; i++) await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: "/start" });
    await until(() => f.fake.messages().length - before >= SMS_SENDS_PER_HOUR - 1);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(f.fake.messages().length).toBe(SMS_SENDS_PER_HOUR);
  });

  it("connects from the keys the person pasted, rejects a token in the tool's arguments, and texts only the owner", async () => {
    const f = await fixture();
    const call = async (body: unknown) => {
      let answer: { status: number; body: Record<string, unknown> } | null = null;
      await f.host.internal({ method: "POST", path: "/api/internal/messengers", res: {} as never, botId: "bot-nova", threadId: "app-thread",
        json: ((_res: unknown, status: number, value: Record<string, unknown>) => { answer = { status, body: value }; }) as never, readBody: async () => body });
      return answer!;
    };
    f.threads.set("app-thread", []);
    expect((await call({ action: "connect", platform: "sms" })).status).toBe(400);
    expect((await call({ action: "connect", platform: "sms", authToken: AUTH_TOKEN })).status).toBe(400);
    f.threads.set("app-thread", [{ id: "u1", role: "user", kind: "text", text: `SID ${ACCOUNT_SID}\nAuth Token ${AUTH_TOKEN}` } as unknown as Message]);
    const connected = await call({ action: "connect", platform: "sms" });
    expect(connected.status).toBe(200);
    expect(String(connected.body.text)).toMatch(/texts this code to \+15550001111: [A-Z0-9]{8}/);
    expect(JSON.stringify(connected.body)).not.toContain(AUTH_TOKEN);
    expect(JSON.stringify(f.host.status("bot-nova"))).not.toContain(AUTH_TOKEN);
    expect(f.host.scrub(`token ${AUTH_TOKEN}`)).not.toContain(AUTH_TOKEN);
    expect((await call({ action: "send", platform: "sms", text: "Early" })).status).toBe(409);
    const code = f.host.status("bot-nova").platforms.find((one) => one.platform === "sms")!.pairCode!;
    await postSms(f.host, { botId: "bot-nova", from: OWNER_PHONE, body: code });
    expect((await call({ action: "send", platform: "sms", text: "Your build finished" })).status).toBe(200);
    expect(f.fake.messages().filter((one) => one.body === "Your build finished").map((one) => one.to)).toEqual([OWNER_PHONE]);
  });
});
