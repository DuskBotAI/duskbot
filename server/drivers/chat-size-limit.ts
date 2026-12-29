import { prefixBytes } from "../context-rebuild.ts";
import type { ChatContentPart } from "./chat-images.ts";
import type { OpenAIChatMessage } from "./openai-chat.ts";
import { object } from "./openai-chat-protocol.ts";

/** nginx's "413 Request Entity Too Large" page, Express's "request entity too large", "Payload Too Large", and
 * OpenAI's "Request too large for <model>". */
const TOO_LARGE = /\b(?:request entity|payload|request) too large\b/i;

export function refusesRequestSize(status: number, body: string): boolean {
  return status === 413 || TOO_LARGE.test(body);
}

/** The error `code` of OpenAI and the error `type` of llama.cpp's server for a prompt over the model's context. */
const CONTEXT_CODES: ReadonlySet<unknown> = new Set(["context_length_exceeded", "exceed_context_size_error"]);
const CONTEXT_WORDS = [
  // OpenAI, on Chat Completions and on Responses
  /^This model's maximum context length is [\d,]+ tokens\. However, (?:your messages resulted in|you requested) [\d,]+ tokens\b/i,
  /^Your input exceeds the context window of this model\b/i,
  // llama.cpp's server, with and without token counts
  /^(?:the )?request (?:\(\d+ tokens\) )?exceeds the available context size\b/i,
  // LM Studio 0.4, then 0.3 ("when context the overflows" is its own wording)
  /^The number of tokens to keep from the initial prompt is greater than the context length\b/i,
  /^Trying to keep the first \d+ tokens when context the overflows\. However, the model is loaded with context length of only \d+ tokens, which is not enough\b/i,
];

export function refusesContextLength(status: number, body: string): boolean {
  if (status !== 400 && status !== 422) return false;
  let envelope: Record<string, unknown> | undefined;
  try { envelope = object(JSON.parse(body)); } catch { return false; }
  const error = object(envelope?.error);
  if (CONTEXT_CODES.has(error?.code) || CONTEXT_CODES.has(error?.type)) return true;
  const message = error?.message ?? envelope?.error;
  return typeof message === "string" && CONTEXT_WORDS.some((words) => words.test(message.trim()));
}

export class RequestTooLargeError extends Error {
  readonly bytes: number;
  /** Over this model's context, so a model with a larger one may still take the request. */
  readonly overContext: boolean;
  constructor(message: string, bytes: number, overContext = false) {
    super(message);
    this.bytes = bytes;
    this.overContext = overContext;
  }
}

export const IMAGE_OMITTED = "[image omitted to fit the provider's size limit]";
export const TOOL_OUTPUT_SHORTENED = "\n[tool output shortened to fit the provider's size limit]";
const omittedHistory = (count: number) =>
  `[${count} earlier message${count === 1 ? "" : "s"} omitted to fit the provider's size limit; full history remains in the app.]`;
const LONG_TOOL_OUTPUT_BYTES = 4_000;
const SHORT_TOOL_OUTPUT_BYTES = 1_000;

export interface RequestSize {
  bytes: number;
  messages: number;
  images: number;
}

const bytesOf = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
const isImage = (part: ChatContentPart) => part.type === "image_url";
const imagesIn = (message: OpenAIChatMessage) => Array.isArray(message.content) ? message.content.filter(isImage).length : 0;

export function requestSize(messages: readonly OpenAIChatMessage[], overheadBytes = 0): RequestSize {
  return {
    bytes: bytesOf(messages) + overheadBytes,
    messages: messages.length,
    images: messages.reduce((total, message) => total + imagesIn(message), 0),
  };
}

function withoutImages(message: OpenAIChatMessage): OpenAIChatMessage {
  if (!Array.isArray(message.content)) return message;
  return { ...message, content: message.content.map((part) => isImage(part) ? { type: "text" as const, text: IMAGE_OMITTED } : part) };
}

function shortenedToolOutput(message: OpenAIChatMessage): OpenAIChatMessage {
  const content = typeof message.content === "string" ? message.content : "";
  const shorten = (text: string) => prefixBytes(text, SHORT_TOOL_OUTPUT_BYTES) + TOOL_OUTPUT_SHORTENED;
  let envelope: Record<string, unknown> | undefined;
  try { envelope = object(JSON.parse(content)); } catch { envelope = undefined; }
  return { ...message, content: typeof envelope?.result === "string" ? JSON.stringify({ ...envelope, result: shorten(envelope.result) }) : shorten(content) };
}

const inToolStep = (message: OpenAIChatMessage) => message.role === "tool" || Boolean(message.tool_calls?.length);

/** Aims at half of `refusedBytes`; null when no smaller copy exists. The system prompt, `request` and every tool call with its results stay. */
export function smallerResend(
  messages: readonly OpenAIChatMessage[],
  request: OpenAIChatMessage,
  refusedBytes: number,
): { messages: OpenAIChatMessage[]; before: RequestSize; after: RequestSize } | null {
  const requestAt = messages.indexOf(request);
  if (requestAt < 0) throw new Error("the turn's request is not among the messages to resend");
  const before = requestSize(messages);
  const overhead = Math.max(0, refusedBytes - before.bytes);
  const target = Math.floor(refusedBytes / 2) - overhead;
  const out: Array<OpenAIChatMessage | null> = [...messages];
  const sizes = out.map(bytesOf);
  let total = sizes.reduce((sum, size) => sum + size, 0);
  const replace = (index: number, next: OpenAIChatMessage | null) => {
    const size = next ? bytesOf(next) : 0;
    if (size >= sizes[index]!) return;
    total += size - sizes[index]!;
    sizes[index] = size;
    out[index] = next;
  };
  const shrinkable = messages.flatMap((message, index) => index === requestAt || message.role === "system" ? [] : [index]);
  const steps = [
    ...shrinkable.filter((index) => imagesIn(messages[index]!)).map((index) => () => replace(index, withoutImages(out[index]!))),
    ...shrinkable.filter((index) => messages[index]!.role === "tool" && sizes[index]! > LONG_TOOL_OUTPUT_BYTES)
      .map((index) => () => replace(index, shortenedToolOutput(out[index]!))),
    ...shrinkable.filter((index) => index < requestAt && !inToolStep(messages[index]!)).map((index) => () => replace(index, null)),
    ...shrinkable.filter((index) => index < requestAt && messages[index]!.role === "tool")
      .map((index) => () => replace(index, shortenedToolOutput(out[index]!))),
  ];
  for (const step of steps) {
    if (total <= target) break;
    step();
  }
  const dropped = out.slice(0, requestAt).filter((message) => message === null).length;
  const firstDropped = out.indexOf(null);
  const kept = out.flatMap((message, index) => [
    ...(dropped && index === firstDropped ? [{ role: "assistant" as const, content: omittedHistory(dropped) }] : []),
    ...(message ? [message] : []),
  ]);
  if (bytesOf(kept) >= before.bytes) return null;
  return { messages: kept, before: { ...before, bytes: refusedBytes }, after: requestSize(kept, overhead) };
}

export function sizeChange(before: RequestSize, after: RequestSize): string {
  return `${before.bytes} → ${after.bytes} bytes, ${before.messages} → ${after.messages} messages, ${before.images} → ${after.images} images`;
}
