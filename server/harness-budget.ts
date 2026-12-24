/** How long the agent's stdio proxy waits for the harness to answer one browser, computer or data call. */
export const HARNESS_PROXY_TIMEOUT_MS = 130_000;
/** An engine's own limit on one computer call, above the proxy's so the proxy's answer always arrives. */
export const COMPUTER_TOOL_TIMEOUT_SECONDS = HARNESS_PROXY_TIMEOUT_MS / 1_000 + 10;
/** Everything the harness does for one call fits in this, so its answer reaches the proxy before the proxy gives up. */
export const HARNESS_CALL_BUDGET_MS = 120_000;

/** One phone send: the send hold waiting on the person (OUTBOUND_HOLD_MS, 9 min) + the send's phone job
 * (PHONE_SEND_TIMEOUT_MS, 120 s) + the phone's reconnect window (PHONE_RECONNECT_WAIT_MS, 15 s) + a 30 s margin = 705 s. */
export const PHONE_SEND_BUDGET_MS = 9 * 60_000 + 120_000 + 15_000 + 30_000;
/** One Mac call allowed at the last moment: its card's wait (MAC_ASK_WAIT_MS, 5 min) + the longest Mac job, which only starts
 * once allowed (macJobTimeoutMs: a 600 s command plus 30 s) + a 20 s margin = 950 s. */
export const MAC_CALL_BUDGET_MS = 5 * 60_000 + 630_000 + 20_000;
/** One device call, phone or Mac. Written out rather than imported, so the stdio proxy that reads this file loads neither
 * the hold nor zod; harness-mcp-proxy.test.ts holds both budgets to the sums of the real constants. */
export const DEVICE_PROXY_TIMEOUT_MS = Math.max(PHONE_SEND_BUDGET_MS, MAC_CALL_BUDGET_MS);
/** An engine's own limit on one device call, above the proxy's so the proxy's answer always arrives. */
export const DEVICE_TOOL_TIMEOUT_SECONDS = DEVICE_PROXY_TIMEOUT_MS / 1_000 + 10;
export const HARNESS_PROXY_TIMEOUTS_MS: Partial<Record<"browser" | "computer" | "data" | "email" | "device", number>> = { device: DEVICE_PROXY_TIMEOUT_MS };
