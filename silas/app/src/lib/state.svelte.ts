import { api, errorText, events } from "./api";
import { assignAvatars } from "./avatars";
import { chatActivity } from "./format";
import type {
  Bot,
  BrowserStatus,
  Chat,
  Message,
  Profile,
  ProposedAction,
  ProviderId,
  ProviderStatus,
  Workspace,
} from "./types";

export type Scope = "bots" | "all" | "groups";
export type PanelTab = "model" | "computer" | "library" | "activity";
export type SettingsTab = "providers" | "bots" | "vault" | "connectors" | "move" | "appearance";

export interface ReplyState {
  botId: string | null;
  partial: string;
  startedAt: number;
}

export interface Toast {
  id: number;
  text: string;
  tone: "ok" | "warn";
}

class AppStore {
  booted = $state(false);
  bootError = $state<string | null>(null);
  profile = $state<Profile | null>(null);
  workspace = $state<Workspace>({
    bots: [],
    chats: [],
    routines: [],
    migrations: [],
    openaiDefaultModel: "",
    jobFolder: "",
    reducedMotion: false,
    seenHints: [],
  });
  providers = $state<ProviderStatus[]>([]);

  view = $state<"chats" | "settings">("chats");
  settingsTab = $state<SettingsTab>("providers");
  settingsProvider = $state<ProviderId>("chat_gpt_plan");
  settingsBotId = $state<string | null>(null);

  scope = $state<Scope>("bots");
  selectedBotId = $state<string | null>(null);
  chatBySlot = $state<Record<string, string>>({});
  query = $state("");

  replies = $state<Record<string, ReplyState>>({});
  actions = $state<Record<string, ProposedAction[]>>({});
  errors = $state<Record<string, string>>({});
  failed = $state<Record<string, boolean>>({});
  drafts = $state<Record<string, string>>({});
  browser = $state<Record<string, BrowserStatus>>({});

  panelOpen = $state(true);
  panelTab = $state<PanelTab>("model");
  newBotOpen = $state(false);
  browserDialog = $state<{ chatId: string; url: string } | null>(null);
  toasts = $state<Toast[]>([]);

  systemReducedMotion = $state(false);

  avatars = $derived(assignAvatars(this.workspace.bots));
  reducedMotion = $derived(this.workspace.reducedMotion || this.systemReducedMotion);

  selectedBot = $derived(this.workspace.bots.find((b) => b.id === this.selectedBotId) ?? null);

  activeChat = $derived.by((): Chat | null => {
    const id = this.chatBySlot[this.slot()];
    if (id) {
      const chat = this.workspace.chats.find((c) => c.id === id);
      if (chat) return chat;
    }
    if (this.scope === "bots" && this.selectedBotId) {
      const own = this.botChats(this.selectedBotId);
      return own[0] ?? null;
    }
    return null;
  });

  panelBot = $derived.by((): Bot | null => {
    const chat = this.activeChat;
    if (chat?.botId) return this.workspace.bots.find((b) => b.id === chat.botId) ?? null;
    if (this.scope === "bots") return this.selectedBot;
    return null;
  });

  private toastSeq = 0;

  slot(): string {
    return this.scope === "bots" ? `bot:${this.selectedBotId ?? ""}` : this.scope;
  }

  async boot() {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.systemReducedMotion = media.matches;
    media.addEventListener("change", (e) => (this.systemReducedMotion = e.matches));
    this.listen();
    try {
      const [profile, workspace] = await Promise.all([api.profileGet(), api.workspaceLoad()]);
      this.profile = profile;
      this.setWorkspace(workspace);
      this.selectedBotId = workspace.bots[0]?.id ?? null;
      this.refreshProviders();
      this.booted = true;
    } catch (error) {
      this.bootError = errorText(error);
    }
  }

  async refreshProviders() {
    try {
      this.providers = await api.providersStatus();
    } catch (error) {
      this.toast(errorText(error), "warn");
    }
  }

  private listen() {
    events.onReplyDelta(({ chatId, botId, text }) => {
      const current = this.replies[chatId];
      if (!current) {
        this.replies[chatId] = { botId, partial: text, startedAt: Date.now() };
      } else {
        current.botId = botId;
        current.partial += text;
      }
    });
    events.onReplyDone(({ chatId, message, actions, more }) => {
      if (message) this.appendMessage(chatId, message);
      if (actions.length) this.actions[chatId] = [...(this.actions[chatId] ?? []), ...actions];
      if (more) {
        this.replies[chatId] = { botId: null, partial: "", startedAt: Date.now() };
      } else {
        delete this.replies[chatId];
      }
    });
    events.onReplyError(({ chatId, error }) => {
      delete this.replies[chatId];
      this.errors[chatId] = error;
      this.failed[chatId] = true;
    });
    events.onBrowserStatus(({ chatId, status }) => {
      this.browser[chatId] = status;
    });
  }

  setWorkspace(workspace: Workspace) {
    this.workspace = workspace;
  }

  bot(id: string | null | undefined): Bot | null {
    if (!id) return null;
    return this.workspace.bots.find((b) => b.id === id) ?? null;
  }

