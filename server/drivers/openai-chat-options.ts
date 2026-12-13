import type { Agent } from "undici";
import type { DriverCreateInput, ModelCatalog, SendTurnInput } from "../contracts.ts";
import type { ChatToolDefinition } from "./chat-mcp-tools.ts";
import type { ModelEffort } from "./api-effort.ts";
import type { Completion, OpenAIChatMessage } from "./openai-chat.ts";

export interface NativeLog {
  source: string;
  outgoing(turn: SendTurnInput, messages: OpenAIChatMessage[], model: string, tools: ChatToolDefinition[]): unknown;
  incoming(completion: Completion): unknown;
}

// Node's fetch (undici 7.29 in Electron 43, 8.9 in Node 26) fails a request after 300 s without response headers or body bytes, whatever its signal allows. A local model sends nothing until its first token.
export const FETCH_LIMIT_MS = 300_000;
export const LIVENESS_MISSES = 3;
let unlimitedAgent: Agent | undefined;
export async function fetchPastLimit(url: string, init: RequestInit): Promise<Response> {
  const { Agent: UndiciAgent, fetch: fetchWithoutLimits } = await import("undici");
  unlimitedAgent ??= new UndiciAgent({ headersTimeout: 0, bodyTimeout: 0 });
  return fetchWithoutLimits(url, { ...init, dispatcher: unlimitedAgent } as Parameters<typeof fetchWithoutLimits>[1]) as unknown as Promise<Response>;
}

export interface RuntimeOptions<Config> {
  input: DriverCreateInput<Config>;
  driverKind: string;
  apiKey: string;
  apiUrl: string;
  models: () => ModelCatalog;
  requestBody(model: string, messages: OpenAIChatMessage[], stream: boolean): Record<string, unknown>;
  httpErrorLabel: string;
  missingKeyError: string;
  unavailableReason: string;
  timeoutMs: number;
  /** Ask a server on this machine or network for its models this often while a reply is pending, and stop the reply
   * when it misses LIVENESS_MISSES checks in a row: it crashed, froze or left the network. */
  livenessEveryMs?: number;
  nativeLog: NativeLog;
  refreshModels?: () => Promise<void>;
  generateModel?: () => string;
  reasoning?: boolean;
  /** Cerebras rejects `reasoning_content` and takes `reasoning`. */
  reasoningReplayField?: "reasoning_content" | "reasoning";
  contentText?: (content: unknown) => string;
  billing?: "metered";
  includeUsageInCompleted?: boolean;
  noBodyError?: string;
  retryScale?: number;
  tools?: boolean;
  computerUse?: boolean;
  /** A text-only model keeps the computer and browser tools but never receives a screenshot or attachment. */
  imageInput?: (model: string) => boolean;
  /** The name to send for a model, when its server knows it by another. */
  servedModel?: (model: string) => Promise<string>;
  /** A reply that announces a step without calling a tool gets a nudge, at most three per turn and each only after tool
   * progress since the last, and one that claims a change no tool made gets one; on unless false. */
  nudgeAnnouncedAction?: boolean;
  /** A model on this machine or network: read a tool call it wrote as text, stop it repeating itself, and send it back
   * to fix a failed call instead of ending the turn on it. */
  localModel?: boolean;
  /** Which models take a reasoning effort, and at which levels; any other model is sent none. */
  effort?: ModelEffort;
  /** The models the server lists now, and the one of them a model it refused clearly means; null when it lists none. */
  resolveModel?: (model: string) => Promise<{ use?: string; listed: string[] } | null>;
}
