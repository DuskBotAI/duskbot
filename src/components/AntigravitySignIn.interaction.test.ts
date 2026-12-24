import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  values: [] as unknown[], index: 0,
  api: vi.fn(), refreshInstances: vi.fn(), refreshModels: vi.fn(), openExternal: vi.fn(), copyText: vi.fn(),
}));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = fixture.index++;
    if (!(index in fixture.values)) fixture.values[index] = initial;
    return [fixture.values[index], (next: unknown) => { fixture.values[index] = typeof next === "function" ? (next as (value: unknown) => unknown)(fixture.values[index]) : next; }];
  },
  useEffect: () => {},
  useRef: (current: unknown) => ({ current }),
}));
vi.mock("@/state/store", async (original) => ({
  ...await original<typeof import("@/state/store")>(), api: fixture.api,
  useStore: () => ({ refreshInstances: fixture.refreshInstances, refreshModels: fixture.refreshModels }),
}));
const { ApiError } = await import("@/state/store");
const { ManagedEngineSetup } = await import("./EngineSetup");

type Node = ReactElement<{
  children?: ReactNode;
  onClick?: () => void;
  onSubmit?: (event: { preventDefault: () => void }) => void;
  "data-antigravity-open"?: string;
  "data-antigravity-copy-link"?: string;
  "data-antigravity-cancel"?: string;
}>;
function nodes(tree: ReactNode): Node[] {
  return Children.toArray(tree).flatMap((child) => isValidElement(child) ? [child as Node, ...nodes((child as Node).props.children)] : []);
}
const engine = {
  instanceId: "antigravity", driverKind: "antigravityAgent", displayName: "Antigravity",
  models: { default: "x", options: [] }, snapshot: { state: "available" as const, authenticated: false },
  authentication: { method: "paste-code" as const },
};
function render() {
  fixture.index = 0;
  return nodes(ManagedEngineSetup({ instance: engine as never, signInOnly: true }));
}
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const [, ERROR, FLOW, CODE, COPY_STATUS] = [0, 1, 2, 3, 4];
const link = (state: string) => `https://accounts.google.com/o/oauth2/auth?response_type=code&state=${state}`;

async function signIn() {
  render().find((node) => node.type === "button")!.props.onClick!();
  await flush();
}
async function openInBrowser() {
  render().find((node) => node.type === "button" && node.props["data-antigravity-open"] !== undefined)!.props.onClick!();
  await flush();
}
async function copyLink() {
  render().find((node) => node.type === "button" && node.props["data-antigravity-copy-link"] !== undefined)!.props.onClick!();
  await flush();
}
async function cancelSignIn() {
  render().find((node) => node.type === "button" && node.props["data-antigravity-cancel"] !== undefined)!.props.onClick!();
  await flush();
}
async function paste(code: string) {
  fixture.values[CODE] = code;
  render().find((node) => node.type === "form")!.props.onSubmit!({ preventDefault: () => {} });
  await flush();
}

beforeEach(() => {
  vi.clearAllMocks();
  fixture.values = [];
  fixture.refreshInstances.mockResolvedValue(undefined);
  fixture.refreshModels.mockResolvedValue(undefined);
  fixture.copyText.mockResolvedValue(true);
  vi.stubGlobal("window", { setTimeout, clearTimeout, setInterval, clearInterval, duskDesktop: { openExternal: fixture.openExternal, copyText: fixture.copyText } });
});
afterEach(() => vi.unstubAllGlobals());

