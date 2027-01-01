// @vitest-environment happy-dom
// The Simple model menu in a real DOM, where effects run, focus moves and the menu floats in a portal.
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot, InstanceInfo } from "@/state/store";

const fixture = vi.hoisted(() => ({
  advanced: false,
  instances: [] as InstanceInfo[],
  bots: [] as Bot[],
  dispatch: vi.fn(),
  refreshModels: vi.fn(() => Promise.resolve()),
  refreshInstances: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/state/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/state/store")>()),
  useStore: () => ({
    state: { instances: fixture.instances, bots: fixture.bots, modelVariantSessions: {}, config: {} },
    dispatch: fixture.dispatch,
    refreshInstances: fixture.refreshInstances,
    refreshModels: fixture.refreshModels,
  }),
}));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
// the connect itself (connect-flow) has its own tests; here only that the picker starts it and shows its stages in place
const connect = vi.hoisted(() => ({ start: vi.fn(), cancel: vi.fn() }));
vi.mock("./onboarding/SignInPill", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./onboarding/SignInPill")>()),
  useConnectFlow: () => ({ state: { stage: "preparing", since: Date.now() }, target: null, start: connect.start, cancel: connect.cancel,
    retry: () => {}, openAgain: () => {}, submit: () => {} }),
}));
vi.mock("./Avatar", () => ({ BotAvatar: () => null }));

const { ModelPicker } = await import("./ModelPicker");
const { DIALOG_LEAVE_MS } = await import("./onboarding/ConnectAi");

type Option = InstanceInfo["models"]["options"][number];
const claude = (options: Option[], authenticated = true): InstanceInfo => ({
  instanceId: "claude", driverKind: "claudeAgent", displayName: "Claude", access: "subscription",
  snapshot: { state: "available", version: "2.1.300", authenticated },
  models: { default: options[0]!.id, options },
  capabilities: { effortLevels: ["low", "medium", "high"] },
});
const three: Option[] = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
];
const scout = (model = "claude-opus-5-5"): Bot => ({
  id: "scout", threadId: "thread-scout", name: "Scout", title: "", description: "", notifications: true,
  color: "green", unread: false, messages: [], modelSelection: { instanceId: "claude", model },
});
const numbered = (count: number): Option[] => Array.from({ length: count }, (_, index) => ({ id: `model-${index}`, label: `Model ${index}` }));
/** The thread runs `threadModel` on its own; the bot's own model is `botModel`; `others` threads keep their own models too. */
function ownModelThread(threadModel: string, botModel: string, others: Array<[string, string]> = []): Bot {
  const own = (threadId: string, model: string) => ({ threadId, title: threadId, createdAt: 1, modelSelection: { instanceId: "claude", model }, followsBotModel: false });
  fixture.bots = [{ ...scout(botModel), tasks: [own("thread-scout", threadModel), ...others.map(([threadId, model]) => own(threadId, model))] }];
  return scout(threadModel);
}

let host: HTMLDivElement;
let root: Root;
const parentKey = vi.fn();
const render = (bot = scout()) => flushSync(() => root.render(createElement("div", { onKeyDown: (event: { key: string }) => parentKey(event.key) },
  createElement(ModelPicker, { bot, threadId: bot.threadId }))));
const settle = async () => {
  for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};
const chip = () => host.querySelector<HTMLButtonElement>('[data-tour="model"]')!;
const menu = () => document.querySelector<HTMLElement>("[data-model-picker-content]");
const focused = () => document.activeElement as HTMLElement | null;
const press = (key: string, target: Element | null = focused(), init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  flushSync(() => target!.dispatchEvent(event));
  return event;
};
const type = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  flushSync(() => input.dispatchEvent(new Event("input", { bubbles: true })));
};
const openWith = async (key: "ArrowDown" | "click") => {
  chip().focus();
  if (key === "click") flushSync(() => chip().click());
  else press(key, chip());
  await settle();
};

beforeEach(() => {
  fixture.advanced = false;
  fixture.bots = [];
  fixture.instances = [claude(three)];
  fixture.dispatch.mockReset();
  connect.start.mockReset();
  connect.cancel.mockReset();
  parentKey.mockReset();
  document.documentElement.dataset.reducedMotion = "true";
  vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render();
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
});

