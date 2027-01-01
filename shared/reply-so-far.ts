import type { RuntimeEvent } from "./runtime-events.ts";

/** Written as a stream opens, once per turn still running and before any replayed frame: the reply text streamed so far
 * as of the stream's cursor, which takes the place of the live bubble (the deltas that follow append to it as usual),
 * and the newest events that set the turn's status line, oldest first. Carries no `id`, so no cursor moves. */
export type ReplySoFarFrame = {
  kind: "reply.sofar";
  threadId: string;
  turnId?: string;
  text: string;
  status: RuntimeEvent[];
};
