import { rmSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";

import { CUSTOM_SECRET_TARGET } from "../../shared/credential-request.ts";
import type { Notification } from "../../shared/notification.ts";
import type { SecretRequestCardData } from "../../shared/wire.ts";
import { DATA_DIR } from "../config.ts";
import { memberRunThreadId } from "../room-member-runs.ts";
import { Store, type BotRecord } from "../store.ts";
import { createAskCards, type AskCardsDeps } from "./ask-cards.ts";
import { createPersonWaits } from "./person-waits.ts";

const SECRET: SecretRequestCardData = { target: CUSTOM_SECRET_TARGET, label: "Mailbox password", description: "desc", reason: "To read the mail.", placeholder: "", helpUrl: "", requestKey: "k", delivery: "ref" };
const SIGN_IN = { url: "https://example.com", site: "example.com", place: "browser", reason: "The dashboard is behind a login." } as const;
const flush = () => new Promise((resolve) => setImmediate(resolve));

function fixture() {
  const store = new Store(() => ({ instanceId: "claude", model: "claude-sonnet-5" }));
  const sent: Notification[] = [];
  const known = new Set<string>();
  const waits = createPersonWaits({ store, notify: (notification) => { if (notification) sent.push(notification); }, threadsWithCards: () => [...known] });
  const bot = store.createBot({ name: "Postie" });
  const thread = store.createTask(bot.id, "Work", false)!.threadId;
  const task = () => store.taskByThread(bot.id, thread)!;
  const card = (patch: Record<string, unknown> = {}) => store.appendMessage(thread, { role: "bot", kind: "secret", text: "enter it", secret: { ...SECRET, ...patch } });
  return { store, waits, sent, known, bot, thread, task, card };
}

describe("a conversation resting on the person", () => {
  beforeEach(() => rmSync(DATA_DIR, { recursive: true, force: true }));

  it("waits on the person with no turn running, while the card is open", () => {
    const { store, bot, thread, task, card } = fixture();
    const asked = card();
    expect(task()).toMatchObject({ activity: "waiting-on-you", busy: false });
    expect(store.bot(bot.id)).toMatchObject({ activity: "waiting-on-you", busy: false });
    store.patchMessage(thread, asked.id, { secret: { ...SECRET, provided: true } });
    expect(task()).toMatchObject({ activity: "idle", busy: false });
    expect(store.bot(bot.id)).toMatchObject({ activity: "idle", busy: false });
  });

  it.each([
    ["saved", { provided: true }],
    ["declined", { dismissed: true }],
    ["replaced", { superseded: true }],
    ["stopped", { stopped: true }],
  ])("stops counting a card that was %s", (_name, settled) => {
    const { store, thread, task, card } = fixture();
    const asked = card();
    store.patchMessage(thread, asked.id, { secret: { ...SECRET, ...settled } });
    expect(task().activity).toBe("idle");
  });

  it("keeps a running turn's own state, and comes back to waiting when it ends", () => {
    const { store, bot, thread, task, card } = fixture();
    store.setTaskActivity(bot.id, thread, "working");
    card();
    expect(task()).toMatchObject({ activity: "working", busy: true });
    store.setTaskActivity(bot.id, thread, "idle");
    expect(task()).toMatchObject({ activity: "waiting-on-you", busy: false });
    store.setTaskActivity(bot.id, thread, "working");
    expect(task()).toMatchObject({ activity: "working", busy: true });
    store.setTaskActivity(bot.id, thread, "idle");
    expect(task()).toMatchObject({ activity: "waiting-on-you", busy: false });
  });

  it("leaves a card saved during a running turn idle at the turn's end", () => {
    const { store, bot, thread, task, card } = fixture();
    store.setTaskActivity(bot.id, thread, "working");
    const asked = card();
    store.patchMessage(thread, asked.id, { secret: { ...SECRET, provided: true } });
    store.setTaskActivity(bot.id, thread, "idle");
    expect(task()).toMatchObject({ activity: "idle", busy: false });
  });

  it("reads a running turn's approval but does not rest on it", () => {
    const { store, waits, thread, task } = fixture();
    store.appendMessage(thread, { role: "bot", kind: "options", card: { title: "Allow", options: ["Allow"], requestId: "r", tool: "Bash" } as never });
    expect(waits.open(thread)).toMatchObject({ kind: "approval" });
    expect(task().activity).toBe("idle");
  });

  it("lists every conversation resting on the person by its card's kind, newest first, for an inbox", () => {
    const { store, waits, bot, thread, card } = fixture();
    const room = store.createGroup("Launch", [bot.id]);
    const password = card();
    const signIn = store.appendMessage(room.threadId, { role: "bot", kind: "signin", text: "sign in", at: password.at + 1, from: { botId: bot.id, name: bot.name, color: bot.color }, signIn: { ...SIGN_IN } });
    expect(waits.waiting()).toEqual([
      expect.objectContaining({ kind: "sign-in", label: "example.com", threadId: room.threadId, botId: bot.id, messageId: signIn.id }),
      expect.objectContaining({ kind: "password", label: "Mailbox password", threadId: thread, botId: bot.id, messageId: password.id }),
    ]);
    store.patchMessage(thread, password.id, { secret: { ...SECRET, provided: true } });
    expect(waits.waiting().map((wait) => wait.kind)).toEqual(["sign-in"]);
  });

  it("shows a card asked in a room on the room's thread", () => {
    const { store, bot } = fixture();
    const room = store.createGroup("Launch", [bot.id]);
    const asked = store.appendMessage(room.threadId, { role: "bot", kind: "secret", text: "enter it", from: { botId: bot.id, name: bot.name, color: bot.color }, secret: { ...SECRET } });
    expect(store.groupTaskByThread(room.id, room.threadId)?.activity).toBe("waiting-on-you");
    expect(Boolean(store.bot(bot.id)?.busy)).toBe(false);
    store.patchMessage(room.threadId, asked.id, { secret: { ...SECRET, provided: true } });
    expect(store.groupTaskByThread(room.id, room.threadId)?.activity).toBeUndefined();
  });

  it("follows the branch the person is on", () => {
    const { store, thread, task, card } = fixture();
    const before = store.appendMessage(thread, { role: "user", kind: "text", text: "start" });
    const asked = card();
    expect(task().activity).toBe("waiting-on-you");
    const other = store.appendMessage(thread, { role: "user", kind: "text", text: "another way", parentId: before.id });
    store.setActiveLeaf(thread, other.id);
    expect(task().activity).toBe("idle");
    store.setActiveLeaf(thread, asked.id);
    expect(task().activity).toBe("waiting-on-you");
  });

  it("restores what rested on the person after a restart, and leaves a card nobody answered for a week", () => {
    const { store, waits, known, thread, task, bot } = fixture();
    const left = store.createTask(bot.id, "Old work", false)!.threadId;
    store.appendMessage(thread, { role: "bot", kind: "secret", text: "x", secret: { ...SECRET } });
    store.appendMessage(left, { role: "bot", kind: "secret", text: "x", at: Date.now() - 8 * 24 * 60 * 60_000, secret: { ...SECRET } });
    (store.bots as BotRecord[]).forEach((one) => one.tasks?.forEach((row) => { row.activity = "idle"; }));
    known.add(thread).add(left);
    waits.boot();
    expect(task()).toMatchObject({ activity: "waiting-on-you", busy: false });
    expect(store.bot(bot.id)?.busy).toBe(false);
    expect(store.taskByThread(bot.id, left)?.activity).toBe("idle");
  });
});

describe("a room's running turn waiting on an approval", () => {
  beforeEach(() => rmSync(DATA_DIR, { recursive: true, force: true }));

  function room() {
    const base = fixture();
    const { store, bot } = base;
    const group = store.createGroup("Launch", [bot.id]);
    const asking = group.threadId;
    const open = store.createGroupTask(group.id, "Another thread")!.threadId;
    const activity = (threadId = asking) => store.groupTaskByThread(group.id, threadId)?.activity;
    const from = { botId: bot.id, name: bot.name, color: bot.color };
    const approval = (requestId: string, threadId = asking) => store.appendMessage(threadId, { role: "bot", kind: "options", from,
      card: { title: "Approval needed", subtitle: "rm -r ./private-notes", options: [], requestId, requestType: "permission", tool: "Bash" } });
    const settle = (message: ReturnType<typeof approval>, patch: Record<string, unknown>) => store.patchMessage(asking, message.id, { card: { ...message.card!, ...patch } });
    return { ...base, group, asking, open, activity, from, approval, settle };
  }

  it("marks only the thread that asks while another is open and the bot works, and carries nothing of the card", () => {
    const { store, bot, group, asking, open, activity, approval, settle } = room();
    expect(store.group(group.id)?.threadId).toBe(open);
    store.setActivity(bot.id, "working");
    const asked = approval("a1");
    expect(activity()).toBe("waiting-on-you");
    expect(activity(open)).toBeUndefined();
    expect(store.bot(bot.id)).toMatchObject({ activity: "working", busy: true });
    expect(store.groupTasks(group.id).filter((task) => task.threadId === asking)).toHaveLength(1);
    expect(JSON.stringify(store.groupTasks(group.id))).not.toContain("private-notes");
    settle(asked, { answered: "allow" });
    expect(activity()).toBeUndefined();
  });

  it("marks the conversation a member's own run asks in", () => {
    const { bot, asking, open, activity, approval } = room();
    approval("a1", memberRunThreadId(asking, bot.id));
    expect(activity()).toBe("waiting-on-you");
    expect(activity(open)).toBeUndefined();
  });

  it.each([
    ["denied", { answered: "deny" }],
    ["timed out", { answered: "deny", dismissed: true, expired: true }],
    ["closed by a stop", { answered: "unavailable", dismissed: true }],
  ])("clears once the approval was %s", (_name, settled) => {
    const { activity, approval, settle } = room();
    const asked = approval("a1");
    expect(activity()).toBe("waiting-on-you");
    settle(asked, settled);
    expect(activity()).toBeUndefined();
  });

  it("keeps waiting until the last approval, and then on a card that outlives the turn", () => {
    const { store, asking, activity, from, approval, settle } = room();
    const first = approval("a1"), second = approval("a2");
    settle(second, { answered: "allow" });
    expect(activity()).toBe("waiting-on-you");
    const secret = store.appendMessage(asking, { role: "bot", kind: "secret", text: "enter it", from, secret: { ...SECRET } });
    settle(first, { answered: "allow" });
    expect(activity()).toBe("waiting-on-you");
    store.patchMessage(asking, secret.id, { secret: { ...SECRET, provided: true } });
    expect(activity()).toBeUndefined();
  });

  it("does not rest on it: nothing in the inbox, no notification, and the turn's end is still news", async () => {
    const { waits, sent, asking, approval } = room();
    approval("a1");
    await flush();
    expect(waits.waiting()).toEqual([]);
    expect(waits.atTurnEnd(asking, "Done.")).toBe(false);
    expect(sent).toEqual([]);
  });

  it("keeps an archived thread archived, and a deleted one gone", () => {
    const { store, group, asking, activity, approval, settle } = room();
    store.patchGroupTask(group.id, asking, { archivedAt: 5 });
    const asked = approval("a1");
    expect(store.groupTaskByThread(group.id, asking)).toMatchObject({ archivedAt: 5, activity: "waiting-on-you" });
    settle(asked, { answered: "allow" });
    expect(store.groupTaskByThread(group.id, asking)?.archivedAt).toBe(5);
    approval("a2");
    store.deleteGroupTask(group.id, asking);
    expect(activity()).toBeUndefined();
    expect(store.groupTasks(group.id)).toHaveLength(1);
  });

  it("does not wait after a restart on an approval whose turn is gone, whatever is written next", () => {
    const { asking, activity, approval, from } = room();
    approval("a1");
    const restarted = new Store(() => ({ instanceId: "claude", model: "claude-sonnet-5" }));
    const group = restarted.groupByThread(asking)!;
    const now = () => restarted.groupTaskByThread(group.id, asking)?.activity;
    expect(activity()).toBe("waiting-on-you");
    const waits = createPersonWaits({ store: restarted, notify: () => {}, threadsWithCards: () => [asking] });
    waits.boot();
    expect(now()).toBeUndefined();
    const secret = restarted.appendMessage(asking, { role: "bot", kind: "secret", text: "enter it", from, secret: { ...SECRET } });
    expect(now()).toBe("waiting-on-you");
    restarted.patchMessage(asking, secret.id, { secret: { ...SECRET, provided: true } });
    expect(now()).toBeUndefined();
  });
});

describe("a person who moved on from a question", () => {
  beforeEach(() => rmSync(DATA_DIR, { recursive: true, force: true }));

  const FOLDER = "What folder on your computer should Juno use for trip files?";

  function juno() {
    const store = new Store(() => ({ instanceId: "claude", model: "claude-sonnet-5" }));
    const live = new Set<string>();
    const cards = createAskCards({
      store, node: () => undefined, delegatorOf: () => undefined, notify: () => {}, copiedInto: () => false,
      live: (_threadId, requestId) => live.has(requestId), answerNode: () => false,
      answerCard: async () => ({ ok: true as const }), answeredIn: (threadId) => threadId,
    } satisfies AskCardsDeps);
    const known = new Set<string>();
    const waits = () => createPersonWaits({ store, notify: () => {}, threadsWithCards: () => [...known], settle: (threadId) => cards.movedOn(threadId) });
    const bot = store.createBot({ name: "Juno" });
    const thread = store.createTask(bot.id, "Craft fair trip", false)!.threadId;
    known.add(thread);
    const task = () => store.taskByThread(bot.id, thread)!;
    const ask = (requestId: string, question = FOLDER) => store.appendMessage(thread, { role: "bot", kind: "options", text: question,
      card: { title: "Your bot has a question", subtitle: question, options: [], requestId, requestType: "question",
        questionRequest: { version: 1, questions: [{ question, options: [{ label: "~/Trips" }, { label: "~/Documents/Trips" }] }] } } });
    const say = (text: string) => store.appendMessage(thread, { role: "user", kind: "text", text });
    return { store, cards, live, known, waits, bot, thread, task, ask, say };
  }

  it("retires the question when the person sends a new message after its turn ended unanswered, and stops waiting", () => {
    const { store, cards, live, waits, bot, thread, task, ask, say } = juno();
    waits();
    store.setTaskActivity(bot.id, thread, "working");
    live.add("q2");
    const asked = ask("q2");
    store.setTaskActivity(bot.id, thread, "waiting-on-you");
    live.delete("q2");
    store.setTaskActivity(bot.id, thread, "idle");
    expect(task()).toMatchObject({ activity: "waiting-on-you", busy: false });
    say("ok");
    cards.movedOn(thread);
    expect(store.activePath(thread).find((row) => row.id === asked.id)?.card).toMatchObject({ answered: "unavailable", dismissed: true });
    expect(task()).toMatchObject({ activity: "idle", busy: false });
    expect(store.bot(bot.id)).toMatchObject({ activity: "idle" });
  });

  it("keeps a question its running turn still waits on when the person writes, and retires it once that turn ends", () => {
    const { store, cards, live, waits, bot, thread, task, ask, say } = juno();
    waits();
    store.setTaskActivity(bot.id, thread, "working");
    live.add("q1");
    const asked = ask("q1");
    say("~/Trips please");
    cards.movedOn(thread);
    expect(store.activePath(thread).find((row) => row.id === asked.id)?.card?.answered).toBeUndefined();
    live.delete("q1");
    store.setTaskActivity(bot.id, thread, "idle");
    expect(store.activePath(thread).find((row) => row.id === asked.id)?.card).toMatchObject({ answered: "unavailable", dismissed: true });
    expect(task()).toMatchObject({ activity: "idle", busy: false });
  });

  it("clears a stale wait like Juno's on restart, and still waits on a question nobody wrote past", () => {
    const { store, known, waits, bot, thread, task, ask, say } = juno();
    const answered = ask("q1", "Which dates?");
    store.patchMessage(thread, answered.id, { card: { ...answered.card!, answered: "answer", answeredText: "May 3-5" } });
    const stale = ask("q2");
    say("ok");
    store.appendMessage(thread, { role: "bot", kind: "text", text: "Setup's done: trip files go in ~/Trips." });
    const other = store.createTask(bot.id, "Packing list", false)!.threadId;
    const resting = store.appendMessage(other, { role: "bot", kind: "options", text: "Carry-on only?",
      card: { title: "Your bot has a question", subtitle: "Carry-on only?", options: ["Yes", "No"], requestId: "q3", requestType: "question" } });
    known.add(other);
    waits().boot();
    expect(store.activePath(thread).find((row) => row.id === stale.id)?.card).toMatchObject({ answered: "unavailable", dismissed: true });
    expect(task()).toMatchObject({ activity: "idle", busy: false });
    expect(store.activePath(other).find((row) => row.id === resting.id)?.card?.answered).toBeUndefined();
    expect(store.taskByThread(bot.id, other)).toMatchObject({ activity: "waiting-on-you", busy: false });
  });

  function junoSetup() {
    const fixture = juno();
    const { store, live, waits, bot, thread, ask, say } = fixture;
    waits();
    store.setTaskActivity(bot.id, thread, "working");
    live.add("q1");
    const first = ask("q1", "Should Juno do anything on its own, or purely on-demand?");
    store.patchMessage(thread, first.id, { card: { ...first.card!, answered: "answer", answeredText: "On demand + trip reminders" } });
    live.delete("q1");
    live.add("q2");
    const folder = ask("q2");
    store.appendMessage(thread, { role: "user", kind: "text", text: "uh no", steered: true } as never);
    fixture.cards.movedOn(thread);
    live.delete("q2");
    store.setTaskActivity(bot.id, thread, "idle");
    return { ...fixture, folder, finish: () => {
      say("ok");
      const approval = store.appendMessage(thread, { role: "bot", kind: "options", card: { title: "Approval needed", subtitle: "mkdir -p ~/Trips", options: [], requestId: "a1", requestType: "permission", tool: "Bash" } });
      store.patchMessage(thread, approval.id, { card: { ...approval.card!, answered: "allow" } });
      const profile = store.appendMessage(thread, { role: "bot", kind: "options", card: { title: "Update Juno's profile?", options: [], requestId: "p1", tool: "update_profile", mcpRequest: {} } as never });
      store.patchMessage(thread, profile.id, { card: { ...profile.card!, answered: "allow", dismissed: true, autoApplied: true } });
      say("ok");
      store.appendMessage(thread, { role: "bot", kind: "text", text: "Setup's done and ready to go. Want me to plan another trip, or revisit the Ghent fair itinerary?" });
    } };
  }

  it("does not wait on the person after juno's setup ends on a plain closing question", () => {
    const { store, bot, thread, task, folder, finish } = junoSetup();
    finish();
    expect(store.activePath(thread).find((row) => row.id === folder.id)?.card).toMatchObject({ answered: "unavailable", dismissed: true });
    expect(task()).toMatchObject({ activity: "idle", busy: false });
    expect(store.bot(bot.id)?.activity).not.toBe("waiting-on-you");
  });

  it("clears juno's persisted state on the next start: the stale folder question closes and nothing waits", () => {
    const fixture = juno();
    const { store, known, waits, bot, thread, task, ask, say } = fixture;
    const first = ask("q1", "Should Juno do anything on its own, or purely on-demand?");
    store.patchMessage(thread, first.id, { card: { ...first.card!, answered: "answer", answeredText: "On demand + trip reminders" } });
    const folder = ask("q2");
    store.appendMessage(thread, { role: "user", kind: "text", text: "uh no", steered: true } as never);
    say("ok");
    say("ok");
    store.appendMessage(thread, { role: "bot", kind: "text", text: "Setup's done and ready to go. Want me to plan another trip, or revisit the Ghent fair itinerary?" });
    known.add(thread);
    const started = waits();
    started.boot();
    expect(store.activePath(thread).find((row) => row.id === folder.id)?.card).toMatchObject({ answered: "unavailable", dismissed: true });
    expect(task()).toMatchObject({ activity: "idle", busy: false });
    expect(store.bot(bot.id)?.activity).not.toBe("waiting-on-you");
    expect(started.waiting()).toEqual([]);
  });

  it("never waits on a plain question in the bot's words", () => {
    const { store, known, waits, bot, thread, task, say } = juno();
    say("Plan the Ghent trip");
    store.appendMessage(thread, { role: "bot", kind: "text", text: "Want me to plan another trip, or revisit the Ghent fair itinerary?" });
    known.add(thread);
    const started = waits();
    started.boot();
    expect(task().activity ?? "idle").toBe("idle");
    expect(store.bot(bot.id)?.activity).not.toBe("waiting-on-you");
    expect(started.waiting()).toEqual([]);
  });
});

describe("telling the person", () => {
  beforeEach(() => rmSync(DATA_DIR, { recursive: true, force: true }));

  it("says what is needed for a password, once, from the bot that asked", async () => {
    const { sent, card, thread, bot } = fixture();
    card();
    await flush();
    expect(sent).toEqual([expect.objectContaining({ kind: "secret", botId: bot.id, threadId: thread, title: "Postie needs your Mailbox password", body: "To read the mail." })]);
  });

  it("says who and where for a sign-in and an app to connect", async () => {
    const { store, sent, thread } = fixture();
    store.appendMessage(thread, { role: "bot", kind: "signin", text: "sign in", signIn: { ...SIGN_IN } });
    store.appendMessage(thread, { role: "bot", kind: "connector", text: "connect", connector: { slug: "gmail", label: "Gmail", description: "Read mail.", status: "required", resumeKey: "k" } });
    await flush();
    expect(sent.map(({ kind, title, body }) => ({ kind, title, body }))).toEqual([
      { kind: "sign-in", title: "Postie needs you to sign in to example.com", body: "The dashboard is behind a login." },
      { kind: "sign-in", title: "Postie needs you to connect Gmail", body: "Read mail." },
    ]);
  });

  it("asks once for a proposal left open, and not for one applied at once", async () => {
    const { store, sent, thread } = fixture();
    const applied = store.appendMessage(thread, { role: "bot", kind: "options", card: { title: "New routine", options: ["Allow"], requestId: "a", mcpRequest: {} } as never });
    store.patchMessage(thread, applied.id, { card: { ...applied.card!, autoApplied: true } });
    store.appendMessage(thread, { role: "bot", kind: "options", card: { title: "New skill", options: ["Allow"], requestId: "b", mcpRequest: {} } as never });
    await flush();
    expect(sent).toEqual([expect.objectContaining({ kind: "approval", title: "Postie needs approval", body: "New skill" })]);
  });

  it("leaves a provider's question and approval to the path that already announces them", async () => {
    const { store, sent, thread } = fixture();
    store.appendMessage(thread, { role: "bot", kind: "options", card: { title: "Which?", options: ["A"], requestId: "q", requestType: "question" } as never });
    store.appendMessage(thread, { role: "bot", kind: "options", card: { title: "Allow", options: ["Allow"], requestId: "p", tool: "Bash" } as never });
    await flush();
    expect(sent).toEqual([]);
  });

  it("does not ask for a card settled before anyone could hear of it", async () => {
    const { store, sent, thread, card } = fixture();
    const asked = card();
    store.patchMessage(thread, asked.id, { secret: { ...SECRET, superseded: true } });
    await flush();
    expect(sent).toEqual([]);
  });

  it("stays quiet for the first hour's offer to connect an app", async () => {
    const { store, sent, thread, task } = fixture();
    store.appendMessage(thread, { role: "bot", kind: "connector", text: "connect", connector: { slug: "gmail", label: "Gmail", description: "", status: "required", resumeKey: "first-hour-1" } });
    await flush();
    expect(sent).toEqual([]);
    expect(task().activity).toBe("idle");
  });

  it("does not call a turn finished when it rests on the person, and does once they wrote past the card", async () => {
    const { store, waits, sent, thread, card } = fixture();
    expect(waits.atTurnEnd(thread, "Hello")).toBe(false);
    card();
    await flush();
    sent.length = 0;
    expect(waits.atTurnEnd(thread, "I asked for the password.")).toBe(true);
    expect(sent).toEqual([]);
    store.appendMessage(thread, { role: "user", kind: "text", text: "skip that, check the calendar instead" });
    expect(waits.atTurnEnd(thread, "You have two meetings today.")).toBe(false);
    expect(waits.open(thread)).toBeUndefined();
  });

  it("calls a turn finished once the card has settled", () => {
    const { store, waits, thread, card } = fixture();
    const asked = card();
    store.patchMessage(thread, asked.id, { secret: { ...SECRET, provided: true } });
    expect(waits.atTurnEnd(thread, "Read the mail.")).toBe(false);
  });

  it("honours a bot whose notifications are off", async () => {
    const { store, sent, bot, card } = fixture();
    store.patchBot(bot.id, { notifications: false } as never);
    card();
    await flush();
    expect(sent).toEqual([]);
  });
});
