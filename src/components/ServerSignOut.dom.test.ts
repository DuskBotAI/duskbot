// @vitest-environment happy-dom
import { act, createElement, Fragment } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { SessionState } from "@/lib/session";
import { useServerSignOut } from "./ServerSignOut";

const logout = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ signOutServerSession: logout }));
vi.mock("./ConfirmDialog", () => ({ ConfirmDialog: (p: { open: boolean; body: import("react").ReactNode; pending: boolean; onConfirm(): void; onCancel(): void }) => p.open ? createElement("div", { role: "dialog" }, p.body, createElement("button", { disabled: p.pending, onClick: p.onConfirm }, "Confirm"), createElement("button", { disabled: p.pending, onClick: p.onCancel }, "Cancel")) : null }));
const session: SessionState = { kind: "session", id: "fixture", label: "browser", scopes: ["client"], expiresAt: 1 };
let root: Root | undefined;
function Fixture({ state }: { state: SessionState | null }) {
  const signOut = useServerSignOut(state);
  return createElement(Fragment, null, signOut.request && createElement("button", { onClick: signOut.request }, "Sign out"), signOut.dialog);
}
async function mount(state: SessionState | null) {
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById("root")!);
  await act(async () => root!.render(createElement(Fixture, { state })));
}
async function click(text: string) {
  await act(async () => [...document.querySelectorAll("button")].find(b => b.textContent === text)!.click());
}
afterEach(async () => { await act(async () => root?.unmount()); root = undefined; vi.restoreAllMocks(); vi.clearAllMocks(); delete window.duskDesktop; });

it("offers browser logout to chat-only sessions, but leaves cancellation signed in", async () => {
  await mount(session); await click("Sign out"); await click("Cancel");
  expect(logout).not.toHaveBeenCalled(); expect(document.querySelector('[role="dialog"]')).toBeNull();
});
it.each([null, { kind: "loopback" } as SessionState, { kind: "unreachable", error: "offline" } as SessionState])("does not offer session logout without a browser session: %j", async state => {
  await mount(state); expect(document.querySelector("button")).toBeNull();
});
it("keeps the desktop account flow separate", async () => {
  window.duskDesktop = {} as NonNullable<Window["duskDesktop"]>;
  await mount(session); expect(document.querySelector("button")).toBeNull();
});
it("shows a failed request and permits retry without navigating away", async () => {
  const navigate = vi.spyOn(window.location, "replace").mockImplementation(() => {});
  logout.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(undefined);
  await mount(session); await click("Sign out"); await click("Confirm");
  expect(document.querySelector('[role="alert"]')?.textContent).toContain("Could not sign out");
  expect(navigate).not.toHaveBeenCalled(); await click("Confirm");
  expect(navigate).toHaveBeenCalledWith("/pair"); expect(logout).toHaveBeenCalledTimes(2);
});
it("waits for revocation before leaving and prevents duplicate requests", async () => {
  const navigate = vi.spyOn(window.location, "replace").mockImplementation(() => {});
  let finish!: () => void;
  logout.mockReturnValue(new Promise<void>(resolve => { finish = resolve; }));
  await mount(session); await click("Sign out"); await click("Confirm"); await click("Confirm");
  expect(logout).toHaveBeenCalledOnce(); expect(navigate).not.toHaveBeenCalled();
  await act(async () => finish()); expect(navigate).toHaveBeenCalledWith("/pair");
});
