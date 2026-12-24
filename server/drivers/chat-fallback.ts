import type { SendTurnInput } from "../contracts.ts";
import type { ChatToolDefinition } from "./chat-mcp-tools.ts";
import type { Completion, OpenAIChatMessage } from "./openai-chat.ts";
import { ChatProtocolError } from "./openai-chat-protocol.ts";
import { classifyError } from "./retry.ts";

/** One streamed request of a chat-completions turn, on the AI that offers it. */
export type ChatCompletion = (request: {
  messages: OpenAIChatMessage[];
  model: string;
  signal: AbortSignal;
  tools: ChatToolDefinition[];
  effort?: SendTurnInput["effort"];
  /** "required": the reply must call a tool; a model whose provider refused that once is sent none. */
  toolChoice?: "required";
  onDelta: (text: string, kind: "assistant_text" | "reasoning_text") => void;
  /** The conversation's stable id, for a gateway that routes and caches by it. */
  session?: string;
}) => Promise<Completion>;

/** Another chat-completions AI the bot may fall back to: it is sent the turn's own messages, the tool calls already run
 * and their results included, so the reply goes on where its AI failed instead of starting over. */
export interface ChatBackup {
  name: string;
  model: string;
  complete: ChatCompletion;
}

const MOVES: ReadonlySet<string> = new Set(["rate_limited", "quota", "overloaded", "server_error", "connection_reset", "timeout", "auth",
  "unknown_model", "not_found", "invalid_request", "region_blocked"]);

/** A request its provider refused or never answered, which ran nothing and may go through on another AI: a limit, an
 * outage, a key or model the provider turned down. A provider's safety block, or the model's own reply, never moves. */
export function movesToBackup(error: unknown): boolean {
  if (!(error instanceof Error) || error instanceof ChatProtocolError || REFUSED_CONTENT.test(error.message)) return false;
  return MOVES.has(classifyError(error).reason);
}

const REFUSED_CONTENT = /content[_ ]?(?:policy|filter|management)|moderation|flagged|safety|prohibited|violat/i;

export const backupNotice = (from: string, to: string): string => `${from} didn't answer, so ${to} is carrying on with this reply.`;

/** How long a route its provider refused for the AI's region is passed over, so a new turn goes straight to the backup. */
export const ROUTE_SKIP_MS = 5 * 60_000;
const MAX_SKIPPED_ROUTES = 200;

/** Routes (one AI's model) a provider refused for the region the AI runs in, each until when it is passed over. Kept in
 * memory only and never shown: the person's chosen model stays chosen and is tried again once the skip ends. */
export class RouteSkips {
  private readonly until = new Map<string, number>();
  skip(route: string, now = Date.now()): void {
    this.until.delete(route);
    this.until.set(route, now + ROUTE_SKIP_MS);
    if (this.until.size > MAX_SKIPPED_ROUTES) this.until.delete(this.until.keys().next().value!);
  }
  skipped(route: string, now = Date.now()): boolean {
    const until = this.until.get(route);
    if (until === undefined) return false;
    if (until > now) return true;
    this.until.delete(route);
    return false;
  }
}

export const routeSkips = new RouteSkips();
export const routeKey = (instanceId: string, model: string): string => `${instanceId}\u0000${model}`;

/** The backups still untried for this turn, read once, on the first failure that needs one. */
export class TurnBackups {
  private left: ChatBackup[] | undefined;
  private readonly read: ((why: "limit" | "outage") => readonly ChatBackup[]) | undefined;
  constructor(read: ((why: "limit" | "outage") => readonly ChatBackup[]) | undefined) { this.read = read; }

  /** `error`: the failure that needs a backup; the first one decides which list is read. */
  next(error: Error): ChatBackup | undefined {
    const reason = classifyError(error).reason;
    return this.take(reason === "quota" || reason === "rate_limited" ? "limit" : "outage");
  }

  /** The first backup for a route that is skipped before the turn sends it anything. */
  forSkippedRoute(): ChatBackup | undefined {
    return this.take("outage");
  }

  private take(why: "limit" | "outage"): ChatBackup | undefined {
    if (!this.left) {
      try { this.left = [...(this.read?.(why) ?? [])]; } catch { this.left = []; }
    }
    return this.left.shift();
  }
}

/** A provider that refuses the `tool_choice` parameter, or its "required" value, as a bad request. */
export const refusesToolChoice = (error: Error): boolean => /\bHTTP 4(?:00|22)\b/.test(error.message) && /tool[_ ]choice/i.test(error.message);
