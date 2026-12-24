// What a conversation waits on the person for: the one reading behind the sidebar's Waiting, the inbox, the phone's
// Updates, what a "done" notification may say and what other bots are told.
import { liveCardKind } from "./live-approval.ts";
import { signInWaits } from "./sign-in-request.ts";
import type { WireMessage } from "./wire.ts";

export type PersonWaitKind = "approval" | "question" | "review" | "password" | "sign-in" | "connect";

export interface PersonWait {
  kind: PersonWaitKind;
  messageId: string;
  at: number;
  /** The person's words for what is needed: a question, a proposal's title, a key's name, a site or an app. */
  label: string;
  /** In a room, the bot that asked. */
  botId?: string;
  tool?: string;
}

/** The offer to connect an app that older Clouds' first hour posted is the product suggesting something; no work waits on it. */
export const FIRST_HOUR_OFFER_KEY = "first-hour-";

type WaitRow = Pick<WireMessage, "id" | "at" | "kind" | "card" | "secret" | "signIn" | "connector" | "from" | "inbox">
  & Partial<Pick<WireMessage, "role" | "peerAsk" | "aside" | "webhookPost" | "relayed" | "via" | "replyToId">>;

/** A line the person wrote themselves in this conversation, not one answering the card `replyToId` names: what they write
 * moves the conversation on past the cards above it. */
export const movesPastCards = (row: WaitRow, cardIds: ReadonlySet<string>): boolean => row.role === "user" && !row.peerAsk && !row.aside
  && !row.webhookPost && !row.relayed && row.via !== "api" && !(row.replyToId && cardIds.has(row.replyToId));

/** A sign-in, password, connection or review the person wrote past stays answerable on its card but waits on nobody: the
 * conversation went on without it. A question or approval its turn still runs on keeps waiting. */
const LEFT_BEHIND: ReadonlySet<PersonWaitKind> = new Set(["review", "password", "sign-in", "connect"]);
const CARD_KINDS: ReadonlySet<WaitRow["kind"]> = new Set(["secret", "signin", "connector", "options"]);

/** What this row waits on the person for, or null: anything superseded, cancelled, declined, stopped, answered or expired
 * waits on nobody. */
export function personWait(row: WaitRow): PersonWait | null {
  const own = { messageId: row.id, at: row.at, ...(row.from?.botId ? { botId: row.from.botId } : {}) };
  const { secret, signIn, connector, card } = row;
  if (row.kind === "secret") {
    if (!secret || secret.provided || secret.dismissed || secret.superseded || secret.resumed || secret.stopped) return null;
    return { ...own, kind: "password", label: secret.label };
  }
  if (row.kind === "signin") {
    if (!signIn || !signInWaits(signIn) || signIn.resumed || signIn.stopped) return null;
    return { ...own, kind: "sign-in", label: signIn.site };
  }
  if (row.kind === "connector") {
    if (!connector || connector.status === "connected" || connector.dismissed || connector.superseded || connector.resumed || connector.stopped) return null;
    return connector.resumeKey.startsWith(FIRST_HOUR_OFFER_KEY) ? null : { ...own, kind: "connect", label: connector.label };
  }
  if (row.kind !== "options" || row.inbox || card?.quotaSwitch || card?.teamMemoryRequest || card?.autoApplied) return null;
  const kind = liveCardKind(card);
  if (!kind) return null;
  return { ...own, kind, label: card?.subtitle || card?.title || "", ...(card?.tool ? { tool: card.tool } : {}) };
}

function newestWait(path: readonly WaitRow[], counts: (wait: PersonWait) => boolean): PersonWait | undefined {
  const cardIds = new Set(path.flatMap((row) => (CARD_KINDS.has(row.kind) ? [row.id] : [])));
  let spoken = false;
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const row = path[index]!;
    if (movesPastCards(row, cardIds)) { spoken = true; continue; }
    const wait = personWait(row);
    if (wait && counts(wait) && !(spoken && LEFT_BEHIND.has(wait.kind))) return wait;
  }
  return undefined;
}

/** The newest thing this conversation's visible branch waits on the person for. */
export function openPersonWait(path: readonly WaitRow[]): PersonWait | undefined {
  return newestWait(path, () => true);
}

/** An approval lives and ends with the running turn it paused; every other card still waits once its turn has ended. */
export const outlivesTurn = (wait: Pick<PersonWait, "kind">): boolean => wait.kind !== "approval";

/** The newest wait still open once no turn is running, so the conversation rests on the person. */
export function restingOnPerson(path: readonly WaitRow[]): PersonWait | undefined {
  return newestWait(path, outlivesTurn);
}
