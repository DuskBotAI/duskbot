// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const f = vi.hoisted(() => ({ bringAppsHere: vi.fn(async () => {}), track: vi.fn() }));
vi.mock("@/state/store", () => ({ useStore: () => ({ state: { bots: [], config: { profile: {} } }, dispatch: vi.fn() }), api: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track: f.track }));
vi.mock("@/lib/default-bot", () => ({ myDefaultBot: () => undefined, useViewerEmail: () => null }));
vi.mock("../CloudMoveScene", () => ({ CloudMoveScene: () => null }));
vi.mock("@/lib/cloud-firstrun-bring", async (actual) => ({ ...(await actual<typeof import("@/lib/cloud-firstrun-bring")>()), bringAppsHere: f.bringAppsHere }));

const { CloudBringStep, useCloudBringOffered } = await import("./CloudBringStep");
const { forgetCloudFindsForTests } = await import("@/lib/cloud-firstrun-bring");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CURSOR = { id: "setup:cursor", source: "cursor", bots: false, amount: { notes: 0, skills: 12, tools: 2, bots: 0, memories: 0, routines: 0 }, lastUsed: null, activeDays: null };
const OPENCLAW = { id: "bots:openclaw", app: "OpenClaw", bots: true, amount: { notes: 0, skills: 3, tools: 0, bots: 2, memories: 5, routines: 1 }, lastUsed: Date.now(), activeDays: 9 };

function desktop({ computerBots, finds }: { computerBots: number | null; finds: unknown[] }) {
  const notice = { offer: computerBots === null ? { stage: "none", bots: 0 } : { stage: "prompt", bots: computerBots } };
  const bridges = {
    moveOfferAccept: vi.fn(async () => notice),
    moveOfferDismiss: vi.fn(async () => notice),
    bring: vi.fn(async () => ({ apps: [{ app: "OpenClaw" }], setup: { skills: 0, tools: 0, notes: 0, failed: false }, moved: true })),
  };
  (window as unknown as { duskDesktop: unknown }).duskDesktop = {
    platform: "darwin",
    remoteClient: { active: false },
    cloudSendPage: { notice: async () => notice, onNotice: () => () => {}, moveOfferAccept: bridges.moveOfferAccept, moveOfferDismiss: bridges.moveOfferDismiss },
    cloudFirstRunBring: { finds: async () => ({ finds }), bring: bridges.bring },
  };
  return bridges;
}

let root: Root | null = null;
let host: HTMLDivElement;
async function render(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => { root!.render(element); });
  for (let i = 0; i < 4; i += 1) await act(async () => { await Promise.resolve(); });
}

let offered: boolean | null = null;
function Probe() { offered = useCloudBringOffered(true); return null; }

beforeEach(() => { forgetCloudFindsForTests(); offered = null; f.bringAppsHere.mockClear(); });
afterEach(async () => { await act(async () => root?.unmount()); root = null; host?.remove(); });

describe("the cloud's bring step is offered", () => {
  it("for this computer's bots alone", async () => {
    desktop({ computerBots: 3, finds: [] });
    await render(createElement(Probe));
    expect(offered).toBe(true);
  });
  it("for other apps alone", async () => {
    desktop({ computerBots: null, finds: [CURSOR] });
    await render(createElement(Probe));
    expect(offered).toBe(true);
  });
  it("for both", async () => {
    desktop({ computerBots: 2, finds: [CURSOR, OPENCLAW] });
    await render(createElement(Probe));
    expect(offered).toBe(true);
  });
  it("never when nothing is found: the step is skipped", async () => {
    desktop({ computerBots: null, finds: [] });
    await render(createElement(Probe));
    expect(offered).toBe(false);
  });
});

const click = async (selector: string) => {
  await act(async () => { (host.querySelector(selector) as HTMLElement).click(); });
  for (let i = 0; i < 4; i += 1) await act(async () => { await Promise.resolve(); });
};

