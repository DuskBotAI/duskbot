// @vitest-environment happy-dom
// a phone signed in with a plain link must not be asked for notifications it can never get, and is told why
import { createElement } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MobileConnectionRecord } from "../../../shared/mobile-link";
import { PlatformContext, type MobilePlatform } from "../platform";
import { NotificationSettings } from "../sheets/NotificationSettings";
import { CONNECTIONS_KEY } from "./connections";
import { ensurePairedPhone, registerPushForConnection, sendTestPush } from "./push";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let n = 0;
function phone(record: Partial<MobileConnectionRecord> = {}) {
  const id = `place-${++n}`;
  const prefs = new Map<string, string>([[CONNECTIONS_KEY, JSON.stringify([{ id, environmentId: "env-1", label: "Ram's server", transport: "https", origin: "https://dusk.example", sessionRef: `token.${id}`, capabilities: {}, addedAt: 1, lastUsedAt: 1, ...record }])], ["dusk.mobile.active.v1", id]]);
  const secrets = new Map<string, string>([[`token.${id}`, "bearer"]]);
  const registerPush = vi.fn(async () => ({ token: "a".repeat(64), platform: "apns" as const }));
  const platform = {
    native: true, kind: "ios", appVersion: "1.2.13", deviceName: () => "Ram's iPhone", registerPush,
    pushPermission: async () => "granted" as const,
    prefs: { get: async (key: string) => prefs.get(key) ?? null, set: async (key: string, value: string) => { prefs.set(key, value); }, remove: async (key: string) => { prefs.delete(key); } },
    secrets: { get: async (key: string) => secrets.get(key) ?? null, set: async (key: string, value: string) => { secrets.set(key, value); }, remove: async (key: string) => { secrets.delete(key); } },
  } as unknown as MobilePlatform;
  return { platform, registerPush, prefs, id };
}

/** a place answering the phone routes: `adopts` false is a server too old to have them */
function place({ adopts = true, paired = false, delivering = true }: { adopts?: boolean; paired?: boolean; delivering?: boolean } = {}) {
  const calls: string[] = [];
  let device = paired;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    calls.push(`${method} ${url}`);
    if (url === "/api/mobile/device" && method === "GET") return device ? Response.json({ device: { id: "dev-1", push: null } }) : adopts ? Response.json({ error: "this session is not a paired phone", code: "not_paired" }, { status: 404 }) : Response.json({ error: "this session is not a paired phone" }, { status: 404 });
    if (url === "/api/mobile/device" && method === "POST") { if (!adopts) return new Response("not found", { status: 404 }); device = true; return Response.json({ device: { id: "dev-1", push: null } }); }
    if (url === "/api/mobile/push" && method === "PUT") return device ? Response.json({ ok: true, delivering }) : Response.json({ code: "not_paired" }, { status: 403 });
    if (url === "/api/mobile/push/test") return Response.json({ relay: "https://link.dusk.bot", results: [{ id: "dev-1", name: "Ram's iPhone", platform: "ios", service: "apns", outcome: "sent" }] });
    return new Response("{}", { status: 404 });
  }));
  return calls;
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("push on a phone that only signed in", () => {
  it("makes itself a paired phone first, then asks for notifications and registers", async () => {
    const { platform, registerPush, prefs, id } = phone();
    const calls = place();
    await registerPushForConnection(platform, { prompt: true });
    expect(calls).toEqual(["GET /api/mobile/device", "POST /api/mobile/device", "PUT /api/mobile/push"]);
    expect(registerPush).toHaveBeenCalledWith({ prompt: true });
    expect(JSON.parse(prefs.get(CONNECTIONS_KEY)!)[0]).toMatchObject({ id, deviceId: "dev-1" });
    expect(await sendTestPush(platform)).toBe("sent");
  });

  it("never asks the system for notifications on a place too old to push to it", async () => {
    const { platform, registerPush } = phone();
    const calls = place({ adopts: false });
    await registerPushForConnection(platform, { prompt: true });
    expect(registerPush).not.toHaveBeenCalled();
    expect(calls).toEqual(["GET /api/mobile/device"]);
    expect(await ensurePairedPhone(platform)).toBeNull();
  });

  it("shows the card with the fix in Settings, and the fix pairs the phone", async () => {
    const { platform, registerPush } = phone();
    place({ adopts: false });
    await ensurePairedPhone(platform);
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => { root.render(createElement(PlatformContext.Provider, { value: platform }, createElement(NotificationSettings))); });
    const card = host.querySelector("[data-push-not-paired]");
    expect(card?.textContent).toContain("Notifications can't reach this phone");
    expect(card?.textContent).toContain("too old");
    expect(host.textContent).not.toContain("Allow notifications");
    // the server is updated: Try again pairs the phone and the card gives way to the test row
    place();
    await act(async () => { card!.querySelector("button")!.click(); });
    await vi.waitFor(() => expect(registerPush).toHaveBeenCalled());
    await vi.waitFor(() => expect(host.querySelector("[data-push-not-paired]")).toBeNull());
    expect(host.textContent).toContain("Send a test notification");
    act(() => root.unmount());
    host.remove();
  });

  it("requests permission when tapped even if the workspace is unavailable", async () => {
    const { platform, registerPush, prefs } = phone();
    prefs.delete("dusk.mobile.active.v1");
    await ensurePairedPhone(platform);
    platform.pushPermission = async () => "prompt";
    const request = vi.fn(async () => "denied" as const);
    const openSettings = vi.fn(async () => {});
    platform.requestPushPermission = request;
    platform.openPushSettings = openSettings;

    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => { root.render(createElement(PlatformContext.Provider, { value: platform }, createElement(NotificationSettings))); });
      const button = () => [...host.querySelectorAll("button")].find((row) => row.textContent?.includes("Turn on notifications"));
      await act(async () => { button()!.click(); });
      expect(request).toHaveBeenCalledOnce();
      expect(registerPush).not.toHaveBeenCalled();
      expect(button()?.textContent).toContain("Turn them on in settings");
      await act(async () => { button()!.click(); });
      expect(openSettings).toHaveBeenCalledOnce();
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  // QA A5: a paired phone on a server that cannot send pushes said nothing
  it("says when the server cannot send notifications, instead of a test row that cannot work", async () => {
    const { platform } = phone({ deviceId: "dev-1" });
    place({ paired: true, delivering: false });
    await registerPushForConnection(platform, { prompt: true });
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => { root.render(createElement(PlatformContext.Provider, { value: platform }, createElement(NotificationSettings))); });
    await vi.waitFor(() => expect(host.querySelector("[data-push-undeliverable]")?.textContent).toContain("The server can't send notifications"));
    expect(host.textContent).not.toContain("Send a test notification");
    // the owner fixed the server: Try again registers again and the card goes
    place({ paired: true, delivering: true });
    await act(async () => { host.querySelector<HTMLButtonElement>("[data-push-undeliverable] button")!.click(); });
    await vi.waitFor(() => expect(host.querySelector("[data-push-undeliverable]")).toBeNull());
    act(() => root.unmount());
    host.remove();
  });
});

