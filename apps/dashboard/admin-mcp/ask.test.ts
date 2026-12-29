import { describe, expect, it } from "vitest";
import { dialogPrompter, questionText, type AskPerson, type Question, type RunDialog } from "./ask.ts";
import { connect } from "./server.ts";

const NASTY = `x" & (do shell script "touch /tmp/owned") & "\n\nNothing will happen.\u202e \\" $(id) \`id\``;
const question: Question = { environment: "production (https://dusk.bot)", what: "Cloud change: delete", subject: `cloud c1, "${NASTY}"`, lines: ["The machine and its disk are deleted.", "It can't be undone."] };
const never: AskPerson = async () => { throw new Error("the dialog must not be used"); };

describe("the macOS dialog", () => {
  const ran: string[][] = [];
  const answering = (answer: Awaited<ReturnType<RunDialog>>) => dialogPrompter(async args => { ran.push(args); return answer; }, "darwin");
  it("shows exactly what happens, and passes people's words as an argument of a fixed script", async () => {
    expect(await answering({ code: 0, stdout: "Do it\n", stderr: "" })(question)).toEqual({ said: "yes" });
    expect(await answering({ code: 0, stdout: "", stderr: "" })({ ...question, subject: "other" })).toEqual({ said: "no" });
    const [first, second] = ran as [string[], string[]];
    expect(first.slice(0, 2)).toEqual(second.slice(0, 2));
    expect(first[1]).toContain('default button "Cancel"');
    expect(first[1]).toContain("giving up after 120");
    expect(first).toHaveLength(3);
    const lines = first[2]!.split("\n");
    expect(lines).toEqual(["An agent asks to change production (https://dusk.bot):", "Cloud change: delete", "", "- The machine and its disk are deleted.", "- It can't be undone.", "", expect.stringMatching(/^For: cloud c1, /)]);
    expect(first[2]).not.toContain("\u202e");
  });
  it("takes Cancel, a timeout and a failure as anything but yes", async () => {
    expect(await answering({ code: 1, stdout: "", stderr: "execution error: User canceled. (-128)" })(question)).toEqual({ said: "no" });
    expect(await answering({ code: 0, stdout: "timed out\n", stderr: "" })(question)).toEqual({ said: "no" });
    expect(await answering({ code: 1, stdout: "", stderr: "No user interaction allowed. (-1713)" })(question)).toMatchObject({ said: "nobody" });
    expect(await dialogPrompter(async () => { throw new Error("not here"); }, "linux")(question)).toMatchObject({ said: "nobody" });
  });
});

describe("asking through the agent's app", () => {
  function session(capabilities: unknown, dialog: AskPerson = never) {
    const sent: Array<Record<string, any>> = [];
    let verdict: unknown;
    const connection = connect({ version: "1", dialog, write: line => { sent.push(JSON.parse(line)); }, tools: ask => async (_name, _args, signal) => { verdict = await ask(question, signal); return { content: [{ type: "text", text: "done" }] }; } });
    const say = (message: Record<string, unknown>) => connection.receive(JSON.stringify({ jsonrpc: "2.0", ...message }));
    return { sent, say, connection, verdict: () => verdict, start: async () => { await say({ id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities } }); const done = say({ id: 2, method: "tools/call", params: { name: "x" } }); await Promise.resolve(); return done; } };
  }
  const answers: Array<[string, Record<string, unknown>, string]> = [["accepted with the box ticked", { result: { action: "accept", content: { approve: true } } }, "yes"], ["accepted without it", { result: { action: "accept", content: { approve: false } } }, "no"],
    ["accepted with nothing", { result: { action: "accept" } }, "no"], ["declined", { result: { action: "decline" } }, "no"], ["cancelled", { result: { action: "cancel" } }, "no"], ["an error", { error: { code: -32601, message: "no" } }, "nobody"]];
  it.each(answers)("%s", async (_name, answer, said) => {
    const one = session({ elicitation: {} }), done = one.start();
    await expect.poll(() => one.sent.find(line => line.method === "elicitation/create")).toBeTruthy();
    const asked = one.sent.find(line => line.method === "elicitation/create")!;
    expect(asked.params.message).toBe(questionText(question));
    await one.say({ id: asked.id, ...answer });
    await done;
    expect(one.verdict()).toMatchObject({ said });
  });
  it("uses the dialog for an app that can't, or only opens links", async () => {
    for (const capabilities of [{}, { elicitation: { url: {} } }]) {
      const one = session(capabilities, async () => ({ said: "no" }));
      await one.start();
      expect(one.verdict()).toEqual({ said: "no" });
      expect(one.sent.some(line => line.method === "elicitation/create")).toBe(false);
    }
  });
  it("lets go of the question when the call is cancelled or the agent hangs up", async () => {
    for (const leave of [(one: ReturnType<typeof session>) => one.say({ method: "notifications/cancelled", params: { requestId: 2 } }), (one: ReturnType<typeof session>) => one.connection.close()]) {
      const one = session({ elicitation: { form: {} } }), done = one.start();
      await expect.poll(() => one.sent.some(line => line.method === "elicitation/create")).toBe(true);
      await leave(one);
      await done;
      expect(one.verdict()).toMatchObject({ said: "nobody" });
    }
  });
});
