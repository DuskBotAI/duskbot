import { withoutEchoedPrompt } from "../../../shared/failed-turn.ts";
import { redactSecretsInText } from "../../redact.ts";

/** ACP vendors put the actionable cause in error.data under a generic JSON-RPC message. Only known
 * text fields surface, redacted, never a response body or config dump. */
export function acpRpcError(value: any, method: string): Error {
  const message = typeof value?.message === "string" ? value.message : "ACP request failed";
  const data = value?.data;
  const detail = typeof data === "string" ? data
    : typeof data?.details === "string" ? data.details
    : typeof data?.message === "string" ? data.message
    : typeof data?.error?.message === "string" ? data.error.message
    : "";
  const context = [
    method,
    typeof data?.service === "string" ? `service: ${data.service}` : "",
    typeof data?.errorName === "string" ? data.errorName : "",
  ].filter(Boolean).join(", ");
  const diagnostic = `${detail && detail !== message ? `${message}: ${detail}` : message} (${context})`;
  const error = new Error(redactSecretsInText(withoutEchoedPrompt(diagnostic)).slice(0, 1500));
  return Object.assign(error, { code: value?.code, data,
    // -32603 is JSON-RPC's internal error; invalid params, unsupported methods and auth refusals keep the session.
    acpSessionFailure: value?.code === -32603,
  });
}

/** `error`, an ACP request's failure, under a message naming what was asked: still the same JSON-RPC failure, with its
 * code, data and whether it ends the session */
export function rewordedRpcError(error: unknown, message: string): Error {
  const { code, data, acpSessionFailure } = (error && typeof error === "object" ? error : {}) as { code?: unknown; data?: unknown; acpSessionFailure?: unknown };
  return Object.assign(new Error(message), {
    ...(code !== undefined ? { code } : {}), ...(data !== undefined ? { data } : {}), ...(acpSessionFailure === true ? { acpSessionFailure } : {}),
  });
}
