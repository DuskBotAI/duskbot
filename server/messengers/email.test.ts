import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createBotMail, type BotMail, type EdgeVerdict } from "../bot-mail.ts";
import type { Message } from "../store.ts";
import { composeMail, openGuard, type SendInput, type sendMessage } from "../email/client.ts";
import { connectedMailboxes, EMAIL_SENDS_PER_HOUR, freshText, machineMail, senderVerified, threadRoot, type ChatMailbox } from "./email.ts";
import { createMessengerHost, type MessengerHost } from "./host.ts";

const EDGE_DOMAIN = "in.example.test";
const OWNER = "owner@home.example.test";
const STRANGER = "someone@else.example.test";
const MAILBOX = "owner@home.example.test";
const PASS: EdgeVerdict = { spf: { result: "pass", mailfrom: OWNER }, dkim: [{ result: "pass", domain: "home.example.test" }], dmarc: { result: "pass", from: "home.example.test" } };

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

interface Mail { from: string; to: string; subject: string; text: string; inReplyTo?: string; references?: string; messageId: string; headers: Record<string, string> }
interface Turn { threadId: string; text: string; outside: boolean; person: { id: string; name: string } }

function raw(options: { from?: string; subject?: string; body?: string; id?: string; inReplyTo?: string; references?: string; extra?: string[] }): string {
  return Buffer.from([
    `From: Olive Owner <${options.from ?? OWNER}>`, `To: bot+chat@${EDGE_DOMAIN}`, `Subject: ${options.subject ?? "Plans"}`,
    `Message-ID: ${options.id ?? `<${randomBytes(6).toString("hex")}@home.example.test>`}`, "Date: Thu, 03 Dec 2026 10:00:00 +0000",
    ...(options.inReplyTo ? [`In-Reply-To: ${options.inReplyTo}`] : []), ...(options.references ? [`References: ${options.references}`] : []),
    ...(options.extra ?? []), "Content-Type: text/plain; charset=utf-8", "", options.body ?? "What's on today?",
  ].join("\r\n")).toString("base64");
}