describe("choosing a model with the keyboard", () => {
  it("opens from the chip, starts on the current model, moves with the arrows and picks with Enter", async () => {
    fixture.instances = [{ ...claude(three), capabilities: {} }];
    render();
    await openWith("ArrowDown");
    expect(menu()).not.toBeNull();
    expect(host.contains(menu())).toBe(false);
    expect(focused()?.hasAttribute("data-current-model")).toBe(true);
    expect(chip().getAttribute("aria-expanded")).toBe("true");

    press("ArrowDown");
    expect(focused()?.textContent).toBe("Sonnet 5.5");
    press("ArrowDown");
    expect(focused()?.textContent).toBe("Haiku 5.5");
    press("ArrowUp");
    press("Enter");
    await settle();

    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({
      type: "setModel", selection: expect.objectContaining({ model: "claude-sonnet-5-5" }),
    }));
    expect(menu()).toBeNull();
    expect(focused()).toBe(chip());
  });

  it("closes on Enter right after opening, from the checked row it starts on, changing nothing", async () => {
    render(ownModelThread("claude-sonnet-5-5", "claude-opus-5-5", [["kept", "claude-haiku-5-5"]]));
    await openWith("ArrowDown");
    expect(focused()?.hasAttribute("data-current-model")).toBe(true);
    press("Enter");
    await settle();
    expect(fixture.dispatch).not.toHaveBeenCalled();
    expect(menu()).toBeNull();
    expect(focused()).toBe(chip());
    expect(document.querySelector("[data-thread-models-notice]")).toBeNull();
  });

  it("keeps a Space inside a name being typed, instead of pressing the row it has reached", async () => {
    render(scout("claude-sonnet-5-5"));
    await openWith("click");
    press("o");
    expect(focused()?.textContent).toBe("Opus 5.5");
    press("p");
    expect(press(" ").defaultPrevented).toBe(true);
    expect(focused()?.textContent).toBe("Opus 5.5");
    expect(fixture.dispatch).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
  });

  it("wraps around the rows, and jumps to a row by the letters typed", async () => {
    await openWith("click");
    press("ArrowUp");
    expect(focused()?.hasAttribute("data-picker-more")).toBe(true);
    press("ArrowDown");
    expect(focused()?.hasAttribute("data-current-model")).toBe(true);
    press("h");
    expect(focused()?.textContent).toBe("Haiku 5.5");
    press("End");
    expect(focused()?.hasAttribute("data-picker-more")).toBe(true);
    press("Home");
    expect(focused()?.hasAttribute("data-current-model")).toBe(true);
  });

  it("opens the thinking selector with the arrow keys, moves through its levels and applies one only on Enter, closing the menu", async () => {
    await openWith("click");
    const trigger = document.querySelector<HTMLElement>("[data-effort-trigger]")!;
    trigger.focus();
    press("ArrowDown");
    expect(document.querySelector("[data-effort-listbox]")).not.toBeNull();
    expect(focused()?.getAttribute("role")).toBe("listbox");
    press("ArrowDown");
    press("ArrowDown");
    expect(fixture.dispatch).not.toHaveBeenCalled();
    press("Enter");
    await settle();
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ selection: expect.objectContaining({ effort: "medium" }) }));
    expect(menu()).toBeNull();
    expect(focused()).toBe(chip());
  });

  it("sets a thinking level and closes the menu in one click", async () => {
    await openWith("click");
    flushSync(() => document.querySelector<HTMLElement>("[data-effort-trigger]")!.click());
    flushSync(() => document.querySelector<HTMLElement>('[data-effort-option="high"]')!.click());
    await settle();
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ selection: expect.objectContaining({ effort: "high" }) }));
    expect(menu()).toBeNull();
    expect(chip().getAttribute("aria-expanded")).toBe("false");
    expect(focused()).toBe(chip());
  });

  it("closes the menu without a write when the thinking level already set is clicked again", async () => {
    render({ ...scout(), modelSelection: { instanceId: "claude", model: "claude-opus-5-5", effort: "low" } });
    await openWith("click");
    flushSync(() => document.querySelector<HTMLElement>("[data-effort-trigger]")!.click());
    flushSync(() => document.querySelector<HTMLElement>('[data-effort-option="low"]')!.click());
    await settle();
    expect(fixture.dispatch).not.toHaveBeenCalled();
    expect(menu()).toBeNull();
  });

  it("closes only the thinking selector on Escape, leaving the model menu open", async () => {
    await openWith("click");
    const trigger = document.querySelector<HTMLElement>("[data-effort-trigger]")!;
    flushSync(() => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    press("Escape");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(menu()).not.toBeNull();
    expect(focused()).toBe(trigger);
  });

  it("clears a search with Escape before closing, keeps every Escape from the panel around it, and returns focus to the chip", async () => {
    fixture.instances = [{ ...claude(numbered(14)), capabilities: {} }];
    render(scout("model-0"));
    await openWith("click");
    const search = document.querySelector<HTMLInputElement>("[data-menu-search]")!;
    expect(focused()).toBe(search);
    expect(press("Enter", search).defaultPrevented).toBe(true);
    expect(fixture.dispatch).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
    type(search, "model 1");
    expect(document.querySelectorAll('[data-simple-provider] [data-menu-row]')).toHaveLength(5);
    press("Enter", search);
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ selection: expect.objectContaining({ model: "model-1" }) }));
    await openWith("click");
    type(document.querySelector<HTMLInputElement>("[data-menu-search]")!, "model 1");
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(document.querySelector<HTMLInputElement>("[data-menu-search]")!.value).toBe("");
    expect(menu()).not.toBeNull();
    press("Escape");
    await settle();
    expect(menu()).toBeNull();
    expect(focused()).toBe(chip());
    expect(parentKey).not.toHaveBeenCalledWith("Escape");
  });

  it("closes when Tab leaves its last stop, and hands focus back to the chip", async () => {
    await openWith("click");
    const stops = [...menu()!.querySelectorAll<HTMLElement>("button:not([disabled]), input, [tabindex=\"0\"]")];
    stops.at(-1)!.focus();
    expect(press("Tab").defaultPrevented).toBe(true);
    await settle();
    expect(menu()).toBeNull();
    expect(focused()).toBe(chip());
  });

  it("hands a provider that needs signing in to Connect an AI on its card, with nothing started, and Escape there changes nothing", async () => {
    fixture.instances = [{ ...claude(three, false), authentication: { method: "paste-code", signOut: true } }];
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ instances: fixture.instances })));
    try {
      render();
      await openWith("click");
      expect(document.querySelector("[data-simple-set-up]")).toBeNull();
      const row = document.querySelector<HTMLElement>('[data-picker-connect="claude"]')!;
      expect(row.closest("[data-picker-not-connected]")?.textContent).toContain("Not connected");
      row.focus();
      press("ArrowRight");
      await settle();
      expect(menu()).toBeNull();
      const dialog = document.querySelector<HTMLElement>("[data-connect-ai]")!;
      expect(dialog).not.toBeNull();
      expect(connect.start).not.toHaveBeenCalled();
      const card = dialog.querySelector<HTMLElement>('[data-funnel-ai="claude"]')!;
      expect(card.getAttribute("aria-pressed")).toBe("false");
      expect(document.activeElement).toBe(card);
      press("Escape", dialog);
      await new Promise((resolve) => setTimeout(resolve, DIALOG_LEAVE_MS + 10));
      await settle();
      expect(document.querySelector("[data-connect-ai]")).toBeNull();
      expect(fixture.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "setModel" }));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});


