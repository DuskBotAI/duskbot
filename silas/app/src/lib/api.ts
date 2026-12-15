import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  ActionOutcome,
  ApprovalRequest,
  AppSettings,
  Bot,
  BotDraft,
  BotPatch,
  BrowserStatus,
  BrowserStatusEvent,
  Chat,
  CheckOutcome,
  CreatedBot,
  GmailConnect,
  ImportSummary,
  MemoryDraft,
  MemoryNote,
  Message,
  MigrationApplied,
  MigrationPreview,
  MigrationSource,
  MigrationUndone,
  PaneBounds,
  PaneState,
  Profile,
  ProviderId,
  ProviderStatus,
  ReplyDelta,
  ReplyDone,
  ReplyError,
  SearchHit,
  Skill,
  ToolEvent,
  VaultLogin,
  Workspace,
} from "./types";

export function errorText(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
}

export const api = {
  workspaceLoad: () => invoke<Workspace>("workspace_load"),
  profileGet: () => invoke<Profile | null>("profile_get"),
  profileCreate: (name: string) => invoke<Profile>("profile_create", { name }),
  settingsUpdate: (settings: AppSettings) => invoke<Workspace>("settings_update", { settings }),

  botCreate: (draft: BotDraft) => invoke<CreatedBot>("bot_create", { draft }),
  botUpdate: (patch: BotPatch) => invoke<Bot>("bot_update", { patch }),
  botRename: (botId: string, name: string) => invoke<Bot>("bot_rename", { botId, name }),

  chatCreate: (botId: string | null, group: boolean) => invoke<Chat>("chat_create", { botId, group }),
  chatRename: (chatId: string, title: string) => invoke<Chat>("chat_rename", { chatId, title }),
  chatDelete: (chatId: string) => invoke<void>("chat_delete", { chatId }),
  chatSetMembers: (chatId: string, memberIds: string[]) =>
    invoke<Chat>("chat_set_members", { chatId, memberIds }),

  /**
   * Saves the person's message and starts the reply; the reply arrives as `reply:*` events.
   * Empty text asks again for the last message without saving a new one.
   */
  messageSend: (chatId: string, text: string) => invoke<Message>("message_send", { chatId, text }),
  groupSend: (chatId: string, text: string) => invoke<Message>("group_send", { chatId, text }),
  replyStop: (chatId: string) => invoke<void>("reply_stop", { chatId }),
  actionsResolve: (chatId: string, actionId: string, approve: boolean) =>
    invoke<ActionOutcome>("actions_resolve", { chatId, actionId, approve }),
  /** Answers an `approval:request`; the waiting tool call then runs or is declined. */
  approvalResolve: (requestId: string, approve: boolean) => invoke<void>("approval_resolve", { requestId, approve }),
  attachmentRead: (path: string) => invoke<string>("attachment_read", { path }),

  memoryList: (botId: string) => invoke<MemoryNote[]>("memory_list", { botId }),
  memorySave: (note: MemoryDraft) => invoke<MemoryNote>("memory_save", { note }),
  memoryDelete: (id: string) => invoke<boolean>("memory_delete", { id }),
  skillsList: (botId: string) => invoke<Skill[]>("skills_list", { botId }),
  /** An empty `previousSlug` saves a new skill; otherwise the skill keeps that slug and file. */
  skillSave: (botId: string, skill: Skill, previousSlug: string) =>
    invoke<Skill>("skill_save", { botId, skill, previousSlug }),
  skillDelete: (botId: string, slug: string) => invoke<boolean>("skill_delete", { botId, slug }),

  providersStatus: () => invoke<ProviderStatus[]>("providers_status"),
  keySave: (provider: ProviderId, key: string, persist: boolean) =>
    invoke<ProviderStatus>("key_save", { provider, key, persist }),
  keyRemove: (provider: ProviderId) => invoke<ProviderStatus>("key_remove", { provider }),
  keyVerify: (provider: ProviderId, key: string, baseUrl?: string) =>
    invoke<CheckOutcome>("key_verify", { provider, key, baseUrl: baseUrl ?? null }),
  subscriptionCheck: (provider: ProviderId) => invoke<CheckOutcome>("subscription_check", { provider }),
  subscriptionSignIn: (provider: ProviderId) => invoke<CheckOutcome>("subscription_sign_in", { provider }),
  modelsList: (provider: ProviderId, baseUrl?: string) =>
    invoke<string[]>("models_list", { provider, baseUrl: baseUrl ?? null }),

  search: (query: string) => invoke<SearchHit[]>("search", { query }),

  importDusk: (path: string | null) => invoke<ImportSummary>("import_dusk", { path }),
  migrationPreview: (source: MigrationSource, path: string | null, text: string | null, title: string | null) =>
    invoke<MigrationPreview>("migration_preview", { source, path, text, title }),
  migrationApply: (previewId: string, includeChats: boolean, includeBots: boolean) =>
    invoke<MigrationApplied>("migration_apply", { previewId, includeChats, includeBots }),
  migrationUndo: (migrationId: string) => invoke<MigrationUndone>("migration_undo", { migrationId }),

  vaultList: () => invoke<VaultLogin[]>("vault_list"),
  vaultSave: (host: string, username: string, password: string) =>
    invoke<VaultLogin[]>("vault_save", { host, username, password }),
  vaultRemove: (host: string, username: string) => invoke<VaultLogin[]>("vault_remove", { host, username }),

  browserOpen: (chatId: string, url: string) => invoke<BrowserStatus>("browser_open", { chatId, url }),
  browserResume: (chatId: string) => invoke<BrowserStatus>("browser_resume", { chatId }),
  browserApply: (chatId: string) => invoke<BrowserStatus>("browser_apply", { chatId }),
  /** Posts the job links on the open page into the chat as a `reply:done` event. */
  browserReadJobs: (chatId: string) => invoke<void>("browser_read_jobs", { chatId }),
  browserPaneBounds: (botId: string, bounds: PaneBounds) => invoke<void>("browser_pane_bounds", { botId, ...bounds }),
  browserState: (botId: string) => invoke<PaneState>("browser_state", { botId }),
  /** Opens an address, or searches for words, in the bot's browser pane. */
  browserNavigate: (botId: string, url: string) => invoke<void>("browser_navigate", { botId, url }),
  browserBack: (botId: string) => invoke<void>("browser_back", { botId }),
  browserForward: (botId: string) => invoke<void>("browser_forward", { botId }),
  browserReload: (botId: string) => invoke<void>("browser_reload", { botId }),
  /** The bot's browser tools wait without acting until `browserHandBack`. */
  browserTakeOver: (botId: string) => invoke<PaneState>("browser_take_over", { botId }),
  browserHandBack: (botId: string) => invoke<PaneState>("browser_hand_back", { botId }),
  gmailConnect: (request: GmailConnect) => invoke<CheckOutcome>("gmail_connect", { request }),
  jobsScan: (chatId: string | null) => invoke<CheckOutcome>("jobs_scan", { chatId }),
};

