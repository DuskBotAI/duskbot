import { canReach, reachRefusal, resolveTeammate, type RosterMember } from "./peer-roster.ts";

// Reading another bot's chats and rooms, read-only, for context: on unless the person turned "Can read other bots' chats"
// off, only on the person's own message in their one-on-one chat with it. Security: never on a Team Cloud, where other people's chats
// share a bot, and on a dusk cloud never a chat a guest drove. The reader never posts there: it gets the words, labelled
// as another bot's.

export interface CrossReadTurn {
  owned: boolean;
  room: boolean;
  guest: boolean;
  depth: number;
  handedOff: boolean;
  routineRun: boolean;
  outsideDriven: boolean;
  personStarted: boolean;
}

export const CROSS_READ_REFUSALS = {
  off: "The person turned reading other bots' chats off for you (\"Can read other bots' chats\" in your settings). Ask that bot with coordinate_bots consult true.",
  cloud: "Other bots' chats can't be read on a Team Cloud, where they hold other people's conversations. Ask that bot with coordinate_bots consult true.",
  turn: "Another bot's chats are read only for the person's own message in their one-on-one chat with you, never from a routine, a room, an outside event or work another bot handed you.",
  self: "That is you: leave bot out to search your own conversations.",
} as const;

export function crossReadRefusal(input: { enabled: boolean; team: boolean; turn: CrossReadTurn; self: boolean }): string | null {
  if (input.self) return CROSS_READ_REFUSALS.self;
  if (!input.enabled) return CROSS_READ_REFUSALS.off;
  if (input.team) return CROSS_READ_REFUSALS.cloud;
  const { turn } = input;
  if (!turn.owned || turn.room || turn.guest || turn.depth > 0 || turn.handedOff || turn.routineRun || turn.outsideDriven || !turn.personStarted) return CROSS_READ_REFUSALS.turn;
  return null;
}

/** The other bot's own one-on-one chats and threads, and a room of it only when `roomReadable` says the reader shares
 * that room's audience: security, a room's members and people are not always the reader's. */
export function crossReadThreads(ownThreads: readonly string[], roomThreads: ReadonlySet<string>, readable: (threadId: string) => boolean = () => true,
  roomReadable: (threadId: string) => boolean = () => false): string[] {
  return ownThreads.filter((id) => readable(id) && (!roomThreads.has(id) || roomReadable(id)));
}

/** A room the reader may read through another member: every member is the reader or a bot it can reach. */
export function roomSharedWith<T extends RosterMember>(from: T, room: { memberIds: readonly string[] } | undefined, bot: (id: string) => T | undefined): boolean {
  return Boolean(room?.memberIds.length) && room!.memberIds.every((id) => {
    if (id === from.id) return true;
    const member = bot(id);
    return member !== undefined && canReach(from, member);
  });
}

/** The bot a session_search `bot` names, with the chats this turn may read of it; null when it names none. */
export function crossReadTarget<T extends RosterMember & { readsOtherChats?: boolean }>(raw: string | null, from: T, deps: {
  bots: readonly T[]; bot(id: string): T | undefined; team: boolean; turn: CrossReadTurn;
  /** A chat this reader may see: on a dusk cloud, not one a guest drove. */
  readable?(threadId: string): boolean;
  threads(bot: T): { ownThreads: string[]; roomByThread: ReadonlyMap<string, { memberIds: readonly string[] }> };
}): { bot: T; threads: string[] } | { status: number; error: string } | null {
  const wanted = raw?.trim();
  if (!wanted) return null;
  const found = resolveTeammate(deps.bots, from, wanted), target = "id" in found ? deps.bot(found.id) : undefined;
  const refusal = crossReadRefusal({ enabled: from.readsOtherChats !== false, team: deps.team, self: target?.id === from.id || wanted === from.id || wanted.replace(/^@/, "").toLowerCase() === from.name.toLowerCase(), turn: deps.turn });
  if (refusal) return { status: 403, error: refusal };
  if (!target) return { status: 404, error: "error" in found ? found.error : "no such bot" };
  if (!canReach(from, target)) return { status: 403, error: reachRefusal(from, target) ?? "that bot cannot be reached" };
  const recall = deps.threads(target);
  return { bot: target, threads: crossReadThreads(recall.ownThreads, new Set(recall.roomByThread.keys()), deps.readable, (id) => roomSharedWith(from, recall.roomByThread.get(id), deps.bot)) };
}