describe("an OpenCode model typed by hand", () => {
  const typed = "venice/deepseek-v4-1-flash-uncensored";
  const opencode: InstanceInfo = {
    instanceId: "opencode", driverKind: "opencodeGo", displayName: "OpenCode", access: "subscription",
    snapshot: { state: "available", version: "1.19.4", authenticated: true },
    models: { default: "opencode/big-pickle", options: [{ id: "opencode/big-pickle", label: "Zen · Big Pickle" }] },
  };
  const onOpenCode = (model: string): Bot => ({ ...scout(), modelSelection: { instanceId: "opencode", model } });

  it.each([false])("is picked from the search box (advanced: %s) and then named as typed by hand", async (advanced) => {
    fixture.advanced = advanced;
    fixture.instances = [opencode];
    render(onOpenCode("opencode/big-pickle"));
    await openWith("click");
    type(document.querySelector<HTMLInputElement>("[data-menu-search]")!, typed);
    const row = [...document.querySelectorAll<HTMLElement>("[data-menu-row]")].find((candidate) => candidate.textContent?.includes("typed by hand"))!;
    flushSync(() => row.click());
    await settle();
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: "setModel", selection: { instanceId: "opencode", model: `typed::${typed}` } }));
    render(onOpenCode(`typed::${typed}`));
    expect(chip().textContent).toContain(`${typed} · typed by hand`);
  });
});