export const events = {
  onReplyDelta: (handler: (event: ReplyDelta) => void): Promise<UnlistenFn> =>
    listen<ReplyDelta>("reply:delta", (e) => handler(e.payload)),
  onReplyDone: (handler: (event: ReplyDone) => void): Promise<UnlistenFn> =>
    listen<ReplyDone>("reply:done", (e) => handler(e.payload)),
  onReplyError: (handler: (event: ReplyError) => void): Promise<UnlistenFn> =>
    listen<ReplyError>("reply:error", (e) => handler(e.payload)),
  onApprovalRequest: (handler: (event: ApprovalRequest) => void): Promise<UnlistenFn> =>
    listen<ApprovalRequest>("approval:request", (e) => handler(e.payload)),
  onAgentTool: (handler: (event: ToolEvent) => void): Promise<UnlistenFn> =>
    listen<ToolEvent>("agent:tool", (e) => handler(e.payload)),
  onBrowserStatus: (handler: (event: BrowserStatusEvent) => void): Promise<UnlistenFn> =>
    listen<BrowserStatusEvent>("browser:status", (e) => handler(e.payload)),
  onBrowserState: (handler: (event: PaneState) => void): Promise<UnlistenFn> =>
    listen<PaneState>("browser:state", (e) => handler(e.payload)),
};
