import { completionImages, MAX_STREAM_FRAME_CHARS } from "./openai-chat-images.ts";
import type {
  DriverCreateInput,
  ModelCatalog,
  ProviderInstance,
  RuntimeEvent,
  RuntimeEventListener,
  SendTurnInput,
  TextGenerationOptions,
} from "../contracts.ts";
import { newEventId, newId } from "../contracts.ts";
import { ASK_USER_TOOL, ASK_USER_TOOL_DEFINITION, askQuestionSummary, parseAskQuestions, questionChoices } from "../../shared/ask-question.ts";
import { allowsTool, parseToolScope } from "../../shared/tool-scope.ts";
import { redactSecretsInText } from "../redact.ts";
import { toolDetailPreview } from "../tool-summary.ts";
import { ChatToolMountError, ChatToolSessionError, chatToolNotices, mountChatTools, type ChatToolDefinition, type ChatToolSession, type ChatToolResult } from "./chat-mcp-tools.ts";
import { noteToolBudget } from "../tool-budgets.ts";
import { assertImageTransport, chatImageBudget, chatToolImages, chatUserContent, type ChatContentPart } from "./chat-images.ts";
import { trimBrowserContext } from "./chat-context-trim.ts"; import { engineRefusedImage } from "../turn-images.ts"; import { boundTurnResults } from "./chat-turn-budget.ts"; import { withoutTurnHints } from "../habit-reminder.ts";
import { promptHalves, volatileContextNote, withContextNote } from "./prompt-split.ts";
import { createChatToolApproval, refusal } from "./chat-tool-approval.ts";
import { chatToolBatches } from "./chat-tool-batches.ts";
import { ChatProtocolError, ChatReasoningDetails, ChatToolCalls, object, type ChatToolCall } from "./openai-chat-protocol.ts";
import { completionError, httpErrorDetail, refusedToolCall, refusedToolCallFailure, rejectsReasoningReplay, rejectsToolsParameter, RejectedToolCallError, UnsupportedChatToolsError, UnsupportedReasoningReplayError, type ProviderBody } from "./openai-chat-refusals.ts";
import { ChatRepeatGuard } from "./chat-repeat-guard.ts";
import { TextCallHoldback, textToolCalls } from "./chat-text-tool-calls.ts";
import { createModelRoutes, ModelRouteRefused, noRouteLeft, readResponsesStream, responsesRequest, routeRefusal, type ModelRoute, type ResponseItem } from "./openai-responses.ts";
import { appendNative } from "./native.ts"; import { backupNotice, movesToBackup, refusesToolChoice, routeKey, routeSkips, TurnBackups, type ChatBackup } from "./chat-fallback.ts"; import { modelSwapNotice, namesUnknownModel, unavailableModelMessage } from "./model-intent.ts"; import { fingerprint, MAX_DELIVERED_THREADS, replayDelivered, type DeliveredUserMessage } from "./openai-chat-replay.ts";
import { classifyError, interruptibleDelay, RETRY_MAX_ATTEMPTS } from "./retry.ts";
import { carriedSteps, carriedWorkFile, chatLimitFacts, sharedCarriedWork } from "./openai-chat-carry.ts";
import { CORRECTIVE_ROUND, CORRECTIVE_ROUNDS, announcesAction, ownsFailure, withoutRepeats, claimsUnmadeChange, effectfulCall, leakedReasoning, leakedToolSyntax, LeakHoldback, NUDGE_ANNOUNCED_ACTION, REASONING_AGAIN, NUDGE_CLAIMED_CHANGE, retryAttempts, retryDelay, withRetryAfter } from "./openai-chat-habits.ts";
import { plainFailureMessage } from "./engine-errors.ts"; import { toolFailureMessage } from "./tool-failure.ts"; import { chosenEffort, withModelEfforts, type ModelEffort } from "./api-effort.ts";
import { refusesRequestSize, RequestTooLargeError, sizeChange, smallerResend } from "./chat-size-limit.ts";
import { requestTooLargeMessage } from "../../shared/request-too-large.ts"; import { thrownCode, toolErrorClass } from "../../shared/usage-signals.ts"; import { continuesCut, CUT_OFF_NOTE, failureCodeOf, inPlainWords, noReplyError, nudgeOnce, STEP_LIMIT_NOTE, stepLimitSummary, unfinishedReply } from "./openai-chat-final.ts";
import { toolSchemaProfileFor } from "../tool-schema-profile.ts";
import { adaptToolWire, answeredWithoutTools, messagesOnWire, refusedToolName, refusesToolSchema, refusesToolsInWords, STRICT_RESEND, ToolSchemaRefusedError, TOOLS_REFUSED, toolsOnWire, toolWiresFor, wantsStrictToolSchemas } from "./chat-tool-wire.ts";
import { classifyContinuable, writeTurnHandoff } from "../turn-continuation.ts";
import { repairToolArguments } from "../tool-argument-repair.ts"; import { TurnGates } from "../turn-stop-gates.ts"; import { outboundSendKey } from "../../shared/declined-sends.ts";
import { KEY_REJECTED_REASON, keyRejected, noteKeyAccepted, noteKeyRejected, rejectsKey } from "../key-rejections.ts";
import { cancelChatTool, interruptChatTurn, TOOL_CANCELLED, TOOL_INTERRUPTED, type ActiveChatTurn } from "./openai-chat-tool-cancel.ts";
import type { Agent } from "undici"; import { conversationSession, opencodeSessionHeaders } from "./opencode-session.ts";

export interface OpenAIChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | ChatContentPart[] | null;
  tool_calls?: ChatToolCall[];
  tool_call_id?: string;
  reasoning_content?: string;
  reasoning?: string;
  reasoning_details?: Record<string, unknown>[];
}

interface Usage {
  input: number;
  output: number;
}

export interface Completion {
  text: string;
  reasoning: string;
  usage: Usage | null;
  toolCalls: ChatToolCall[];
  finishReason: string | null;
  protocolReasoning: string;
  protocolReasoningDetails: Record<string, unknown>[];
  /** Every output item of a Responses API reply, encrypted reasoning included, for the next round of this turn only. */
  responseOutput?: ResponseItem[]; images?: string[];
  /** Answered with no tools sent: the provider said this model takes none. */
  withoutTools?: true;
}


interface CompletionJson extends ProviderBody {
  model?: string;
  choices?: Array<{
    index?: number;
    message?: { content?: unknown; reasoning_content?: unknown; reasoning?: unknown; reasoning_details?: unknown; tool_calls?: unknown; function_call?: unknown; images?: unknown };
    delta?: { content?: unknown; reasoning_content?: unknown; reasoning?: unknown; reasoning_details?: unknown; tool_calls?: unknown; function_call?: unknown; images?: unknown };
    finish_reason?: string | null;
  }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number }; cost?: number };
  /** Groq reports streaming usage in its final x_groq envelope. */
  x_groq?: { usage?: CompletionJson["usage"] };
}

interface NativeLog {
  source: string;
  outgoing(turn: SendTurnInput, messages: OpenAIChatMessage[], model: string, tools: ChatToolDefinition[]): unknown;
  incoming(completion: Completion): unknown;
}

// Node's fetch (undici 7.29 in Electron 43, 8.9 in Node 26) fails a request after 300 s without response headers or body bytes, whatever its signal allows. A local model sends nothing until its first token.
const FETCH_LIMIT_MS = 300_000;
const LIVENESS_MISSES = 3;
let unlimitedAgent: Agent | undefined;
async function fetchPastLimit(url: string, init: RequestInit): Promise<Response> {
  const { Agent: UndiciAgent, fetch: fetchWithoutLimits } = await import("undici");
  unlimitedAgent ??= new UndiciAgent({ headersTimeout: 0, bodyTimeout: 0 });
  return fetchWithoutLimits(url, { ...init, dispatcher: unlimitedAgent } as Parameters<typeof fetchWithoutLimits>[1]) as unknown as Promise<Response>;
}

