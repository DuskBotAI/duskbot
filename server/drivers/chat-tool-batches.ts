import { ASK_USER_TOOL, parseAskQuestions, type AskQuestion } from "../../shared/ask-question.ts";
import { repairToolArguments } from "../tool-argument-repair.ts";
import type { ChatToolCallView, ChatToolOperation, ChatToolSession } from "./chat-mcp-tools.ts";
import { ChatProtocolError, object, type ChatToolCall } from "./openai-chat-protocol.ts";

/** Hermes Agent's worker cap; Claude Code's is reported as 10. Each server's own queue takes more (16 for the harness proxies). */
export const MAX_PARALLEL_READS = 8;

export type PreparedCall = { args: Record<string, unknown> } & (
  { questions: AskQuestion[] } | { shown: ChatToolCallView; parallel: boolean; operation: ChatToolOperation }
);

interface BatchOptions<Result> {
  session: Pick<ChatToolSession, "parallel" | "view" | "preflight">;
  questionAllowed: boolean;
  signal: AbortSignal;
  full(): boolean;
  covered(grant?: string): boolean;
  execute(call: ChatToolCall, input: PreparedCall | Error): Promise<Result>;
}

async function prepare(call: ChatToolCall, { session, questionAllowed }: BatchOptions<unknown>): Promise<PreparedCall> {
  const { name, arguments: raw } = call.function;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch { throw new ChatProtocolError("tool arguments are not complete JSON", "tool_args_malformed"); }
  const args = object(typeof parsed === "string" ? repairToolArguments(undefined, parsed)?.args : parsed);
  if (!args) throw new ChatProtocolError("tool arguments must be a JSON object");
  if (name === ASK_USER_TOOL) {
    if (!questionAllowed) throw new Error("Tool selection excludes this tool");
    const questions = parseAskQuestions(args);
    if (!questions) throw new Error("The ask_user arguments are malformed: pass a JSON object with a questions array of one to six questions, each with a question string and at most twelve options carrying a label. Ask again with valid arguments.");
    return { args, questions };
  }
  const operation = await session.preflight(name, args);
  return { args, operation, shown: session.view(name, args), parallel: session.parallel(name, args) };
}

export async function* chatToolBatches<Result>(calls: readonly ChatToolCall[], options: BatchOptions<Result>): AsyncGenerator<Result[]> {
  options.signal.throwIfAborted();
  const prepared: { call: ChatToolCall; input: PreparedCall | Error }[] = [];
  for (const call of calls) {
    options.signal.throwIfAborted();
    try { prepared.push({ call, input: await prepare(call, options) }); }
    catch (error) { prepared.push({ call, input: error instanceof Error ? error : new Error(String(error)) }); }
  }
  // A provider may stream one complete write before the next call is cut off. No approval or effect before the whole reply validates.
  if (prepared.some(({ input }) => input instanceof Error)) {
    const held = new Error("No calls in this batch ran. Fix the invalid call and request the batch again.");
    for (const item of prepared) if (!(item.input instanceof Error)) item.input = held;
  }
  const parallelRead = ({ input }: typeof prepared[number]): boolean =>
    !(input instanceof Error) && "shown" in input && input.parallel && (options.full() || !input.shown.ask || options.covered(input.shown.grant));
  for (let index = 0; index < prepared.length;) {
    options.signal.throwIfAborted();
    const batch = [prepared[index++]!];
    if (parallelRead(batch[0]!)) {
      while (batch.length < MAX_PARALLEL_READS && index < prepared.length && parallelRead(prepared[index]!)) {
        batch.push(prepared[index++]!);
      }
    }
    yield await Promise.all(batch.map(({ call, input }) => options.execute(call, input)));
  }
}
