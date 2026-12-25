import { emit } from "@tauri-apps/api/event";
import type { ApprovalRequest, Bot, Chat, Message, ToolEvent, Workspace } from "../lib/types";
import type { RoomSettings, RoomStatus } from "../lib/rooms.svelte";

/** What the room mock borrows from the main mock. */
export interface RoomHelpers {
  workspace: Workspace;
  chat: (chatId: string) => Chat;
  stream: (chatId: string, botId: string, text: string, done: (message: Message) => void, delay?: number) => void;
  later: (chatId: string, delay: number, work: () => void) => void;
  tool: (chatId: string, botId: string, event: Omit<ToolEvent, "chatId" | "botId">) => void;
  approvals: Map<string, { chatId: string; resume: (approve: boolean) => void }>;
  stopTimers: (chatId: string) => void;
  place: (c: Chat, message: Message) => void;
  pickUp: (c: Chat, messages: Message[]) => void;
}

const LIMIT = 6;
let seq = 0;
const next = (prefix: string) => `${prefix}-room-${++seq}`;
const now = Date.now();
const minutes = (n: number) => now - n * 60_000;

function row(kind: string, text: string, at: number): Message {
  return { id: next("m"), role: "app", kind, text, at, speakerBotId: null, attachments: [] };
}

function said(text: string, at: number, botId: string | null): Message {
  return { id: next("m"), role: botId ? "assistant" : "user", kind: "text", text, at, speakerBotId: botId, attachments: [] };
}

/** A room with a finished chain: a handoff, a question and its answer. */
export function seedRoom(workspace: Workspace) {
  if (!workspace.bots.length || workspace.chats.some((c) => c.id === "chat-room-1")) return;
  workspace.chats.push({
    id: "chat-room-1",
    title: "Beta launch room",
    botId: null,
    isGroup: true,
    memberIds: ["bot-nova", "bot-quill", "bot-echo", "bot-rivet"],
    messages: [
      said("@Nova what did the last three competitor betas get right? Then get the announcement drafted.", minutes(40), null),
      said(
        "Three patterns stood out:\n\n1. **One clear promise** in the headline, not a feature list.\n2. A **short demo clip** above the fold.\n3. A waitlist that showed **how many people were ahead of you**.\n\nI’ve passed the draft to Quill with these notes.",
        minutes(39),
        "bot-nova",
      ),
      row("handoff", "Nova → Quill: Draft the beta announcement: one-promise headline, three bullets, a 20-second demo clip and a waitlist call to action. Keep it under 120 words.", minutes(39)),
      row("ask", "Quill → Echo: Which day and time should the announcement go out?", minutes(38)),
      said("**Thursday at 10:00** — the dry run is Wednesday, and Friday mornings get the least traffic.", minutes(38), "bot-echo"),
      said(
        "Here’s the draft:\n\n> **Silas beta: your bots, finally working together.**\n> - Hand work between bots in one room\n> - Approvals stay with you\n> - Runs on your own computer\n>\n> Join the waitlist — goes live Thursday 10:00.",
        minutes(37),
        "bot-quill",
      ),
    ],
  });
}

function mentioned(text: string, members: Bot[]): string[] {
  if (/(^|\W)@(everyone|all|room)\b/i.test(text)) return members.map((b) => b.id);
  const byLength = [...members].sort((a, b) => b.name.length - a.name.length);
  const found: string[] = [];
  for (const match of text.matchAll(/(^|[^\w@])@/g)) {
    const rest = text.slice((match.index ?? 0) + match[0].length).toLowerCase();
    const bot = byLength.find((b) => rest.startsWith(b.name.toLowerCase()));
    if (bot && !found.includes(bot.id)) found.push(bot.id);
  }
  return found;
}

