/** Provider ids as `silas_core::model::Provider` serializes them. */
export type ProviderId =
  | "ollama"
  | "chat_gpt_plan"
  | "claude_plan"
  | "open_ai"
  | "anthropic"
  | "gemini"
  | "xai"
  | "open_router"
  | "open_ai_compatible";

export type ProviderKind = "local" | "plan" | "api";

export interface Connection {
  provider: ProviderId;
  model: string;
  workspaceActions: boolean;
  /** Only used by `open_ai_compatible`. */
  baseUrl: string;
}

export interface Bot {
  id: string;
  name: string;
  title: string;
  description: string;
  instructions: string;
  /** The model the bot used before it was moved into Silas. */
  originalModel: string;
  primaryThread: string;
  library: string[];
  connection: Connection;
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "bot" | "app" | string;
  kind: string;
  text: string;
  at: number;
  /** In a group chat, the member that wrote this reply. */
  speakerBotId: string | null;
}

export interface Chat {
  id: string;
  title: string;
  botId: string | null;
  isGroup: boolean;
  memberIds: string[];
  messages: Message[];
}

export interface Routine {
  id: string;
  name: string;
  prompt: string;
  botId: string | null;
  schedule: unknown;
  wasEnabled: boolean;
  createdHere: boolean;
}

export interface MigrationRecord {
  id: string;
  source: string;
  at: number;
  botIds: string[];
  chatIds: string[];
  redactedSecrets: number;
  undone: boolean;
}

export interface Workspace {
  bots: Bot[];
  chats: Chat[];
  routines: Routine[];
  migrations: MigrationRecord[];
  openaiDefaultModel: string;
  jobFolder: string;
  reducedMotion: boolean;
  seenHints: string[];
}

export interface Profile {
  displayName: string;
}

export interface BotDraft {
  name: string;
  title: string;
  instructions: string;
}

export interface BotPatch {
  botId: string;
  title?: string;
  description?: string;
  instructions?: string;
  connection?: Connection;
  library?: string[];
}

export interface CreatedBot {
  bot: Bot;
  chat: Chat;
}

export type ActionKind = "create_chat" | "rename_chat" | "save_routine" | "use_connector";

/** A change the model proposed. Nothing happens until the person approves it. */
export interface ProposedAction {
  id: string;
  kind: ActionKind;
  label: string;
  title: string | null;
  name: string | null;
  prompt: string | null;
  schedule: string | null;
}

export interface ActionOutcome {
  workspace: Workspace;
  message: Message | null;
  openChatId: string | null;
}

export interface ProviderStatus {
  provider: ProviderId;
  label: string;
  kind: ProviderKind;
  keySaved: boolean;
  sessionKey: boolean;
  keyPage: string;
  defaultModel: string;
  /** Codex CLI or Claude Code for subscriptions. */
  client: string | null;
  clientInstallUrl: string | null;
  available: boolean;
}

export interface CheckOutcome {
  ok: boolean;
  message: string;
}

export interface SearchHit {
  chatId: string;
  messageId: string | null;
  title: string;
  snippet: string;
  botId: string | null;
  isGroup: boolean;
  at: number;
}

export interface ImportSummary {
  workspace: Workspace;
  bots: number;
  chats: number;
  routines: number;
}

export type MigrationSource = "chatgpt" | "claude" | "paste";

export interface MigrationPreview {
  id: string;
  source: string;
  chats: { title: string; messages: number }[];
  bots: { name: string; title: string }[];
  detectedApps: string[];
  redactedSecrets: number;
  warnings: string[];
}

export interface MigrationApplied {
  workspace: Workspace;
  record: MigrationRecord;
}

export interface MigrationUndone {
  workspace: Workspace;
  bots: number;
  chats: number;
}

export interface VaultLogin {
  host: string;
  username: string;
}

export type BrowserState = "idle" | "starting" | "running" | "needs_you" | "finished" | "failed";

export interface BrowserStatus {
  chatId: string;
  state: BrowserState;
  url: string;
  title: string;
  detail: string;
  /** The job page offers an application form the person can open. */
  canApply: boolean;
}

export interface GmailConnect {
  mode: "oauth" | "password";
  address?: string;
  password?: string;
  clientFile?: string;
}

export interface AppSettings {
  reducedMotion?: boolean;
  jobFolder?: string;
  openaiDefaultModel?: string;
  seenHint?: string;
}

export interface ReplyDelta {
  chatId: string;
  botId: string;
  text: string;
}

export interface ReplyDone {
  chatId: string;
  botId: string | null;
  message: Message | null;
  actions: ProposedAction[];
  /** True while another group member still has to reply. */
  more: boolean;
}

export interface ReplyError {
  chatId: string;
  error: string;
}

export interface BrowserStatusEvent {
  chatId: string;
  status: BrowserStatus;
}
