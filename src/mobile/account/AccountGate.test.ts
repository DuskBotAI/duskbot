// @vitest-environment happy-dom
import { act, createElement, StrictMode, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
import { AccountGate, mobileAccountOrigin, providersFor, useMobileAccount } from "./AccountGate";
import { MobileSignIn } from "./MobileSignIn";
import { PlatformContext, SecretsLocked, webPlatform, type MobilePlatform } from "../platform";

vi.mock("@/components/Avatar", () => ({ MausAvatar: () => createElement("span") }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement, root: Root | null;
let platform: MobilePlatform, secrets: Map<string, string>, prefs: Map<string, string>, listener: ((url: string) => boolean) | undefined, resume: (() => void) | undefined;
let fetcher: ReturnType<typeof vi.fn<typeof fetch>>;
const origin = "https://dusk.bot";
const account = { id: "person", email: "person@example.com" };
const token = `omc_${"t".repeat(43)}`;
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
beforeEach(() => {
  host = document.createElement("div"); document.body.append(host); root = null;
  setLocale("en"); window.history.replaceState({}, "", "/"); vi.stubEnv("VITE_DUSK_ALLOW_SIGNED_OUT", ""); vi.stubEnv("VITE_DUSK_ACCOUNT_ORIGIN", "");
  // an install launched before: a new one waits for the service before it shows a kept sign-in
  secrets = new Map(); prefs = new Map([["dusk.mobile.installed", "1"]]); listener = undefined; resume = undefined;
  platform = { ...webPlatform(), native: true, kind: "ios", secrets: {
    get: async key => secrets.get(key) ?? null, set: async (key, value) => { secrets.set(key, value); }, remove: async key => { secrets.delete(key); },
  }, prefs: { get: async key => prefs.get(key) ?? null, set: async (key, value) => { prefs.set(key, value); }, remove: async key => { prefs.delete(key); } },
    onAppUrl: cb => { listener = cb; return vi.fn(); }, onResume: cb => { resume = cb; return vi.fn(); }, openExternal: vi.fn(async () => {}) };
  fetcher = vi.fn<typeof fetch>(); vi.stubGlobal("fetch", fetcher);
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); }, removeItem: (key: string) => { kept.delete(key); } });
});
afterEach(async () => { await act(async () => root?.unmount()); host.remove(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
/** what the app shows: the workspace once signed in, else the sign-in a person can choose to open */
function Probe() {
  const value = useMobileAccount();
  return value?.account ? createElement("p", null, `workspace ${value.account.email}`) : createElement(MobileSignIn, { onSignedIn: () => {} });
}
const gate = (children: ReactNode = createElement(Probe)) => createElement(PlatformContext, { value: platform }, createElement(AccountGate, { children }));
const mount = (children?: ReactNode, strict = false) => act(async () => {
  root = createRoot(host); root.render(strict ? createElement(StrictMode, null, gate(children)) : gate(children));
});
const heading = () => expect(host.querySelector("h1")?.textContent).toBe("Log in to dusk bot");
const type = (selector: string, value: string) => act(async () => {
  const field = host.querySelector<HTMLInputElement>(selector)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
});
const typeEmail = () => type("input[type=email]", account.email);
const submit = () => act(async () => { host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });

const save = () => secrets.set("dusk.account", JSON.stringify({ origin, token, expiresAt: Date.now() + 60_000, account, deviceId: "phone" }));
const signedIn = `workspace ${account.email}`;

it("never blocks the native app: signed out, the app shows and the sign-in is something to open", async () => {
  fetcher.mockResolvedValue(response({ v: 1, providers: [], signupOpen: true }));
  function Plain() { const value = useMobileAccount(); return createElement("p", null, `app ${value?.offered} ${value?.account === null}`); }
  await mount(createElement(Plain)); expect(host.textContent).toBe("app true true");
});
it("passes through browser children and offers no account unless the development query asks for one", async () => {
  platform.native = false; platform.kind = "web";
  expect(renderToStaticMarkup(gate(createElement("p", null, "workspace")))).toBe("<p>workspace</p>");
  function Offered() { return createElement("p", null, String(useMobileAccount()?.offered)); }
  await mount(createElement(Offered)); expect(host.textContent).toBe("false");
});
it("honors the native signed-out development override", () => {
  vi.stubEnv("VITE_DUSK_ALLOW_SIGNED_OUT", "1"); expect(renderToStaticMarkup(gate(createElement("p", null, "workspace")))).toBe("<p>workspace</p>");
});
it("restores an account and provides its identity through context", async () => {
  save(); fetcher.mockResolvedValue(response({}));
  await mount(); expect(host.textContent).toBe(signedIn); expect(host.querySelector("h1")).toBeNull();
});
it("a Keychain it cannot read at launch (a locked phone) never shows the sign-in: it waits, then reads it in front", async () => {
  save(); fetcher.mockResolvedValue(response({}));
  let locked = true;
  const read = platform.secrets.get;
  platform = { ...platform, secrets: { ...platform.secrets, get: async (key) => { if (locked) throw new SecretsLocked(); return read(key); } } };
  await mount();
  expect(host.querySelector("h1"), "no sign-in over a session it could not read").toBeNull();
  expect(host.textContent).not.toBe(signedIn);
  expect(secrets.has("dusk.account")).toBe(true);
  locked = false;
  await act(async () => { resume?.(); await new Promise((done) => setTimeout(done, 0)); });
  expect(host.textContent).toBe(signedIn);
});
it("shows the saved sign-in before the service answers, and stays signed in when the check fails", async () => {
  save();
  let answer: (value: Response) => void = () => {};
  fetcher.mockImplementation(() => new Promise<Response>((resolve) => { answer = resolve; }));
  await mount(); expect(host.textContent).toBe(signedIn);
  await act(async () => { answer(response({ error: "failed" }, 503)); });
  expect(host.textContent).toBe(signedIn);
});
it("a new install shows a sign-in the Keychain kept only once the service says it still works", async () => {
  prefs.clear(); save();
  let answer: (value: Response) => void = () => {};
  fetcher.mockImplementation(() => new Promise<Response>((resolve) => { answer = resolve; }));
  await mount(); expect(host.textContent).not.toContain("workspace");
  await act(async () => { answer(response({})); });
  expect(host.textContent).toBe(signedIn);
  expect(prefs.get("dusk.mobile.installed")).toBe("1");
});
it("stays signed in when the app comes back and the service is down", async () => {
  save(); fetcher.mockResolvedValue(response({}));
  await mount(); expect(host.textContent).toBe(signedIn);
  fetcher.mockResolvedValue(response({ error: "failed" }, 500));
  await act(async () => { resume?.(); });
  expect(host.textContent).toBe(signedIn);
  fetcher.mockResolvedValue(response({ error: "invalid_token" }, 401));
  await act(async () => { resume?.(); });
  expect(host.textContent).not.toBe(signedIn);
});
it("signs out back to signed-out", async () => {
  save(); fetcher.mockResolvedValue(response({}));
  function Child() { const value = useMobileAccount(); return value?.account ? createElement("button", { onClick: () => void value?.signOut() }, "leave") : createElement("p", null, "signed out"); }
  await mount(createElement(Child));
  expect(host.querySelector("button")?.textContent).toBe("leave");
  await act(async () => host.querySelector("button")!.click());
  expect(host.textContent).toBe("signed out"); expect(secrets.has("dusk.account")).toBe(false);
});
it("handles auth links, leaves pairing links to ConnectionGate and says why a sign-in failed", async () => {
  fetcher.mockResolvedValue(response({ v: 1, providers: [], signupOpen: true }));
  const closeBrowser = vi.fn(); platform.closeBrowser = closeBrowser;
  await mount(); heading(); expect(listener?.("duskbot://pair?code=abc")).toBe(false); expect(closeBrowser).not.toHaveBeenCalled();
  await act(async () => { expect(listener?.("duskbot://auth?code=abc&state=bad")).toBe(true); });
  expect(closeBrowser).toHaveBeenCalledOnce();
  expect(host.querySelector("[role=alert]")?.textContent).toContain("This sign-in expired. Please start again.");
});
it("signs in with an emailed code typed into one field", async () => {
  fetcher.mockImplementation(async input => {
    const url = String(input);
    if (url.endsWith("/v1/auth/providers")) return response({ v: 1, providers: [], signupOpen: true });
    if (url.endsWith("/sign-in/start")) return response({ cloudContractVersion: 1, attempt: "a".repeat(43), expiresIn: 600, resendAfter: 30, signupOpen: true });
    return response({ cloudContractVersion: 1, accessToken: token, expiresAt: Date.now() + 60_000, device: { id: "phone" }, account });
  });
  await mount(); await typeEmail(); await submit();
  expect(host.querySelector("h1")?.textContent).toBe("Check your email");
  await type("input[autocomplete=one-time-code]", "1234 5678");
  expect(host.textContent).toBe(signedIn);
});
it("says a wrong code next to the code field, in the danger colour", async () => {
  fetcher.mockImplementation(async input => {
    const url = String(input);
    if (url.endsWith("/v1/auth/providers")) return response({ v: 1, providers: [], signupOpen: true });
    if (url.endsWith("/sign-in/start")) return response({ cloudContractVersion: 1, attempt: "a".repeat(43), expiresIn: 600, resendAfter: 30, signupOpen: true });
    return response({ error: "invalid_code" }, 400);
  });
  await mount(); await typeEmail(); await submit();
  await type("input[autocomplete=one-time-code]", "11111111");
  const alert = host.querySelector("[role=alert]")!;
  expect(alert.textContent).toContain("That code isn't right");
  expect(alert.className).toContain("text-danger");
  expect(host.querySelector("input[autocomplete=one-time-code]")?.getAttribute("aria-invalid")).toBe("true");
});
const providers = (...enabled: string[]) => response({ v: 1, signupOpen: true, providers: ["google", "apple", "x"].map(id => ({ id, enabled: enabled.includes(id), comingSoon: false })) });
const buttons = () => [...host.querySelectorAll("button")].map(button => button.textContent ?? "");

it("an iPhone offers another company's sign-in only beside Sign in with Apple, and Apple leads", () => {
  expect(providersFor("ios", ["google", "apple"])).toEqual(["apple", "google"]);
  expect(providersFor("ios", ["google"])).toEqual([]);
  expect(providersFor("ios", [])).toEqual([]);
  expect(providersFor("android", ["google"])).toEqual(["google"]);
});
it("shows only the sign-in buttons the service has switched on, all with the same weight", async () => {
  fetcher.mockResolvedValue(providers("google", "apple"));
  await mount();
  const shown = [...host.querySelectorAll("button")].filter(button => button.textContent?.startsWith("Continue with"));
  expect(shown.map(button => button.textContent)).toEqual(["Continue with Apple", "Continue with Google"]);
  expect(new Set(shown.map(button => button.className)).size).toBe(1);
});
const continueButtons = () => buttons().filter(text => text.startsWith("Continue with"));
const press = (label: string) => act(async () => { [...host.querySelectorAll("button")].find(button => button.textContent === label)!.click(); });
const later = () => { let answer!: (value: Response) => void; fetcher.mockReturnValue(new Promise<Response>(resolve => { answer = resolve; })); return (value: Response) => act(async () => { answer(value); await new Promise(resolve => setTimeout(resolve, 0)); }); };

it("shows the sign-in buttons on the first frame, before the service has answered", async () => {
  later();
  await mount(); heading();
  expect(continueButtons()).toEqual(["Continue with Apple", "Continue with Google"]);
  platform.kind = "android";
  await act(async () => root?.unmount()); await mount();
  expect(continueButtons()).toEqual(["Continue with Google", "Continue with Apple"]);
});
it("hides a button only once the service says it is off, and starts from that answer next time", async () => {
  const answer = later();
  await mount();
  await answer(providers("apple"));
  expect(continueButtons()).toEqual(["Continue with Apple"]);
  await act(async () => root?.unmount());
  later(); await mount();
  expect(continueButtons()).toEqual(["Continue with Apple"]);
});
it("a tap before the service answers waits for it, and goes on only to a sign-in that is on", async () => {
  platform.kind = "android";
  const answer = later();
  await mount();
  await press("Continue with Google");
  expect(platform.openExternal).not.toHaveBeenCalled();
  await answer(providers("google"));
  // the sign-in link is built after the answer, a few async steps on: a loaded runner takes longer than one tick
  await vi.waitFor(() => expect(platform.openExternal).toHaveBeenCalledWith(expect.stringContaining("provider=google")));
});
it("a tap on a sign-in the service turned off opens nothing and the button goes", async () => {
  platform.kind = "android";
  const answer = later();
  await mount();
  await press("Continue with Apple");
  await answer(providers("google"));
  expect(platform.openExternal).not.toHaveBeenCalled();
  expect(continueButtons()).toEqual(["Continue with Google"]);
});
it("keeps the buttons while the service cannot be reached, and a tap says so instead of opening a dead page", async () => {
  fetcher.mockRejectedValue(new TypeError("offline"));
  await mount(); heading();
  expect(continueButtons()).toEqual(["Continue with Apple", "Continue with Google"]);
  await press("Continue with Google");
  expect(platform.openExternal).not.toHaveBeenCalled();
  expect(host.querySelector("[role=alert]")).not.toBeNull();
  expect(host.querySelector("input[type=email]")).not.toBeNull();
});
it("the sign-in screen links the terms and the privacy policy", async () => {
  fetcher.mockResolvedValue(providers());
  await mount();
  expect(buttons()).toEqual(expect.arrayContaining(["Terms of use", "Privacy policy"]));
  await act(async () => { [...host.querySelectorAll("button")].find(button => button.textContent === "Privacy policy")!.click(); });
  expect(platform.openExternal).toHaveBeenCalledWith("https://dusk.bot/privacy");
});
it("an account signed out or deleted elsewhere is dropped when the app comes back", async () => {
  save(); fetcher.mockResolvedValue(response({}));
  await mount(); expect(host.textContent).toBe(signedIn);
  fetcher.mockResolvedValue(response({ error: "invalid_token" }, 401));
  await act(async () => { resume?.(); await new Promise(resolve => setTimeout(resolve, 0)); });
  heading(); expect(secrets.has("dusk.account")).toBe(false);
});
it("a resume while the service cannot be reached keeps the account", async () => {
  save(); fetcher.mockResolvedValue(response({}));
  await mount();
  fetcher.mockRejectedValue(new TypeError("offline"));
  await act(async () => { resume?.(); await new Promise(resolve => setTimeout(resolve, 0)); });
  expect(host.textContent).toBe(signedIn); expect(secrets.has("dusk.account")).toBe(true);
});

it("allows only bare safe origins in the development query", () => {
  for (const value of ["http://127.0.0.1:9000", "http://localhost:3000", "http://[::1]:9000", "https://fixture.example"]) expect(mobileAccountOrigin(false, new URLSearchParams({ accountOrigin: value }))).toBe(value);
  for (const value of ["http://example.com", "https://example.com/path", "https://u:p@example.com", "file:///tmp/a", "https://example.com?x=1"]) expect(mobileAccountOrigin(false, new URLSearchParams({ accountOrigin: value }))).toBe(origin);
  expect(mobileAccountOrigin(true, new URLSearchParams({ accountOrigin: "https://fixture.example" }))).toBe(origin);
  vi.stubEnv("VITE_DUSK_ACCOUNT_ORIGIN", "https://configured.example"); expect(mobileAccountOrigin(true, new URLSearchParams())).toBe("https://configured.example");
});

it("finishes a cold-launch auth link through StrictMode effect replay", async () => {
  secrets.set("dusk.account.pending", JSON.stringify({ verifier: "v".repeat(43), state: "state", provider: "google", at: Date.now(), origin }));
  let launch: string | null = "duskbot://auth?code=abc&state=state";
  platform.onAppUrl = cb => { if (launch && cb(launch)) launch = null; return () => {}; };
  const closeBrowser = vi.fn(); platform.closeBrowser = closeBrowser;
  fetcher.mockResolvedValue(response({ cloudContractVersion: 1, accessToken: token, expiresAt: Date.now() + 60_000, device: { id: "phone" }, account }));
  await mount(createElement(function Child() { return createElement("p", null, useMobileAccount()?.account?.email ?? "none"); }), true);
  expect(host.textContent).toBe(account.email); expect(fetcher).toHaveBeenCalledOnce(); expect(closeBrowser).toHaveBeenCalled();
});

it("says every Sign in with Apple problem in its own words", async () => {
  const { appleProblemLine } = await import("./AccountGate");
  const lines = (["failed", "unavailable", "signup-closed", "taken", "rate-limited", "offline"] as const).map(appleProblemLine);
  expect(new Set(lines).size).toBe(lines.length);
  // full sentences on the phone read in sentence case (src/locales/sentence-case.test.ts)
  for (const line of lines) expect(line).toMatch(/^[A-Z]/);
});
