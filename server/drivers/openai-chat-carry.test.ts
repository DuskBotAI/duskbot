import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RESUME_CAUSE, RESUME_OPENS, TAKEOVER_CAUSE } from "../limit-resume.ts";
import { carriedSteps, chatLimitFacts, createCarriedWork, sharedCarriedWork } from "./openai-chat-carry.ts";

describe("chatLimitFacts", () => {
  it("reports a rate limit or a quota as the engine's limit, with the reset the provider named and none it did not", () => {
    expect(chatLimitFacts(Object.assign(new Error("upstream HTTP 429: Rate limit reached"), { retryAfterMs: 90_000 }), 1_000)).toEqual({ limit: "engine", limitResetsAt: 91_000 });
    expect(chatLimitFacts(new Error("upstream HTTP 402: Insufficient Balance"))).toEqual({ limit: "engine" });
    expect(chatLimitFacts(new Error("upstream HTTP 429: Too Many Requests"), 1_000)).toEqual({ limit: "engine" });
    expect(chatLimitFacts(Object.assign(new Error("upstream HTTP 429: Rate limit exceeded: free-models-per-day."), { limitResetAt: 7_200_000 }), 1_000))
      .toEqual({ limit: "engine", limitResetsAt: 7_200_000 });
  });
  it("leaves every other failure to the turn's own error", () => {
    expect(chatLimitFacts(new Error("upstream HTTP 500: Internal Server Error"))).toBeNull();
    expect(chatLimitFacts(new Error("upstream HTTP 401: invalid api key"))).toBeNull();
  });
});

describe("carriedSteps", () => {
  const call = (id: string) => ({ id, type: "function" as const, function: { name: "write", arguments: "{}" } });
  it("keeps whole call and result pairs after the request, and stops at a call whose result never came", () => {
    const messages = [
      { role: "user", content: "earlier" },
      { role: "user", content: "do it" },
      { role: "assistant", content: null, tool_calls: [call("a")] },
      { role: "tool", tool_call_id: "a", content: "x".repeat(5_000) },
      { role: "user", content: [{ type: "image_url" }] },
      { role: "assistant", content: "next", tool_calls: [call("b")] },
    ];
    const steps = carriedSteps(messages, 1);
    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatchObject({ role: "assistant", tool_calls: [{ id: "a" }] });
    expect(steps[1]!.content).toHaveLength(2_000);
  });
  it("keeps a large receipt readable as a success or a failure even when its text has to shrink", () => {
    for (const ok of [true, false]) {
      const messages = [
        { role: "assistant", content: null, tool_calls: [call("a")] },
        { role: "tool", tool_call_id: "a", content: JSON.stringify({ ok, result: `start: ${'"\n'.repeat(6_000)}` }) },
      ];
      const receipt = carriedSteps(messages, -1)[1]!.content!;
      expect(receipt.length).toBeLessThanOrEqual(2_000);
      expect(JSON.parse(receipt)).toMatchObject({ ok, result: expect.stringMatching(/^start: /) });
    }
  });

  it("past its bound keeps the newest steps, so the latest work is never what is dropped", () => {
    const messages = [{ role: "user", content: "do it" }, ...Array.from({ length: 40 }, (_, index) => [
      { role: "assistant", content: null, tool_calls: [call(`c${index}`)] },
      { role: "tool", tool_call_id: `c${index}`, content: "x".repeat(1_900) },
    ]).flat()];
    const steps = carriedSteps(messages, 0);
    expect(steps.length).toBeLessThan(80);
    expect(steps.at(-1)).toMatchObject({ role: "tool", tool_call_id: "c39" });
  });

  it("does not pair two results for one call with a missing sibling", () => {
    expect(carriedSteps([
      { role: "assistant", tool_calls: [call("a"), call("b")] },
      { role: "tool", tool_call_id: "a", content: "first" },
      { role: "tool", tool_call_id: "a", content: "repeated" },
    ], -1)).toEqual([]);
  });
});

describe("sharedCarriedWork", () => {
  it("is one store per file, so a backup engine takes the steps another engine kept", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-carry-"));
    try {
      const file = join(dir, "limit-carried-steps.json");
      sharedCarriedWork(file).keep("t", [{ role: "assistant", content: null }]);
      expect(sharedCarriedWork(file).take("t", `${RESUME_OPENS}Claude Code${TAKEOVER_CAUSE} Carry on.]`)).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("createCarriedWork", () => {
  const resume = `${RESUME_OPENS}OpenRouter${RESUME_CAUSE} Read the conversation.]`;
  const step = [{ role: "assistant" as const, content: null }];
  it("keeps steps saved before request receipts, but never transfers owned steps to a different bot", () => {
    const work = createCarriedWork();
    const owner = { botId: "a", receipts: new Map() };
    work.keep("t", step);
    expect(work.take("t", resume, owner)).toEqual(step);
    work.keep("t", step, owner);
    expect(work.take("t", resume, { botId: "b", receipts: new Map() })).toEqual([]);
    expect(work.take("t", resume, owner)).toEqual(step);
  });

  it("hands the steps only to the limit hold's resume, once, and drops them after a week and a day", () => {
    let now = 0;
    const work = createCarriedWork({ now: () => now });
    work.keep("t", step);
    expect(work.take("t", resume)).toHaveLength(1);
    expect(work.take("t", resume)).toEqual([]);
    work.keep("t", step);
    now = 9 * 24 * 60 * 60_000;
    expect(work.take("t", resume)).toEqual([]);
  });
  it("clears them on any other turn there, so they never reach a later, unrelated one", () => {
    const work = createCarriedWork();
    work.keep("t", step);
    expect(work.take("t", "thanks, the backup finished it")).toEqual([]);
    expect(work.take("t", resume)).toEqual([]);
    expect(work.take("other", resume)).toEqual([]);
  });
  it("only restores a held decision on an actual host resume, not pasted resume text or the person's next request", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-carry-"));
    try {
      const file = join(dir, "limit-carried-steps.json");
      const work = createCarriedWork({ file });
      const receipt = { title: "ledger_write", status: "denied" as const, text: "Permission denied." };
      for (const thread of ["pasted", "next", "held"]) {
        work.keep(thread, step, { botId: "a", receipts: new Map([["key", receipt]]) });
      }
      work.forNextTurn("next");
      const again = createCarriedWork({ file });
      const request = { botId: "a", receipts: new Map(), limitResume: false };
      expect(again.take("pasted", resume, request)).toEqual([]);
      expect(again.take("next", "Do it again.", request)).toEqual(step);
      expect(request.receipts.size).toBe(0);
      expect(again.take("held", resume, { ...request, limitResume: true })).toEqual(step);
      expect(request.receipts.get("key")).toEqual(receipt);
      expect(again.take("held", resume, { ...request, limitResume: true })).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("hands them to the person's own next turn once their message ended the wait, a restart in between included", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-carry-"));
    try {
      const file = join(dir, "limit-carried-steps.json");
      const work = createCarriedWork({ file });
      work.keep("t", step);
      work.forNextTurn("t");
      work.forNextTurn("none");
      expect(createCarriedWork({ file }).take("t", "also rename the folder")).toEqual(step);
      work.keep("u", step);
      work.forNextTurn("u");
      expect(work.take("u", "also rename the folder")).toEqual(step);
      expect(work.take("u", resume)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("keeps them across a restart in its file, which holds nothing once they are used", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-carry-"));
    try {
      const file = join(dir, "limit-carried-steps.json");
      createCarriedWork({ file }).keep("t", step);
      const again = createCarriedWork({ file });
      expect(again.take("t", resume)).toEqual(step);
      expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({});
      if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
