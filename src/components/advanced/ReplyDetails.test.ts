import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TurnDigest } from "../../../shared/digest";
import { ReplyDetails } from "./ReplyDetails";

const digest = { turnId: "t", botId: "b", threadId: "th", at: 1, durationMs: 14_000, firstReplyMs: 1_200, model: "claude-sonnet-5",
  usage: { input: 11_000, output: 1_400, costUsd: 0.034 }, tools: [], memory: [], reply: "", hookCoverage: "none" } as TurnDigest;
const parts = (props: Partial<Parameters<typeof ReplyDetails>[0]>) => [...renderToStaticMarkup(createElement(ReplyDetails,
  { digest, model: false, usage: false, timing: false, modelLabel: () => "Claude Sonnet 5", ...props })).matchAll(/<span>([^<]+)<\/span>/g)].map((match) => match[1]);

describe("ReplyDetails", () => {
  it("shows each piece only while its switch is on", () => {
    expect(parts({})).toEqual([]);
    expect(parts({ model: true })).toEqual(["Claude Sonnet 5"]);
    expect(parts({ usage: true })).toEqual(["12K tokens", "$0.03"]);
    expect(parts({ timing: true })).toEqual(["First words in 1.2s", "14s in all"]);
  });

  it("leaves out what the turn did not report, never a zero", () => {
    expect(parts({ digest: { ...digest, model: undefined, usage: undefined, firstReplyMs: undefined }, model: true, usage: true, timing: true })).toEqual(["14s in all"]);
    expect(parts({ digest: { ...digest, usage: { input: 10, output: 5, costUsd: null } }, usage: true })).toEqual(["15 tokens"]);
  });
});
