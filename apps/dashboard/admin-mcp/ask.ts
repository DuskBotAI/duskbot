import { spawn } from "node:child_process";
import { clean } from "./shape.ts";

export const ASK_MS = 120_000;
/** `lines` are what happens; `subject` names what it happens to, and may hold names people chose */
export interface Question { environment: string; what: string; subject: string; lines: readonly string[] }
export type Verdict = { said: "yes" | "no" } | { said: "nobody"; why: string };
/** puts a change to the person at the computer. the agent has no way to answer it */
export type AskPerson = (question: Question, signal?: AbortSignal) => Promise<Verdict>;

/** one line, so a name with line breaks in it can't pass for lines of ours */
const plain = (text: string, max: number) => { const line = clean(text).replace(/\s+/g, " ").trim(); return line.length > max ? `${line.slice(0, max)}…` : line; };
export function questionText({ environment, what, subject, lines }: Question): string {
  return [`An agent asks to change ${plain(environment, 80)}:`, plain(what, 80), "", ...lines.map(line => `- ${plain(line, 400)}`), "", `For: ${plain(subject, 400)}`].join("\n");
}

const DIALOG = `on run argv
  set answer to display dialog (item 1 of argv) with title "dusk bot admin" buttons {"Cancel", "Do it"} default button "Cancel" cancel button "Cancel" with icon caution giving up after ${ASK_MS / 1000}
  if gave up of answer then return "timed out"
  return button returned of answer
end run`;
export type RunDialog = (args: string[], signal?: AbortSignal) => Promise<{ code: number | null; stdout: string; stderr: string }>;
const osascript: RunDialog = (args, signal) => new Promise(resolve => {
  const child = spawn("/usr/bin/osascript", args, { stdio: ["ignore", "pipe", "pipe"], timeout: ASK_MS + 10_000, signal });
  let stdout = "", stderr = "";
  child.stdout.on("data", chunk => { stdout += chunk; });
  child.stderr.on("data", chunk => { stderr += chunk; });
  child.on("error", error => resolve({ code: null, stdout, stderr: error.message }));
  child.on("close", code => resolve({ code, stdout, stderr }));
});
/** a macOS dialog, Cancel by default. security: the text goes in as an argument of a fixed script, never as part of one, with no shell */
export function dialogPrompter(run: RunDialog = osascript, platform: string = process.platform): AskPerson {
  return async (question, signal) => {
    if (platform !== "darwin") return { said: "nobody", why: "this agent can't show a question, and this computer has no dialog to ask with" };
    const { code, stdout, stderr } = await run(["-e", DIALOG, questionText(question)], signal);
    if (code === 0) return { said: stdout.trim() === "Do it" ? "yes" : "no" };
    return /-128\b/.test(stderr) || signal?.aborted ? { said: "no" } : { said: "nobody", why: "the dialog could not be shown" };
  };
}

/** asks through the agent's own app, when it says it can (MCP elicitation) */
export function elicitPrompter(request: (method: string, params: unknown, timeoutMs: number, signal?: AbortSignal) => Promise<unknown>): AskPerson {
  return async (question, signal) => {
    try {
      const answer = await request("elicitation/create", { message: questionText(question), requestedSchema: { type: "object", properties: { approve: { type: "boolean", title: "Do it", description: "Yes, make this change", default: false } }, required: ["approve"] } }, ASK_MS, signal) as { action?: unknown; content?: { approve?: unknown } } | null;
      return { said: answer?.action === "accept" && answer.content?.approve === true ? "yes" : "no" };
    } catch (error) { return { said: "nobody", why: (error as Error).message }; }
  };
}
