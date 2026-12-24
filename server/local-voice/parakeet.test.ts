import { describe, expect, it } from "vitest";
import { argmax, joinTokens, parseVocab, tdtGreedy } from "./parakeet.ts";

describe("Parakeet vocabulary", () => {
  it("reads token and id pairs, word starts included", () => {
    const vocab = parseVocab("<unk> 0\n▁Ol 1\ná 2\n▁mundo 3\n, 4\n<blk> 5\n");
    expect(vocab).toEqual(["<unk>", "▁Ol", "á", "▁mundo", ",", "<blk>"]);
  });

  it("joins word pieces into words and drops control tokens", () => {
    const vocab = parseVocab("<unk> 0\n▁Ol 1\ná 2\n, 3\n▁mundo 4\n<|endoftext|> 5\n<blk> 6\n");
    expect(joinTokens(vocab, [1, 2, 3, 4, 5, 0, 6])).toBe("Olá, mundo");
    expect(joinTokens(vocab, [])).toBe("");
  });
});

describe("greedy TDT decoding", () => {
  const vocabSize = 4;
  const blank = 3;
  // logits are the 4 token scores then 3 duration scores (0, 1, 2 frames)
  const logits = (token: number, duration: number) => {
    const out = new Float32Array(vocabSize + 3);
    out[token] = 1;
    out[vocabSize + duration] = 1;
    return out;
  };

  it("emits tokens, skips frames by the predicted duration and moves on after a blank", async () => {
    const script = new Map([[0, logits(1, 0)], [2, logits(2, 1)], [3, logits(blank, 0)]]);
    const seen: Array<[number, number]> = [];
    let calls = 0;
    const tokens = await tdtGreedy({
      frames: 4,
      vocabSize,
      blank,
      initial: 0,
      step: async (t, previous, state) => {
        seen.push([t, previous]);
        calls += 1;
        // frame 0 says token 1 with duration 0, then a blank with duration 2
        const out = t === 0 && calls > 1 ? logits(blank, 2) : script.get(t)!;
        return { logits: out, state: state + 1 };
      },
    });
    expect(tokens).toEqual([1, 2]);
    expect(seen).toEqual([[0, blank], [0, 1], [2, 1], [3, 2]]);
  });

  it("moves on after too many tokens in one frame", async () => {
    const tokens = await tdtGreedy({ frames: 2, vocabSize, blank, initial: null, maxPerFrame: 3, step: async () => ({ logits: logits(0, 0), state: null }) });
    expect(tokens).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("keeps the decoder state only when a token is emitted", async () => {
    const states: number[] = [];
    await tdtGreedy({
      frames: 3,
      vocabSize,
      blank,
      initial: 0,
      step: async (t, _previous, state) => {
        states.push(state);
        return { logits: t === 1 ? logits(2, 1) : logits(blank, 1), state: state + 10 };
      },
    });
    expect(states).toEqual([0, 0, 10]);
  });

  it("finds the best index within a slice", () => {
    expect(argmax(Float32Array.from([5, 1, 3, 9, 2]), 1, 3)).toBe(1);
    expect(argmax(Float32Array.from([5, 1, 3, 9, 2]))).toBe(3);
  });
});