describe("a saved push registration", () => {
  const key = "k".repeat(43);
  async function registeredBefore(previewKey: string | null, answer: Record<string, unknown>) {
    const { platform, prefs, id } = phone({ deviceId: "dev-1" });
    platform.pushPreviewKey = async () => previewKey;
    prefs.set(`dusk.mobile.push.${id}`, JSON.stringify({ service: "apns", token: "a".repeat(64), environment: import.meta.env.DEV ? "sandbox" : "production", ...(previewKey ? { previewKey } : {}) }));
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      calls.push(`${method} ${url}`);
      if (url === "/api/mobile/device") return Response.json({ device: { id: "dev-1", push: "apns" }, delivering: true, ...answer });
      if (url === "/api/mobile/push" && method === "PUT") return Response.json({ ok: true, delivering: true, sent: JSON.parse(String(init.body)) });
      return new Response("{}", { status: 404 });
    }));
    await registerPushForConnection(platform);
    return { calls, fetch: vi.mocked(fetch) };
  }

  it("is sent again when the phone has a preview key and the workspace kept none", async () => {
    const { calls, fetch } = await registeredBefore(key, { previewKey: false });
    expect(calls).toEqual(["GET /api/mobile/device", "PUT /api/mobile/push"]);
    expect(JSON.parse(String(fetch.mock.calls[1][1]!.body))).toMatchObject({ service: "apns", previewKey: key });
  });

  it("is left alone when the workspace holds the key", async () => {
    expect((await registeredBefore(key, { previewKey: true })).calls).toEqual(["GET /api/mobile/device"]);
  });

  it("is left alone by a workspace that does not say whether it holds the key", async () => {
    expect((await registeredBefore(key, {})).calls).toEqual(["GET /api/mobile/device"]);
    expect((await registeredBefore(key, { previewKey: null })).calls).toEqual(["GET /api/mobile/device"]);
  });

  it("is left alone when the phone has no key to send", async () => {
    expect((await registeredBefore(null, { previewKey: false })).calls).toEqual(["GET /api/mobile/device"]);
  });

  it("is sent again on Android when the phone draws notifications and the workspace stored draws: false", async () => {
    const { platform, prefs, id } = phone({ deviceId: "dev-1" });
    platform.kind = "android";
    platform.pushDraws = true;
    platform.registerPush = vi.fn(async () => ({ token: "fcm-token-0123456789", platform: "fcm" as const }));
    prefs.set(`dusk.mobile.push.${id}`, JSON.stringify({ service: "fcm", token: "fcm-token-0123456789", draws: true }));
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      calls.push(`${method} ${url}`);
      if (url === "/api/mobile/device") return Response.json({ device: { id: "dev-1", push: "fcm" }, delivering: true, draws: false });
      if (url === "/api/mobile/push" && method === "PUT") return Response.json({ ok: true, delivering: true });
      return new Response("{}", { status: 404 });
    }));
    await registerPushForConnection(platform);
    expect(calls).toEqual(["GET /api/mobile/device", "PUT /api/mobile/push"]);
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]!.body))).toMatchObject({ service: "fcm", draws: true });
  });
});