async function fixture() {
  const dataDir = mkdtempSync(join(tmpdir(), "dusk-email-chat-"));
  cleanups.push(() => rmSync(dataDir, { recursive: true, force: true }));
  const keyValue = "k".repeat(64);
  const threads = new Map<string, Message[]>();
  const titles = new Map<string, string>();
  const listeners = new Set<(change: { type: string; threadId?: string; botId?: string }) => void>();
  const turns: Turn[] = [];
  const mails: Mail[] = [];
  const answered: string[] = [];
  const registered: Array<{ url: string; secret: string }> = [];
  let threadCount = 0;
  let mailboxDown = false;
  const change = (threadId: string) => { for (const listener of listeners) listener({ type: "message", threadId }); };

  const mailbox: ChatMailbox & { addresses(): string[] } = {
    addresses: () => [MAILBOX],
    sender: (address) => (address === MAILBOX ? address : null),
    send: async (from, mail) => {
      if (mailboxDown) throw new Error("smtp down");
      mails.push({ from, ...mail });
    },
  };

  let host: MessengerHost;
  const botMail: BotMail = createBotMail({
    file: join(dataDir, "bot-mail.json"),
    hooksBase: () => "https://home.example.test",
    edge: { url: "https://edge.example.test", domain: EDGE_DOMAIN },
    bot: (id) => (id === "bot-nova" ? { name: "Nova" } : null),
    target: () => ({ ok: false, error: "none" }),
    deliver: () => {},
    chat: (botId, delivery) => host.emailDelivery(botId, delivery),
    fetch: (async (_url: string, init: RequestInit) => {
      registered.push(JSON.parse(String(init.body)) as { url: string; secret: string });
      return new Response("{}", { status: 200 });
    }) as typeof fetch,
  });
  const mailChat = { open: (id: string) => botMail.openChat(id), close: (id: string) => botMail.closeChat(id), address: (id: string) => botMail.chatAddress(id), edgeDomain: EDGE_DOMAIN };

  const make = (): MessengerHost => createMessengerHost({
    dataDir, key: { get: () => keyValue, peek: () => keyValue },
    env: {},
    bot: (id) => (id === "bot-nova" ? { id, name: "Nova" } : null),
    onStoreChange: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    messages: (threadId) => threads.get(threadId) ?? [],
    createThread: (_botId, title) => { const id = `thread-${++threadCount}`; threads.set(id, []); titles.set(id, title); return id; },
    threadExists: (_botId, threadId) => threads.has(threadId),
    saveAttachment: async (_bytes, name, mime) => ({ path: `/attachments/${name}`, kind: mime.startsWith("image/") ? "image" : "file", name }),
    readAttachment: () => null,
    send: async (input) => {
      turns.push(input);
      threads.get(input.threadId)!.push({ id: `m-${turns.length}`, role: "user", kind: "text", text: input.text, sendId: input.sendId } as unknown as Message);
      change(input.threadId);
    },
    answerCard: async (_threadId, requestId) => { answered.push(requestId); return { ok: true }; },
    hookBase: () => null,
    mailChat: () => mailChat,
    chatMailbox: mailbox,
    settleMs: 10,
    log: () => {},
  });
  host = make();
  cleanups.push(() => host.stop());
  host.start();

  const server: Server = createServer((req, res) => {
    void botMail.door(req, res, new URL(req.url ?? "/", "http://x")).then((handled) => { if (!handled) { res.writeHead(404); res.end(); } });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  cleanups.push(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const local = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const email = () => host.status("bot-nova").platforms.find((one) => one.platform === "email")!;
  /** Posts one message to the bot's chat address the way the mail edge does. */
  const deliver = async (mail: string, options: { auth?: EdgeVerdict | null; envelope?: string; to?: string } = {}) => {
    const door = registered.at(-1)!;
    const response = await fetch(`${local}${new URL(door.url).pathname}`, {
      method: "POST",
      headers: { authorization: `Bearer ${door.secret}`, "content-type": "application/json" },
      body: JSON.stringify({ from: options.envelope ?? OWNER, to: options.to ?? email().handle, raw: mail, ...(options.auth === undefined ? { auth: PASS } : { auth: options.auth }) }),
    });
    return { status: response.status, body: await response.json() as { accepted: boolean; ignored?: string } };
  };
  const reply = (threadId: string, text: string) => {
    threads.get(threadId)!.push({ id: `r-${randomBytes(4).toString("hex")}`, role: "bot", kind: "text", text, turnTerminal: true } as unknown as Message);
    change(threadId);
  };
  const claim = async () => {
    const connected = await host.connectEmail("bot-nova", {});
    const code = connected.pairCode!;
    expect((await deliver(raw({ subject: code, body: "" }))).body.accepted).toBe(true);
    await until(() => email().owner?.id === OWNER);
    await until(() => mails.length === 1);
    mails.length = 0;
  };
  const restart = async () => { await host.stop(); host = make(); host.start(); };
  return {
    get host() { return host; }, botMail, email, deliver, reply, claim, restart, turns, mails, threads, titles, answered, registered, dataDir,
    setMailboxDown: (down: boolean) => { mailboxDown = down; },
  };
}

describe("email chat helpers", () => {
  it("believes a sender only on the edge's aligned verdict", () => {
    expect(senderVerified(null, "home.example.test")).toBe(false);
    expect(senderVerified(undefined, "home.example.test")).toBe(false);
    expect(senderVerified(PASS, "home.example.test")).toBe(true);
    expect(senderVerified({ dkim: [], dmarc: { result: "fail" }, spf: { result: "pass", mailfrom: OWNER } }, "home.example.test")).toBe(false);
    expect(senderVerified({ dkim: [{ result: "pass", domain: "evil.example" }], spf: { result: "pass", mailfrom: "x@evil.example" }, dmarc: { result: "none" } }, "home.example.test")).toBe(false);
    expect(senderVerified({ dkim: [{ result: "pass", domain: "mail.home.example.test" }], dmarc: { result: "none" } }, "home.example.test")).toBe(true);
    expect(senderVerified({ dkim: [{ result: "fail", domain: "home.example.test" }], spf: { result: "softfail", mailfrom: OWNER } }, "home.example.test")).toBe(false);
    expect(senderVerified({ dkim: [], dmarc: { result: "pass", from: "evil.example" } }, "home.example.test")).toBe(false);
  });

  it("knows machine mail, quoted text and a thread's first message", () => {
    const headers = (entries: Record<string, string>) => new Map(Object.entries(entries));
    expect(machineMail(headers({ "auto-submitted": "auto-replied" }), OWNER)).toBe("auto-submitted");
    expect(machineMail(headers({ "auto-submitted": "no" }), OWNER)).toBeNull();
    expect(machineMail(headers({ precedence: "bulk" }), OWNER)).toBe("bulk");
    expect(machineMail(headers({ "list-id": "<x.lists.example>" }), OWNER)).toBe("list");
    expect(machineMail(headers({}), "<>")).toBe("bounce");
    expect(machineMail(headers({}), "MAILER-DAEMON@mx.example")).toBe("bounce");
    expect(freshText("Sounds good\n\nOn Thu, Dec 3, 2026 at 10:00 Nova wrote:\n> earlier")).toBe("Sounds good");
    expect(threadRoot("<c@x>", "<b@x>", "<a@x> <b@x>")).toBe("<a@x>");
    expect(threadRoot("<c@x>", "", "")).toBe("<c@x>");
  });
});

describe("sending through the person's own mailbox", () => {
  it("uses only a connected mailbox that sends, and the mail carries the threading and auto-reply headers", async () => {
    const account = { address: MAILBOX, username: MAILBOX, password: "fake", imap: { host: "imap.example.test", port: 993, secure: true }, smtp: { host: "smtp.example.test", port: 465, secure: true }, connectedAt: 1 };
    const readOnly = { ...account, address: "read@home.example.test", smtp: undefined };
    const list = [account, readOnly];
    let allowed = true;
    const calls: SendInput[] = [];
    const service = { guard: openGuard, store: { list: () => list, get: (address: string) => list.find((one) => one.address === address) ?? null } } as unknown as Parameters<typeof connectedMailboxes>[0];
    const boxes = connectedMailboxes(service, () => allowed, (async (_account, _guard, input) => { calls.push(input); return { messageId: input.messageId!, accepted: [], rejected: [], filed: true }; }) as typeof sendMessage);
    expect(boxes.addresses()).toEqual([MAILBOX]);
    expect(boxes.sender("read@home.example.test")).toBeNull();
    await boxes.send(MAILBOX, { to: OWNER, subject: "Re: Plans", text: "Moved to 3.", inReplyTo: "<b@x.test>", references: "<a@x.test> <b@x.test>", messageId: "<r1@home.example.test>", headers: { "Auto-Submitted": "auto-replied" } });
    const mime = (await composeMail(MAILBOX, calls[0]!)).raw.toString("utf8");
    expect(mime).toMatch(/^Message-ID: <r1@home\.example\.test>\r?$/m);
    expect(mime).toMatch(/^In-Reply-To: <b@x\.test>\r?$/m);
    expect(mime).toMatch(/^References: <a@x\.test> <b@x\.test>\r?$/m);
    expect(mime).toMatch(/^Auto-Submitted: auto-replied\r?$/m);
    expect(mime).toMatch(/^Subject: Re: Plans\r?$/m);
    allowed = false;
    expect(boxes.addresses()).toEqual([]);
    await expect(boxes.send(MAILBOX, { to: OWNER, subject: "s", text: "t", messageId: "<r2@x.test>", headers: {} })).rejects.toThrow(/no longer connected/);
  });
});

describe("a bot's chat email address", () => {
  it("is claimed by mailing the code, then the owner's mail runs a turn and the reply goes out threaded from their mailbox", async () => {
    const f = await fixture();
    const connected = await f.host.connectEmail("bot-nova", {});
    expect(connected).toMatchObject({ platform: "email", state: "online", mailbox: MAILBOX, delivery: "webhook" });
    expect(connected.handle).toMatch(new RegExp(`^nova-[a-f0-9]{10}\\+chat@${EDGE_DOMAIN.replaceAll(".", "\\.")}$`));
    expect(connected.openUrl).toBe(`mailto:${connected.handle}`);
    expect(f.registered[0]!.url).toMatch(/^https:\/\/home\.example\.test\/hooks\/mail\/mb_/);

    const codeId = "<code-1@home.example.test>";
    expect((await f.deliver(raw({ subject: connected.pairCode!, body: "", id: codeId }))).body).toEqual({ accepted: true });
    await until(() => f.email().owner?.id === OWNER);
    expect(f.email().pairCode).toBeUndefined();
    const confirm = await until(() => f.mails[0]);
    expect(confirm).toMatchObject({ from: MAILBOX, to: OWNER, inReplyTo: codeId, headers: { "Auto-Submitted": "auto-replied" } });
    expect(confirm.text).toMatch(/^Connected/);
    expect(f.turns).toHaveLength(0);

    const first = "<plan-1@home.example.test>";
    await f.deliver(raw({ subject: "Plans", body: "What's on today?\n\nSent from my phone", id: first }));
    const turn = await until(() => f.turns[0]);
    expect(turn).toMatchObject({ outside: false, person: { id: OWNER, name: "Olive Owner" } });
    expect(turn.text).toContain("What's on today?");
    expect(f.titles.get(turn.threadId)).toBe("Email · Olive Owner");
    f.reply(turn.threadId, "Standup at 10, then the dentist.");
    const answer = await until(() => f.mails[1]);
    expect(answer).toMatchObject({ from: MAILBOX, to: OWNER, subject: "Re: Plans", text: "Standup at 10, then the dentist.", inReplyTo: first, references: first, headers: { "Auto-Submitted": "auto-replied" } });

    const second = "<plan-2@home.example.test>";
    await f.deliver(raw({ subject: "Re: Plans", body: "Move the dentist?\n\nOn Thu Nova wrote:\n> Standup at 10", id: second, inReplyTo: answer.messageId, references: `${first} ${answer.messageId}` }));
    const followUp = await until(() => f.turns[1]);
    expect(followUp.threadId).toBe(turn.threadId);
    expect(followUp.text).toBe("Move the dentist?");
    f.reply(turn.threadId, "Moved to 3.");
    const threaded = await until(() => f.mails[2]);
    expect(threaded).toMatchObject({ subject: "Re: Plans", inReplyTo: second, references: `${first} ${answer.messageId} ${second}` });
  });

  it("drops forged, failed, machine and looped mail before it reaches a conversation", async () => {
    const f = await fixture();
    await f.claim();
    const forged = raw({ extra: ["Authentication-Results: mx.cloudflare.net; dmarc=pass header.from=home.example.test"] });
    expect((await f.deliver(forged, { auth: null })).body.ignored).toBe("failed authentication");
    expect((await f.deliver(raw({}), { auth: { dkim: [], dmarc: { result: "fail", from: "home.example.test" } } })).body.ignored).toBe("failed authentication");
    expect((await f.deliver(raw({ extra: ["Auto-Submitted: auto-replied"] }))).body.ignored).toBe("auto-submitted");
    expect((await f.deliver(raw({ extra: ["Precedence: bulk"] }))).body.ignored).toBe("bulk");
    expect((await f.deliver(raw({ extra: ["List-Id: <news.example.test>"] }))).body.ignored).toBe("list");
    expect((await f.deliver(raw({}), { envelope: "" })).body.ignored).toBe("bounce");
    expect((await f.deliver(raw({ from: `other+chat@${EDGE_DOMAIN}` }), { auth: { dkim: [{ result: "pass", domain: EDGE_DOMAIN }] } })).body.ignored).toBe("from a bot address");
    expect(f.turns).toHaveLength(0);
    expect(f.mails).toHaveLength(0);
    expect(f.botMail.view("bot-nova")?.dropped).toBe(7);
  });

  it("never answers its own reply coming back, a stranger, or the same message twice, even after a restart", async () => {
    const f = await fixture();
    await f.claim();
    const id = "<once@home.example.test>";
    await f.deliver(raw({ id }));
    const turn = await until(() => f.turns[0]);
    f.reply(turn.threadId, "Done.");
    const sent = await until(() => f.mails[0]);

    expect((await f.deliver(raw({ id: sent.messageId, subject: "Re: Plans", body: "Done." }))).body.ignored).toBe("own reply");

    await f.deliver(raw({ id }));
    await f.restart();
    await f.deliver(raw({ id }));
    f.reply(turn.threadId, "Done again.");
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(f.turns).toHaveLength(1);
    expect(f.mails).toHaveLength(1);

    const strangerDkim: EdgeVerdict = { dkim: [{ result: "pass", domain: "else.example.test" }], dmarc: { result: "pass", from: "else.example.test" } };
    expect((await f.deliver(raw({ from: STRANGER }), { envelope: STRANGER, auth: strangerDkim })).body.accepted).toBe(true);
    await until(() => f.email().knocked.some((one) => one.id === STRANGER));
    expect(f.turns).toHaveLength(1);
    expect(f.mails).toHaveLength(1);
  });

  it("sends one reply per message, keeps an approval in dusk bot, and stops at the hourly cap", async () => {
    const f = await fixture();
    await f.claim();
    await f.deliver(raw({ id: "<ask@home.example.test>" }));
    const turn = await until(() => f.turns[0]);
    f.threads.get(turn.threadId)!.push({ id: "card-1", role: "bot", kind: "text", text: "", card: { title: "Run this command?", subtitle: "", options: [], requestId: "req-1", tool: "Bash" } } as unknown as Message);
    f.reply(turn.threadId, "Waiting on you.");
    const asked = await until(() => f.mails[0]);
    expect(asked.text).toContain("Answer it in dusk bot.");
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(f.mails).toHaveLength(1);

    await f.deliver(raw({ subject: "Re: Plans", body: "yes", inReplyTo: asked.messageId, references: `<ask@home.example.test> ${asked.messageId}` }));
    await until(() => f.turns[1]);
    expect(f.answered).toEqual([]);

    for (let i = 0; i < EMAIL_SENDS_PER_HOUR + 2; i += 1) {
      await f.deliver(raw({ subject: `Topic ${i}`, id: `<cap-${i}@home.example.test>` }));
      const next = await until(() => f.turns[2 + i]);
      f.reply(next.threadId, `Answer ${i}`);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(f.mails.length).toBe(EMAIL_SENDS_PER_HOUR - 1);
  });

  it("runs a let-in person's mail as outside work and leaves the reply to them in dusk bot", async () => {
    const f = await fixture();
    await f.claim();
    f.host.allow("bot-nova", "email", STRANGER);
    const verdict: EdgeVerdict = { dkim: [{ result: "pass", domain: "else.example.test" }] };
    await f.deliver(raw({ from: STRANGER }), { envelope: STRANGER, auth: verdict });
    const turn = await until(() => f.turns[0]);
    expect(turn.outside).toBe(true);
    f.reply(turn.threadId, "Hi there.");
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(f.mails).toHaveLength(0);
  });

  it("keeps +chat for chat, and turning email off stops taking chat mail", async () => {
    const f = await fixture();
    await f.claim();
    await expect(f.botMail.setRoute("bot-nova", { alias: "chat", targetId: "r1", from: [OWNER] })).rejects.toThrow(/chat address/);
    await f.host.disconnect("bot-nova", "email");
    expect((await f.deliver(raw({}), { to: `${f.botMail.view("bot-nova")!.address.replace("@", "+chat@")}` })).body.ignored).toBe("no route");
  });
});
