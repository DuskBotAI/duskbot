import { afterEach, describe, expect, it } from "vitest";
import type { Bot, Group, Message } from "@/state/store";
import { noteTurnEvent, resetTurnLive, turnLive } from "@/state/turn-status";
import { noteReplyEvent, resetLiveReplies } from "@/state/live-reply";
import { ambientBot, ambientRoom, ambientSnapshot } from "./summary";

let at = 0;
const message = (fields: Partial<Message>): Message => ({ id: `m${++at}`, at, role: "bot", kind: "text", ...fields }) as Message;
const bot = (fields: Partial<Bot> = {}): Bot => ({ id: "nova", name: "Nova", color: "blue", threadId: "t1", messages: [], busy: false, unread: false, ...fields }) as unknown as Bot;
const approval = (fields: Record<string, unknown> = {}) => message({ kind: "options", card: { title: "Run a command", subtitle: "npm test", options: ["allow", "deny"], requestId: "r1", tool: "Bash", requestType: "permission", ...fields } } as Partial<Message>);

afterEach(() => resetTurnLive());

describe("the summary the island and the dock draw", () => {
  it("says what a running turn is doing, from the live stream", () => {
    const busy = bot({ busy: true, messages: [message({ role: "user", text: "Fix the footer" })] });
    expect(ambientBot(busy, [], turnLive).status).toBe("working");
    noteTurnEvent({ type: "content.delta", threadId: "t1", turnId: "u1", streamKind: "reasoning_text", delta: "" } as never);
    expect(ambientBot(busy, [], turnLive)).toMatchObject({ status: "thinking", detail: "Thinking" });
    noteTurnEvent({ type: "content.delta", threadId: "t1", turnId: "u1", streamKind: "assistant_text", delta: "On it" } as never);
    expect(ambientBot(busy, [], turnLive).status).toBe("talking");
  });

  it("offers a plain approval in place and leaves a proposal to its own card", () => {
    const asking = ambientBot(bot({ messages: [approval()] }), [], turnLive);
    expect(asking).toMatchObject({ status: "needs-you", asks: 1, approval: { requestId: "r1", threadId: "t1", title: "npm test" } });
    expect(asking.detail).toMatch(/^Wants to [a-z]/); // the sentence-case tool label drops its capital mid-sentence
    const proposal = ambientBot(bot({ messages: [approval({ skillRequest: { action: "enable", name: "x" } })] }), [], turnLive);
    expect(proposal).toMatchObject({ status: "needs-you", approval: null });
    const answered = ambientBot(bot({ messages: [approval({ answered: "allow" })] }), [], turnLive);
    expect(answered.status).not.toBe("needs-you");
    expect(ambientBot(bot({ activity: "waiting-on-you" }), [], turnLive).status).toBe("needs-you");
  });

  it("offers a one-tap question's choices in place, ahead of an approval, and only opens a longer one", () => {
    const question = (fields: Record<string, unknown> = {}) => message({ kind: "options", card: { title: "Which branch?", subtitle: "", options: ["main", "dev"], requestId: "q1", requestType: "question", ...fields } } as Partial<Message>);
    const asking = ambientBot(bot({ messages: [approval(), question()] }), [], turnLive);
    expect(asking).toMatchObject({ status: "needs-you", waits: "question", question: { requestId: "q1", threadId: "t1", title: "Which branch?", choices: ["main", "dev"] } });
    const structured = ambientBot(bot({ messages: [question({ questionRequest: { version: 1, questions: [{ question: "Ship it now?", options: [{ label: "Yes" }, { label: "Later" }] }] } })] }), [], turnLive);
    expect(structured.question).toMatchObject({ title: "Ship it now?", choices: ["Yes", "Later"] });
    const many = ambientBot(bot({ messages: [question({ options: ["a", "b", "c", "d", "e"] })] }), [], turnLive);
    expect(many).toMatchObject({ waits: "question", question: null });
    const multi = ambientBot(bot({ messages: [question({ questionRequest: { version: 1, questions: [{ question: "Pick", multiSelect: true, options: [{ label: "x" }, { label: "y" }] }] } })] }), [], turnLive);
    expect(multi.question).toBeNull();
    expect(ambientBot(bot({ messages: [question({ answered: "answer" })] }), [], turnLive)).toMatchObject({ waits: null, question: null });
    expect(ambientBot(bot({ messages: [approval()] }), [], turnLive).waits).toBe("approval");
    expect(ambientBot(bot({ activity: "waiting-on-you" }), [], turnLive).waits).toBe("other");
  });

  it("counts only a real ask as needing the person: never an intro's suggestions or a plain reply", () => {
    const intro = message({ kind: "options", helperIntro: true, card: { title: "hey! i'm Nova. i'm new here.", options: ["Plan my week", "Sort my inbox"] } } as Partial<Message>);
    expect(ambientBot(bot({ unread: true, messages: [intro] }), [], turnLive)).toMatchObject({ status: "done", waits: null, question: null });
    expect(ambientBot(bot({ messages: [intro] }), [], turnLive).status).toBe("idle");
    const signIn = message({ kind: "signin", signIn: { site: "Gmail" } } as unknown as Partial<Message>);
    expect(ambientBot(bot({ messages: [signIn] }), [], turnLive)).toMatchObject({ status: "needs-you", waits: "sign-in", detail: "Sign in to Gmail" });
  });

  it("takes a typed answer where the question allows one, and names the step a turn is on", () => {
    const open = message({ kind: "options", card: { title: "Which city?", subtitle: "", options: [], requestId: "q9", requestType: "question" } } as Partial<Message>);
    expect(ambientBot(bot({ messages: [open] }), [], turnLive).question).toMatchObject({ requestId: "q9", choices: [], custom: true });
    const fixed = message({ kind: "options", card: { title: "Ship?", subtitle: "", options: ["Yes", "No"], fixedOptions: true, requestId: "q8", requestType: "question" } } as Partial<Message>);
    expect(ambientBot(bot({ messages: [fixed] }), [], turnLive).question).toMatchObject({ choices: ["Yes", "No"], custom: false });
    const busy = bot({ busy: true, messages: [message({ role: "user", text: "Find flights" })] });
    noteTurnEvent({ type: "content.delta", threadId: "t1", turnId: "u1", streamKind: "reasoning_text", delta: "" } as never);
    expect(ambientBot(busy, [], turnLive).step).toBe("thinking");
    expect(ambientBot(bot(), [], turnLive).step).toBeNull();
  });

  it("carries the newest few things said, as plain text, for the mini chat", () => {
    const said = [
      message({ role: "user", text: "Plan **Friday**" }),
      message({ kind: "activity", tool: { name: "Bash", ok: true } } as Partial<Message>),
      message({ text: "Booked [the table](https://example.com) for 8." }),
    ];
    expect(ambientBot(bot({ messages: said }), [], turnLive).chat?.map((entry) => [entry.from, entry.text])).toEqual([["you", "Plan Friday"], ["bot", "Booked the table for 8."]]);
    const many = Array.from({ length: 10 }, (_, index) => message({ text: `line ${index}` }));
    expect(ambientBot(bot({ messages: many }), [], turnLive).chat?.map((entry) => entry.text)).toEqual(["line 4", "line 5", "line 6", "line 7", "line 8", "line 9"]);
  });

  it("carries the reply a working bot is writing, and a long stretch with its lines for the bot a surface shows", () => {
    const busy = bot({ busy: true, messages: [message({ role: "user", text: "Plan Friday" })] });
    noteReplyEvent({ type: "content.delta", threadId: "t1", turnId: "u1", streamKind: "assistant_text", delta: "Booked **the** table" } as never);
    expect(ambientBot(busy, [], turnLive).streaming).toBe("Booked the table");
    resetLiveReplies();
    const long = bot({ messages: Array.from({ length: 50 }, (_, index) => message({ text: index === 49 ? "First line\n\n- second line" : `line ${index}` })) });
    expect(ambientBot(long, [], turnLive).chat).toHaveLength(6);
    const viewed = ambientBot(long, [], turnLive, 40).chat!;
    expect(viewed).toHaveLength(40);
    expect(viewed.at(-1)!.text).toBe("First line\nsecond line");
  });

  it("marks an unread reply done, a failed step an error, and the rest idle with their newest line", () => {
    const reply = message({ text: "The footer is fixed." });
    expect(ambientBot(bot({ unread: true, messages: [reply] }), [], turnLive)).toMatchObject({ status: "done", unread: true, line: "The footer is fixed.", at: reply.at });
    expect(ambientBot(bot({ messages: [message({ kind: "activity", tool: { name: "Bash", ok: false } })] }), [], turnLive).status).toBe("error");
    expect(ambientBot(bot({ messages: [reply] }), [], turnLive).status).toBe("idle");
  });

  it("leaves out hidden and moved bots, and only passes this app's own pictures", () => {
    const snapshot = ambientSnapshot([
      bot({ avatarUrl: "/api/bots/nova/avatar.png", avatarCrop: "circle" } as Partial<Bot>),
      bot({ id: "ghost", hidden: true }),
      bot({ id: "moved", movedTo: { kind: "cloud" } } as unknown as Partial<Bot>),
      bot({ id: "far", avatarUrl: "https://example.com/a.png", avatarCrop: "circle" } as Partial<Bot>),
    ], [], turnLive, "en");
    expect(snapshot.bots.map((entry) => [entry.id, entry.avatar])).toEqual([["nova", "/api/bots/nova/avatar.png"], ["far", null]]);
    expect(snapshot.labels.idle).toBe("Idle");
    expect(snapshot.lang).toBe("en");
  });

  describe("group conversations", () => {
    const room = (fields: Partial<Group> = {}): Group => ({ id: "room1", threadId: "rt1", name: "Launch crew", memberIds: ["nova", "quill"], defaultResponder: "all", bulletin: "", unread: false, createdAt: 1, messages: [], ...fields }) as unknown as Group;
    const members = [bot(), bot({ id: "quill", name: "Quill", color: "orange", threadId: "t2" } as Partial<Bot>)];

    it("feed the island the room like a bot: named for the room, drawn as the member speaking now", () => {
      const working = ambientRoom(room({ busyBotId: "quill", turnStartedAt: 50 }), members, [], turnLive)!;
      expect(working).toMatchObject({ id: "room1", threadId: "rt1", name: "Launch crew", color: "orange", status: "working", room: true, since: 50 });
      expect(working.detail).toContain("Quill");
      const resting = ambientRoom(room({ unread: true, messages: [message({ text: "Shipped the build", from: { botId: "nova", name: "Nova" } } as Partial<Message>)] }), members, [], turnLive)!;
      expect(resting).toMatchObject({ status: "done", color: "blue", unread: true, line: "Nova: Shipped the build" });
      expect(resting.chat?.map((entry) => entry.text)).toEqual(["Shipped the build"]);
    });

    it("wait on the person for a question or an approval in the room, answerable in place", () => {
      const asking = ambientRoom(room({ messages: [approval()] }), members, [], turnLive)!;
      expect(asking).toMatchObject({ status: "needs-you", waits: "approval", approval: { requestId: "r1", threadId: "rt1" } });
      const waiting = ambientRoom(room({ tasks: [{ threadId: "rt1", title: "x", createdAt: 1, activity: "waiting-on-you" }] }), members, [], turnLive)!;
      expect(waiting).toMatchObject({ status: "needs-you", waits: "other" });
    });

    it("join the snapshot after the bots, without bot-to-bot channels or rooms with no member left", () => {
      const snapshot = ambientSnapshot(members, [], turnLive, "en", undefined, null, [
        room(), room({ id: "dm1", threadId: "dt", dm: true }), room({ id: "empty", threadId: "et", memberIds: ["gone"] }),
      ]);
      expect(snapshot.bots.map((entry) => [entry.id, entry.room ?? false])).toEqual([["nova", false], ["quill", false], ["room1", true]]);
    });

    it("stay quiet while the person has the room open in the focused app", () => {
      const watch = { selectedId: "room1", focused: true, watched: new Map<string, string>() };
      const [, , shown] = ambientSnapshot(members, [], turnLive, "en", watch, null, [room({ unread: true })]).bots;
      expect(shown).toMatchObject({ id: "room1", quiet: true });
    });
  });
});
