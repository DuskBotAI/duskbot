// POST /api/internal/purchase/confirm: the "Confirm purchase" card a bot posts before a purchase's final step, answered
// by the person's tap. A confirmation lets the bot's browser take that one step (server/purchase-gate.ts).
import type { ServerResponse } from "node:http";

import { parsePurchaseSummary } from "../../shared/purchase.ts";
import type { OutboundHold, OutboundHoldBot } from "../outbound-hold.ts";
import { computerPurchasePasses } from "../computer-purchase.ts";
import { purchaseGate } from "../purchase-gate.ts";
import type { Message } from "../store.ts";
import type { json as sendJson } from "../harness/http.ts";
import { PASS } from "./table.ts";

export const CONFIRM_PURCHASE_PATH = "/api/internal/purchase/confirm";
const MIN_QUOTE = 8;

export interface PurchaseRouteDeps {
  hold: Pick<OutboundHold, "confirmPurchase">;
  bot(id: string): OutboundHoldBot | undefined;
  messagesFor(threadId: string): readonly Message[];
  /** Every live tool capability: confirm_purchase comes through the agents tools, so the browser sessions of the same
   * turn are found on its browser capabilities. */
  turnCapabilities(): Iterable<TurnCapability>;
  /** The session the bot's own browser profile runs on this thread. */
  ownBrowserSession(botId: string, threadId: string): string | undefined;
}

interface TurnCapability { kind: string; botId: string; threadId: string; generation: string; browserSession?: string }

/** The browser sessions a bot's turn drives, which a confirmation lets finish the purchase: those its browser tools were
 * minted for this turn (a My Chrome move included) and the one its own profile runs. */
export function turnBrowserSessions(deps: Pick<PurchaseRouteDeps, "turnCapabilities" | "ownBrowserSession">, botId: string, threadId: string, generation: string | undefined): Set<string> {
  const sessions = new Set<string>();
  for (const capability of deps.turnCapabilities()) {
    if (capability.kind === "browser" && capability.botId === botId && capability.threadId === threadId && capability.generation === generation && capability.browserSession) sessions.add(capability.browserSession);
  }
  const own = deps.ownBrowserSession(botId, threadId);
  if (own) sessions.add(own);
  return sessions;
}

export interface PurchaseRouteContext {
  method: string;
  path: string;
  res: ServerResponse;
  json: typeof sendJson;
  botId: string;
  threadId: string;
  readBody: () => Promise<unknown>;
  generation?: string;
  active?: () => boolean;
}

const words = (text: string) => text.toLocaleLowerCase().replace(/[\s"'“”‘’.,!?¡¿]+/gu, " ").trim();

/** Security: "buy without asking" stands only on the person's own words: the quote must be in their latest message. */
export function personSaid(messages: readonly Message[], quote: unknown): boolean {
  if (typeof quote !== "string" || words(quote).length < MIN_QUOTE) return false;
  const latest = messages.findLast((message) => message.role === "user" && !message.peerAsk && !message.reaction && typeof message.text === "string");
  return Boolean(latest?.text && words(latest.text).includes(words(quote)));
}

export function createPurchaseRoutes(deps: PurchaseRouteDeps) {
  return async (ctx: PurchaseRouteContext): Promise<typeof PASS | void> => {
    if (ctx.method !== "POST" || ctx.path !== CONFIRM_PURCHASE_PATH) return PASS;
    const body = await ctx.readBody().catch(() => null) as Record<string, unknown> | null;
    const bot = deps.bot(ctx.botId);
    if (!bot) return void ctx.json(ctx.res, 404, { error: "no such bot" });
    if (!body || typeof body !== "object") return void ctx.json(ctx.res, 400, { error: "Send {summary, without_asking?, quote?}." });
    const parsed = parsePurchaseSummary(body.summary);
    if (!parsed.ok) return void ctx.json(ctx.res, 400, { error: parsed.error });
    const messages = deps.messagesFor(ctx.threadId);
    if (body.without_asking === true && !personSaid(messages, body.quote)) {
      return void ctx.json(ctx.res, 400, { error: "quote: copy the person's own words from their latest message that say to buy without asking. If they did not say so, call confirm_purchase without without_asking so they can confirm." });
    }
    const recorded = body.without_asking === true;
    const answer = await deps.hold.confirmPurchase({ bot, threadId: ctx.threadId, summary: parsed.value, recorded, active: ctx.active ?? (() => true) });
    if (!answer.ok) return void ctx.json(ctx.res, 409, { error: answer.text });
    for (const session of turnBrowserSessions(deps, ctx.botId, ctx.threadId, ctx.generation)) purchaseGate.grant(session);
    computerPurchasePasses.grant(ctx.threadId);
    return void ctx.json(ctx.res, 200, {
      text: recorded
        ? "Recorded: the summary card is in the chat as the person's receipt. Take the final step now, once."
        : "The person confirmed this purchase. Take the final step now, once, then tell them it is done with the order number if the page shows one.",
    });
  };
}
