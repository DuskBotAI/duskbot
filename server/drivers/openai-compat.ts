// Transcript-replay driver for OpenRouter, Groq, Together, llama.cpp, and
// other endpoints that speak the OpenAI chat-completions contract.
import { isIP } from "node:net";
import type { ModelCatalog, ProviderDriver } from "../contracts.ts";
import { isLoopback } from "../provider-key-check.ts";
import { lmStudioV1Catalog } from "./local-inject.ts";
import { isContextName, isOllama, serveWithWindow } from "./ollama-context.ts";
import { createOpenAIChatRuntime } from "./openai-chat.ts";
import { intendedModel } from "./model-intent.ts";
import { modelsProblemOf, unreachableModels } from "./models-problem.ts";
import { geminiEffortLevels, openAiEffortLevels, type ModelEffort } from "./api-effort.ts";
import { EFFORT_LEVELS, isEffortLevel, type EffortLevel } from "../../shared/wire.ts";
import type { ModelsProblem } from "../../shared/models-problem.ts";
import { isOpenAIAddress } from "./openai-responses.ts";
import {
  freeDefault, freeFallbackCatalog, freeLabel, freeToolModels, freeToolsFirst, isOpenRouterOrigin, openRouterFreeTier,
  withOpenRouterTurns, type OpenRouterModelRow,
} from "./openrouter-free.ts";

const DRIVER_KIND = "openai-compat";
const DEFAULT_IDLE_TIMEOUT_MS = 180_000;
const idleTimeoutMs = () => {
  const raw = process.env.DUSK_OPENAI_COMPAT_IDLE_TIMEOUT_MS;
  if (!raw) return DEFAULT_IDLE_TIMEOUT_MS;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 1_000 && value <= 2_147_483_647 ? value : DEFAULT_IDLE_TIMEOUT_MS;
};
const LIVENESS_EVERY_MS = 30_000;
const livenessEveryMs = () => {
  const value = Number(process.env.DUSK_OPENAI_COMPAT_PROBE_MS);
  return Number.isSafeInteger(value) && value >= 100 ? value : LIVENESS_EVERY_MS;
};
/** Ollama, LM Studio or llama.cpp on this machine or a home or office network: asking it for its models is free. */
export function onThisNetwork(url: string): boolean {
  let host: string;
  try { host = new URL(url).hostname.replace(/^\[|\]$/g, ""); } catch { return false; }
  if (isLoopback(host) || host.endsWith(".local")) return true;
  if (isIP(host) === 4) {
    const [a, b] = host.split(".").map(Number);
    return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
  }
  // security: only fd00::/8 is assigned unique-local space (rfc 4193); fc00::/8 is unassigned, so it needs https
  return /^fd[0-9a-f]{2}:/i.test(host);
}

const VISION_NAME = /vision|(?:^|[^a-z])vl|llava|bakllava|pixtral|moondream|minicpm-v|gemma-?3|llama-?4|llama3\.2-vision|qwen.*vl|internvl|gpt-4o|gpt-4\.1|gpt-[5-9]|claude|gemini|grok-4|kimi-k2\.5|mistral-(?:small|medium)/i;
const TEXT_ONLY_NAME = /deepseek|gpt-oss|coder|codestral|-r1\b|reasoner|qwq|embed|whisper/i;

/** Pictures go only to a model that can see them: a model on this machine or network by a vision name, since most local
 * models take only text, and a hosted one unless its name says it is text-only. */
export function compatSeesImages(model: string, local: boolean): boolean {
  if (VISION_NAME.test(model)) return true;
  return !local && !TEXT_ONLY_NAME.test(model);
}

/** Security: a provider key travels in an Authorization header on every turn, so it only crosses plain http to this
 * machine or this network; every other address has to be https. */
export function requireHttpsOrThisNetwork(url: string, label: string): void {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error(`${label} needs a full web address, starting with https://.`); }
  if (parsed.protocol === "https:" || (parsed.protocol === "http:" && onThisNetwork(url))) return;
  throw new Error(`${label} requires HTTPS, except for an address on this machine or this network.`);
}
const DEFAULT_MODELS: ModelCatalog = {
  default: "meta-llama/llama-3.3-70b-instruct",
  options: [
    { id: "meta-llama/llama-3.3-70b-instruct", label: "Llama 3.3 70B (OpenRouter)", custom: true },
    { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Groq)", custom: true },
  ],
};

