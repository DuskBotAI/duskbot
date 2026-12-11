import { describe, expect, it } from "vitest";
import { failedReplyReason } from "./failed-reply-reason.ts";
import { serverLine } from "./server-lines.ts";

describe("failed reply reason", () => {
  it("reads the free backup's no-reply and free-limit lines as no AI connected", () => {
    expect(failedReplyReason(serverLine(undefined, "server.freeModel.noReply"), {})).toBe("no_ai");
    expect(failedReplyReason(serverLine(undefined, "server.freeModel.limit"), {})).toBe("no_ai");
    expect(failedReplyReason("API Error: 529 Overloaded", {})).toBe("overloaded");
  });

  it("names a missing model, a refused request, a long chat, an outage and an engine that quit", () => {
    expect(failedReplyReason("upstream HTTP 404: No endpoints found for deepseek/deepseek-r1:free.", {})).toBe("model_not_found");
    expect(failedReplyReason("upstream HTTP 400: Invalid 'messages[3].content' (invalid_request_error)", {})).toBe("bad_request");
    expect(failedReplyReason("upstream HTTP 400: This model's maximum context length is 131072 tokens.", {})).toBe("context");
    expect(failedReplyReason("upstream HTTP 500: Internal Server Error", {})).toBe("provider_down");
    expect(failedReplyReason("GitHub Copilot exited 1 before the prompt result", {})).toBe("cli_exit");
    expect(failedReplyReason("codex exited null (signal SIGKILL) before turn/completed", {})).toBe("cli_exit");
    expect(failedReplyReason("Codex ran out of room in the model's context window.", { errorCode: "contextWindowExceeded" })).toBe("context");
  });

  it("does not offer a sign-in for a cli that isn't installed", () => {
    expect(failedReplyReason("`copilot` isn't installed, or isn't on this app's PATH", { setup: true })).toBe("cli_missing");
    expect(failedReplyReason("OpenCode has no usable models. Add an OpenCode key in Settings → API keys.", { setup: true })).toBe("signed_out");
  });

  it("names a chat whose AI session is gone even after its rebuild, so the card offers a new chat", () => {
    expect(failedReplyReason("No conversation found with session ID: e8b9f01e-97e3-4be6-a55c-be988595628a", {})).toBe("session_lost");
  });

  it("reads a provider's usage-policy refusal by its code, whatever its words say about authorized access", () => {
    const said = "This request has been flagged for possible cybersecurity risk. Unauthorized security testing is not allowed; for authorized work, apply for trusted access.";
    expect(failedReplyReason(said, { errorCode: "cyberPolicy" })).toBe("refused");
    expect(failedReplyReason(said, { errorCode: "bioPolicy:http_400" })).toBe("refused");
    expect(failedReplyReason("OpenAI refused this request under its cybersecurity usage policy. Ask in another way, or switch this bot to another AI.", {})).not.toBe("signed_out");
  });

  it("reads a provider that serves no requests from the AI's region, however it says so", () => {
    expect(failedReplyReason("upstream HTTP 451: Dagon Inference is not available in your location. Business in the EU or UK? Email eu@example.invalid. (location_blocked)", {})).toBe("region_blocked");
    expect(failedReplyReason("upstream HTTP 403: Country, region, or territory not supported (unsupported_country_region_territory)", {})).toBe("region_blocked");
    expect(failedReplyReason("upstream HTTP 403: Forbidden", {})).toBe("signed_out");
  });

  it("reads Google's verify-your-account hold as a check only Google's page clears, never as signed out", () => {
    expect(failedReplyReason("Internal error: 403 Forbidden. Please verify your account in your browser to continue: https://accounts.google.com/x", {})).toBe("account_check");
    expect(failedReplyReason("Google needs you to verify this account before Antigravity can answer. Open Google's page, finish the steps, then try again.", { setup: true })).toBe("account_check");
  });

  it("leaves a failure it can't place to the app", () => {
    expect(failedReplyReason("something odd", {})).toBeUndefined();
  });
});
