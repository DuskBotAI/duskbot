// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bot, InstanceInfo, Message } from "@/state/store";

const fixture = vi.hoisted(() => {
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  return { dispatch: vi.fn(), bots: [] as Bot[], instances: [] as InstanceInfo[] };
});
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({ state: { ...original.initialState, config: {}, instances: fixture.instances, instancesPending: false, bots: fixture.bots }, dispatch: fixture.dispatch }) };
});
vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { dictation: { available: false }, host: { packaged: true, platform: "darwin" }, localComputer: { available: true } }, ready: true }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
const opened = vi.hoisted(() => [] as string[]);
vi.mock("@/lib/app-links", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/app-links")>(), openExternalLink: async (url: string) => { opened.push(url); } }));

const { FailedReplyCard } = await import("./FailedReplyCard");
const { trailingRows } = await import("@/lib/failed-reply");
const { failedTurnTool } = await import("../../shared/failed-turn");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const T0 = Date.now();
fixture.instances = [{ instanceId: "antigravity", driverKind: "antigravityAgent", displayName: "Antigravity", access: "plan",
  snapshot: { state: "available", authenticated: true }, models: { default: "gemini", options: [{ id: "gemini", label: "Gemini" }] } } as unknown as InstanceInfo];
fixture.bots = [{ id: "kai", name: "Kai", modelSelection: { instanceId: "antigravity", model: "gemini" } } as Bot];

let root: ReturnType<typeof createRoot> | null = null;
afterEach(async () => { await act(async () => root?.unmount()); root = null; opened.length = 0; });

let n = 0;
async function card(verifyUrl?: string) {
  n += 1;
  const ask: Message = { id: `ask-${n}`, role: "user", kind: "text", at: T0 + 1, text: "plan my week" };
  const failed: Message = { id: `failed-${n}`, role: "bot", kind: "activity", at: T0 + 2,
    tool: failedTurnTool("Google needs you to verify this account before Antigravity can answer.", { reason: "account_check", errorRef: "D-7F3K", ...(verifyUrl ? { verifyUrl } : {}) }) };
  document.body.innerHTML = "";
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root!.render(createElement(FailedReplyCard, { rows: trailingRows([ask, failed]), botId: "kai", threadId: "main", onRetry: vi.fn() })); });
  return [...document.querySelectorAll<HTMLButtonElement>("[data-chat-error] button:not([aria-label])")];
}

describe("an Antigravity account Google holds for verification", () => {
  it("says so in one sentence and opens Google's page from the row's own field", async () => {
    const buttons = await card("https://accounts.google.com/signin/continue");
    expect(document.querySelector("[data-failed-reply]")!.textContent).toContain("Google needs you to verify this account");
    expect(buttons[0]!.textContent).toBe("Open Google's page");
    await act(async () => buttons[0]!.click());
    expect(opened).toEqual(["https://accounts.google.com/signin/continue"]);
  });

  it("opens Antigravity's own site for any other address, or none", async () => {
    const other = await card("https://evil.test/accounts.google.com/");
    await act(async () => other[0]!.click());
    await act(async () => root?.unmount());
    const none = await card();
    await act(async () => none[0]!.click());
    expect(opened).toEqual(["https://antigravity.google", "https://antigravity.google"]);
  });
});
