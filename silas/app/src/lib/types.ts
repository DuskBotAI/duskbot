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

/** How often a bot on an API or local model stops to ask before using a tool. */
export type Autonomy = "ask_every_time" | "ask_for_risky" | "run_alone";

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
  autonomy: Autonomy;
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
  /** Applications open in Chrome or Edge (the session flow) instead of the bot's browser pane. */
  externalBrowser: boolean;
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
  autonomy?: Autonomy;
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

export type Risk = "safe" | "risky";

/** A tool call that waits for the person's answer through `approval_resolve`. */
export interface ApprovalRequest {
  requestId: string;
  /** The tool call's id, as later `agent:tool` events name it. */
  callId: string;
  chatId: string;
  botId: string;
  tool: string;
  arguments: Record<string, unknown>;
  risk: Risk;
}

export type ToolPhase = "started" | "finished" | "declined";

export interface ToolEvent {
  chatId: string;
  botId: string;
  id: string;
  name: string;
  phase: ToolPhase;
  ok?: boolean;
  preview?: string;
  /** Sent with `started`. */
  arguments?: Record<string, unknown>;
}

export interface MemoryNote {
  id: string;
  botId: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
}

export interface MemoryDraft {
  botId: string;
  /** Empty for a new note. */
  id: string;
  title: string;
  body: string;
}

export interface Skill {
  slug: string;
  name: string;
  description: string;
  body: string;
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
  /** A one-time-code secret is saved next to the password. */
  hasTotp: boolean;
}

/** Which bots may use one login. Empty `botIds` means no bot; a login without a grant is the same. */
export interface VaultGrant {
  site: string;
  user: string;
  botIds: string[];
}

export type VaultAction = "fill" | "totp" | "reveal";

/** One use of a saved login. `botId` is empty when the person used it themselves. */
export interface VaultUse {
  at: number;
  botId: string;
  site: string;
  user: string;
  action: VaultAction;
}

export interface TotpCode {
  code: string;
  secondsLeft: number;
  period: number;
}

export type ExportFormat = "chrome" | "firefox" | "bitwarden" | "one_password";

/** `skipped` rows were not logins or lacked a website, user name or password; `duplicates` were already saved and left alone. */
export interface VaultImportReport {
  format: ExportFormat;
  added: number;
  replaced: number;
  skipped: number;
  duplicates: number;
  /** Imported logins that brought a one-time-code secret. */
  withTotp: number;
}

export type ConnectorKind = "builtin" | "mcp";

export interface ToolOverride {
  enabled: boolean;
  /** Null keeps the tool's own risk. */
  risk: Risk | null;
}

/** How Silas starts or reaches an MCP server. Key values live in the keychain, never here. */
export type McpTransport =
  | { type: "stdio"; command: string; args: string[]; envKeys: string[]; env?: Record<string, string> }
  | { type: "http"; url: string; headerKeys: string[] };

export type ConnectorState = "ok" | "error" | "off" | "unknown";

export interface ConnectorStatusView {
  state: ConnectorState;
  message: string;
}

export interface ConnectorView {
  id: string;
  kind: ConnectorKind;
  name: string;
  description: string;
  enabled: boolean;
  /** Empty means every bot. */
  botIds: string[];
  toolOverrides: Record<string, ToolOverride>;
  /** The built-in connector ("gmail", "jobs", "tracker") or the catalog entry it came from; empty for a custom server. */
  preset: string;
  transport: McpTransport | null;
  /** Keys that have a value saved in the keychain. */
  savedKeys: string[];
  status: ConnectorStatusView;
  /** Null until the connector has listed its tools. */
  toolCount: number | null;
  createdAt: number;
}

export interface ConnectorDraft {
  /** Empty for a new connector. */
  id: string;
  kind: ConnectorKind;
  name: string;
  enabled: boolean;
  botIds: string[];
  toolOverrides: Record<string, ToolOverride>;
  preset: string;
  transport: McpTransport | null;
  /** New key values to save in the keychain; a key left out keeps its saved value. */
  secrets: Record<string, string>;
}

export interface ConnectorTool {
  name: string;
  description: string;
  /** The tool's own risk before any override. */
  risk: Risk;
  enabled: boolean;
  riskOverride: Risk | null;
}

export interface ConnectorTest {
  ok: boolean;
  message: string;
  tools: number;
}

/** A value a catalog entry needs: a secret key for the keychain, or a plain setting such as a folder. */
export interface CatalogKey {
  name: string;
  label: string;
  /** Where to create the key; empty for plain settings. */
  helpUrl: string;
  secret: boolean;
}

export interface CatalogEntry {
  id: string;
  name: string;
  description: string;
  transport: McpTransport;
  keys: CatalogKey[];
  docsUrl: string;
  /** What must be installed first, such as "Node.js (npx)"; empty when nothing is. */
  requires: string;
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
  externalBrowser?: boolean;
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

/** Something on the page that needs the person: a captcha or a sign-in wall. */
export type BrowserAttention = "captcha" | "sign_in";

/** `browser:state`: one bot's embedded browser. */
export interface PaneState {
  botId: string;
  /** Empty while no page is open. */
  url: string;
  title: string;
  loading: boolean;
  userHasControl: boolean;
  botBusy: boolean;
  attention?: BrowserAttention;
}

/** The Browser pane's rectangle in CSS pixels, so the bot's native webview sits exactly over it. */
export interface PaneBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}