interface RuntimeOptions<Config> {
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

const usageFrom = (usage: CompletionJson["usage"]): Usage | null =>
  usage
    ? { input: usage.prompt_tokens ?? 0, output: usage.completion_tokens ?? 0 }
    : null;

const completionUsage = (json: CompletionJson) => json.usage ?? json.x_groq?.usage;

const asError = (value: unknown): Error =>
  value instanceof Error ? value : new Error(String(value));

const MAX_CHAT_ROUNDS = 64;
const MAX_TURN_TOOL_CALLS = 200;
const MAX_ANNOUNCEMENT_NUDGES = 8;
const STEP_LIMIT_ANSWER_MS = 90_000;

const UNREADABLE_CALL = "[dusk bot: your last tool call could not be read, so nothing ran. Call the tool again using only the tools you were given, with valid JSON arguments.]";

const TEXT_ONLY_ATTACHMENT_NOTE = "[The person attached image(s), but this model cannot see images. Say so if the request depends on them.]";
const TEXT_ONLY_SCREENSHOT_NOTE = "[Screenshot not shown: this model cannot see images. Read the page with a snapshot or a text tool instead.]";

const carriesImages = (messages: readonly OpenAIChatMessage[]) =>
  messages.some((message) => Array.isArray(message.content) && message.content.some((part) => part.type === "image_url"));

/** The same messages as words only, each picture replaced by a note saying the model cannot see it; returns the bytes freed. */
function dropImages(messages: OpenAIChatMessage[], request: OpenAIChatMessage): number {
  let freed = 0;
  for (const [index, message] of messages.entries()) {
    if (!Array.isArray(message.content) || !message.content.some((part) => part.type === "image_url")) continue;
    const texts = message.content.flatMap((part) => {
      if (part.type === "image_url") { freed += part.image_url.url.length; return []; }
      return [part.text];
    });
    messages[index] = { ...message, content: [...texts, message === request ? TEXT_ONLY_ATTACHMENT_NOTE : TEXT_ONLY_SCREENSHOT_NOTE].join("\n\n") };
  }
  return freed;
}

export function createOpenAIChatRuntime<Config>(options: RuntimeOptions<Config>): ProviderInstance {
  const { input } = options;
  const listeners = new Set<RuntimeEventListener>();
  const active = new Map<string, ActiveChatTurn & {
    approval: ReturnType<typeof createChatToolApproval>;
    /** Mid-turn input parked by adapter.steer, spliced in at the next round, never mid-tool-batch. */
    asides: string[];
  }>();
  const reasoningReplayRejected = new Set<string>(), toolChoiceRefused = new Set<string>(), imagesRefused = new Set<string>(), routes = createModelRoutes(options.apiUrl);
  const wireOf = toolWiresFor(options.apiUrl);
  /** Beside the messages, not on them, so encrypted reasoning never reaches a Chat Completions body, a log or a handoff. */
  const responseOutputs = new WeakMap<OpenAIChatMessage, ResponseItem[]>();
  const assistantReply = (model: string, completion: Completion, content: string | null, toolCalls?: ChatToolCall[]): OpenAIChatMessage => {
    const reply: OpenAIChatMessage = { role: "assistant", content,
      ...(completion.protocolReasoning && !reasoningReplayRejected.has(model) ? { [options.reasoningReplayField ?? "reasoning_content"]: completion.protocolReasoning } : {}),
      ...(completion.protocolReasoningDetails.length ? { reasoning_details: completion.protocolReasoningDetails } : {}),
      ...(toolCalls ? { tool_calls: toolCalls } : {}) };
    if (completion.responseOutput) responseOutputs.set(reply, completion.responseOutput);
    return reply;
  };
  const delivered = new Map<string, DeliveredUserMessage[]>(), carried = sharedCarriedWork(carriedWorkFile());
  /** Not cleared on `sessionReset`: with no cursor the harness sends it on nearly every turn. */
  const sessionGrants = new Map<string, Set<string>>();

  const emit = (event: RuntimeEvent) => {
    for (const listener of Array.from(listeners)) listener(event);
  };
  const base = (threadId: string, turnId: string) => ({
    eventId: newEventId(),
    provider: options.driverKind,
    threadId,
    turnId,
    createdAt: new Date().toISOString(),
  });

  const watchServer = (everyMs: number, stop: (reason: Error) => void) => {
    let misses = 0;
    const timer = setInterval(() => {
      fetch(`${options.apiUrl}/models`, { headers: { authorization: `Bearer ${options.apiKey}` }, signal: AbortSignal.timeout(everyMs) })
        .then((response) => { misses = 0; void response.body?.cancel(); })
        .catch(() => {
          if (++misses === LIVENESS_MISSES) stop(new ChatProtocolError(`The model server at ${new URL(options.apiUrl).host} stopped answering, so the reply was stopped.`, "server_unresponsive"));
        });
    }, everyMs);
    timer.unref();
    return timer;
  };

  const completeOn = async (
    route: ModelRoute,
    messages: OpenAIChatMessage[],
    model: string,
    stream: boolean,
    signal?: AbortSignal,
    onDelta?: (delta: string, kind: "assistant_text" | "reasoning_text") => void,
    tools: ChatToolDefinition[] = [],
    onUsage?: TextGenerationOptions["onUsage"], requestedEffort?: SendTurnInput["effort"], toolChoice?: "required", session?: string,
  ): Promise<Completion> => {
    const timeoutController = new AbortController();
    let idleTimer: NodeJS.Timeout | null = null;
    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        timeoutController.abort(new DOMException("Streaming idle timeout elapsed", "AbortError"));
      }, options.timeoutMs);
    };

    resetIdleTimer();
    const liveness = options.livenessEveryMs ? watchServer(options.livenessEveryMs, (reason) => timeoutController.abort(reason)) : null;

    try {
      const activeSignal = signal
        ? AbortSignal.any([signal, timeoutController.signal])
        : timeoutController.signal;

      const served = options.servedModel ? await options.servedModel(model) : model, effort = chosenEffort(options.effort, model, requestedEffort);
      const sent = toolsOnWire(tools, wireOf(model));
      messages = messagesOnWire(messages, { google: wantsStrictToolSchemas(options.apiUrl, model), toolsWithheld: !sent.length && tools.some((tool) => tool.function.name !== ASK_USER_TOOL) });
      const forced = sent.length && toolChoice ? { tool_choice: toolChoice } : {};
      const payload = JSON.stringify(route === "responses"
        ? { ...responsesRequest({ model: served, messages, tools: sent, replay: (message) => responseOutputs.get(message), summaries: routes.summaries(model), ...(effort ? { effort } : {}) }), ...forced }
        : { ...forced,
          ...options.requestBody(served, messages, stream),
          ...(route === "chat-reasoning-off" ? { reasoning_effort: "none" } : effort ? { reasoning_effort: effort } : {}),
          ...(sent.length ? { tools: sent } : {}),
        });
      const send = options.timeoutMs > FETCH_LIMIT_MS ? fetchPastLimit : fetch;
      const response = await send(`${options.apiUrl}/${route === "responses" ? "responses" : "chat/completions"}`, {
        method: "POST",
        ...(messages.some(message => Array.isArray(message.content) && message.content.some(part => part.type === "image_url")) ? { redirect: "error" as const } : {}),
        headers: { authorization: `Bearer ${options.apiKey}`, "content-type": "application/json", ...opencodeSessionHeaders(options.apiUrl, session) },
        body: payload,
        signal: activeSignal,
      });
      const failure = (status: number, body: string): Error => {
        const message = `${options.httpErrorLabel} HTTP ${status}${body ? `: ${httpErrorDetail(body)}` : ""}`;
        const refused = sent.length ? routeRefusal(route, status, body) : null;
        if (refused) return new ModelRouteRefused(refused, message);
        if (rejectsKey(status, body)) noteKeyRejected(options.apiUrl, options.apiKey);
        if (refusesRequestSize(status, body)) return new RequestTooLargeError(message, Buffer.byteLength(payload));
        if (rejectsToolsParameter(status, body) || (sent.length && refusesToolsInWords(status, body))) return new UnsupportedChatToolsError(message);
        if (sent.length && refusesToolSchema(status, body)) return new ToolSchemaRefusedError(message, refusedToolName(body, sent));
        const refusal = refusedToolCall(status, body);
        if (refusal) return new RejectedToolCallError(message, refusal);
        if (messages.some((entry) => entry.reasoning_content !== undefined) && rejectsReasoningReplay(status, body)) {
          return new UnsupportedReasoningReplayError(message);
        }
        return new Error(message);
      };
      if (!response.ok) { const body = await response.text().catch(() => ""); throw withRetryAfter(failure(response.status, body), response.headers, Date.now(), response.status === 429 ? body : ""); }
      noteKeyAccepted(options.apiUrl, options.apiKey);
      if (route === "responses") {
        const reply = await readResponsesStream(response.body, { reasoning: Boolean(options.reasoning), onBytes: resetIdleTimer, onDelta: (text, kind) => onDelta?.(text, kind), fail: failure });
        activeSignal.throwIfAborted();
        return reply;
      }

      if (!stream || response.headers.get("content-type")?.includes("application/json")) {
        const json = await response.json() as CompletionJson;
        const tokenUsage = completionUsage(json);
        if (onUsage) {
          activeSignal.throwIfAborted();
          const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
          onUsage({
            model: typeof json.model === "string" && json.model.trim() ? json.model : model,
            input: count(tokenUsage?.prompt_tokens),
            output: count(tokenUsage?.completion_tokens),
            cachedInput: count(tokenUsage?.prompt_tokens_details?.cached_tokens),
            costUsd: count(tokenUsage?.cost),
          });
        }
        const bodyError = completionError(json, "completion error");
        if (bodyError) throw bodyError;
        const message = json.choices?.[0]?.message;
        if (!message || !object(message) || !["content", "reasoning_content", "reasoning", "reasoning_details", "tool_calls", "function_call"].some((key) => key in message)) {
          throw new ChatProtocolError("provider returned no completion message", "no_completion");
        }
        if (message?.function_call) throw new ChatProtocolError("legacy function_call is unsupported; use structured tool_calls", "legacy_function_call");
        const calls = new ChatToolCalls();
        calls.add(message?.tool_calls, false);
        const details = new ChatReasoningDetails();
        details.add(message.reasoning_details);
        const reasoning = message.reasoning_content ?? message.reasoning;
        const finishReason = json.choices?.[0]?.finish_reason ?? null;
        activeSignal.throwIfAborted();
        return {
          text: options.contentText ? options.contentText(message?.content) : typeof message?.content === "string" ? message.content : "",
          reasoning: options.reasoning && typeof reasoning === "string"
            ? reasoning
            : "",
          usage: usageFrom(tokenUsage),
          toolCalls: calls.finish(finishReason, false),
          finishReason,
          protocolReasoning: typeof reasoning === "string" ? reasoning : "",
          protocolReasoningDetails: details.blocks, images: completionImages(message),
        };
      }

      if (!response.body) {
        throw new ChatProtocolError(options.noBodyError ?? `${options.httpErrorLabel} returned no response body`, "no_body");
      }
      let text = "";
      let reasoning = "";
      let protocolReasoning = "";
      let usage: Usage | null = null;
      let finishReason: string | null = null;
      let malformedFrame = false;
      let sawChoice = false;
      const calls = new ChatToolCalls();
      const details = new ChatReasoningDetails(), images: string[] = [];
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const consumeDataLine = (line: string, atEof = false): boolean => {
        if (!line.startsWith("data:")) return false;
        const data = line.slice(5).trim();
        if (data === "[DONE]") return true;
        let chunk: CompletionJson;
        try {
          chunk = JSON.parse(data) as CompletionJson;
        } catch {
          // A tail left when the socket closed is an incomplete frame (stop, abort, drop), not a malformed one.
          if (!atEof) malformedFrame = true;
          return false;
        }
        const chunkError = completionError(chunk, "streaming completion error");
        if (chunkError) throw chunkError;
        const choice = chunk.choices?.find((row) => row.index === undefined || row.index === 0);
        const delta = choice?.delta;
        if (object(delta)) sawChoice = true;
        if (delta?.function_call) throw new ChatProtocolError("legacy function_call is unsupported; use structured tool_calls", "legacy_function_call");
        calls.add(delta?.tool_calls, true); images.push(...completionImages(delta));
        details.add(delta?.reasoning_details);
        if (choice?.finish_reason) finishReason = choice.finish_reason;
        const reasoningPart = delta?.reasoning_content ?? delta?.reasoning;
        if (typeof reasoningPart === "string") protocolReasoning += reasoningPart;
        const reasoningDelta = options.reasoning && typeof reasoningPart === "string"
          ? reasoningPart
          : "";
        const contentDelta = options.contentText ? options.contentText(delta?.content) : typeof delta?.content === "string" ? delta.content : "";
        if (reasoningDelta) {
          reasoning += reasoningDelta;
          onDelta?.(reasoningDelta, "reasoning_text");
        }
        if (contentDelta) {
          text += contentDelta;
          onDelta?.(contentDelta, "assistant_text");
        }
        const tokenUsage = completionUsage(chunk);
        if (tokenUsage) usage = usageFrom(tokenUsage);
        return false;
      };
      try {
        readLoop: for (;;) {
          const { done, value } = await reader.read();
          if (done) {
            buffer += decoder.decode();
            const line = buffer.trim();
            if (line && line !== "data: [DONE]") consumeDataLine(line, true);
            // MiniMax's api.minimax.io/v1 closes the connection after the finish_reason chunk and never sends `[DONE]`.
            if (buffer.trim() === "data: [DONE]" || finishReason) break;
            if (!sawChoice) {
              let body: CompletionJson | undefined;
              try { body = JSON.parse(buffer) as CompletionJson; } catch { body = undefined; }
              const bodyError = body ? completionError(body, "completion error") : null;
              if (bodyError) throw bodyError;
            }
            throw noReplyError("stream_cut");
          }
          resetIdleTimer();
          buffer += decoder.decode(value, { stream: true });
          if (buffer.length > MAX_STREAM_FRAME_CHARS) throw new ChatProtocolError("provider stream frame exceeded the size limit", "stream_frame_too_large");
          let newline: number;
          while ((newline = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, newline).trim();
            buffer = buffer.slice(newline + 1);
            if (consumeDataLine(line)) break readLoop;
          }
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      activeSignal.throwIfAborted();
      if (!sawChoice) throw new ChatProtocolError("provider returned no streaming completion choice", "no_choice");
      return { text, reasoning, usage, toolCalls: calls.finish(finishReason, malformedFrame), finishReason, protocolReasoning, protocolReasoningDetails: details.blocks, images };
    } finally {
      if (idleTimer) clearTimeout(idleTimer);
      if (liveness) clearInterval(liveness);
    }
  };

  const complete = async (
    messages: OpenAIChatMessage[],
    model: string,
    stream: boolean,
    signal?: AbortSignal,
    onDelta?: (delta: string, kind: "assistant_text" | "reasoning_text") => void,
    tools: ChatToolDefinition[] = [],
    onUsage?: TextGenerationOptions["onUsage"], effort?: SendTurnInput["effort"], toolChoice?: "required", session?: string,
  ): Promise<Completion> => {
    let withoutTools = false, drops = 0;
    for (;;) {
      let replied = false;
      try {
        const completion = await completeOn(routes.routeFor(model, !wireOf(model).none && tools.length > 0), messages, model, stream, signal, onDelta && ((text, kind) => {
          replied = true;
          onDelta(text, kind);
        }), tools, onUsage, effort, toolChoice, session);
        return withoutTools ? { ...completion, withoutTools: true } : completion;
      } catch (error) {
        // a refused tool list ran nothing, so the same request goes again in a form the provider takes
        const change = tools.length && !replied && !signal?.aborted ? adaptToolWire(error, wireOf(model), messages, drops) : null;
        if (change) {
          console.warn(`${options.driverKind}: ${model} ${change}`);
          if (change === TOOLS_REFUSED) withoutTools = true; else if (change !== STRICT_RESEND) drops++;
          continue;
        }
        if (!(error instanceof ModelRouteRefused) || replied || signal?.aborted) throw error;
        if (!routes.advance(model, error.refusal)) throw new ChatProtocolError(noRouteLeft(error.message), "responses_route_unavailable");
        console.warn(`${options.driverKind}: ${model} answered ${error.refusal}; now on ${routes.routeFor(model, true)}`);
      }
    }
  };

  const seesImages = (turn: SendTurnInput) => {
    const model = turn.model || options.models().default;
    return !imagesRefused.has(model) && (options.imageInput?.(model) ?? true);
  };
  const messagesFor = (turn: SendTurnInput): OpenAIChatMessage[] => {
    const halves = promptHalves(turn);
    const transcript = turn.transcript ?? [];
    const replay = replayDelivered(transcript, delivered.get(turn.threadId) ?? []);
    const volatile = halves.volatile.trim();
    const note = halves.stable === null || (!turn.mentionTurn && replay.volatile === volatile) ? ""
      : volatileContextNote(volatile, Boolean(replay.volatile));
    const textOnly = (text: string) => !options.computerUse || seesImages(turn) || !turn.images?.length ? text
      : `${text}\n\n${TEXT_ONLY_ATTACHMENT_NOTE}`;
    const userTurn = note ? { ...turn, text: withContextNote(note, turn.text) } : turn;
    const content = options.computerUse && seesImages(turn) ? chatUserContent(userTurn) : textOnly(userTurn.text);
    const kept = turn.recalled ? turn.text.replace(`${turn.recalled}\n\n`, "") : turn.text;
    const record = {
      text: kept,
      sent: textOnly(withContextNote(note, withoutTurnHints(kept))),
      ...(note ? { volatile } : {}),
      after: transcript.length ? fingerprint(transcript.at(-1)!.text) : "",
    };
    delivered.delete(turn.threadId);
    delivered.set(turn.threadId, [...replay.matched, record]);
    if (delivered.size > MAX_DELIVERED_THREADS) delivered.delete(delivered.keys().next().value!);
    const system = halves.stable ?? turn.system;
    return [
      ...(system ? [{ role: "system" as const, content: system }] : []),
      ...transcript.map((message, index) => ({
        role: message.role,
        content: replay.content.get(index) ?? message.text,
      })),
      { role: "user", content },
    ];
  };

  const sendTurn = async (turn: SendTurnInput) => {
    if (!options.apiKey) throw new Error(options.missingKeyError);
    if (active.has(turn.threadId)) throw new Error("a turn is already running on this thread");
    if (options.computerUse && (turn.images?.length || turn.integrations?.localComputer || turn.integrations?.browser)) assertImageTransport(options.apiUrl);

    const turnId = newId();
    const abort = new AbortController();
    const messages = messagesFor(turn);
    const priorSteps = carried.take(turn.threadId, turn.text);
    messages.splice(-1, 0, ...priorSteps);
    const request = messages.at(-1)!;
    const retainImages = chatImageBudget();
    for (const message of messages) retainImages(message.content);
    let model = turn.model || options.models().default;
    const secrets = [options.apiKey].filter((value): value is string => Boolean(value));
    for (const integration of Object.values(turn.integrations ?? {})) {
      const entries = object(integration);
      const specs = entries && "command" in entries ? [entries] : Object.values(entries ?? {}).map(object);
      for (const spec of specs) {
        for (const [key, value] of Object.entries(object(spec?.env) ?? {})) {
          if (/key|token|password|secret|authorization/i.test(key) && typeof value === "string" && value) secrets.push(value);
        }
      }
    }
    const safeText = (text: string) => {
      let safe = text;
      for (const secret of secrets) if (secret) safe = safe.split(secret).join("[redacted]");
      return redactSecretsInText(safe);
    };
    const preview = (value: unknown) => toolDetailPreview(JSON.parse(JSON.stringify(value, (_key, part) =>
      typeof part === "string" ? safeText(part) : part)));
    const native = (dir: "out" | "in", msg: unknown) => appendNative(turn.threadId, {
      dir, source: options.nativeLog.source,
      msg: JSON.parse(JSON.stringify(msg, (_key, part) => typeof part === "string" ? safeText(part) : part)),
    });
    const grantsKey = JSON.stringify([turn.threadId, turn.botId ?? null]);
    const granted = sessionGrants.get(grantsKey) ?? new Set<string>();
    sessionGrants.delete(grantsKey);
    sessionGrants.set(grantsKey, granted);
    if (sessionGrants.size > MAX_DELIVERED_THREADS) sessionGrants.delete(sessionGrants.keys().next().value!);
    const approval = createChatToolApproval({
      signal: abort.signal,
      granted: turn.guestConfined ? undefined : granted,
      open: (ask) => emit({
        ...base(turn.threadId, turnId), type: "request.opened", requestType: "permission",
        requestId: ask.id, tool: ask.tool, summary: ask.summary, allowSession: ask.grant !== undefined, ...(ask.sendKey ? { sendKey: ask.sendKey } : {}),
      }),
      resolved: (ask, allowed, source) => emit({
        ...base(turn.threadId, turnId), type: "request.resolved", requestId: ask.id,
        behavior: allowed ? "allow" : "deny", source,
      }),
      openQuestion: (ask, questions) => {
        const choices = questionChoices(questions);
        emit({
          ...base(turn.threadId, turnId), type: "request.opened", requestType: "question",
          requestId: ask.id, tool: ask.tool, summary: ask.summary, ...(ask.tool === ASK_USER_TOOL ? { ownAsk: true as const } : {}),
          questions, ...(choices ? { choices } : {}),
        });
      },
      resolvedQuestion: (ask, answered, source) => emit({
        ...base(turn.threadId, turnId), type: "request.resolved", requestId: ask.id,
        behavior: answered ? "answer" : "deny", source,
      }),
    });
    let resolveDone!: () => void;
    const done = new Promise<void>((resolve) => { resolveDone = resolve; });
    const turnEntry = { abort, turnId, done, approval, asides: [] as string[], ending: false, toolAborts: new Map<string, AbortController>() };
    active.set(turn.threadId, turnEntry);
    emit({ ...base(turn.threadId, turnId), type: "turn.started" });
    emit({ ...base(turn.threadId, turnId), type: "session.started", sessionId: null, model });

    void (async () => {
      let tools: ChatToolSession | undefined, mounting = false;
      const usage: Usage = { input: 0, output: 0 };
      let hasUsage = false;
      let ok = false;
      let stopReason: string | null = null;
      let failure: string | undefined, failureCode: string | undefined, limitFacts: ReturnType<typeof chatLimitFacts> = null;
      let toolFailed = false;
      let correctiveRounds = 0;
      const correctiveMax = options.localModel ? Math.max(turn.toolErrorCorrectiveRounds ?? 0, CORRECTIVE_ROUNDS) : turn.toolErrorCorrectiveRounds ?? CORRECTIVE_ROUNDS;
      // a text-only answer after a failed tool that does not say what failed, while rounds to fix it remain: it is not shown; the next answer is
      const correcting = (done: Completion) => toolFailed && !done.toolCalls.length && !denials.length && !turnEntry.ending && correctiveRounds < correctiveMax && !ownsFailure(done.text);
      const denials: string[] = [], failedCalls: string[] = [];
      let failedChange = false, okCalls = 0;
      const seenCalls = new Set<string>();
      let nudges = 0, effectful = 0, toolsRan = 0, toolFailedEver = false, claimNudged = false, lastReply = "", cutContinues = 0;
      const said: string[] = []; let unread: string[] = [];
      const steps: { title: string; ok: boolean }[] = []; let spent = `${MAX_CHAT_ROUNDS} steps`;
      let callsAtNudge = -1; const gates = new TurnGates(priorSteps); gates.recap = turn.asksAboutChat === true; const repeats = new ChatRepeatGuard({ stops: Boolean(options.localModel) });
      let unreadable: false | "call" | "reasoning" = false, askedAgain = false, nudged = false, forceTool = false, forced: "required" | undefined;
      const gatewaySession = conversationSession(turn.threadId), backups = new TurnBackups(turn.chatBackups); let carrier: ChatBackup | undefined, modelChecked = false, serverModels: string[] | undefined;
      try {
        if (!model.trim()) { await options.refreshModels?.().catch(() => {}); model = options.models().default; }
        if (!model.trim()) throw new ChatProtocolError(unavailableModelMessage("", options.models().options.map((option) => option.id)), "model_not_set"); if (routeSkips.skipped(routeKey(input.instanceId, model))) carrier = backups.forSkippedRoute();
        const parsed = parseToolScope(turn.toolScope);
        if (!parsed.ok) throw new ChatToolMountError(parsed.error, "tool_scope_invalid");
        const scope = parsed.scope; mounting = true;
        tools = await mountChatTools(options.tools === false ? undefined : turn.integrations, abort.signal, options.computerUse, scope, turn.mcpCallTimeoutMs,
          toolSchemaProfileFor({ url: options.apiUrl, model }), turn.cwd ?? turn.toolResultFolder, safeText);
        noteToolBudget(turn.botId, tools.budget); gates.mount(tools.definitions.map((definition) => definition.function.name), turn.automationRun);
        for (const message of chatToolNotices(tools)) emit({ ...base(turn.threadId, turnId), type: "runtime.notice", message: safeText(message) });
        const questionAllowed = options.tools !== false && allowsTool(scope, { kind: "native", name: ASK_USER_TOOL });
          // An MCP server squatting ask_user cannot shadow it (dispatch intercepts the name); skip its definition.
        if (questionAllowed && !tools.definitions.some((definition) => definition.function.name === ASK_USER_TOOL)) {
          tools.definitions.push(ASK_USER_TOOL_DEFINITION);
        }
        for (let round = 0; round < MAX_CHAT_ROUNDS; round++) {
          abort.signal.throwIfAborted();
            // Between rounds, never inside a tool batch.
          unread = turnEntry.asides.splice(0);
          if (unread.length) messages.push({ role: "user", content: unread.join("\n\n") });
          turnEntry.ending = round === MAX_CHAT_ROUNDS - 1;
          if (round > 0) { retainImages.release(trimBrowserContext(messages)); boundTurnResults(messages, messages.indexOf(request)); }
          native("out", options.nativeLog.outgoing(turn, messages, model, tools.definitions));
          let attempt = 0, resized = false;
          let completion: Completion;
          for (;;) {
            let streamed = false, answerStreamed = false;
            const holdback = options.localModel && tools.definitions.length ? new TextCallHoldback() : undefined, leakHold = new LeakHoldback(toolFailed && correctiveRounds < correctiveMax);
            const pending = { assistant_text: "", reasoning_text: "" };
            const delta = (text: string, streamKind: keyof typeof pending, flush = false) => {
              let combined = pending[streamKind] + text;
              // Mask whole matches before holding a suffix, or "abab" could split at its own repeated prefix.
              for (const secret of secrets) if (secret) combined = combined.split(secret).join("[redacted]");
              let hold = 0;
              // A configured credential can straddle chunks: hold any suffix that could be its prefix.
              if (!flush) for (const secret of secrets) {
                for (let length = Math.min(secret.length - 1, combined.length); length > hold; length--) {
                  if (combined.endsWith(secret.slice(0, length))) { hold = length; break; }
                }
              }
              pending[streamKind] = hold ? combined.slice(-hold) : "";
              const visible = safeText(hold ? combined.slice(0, -hold) : combined);
              if (visible) emit({ ...base(turn.threadId, turnId), type: "content.delta", streamKind, delta: visible });
            };
            try {
              const onDelta = (text: string, streamKind: keyof typeof pending) => {
                streamed = true;
                if (streamKind === "assistant_text" && text.trim()) answerStreamed = true;
                const shown = streamKind !== "assistant_text" ? text : leakHold.feed(holdback ? holdback.feed(text) : text);
                if (shown) delta(shown, streamKind);
              };
              forced = forceTool && !toolChoiceRefused.has(carrier?.model ?? model) ? "required" : undefined;
              completion = await (carrier ? carrier.complete({ messages, model: carrier.model, signal: abort.signal, tools: tools.definitions, effort: turn.effort, onDelta, session: gatewaySession, ...(forced ? { toolChoice: forced } : {}) })
                : complete(messages, model, true, abort.signal, onDelta, tools.definitions, undefined, turn.effort, forced, gatewaySession));
              // A reply cut off at the token limit may be a call cut short; running half of one is worse than saying so.
              const written = holdback && !completion.toolCalls.length && completion.finishReason !== "length" ? textToolCalls(completion.text, tools.definitions) : null;
              const leaked = written || completion.toolCalls.length ? false : tools.definitions.length > 0 && leakedToolSyntax(completion.text) ? "call" : leakedReasoning(completion.text) ? "reasoning" : false;
              if (leaked && askedAgain) throw noReplyError(leaked === "call" ? "tool_call_malformed" : "reasoning_leak");
              unreadable = askedAgain ? false : leaked || (written?.kind === "unreadable" ? "call" : false);
              if (written?.kind === "calls") {
                completion = { ...completion, text: written.text, toolCalls: written.calls, finishReason: "tool_calls" };
                native("in", { recovered: "text_tool_calls", calls: written.calls.map((call) => call.function.name) });
              } else if (unreadable) {
                completion = { ...completion, text: written?.text ?? "" };
                native("in", { recovered: "unreadable_tool_call" });
              } else {
                const rest = leakHold.flush(holdback?.rest() ?? "");
                if (rest && !correcting(completion)) delta(rest, "assistant_text");
              }
              delta("", "assistant_text", true);
              delta("", "reasoning_text", true);
              if (!completion.toolCalls.length && !unreadable && !completion.text.trim() && !completion.reasoning.trim() && !completion.images?.length) throw unfinishedReply("", completion.finishReason)!;
              if (completion.toolCalls.length && !tools.definitions.length) throw noReplyError("tools_unavailable");
              forceTool = false;
              break;
            } catch (value) {
              const kept = leakHold.kept();
              if (kept) delta(kept, "assistant_text");
              const error = asError(value);
              const verdict = classifyError(error);
              const nudge = answerStreamed || abort.signal.aborted ? null : nudgeOnce(error, nudged, { toolsRan, failed: toolFailedEver });
              if (nudge) { nudged = true; messages.push({ role: "user", content: nudge }); emit({ ...base(turn.threadId, turnId), type: "turn.retrying", attempt: 1, delayMs: 0, reason: "empty_reply" }); continue; }
              if (forced && !streamed && !abort.signal.aborted && refusesToolChoice(error)) { toolChoiceRefused.add(carrier?.model ?? model); continue; }
              // A rejected reasoning echo executed nothing upstream, so the stripped resend repeats nothing.
              if (error instanceof UnsupportedReasoningReplayError && !streamed && !abort.signal.aborted) {
                reasoningReplayRejected.add(carrier?.model ?? model);
                for (const message of messages) delete message.reasoning_content;
                continue;
              }
              // A model that takes no pictures refused the request before running anything: it goes again in words, with a
              // note in place of each picture, and this model gets none for the rest of this run.
              if (!streamed && !abort.signal.aborted && engineRefusedImage(error.message) && carriesImages(messages)) {
                imagesRefused.add(carrier?.model ?? model);
                retainImages.release(dropImages(messages, request));
                console.warn(`${options.driverKind}: ${carrier?.model ?? model} takes no images; resending in words`);
                continue;
              }
              // A provider refuses an oversized request before running anything, so one smaller copy may go again.
              if (error instanceof RequestTooLargeError && !abort.signal.aborted) {
                const resend = resized ? null : smallerResend(messages, request, error.bytes);
                native("out", { refused: "request_too_large", bytes: error.bytes, ...(resend ? { before: resend.before, after: resend.after } : {}) });
                console.warn(`${options.driverKind}: ${model} refused a ${error.bytes}-byte request as too large; ${resend ? `resending smaller (${sizeChange(resend.before, resend.after)})` : "not resending"}`);
                if (!resend) throw new ChatProtocolError(requestTooLargeMessage(options.models().options.find((option) => option.id === model)?.label ?? model), "request_too_large");
                messages.splice(0, messages.length, ...resend.messages);
                resized = true;
                emit({ ...base(turn.threadId, turnId), type: "turn.retrying", attempt: 1, delayMs: 0, reason: "request_too_large" });
                continue;
              }
              // A refused tool call ran nothing, so the request goes again, but not once answer text streamed.
              if (error instanceof RejectedToolCallError) {
                native("in", { refused: "tool_use_failed", attempt: attempt + 1, error: error.refusal });
                if (!answerStreamed && !abort.signal.aborted && attempt < RETRY_MAX_ATTEMPTS - 1) {
                  emit({ ...base(turn.threadId, turnId), type: "turn.retrying", attempt: ++attempt, delayMs: 0, reason: "tool_use_failed" });
                  continue;
                }
                if (!abort.signal.aborted) throw new ChatProtocolError(refusedToolCallFailure(error, seenCalls.size > 0), "tool_call_refused");
              }
              // The failed request ran nothing: the calls this turn already handled ride in `messages` and never run again.
              if (options.resolveModel && !carrier && !modelChecked && !streamed && !abort.signal.aborted && !(error instanceof ChatProtocolError) && namesUnknownModel(error)) {
                modelChecked = true;
                const found = await options.resolveModel(model).catch(() => null);
                if (found?.use) { emit({ ...base(turn.threadId, turnId), type: "runtime.notice", message: modelSwapNotice(model, found.use) }); model = found.use; attempt = 0; continue; }
                serverModels = found?.listed.includes(model) ? undefined : found?.listed;
              }
              const delayMs = abort.signal.aborted || streamed || error instanceof ChatProtocolError ? null : retryDelay(error, verdict, attempt);
              const backup = delayMs === null && !answerStreamed && !abort.signal.aborted && movesToBackup(error) ? backups.next(error) : undefined;
              if (backup) {
                console.warn(`${options.driverKind}: ${carrier?.model ?? model} failed (${verdict.reason}); falling back to ${backup.name} ${backup.model}`);
                if (verdict.reason !== "region_blocked") emit({ ...base(turn.threadId, turnId), type: "runtime.notice", message: backupNotice(carrier?.name ?? input.displayName ?? options.driverKind, backup.name) }); else if (!carrier) routeSkips.skip(routeKey(input.instanceId, model));
                carrier = backup; attempt = 0;
                continue;
              }
              if (delayMs === null) throw serverModels && !carrier ? new ChatProtocolError(unavailableModelMessage(model, serverModels), "model_not_found") : error;
              attempt += 1;
              emit({ ...base(turn.threadId, turnId), type: "turn.retrying", attempt, delayMs, reason: verdict.reason, maxAttempts: retryAttempts(verdict.reason) });
              await interruptibleDelay(delayMs * (options.retryScale ?? Number(process.env.FAKE_CHAT_RETRY_SCALE ?? "1")), abort.signal).promise;
              abort.signal.throwIfAborted();
            }
          }
          native("in", options.nativeLog.incoming(completion));
          if (completion.withoutTools && tools.definitions.some((definition) => definition.function.name !== ASK_USER_TOOL)) {
            emit({ ...base(turn.threadId, turnId), type: "runtime.notice", message: answeredWithoutTools(options.models().options.find((option) => option.id === model)?.label ?? model) });
          }
          unread = [];
          if (completion.usage) {
            usage.input += completion.usage.input;
            usage.output += completion.usage.output;
            hasUsage = true;
            const contextWindow = options.models().options.find((entry) => entry.id === model)?.contextWindow;
            // Accounting sums the turn; context occupancy is the latest round only.
            emit({ ...base(turn.threadId, turnId), type: "thread.token-usage.updated", ...usage,
              contextTokens: completion.usage.input + completion.usage.output, ...(contextWindow ? { contextWindow } : {}) });
          }
          // Reasoning on a tool-call round belongs to the protocol, not a final reply.
          const reply = completion.text.trim() ? completion.text : completion.toolCalls.length || unreadable ? "" : completion.reasoning;
          const fresh = correcting(completion) ? "" : withoutRepeats(reply, said);
          if (fresh.trim()) { said.push(fresh); emit({ ...base(turn.threadId, turnId), type: "item.completed", itemType: "assistant_text", text: safeText(fresh) }); } for (const data of completion.images ?? []) emit({ ...base(turn.threadId, turnId), type: "item.completed", itemType: "assistant_image", data });
          abort.signal.throwIfAborted();
          if (unreadable) {
            askedAgain = true;
            messages.push(assistantReply(carrier?.model ?? model, completion, completion.text), { role: "user", content: unreadable === "reasoning" ? REASONING_AGAIN : UNREADABLE_CALL });
            continue;
          }
          if (!completion.toolCalls.length) {
            if (!completion.images?.length && !turnEntry.ending && continuesCut(completion.text, completion.finishReason, cutContinues)) { cutContinues += 1; messages.push(assistantReply(carrier?.model ?? model, completion, completion.text), { role: "user", content: CUT_OFF_NOTE }); continue; }
            const unfinished = completion.images?.length ? null : unfinishedReply(reply, completion.finishReason);
            if (unfinished) throw unfinished;
            if (toolFailed) {
              // A person's "no" is never answered with another attempt; a failure may first get the configured corrective rounds.
              if (correcting(completion)) {
                correctiveRounds += 1;
                messages.push(assistantReply(carrier?.model ?? model, completion, reply), { role: "user", content: CORRECTIVE_ROUND });
                continue;
              }
              const onlyLookupsFailed = !failedChange && okCalls > 0 && !claimsUnmadeChange(reply, effectful);
              if (denials.length || !(ownsFailure(reply) || onlyLookupsFailed)) {
                stopReason = "tool_error"; lastReply = reply;
                throw new ChatProtocolError(toolFailureMessage(failedCalls, denials.filter((name) => name !== ASK_USER_TOOL)));
              }
            }
            if (options.nudgeAnnouncedAction !== false && tools.definitions.length && announcesAction(completion.text, effectful > 0)) {
              if (turnEntry.ending) break;
              if (nudges >= MAX_ANNOUNCEMENT_NUDGES) {
                stopReason = "incomplete_action";
                throw new ChatProtocolError(`Stopped after ${MAX_ANNOUNCEMENT_NUDGES} announcement nudges without a final answer. Anything it already did stays done; ask again for what's left, or switch this bot to another model.`, "announced_no_action");
              }
              if (callsAtNudge === seenCalls.size) {
                stopReason = "incomplete_action";
                throw new ChatProtocolError("The model kept saying what it would do next without doing it, so this stopped. Anything it already did stays done; ask again for what's left, or switch this bot to another model.", "announced_no_action");
              }
              nudges += 1;
              callsAtNudge = seenCalls.size;
              forceTool = true;
              messages.push(assistantReply(carrier?.model ?? model, completion, completion.text), { role: "user", content: NUDGE_ANNOUNCED_ACTION });
              continue;
            }
            if (turnEntry.asides.length || (!claimNudged && !turn.asksAboutChat && tools.definitions.some((tool) => tool.function.name !== ASK_USER_TOOL) && options.nudgeAnnouncedAction !== false && claimsUnmadeChange(completion.text, effectful))) {
              if (turnEntry.ending) break;
              messages.push(assistantReply(carrier?.model ?? model, completion, reply), ...(turnEntry.asides.length ? [] : [{ role: "user" as const, content: NUDGE_CLAIMED_CHANGE }]));
              claimNudged ||= !turnEntry.asides.length; if (claimNudged) gates.applied.add("unbacked_claim");
              continue;
            }
            const gateNote = options.nudgeAnnouncedAction === false || turnEntry.ending ? null : gates.gate(reply); if (gateNote) { messages.push(assistantReply(carrier?.model ?? model, completion, reply), { role: "user", content: gateNote }); continue; }
            ok = true;
            break;
          }
          // Validate IDs for the entire batch before executing any of its calls.
          for (const call of completion.toolCalls) {
            if (seenCalls.has(call.id)) throw new ChatProtocolError("provider reused a tool-call ID; refusing to repeat an operation", "reused_call_id");
            seenCalls.add(call.id);
          }
          if (seenCalls.size > MAX_TURN_TOOL_CALLS) { spent = `${MAX_TURN_TOOL_CALLS} tool calls`; break; }
          messages.push(assistantReply(carrier?.model ?? model, completion, completion.text || null, completion.toolCalls));
          toolFailed = denials.length > 0; failedCalls.length = 0; failedChange = false;
          const screenshotParts: ChatContentPart[] = [];
          const session = tools;
          const executeCall = async (call: ChatToolCall) => {
            let result: ChatToolResult;
            let started = false;
            let fatal: Error | undefined, title = call.function.name, skipRepeatCount = false;
            const callAbort = new AbortController();
            turnEntry.toolAborts.set(call.id, callAbort);
            try {
              abort.signal.throwIfAborted();
              let args: unknown;
              try { args = JSON.parse(call.function.arguments); }
              catch { throw new ChatProtocolError("tool arguments are not complete JSON", "tool_args_malformed"); }
              if (typeof args === "string") args = repairToolArguments(undefined, args)?.args ?? args;
              if (!object(args)) throw new ChatProtocolError("tool arguments must be a JSON object");
              const inputPreview = preview(args);
              if (call.function.name === ASK_USER_TOOL) {
                if (!questionAllowed || !allowsTool(scope, { kind: "native", name: ASK_USER_TOOL })) throw new Error("Tool selection excludes this tool");
                // A question goes before the gate: Full would auto-run an unanswered ask, Ask would show Allow/Deny.
                const questions = parseAskQuestions(args);
                abort.signal.throwIfAborted();
                emit({ ...base(turn.threadId, turnId), type: "item.started", itemType: "tool", itemId: call.id,
                  title: call.function.name, ...(inputPreview ? { input: inputPreview } : {}),
                });
                started = true;
                if (!questions) {
                  result = { ok: false, text: "The ask_user arguments are malformed: pass a JSON object with a questions array of one to six questions, each with a question string and at most twelve options carrying a label. Ask again with valid arguments." };
                } else {
                  const answer = await approval.question(ASK_USER_TOOL, askQuestionSummary(questions), questions);
                  abort.signal.throwIfAborted();
                  if (callAbort.signal.aborted) {
                    result = { ok: false, text: TOOL_CANCELLED };
                  } else if (answer === null) {
                    result = { ok: true, text: "The person did not answer this question. Do not guess an answer; ask again later or proceed without it." };
                  } else {
                    result = { ok: true, text: answer };
                  }
                }
              } else {
                const refused = repeats.refuses(call.function.name, call.function.arguments);
                if (refused) { skipRepeatCount = true; throw new Error(refused); }
                session.validate(call.function.name, args);
                const shown = session.view(call.function.name, args as Record<string, unknown>); title = shown.title;
                const shownPreview = preview(shown.input);
                // This runtime has no provider reviewer, so Full access is honoured here.
                const full = (turn.approvalModeNow?.() ?? turn.approvalMode) === "full";
                const floored = approval.floored({ full, threadId: turn.threadId, botId: turn.botId, shown, summary: shownPreview });
                const allowed = !floored && (full || !shown.ask
                  || await approval.ask(shown.title, shownPreview ?? "This tool has no arguments.", shown.grant, outboundSendKey(call.function.name, args)));
                abort.signal.throwIfAborted();
                if (callAbort.signal.aborted) throw new Error("MCP operation cancelled");
                emit({ ...base(turn.threadId, turnId), type: "item.started", itemType: "tool", itemId: call.id,
                  title: shown.title, ...(shownPreview ? { input: shownPreview } : {}),
                });
                started = true;
                if (allowed) {
                  result = await session.execute(call.function.name, args as Record<string, unknown>, callAbort.signal);
                  if (result.images?.length && !seesImages(turn)) {
                    const { images: _dropped, ...rest } = result;
                    result = { ...rest, text: `${rest.text}\n${TEXT_ONLY_SCREENSHOT_NOTE}` };
                  }
                  if (result.images?.length) {
                    try {
                      assertImageTransport(options.apiUrl);
                      retainImages(result.images);
                    } catch (error) {
                      throw new ChatToolSessionError(asError(error).message);
                    }
                  }
                } else {
                  denials.push(shown.title);
                  result = { ok: false, text: refusal(floored, (message) => emit({ ...base(turn.threadId, turnId), type: "runtime.notice", message })) };
                }
              }
            } catch (error) {
              if (error instanceof ChatToolSessionError) fatal = error;
              result = { ok: false, text: abort.signal.aborted
                ? TOOL_INTERRUPTED
                : callAbort.signal.aborted
                ? TOOL_CANCELLED
                : safeText(asError(error).message).slice(0, 2_000) };
            } finally {
              if (turnEntry.toolAborts.get(call.id) === callAbort) turnEntry.toolAborts.delete(call.id);
            }
            if (!started) emit({ ...base(turn.threadId, turnId), type: "item.started", itemType: "tool", itemId: call.id, title: call.function.name });
            const text = safeText(result.text);
            const output = preview({ ok: result.ok, result: text });
            emit({ ...base(turn.threadId, turnId), type: "item.completed", itemType: "tool", itemId: call.id, ok: result.ok, output });
            return { call, result, text, title, fatal, skipRepeatCount, cancelled: !abort.signal.aborted && callAbort.signal.aborted && result.text === TOOL_CANCELLED };
          };
          for await (const results of chatToolBatches(completion.toolCalls, { session, signal: abort.signal,
            full: () => (turn.approvalModeNow?.() ?? turn.approvalMode) === "full", covered: approval.covered, execute: executeCall })) {
            for (const { call, result, text, title, skipRepeatCount, cancelled } of results) {
              const repeatNote = skipRepeatCount ? undefined : repeats.noteAfter(call.function.name, call.function.arguments, result), shown = skipRepeatCount ? text : repeats.shown({ id: call.id, name: call.function.name, args: call.function.arguments }, result, text, messages);
              toolsRan += 1; steps.push({ title, ok: result.ok }); if (!result.ok && toolErrorClass(text) !== "exit_code" && !cancelled) { toolFailed = true; toolFailedEver = true; failedCalls.push(title); failedChange ||= call.function.name === ASK_USER_TOOL || effectfulCall(call.function.name, call.function.arguments); } else { okCalls += 1; if (result.ok && effectfulCall(call.function.name, call.function.arguments)) effectful += 1; } gates.ran(call.function.name, call.function.arguments, result.ok, text, title);
              messages.push({ role: "tool", tool_call_id: call.id, content: repeats.record(call.id, JSON.stringify({ ok: result.ok, result: repeatNote ? `${shown}\n\n${repeatNote}` : shown })) });
              screenshotParts.push(...chatToolImages(call.id, result.images));
            }
            abort.signal.throwIfAborted();
            const fatal = results.find((result) => result.fatal)?.fatal;
            if (fatal) throw fatal;
            if (repeats.stopped) { stopReason = "incomplete_action"; throw new ChatProtocolError(repeats.stopped, "repeat_stopped"); }
          }
          if (screenshotParts.length) messages.push({ role: "user", content: screenshotParts });
        }
        if (!ok) {
          // out of steps: one more request, tools refused in words, so the turn still ends on an answer
          messages.push({ role: "user", content: STEP_LIMIT_NOTE });
          native("out", options.nativeLog.outgoing(turn, messages, model, tools.definitions));
          let answer = "", why = "";
          try {
            const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(STEP_LIMIT_ANSWER_MS)]);
            const last = await (carrier ? carrier.complete({ messages, model: carrier.model, signal, tools: tools.definitions, effort: turn.effort, onDelta: () => {}, session: gatewaySession })
              : complete(messages, model, true, signal, undefined, tools.definitions, undefined, turn.effort, undefined, gatewaySession));
            native("in", options.nativeLog.incoming(last));
            if (last.usage) { usage.input += last.usage.input; usage.output += last.usage.output; hasUsage = true; }
            const text = last.text.trim();
            why = last.toolCalls.length ? "tool_calls" : !text ? "empty" : unfinishedReply(text, last.finishReason) ? `finish_${last.finishReason}` : leakedToolSyntax(text) || leakedReasoning(text) ? "leaked" : "";
            if (!why) answer = last.text;
          } catch (error) {
            abort.signal.throwIfAborted();
            why = classifyError(asError(error)).reason;
          }
          if (why) console.warn(`${options.driverKind}: ${carrier?.model ?? model} wrote no answer at the step limit (${why}); sending the plain summary`);
          answer ||= stepLimitSummary(steps);
          messages.push({ role: "assistant", content: answer });
          emit({ ...base(turn.threadId, turnId), type: "item.completed", itemType: "assistant_text", text: safeText(answer) });
          const handoffPath = writeTurnHandoff({ threadId: turn.threadId, turnId, model, usage, hasUsage, failure: `Stopped after ${spent} without a final answer`, toolCalls: seenCalls.size, messages });
          if (handoffPath) emit({ ...base(turn.threadId, turnId), type: "cap.exhausted", handoffPath, reason: "cap" });
          ok = true; stopReason = "max_turns";
        }
      } catch (value) {
        stopReason = abort.signal.aborted ? "interrupted" : stopReason ?? "error";
        failure = safeText(asError(inPlainWords(value)).message).slice(0, 2_000); failureCode = failureCodeOf(value) ?? (value instanceof ChatToolMountError ? value.code : undefined) ?? thrownCode(value) ?? (tools ? "chat_loop" : mounting ? "tools_mount" : "turn_setup");
        limitFacts = abort.signal.aborted ? null : chatLimitFacts(value);
        if (limitFacts) carried.keep(turn.threadId, carriedSteps(messages, Math.max(-1, messages.indexOf(request) - priorSteps.length - 1)));
      } finally {
        turnEntry.ending = true;
        approval.close();
        let cleanupFailed = false;
        try { await tools?.close(); }
        catch {
          ok = false;
          stopReason = "error";
          cleanupFailed = true;
          failure = "Tool processes could not be stopped; their execution state is uncertain."; failureCode = "tool_cleanup";
        }
        if (abort.signal.aborted) { ok = false; stopReason = "interrupted"; }
        if (!ok && (unread.length || turnEntry.asides.length)) emit({ ...base(turn.threadId, turnId), type: "runtime.notice", message: "The reply ended before your last message was read. Send it again." });
        if (failure && (!abort.signal.aborted || cleanupFailed)) {
          // "upstream" (an OpenAI-compatible URL) names no provider, so its raw line is kept.
          const message = options.httpErrorLabel === "upstream" ? failure : plainFailureMessage(options.httpErrorLabel, failure);
          const replyShownFirst = stopReason === "tool_error";
          emit({ ...base(turn.threadId, turnId), type: "runtime.error", message, terminal: !abort.signal.aborted, ...(replyShownFirst ? { partial: true, ...(ownsFailure(lastReply) ? { owned: true } : {}) } : {}), ...(failureCode ? { errorCode: failureCode } : {}), ...limitFacts });
        }
        if (!ok && !abort.signal.aborted) {
          const continuable = classifyContinuable(stopReason, failure);
          if (continuable) {
            const handoffPath = writeTurnHandoff({
              threadId: turn.threadId,
              turnId,
              model,
              usage,
              hasUsage,
              failure,
              toolCalls: seenCalls.size,
              messages,
            });
            if (handoffPath) emit({ ...base(turn.threadId, turnId), type: "cap.exhausted", handoffPath, reason: continuable });
          }
        }
        active.delete(turn.threadId);
        emit({ ...base(turn.threadId, turnId), type: "turn.completed", ok, stopReason, cost: null,
          ...(hasUsage && (options.includeUsageInCompleted || seenCalls.size) ? { usage } : {}),
          ...(denials.length ? { denials } : {}), ...(gates.applied.size ? { stopGates: [...gates.applied] } : {}), claimsChecked: true,
        });
        resolveDone();
      }
    })();
    return { turnId };
  };

  return {
    instanceId: input.instanceId,
    driverKind: options.driverKind,
    displayName: input.displayName,
    enabled: input.enabled,
    get models() { return options.effort ? withModelEfforts(options.models(), options.effort) : options.models(); },
    ...(options.refreshModels ? { refreshModels: options.refreshModels } : {}),
    snapshot: async () => {
      if (!options.apiKey) return { state: "unavailable", reason: options.unavailableReason };
      if (keyRejected(options.apiUrl, options.apiKey)) return { state: "available", authenticated: false, reason: KEY_REJECTED_REASON, version: null };
      return { state: "available", authenticated: true, version: null, ...(options.billing ? { billing: options.billing } : {}) };
    },
    adapter: {
      provider: options.driverKind,
      capabilities: { ...(options.computerUse ? { computerMcp: options.tools !== false,
        localComputerMcp: options.tools !== false,
        browserMcp: options.tools !== false, nativeImageInput: true, images: true } : {}),
        sessionModelSwitch: "in-session", customMcp: options.tools !== false, agentsMcp: options.tools !== false, composioMcp: options.tools !== false,
        dataMcp: options.tools !== false,
        emailMcp: options.tools !== false,
        deviceMcp: options.tools !== false,
        queueing: true, ...(options.effort ? { effortLevels: options.effort.levels, effortByModel: true } : {}),
        ...(options.tools !== false ? { askTool: { kind: "native" as const, name: ASK_USER_TOOL } } : {}),
        guestTurns: "confined", thinkingSignal: false, ...(options.tools !== false ? { cancelActiveTool: true as const } : {}) },
      sendTurn,
      chatCompletion: ({ messages, model, signal, tools, effort, onDelta, toolChoice, session }) => {
        if (!options.apiKey) return Promise.reject(new Error(options.missingKeyError));
        if (toolChoice && toolChoiceRefused.has(model)) toolChoice = undefined;
        return complete(messages, model, true, signal, onDelta, tools, undefined, effort, toolChoice, session);
      },
      interruptTurn: (threadId, turnId) => interruptChatTurn(active, threadId, turnId),
      cancelTool: async (threadId, itemId, turnId) => cancelChatTool(active, threadId, itemId, turnId),
      respondToRequest: async (threadId, requestId, decision) =>
        active.get(threadId)?.approval.answer(requestId, decision.behavior, decision.message, decision.always) ?? "unavailable",
      steer: async (threadId, text) => {
        const running = active.get(threadId);
        if (!running || running.ending) return "refused";
        running.asides.push(text);
        return "steered";
      },
      hasSession: (threadId) => active.has(threadId),
      stopAll: async () => {
        const turns = [...active.values()];
        for (const turn of turns) turn.abort.abort();
        await Promise.all(turns.map((turn) => turn.done));
      },
      onEvent: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
    generateText: async (prompt, { signal, onUsage, model: named } = {}) => {
      const model = named ?? options.generateModel?.() ?? options.models().default;
      const { text, reasoning, toolCalls } = await complete([{ role: "user", content: prompt }], model, false, signal, undefined, [], onUsage);
      if (toolCalls.length) throw new ChatProtocolError("provider returned tool calls to a text-only helper");
      return text.trim() ? text : reasoning;
    },
    dispose: async () => {
      const turns = [...active.values()];
      for (const turn of turns) turn.abort.abort();
      await Promise.all(turns.map((turn) => turn.done));
      listeners.clear();
    },
  };
}