  chat(id: string | null | undefined): Chat | null {
    if (!id) return null;
    return this.workspace.chats.find((c) => c.id === id) ?? null;
  }

  botChats(botId: string): Chat[] {
    return this.workspace.chats
      .filter((c) => c.botId === botId && !c.isGroup)
      .sort((a, b) => chatActivity(b) - chatActivity(a));
  }

  groupChats(): Chat[] {
    return this.workspace.chats.filter((c) => c.isGroup).sort((a, b) => chatActivity(b) - chatActivity(a));
  }

  allChats(): Chat[] {
    return [...this.workspace.chats].sort((a, b) => chatActivity(b) - chatActivity(a));
  }

  upsertChat(chat: Chat) {
    const index = this.workspace.chats.findIndex((c) => c.id === chat.id);
    if (index >= 0) this.workspace.chats[index] = chat;
    else this.workspace.chats.push(chat);
  }

  upsertBot(bot: Bot) {
    const index = this.workspace.bots.findIndex((b) => b.id === bot.id);
    if (index >= 0) this.workspace.bots[index] = bot;
    else this.workspace.bots.push(bot);
  }

  appendMessage(chatId: string, message: Message) {
    const chat = this.chat(chatId);
    if (chat && !chat.messages.some((m) => m.id === message.id)) chat.messages.push(message);
  }

  selectScope(scope: Scope) {
    this.scope = scope;
    this.view = "chats";
    if (scope === "bots" && !this.selectedBotId) this.selectedBotId = this.workspace.bots[0]?.id ?? null;
  }

  selectBot(botId: string) {
    this.selectedBotId = botId;
    this.scope = "bots";
    this.view = "chats";
  }

  openChat(chat: Chat) {
    this.view = "chats";
    if (this.scope === "bots" && chat.botId && !chat.isGroup) this.selectedBotId = chat.botId;
    if (this.scope === "bots" && chat.isGroup) this.scope = "groups";
    this.chatBySlot[this.slot()] = chat.id;
    if (chat.botId && !chat.isGroup) {
      this.chatBySlot[`bot:${chat.botId}`] = chat.id;
      this.selectedBotId = chat.botId;
    }
  }

  openSettings(tab: SettingsTab) {
    this.view = "settings";
    this.settingsTab = tab;
  }

  openPanel(tab: PanelTab) {
    this.panelOpen = true;
    this.panelTab = tab;
  }

  async newChat(botId: string) {
    try {
      const chat = await api.chatCreate(botId, false);
      this.upsertChat(chat);
      this.selectBot(botId);
      this.openChat(chat);
      return chat;
    } catch (error) {
      this.toast(errorText(error), "warn");
      return null;
    }
  }

  async newGroup() {
    try {
      const chat = await api.chatCreate(null, true);
      this.upsertChat(chat);
      this.scope = "groups";
      this.openChat(chat);
    } catch (error) {
      this.toast(errorText(error), "warn");
    }
  }

  async send(chat: Chat, text: string): Promise<boolean> {
    const body = text.trim();
    if (!body) return false;
    delete this.errors[chat.id];
    delete this.failed[chat.id];
    const created = !this.replies[chat.id];
    if (created) this.replies[chat.id] = { botId: chat.isGroup ? null : chat.botId, partial: "", startedAt: Date.now() };
    try {
      const message = chat.isGroup ? await api.groupSend(chat.id, body) : await api.messageSend(chat.id, body);
      this.appendMessage(chat.id, message);
      return true;
    } catch (error) {
      if (created) delete this.replies[chat.id];
      this.errors[chat.id] = errorText(error);
      return false;
    }
  }

  async stop(chatId: string) {
    try {
      await api.replyStop(chatId);
    } finally {
      delete this.replies[chatId];
      this.errors[chatId] = "Reply stopped.";
    }
  }

  async resolveAction(chatId: string, action: ProposedAction, approve: boolean) {
    try {
      const outcome = await api.actionsResolve(chatId, action.id, approve);
      this.setWorkspace(outcome.workspace);
      this.actions[chatId] = (this.actions[chatId] ?? []).filter((a) => a.id !== action.id);
      if (outcome.openChatId) {
        const chat = this.chat(outcome.openChatId);
        if (chat) this.openChat(chat);
      }
    } catch (error) {
      this.errors[chatId] = errorText(error);
    }
  }

  async setReducedMotion(value: boolean) {
    try {
      this.setWorkspace(await api.settingsUpdate({ reducedMotion: value }));
    } catch (error) {
      this.toast(errorText(error), "warn");
    }
  }

  async markHint(id: string) {
    if (this.workspace.seenHints.includes(id)) return;
    this.workspace.seenHints.push(id);
    try {
      await api.settingsUpdate({ seenHint: id });
    } catch {
      /* the hint shows again next launch */
    }
  }

  providerStatus(id: ProviderId): ProviderStatus | undefined {
    return this.providers.find((p) => p.provider === id);
  }

  toast(text: string, tone: "ok" | "warn" = "ok") {
    const id = ++this.toastSeq;
    this.toasts.push({ id, text, tone });
    setTimeout(() => (this.toasts = this.toasts.filter((t) => t.id !== id)), 4200);
  }
}

export const app = new AppStore();
