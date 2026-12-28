// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = vi.hoisted(() => ({
  found: { device: { name: "Siddharth's Mac", platform: "macOS" }, userCode: "ABCD-1234", expiresAt: 0 } as Record<string, unknown>,
  approve: vi.fn(async (_code: string) => ({})),
  approveAdmin: vi.fn(async (_code: string, _typed: string) => ({})),
  signOut: vi.fn(async () => ({})),
  setAccount: vi.fn(),
  deny: vi.fn(async (_code: string) => ({})),
  moved: [] as string[],
  query: "code=ABCD-1234",
  hop: vi.fn(async (_code: string) => ({ url: "http://127.0.0.1:49321/dusk-signin?code=ABCD-1234&grant=g" })),
  skipped: vi.fn(async (_code: string, _why: string) => ({})),
}));
vi.mock("../data/session", () => ({ useSession: () => ({ account: { id: "a", email: "person@qa.dusk.test" }, setAccount: state.setAccount, toast: () => {} }) }));
vi.mock("../data/cloud", () => ({ useCloud: () => ({ account: null, finishOnboarding: async () => {} }) }));
vi.mock("../lib/flow-note", () => ({ setFlowNote: () => {} }));
vi.mock("../lib/router", () => ({ useLocation: () => ({ query: new URLSearchParams(state.query) }), navigate: (path: string) => void state.moved.push(path) }));
vi.mock("../lib/api", () => ({
  api: { deviceLookup: async () => state.found, deviceApprove: state.approve, deviceApproveAdmin: state.approveAdmin, signOut: state.signOut, deviceDeny: state.deny, deviceHop: state.hop, deviceHopSkipped: state.skipped },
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

const adminAsk = { ...plain, device: { name: "dusk admin mcp on mac", platform: "darwin" }, scope: "admin" };
const type = async (host: HTMLElement, value: string) => {
  const input = host.querySelector<HTMLInputElement>("#approval-code")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); });
};

test("admin access says what it gives, never shows a code, and approves only with the one typed from the terminal", async () => {
  state.found = adminAsk;
  const host = await open();
  expect(host.textContent).toContain("give this tool admin access?");
  expect(host.textContent).toContain("change plans, money and clouds as person@qa.dusk.test");
  expect(host.textContent).not.toContain("ABCD-1234");
  expect(host.querySelector("[data-network-warning]")).toBeNull();
  expect((press(host, "approve") as HTMLButtonElement).disabled).toBe(true);
  await type(host, "k7m2qx");
  await act(async () => press(host, "approve").click());
  expect(state.approveAdmin).toHaveBeenCalledWith("ABCD-1234", "k7m2qx");
  expect(state.approve).not.toHaveBeenCalled();
  expect(host.textContent).toContain("admin access is on");
  expect(host.querySelector("[data-back-to-app]")).toBeNull();
  state.found = plain;
});

test("admin access warns unless it was asked for from this same network", async () => {
  state.found = { ...adminAsk, network: "other" };
  expect((await open()).querySelector("[data-network-warning]")?.textContent).toContain("a different network than yours");
  state.found = { ...adminAsk, network: "unknown" };
  expect((await open()).querySelector("[data-network-warning]")?.textContent).toContain("can't tell");
  state.found = plain;
});

test("admin access asks an old sign-in to sign in again first", async () => {
  state.found = { ...adminAsk, reauth: true };
  const host = await open();
  expect(host.querySelector("#approval-code")).toBeNull();
  expect(press(host, "approve")).toBeUndefined();
  await act(async () => press(host, "sign in again").click());
  expect(state.signOut).toHaveBeenCalled();
  expect(state.setAccount).toHaveBeenCalledWith(null);
  state.found = plain;
});
