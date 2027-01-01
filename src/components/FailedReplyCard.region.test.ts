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

const { FailedReplyCard } = await import("./FailedReplyCard");
const { trailingRows } = await import("@/lib/failed-reply");
const { failedTurnTool } = await import("../../shared/failed-turn");
const { failedReplyReason } = await import("../../server/failed-reply-reason");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const RAW = "upstream HTTP 451: Dagon Inference is not available in your location. Business in the EU or UK? Email eu@example.invalid. (location_blocked)";
const T0 = Date.now();

fixture.instances = [{ instanceId: "dagon", driverKind: "openaiCompat", displayName: "Dagon", access: "api",
  snapshot: { state: "available", authenticated: true },
  models: { default: "deepseek-v4.1-flash", options: [{ id: "deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash" }] } } as unknown as InstanceInfo];
fixture.bots = [{ id: "smm", name: "smm", modelSelection: { instanceId: "dagon", model: "deepseek-v4.1-flash" } } as Bot];

let root: ReturnType<typeof createRoot> | null = null;
afterEach(async () => { await act(async () => root?.unmount()); root = null; });

describe("a model its provider refuses for the region its AI runs in, with no route or backup left", () => {
  it("says so in plain words with one way on, never the provider's own text", async () => {
    const reason = failedReplyReason(RAW, {});
    expect(reason).toBe("region_blocked");
    const ask: Message = { id: "ask", role: "user", kind: "text", at: T0 + 1, text: "post the update" };
    const failed: Message = { id: "failed", role: "bot", kind: "activity", at: T0 + 2, tool: failedTurnTool(RAW, { reason, errorRef: "D-7F3K" }) };
    document.body.innerHTML = "";
    root = createRoot(document.body.appendChild(document.createElement("div")));
    await act(async () => { root!.render(createElement(FailedReplyCard, { rows: trailingRows([ask, failed]), botId: "smm", threadId: "main", onRetry: vi.fn() })); });
    const card = document.querySelector("[data-failed-reply]")!;
    expect(card.textContent).toContain("DeepSeek V4.1 Flash isn't available where you are");
    expect(card.textContent).toContain("Its provider turns down requests from that region. Choose another model to keep going.");
    for (const raw of ["451", "location_blocked", "Dagon Inference", "eu@example.invalid", "EU or UK", "upstream"]) expect(card.textContent, raw).not.toContain(raw);
    const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-chat-error] button:not([aria-label])")];
    expect(buttons.map((button) => button.textContent)).toEqual(["Choose another model"]);
    await act(async () => buttons[0]!.click());
    expect(fixture.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "toggleSettings", open: true, section: "model", botId: "smm" }));
  });
});