describe("the step's Continue and Skip", () => {
  it("lists this computer and every app, all chosen", async () => {
    desktop({ computerBots: 2, finds: [CURSOR, OPENCLAW] });
    await render(createElement(CloudBringStep, { onNext: vi.fn() }));
    const rows = [...host.querySelectorAll("[data-cloud-bring-row]")].map((row) => row.getAttribute("data-cloud-bring-row"));
    expect(rows).toEqual(["computer", "bots:openclaw", "setup:cursor"]);
    expect([...host.querySelectorAll<HTMLInputElement>("[data-cloud-bring-pick]")].every((box) => box.checked)).toBe(true);
    expect(host.textContent).toContain("Bots on this Mac");
    expect(host.textContent).toContain("Cursor");
  });

  it("Continue brings the chosen apps with the move's yes, hands their bots to this cloud and goes on", async () => {
    const bridges = desktop({ computerBots: 2, finds: [CURSOR, OPENCLAW] });
    const onNext = vi.fn();
    await render(createElement(CloudBringStep, { onNext }));
    await click("[data-cloud-bring-pick='setup:cursor']");
    await click("[data-funnel-cloud-move]");
    expect(bridges.bring).toHaveBeenCalledWith({ ids: ["bots:openclaw"], move: true });
    expect(f.bringAppsHere).toHaveBeenCalledWith([{ app: "OpenClaw" }], expect.anything());
    expect(onNext).toHaveBeenCalledOnce();
  });

  it("this computer unchecked: its bots stay, the apps still come", async () => {
    const bridges = desktop({ computerBots: 2, finds: [OPENCLAW] });
    await render(createElement(CloudBringStep, { onNext: vi.fn() }));
    await click("[data-cloud-bring-pick='computer']");
    await click("[data-funnel-cloud-move]");
    expect(bridges.bring).toHaveBeenCalledWith({ ids: ["bots:openclaw"], move: false });
    expect(bridges.moveOfferAccept).not.toHaveBeenCalled();
  });

  it("only this computer: the same yes the move offer takes", async () => {
    const bridges = desktop({ computerBots: 2, finds: [] });
    const onNext = vi.fn();
    await render(createElement(CloudBringStep, { onNext }));
    await click("[data-funnel-cloud-move]");
    expect(bridges.moveOfferAccept).toHaveBeenCalledWith("prompt");
    expect(bridges.bring).not.toHaveBeenCalled();
    expect(onNext).toHaveBeenCalledOnce();
  });

  it("a move that doesn't start stays on the step and says so", async () => {
    const bridges = desktop({ computerBots: 2, finds: [OPENCLAW] });
    bridges.bring.mockResolvedValueOnce({ apps: [], setup: { skills: 0, tools: 0, notes: 0, failed: false }, moved: false });
    const onNext = vi.fn();
    await render(createElement(CloudBringStep, { onNext }));
    await click("[data-funnel-cloud-move]");
    expect(onNext).not.toHaveBeenCalled();
    expect(host.querySelector("[role=alert]")).not.toBeNull();
  });

  it("Skip brings nothing, closes the offer and goes on", async () => {
    const bridges = desktop({ computerBots: 2, finds: [OPENCLAW] });
    const onNext = vi.fn();
    await render(createElement(CloudBringStep, { onNext }));
    await click("[data-funnel-later]");
    expect(bridges.bring).not.toHaveBeenCalled();
    expect(bridges.moveOfferAccept).not.toHaveBeenCalled();
    expect(bridges.moveOfferDismiss).toHaveBeenCalledWith("prompt");
    expect(onNext).toHaveBeenCalledOnce();
  });

  it("nothing left chosen: Continue is Skip", async () => {
    const bridges = desktop({ computerBots: null, finds: [OPENCLAW] });
    const onNext = vi.fn();
    await render(createElement(CloudBringStep, { onNext }));
    await click("[data-cloud-bring-pick='bots:openclaw']");
    await click("[data-funnel-cloud-move]");
    expect(bridges.bring).not.toHaveBeenCalled();
    expect(onNext).toHaveBeenCalledOnce();
  });
});
