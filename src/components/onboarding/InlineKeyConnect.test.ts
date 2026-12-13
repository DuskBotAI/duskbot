// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";

const mocks = vi.hoisted(() => ({
  api: vi.fn(),
  dispatch: vi.fn(),
  refreshInstances: vi.fn(async () => {}),
  listModels: vi.fn(),
  connectProvider: vi.fn(),
}));

vi.mock("@/state/store", () => ({
  useStore: () => ({
    state: { instances: [] },
    dispatch: mocks.dispatch,
    refreshInstances: mocks.refreshInstances,
  }),
  api: mocks.api,
}));

vi.mock("@/lib/model-providers", () => ({
  listModels: mocks.listModels,
  connectProvider: mocks.connectProvider,
}));

const { InlineKeyConnect } = await import("./InlineKeyConnect");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

const typeValue = async (input: HTMLInputElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

beforeEach(() => {
  setLocale("en");
  mocks.api.mockReset();
  mocks.dispatch.mockReset();
  mocks.refreshInstances.mockReset();
  mocks.listModels.mockReset();
  mocks.connectProvider.mockReset();
  mocks.api.mockResolvedValue({ ok: true });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  host.remove();
});

describe("InlineKeyConnect", () => {
  it("validates the key against the provider, shows a green check, connects, and marks chosen: true", async () => {
    mocks.listModels.mockResolvedValue({ ok: true, models: ["gpt-5"], source: "provider", result: "works" });
    mocks.connectProvider.mockResolvedValue({ instanceId: "openaiApi", displayName: "OpenAI", instances: [] });
    const onConnected = vi.fn();

    await act(async () => {
      root.render(createElement(InlineKeyConnect, { onConnected }));
    });

    const input = host.querySelector<HTMLInputElement>("[data-inline-key-input]")!;
    await typeValue(input, "sk-valid-key-12345");

    const submit = host.querySelector<HTMLButtonElement>("[data-inline-key-submit]")!;
    await act(async () => {
      submit.click();
    });

    expect(mocks.listModels).toHaveBeenCalledWith("openai", {}, "sk-valid-key-12345");
    expect(mocks.connectProvider).toHaveBeenCalledWith("openai", {}, "sk-valid-key-12345", []);
    expect(mocks.api).toHaveBeenCalledWith(
      "/api/instances/openaiApi",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ chosen: true }),
      }),
    );
    expect(onConnected).toHaveBeenCalledWith("openaiApi");
    expect(host.querySelector("[data-inline-key-status='connected']")?.textContent).toContain("OpenAI");
  });

  it("shows a plain-language error and does not connect when the provider rejects the key", async () => {
    mocks.listModels.mockResolvedValue({ ok: false, reason: "rejected", result: "wrong_key" });

    await act(async () => {
      root.render(createElement(InlineKeyConnect, {}));
    });

    const anthropic = host.querySelector<HTMLButtonElement>("[data-inline-key-provider='anthropic']")!;
    await act(async () => {
      anthropic.click();
    });

    const input = host.querySelector<HTMLInputElement>("[data-inline-key-input]")!;
    await typeValue(input, "sk-ant-bad");

    const submit = host.querySelector<HTMLButtonElement>("[data-inline-key-submit]")!;
    await act(async () => {
      submit.click();
    });

    expect(mocks.listModels).toHaveBeenCalledWith("anthropic", {}, "sk-ant-bad");
    expect(mocks.connectProvider).not.toHaveBeenCalled();
    expect(mocks.api).not.toHaveBeenCalled();
    expect(host.querySelector("[data-inline-key-status='failed']")).not.toBeNull();
  });
});
