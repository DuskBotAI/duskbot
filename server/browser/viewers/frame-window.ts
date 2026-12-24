/** How many frames a view may have on the way at once: enough to cover its round trip at the screencast's rate, and no
 * more once frames start to queue on its link. */
export const FRAME_WINDOW = {
  /** Always allowed, as the client's acknowledgements always held it. */
  min: 2,
  max: 8,
  /** Queueing on the link tolerated past the round trip before the view waits for an acknowledgement. */
  slackMs: 60,
  /** The round trip is the fastest acknowledgement seen this recently, so a link that got slower is learned again. */
  rttWindowMs: 5_000,
} as const;

/**
 * The frames sent to one view and not yet acknowledged. A frame may go while the oldest one on the way is younger than
 * the view's round trip plus a little: a far viewer keeps the screencast's full rate instead of one frame pair per round
 * trip, and a link that falls behind (acknowledgements arriving later than the round trip) stops getting more until it
 * catches up, so frames never pile up stale in its buffers.
 */
export class FrameWindow {
  readonly #now: () => number;
  readonly #sent: number[] = [];
  #samples: Array<{ at: number; rtt: number }> = [];

  constructor(now: () => number = () => performance.now()) {
    this.#now = now;
  }

  get unacknowledged(): number {
    return this.#sent.length;
  }

  /** The fastest acknowledgement lately, in ms; null before the first. */
  rtt(): number | null {
    const since = this.#now() - FRAME_WINDOW.rttWindowMs;
    if (this.#samples.length > 1 && this.#samples[0]!.at < since) this.#samples = this.#samples.filter((sample, index, all) => sample.at >= since || index === all.length - 1);
    return this.#samples.length ? Math.min(...this.#samples.map((sample) => sample.rtt)) : null;
  }

  sent(): void {
    this.#sent.push(this.#now());
  }

  /** The client acknowledged the oldest frame on the way. */
  acked(): void {
    const sentAt = this.#sent.shift();
    if (sentAt === undefined) return;
    const at = this.#now();
    this.#samples.push({ at, rtt: at - sentAt });
    if (this.#samples.length > 256) this.#samples.shift();
  }

  canSend(): boolean {
    const count = this.#sent.length;
    if (count < FRAME_WINDOW.min) return true;
    if (count >= FRAME_WINDOW.max) return false;
    const rtt = this.rtt();
    return rtt !== null && this.#now() - this.#sent[0]! < rtt + FRAME_WINDOW.slackMs;
  }

  clear(): void {
    this.#sent.length = 0;
  }
}
