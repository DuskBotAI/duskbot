import type { RoutineRunTrigger } from "../../shared/routines.ts";
import type { WireMessage } from "../../shared/wire.ts";
import { directTurnKind, type TurnKind } from "../agents-turn.ts";
import type { ChatReceipts } from "../contracts.ts";
import { requestWorkOrigin, type WorkOrigin } from "../peer-provenance.ts";

interface RequestOwner {
  generation: string;
  messageId?: string;
  generations: Set<string>;
  turnId: string | null;
  stopped?: boolean;
  automation?: RoutineRunTrigger;
  origin?: WorkOrigin;
  personLine?: true;
  kind: TurnKind;
  gmailDrafts?: Set<string>;
  chatReceipts: ChatReceipts;
}

type RequestLine = Pick<WireMessage, "id" | "role" | "kind" | "text" | "peerAsk" | "relayed" | "aside" | "via">;
type RequestOptions = Parameters<typeof directTurnKind>[0] & {
  automationSource?: RoutineRunTrigger;
  requestMessageId?: string;
  excludeMessageIds?: string[];
  origin?: WorkOrigin;
  coordination?: { id: string };
  goalRunId?: string;
  automaticRecoveryAttempted?: boolean;
};

export function createRequestOwners(deps: {
  settlePrevious(threadId: string, incoming: ReadonlySet<string>): void;
  draftsForNode(id: string): Set<string> | undefined;
}) {
  const latest = new Map<string, RequestOwner>();
  const assignments = new Map<string, ChatReceipts>();

  function assignment(id: string, initial?: ChatReceipts): ChatReceipts {
    const receipts = assignments.get(id) ?? initial ?? new Map();
    assignments.set(id, receipts);
    return receipts;
  }

  function begin(threadId: string, generation: string, line: RequestLine, opts: RequestOptions = {}, personLine: boolean, guest: boolean) {
    let messageId = opts.cardContinuation ? opts.requestMessageId : line.id;
    const previous = latest.get(threadId);
    if (previous && previous.messageId !== messageId) {
      deps.settlePrevious(threadId, new Set([line.id, ...(opts.excludeMessageIds ?? [])]));
    }
    const generations = messageId && previous?.messageId === messageId ? previous.generations : new Set<string>();
    if (generations.size >= 500) { generations.clear(); messageId = undefined; }
    generations.add(generation);

    // A stored line cannot prove who started a continuation.
    const continuation = Boolean(opts.cardContinuation || opts.computerSelectionContinuation);
    const resumed = previous && !previous.stopped && (messageId ? previous.messageId === messageId : opts.cardContinuation)
      ? previous : undefined;
    const origin = requestWorkOrigin({ trigger: opts.automationSource, guest, handed: opts.origin, continued: resumed?.origin,
      line: !continuation && messageId === line.id ? line : undefined });
    const carry = (continuation && !opts.goalRunId) || opts.automaticRecoveryAttempted;
    const owner = {
      generation, messageId, generations, turnId: null, origin,
      kind: directTurnKind({ ...opts, peerAsk: opts.peerAsk ?? line.peerAsk }),
      ...(opts.automationSource ? { automation: opts.automationSource } : {}),
      ...(personLine || (resumed?.origin && resumed.personLine) ? { personLine: true } : {}),
      gmailDrafts: opts.coordination ? deps.draftsForNode(opts.coordination.id) :
        (continuation && resumed?.gmailDrafts) || new Set<string>(),
      chatReceipts: opts.coordination ? assignment(opts.coordination.id) :
        (carry && resumed?.chatReceipts) || new Map(),
    } satisfies RequestOwner;
    latest.set(threadId, owner);
    return owner;
  }

  return {
    get: (threadId: string) => latest.get(threadId),
    delete: (threadId: string) => latest.delete(threadId),
    begin, assignment,
    assignmentEnded: (id: string) => assignments.delete(id),
  };
}
