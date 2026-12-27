import { api, errorText, events } from "./api";
import { routines } from "./routines.svelte";
import { app } from "./state.svelte";
import type { CheckInSettings, CheckInsView, Suggestion } from "./types";

class CheckInStore {
  view = $state<CheckInsView | null>(null);
  /** Whether the Routines screen shows the check-in settings. */
  open = $state(false);
  private started = false;

  /** The bots that could check in: its connection has to be able to use tools. */
  bots = $derived(app.workspace.bots.filter((b) => app.usesTools(b.connection.provider)));

  bot = $derived(app.bot(this.view?.settings.botId));

  start() {
    void this.load();
    if (this.started) return;
    this.started = true;
    void events.onCheckInChanged(({ view, arrived }) => {
      this.view = view;
      if (!arrived) return;
      app.upsertChat(arrived);
      const looking = app.view === "chats" && app.activeChat?.id === arrived.id && !document.hidden && document.hasFocus();
      if (!looking) app.unread[arrived.id] = true;
    });
  }

  async load() {
    try {
      this.view = await api.checkInsGet();
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  async set(patch: Partial<CheckInSettings>): Promise<boolean> {
    if (!this.view) return false;
    const settings = { ...this.view.settings, ...patch };
    settings.botId = app.bot(settings.botId)?.id ?? this.bots[0]?.id ?? null;
    if (settings.toHour <= settings.fromHour) {
      if (patch.toHour === undefined) settings.toHour = settings.fromHour + 1;
      else settings.fromHour = settings.toHour - 1;
    }
    try {
      this.view = await api.checkInsSet(settings);
      return true;
    } catch (error) {
      app.toast(errorText(error), "warn");
      await this.load();
      return false;
    }
  }

  async now() {
    if (!this.bot && !(await this.set({}))) return;
    try {
      await api.checkInNow();
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  /** The suggestions that wait for an answer in a chat. */
  waitingIn(chatId: string): Suggestion[] {
    return this.view && this.view.settings.chatId === chatId ? this.view.suggestions : [];
  }

  async answer(chatId: string, suggestion: Suggestion, accept: boolean) {
    try {
      this.view = await api.suggestionAnswer(suggestion.id, accept);
    } catch (error) {
      app.toast(errorText(error), "warn");
      await this.load();
      return;
    }
    if (!accept) return;
    if (suggestion.kind === "routine") {
      app.toast(`“${suggestion.title}” is on.`);
      void routines.load();
      return;
    }
    const chat = app.chat(chatId);
    if (chat && !(await app.send(chat, suggestion.request))) app.drafts[chat.id] ||= suggestion.request;
  }
}

export const checkIns = new CheckInStore();
