/** What a tool the person stopped returns to the model, and the stopped row's output carries: the turn goes on. */
export const TOOL_CANCELLED = "Tool cancelled; an operation already dispatched may have taken effect. Verify its state before retrying or try another approach.";

/** A finished tool row the person stopped on its own, not a failure. */
export function isCancelledToolOutput(ok: boolean | undefined, output: string | undefined): boolean {
  return ok === false && output !== undefined && output.includes(TOOL_CANCELLED);
}