describe("picking a model that has reasoning levels", () => {
  it("selects it and closes the menu in one click, focus back on the chip", async () => {
    await openWith("click");
    const row = [...document.querySelectorAll<HTMLElement>("[data-menu-row]")].find((candidate) => candidate.textContent === "Sonnet 5.5")!;
    flushSync(() => row.click());
    await settle();
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({
      type: "setModel", selection: expect.objectContaining({ model: "claude-sonnet-5-5" }),
    }));
    expect(menu()).toBeNull();
    expect(chip().getAttribute("aria-expanded")).toBe("false");
    expect(focused()).toBe(chip());
  });

  it("selects it and closes the menu on Enter", async () => {
    await openWith("ArrowDown");
    press("ArrowDown");
    expect(focused()?.textContent).toContain("Sonnet 5.5");
    press("Enter");
    await settle();
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({
      type: "setModel", selection: expect.objectContaining({ model: "claude-sonnet-5-5" }),
    }));
    expect(menu()).toBeNull();
    expect(focused()).toBe(chip());
  });

  it("selects a searched-for model and closes the menu on Enter", async () => {
    fixture.instances = [claude(numbered(14))];
    render(scout("model-0"));
    await openWith("click");
    const search = document.querySelector<HTMLInputElement>("[data-menu-search]")!;
    type(search, "model 13");
    press("ArrowDown", search);
    expect(focused()?.textContent).toContain("Model 13");
    press("Enter");
    await settle();
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ selection: expect.objectContaining({ model: "model-13" }) }));
    expect(menu()).toBeNull();
    expect(focused()).toBe(chip());
  });
});