it("offers Open in browser and Copy link instead of auto-opening the default browser", async () => {
  fixture.api.mockResolvedValueOnce({ auth: { phase: "waiting", flowId: "one", authorizationUrl: link("one"), expiresAt: null } });
  await signIn();
  expect(fixture.openExternal).not.toHaveBeenCalled();
  expect(fixture.values[FLOW]).toMatchObject({ flowId: "one", authorizationUrl: link("one") });

  await copyLink();
  expect(fixture.copyText).toHaveBeenCalledWith(link("one"));
  expect(fixture.values[COPY_STATUS]).toBe("copied");
  expect(fixture.openExternal).not.toHaveBeenCalled();

  await openInBrowser();
  expect(fixture.openExternal).toHaveBeenCalledTimes(1);
  expect(fixture.openExternal).toHaveBeenCalledWith(link("one"));
  expect(fixture.api).toHaveBeenCalledTimes(1);
});

it("drops a sign-in the server ended, so one press starts a new one and the old code is not sent again", async () => {
  fixture.api.mockResolvedValueOnce({ auth: { phase: "waiting", flowId: "one", authorizationUrl: link("one"), expiresAt: null } });
  await signIn();
  fixture.api.mockRejectedValueOnce(new ApiError("Google didn't accept that code.", 500));
  await paste("4/0A-old");
  expect(fixture.values[FLOW]).toBeNull();
  expect(fixture.values[CODE]).toBe("");
  expect(render().some((node) => node.type === "form")).toBe(false);
  expect(fixture.values[ERROR]).toMatchObject({ from: "complete" });

  fixture.api.mockResolvedValueOnce({ auth: { phase: "waiting", flowId: "two", authorizationUrl: link("two"), expiresAt: null } });
  await signIn();
  expect(fixture.openExternal).not.toHaveBeenCalled();
  expect(fixture.values[FLOW]).toMatchObject({ flowId: "two" });
  await openInBrowser();
  expect(fixture.openExternal).toHaveBeenLastCalledWith(link("two"));
});

it("keeps the sign-in open after a paste turned away before use (400)", async () => {
  fixture.api.mockResolvedValueOnce({ auth: { phase: "waiting", flowId: "one", authorizationUrl: link("one"), expiresAt: null } });
  await signIn();
  fixture.api.mockRejectedValueOnce(new ApiError("That code is from an earlier Google page.", 400));
  await paste("https://antigravity.google/oauth-callback?code=x&state=old");
  expect(fixture.values[FLOW]).toMatchObject({ flowId: "one" });
  expect(render().some((node) => node.type === "form")).toBe(true);
});

it("opening Google in the browser keeps what was typed; cancelling and starting a new sign-in clears it", async () => {
  fixture.api.mockResolvedValueOnce({ auth: { phase: "waiting", flowId: "one", authorizationUrl: link("one"), expiresAt: null } });
  await signIn();
  fixture.values[CODE] = "4/0A-half";
  await openInBrowser();
  expect(fixture.values[CODE]).toBe("4/0A-half");
  fixture.api.mockResolvedValueOnce({ ok: true });
  await cancelSignIn();
  expect(fixture.api).toHaveBeenLastCalledWith("/api/instances/antigravity/auth/cancel", { method: "POST", body: JSON.stringify({ flowId: "one" }) });
  expect(fixture.values[FLOW]).toBeNull();
  expect(fixture.values[CODE]).toBe("");
  fixture.api.mockResolvedValueOnce({ auth: { phase: "waiting", flowId: "two", authorizationUrl: link("two"), expiresAt: null } });
  await signIn();
  expect(fixture.values[CODE]).toBe("");
});

it("says so when the browser did not open, and keeps the link to copy", async () => {
  fixture.api.mockResolvedValueOnce({ auth: { phase: "waiting", flowId: "one", authorizationUrl: link("one"), expiresAt: null } });
  await signIn();
  fixture.openExternal.mockRejectedValueOnce(new Error("no handler for https"));
  await openInBrowser();
  expect(fixture.values[ERROR]).toMatchObject({ from: "signin", text: "Couldn't open your browser. Copy the link and open it there." });
  expect(fixture.values[FLOW]).toMatchObject({ flowId: "one" });
  expect(render().some((node) => node.props["data-antigravity-copy-link"] !== undefined)).toBe(true);
});
