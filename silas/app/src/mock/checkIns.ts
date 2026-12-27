import { emit } from "@tauri-apps/api/event";
import type { Chat, CheckInsView, Suggestion, Workspace } from "../lib/types";

const FOUND: Omit<Extract<Suggestion, { kind: "task" }>, "id" | "botId" | "at">[] = [
  {
    kind: "task",
    title: "Draft a reply to Priya about the venue",
    why: "Priya asked on Tuesday which date works, and the venue holds the room until tomorrow.",
    request: "Draft a reply to Priya Shah's email “Venue dates” saying that Thursday 14 January works for me. Show it to me before you send anything.",
  },
];

export function createCheckIns(workspace: Workspace, id: (prefix: string) => string) {
  const view: CheckInsView = {
    settings: { enabled: false, botId: null, everyHours: 4, fromHour: 8, toHour: 20, weekdaysOnly: false, chatId: null },
    running: false,
    last: null,
    nextAt: null,
    suggestions: [],
  };
  let seq = 0;

  const copy = () => structuredClone(view);
  const plan = () => (view.nextAt = view.settings.enabled ? (view.last?.at ?? Date.now()) + view.settings.everyHours * 3_600_000 : null);

  function look() {
    const botId = view.settings.botId;
    if (!botId || view.running) return;
    view.running = true;
    void emit("check_in:changed", { view: copy(), arrived: null });
    setTimeout(() => {
      view.running = false;
      const first = seq === 0;
      view.last = { at: Date.now(), ok: true, note: first ? "2 suggestions." : "Nothing worth raising." };
      plan();
      let arrived: Chat | null = null;
      if (first) {
        let chat = workspace.chats.find((c) => c.id === view.settings.chatId);
        if (!chat) {
          chat = { ...structuredClone(workspace.chats.find((c) => c.botId === botId && !c.isGroup)!), id: id("chat"), title: "Check-ins", messages: [] };
          workspace.chats.push(chat);
          view.settings.chatId = chat.id;
        }
        chat.messages.push({ id: id("message"), role: "assistant", kind: "text", text: "Priya still needs a date from you, and you've asked me for your week every Monday this month.", at: Date.now(), attachments: [], speakerBotId: null });
        view.suggestions = [
          { ...FOUND[0], id: ++seq, botId, at: Date.now() },
          {
            kind: "routine",
            id: ++seq,
            botId,
            at: Date.now(),
            title: "Monday week ahead",
            why: "You asked for this on each of the last three Mondays.",
            prompt: "List this week's meetings from my calendar and what I should prepare for each.",
            schedule: "every Monday at 8:30",
            when: "Every Monday at 08:30",
          },
        ];
        arrived = structuredClone(chat);
      }
      void emit("check_in:changed", { view: copy(), arrived });
    }, 1500);
  }

  return (cmd: string, args: Record<string, unknown>) => {
    if (cmd === "check_ins_set") {
      const starts = !view.settings.enabled && (args.settings as CheckInsView["settings"]).enabled;
      view.settings = { ...(args.settings as CheckInsView["settings"]), chatId: view.settings.chatId };
      plan();
      if (starts) look();
    }
    if (cmd === "check_in_now") look();
    if (cmd === "suggestion_answer") view.suggestions = view.suggestions.filter((s) => s.id !== args.id);
    return copy();
  };
}
