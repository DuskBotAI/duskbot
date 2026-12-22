// What GET /api/config tells the app about the server and its settings (re-exported by store.tsx).
import type { EffortLevel, LiveSettings } from "../../shared/wire";
import type { OnboardingStatus } from "@/lib/onboarding";
import type { ModelSelection } from "./store";

/** A saved credential: whether it is set and, for admins, its last four characters. The key itself never comes back. */
export interface SavedKey { configured: boolean; last4?: string }

export type NestedKeyName = "ttsKey" | "fishAudioKey" | "geminiTtsKey" | "deepgramKey" | "cartesiaKey" | "assemblyAiKey" | "jevApiKey" | "openrouterDeciderKey" | "gatewayDeciderKey" | "workersAiToken" | "openaiImageApiKey" | "customImageApiKey" | "openaiLiveKey";

/** GET /api/config, configured flags only; secrets are never echoed. */
export interface ConfigStatus {
  /** config.json could not be read: `lastGood` says its last good copy is in use, otherwise the defaults are. Absent or
   * null while it reads fine. */
  configFile?: { file: string; reason: string; lastGood: boolean } | null;
  /** The workspace's banner picture (GET /api/workspace/banner), by a version that changes with it; null without one. */
  workspaceBanner?: import("@/lib/place-banner").BannerSummary | null;
  /** The server reads chats, documents, artifacts and files a message points at with @; absent on an older server.
   * `files`: this person may point at the bot's files (the owner or an admin). */
  references?: { files: boolean };
  xai?: SavedKey;
  mistral?: SavedKey;
  cerebras?: SavedKey;
  groq?: SavedKey;
  greenference?: SavedKey;
  deepseek?: SavedKey;
  meta?: SavedKey;
  /** X research comes with dusk cloud plans: `included` while this server holds the plan's relay credential;
   * `unavailable` when the Admin said no to this desktop's paid sign-in. */
  xResearch?: { included: boolean; unavailable?: boolean };
  /** The person's own treg key for research: configured or not, never the key. */
  treg?: SavedKey;
  /** `everyClaudeBot`: the key runs every Claude bot, not only "Claude (API key)". */
  anthropic?: SavedKey & { everyClaudeBot?: boolean };
  openai?: SavedKey;
  openrouter?: SavedKey;
  openaiCompat?: SavedKey & { url?: string };
  /** what this server is entitled to; Settings shows only what works here.
   * `license` reaches admins only, and only while the key is inside its
   * warning window or grace period. */
  composio: SavedKey & { mode?: "managed" | "self-hosted" | "unavailable"; viaConnect?: boolean };
  /** `included`: cloud computers come with Cloud Pro, no key is saved. */
  box: SavedKey & { included?: boolean };
  vps: {
    configured: boolean;
    sshAlias: string;
    mode?: "shared" | "per-bot";
    autoStart?: boolean;
    independentScreens?: boolean;
    maxScreens?: number;
    idleTimeoutMinutes?: 0 | 5 | 10 | 30;
    sharingAllowed?: boolean;
    workspaceShared?: boolean;
  };
  rooms: { turnTimeoutMinutes: number; postsPerTurn?: number };
  /** Per-call ceiling (minutes) for a bot's MCP tools. Absent from servers
   * older than the setting; read it with mcpCallTimeoutMinutes(). */
  mcp?: { callTimeoutMinutes: number };
  /** Workspace defaults for new bots; absent effort = no level is sent. */
  newBots?: { effort?: EffortLevel };
  /** The model new bots start on, when one was chosen. The provider it names can't be removed while it is. */
  defaultModelSelection?: ModelSelection;
  /** This Cloud is on the Starter plan, as the Admin last said; absent or false otherwise. */
  cloudStarter?: boolean;
  /** The most bots this Cloud's plan makes, its Dusk aside; absent when its plan has no such limit. */
  botLimit?: number;
  /** A task on this Cloud is waiting for memory right now. */
  waitingForRoom?: boolean;
  /** The free models are still downloading at this server's start; absent once they landed, failed or were never asked for. */
  freeBackupDownloading?: true;
  threads?: { maxConcurrentPerBot: number; eventLogMaxBytes?: number; eventLogRetentionDays?: number };
  automaticRecovery?: { enabled: boolean; backup?: ModelSelection };
  /** Prompt-cache keep-warm for idle Claude threads. Absent from older servers. */
  cacheKeepWarm?: { enabled: boolean; windowMinutes: number };
  localVm: { mode: "shared" | "per-bot" | "pool"; maxInstances: number; idleTimeoutMinutes?: number; preserveInstalledApps?: boolean };
  /** `providerKeys`: names of the keys saved for OpenCode's other
   * providers, never the keys. */
  opencodeGo?: SavedKey & { providerKeys?: string[] };
  /** Voice. `configured` = the engine has what it needs (an ElevenLabs or
   * Fish Audio, Gemini or xAI key, or a Chatterbox server address); `ready` = that AND a voice, which is
   * what it takes to actually speak. The key itself is never echoed back;
   * `baseUrl` is the Chatterbox address; `model` selects Chatterbox or Gemini speech. */
  tts?: {
    configured: boolean;
    ready: boolean;
    voice: string;
    provider?: "elevenlabs" | "fish" | "system" | "chatterbox" | "xai" | "gemini" | "openai" | "deepgram" | "cartesia";
    baseUrl?: string;
    model?: string;
    /** Fish Audio speech model; present only while Fish is the provider. */
    fishModel?: "s2.1-pro" | "s2.1-pro-free";
    /** ElevenLabs voice comes with Cloud Pro; no key is saved. */
    included?: boolean;
    /** The provider picked has no key or server address yet, so the computer's own voice speaks for it. */
    standIn?: "system";
    /** Whether POST /api/tts/transcribe can hear speech, and the service name it would use. */
    listen?: { ready: boolean; provider?: string };
  };
  /** The decision model: switches and whether a key is on file. The key
   * itself never comes back. `enabled` is the switch as it takes effect
   * (off while no key is saved). `included`: Cloud Pro's decisions, no key
   * saved. OpenRouter only: `keySource` says which key is in use (its own, or
   * the one under Settings → API keys); `sharedKey`: that one is on file. */
  decider?: {
    provider: "jev" | "workersai" | "openrouter" | "gateway";
    /** The model in use; present only while OpenRouter or Vercel AI Gateway is the provider. */
    model?: string;
    api?: "chat" | "decisions";
    configured: boolean;
    keySource?: "own" | "shared";
    sharedKey?: boolean;
    included?: boolean;
    enabled: boolean;
    jobs: { roomRouting: boolean };
  };
  /** The decision and extraction models' keys: which of the person's own are on file, never a key. */
  helpers?: {
    own: { jev: boolean; workersAi: boolean; openrouter: boolean; gateway?: boolean };
    sharedKey?: boolean;
    workersAiAccountId?: string;
    extraction: { provider?: "jev" | "workersai" | "openrouter"; included?: boolean; ready: boolean };
  };
  /** Live calls (OpenAI GPT-Live): configured-or-not, never the key. */
  live?: LiveSettings;
  /** Keys kept inside another setting (voice, decisions, pictures, live calls), by their desktop credential name. */
  savedKeys?: Partial<Record<NestedKeyName, SavedKey>>;
  /** Shared write-only credential for on-demand GPT Image avatars. */
  imageGen?: {
    configured: boolean;
    provider?: "openai" | "xai" | "custom";
    model?: string;
    customUrl?: string;
    customModel?: string;
    openaiConfigured?: boolean;
    xaiConfigured?: boolean;
    customKeyConfigured?: boolean;
  };
  /** who's using the app, collected in onboarding, shown in the sidebar */
  profile?: { name: string; email: string; aboutMe?: string; avatarUrl?: string; accountName?: string; accountFace?: import("../../shared/user-avatar").SyncedAccountFace };
  /** UI language override; "" (or absent) follows the system language. */
  language?: string;
  /** What a paired phone calls this computer; "" uses the default. */
  computerName?: string;
  /** How every bot talks; the server sends warm when none was chosen. */
  talkingStyle?: import("../../shared/talking-style").TalkingStyle;
  /** What a voice call says while a bot works. Absent from older servers, which means human. */
  spokenProgress?: import("../../shared/spoken-progress").SpokenProgress;
  /** Dictation choices that follow the person; null while none were shared, absent from older servers. */
  voiceInput?: import("../../shared/voice-input-sync").SyncedVoiceInput | null;
  /** Opt-in flags. Absent means off. */
  features?: { skillAuthoring: boolean; skillReview?: boolean; skillReviewSteps?: number; showToolCalls?: boolean; advancedMode?: boolean; browser?: boolean; acpPlanLines?: boolean; advancedSteps?: boolean; advancedContext?: boolean; advancedCompactions?: boolean; replySources?: boolean; advancedStopStep?: boolean; advancedStopInComposer?: boolean; advancedTrace?: boolean; advancedModelName?: boolean; advancedTurnUsage?: boolean; advancedTurnTiming?: boolean; claudeUserMcp?: boolean; llmThreadTitles?: boolean; quickUpdates?: boolean; skillsLibrary?: boolean; shareLearnedSkills?: "off" | "ask" | "auto"; roomMemoryCapture?: boolean; suggestions?: boolean; artifacts?: boolean;
    /** A self-hosted server with no working link to its owner's dusk account: artifacts wait for the owner's app to link it. */
    artifactsLink?: "needed" };
  /** First-run progress: whether the welcome tour was finished and which
   * one-time hints were dismissed. Server-owned so it follows the workspace. */
  onboarding?: OnboardingStatus;
  /** Which browser this server can give bots: the desktop app's surface, the
   * agent-browser engine, or nothing yet (with the reason). */
  browserEngine?: BrowserEngineSummary;
  /** Named browser sessions any bot can be pointed at. */
  browserProfiles?: BrowserProfile[];
  /** The enrolled organisation's read-only desktop policy; null when this
   * desktop is not enrolled or its Admin sends no policy. */
  managedPolicy?: ManagedPolicySummary | null;
  /** This server is a dusk bot Cloud home: it offers no "this computer" and no
   * Local VM (server/cloud-home.ts). Absent everywhere else. */
  cloudHome?: boolean;
  /** A Team Cloud: the team this server is the home of, and the Plan page (dusk cloud) where its people and plan
   * are managed. Absent everywhere else. */
  team?: { id: string; name: string; cloudPage?: string };
}

