import type { TakeResult } from "../control.ts";

/** Messages that never wait for a take their viewer started. */
const UNQUEUED = new Set(["takeControl", "resize", "frameCap", "wake"]);

/** A viewer's take while it runs: input the viewer sends meanwhile waits for it rather than being dropped. */
export class TakeQueue {
  #taking: Promise<TakeResult | null> | null = null;
  #droppedFor: Promise<TakeResult | null> | null = null;

  /** Runs the take; input that waits on it goes on whether it is granted or refused, and the usual checks then apply. */
  take<T extends TakeResult>(taking: Promise<T>): Promise<T> {
    const settled = taking.then((taken) => taken, () => null);
    this.#taking = settled;
    void settled.then(() => { if (this.#taking === settled) this.#taking = null; });
    return taking;
  }

  /** False when `message` must be dropped: it waited for a take that bot work ran before. `dropped` is called once per take.
   * True at once with no take running, so input keeps its order. */
  admit(message: Record<string, unknown>, dropped: () => void): true | Promise<boolean> {
    const taking = this.#taking;
    if (!taking || UNQUEUED.has(String(message.type))) return true;
    return this.#after(taking, message, dropped);
  }

  async #after(taking: Promise<TakeResult | null>, message: Record<string, unknown>, dropped: () => void): Promise<boolean> {
    const taken = await taking;
    // Security: input aimed before bot work ran never reaches a page that may have moved since; an address still opens.
    if (!taken?.waited || message.type === "navigate" || message.type === "tabNew") return true;
    if (this.#droppedFor !== taking) dropped();
    this.#droppedFor = taking;
    return false;
  }
}
