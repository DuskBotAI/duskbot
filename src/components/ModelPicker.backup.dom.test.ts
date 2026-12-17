// @vitest-environment happy-dom
// The model picker after a provider's failure moved one reply to the backup: the person's chosen model stays current.
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot, InstanceInfo } from "@/state/store";
import { currentTaskBot } from "@/state/store";

const fixture = vi.hoisted(() => ({
  instances: [] as InstanceInfo[],
  bots: [] as Bot[],
  dispatch: vi.fn(),
}));
vi.mock("@/state/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/state/store")>()),
  useStore: () => ({
    state: { instances: fixture.instances, bots: fixture.bots, modelVariantSessions: {}, config: {} },
    dispatch: fixture.dispatch,
    refreshInstances: () => Promise.resolve(),
    refreshModels: () => Promise.resolve(),
  }),
}));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
vi.mock("./Avatar", () => ({ BotAvatar: () => null }));

const { ModelPicker } = await import("./ModelPicker");

const dagon: InstanceInfo = {
  instanceId: "dagon", driverKind: "openaiCompatible", displayName: "Dagon", access: "api",
  snapshot: { state: "available", version: "1" },
  models: { default: "deepseek-v4.1-flash-abliterated", options: [
    { id: "deepseek-v4.1-flash-abliterated", label: "DeepSeek V4.1 Flash Abliterated" },
    { id: "qwen-4-coder", label: "Qwen 4 Coder" },
  ] },
} as InstanceInfo;
const sol: InstanceInfo = {
  instanceId: "gateway", driverKind: "openaiCompatible", displayName: "Gateway", access: "api",
  snapshot: { state: "available", version: "1" },
  models: { default: "gpt-6.2-sol", options: [{ id: "gpt-6.2-sol", label: "GPT-6.2 Sol" }, { id: "gpt-6.2-mini", label: "GPT-6.2 Mini" }] },
} as InstanceInfo;

const own = { instanceId: "dagon", model: "deepseek-v4.1-flash-abliterated" };
const backupModel = { instanceId: "gateway", model: "gpt-6.2-sol" };

/** smm's own model is DeepSeek; its provider refused the last reply (HTTP 451), so GPT-6.2 Sol answered that one. */
const smm = (): Bot => ({
  id: "smm", threadId: "thread-smm", name: "smm", title: "", description: "", notifications: true,
  color: "green", unread: false, messages: [], modelSelection: own,
  tasks: [{ threadId: "thread-smm", title: "", createdAt: 1, modelSelection: backupModel, followsBotModel: false,
    backup: { from: own, until: null, why: "provider" } }],
} as Bot);

let host: HTMLDivElement;
let root: Root;
const settle = async () => {
  for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};
const render = (bot: Bot) => flushSync(() => root.render(createElement(ModelPicker, { bot, threadId: bot.threadId, contained: true, withThinking: true })));
const open = async (bot: Bot) => {
  render(bot);
  flushSync(() => host.querySelector<HTMLButtonElement>('[data-tour="model"]')!.click());
  await settle();
};
const menu = () => document.querySelector<HTMLElement>("[data-model-picker-content]")!;
const text = (element: Element | null | undefined) => element?.textContent ?? "";

beforeEach(() => {
  fixture.instances = [dagon, sol];
  fixture.bots = [smm()];
  fixture.dispatch.mockReset();
  document.documentElement.dataset.reducedMotion = "true";
  vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
});

describe.each([
  ["the bot panel", () => smm()],
  ["the chat header", () => currentTaskBot(smm())],
])("after the backup answered one reply, from %s", (_where, bot) => {
  it("ticks the chosen model, with no backup line, time or paused row, and names the chosen model as the bot's", async () => {
    render(bot());
    expect(text(host)).toContain("DeepSeek V4.1 Flash Abliterated");
    expect(host.querySelector("[data-model-backup]")).toBeNull();
    expect(text(host)).not.toMatch(/Backup until|Unavailable/);
    flushSync(() => host.querySelector<HTMLButtonElement>('[data-tour="model"]')!.click());
    await settle();
    const current = menu().querySelector("[data-current-model]");
    expect(text(current)).toContain("DeepSeek V4.1 Flash Abliterated");
    expect(text(current)).not.toContain("GPT-6.2 Sol");
    expect(text(menu())).not.toMatch(/Backup until|Unavailable/);
    expect(text(current)).toContain("smm's model");
    expect(menu().querySelector("[data-follow-bot-model]"), "no offer to switch to the model it is already on").toBeNull();
  });
});

it("still shows a usage limit's backup as the model answering until its reset", async () => {
  const until = Date.now() + 40 * 60_000;
  fixture.bots = [{ ...smm(), tasks: [{ ...smm().tasks![0]!, backup: { from: own, until } }] }];
  await open(currentTaskBot(fixture.bots[0]!));
  expect(text(menu().querySelector("[data-current-model]"))).toContain("GPT-6.2 Sol");
  expect(text(menu().querySelector("[data-follow-bot-model]"))).toContain("DeepSeek V4.1 Flash Abliterated");
});
