import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, type VerificationServer } from "../control-dusk.ts";
import { fixtureApi, mountPreview, REPO_ROOT, type MountedPreview } from "./preview-fixture.ts";
import { ensureUiBrowser } from "./control-dusk-ui.ts";
import { connect } from "./chat-gallery/cdp.ts";
import { PasswordStore } from "../../server/passwords.ts";
import { waitForExit } from "../../server/testing/cleanup.ts";

it.skipIf(process.env.DUSK_UI_E2E !== "1")("signs in with a local password through the real page and captures its available methods", async () => {
  let fixture: VerificationServer | undefined, preview: MountedPreview | undefined, chrome: ChildProcess | undefined;
  let cdp: Awaited<ReturnType<typeof connect>> | undefined;
  const evidence = process.env.DUSK_UI_EVIDENCE_DIR || join(REPO_ROOT, ".dusk-scratch", "password-signin");
  const baselineFile = join(REPO_ROOT, ".dusk-scratch", "PairPageBefore.tsx");
  const baseline = process.env.DUSK_AUTH_BASELINE;
  mkdirSync(evidence, { recursive: true });
  try {
    if (baseline) {
      const source = execFileSync("git", ["show", `${baseline}:src/pair/PairPage.tsx`], { cwd: REPO_ROOT, encoding: "utf8" });
      writeFileSync(baselineFile, source.replaceAll('"../', '"../src/'));
    }
    fixture = await launchVerificationServer(process.env);
    await fixtureApi(fixture.info.url)("PATCH", "/api/config", { signIn: { admins: ["owner@example.test"] }, computerName: "Fixture server" });
    await new PasswordStore(fixture.info.dataDir).set("owner@example.test", "a fixture password");
    preview = await mountPreview(fixture, { entry: "/scripts/testing/password-signin-preview.tsx", route: "/__password.html", title: "Local sign-in fixture", hmr: false, logLevel: "warn", proxyHeaders: { host: "fixture.test", origin: "http://fixture.test", "x-forwarded-for": "203.0.113.7" }, extraRoutes: [{ path: "/.well-known/duskbot/environment", handler: async (_req, res) => { const descriptor = await (await fetch(fixture!.info.url + "/.well-known/duskbot/environment")).json(); res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ ...descriptor, label: "Fixture server" })); } }] });
    const profile = join(fixture.info.dataDir, "chrome"); mkdirSync(profile);
    const browser = process.env.AGENT_BROWSER_EXECUTABLE_PATH || (await ensureUiBrowser()).chrome;
    if (!browser) throw new Error("Set AGENT_BROWSER_EXECUTABLE_PATH to a test browser.");
    chrome = spawn(browser, ["--headless=new", "--no-sandbox", "--no-first-run", "--disable-background-networking", "--password-store=basic", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { env: { PATH: process.env.PATH, HOME: fixture.info.dataDir }, stdio: "ignore" });
    const portFile = join(profile, "DevToolsActivePort");
    await expect.poll(() => existsSync(portFile), { timeout: 30_000 }).toBe(true);
    const [port, endpoint] = readFileSync(portFile, "utf8").trim().split("\n");
    cdp = await connect(`ws://127.0.0.1:${port}${endpoint}`);
    const { targetId } = await cdp.request("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.request("Target.attachToTarget", { targetId, flatten: true });
    const request = (method: string, params: unknown = {}) => cdp!.request(method, params, sessionId);
    const evaluate = async (expression: string) => {
      const answer = await request("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.text);
      return answer.result.value;
    };
    await request("Page.enable"); await request("Runtime.enable");
    await request("Emulation.setDeviceMetricsOverride", { width: 900, height: 800, deviceScaleFactor: 1, mobile: false });
    const click = (text: string) => evaluate(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === ${JSON.stringify(text)})?.click()`);
    const shot = async (name: string) => writeFileSync(join(evidence, `${baseline ? "before" : "after"}-${name}.png`), Buffer.from((await request("Page.captureScreenshot", { format: "png" })).data, "base64"));
    for (const skin of ["light", "dark"]) {
      await request("Page.navigate", { url: preview.previewUrl + `?skin=${skin}${baseline ? "&baseline=1" : ""}` });
      await expect.poll(() => evaluate(`!!document.querySelector('#signin-email')`), { timeout: 60_000 }).toBe(true);
      await evaluate("document.fonts.ready");
      await shot(`${skin}-${baseline ? "email" : "password"}`);
      if (!baseline) {
        expect(await evaluate(`document.querySelector('#signin-password').type`)).toBe("password");
        await click("Use an email code instead");
        expect(await evaluate(`document.querySelector('#signin-password') === null`)).toBe(true);
        await shot(`${skin}-email`);
      }
      await click("Have a pairing code instead?");
      await expect.poll(() => evaluate(`!!document.querySelector('#pair-code')`)).toBe(true);
      await shot(`${skin}-pairing`);
    }
    if (!baseline) {
      await click("Sign in with a password instead");
      const fill = (id: string, value: string) => evaluate(`(() => { const el = document.getElementById(${JSON.stringify(id)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await fill("signin-email", "owner@example.test"); await fill("signin-password", "the wrong password");
      await click("Sign in");
      await expect.poll(() => evaluate(`document.body.innerText.includes('email or password is incorrect')`)).toBe(true);
      expect(await evaluate(`document.querySelector('#signin-password').value`)).toBe("");
      await fill("signin-password", "a fixture password"); await click("Sign in");
      await expect.poll(() => evaluate("location.pathname"), { timeout: 10_000 }).toBe("/");
      const session = await evaluate(`fetch('/api/auth/session').then(r => r.json())`);
      expect(session).toMatchObject({ kind: "session", email: "owner@example.test", scopes: ["admin", "client"] });
      await request("Network.enable");
      const cookies = (await request("Network.getCookies", { urls: [preview.previewUrl] })).cookies;
      const signedCookie = cookies.find((cookie: { httpOnly: boolean }) => cookie.httpOnly);
      expect(signedCookie).toBeDefined();
      await expect.poll(() => evaluate("!!document.querySelector('button[aria-label=You]')"), { timeout: 60_000 }).toBe(true);
      await click("Get started");
      await evaluate("document.querySelector('button[aria-label=You]').click()");
      await click("Sign out");
      await expect.poll(() => evaluate("document.body.innerText.includes('Sign out of this server?')")).toBe(true);
      await evaluate("[...document.querySelectorAll('[role=alertdialog] button')].find(b=>b.textContent.trim()==='Sign out').click()");
      await expect.poll(() => evaluate("location.pathname"), { timeout: 10_000 }).toBe("/pair");
      expect([401, 403]).toContain(await evaluate("fetch('/api/config').then(r=>r.status)"));
      const replay = await fetch(new URL("/api/auth/session", preview.previewUrl), { headers: { cookie: `${signedCookie.name}=${signedCookie.value}` } });
      expect([401, 403]).toContain(replay.status);
      writeFileSync(join(evidence, "verified.json"), JSON.stringify({ passwordLogin: true, wrongPasswordRefused: true, cookieSession: session.kind, browserLogout: true, revokedCookieRefused: true, fixtureLog: fixture.info.logPath }, null, 2));
    }
  } finally {
    cdp?.close(); if (chrome && chrome.exitCode === null) { chrome.kill(); await waitForExit(chrome); }
    await preview?.close(); await fixture?.close();
    if (baseline) rmSync(baselineFile, { force: true });
  }
}, 180_000);
