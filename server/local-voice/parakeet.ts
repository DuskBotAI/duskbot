/** vocab.txt holds one "<token> <id>" per line; "▁" marks the start of a word. */
export function parseVocab(text: string): string[] {
  const vocab: string[] = [];
  for (const line of text.split("\n")) {
    const at = line.lastIndexOf(" ");
    if (at <= 0) continue;
    const id = Number(line.slice(at + 1));
    if (Number.isInteger(id) && id >= 0) vocab[id] = line.slice(0, at);
  }
  return vocab;
}

export function joinTokens(vocab: readonly string[], ids: readonly number[]): string {
  let text = "";
  for (const id of ids) {
    const token = vocab[id];
    // control tokens (<unk>, <pad>, <|endoftext|>, the blank) are never words
    if (token === undefined || /^<.*>$/.test(token)) continue;
    text += token.replaceAll("▁", " ");
  }
  return text.replace(/\s+/g, " ").trim();
}

export function argmax(values: Float32Array, from = 0, to = values.length): number {
  let best = from;
  for (let i = from + 1; i < to; i += 1) if (values[i]! > values[best]!) best = i;
  return best - from;
}

/** One decoder-and-joint step: the joint's logits (tokens then durations) for one encoder frame and the previous
 * token, plus the decoder state to keep if a token is emitted. */
export type TdtStep<State> = (frame: number, previous: number, state: State) => Promise<{ logits: Float32Array; state: State }>;

/** Greedy TDT decoding: at each frame take the best token and the best duration; a blank moves on at least one frame,
 * and a frame emits at most `maxPerFrame` tokens before moving on. */
export async function tdtGreedy<State>({ frames, vocabSize, blank, initial, step, maxPerFrame = 10 }: {
  frames: number;
  /** Token logits come first in the joint's output, durations after. */
  vocabSize: number;
  blank: number;
  initial: State;
  step: TdtStep<State>;
  maxPerFrame?: number;
}): Promise<number[]> {
  const tokens: number[] = [];
  let state = initial;
  let emitted = 0;
  for (let t = 0; t < frames;) {
    const out = await step(t, tokens.at(-1) ?? blank, state);
    const token = argmax(out.logits, 0, vocabSize);
    const duration = out.logits.length > vocabSize ? argmax(out.logits, vocabSize) : 0;
    if (token !== blank) {
      state = out.state;
      tokens.push(token);
      emitted += 1;
    }
    if (duration > 0) {
      t += duration;
      emitted = 0;
    } else if (token === blank || emitted >= maxPerFrame) {
      t += 1;
      emitted = 0;
    }
  }
  return tokens;
}
