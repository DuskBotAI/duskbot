// Credential env names and the strippers that keep them out of child processes. Lives apart from
// config.ts so the lists can grow (one name per engine) without that file growing with them.

/** Workspace credential env names; spawned engine CLIs must never inherit them. */
export const WORKSPACE_CREDENTIAL_ENV = [
  "XAI_API_KEY",
  "MISTRAL_API_KEY",
  "CEREBRAS_API_KEY",
  "DUSK_GROQ_API_KEY",
  "DUSK_GREENFERENCE_API_KEY",
  "DUSK_META_API_KEY",
  "DUSK_DEEPSEEK_API_KEY",
  "DUSK_ANTHROPIC_API_KEY",
  "DUSK_ANTHROPIC_API_URL",
  "OPENAI_COMPAT_API_KEY",
  "OPENAI_COMPAT_URL",
  "DUSK_OPENAI_API_KEY",
  "DUSK_OPENROUTER_API_KEY",
  "BOX_TOKEN",
  "OPENCODE_API_KEY",
  "DUSK_TTS_KEY",
  "DUSK_FISH_AUDIO_API_KEY",
  "DUSK_GEMINI_API_KEY",
  "DUSK_DEEPGRAM_API_KEY",
  "DUSK_CARTESIA_API_KEY",
  "DUSK_ASSEMBLYAI_API_KEY",
  "DUSK_JEV_API_KEY",
  "DUSK_OPENROUTER_DECIDER_KEY",
  "DUSK_GATEWAY_DECIDER_KEY",
  "DUSK_WORKERS_AI_TOKEN",
  "DUSK_OPENAI_IMAGE_KEY",
  "DUSK_CUSTOM_IMAGE_KEY",
  "DUSK_OPENAI_LIVE_KEY", "DUSK_TREG_KEY",
  "COMPOSIO_API_KEY",
  "DUSK_COMPOSIO_BROKER_TOKEN",
  "DUSK_CLOUD_VOICE_TOKEN",
  "DUSK_CLOUD_DECIDER_TOKEN",
  "DUSK_CLOUD_X_TOKEN", "DUSK_CLOUD_CONNECTED_APPS_GRANT",
  // Not credentials, but they point a shell-capable agent at app-owned state.
  "DUSK_BROWSER_CONNECTION", "DUSK_USER_DATA",
] as const;

/** Operator secrets only this process reads, plus every `DUSK_CLOUD_` var (the underscore leaves out DUSK_CLOUDFLARED_PATH). */
export const CONTROL_PLANE_ENV = ["DUSK_LICENSE_KEY", "DUSK_INSTALLATION_CREDENTIAL"] as const;
export const CONTROL_PLANE_ENV_PREFIX = "DUSK_CLOUD_";

/** Names compare case-insensitively because Windows environments do. */
export function stripControlPlaneEnv(env: Record<string, string | undefined>): void {
  for (const key of Object.keys(env)) {
    const name = key.toUpperCase();
    if (name.startsWith(CONTROL_PLANE_ENV_PREFIX) || (CONTROL_PLANE_ENV as readonly string[]).includes(name)) delete env[key];
  }
}

export function stripWorkspaceCredentialEnv(env: Record<string, string | undefined>): void {
  for (const key of WORKSPACE_CREDENTIAL_ENV) delete env[key];
  stripControlPlaneEnv(env);
}

/** Non-credential but dangerous names that must never reach an engine child process: they redirect network traffic,
 * disable TLS verification, or inject Node flags that change how the CLI runs and where it sends credentials. */
export const DANGEROUS_ENV_KEYS = [
  "NODE_OPTIONS",
  "NODE_TLS_REJECT_UNAUTHORIZED",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "http_proxy",
  "https_proxy",
  "ALL_PROXY",
  "all_proxy",
  "NO_PROXY",
  "no_proxy",
  "ELECTRON_RUN_AS_NODE",
] as const;

export function stripDangerousEnv(env: Record<string, string | undefined>): void {
  for (const key of Object.keys(env)) {
    const upper = key.toUpperCase();
    if (DANGEROUS_ENV_KEYS.includes(key as typeof DANGEROUS_ENV_KEYS[number]) || DANGEROUS_ENV_KEYS.includes(upper as typeof DANGEROUS_ENV_KEYS[number])) delete env[key];
  }
}

const DANGEROUS_ENV_PREFIXES = ["ANTHROPIC_", "OPENAI_", "GROQ_", "MISTRAL_", "COHERE_", "GOOGLE_", "XAI_", "DUSK_"];

export function isDangerousEnvironmentKey(key: string): boolean {
  if (DANGEROUS_ENV_KEYS.includes(key as typeof DANGEROUS_ENV_KEYS[number])) return true;
  return DANGEROUS_ENV_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/** Env a provider CLI may read as its billing identity; a foreign key must never move a subscription CLI onto API billing. */
export const PROVIDER_CREDENTIAL_ENV = [
  "CLINE_API_KEY",
  "ANTHROPIC_API_KEY",
  "FACTORY_API_KEY",
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "KIMI_API_KEY",
  "MOONSHOT_API_KEY",
  "MINIMAX_API_KEY",
  "OPENAI_API_KEY",
  "OPENCODE_API_KEY",
  "XAI_API_KEY",
  "MISTRAL_API_KEY",
  "CEREBRAS_API_KEY",
  "GROQ_API_KEY",
  "GREENFERENCE_API_KEY",
  "META_API_KEY",
  "DEEPSEEK_API_KEY",
  "CURSOR_API_KEY",
  "CURSOR_AUTH_TOKEN",
] as const;

/** Provider keys OpenCode reads from its environment (with ANTHROPIC_API_KEY set it lists Anthropic's models). */
export const OPENCODE_PROVIDER_ENV = [
  "CLINE_API_KEY",
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "KIMI_API_KEY",
  "MOONSHOT_API_KEY",
  "MINIMAX_API_KEY",
  "GROQ_API_KEY",
  "DEEPSEEK_API_KEY",
] as const;