export function createRooms(h: RoomHelpers) {
  const settings = new Map<string, RoomSettings>([["chat-room-1", { leadBotId: "bot-nova", autoHandoff: true }]]);
  const status = new Map<string, RoomStatus>();
  const queues = new Map<string, Message[]>();

  const of = (chatId: string): RoomSettings => settings.get(chatId) ?? { leadBotId: null, autoHandoff: true };

  function setStatus(chatId: string, botId: string | null, handoffs: number, running = true) {
    const value: RoomStatus = { chatId, running, botId, handoffs, limit: LIMIT };
    if (running) status.set(chatId, value);
    else status.delete(chatId);
    void emit("room:state", value);
    const message = running ? undefined : queues.get(chatId)?.shift();
    if (!message) return;
    h.pickUp(h.chat(chatId), [message]);
    run(h.chat(chatId), message.text);
  }

  function post(c: Chat, message: Message, more = true) {
    h.place(c, message);
    void emit("reply:done", { chatId: c.id, botId: null, message, actions: [], more });
  }

  function done(c: Chat, botId: string, more = true) {
    return (message: Message) => void emit("reply:done", { chatId: c.id, botId, message, actions: [], more });
  }

  /** Waits for the person when the room asks before handoffs, like the approval card in the app. */
  function handoff(c: Chat, from: Bot, tool: "room_handoff" | "room_ask", args: Record<string, unknown>, go: (approved: boolean) => void) {
    const callId = next("call");
    const run = () => {
      h.tool(c.id, from.id, { id: callId, name: tool, phase: "started", arguments: args });
      h.later(c.id, 500, () => {
        h.tool(c.id, from.id, { id: callId, name: tool, phase: "finished", ok: true, preview: `Handed to ${args.to_bot}.` });
        go(true);
      });
    };
    if (of(c.id).autoHandoff) return h.later(c.id, 350, run);
    h.later(c.id, 350, () => {
      const request: ApprovalRequest = { requestId: next("req"), callId, chatId: c.id, botId: from.id, tool, arguments: args, risk: "risky" };
      h.approvals.set(request.requestId, {
        chatId: c.id,
        resume: (approve) => {
          if (approve) return run();
          h.tool(c.id, from.id, { id: callId, name: tool, phase: "declined" });
          go(false);
        },
      });
      void emit("approval:request", request);
    });
  }

  function send(c: Chat, text: string): Message {
    const user = said(text, Date.now(), null);
    if (text) c.messages.push(user);
    if (text && status.has(c.id)) {
      user.waiting = true;
      queues.set(c.id, [...(queues.get(c.id) ?? []), user]);
      return { ...user };
    }
    run(c, text);
    return user;
  }

  function run(c: Chat, text: string) {
    const members = c.memberIds.map((id) => h.workspace.bots.find((b) => b.id === id)).filter((b): b is Bot => !!b);
    const lead = of(c.id).leadBotId;
    const named = mentioned(text, members);
    const first = named.length ? named : [lead && c.memberIds.includes(lead) ? lead : members[0].id];
    const starter = members.find((b) => b.id === first[0])!;
    const others = members.filter((b) => b.id !== starter.id);
    setStatus(c.id, starter.id, 0);
    if (!others.length) {
      h.stream(c.id, starter.id, "On it — I’ll handle this one myself.", done(c, starter.id, false));
      h.later(c.id, 2200, () => setStatus(c.id, null, 0, false));
      return;
    }
    const writer = others.find((b) => b.id === "bot-quill") ?? others[0];
    const planner = others.find((b) => b.id !== writer.id) ?? null;
    const task = "Turn these notes into a 120-word announcement with one clear promise and a call to action.";
    handoff(c, starter, "room_handoff", { to_bot: writer.name, task }, (approved) => {
      if (!approved) {
        h.stream(c.id, starter.id, "Understood — I’ll keep the draft myself and share it here shortly.", done(c, starter.id, false));
        h.later(c.id, 2400, () => setStatus(c.id, null, 0, false));
        return;
      }
      h.stream(c.id, starter.id, `I pulled together the three launch patterns that worked best and passed the drafting to **${writer.name}**.`, (message) => {
        done(c, starter.id)(message);
        post(c, row("handoff", `${starter.name} → ${writer.name}: ${task}`, Date.now()));
        setStatus(c.id, writer.id, 1);
        if (!planner) {
          h.stream(c.id, writer.id, "Draft is ready: *Your bots, finally working together.*", done(c, writer.id, false), 300);
          h.later(c.id, 3400, () => setStatus(c.id, null, 1, false));
          return;
        }
        const question = "Which day and time should the announcement go out?";
        handoff(c, writer, "room_ask", { to_bot: planner.name, question }, () => {
          h.stream(c.id, writer.id, `Before I finish, I asked ${planner.name} about timing.`, (asked) => {
            done(c, writer.id)(asked);
            post(c, row("ask", `${writer.name} → ${planner.name}: ${question}`, Date.now()));
            setStatus(c.id, planner.id, 2);
            h.stream(c.id, planner.id, "**Thursday at 10:00** — after Wednesday’s dry run.", (answer) => {
              done(c, planner.id)(answer);
              setStatus(c.id, writer.id, 2);
              h.stream(
                c.id,
                writer.id,
                "Here’s the draft:\n\n> **Your bots, finally working together.**\n> Hand work between bots in one room, keep every approval, run it on your own computer.\n>\n> Join the waitlist — live **Thursday 10:00**.",
                (final) => {
                  done(c, writer.id, false)(final);
                  setStatus(c.id, null, 2, false);
                },
                300,
              );
            }, 300);
          });
        });
      });
    });
  }

  function command(cmd: string, args: Record<string, any>): unknown {
    switch (cmd) {
      case "room_get":
        return of(args.chatId);
      case "room_save": {
        const value = args.settings as RoomSettings;
        const c = h.chat(args.chatId);
        if (value.leadBotId && !c.memberIds.includes(value.leadBotId)) throw "Choose a lead bot from this room's members.";
        settings.set(args.chatId, value);
        return value;
      }
      case "room_status":
        return status.get(args.chatId) ?? { chatId: args.chatId, running: false, botId: null, handoffs: 0, limit: LIMIT };
      case "room_stop": {
        const running = status.get(args.chatId);
        h.stopTimers(args.chatId);
        if (!running) return null;
        queues.delete(args.chatId);
        for (const message of h.chat(args.chatId).messages) message.waiting = false;
        setStatus(args.chatId, null, 0, false);
        const n = running.handoffs;
        const note = row("room_note", n ? `You stopped the room after ${n} ${n === 1 ? "handoff" : "handoffs"}.` : "You stopped the room.", Date.now());
        h.chat(args.chatId).messages.push(note);
        return note;
      }
    }
    return undefined;
  }

  return { send, command };
}
