// @vitest-environment happy-dom
// A conversation's or routine's own AI and backup, picked with the bot's backup menu.
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot, InstanceInfo } from "@/state/store";

const fixture = vi.hoisted(() => ({ instances: [] as InstanceInfo[] }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return {
    ...original,
    useStore: () => ({
      state: { ...original.initialState, instances: fixture.instances },
      dispatch: vi.fn(),
      refreshInstances: () => Promise.resolve(),
      refreshModels: () => Promise.resolve(),
    }),
  };
});
vi.mock("../Avatar", () => ({ BotAvatar: () => null, MausAvatar: () => null }));

const { BackupPill, MainAiPill } = await import("./OwnModelPills");

const engine = (instanceId: string, displayName: string, driverKind: string, models: Array<[string, string]>): InstanceInfo => ({
  instanceId, displayName, driverKind, access: "subscription", enabled: true,
  snapshot: { state: "available", version: "1", authenticated: true },
  models: { default: models[0]![0], options: models.map(([id, label]) => ({ id, label })) },
}) as unknown as InstanceInfo;

const claude = engine("claude", "Claude", "claudeAgent", [["claude-sonnet-5", "Claude Sonnet 5"]]);
const codex = engine("codex", "Codex", "codex", [["gpt-5.5", "GPT-5.5"]]);

const bot: Bot = {
  id: "scout", threadId: "thread-scout", name: "Scout", title: "", description: "", soul: "",
  notifications: true, color: "green", unread: false, messages: [],
  modelSelection: { instanceId: "claude", model: "claude-sonnet-5" },
  fallback: [{ instanceId: "codex", model: "gpt-5.5" }],
};

let host: HTMLDivElement;
let root: Root;
const onChange = vi.fn();
const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};
const click = (element: Element | null | undefined) => {
  if (!element) throw new Error("nothing to click");
  flushSync(() => element.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })));
};
const menu = () => document.querySelector<HTMLElement>("[data-backup-menu]");
const mode = (name: string) => menu()?.querySelector<HTMLElement>(`[data-backup-mode=${name}]`);
const modelRow = (label: string) => [...(menu()?.querySelectorAll<HTMLElement>("[data-menu-row]") ?? [])]
  .find((row) => row.getAttribute("aria-label")?.startsWith(label));
const backup = (value: Bot["fallback"]) => flushSync(() => root.render(createElement(BackupPill, { bot, value, onChange })));

beforeEach(() => {
  fixture.instances.splice(0, fixture.instances.length, claude, codex);
  onChange.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

describe("a conversation's backup", () => {
  it("follows the bot until one is picked, and says so", async () => {
    backup(undefined);
    const pill = host.querySelector<HTMLButtonElement>("[data-panel-action=own-backup]")!;
    expect(pill.textContent).toBe("Same as Scout");
    expect(pill.getAttribute("aria-label")).toBe("Backup AI: Same as Scout");
    click(pill);
    await settle();
    expect(pill.getAttribute("aria-expanded")).toBe("true");
    expect(mode("automatic")?.textContent).toBe("Same as Scout");
    expect(mode("automatic")?.getAttribute("aria-pressed")).toBe("true");
    expect(modelRow("Claude Sonnet 5")).toBeUndefined();
    click(modelRow("GPT-5.5"));
    expect(onChange).toHaveBeenCalledWith([{ instanceId: "codex", model: "gpt-5.5" }]);
  });

  it("can be No backup, and back to the bot's", async () => {
    backup([]);
    const pill = host.querySelector<HTMLButtonElement>("[data-panel-action=own-backup]")!;
    expect(pill.textContent).toBe("No backup");
    click(pill);
    await settle();
    expect(mode("none")?.getAttribute("aria-pressed")).toBe("true");
    click(mode("automatic"));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("names its own backup and how many more follow it", () => {
    backup([{ instanceId: "codex", model: "gpt-5.5" }, { instanceId: "claude", model: "claude-sonnet-5" }]);
    expect(host.querySelector("[data-panel-action=own-backup]")?.textContent).toBe("GPT-5.5 +1");
  });
});

describe("a routine's own AI", () => {
  it("follows the bot until one is picked, with no No backup to choose", async () => {
    flushSync(() => root.render(createElement(MainAiPill, { bot, value: undefined, onChange })));
    const pill = host.querySelector<HTMLButtonElement>("[data-panel-action=own-main]")!;
    expect(pill.textContent).toBe("Same as Scout");
    click(pill);
    await settle();
    expect(mode("none")).toBeNull();
    expect(menu()?.getAttribute("aria-label")).toBe("Choose model");
    click(modelRow("GPT-5.5"));
    expect(onChange).toHaveBeenCalledWith({ instanceId: "codex", model: "gpt-5.5" });
  });
});
