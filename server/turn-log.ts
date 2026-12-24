// A turn's words are never logged, typed or spoken: only how long they are, so a stuck turn can still be traced by bot,
// size and shape without a customer's chat landing in a server log.

export interface TurnStartLog {
  botId: string;
  text: string;
  images: number;
  depth: number;
  card: boolean;
  spoken: boolean;
}

export function turnStartLogLine(turn: TurnStartLog): string {
  const text = turn.spoken ? "(spoken)" : `(${turn.text.length} chars)`;
  return `[dusk-turn] bot=${turn.botId} text=${text} images=${turn.images} depth=${turn.depth} card=${turn.card}`;
}