/** Groq's name for the same model; any other server's models are unknown until its /models answers. */
const GROQ_MODELS: ModelCatalog = { default: "llama-3.3-70b-versatile", options: [DEFAULT_MODELS.options[1]!] };
const NO_MODELS: ModelCatalog = { default: "", options: [] };
const seedFor = (url: string): ModelCatalog => isOpenRouterOrigin(url) ? DEFAULT_MODELS : url.startsWith("https://api.groq.com/") ? GROQ_MODELS : NO_MODELS;

const DEFAULT_KEY_ENV = "OPENAI_COMPAT_API_KEY";
/** A provider's own key: such an instance never falls back to the workspace OpenAI-compatible key, URL,
 * model or routing. */
const OWN_KEY_ENVS = new Set(["DUSK_OPENAI_API_KEY", "DUSK_OPENROUTER_API_KEY"]);

const OPENAI_MODELS: ModelCatalog = {
  default: "gpt-5",
  options: [
    { id: "gpt-5", label: "gpt-5" },
    { id: "gpt-5-mini", label: "gpt-5-mini" },
  ],
};

/** Google's Gemini API, added as an OpenAI-compatible server (Settings → API keys → Other). */
function isGeminiOrigin(url: string): boolean {
  try {
    return new URL(url).origin === "https://generativelanguage.googleapis.com";
  } catch {
    return false;
  }
}

/** Gemini's /models names each model "models/<id>" and also lists embedding, speech, image and live-audio models. */
function geminiChatModelId(id: string): string | null {
  const bare = id.replace(/^models\//, "");
  return bare.startsWith("gemini-") && !/embedding|tts|image|live|native-audio/.test(bare) ? bare : null;
}

/** OpenAI's /models also lists embeddings, speech, images, moderation and Responses-only models. */
export function isOpenAIChatModel(id: string): boolean {
  if (!/^(gpt-|chatgpt-|o\d)/i.test(id)) return false;
  return !/(audio|realtime|tts|transcribe|search|image|embedding|moderation|instruct|codex|computer-use|deep-research|-pro\b)/i.test(id);
}

export interface OpenAICompatConfig {
  tools?: boolean;
  url: string;
  apiKeyEnv: string;
  /** Which model list the server serves besides /models: OpenAI's own, or LM Studio's native /api/v1/models. */
  catalog?: "openai" | "lmstudio";
  key?: string;
  model?: string;
  provider?: string;
  managedModels?: string[];
  /** How long a turn waits for the next piece of a reply before giving up; unset follows the server's default. */
  replyWaitMinutes?: number;
  /** The reasoning-effort levels each model takes, by model ID, sent as `reasoning_effort`. A model listed here takes
   * exactly these levels; one not listed keeps what the server's address implies (OpenAI's and Gemini's own APIs),
   * which for any other server is none. */
  effortLevels?: Record<string, EffortLevel[]>;
}

export const MAX_REPLY_WAIT_MINUTES = 60;
const isReplyWait = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= MAX_REPLY_WAIT_MINUTES;

function decodeEffortLevels(value: unknown): Record<string, EffortLevel[]> | undefined {
  if (value === undefined) return undefined;
  const refused = new Error(`effortLevels must map each model ID to a list of ${EFFORT_LEVELS.join(", ")}`);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw refused;
  const levels: Record<string, EffortLevel[]> = {};
  for (const [model, listed] of Object.entries(value)) {
    if (!model.trim() || !Array.isArray(listed) || !listed.every(isEffortLevel)) throw refused;
    levels[model] = EFFORT_LEVELS.filter((level) => listed.includes(level));
  }
  return levels;
}

/** Declared levels win for their models; any other model gets what the address implies. */
function compatEffort(declared: Record<string, EffortLevel[]> | undefined, implied: ModelEffort["forModel"] | undefined): ModelEffort | undefined {
  const own = Object.entries(declared ?? {}).filter(([, levels]) => levels.length);
  if (!own.length && !implied) return undefined;
  const offered = new Set<EffortLevel>([...(implied ? ["low", "medium", "high"] as const : []), ...own.flatMap(([, levels]) => levels)]);
  return {
    levels: EFFORT_LEVELS.filter((level) => offered.has(level)),
    forModel: (model) => declared && Object.hasOwn(declared, model) ? (declared[model]!.length ? declared[model] : undefined) : implied?.(model),
  };
}

function positiveTokens(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

/** The window a /models row advertises: OpenRouter's context_length and top_provider.context_length, vLLM's
 * max_model_len, LiteLLM's max_input_tokens, and the like. A serving provider may cap the usable window below the model's nominal one. */
export function advertisedContextWindow(row: Record<string, unknown>): number | undefined {
  const limits = ["context_length", "context_window", "max_model_len", "max_context_length", "max_input_tokens", "contextWindow"].map((key) => positiveTokens(row[key]));
  const provider = row.top_provider;
  if (provider && typeof provider === "object") limits.push(positiveTokens((provider as Record<string, unknown>).context_length));
  const valid = limits.filter((value): value is number => value !== undefined);
  return valid.length ? Math.min(...valid) : undefined;
}

/** Whether a /models row says the model reads pictures: OpenRouter's architecture.input_modalities, the same list at the
 * top level, or models.dev's modalities.input. Undefined when the row does not say. */
export function advertisedImageInput(row: Record<string, unknown>): boolean | undefined {
  const field = (value: unknown, key: string) => value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
  const inputs = [field(row.architecture, "input_modalities"), row.input_modalities, field(row.modalities, "input")].find(Array.isArray);
  return inputs ? inputs.includes("image") : undefined;
}

function isOpenRouterUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "openrouter.ai" || host.endsWith(".openrouter.ai");
  } catch {
    return false;
  }
}

