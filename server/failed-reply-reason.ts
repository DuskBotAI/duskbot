// what stopped a reply, in one word the app turns into plain words: read from the flags the driver set and the
// classifiers retries and account switching already use, so a failed row and the retry logic always agree.
import type { FailedReplyReason } from "../shared/failed-turn.ts";
import { plainCauseReason } from "../shared/failure-plan.ts";
import { engineFailureKind } from "./drivers/engine-errors.ts";
import { classifyError } from "./drivers/retry.ts";
import { isServerLine } from "./server-lines.ts";
import { failureOf, policyRefusalCode, type UsageReason } from "../shared/usage-signals.ts";

// the usage reasons the app has its own words for, beyond the ones above
const BY_USAGE: Partial<Record<UsageReason, FailedReplyReason>> = {
  model_not_found: "model_not_found", bad_request: "bad_request", context: "context", provider_down: "provider_down", cli_exit_early: "cli_exit", crashed: "cli_exit",
};

export function failedReplyReason(message: string, event: { setup?: boolean; claudeUpdate?: boolean; stalled?: boolean; limit?: string; limitResetsAt?: number; errorCode?: string; accountCheck?: unknown }): FailedReplyReason | undefined {
  if (event.claudeUpdate) return undefined;
  if (event.accountCheck) return "account_check";
  // Claude Code 2.1.295: a session it can no longer open, after dusk bot already rebuilt it once from the chat
  if (/\bNo conversation found with session ID\b/i.test(message)) return "session_lost";
  if (isServerLine("server.freeModel.noReply", message) || isServerLine("server.freeModel.limit", message)) return "no_ai";
  if (isServerLine("server.allowance.refused", message)) return "plan_limit";
  if (["server.noAi.admin", "server.noAi.nobodyHere", "server.noAi.member", "server.noAi.memberNoOwner"].some((key) => isServerLine(key as Parameters<typeof isServerLine>[0], message))) return "no_ai";
  const own = plainCauseReason(message);
  if (own) return own;
  // the provider's words may say "authorized" or "forbidden", but its code says policy
  if (policyRefusalCode(event.errorCode)) return "refused";
  const kind = engineFailureKind(message);
  const classified = classifyError({ text: message }).reason;
  const usage = failureOf(message, { code: event.errorCode }).reason;
  if (classified === "region_blocked") return "region_blocked";
  if (kind === "credits") return "credits";
  if (event.limit || event.limitResetsAt || kind === "usage_limit" || classified === "quota") return "usage_limit";
  // a cli that isn't installed is flagged for setup too, but signing in does not fix it
  if (usage === "cli_missing") return "cli_missing";
  if (event.setup || classified === "auth") return "signed_out";
  if (kind === "overloaded" || classified === "overloaded") return "overloaded";
  if (kind === "rate_limit" || classified === "rate_limited") return "rate_limit";
  if (event.stalled || classified === "timeout") return "timeout";
  return BY_USAGE[usage];
}