describe("the menu's motion", () => {
  it("pops in from its chip, and pops out held out of reach before it goes", async () => {
    delete document.documentElement.dataset.reducedMotion;
    await openWith("click");
    expect(menu()!.classList.contains("menu-surface")).toBe(true);
    expect(menu()!.classList.contains("animate-pop-in")).toBe(true);
    expect(menu()!.style.transformOrigin).not.toBe("");
    const outside = document.createElement("button");
    document.body.append(outside);
    flushSync(() => outside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    expect(menu()!.classList.contains("animate-pop-out")).toBe(true);
    expect(menu()!.hasAttribute("inert")).toBe(true);
    expect(menu()!.getAttribute("aria-hidden")).toBe("true");
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(menu()).toBeNull();
    outside.remove();
  });
});

describe("the floating menu and the pointer", () => {
  it("stays open for a click inside its portal and closes for one outside, without taking focus", async () => {
    await openWith("click");
    const row = document.querySelector<HTMLElement>("[data-simple-provider] [data-menu-row]")!;
    flushSync(() => row.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    expect(menu()).not.toBeNull();
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    flushSync(() => outside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await settle();
    expect(menu()).toBeNull();
    expect(focused()).toBe(outside);
    outside.remove();
  });

  it("follows its chip to where it settles once the panel around it finishes sliding in", async () => {
    let right = 980;
    vi.spyOn(chip(), "getBoundingClientRect").mockImplementation(() =>
      ({ left: right - 80, right, top: 40, bottom: 72, width: 80, height: 32, x: right - 80, y: 40, toJSON: () => ({}) }) as DOMRect);
    await openWith("click");
    expect(menu()!.style.left).toBe(`${980 - 320}px`);
    right = 952;
    flushSync(() => chip().parentElement!.dispatchEvent(new Event("animationend", { bubbles: true })));
    expect(menu()!.style.left).toBe(`${952 - 320}px`);
    right = 900;
    flushSync(() => menu()!.dispatchEvent(new Event("animationend", { bubbles: true })));
    expect(menu()!.style.left).toBe(`${952 - 320}px`);
  });

  it("moves the keyboard highlight to the row under the mouse once the keyboard is in the list", async () => {
    await openWith("click");
    const rows = [...document.querySelectorAll<HTMLElement>("[data-simple-provider] [data-menu-row]")];
    flushSync(() => rows[1]!.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" })));
    expect(focused()).toBe(rows[1]);
  });
});

describe("a model the organization turned off", () => {
  const blockedThree: Option[] = three.map((option) => option.id === "claude-sonnet-5-5" ? { ...option, orgBlocked: true } : option);
  const row = () => document.querySelector<HTMLButtonElement>("[data-org-blocked]")!;

  for (const advanced of [false]) {
    const name = advanced ? "the full picker" : "the Simple menu";
    it(`${name} keeps it visible, disabled, with the reason, and it cannot be picked`, async () => {
      fixture.advanced = advanced;
      fixture.instances = [claude(blockedThree)];
      render();
      await openWith("click");
      expect(row().disabled).toBe(true);
      expect(row().textContent).toContain("Sonnet 5.5");
      expect(row().textContent).toContain("Turned off by your organization");
      flushSync(() => row().click());
      await settle();
      expect(fixture.dispatch).not.toHaveBeenCalled();
      expect(menu()).not.toBeNull();
    });

    it(`${name}: the arrows go past it`, async () => {
      fixture.advanced = advanced;
      fixture.instances = [claude(blockedThree)];
      render();
      await openWith("ArrowDown");
      press("ArrowDown");
      expect(focused()?.hasAttribute("data-org-blocked")).toBe(false);
      expect(focused()?.textContent).toContain("Haiku 5.5");
    });
  }

  it("a selection the organization turned off shows on the chip and the current row", async () => {
    fixture.instances = [claude(blockedThree)];
    render(scout("claude-sonnet-5-5"));
    expect(chip().querySelector("[data-model-attention]")).not.toBeNull();
    expect(chip().title).toContain("Turned off by your organization");
    await openWith("click");
    expect(document.querySelector("[data-current-model]")?.textContent).toContain("Turned off by your organization");
  });

  it("the current row of a blocked model has nothing to set up: tapping it just closes the menu", async () => {
    fixture.instances = [claude(blockedThree)];
    render(scout("claude-sonnet-5-5"));
    await openWith("click");
    flushSync(() => document.querySelector<HTMLButtonElement>("[data-current-model]")!.click());
    await settle();
    expect(menu()).toBeNull();
    expect(fixture.dispatch).not.toHaveBeenCalled();
  });

});

describe("OpenCode's free models in the menu", () => {
  const freeModels: Option[] = [
    { id: "opencode/beam-free", label: "Zen · Beam Free" },
    { id: "opencode/glm-5.3-flash-free", label: "Zen · Glm 5.3 Flash Free" },
    { id: "opencode/minimax-m3.1-flash-free", label: "Zen · Minimax M3.1 Flash Free" },
    { id: "opencode/longcat-2.5-free", label: "Zen · Longcat 2.5 Free" },
    { id: "opencode/claude-opus-5", label: "Zen · Claude Opus 5" },
    { id: "opencode/gpt-6-sol", label: "Zen · GPT 6 Sol" },
  ];
  const openCode = (): InstanceInfo => ({
    instanceId: "opencodeGo", driverKind: "opencodeGo", displayName: "OpenCode", access: "subscription",
    snapshot: { state: "available", version: "2.3.0", authenticated: true, freeFallback: true },
    models: { default: "opencode/beam-free", options: freeModels },
  });
  const onFree = (model = "opencode/beam-free"): Bot => ({ ...scout(), modelSelection: { instanceId: "opencodeGo", model } });
  const group = () => document.querySelector<HTMLElement>('[data-simple-provider="opencodeGo"]')!;
  const groupRows = () => [...group().querySelectorAll("[data-model-row]")].map((row) => row.textContent);
  const starToggles = () => group().querySelectorAll("[data-star-toggle]").length;

  beforeEach(() => {
    fixture.instances = [openCode(), claude(three)];
  });

  it("reads Free model on the default, then lists the free models by name, never a paid one", async () => {
    render(onFree());
    expect(chip().textContent).toContain("Free model");
    expect(chip().textContent).not.toContain("Beam");
    await openWith("click");
    expect(group().textContent).toContain("OpenCode");
    expect(group().textContent).toContain("Free, no account needed.");
    expect(groupRows()).toEqual(["Glm 5.3 Flash Free", "Minimax M3.1 Flash Free", "Longcat 2.5 Free"]);
    expect(group().textContent).not.toMatch(/Claude Opus 5|GPT 6 Sol/);
    expect(group().querySelector("[data-simple-show-rest]")).toBeNull();
  });

  it("puts Free model first under a free model picked by name, and picks either", async () => {
    render(onFree("opencode/glm-5.3-flash-free"));
    expect(chip().textContent).toContain("Glm 5.3 Flash Free");
    await openWith("click");
    expect(groupRows()).toEqual(["Free model", "Minimax M3.1 Flash Free", "Longcat 2.5 Free"]);
    // named rows take a star, the Free model row doesn't: it follows whichever free model OpenCode lists now
    expect(starToggles()).toBe(2);
    const pick = (name: string) => [...group().querySelectorAll<HTMLButtonElement>("[data-model-row] [data-menu-row]")].find((one) => one.textContent === name)!;
    flushSync(() => pick("Minimax M3.1 Flash Free").click());
    await settle();
    expect(fixture.dispatch).toHaveBeenLastCalledWith(expect.objectContaining({
      type: "setModel", selection: expect.objectContaining({ instanceId: "opencodeGo", model: "opencode/minimax-m3.1-flash-free" }),
    }));
  });
});

describe("a ChatGPT plan account that can't sign in here", () => {
  const plan = (authenticated: boolean): InstanceInfo => ({
    instanceId: "chatgpt", driverKind: "codex", displayName: "ChatGPT plan", access: "subscription",
    snapshot: { state: "available", authenticated, chatgptPlan: true },
    authentication: { method: "browser-pkce" },
    models: { default: "gpt-6-sol", options: [{ id: "gpt-6-sol", label: "GPT-6 Sol" }] },
  });
  const menuText = async () => {
    flushSync(() => root.render(null));
    render();
    await openWith("click");
    return menu()?.textContent ?? "";
  };
  afterEach(() => { delete (window as { duskDesktop?: unknown }).duskDesktop; });

  it("is not offered from a desktop connected to a server, where its sign-in never completes", async () => {
    (window as { duskDesktop?: unknown }).duskDesktop = { remoteClient: { active: true } };
    fixture.instances = [claude(three), plan(false)];
    expect(await menuText()).not.toContain("ChatGPT");
  });

  it("stays where it can sign in, and anywhere once signed in", async () => {
    fixture.instances = [claude(three), plan(false)];
    expect(await menuText()).toContain("ChatGPTNeeds sign-in");
    (window as { duskDesktop?: unknown }).duskDesktop = { remoteClient: { active: true } };
    fixture.instances = [claude(three), plan(true)];
    expect(await menuText()).toContain("GPT-6 Sol");
  });
});

describe("presented mobile sheet layout (asRow)", () => {
  it("constrains the presented picker container with min-h-0 flex-1 so the model list scrolls on Android", () => {
    fixture.instances = [claude(numbered(25))];
    flushSync(() => root.render(createElement(ModelPicker, {
      bot: scout(),
      threadId: "thread-scout",
      contained: true,
      asRow: {
        className: "row",
        present: ({ open, content }) => (open ? createElement("div", { className: "flex min-h-0 flex-1 flex-col overflow-hidden" }, content) : null),
      },
    })));
    const trigger = host.querySelector<HTMLButtonElement>("[data-tour=model]")!;
    flushSync(() => trigger.click());
    const presented = host.querySelector<HTMLElement>("[data-model-picker-content][data-presented]")!;
    expect(presented).not.toBeNull();
    expect(presented.className).toContain("min-h-0");
    expect(presented.className).toContain("flex-1");
    const scroller = presented.querySelector<HTMLElement>("[data-simple-models]")!;
    expect(scroller.className).toContain("min-h-0");
    expect(scroller.className).toContain("flex-1");
    expect(scroller.className).toContain("overflow-y-auto");
  });
});