function loopbackLmStudioV1Url(baseUrl: string): string | null {
  try {
    const url = new URL(baseUrl);
    const host = url.hostname.toLowerCase();
    if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1") return null;
    if (url.pathname.replace(/\/+$/, "") !== "/v1") return null;
    return `${url.origin}/api/v1/models`;
  } catch {
    return null;
  }
}

function decodeConfig(raw: unknown): OpenAICompatConfig {
  const config = (raw ?? {}) as Record<string, unknown>;
  if (config.tools !== undefined && typeof config.tools !== "boolean") throw new Error("tools must be a boolean");
  if (config.managedModels !== undefined && (!Array.isArray(config.managedModels) || !config.managedModels.length || config.managedModels.some(model => typeof model !== "string" || !model.trim()))) throw new Error("Invalid managed models.");
  const ownKey = typeof config.apiKeyEnv === "string" && OWN_KEY_ENVS.has(config.apiKeyEnv);
  if (config.catalog !== undefined && config.catalog !== "openai" && config.catalog !== "lmstudio") throw new Error("catalog must be \"openai\" or \"lmstudio\"");
  if (config.replyWaitMinutes !== undefined && !isReplyWait(config.replyWaitMinutes)) throw new Error(`replyWaitMinutes must be a whole number from 1 to ${MAX_REPLY_WAIT_MINUTES}`);
  const envUrl = ownKey ? undefined : process.env.OPENAI_COMPAT_URL;
  const effortLevels = decodeEffortLevels(config.effortLevels);
  return {
    ...(effortLevels ? { effortLevels } : {}),
    ...(config.tools !== undefined ? { tools: config.tools as boolean } : {}),
    ...(config.managedModels ? { managedModels: config.managedModels as string[] } : {}),
    ...(isReplyWait(config.replyWaitMinutes) ? { replyWaitMinutes: config.replyWaitMinutes } : {}),
    url: (typeof config.url === "string" && config.url ? config.url : envUrl || "https://openrouter.ai/api/v1")
      .replace(/\/+$/, ""),
    apiKeyEnv: typeof config.apiKeyEnv === "string" && config.apiKeyEnv
      ? config.apiKeyEnv
      : DEFAULT_KEY_ENV,
    ...(config.catalog === "openai" || config.catalog === "lmstudio" ? { catalog: config.catalog } : {}),
    key: typeof config.key === "string" && config.key ? config.key : undefined,
    model: typeof config.model === "string" && config.model
      ? config.model
      : ownKey ? undefined : process.env.OPENAI_COMPAT_MODEL || undefined,
    // An explicit empty override disables inherited routing; absent still inherits the global pin.
    provider: typeof config.provider === "string"
      ? config.provider || undefined
      : ownKey ? undefined : process.env.OPENAI_COMPAT_PROVIDER || undefined,
  };
}

