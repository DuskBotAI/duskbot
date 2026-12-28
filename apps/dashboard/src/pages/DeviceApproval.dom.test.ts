// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = vi.hoisted(() => ({
  found: { device: { name: "Siddharth's Mac", platform: "macOS" }, userCode: "ABCD-1234", expiresAt: 0 } as Record<string, unknown>,
  approve: vi.fn(async (_code: string, _scope?: string) => ({})),
  deny: vi.fn(async (_code: string) => ({})),
  moved: [] as string[],
  query: "code=ABCD-1234",
  hop: vi.fn(async (_code: string) => ({ url: "http://127.0.0.1:49321/dusk-signin?code=ABCD-1234&grant=g" })),
  skipped: vi.fn(async (_code: string, _why: string) => ({})),
}));
vi.mock("../data/session", () => ({ useSession: () => ({ account: { id: "a", email: "person@qa.dusk.test" }, toast: () => {} }) }));
vi.mock("../data/cloud", () => ({ useCloud: () => ({ account: null, finishOnboarding: async () => {} }) }));
vi.mock("../lib/flow-note", () => ({ setFlowNote: () => {} }));
vi.mock("../lib/router", () => ({ useLocation: () => ({ query: new URLSearchParams(state.query) }), navigate: (path: string) => void state.moved.push(path) }));
vi.mock("../lib/api", () => ({
  api: { deviceLookup: async () => state.found, deviceApprove: state.approve, deviceDeny: state.deny, deviceHop: state.hop, deviceHopSkipped: state.skipped },
  ApiError: class extends Error { status = 410 },
}));

const roots: Root[] = [];
afterEach(async () => { for (const root of roots.splice(0)) await act(async () => root.unmount()); document.body.innerHTML = ""; state.moved = []; state.query = "code=ABCD-1234"; sessionStorage.clear(); vi.clearAllMocks(); vi.restoreAllMocks(); });

async function open() {
  const { DeviceApprovalPage } = await import("./DeviceApproval");
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  roots.push(root);
  await act(async () => root.render(createElement(DeviceApprovalPage)));
  return host;
}
const press = (host: HTMLElement, label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(label))!;

test("approving shows a signed-in step with an open dusk bot button and no automatic redirect", async () => {
  const host = await open();
  await act(async () => press(host, "approve").click());
  expect(state.approve).toHaveBeenCalledWith("ABCD-1234");
  expect(state.moved).toEqual([]);
  expect(host.textContent).toContain("you're signed in");
  expect(host.querySelector("[data-back-to-app]")?.textContent).toBe("open dusk bot");
  expect(host.querySelector<HTMLAnchorElement>("[data-back-to-app]")?.getAttribute("href")).toBe("duskbot://open");
});

test("deny is a quiet text action after the approve button, not a second button", async () => {
  const host = await open();
  const approve = press(host, "approve"), deny = host.querySelector<HTMLButtonElement>("[data-deny]")!;
  expect(deny.className).not.toContain("hover-btn");
  expect(deny.textContent).toBe("that wasn't me, deny");
  expect(approve.compareDocumentPosition(deny) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await act(async () => deny.click());
  expect(state.deny).toHaveBeenCalledWith("ABCD-1234");
  expect(host.textContent).toContain("sign-in denied");
});

test("a brand new account carries on to its first steps instead", async () => {
  state.found = { ...state.found, created: true };
  const host = await open();
  await act(async () => press(host, "approve").click());
  expect(state.moved).toEqual(["/"]);
  state.found = { device: { name: "Siddharth's Mac", platform: "macOS" }, userCode: "ABCD-1234", expiresAt: 0 };
});

test("never approves a device on its own, even right after signing up through the link, and names the account it signs in as", async () => {
  state.found = { ...state.found, fresh: true, created: true };
  const host = await open();
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.approve).not.toHaveBeenCalled();
  expect(press(host, "approve")).toBeTruthy();
  expect(host.textContent).toContain("person@qa.dusk.test");
  expect(host.textContent).toContain("Siddharth's Mac");
});

const plain = { device: { name: "Siddharth's Mac", platform: "macOS" }, userCode: "ABCD-1234", expiresAt: 0 };
const desktopAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

test("the app on this computer takes the sign-in itself: no approve page, the browser goes to its listener", async () => {
  state.found = { ...plain, created: true, hop: true };
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(desktopAgent);
  const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
  const host = await open();
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.hop).toHaveBeenCalledWith("ABCD-1234");
  expect(assign).toHaveBeenCalledWith("http://127.0.0.1:49321/dusk-signin?code=ABCD-1234&grant=g");
  expect(host.textContent).not.toContain("approve");
  expect(state.approve).not.toHaveBeenCalled();
  expect(JSON.parse(sessionStorage.getItem("dusk.desktopHop")!)).toMatchObject({ code: "ABCD-1234", created: true });
  state.found = plain;
});

test("back from the app, a new account goes on to its first steps (name, then plan) and an account step to where it said", async () => {
  state.query = "code=ABCD-1234&signed=1";
  sessionStorage.setItem("dusk.desktopHop", JSON.stringify({ code: "ABCD-1234", device: plain.device, created: true }));
  await open();
  expect(state.moved).toEqual(["/"]);
  expect(sessionStorage.getItem("dusk.fromApp")).toBe("1");
  state.moved = [];
  sessionStorage.setItem("dusk.desktopHop", JSON.stringify({ code: "ABCD-1234", device: plain.device, next: "/billing?plan=pro&from=app" }));
  await open();
  expect(state.moved).toEqual(["/billing?plan=pro&from=app"]);
});

test("back from the app with an existing account: you're signed in, never a question; a note for another code is not trusted", async () => {
  state.query = "code=ABCD-1234&signed=1";
  sessionStorage.setItem("dusk.desktopHop", JSON.stringify({ code: "OTHER-CODE1", device: plain.device, next: "/billing" }));
  const host = await open();
  expect(state.moved).toEqual([]);
  expect(host.textContent).toContain("you're signed in");
  expect(host.textContent).not.toContain("approve");
});

test("a hop the app refused, or a phone, gets the approve page and tells the server why", async () => {
  state.found = { ...plain, hop: true };
  state.query = "code=ABCD-1234&hop=failed";
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(desktopAgent);
  let host = await open();
  expect(state.skipped).toHaveBeenCalledWith("ABCD-1234", "failed");
  expect(press(host, "approve")).toBeTruthy();
  state.query = "code=ABCD-1234";
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148");
  host = await open();
  expect(state.skipped).toHaveBeenCalledWith("ABCD-1234", "mobile");
  expect(state.hop).not.toHaveBeenCalled();
  expect(press(host, "approve")).toBeTruthy();
  state.found = plain;
});

test("admin access says what it gives, asks with its own scope, and warns when it was asked for from elsewhere", async () => {
  state.found = { ...plain, device: { name: "dusk admin mcp on mac", platform: "darwin" }, scope: "admin" };
  let host = await open();
  expect(host.textContent).toContain("give this tool admin access?");
  expect(host.textContent).toContain("change plans, money and clouds as person@qa.dusk.test");
  expect(host.querySelector("[role=alert]")).toBeNull();
  await act(async () => press(host, "approve").click());
  expect(state.approve).toHaveBeenCalledWith("ABCD-1234", "admin");
  expect(host.textContent).toContain("admin access is on");
  expect(host.querySelector("[data-back-to-app]")).toBeNull();
  state.found = { ...state.found, elsewhere: true };
  host = await open();
  expect(host.querySelector("[role=alert]")?.textContent).toContain("a different network than yours");
  state.found = plain;
});
