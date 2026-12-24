import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { removeTempDir } from "../testing/cleanup.ts";
import { antigravityProfileAuthenticated, prepareAntigravityProfile } from "./antigravity-acp.ts";
import {
  ANTIGRAVITY_CODE_REFUSED,
  ANTIGRAVITY_EARLIER_PAGE,
  ANTIGRAVITY_GOOGLE_UNREACHABLE,
  ANTIGRAVITY_SIGNIN_ENDED,
  AntigravityAuthController,
} from "./antigravity-auth.ts";
import { ANTIGRAVITY_CODE_REDIRECT_URI, readAntigravityLoginResponse } from "./antigravity-oauth.ts";
import { resolveAntigravityRuntime } from "./antigravity-runtime.ts";

// A stand-in for `agy acp --login` with PKCE as Google does it: each process makes its own state, and Google (the
// `codes` file the test writes when "finishing the page") issues a code bound to one process; any other process's
// exchange of it fails with invalid_grant and that process exits.
const FAKE_LOGIN = String.raw`
const { randomUUID } = require("node:crypto");
const { mkdirSync, readFileSync, writeFileSync, appendFileSync } = require("node:fs");
const { join } = require("node:path");
const flag = (name) => { const i = process.argv.indexOf(name); return i === -1 ? undefined : process.argv[i + 1]; };
const state = randomUUID();
const google = process.env.FAKE_GOOGLE_DIR;
appendFileSync(join(google, "states"), state + "\n");
const url = "https://accounts.google.com/o/oauth2/auth?response_type=code&redirect_uri=" + encodeURIComponent("https://antigravity.google/oauth-callback") + "&state=" + state;
process.stdout.write("Open this link in a browser to log in with Google:\n\n  " + url + "\n\nThen paste the authorization code:\n");
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  input += chunk;
  const nl = input.indexOf("\n");
  if (nl === -1) return;
  let answer = input.slice(0, nl).trim();
  if (answer.startsWith("https://")) answer = new URL(answer).searchParams.get("code");
  writeFileSync(join(google, "received-" + state), answer);
  const mode = process.env.FAKE_LOGIN_MODE ?? "";
  if (mode === "network") { process.stderr.write("oauth2: cannot fetch token: Post \"https://oauth2.googleapis.com/token\": dial tcp: lookup oauth2.googleapis.com: no such host\n"); process.exit(1); }
  const codes = JSON.parse(readFileSync(join(google, "codes"), "utf8"));
  if (codes[answer] !== state) { process.stderr.write("oauth2: \"invalid_grant\" \"Bad Request\"\n"); process.exit(1); }
  const dir = join(flag("--gemini-dir"), flag("--app-data-dir"));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "antigravity-oauth-token"), JSON.stringify({ token: { access_token: "a", refresh_token: "r", expiry: "2099-01-01T00:00:00Z" } }) + "\n", { mode: 0o600 });
  process.exit(mode === "saved-then-fails" ? 1 : 0);
});
process.stdin.on("end", () => process.exit(1));
setInterval(() => {}, 1 << 30);
`;

const scratch: string[] = [];
const controllers: AntigravityAuthController[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(controllers.splice(0).map((controller) => controller.cancelAndWait()));
  while (scratch.length) await removeTempDir(scratch.pop()!);
});

async function setup(mode = "") {
  const directory = mkdtempSync(join(tmpdir(), "dusk-antigravity-auth-"));
  scratch.push(directory);
  const google = join(directory, "google");
  mkdirSync(google);
  writeFileSync(join(google, "codes"), "{}");
  const executable = join(directory, "agy");
  writeFileSync(executable, `#!/usr/bin/env node\n${FAKE_LOGIN}`);
  chmodSync(executable, 0o755);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const runtime = await resolveAntigravityRuntime(executable, { PATH: process.env.PATH }, directory);
  const profile = await prepareAntigravityProfile({
    instanceId: "auth-retry", runtime, baseDir: directory,
    baseEnv: { PATH: process.env.PATH, FAKE_GOOGLE_DIR: google, FAKE_LOGIN_MODE: mode },
  });
  const signedIn = vi.fn();
  const controller = new AntigravityAuthController(signedIn);
  controllers.push(controller);
  /** The person finishes the Google page of the link with this state: Google shows a code bound to that login. */
  const finishPage = (authorizationUrl: string) => {
    const state = new URL(authorizationUrl).searchParams.get("state")!;
    const code = `4/0A${state.replaceAll("-", "")}Xy_z-${Object.keys(JSON.parse(readFileSync(join(google, "codes"), "utf8"))).length}`;
    const codes = JSON.parse(readFileSync(join(google, "codes"), "utf8"));
    codes[code] = state;
    writeFileSync(join(google, "codes"), JSON.stringify(codes));
    return { code, state, pageUrl: `${ANTIGRAVITY_CODE_REDIRECT_URI}?code=${encodeURIComponent(code)}&state=${state}` };
  };
  const clock = (() => {
    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, "now").mockImplementation(() => realNow() + offset);
    return { advance: (ms: number) => { offset += ms; } };
  })();
  return { runtime, profile, controller, signedIn, finishPage, clock };
}