export const OpenAICompatDriver: ProviderDriver<OpenAICompatConfig> = {
  driverKind: DRIVER_KIND,
  metadata: {
    displayName: "Other (OpenAI-compatible)",
    supportsMultipleInstances: true,
    access: "api",
  },
  models: DEFAULT_MODELS,
  install: {
    docsUrl: "https://openrouter.ai/keys",
    settings: "connections",
    signInCommand: "Save an OpenAI-compatible API key in Settings → API keys, or set OPENAI_COMPAT_API_KEY on the server.",
  },
  decodeConfig,
  defaultConfig: () => decodeConfig({}),

  async create(input) {
    const { config } = input;
    // An instance naming its own key variable reads only that one: the workspace key must not reach its host.
    const ownKeyVariable = config.apiKeyEnv !== DEFAULT_KEY_ENV;
    const apiKey =
      config.key ??
      input.environment[config.apiKeyEnv] ??
      (ownKeyVariable ? undefined : input.environment[DEFAULT_KEY_ENV]) ??
      process.env[config.apiKeyEnv] ??
      (ownKeyVariable ? undefined : process.env[DEFAULT_KEY_ENV]) ??
      "";
    const missingKey = !ownKeyVariable || OWN_KEY_ENVS.has(config.apiKeyEnv)
      ? "No API key: open Settings → API keys."
      : `no API key: set ${config.apiKeyEnv} or add it to the instance config`;
    const seeded = config.catalog === "openai" ? OPENAI_MODELS : seedFor(config.url);
    let listed: string[] | null = null;
    const imageInputs = new Map<string, boolean>();
    let problem: ModelsProblem | undefined;
    let catalog: ModelCatalog = config.managedModels
      ? { default: config.managedModels[0], options: config.managedModels.map(id => ({ id, label: id, custom: true })) }
      : config.model
      ? {
          default: config.model,
          options: seeded.options.some((model) => model.id === config.model)
            ? seeded.options
            : [{ id: config.model, label: config.model, custom: true }, ...seeded.options],
        }
      : seeded;
    const openRouter = Boolean(apiKey) && !config.managedModels && isOpenRouterOrigin(config.url);
    const gemini = isGeminiOrigin(config.url);
    const effort = compatEffort(config.effortLevels, gemini ? geminiEffortLevels : isOpenAIAddress(config.url) ? openAiEffortLevels : undefined);
    const freeTier = () => openRouter ? openRouterFreeTier(apiKey, config.url) : Promise.resolve(null);

    const fetchModels = async () => {
      if (config.managedModels) return;
      if (!apiKey) return;
      try {
        // Only a server added as LM Studio: any other local server would get a request it never serves.
        const nativeUrl = config.catalog === "lmstudio" ? loopbackLmStudioV1Url(config.url) : null;
        if (nativeUrl) {
          try {
            const native = await fetch(nativeUrl, {
              redirect: "error",
              headers: { authorization: `Bearer ${apiKey}` },
              signal: AbortSignal.timeout(8_000),
            });
            if (native.ok) {
              let parsed: ReturnType<typeof lmStudioV1Catalog> = null;
              try {
                parsed = lmStudioV1Catalog(await native.json());
              } catch {
                parsed = null;
              }
              if (parsed?.ids.length) {
                listed = [...parsed.ids];
                const options = parsed.ids.map((id) => ({ id, label: id, custom: true as const }));
                if (config.model && !options.some((model) => model.id === config.model)) {
                  options.unshift({ id: config.model, label: config.model, custom: true });
                }
                catalog = {
                  default: config.model ?? options[0]!.id,
                  options,
                };
                problem = undefined;
                return;
              }
            }
          } catch {
            // Native LM Studio catalog unavailable; try OpenAI-compatible /models below.
          }
        }
        const response = await fetch(`${config.url}/models`, {
          redirect: "error",
          headers: { authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) {
          problem = await modelsProblemOf(response, `${DRIVER_KIND} ${config.url}`);
          return;
        }
        problem = undefined;
        type Row = OpenRouterModelRow & Record<string, unknown> & { name?: unknown; created?: unknown; owned_by?: unknown };
        const json = await response.json() as { data?: Row[] } | Row[];
        let rows = Array.isArray(json) ? json : Array.isArray(json.data) ? json.data : [];
        // OpenAI lists its catalog unordered and mixed with non-chat models.
        if (config.catalog === "openai") {
          rows = rows
            .filter((row) => typeof row.id === "string" && isOpenAIChatModel(row.id))
            .sort((a, b) => (typeof b.created === "number" ? b.created : 0) - (typeof a.created === "number" ? a.created : 0));
        }
        const seen = new Set<string>();
        const options: ModelCatalog["options"] = [];
        for (const row of rows) {
          const rawId = typeof row.id === "string" ? row.id : "";
          const id = gemini ? geminiChatModelId(rawId) ?? "" : rawId;
          if (!id || seen.has(id) || isContextName(id)) continue;
          seen.add(id);
          const label = typeof row.name === "string" && row.name.trim() ? row.name : id;
          const contextWindow = advertisedContextWindow(row);
          const sees = advertisedImageInput(row);
          if (sees !== undefined) imageInputs.set(id, sees);
          options.push({
            id,
            label: openRouter ? freeLabel(label, row) : label,
            ...(contextWindow ? { contextWindow } : {}),
            ...(config.catalog === "openai" ? {} : { custom: true }),
          });
        }
        if (!options.length) return;
        // llama.cpp serves its configured slot size, which can be below the model's training window; never autoload.
        for (const selected of rows.filter((row) => row.owned_by === "llamacpp" && typeof row.id === "string")) {
          try {
            const url = new URL(config.url);
            url.pathname = url.pathname.replace(/\/v1\/?$/, "").replace(/\/$/, "") + "/props";
            url.searchParams.set("model", String(selected.id));
            url.searchParams.set("autoload", "false");
            const props = await fetch(url, { redirect: "error", headers: { authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(3_000) });
            if (!props.ok) continue;
            const json = await props.json() as { default_generation_settings?: { n_ctx?: unknown } };
            const window = positiveTokens(json.default_generation_settings?.n_ctx);
            const option = options.find((option) => option.id === selected.id);
            if (window && option) option.contextWindow = window;
          } catch {}
        }
        listed = options.map((option) => option.id);
        const freeTools = await freeTier() ? freeToolModels(rows) : [];
        const ordered = freeToolsFirst(options, freeTools);
        if (config.model && !ordered.some((model) => model.id === config.model)) {
          ordered.unshift({ id: config.model, label: config.model, custom: true });
        }
        catalog = { default: config.model ?? freeDefault(freeTools) ?? ordered[0].id, options: ordered };
      } catch (cause) {
        problem = unreachableModels(cause, `${DRIVER_KIND} ${config.url}`);
      }
    };
    const loading = apiKey ? Promise.all([
      config.model ? null : freeTier().then((free) => {
        if (free && catalog === seeded) catalog = freeFallbackCatalog(seeded);
      }),
      fetchModels(),
    ]) : null;

    const origin = onThisNetwork(config.url) ? config.url.replace(/\/v1$/, "") : null;
    const servedModel = origin ? async (model: string) => {
      if (!await isOllama(origin)) return model;
      const served = await serveWithWindow(origin, model);
      const option = served.window ? catalog.options.find((entry) => entry.id === model) : undefined;
      if (option) option.contextWindow = served.window;
      return served.model;
    } : undefined;

    const runtime = createOpenAIChatRuntime({
      input,
      driverKind: DRIVER_KIND,
      ...(servedModel ? { servedModel } : {}),
      apiKey,
      apiUrl: config.url,
      tools: config.tools,
      computerUse: true,
      imageInput: (model) => imageInputs.get(model) ?? compatSeesImages(model, onThisNetwork(config.url)),
      nudgeAnnouncedAction: true,
      models: () => catalog,
      refreshModels: fetchModels,
      resolveModel: config.managedModels ? undefined : async (model) => {
        await fetchModels();
        return listed ? { use: intendedModel(model, listed), listed } : null;
      },
      ...(effort ? { effort } : {}),
      requestBody: (model, messages, stream) => ({
        model,
        messages,
        stream,
        stream_options: stream ? { include_usage: true } : undefined,
        ...(config.provider && isOpenRouterUrl(config.url)
          ? { provider: { order: [config.provider], allow_fallbacks: false } }
          : {}),
      }),
      httpErrorLabel: "upstream",
      missingKeyError: missingKey,
      unavailableReason: missingKey,
      timeoutMs: config.replyWaitMinutes ? config.replyWaitMinutes * 60_000 : idleTimeoutMs(),
      ...(onThisNetwork(config.url) ? { livenessEveryMs: livenessEveryMs(), localModel: true } : {}),
      reasoning: true,
      billing: "metered",
      includeUsageInCompleted: true,
      nativeLog: {
        source: "openai-compat.chat.completions",
        outgoing: (_turn, messages, model, tools) => ({
          model,
          messageCount: messages.length,
          tools: tools.map(tool => tool.function.name),
        }),
        incoming: ({ text, reasoning, usage }) => ({
          textLength: text.length,
          reasoningLength: reasoning.length,
          usage,
        }),
      },
    });
    Object.defineProperty(runtime, "modelsProblem", { get: () => catalog.options.length ? undefined : problem, enumerable: true });
    return openRouter && loading ? withOpenRouterTurns(runtime, loading) : runtime;
  },
};
