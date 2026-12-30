// Codex's device-code sign-in: `codex login --device-auth`, `codex login status` to keep and confirm a login, `codex logout`.
import { stripVTControlCharacters } from "node:util";
import { deviceSignInPrompt } from "../../shared/device-sign-in.ts";
import { DeviceAuthController, type DeviceAuthOptions, type DeviceSignIn } from "./device-auth.ts";
import { codexReportsLogin } from "./codex-login.ts";

export function codexDevicePrompt(output: string): { authorizationUrl: string; userCode?: string } | null {
  return deviceSignInPrompt("codex", stripVTControlCharacters(output));
}

/** codex-cli 0.180, `codex login` once the browser came back: "Sign-in failed: <OpenAI's words>", "Codex is not enabled
 * for your workspace", "Token exchange failed: token endpoint returned status <N>" or "error sending request" when OpenAI
 * was not reached, and "credentials could not be saved locally".
 * codex-cli 0.170, `--device-auth`: "device auth failed with status <N>" when OpenAI answers a token poll with anything but success,
 * 403 or 404 (still waiting), "device code exchange failed: …" after approval, "failed to request device code: …" before
 * a code, and "device code request failed with status <N>". */
export function codexLoginFailureKind(output: string): { kind: string; status?: number; cause?: string } {
  const status = Number(/\bstatus (\d{3})\b/i.exec(output)?.[1]) || undefined;
  const kind = /unexpected argument|unrecognized (argument|option)|unknown option/i.test(output) ? "cli_outdated"
    : /not enabled for your workspace|missing_codex_entitlement|restricted to .{0,40}workspace/i.test(output) ? "no_codex_access"
    : /Token exchange (?:failed|error):/i.test(output) ? status ? "token_exchange_failed" : "token_exchange_unreachable"
    : /could not be saved locally/i.test(output) ? "not_saved"
    : /Sign-in failed:/i.test(output) ? /Sign-in failed:.{0,80}(?:denied|declined|cancel)/i.test(output) ? "declined" : "refused"
    : /device.{0,40}(disabled|not enabled|not allowed)|enable.{0,40}device/i.test(output) ? "device_code_disabled"
      : /device auth failed with status/i.test(output) ? "device_auth_refused"
        : /device code exchange failed/i.test(output) ? "token_exchange_failed"
          : /device code request failed|failed to request device code/i.test(output) ? "code_request_failed"
            : /expired|expiration|timed out/i.test(output) ? "expired"
              : "other";
  const cause = CAUSES[kind] ?? (kind === "token_exchange_failed" && status ? `HTTP ${status}` : undefined);
  return { kind, ...(status ? { status } : {}), ...(cause ? { cause } : {}) };
}

/** what a kind counts as (shared/usage-signals.ts); "signed in" in its sentence would read as a login problem */
const CAUSES: Readonly<Record<string, string>> = {
  no_codex_access: "unauthorized", declined: "refused", refused: "refused", token_exchange_unreachable: "network: OpenAI was not reached", not_saved: "not saved",
};

const FAILURE_WORDS: Readonly<Record<string, string>> = {
  no_codex_access: "This ChatGPT account can't use Codex: its workspace hasn't turned it on. Sign in with another account, or ask the workspace's admin.",
  declined: "The sign-in was turned down on ChatGPT's page. Start again and choose Continue there.",
  refused: "ChatGPT turned this sign-in down. Start again, or try another ChatGPT account.",
  token_exchange_unreachable: "You signed in, but the computer your bots run on couldn't connect to OpenAI to finish. If your browser uses a VPN or proxy, turn it on for the whole computer, then start again.",
  not_saved: "You signed in, but it couldn't be saved on the computer your bots run on. Check that its disk isn't full, then start again.",
};

function loginFailure(output: string): string {
  const { kind, status } = codexLoginFailureKind(output);
  if (FAILURE_WORDS[kind]) return FAILURE_WORDS[kind];
  if (/(unexpected argument|unrecognized (argument|option)|unknown option).*device-auth/i.test(output)) {
    return "This server's Codex CLI needs updating for browser sign-in. Run npm install -g @openai/codex@latest on the server, then try again.";
  }
  if (/device.{0,40}(disabled|not enabled|not allowed)|enable.{0,40}device/i.test(output)) {
    return "Enable device-code login in your ChatGPT security settings or ask your workspace admin to allow it, then try again.";
  }
  if (/expired|expiration|timed out/i.test(output)) {
    return "The ChatGPT sign-in code expired. Start sign-in again for a new code.";
  }
  if (status === 429) return "OpenAI got too many requests for this sign-in. Wait a minute, then try again.";
  if (status && status >= 500) return "OpenAI's sign-in is temporarily unavailable. Try again in a minute.";
  if (kind === "token_exchange_failed" && status === 403) return "You signed in, but OpenAI blocked the last step. A VPN or proxy is often why: turn it off, then start again.";
  // `codex login` never needs device-code login turned on
  if (kind === "token_exchange_failed" || /Starting local login server/i.test(output)) return "ChatGPT sign-in did not finish. Start it again.";
  return "ChatGPT sign-in did not finish. Check the server's connection and that device-code login is enabled in ChatGPT, then try again.";
}

export const CODEX_DEVICE_SIGN_IN: DeviceSignIn = {
  provider: "codex",
  product: "Codex",
  account: "ChatGPT",
  homeEnv: "CODEX_HOME",
  homeDir: ".codex",
  loginArgs: ["login", "--device-auth"],
  install: "Run npm install -g @openai/codex@latest on the server, then try again.",
  failure: loginFailure,
  failureKind: codexLoginFailureKind,
  status: {
    args: ["login", "status"],
    read: (code, output) =>
      code === 0 && /^logged in.*chatgpt\b/im.test(output) ? "signed-in"
      : code === 0 && codexReportsLogin(output) ? "other"
      : code !== 0 && /^not logged in\b/im.test(output) ? "signed-out"
      : "unknown",
  },
  logoutArgs: ["logout"],
  // codex-cli 0.167: `codex login` serves http://localhost:1455/auth/callback and prints the auth.openai.com link.
  // on Windows it opens the page whatever $BROWSER says (0.180)
  browserLogin: { args: ["login"], env: { BROWSER: "true" }, page: /^auth\.openai\.com$/, opensItselfOn: "win32" },
};

export class CodexDeviceAuthController extends DeviceAuthController {
  constructor(options: DeviceAuthOptions) { super(CODEX_DEVICE_SIGN_IN, options); }
}