export interface ManagedPolicySummary {
  organizationName: string;
  version: number;
  companyModelsOnly: boolean;
  allowedEngines: "all" | string[];
  mcp: { allowCustom: boolean; allowlist: string[] };
  computers: { thisComputer: boolean; localVm: boolean; box: boolean; vps: boolean };
  remoteAccess: boolean;
  /** Connected apps by service slug; absent from an older Team Cloud and from an organisation's policy. */
  apps?: { allowAll: boolean; allowlist: string[] };
  /** A Team Cloud's rules rather than an organisation's. */
  team?: true;
}

export interface BrowserEngineSummary {
  kind: "engine" | "unavailable";
  reason?: string;
  installable?: boolean;
  version?: string;
  /** The browser the engine starts, e.g. "Google Chrome 153 (installed)", or while Chrome for Testing downloads,
   * "Chrome for Testing 153.0.8010.47 (downloading: 52 of 182 MB)". */
  chrome?: string;
  installing?: boolean;
  installError?: string;
  /** Whether a browser profile can use "My Chrome", the person's own running
   * Chrome: only where the bots run on their computer (the desktop app). */
  myChrome?: boolean;
  /** browserEngine.engine: "chrome" when the bots' browsers run on dusk bot's own Chrome driver. */
  engine?: "agent-browser" | "chrome";
  /** Self-hosted servers only: whether bots' browsers may open this server's own sites and its local network
   * (browserEngine.egress.localNetwork, off by default). Absent on the desktop and on dusk cloud. */
  serverSites?: boolean;
}

export interface BrowserProfile {
  id: string;
  name: string;
  /** "chrome": the profile's bots use the person's own Chrome (My Chrome).
   * Absent is the built-in browser. */
  browser?: "chrome";
  /** Read-only durable Electron routing inherited from legacy profiles.
   * Config PATCH payloads must omit it. */
  partitionId?: string;
}