describe("Antigravity Google sign-in, start to code", () => {
  it("still takes the code when Google sign-in took longer than five minutes", async () => {
    const { runtime, profile, controller, signedIn, finishPage, clock } = await setup();
    const flow = await controller.start(runtime, profile);
    clock.advance(9 * 60_000);
    await controller.complete(flow.flowId!, finishPage(flow.authorizationUrl!).code);
    expect(signedIn).toHaveBeenCalledTimes(1);
    expect(await antigravityProfileAuthenticated(profile)).toBe(true);
  }, 30_000);

  it("opening Google again late keeps the same login alive, so the first page's code works long after", async () => {
    const { runtime, profile, controller, signedIn, finishPage, clock } = await setup();
    const first = await controller.start(runtime, profile);
    const page = finishPage(first.authorizationUrl!);
    clock.advance(14 * 60_000);
    const again = await controller.start(runtime, profile);
    expect(again.flowId).toBe(first.flowId);
    expect(again.authorizationUrl).toBe(first.authorizationUrl);
    expect(Date.parse(again.expiresAt!)).toBeGreaterThan(Date.parse(first.expiresAt!));
    clock.advance(10 * 60_000);
    await controller.complete(again.flowId!, page.code);
    expect(signedIn).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("every page opened from the same link gives a code that works", async () => {
    const { runtime, profile, controller, signedIn, finishPage } = await setup();
    const first = await controller.start(runtime, profile);
    finishPage(first.authorizationUrl!);
    const again = await controller.start(runtime, profile);
    const second = finishPage(again.authorizationUrl!);
    await controller.complete(again.flowId!, second.code);
    expect(signedIn).toHaveBeenCalledTimes(1);
  }, 30_000);

  it.each([
    ["wrapped across lines", (code: string) => `${code.slice(0, 10)}\n${code.slice(10, 30)} ${code.slice(30)}`],
    ["in quotes", (code: string) => `"${code}"`],
    ["with a label", (code: string) => `Authorization code: ${code}`],
    ["still %-encoded", (code: string) => encodeURIComponent(code)],
    ["as the page address without https", (code: string, state: string) => `antigravity.google/oauth-callback?code=${encodeURIComponent(code)}&state=${state}`],
    ["as the query only", (code: string) => `?code=${encodeURIComponent(code)}`],
    ["as the full page address with a trailing newline", (code: string, state: string) => `${ANTIGRAVITY_CODE_REDIRECT_URI}?code=${encodeURIComponent(code)}&state=${state}\n`],
  ])("takes the code %s", async (_label, paste) => {
    const { runtime, profile, controller, signedIn, finishPage } = await setup();
    const flow = await controller.start(runtime, profile);
    const page = finishPage(flow.authorizationUrl!);
    await controller.complete(flow.flowId!, paste(page.code, page.state));
    expect(signedIn).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("tells a page from an earlier, ended sign-in apart and keeps the current one open", async () => {
    const { runtime, profile, controller, signedIn, finishPage } = await setup();
    const old = await controller.start(runtime, profile);
    const oldPage = finishPage(old.authorizationUrl!);
    await controller.cancelAndWait();
    const flow = await controller.start(runtime, profile);
    expect(flow.flowId).not.toBe(old.flowId);
    await expect(controller.complete(flow.flowId!, oldPage.pageUrl)).rejects.toMatchObject({ message: ANTIGRAVITY_EARLIER_PAGE, status: 400 });
    await controller.complete(flow.flowId!, finishPage(flow.authorizationUrl!).pageUrl);
    expect(signedIn).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("a code Google refuses ends that sign-in plainly; the next paste says to start again (404) instead of a second refusal", async () => {
    const { runtime, profile, controller, signedIn, finishPage } = await setup();
    const old = await controller.start(runtime, profile);
    const oldCode = finishPage(old.authorizationUrl!).code;
    await controller.cancelAndWait();
    const flow = await controller.start(runtime, profile);
    await expect(controller.complete(flow.flowId!, oldCode)).rejects.toThrow(ANTIGRAVITY_CODE_REFUSED);
    await expect(controller.complete(flow.flowId!, finishPage(flow.authorizationUrl!).code)).rejects.toMatchObject({ message: ANTIGRAVITY_SIGNIN_ENDED, status: 404 });
    const fresh = await controller.start(runtime, profile);
    expect(fresh.flowId).not.toBe(flow.flowId);
    await controller.complete(fresh.flowId!, finishPage(fresh.authorizationUrl!).code);
    expect(signedIn).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("an expired sign-in answers 404 and stops its login process", async () => {
    const { runtime, profile, controller, finishPage, clock } = await setup();
    const flow = await controller.start(runtime, profile);
    clock.advance(16 * 60_000);
    await expect(controller.complete(flow.flowId!, finishPage(flow.authorizationUrl!).code)).rejects.toMatchObject({ message: ANTIGRAVITY_SIGNIN_ENDED, status: 404 });
    const fresh = await controller.start(runtime, profile);
    expect(fresh.flowId).not.toBe(flow.flowId);
  }, 30_000);

  it("says Google couldn't be reached when the exchange fails on the network", async () => {
    const { runtime, profile, controller, finishPage } = await setup("network");
    const flow = await controller.start(runtime, profile);
    await expect(controller.complete(flow.flowId!, finishPage(flow.authorizationUrl!).code)).rejects.toThrow(ANTIGRAVITY_GOOGLE_UNREACHABLE);
  }, 30_000);

  it("counts a sign-in the CLI stored before exiting with an error", async () => {
    const { runtime, profile, controller, signedIn, finishPage } = await setup("saved-then-fails");
    const flow = await controller.start(runtime, profile);
    await controller.complete(flow.flowId!, finishPage(flow.authorizationUrl!).code);
    expect(signedIn).toHaveBeenCalledTimes(1);
  }, 30_000);
});

describe("reading a pasted Antigravity code", () => {
  const pending = { redirectUri: ANTIGRAVITY_CODE_REDIRECT_URI, state: "now" };
  it("turns away what is not a code and pages of other sign-ins", () => {
    expect(readAntigravityLoginResponse(pending, "")).toEqual({ refused: "invalid" });
    expect(readAntigravityLoginResponse(pending, "https://evil.example/?code=x&state=now")).toEqual({ refused: "invalid" });
    expect(readAntigravityLoginResponse(pending, `${ANTIGRAVITY_CODE_REDIRECT_URI}?code=x&state=other`)).toEqual({ refused: "invalid" });
    expect(readAntigravityLoginResponse(pending, `${ANTIGRAVITY_CODE_REDIRECT_URI}?code=x&state=before`, ["before"])).toEqual({ refused: "stale" });
    expect(readAntigravityLoginResponse(pending, `${ANTIGRAVITY_CODE_REDIRECT_URI}?code=x&code=y&state=now`)).toEqual({ refused: "invalid" });
    expect(readAntigravityLoginResponse(pending, "4/0A; echo injected")).toEqual({ refused: "invalid" });
    expect(readAntigravityLoginResponse(pending, "%E0%A4%A")).toEqual({ refused: "invalid" });
  });
  it("hands the CLI the page address it would have read, or the bare code", () => {
    const url = `${ANTIGRAVITY_CODE_REDIRECT_URI}?code=4%2F0Ab&state=now`;
    expect(readAntigravityLoginResponse(pending, ` ${url} `)).toEqual({ line: url });
    expect(readAntigravityLoginResponse(pending, "“4/0Ab-c_d”")).toEqual({ line: "4/0Ab-c_d" });
    expect(readAntigravityLoginResponse(pending, "code=4%2F0Ab")).toEqual({ line: "4/0Ab" });
  });
});
