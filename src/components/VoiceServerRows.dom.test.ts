// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
import type { ConfigStatus } from "@/state/store";

const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), putConfig: vi.fn(), confirm: vi.fn(), config: null as unknown, builtIn: null as { available: boolean } | null }));
vi.mock("@/state/store", async (original) => {
  const actual = await original<typeof import("@/state/store")>();
  return { ...actual, useStore: () => ({ state: { ...actual.initialState, config: fixture.config }, dispatch: fixture.dispatch }) };
});
vi.mock("@/lib/sealed-send", () => ({ putConfig: fixture.putConfig }));
vi.mock("@/lib/voice-call/availability", () => ({ useLocalVoiceStatus: () => fixture.builtIn }));
vi.mock("./ConfirmDialog", () => ({ askConfirm: fixture.confirm }));

import { BotVoiceRow } from "./VoiceServerRows";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NAMES = ["ttsKey", "geminiTtsKey", "fishAudioKey", "deepgramKey", "cartesiaKey"];
const config = (tts: object, saved: string[] = [], over: object = {}) => ({
  tts: { configured: false, ready: false, voice: "", provider: "elevenlabs", ...tts },
  savedKeys: Object.fromEntries(NAMES.map((name) => [name, { configured: saved.includes(name) }])),
  ...over,
}) as unknown as ConfigStatus;

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  setLocale("en");
  fixture.builtIn = null;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fixture.putConfig.mockResolvedValue({ answered: true });
  fixture.confirm.mockResolvedValue(true);
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ""; vi.clearAllMocks(); });

const show = (next: ConfigStatus) => { fixture.config = next; act(() => root.render(createElement(BotVoiceRow))); };
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector);
const picker = () => $<HTMLButtonElement>("[data-settings-select='voice-bot-service']");
const click = (element: HTMLElement | null) => act(async () => { element!.click(); });
const options = () => [...document.querySelectorAll<HTMLElement>("[role=option]")];
const pick = async (name: string) => {
  await click(picker());
  await click(options().find((option) => option.textContent === name) ?? null);
};
const type = (value: string) => act(async () => {
  const input = $<HTMLInputElement>("input[type=password]")!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

describe("with no voice on the server", () => {
  it("starts on ElevenLabs and offers the five services", async () => {
    show(config({}));
    expect($("[data-bot-voice-missing]")).not.toBeNull();
    expect(picker()!.textContent).toBe("ElevenLabs");
    await click(picker());
    expect(options().map((option) => option.textContent)).toEqual(["ElevenLabs", "Gemini", "Fish Audio", "Deepgram", "Cartesia"]);
  });

  it("saving with Gemini picked writes geminiKey and no other key, then switches to Gemini", async () => {
    show(config({}));
    await pick("Gemini");
    expect(fixture.putConfig).not.toHaveBeenCalled();
    expect($("label")!.textContent).toBe("Gemini key for your bots");
    await type(" gemini-key ");
    await click($("[data-bot-voice-save]"));
    expect(fixture.putConfig.mock.calls).toEqual([[{ tts: { geminiKey: "gemini-key" } }], [{ tts: { provider: "gemini" } }]]);
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "configStatus", config: { answered: true } });
  });

  it("drops a typed key when another service is picked", async () => {
    show(config({}));
    await pick("Gemini");
    await type("gemini-key");
    await pick("Cartesia");
    expect($<HTMLInputElement>("input[type=password]")!.value).toBe("");
  });

  it("hides the picker on an older server and still takes the ElevenLabs key", async () => {
    show({ ...config({}), savedKeys: undefined } as ConfigStatus);
    expect(picker()).toBeNull();
    await click($("[data-bot-voice-fix]"));
    await type("sk_test");
    await click($("[data-bot-voice-save]"));
    expect(fixture.putConfig.mock.calls).toEqual([[{ tts: { key: "sk_test" } }]]);
  });

  it("offers only the services whose key the server reports", async () => {
    show(config({}, [], { savedKeys: { ttsKey: { configured: false }, fishAudioKey: { configured: false } } }));
    await click(picker());
    expect(options().map((option) => option.textContent)).toEqual(["ElevenLabs", "Fish Audio"]);
  });
});

it("with no key but a built-in voice, says the computer's own voice speaks and still offers the services", () => {
  fixture.builtIn = { available: true };
  show(config({}));
  expect($("[data-bot-voice-missing]")).toBeNull();
  expect(host.textContent).toContain("the computer's own voice speaks for now");
  expect(picker()!.textContent).toBe("ElevenLabs");
});

describe("once the server can speak", () => {
  const speaking = config({ provider: "gemini", configured: true }, ["geminiTtsKey", "deepgramKey"]);

  it("stays, shows the active service and switches to one whose key is saved without asking for it", async () => {
    show(speaking);
    expect($("[data-bot-voice-missing]")).toBeNull();
    expect(picker()!.textContent).toBe("Gemini");
    await pick("Deepgram");
    expect($("input")).toBeNull();
    expect(fixture.putConfig.mock.calls).toEqual([[{ tts: { provider: "deepgram" } }]]);
  });

  it("keeps the current service while a new one's key is missing", async () => {
    show(speaking);
    await pick("Cartesia");
    expect(fixture.putConfig).not.toHaveBeenCalled();
    await pick("Gemini");
    expect($("input")).toBeNull();
    expect(picker()!.textContent).toBe("Gemini");
  });

  it("clears only the active service's key, after a confirmation", async () => {
    show(speaking);
    await click($("[data-bot-voice-fix]"));
    fixture.confirm.mockResolvedValueOnce(false);
    await click($("[data-bot-voice-remove]"));
    expect(fixture.putConfig).not.toHaveBeenCalled();
    await click($("[data-bot-voice-remove]"));
    expect(fixture.putConfig.mock.calls).toEqual([[{ tts: { geminiKey: "" } }]]);
  });

  it("goes back to a cloud's included ElevenLabs voice without a key", async () => {
    show(config({ provider: "gemini", configured: true }, ["geminiTtsKey"], { cloudHome: true }));
    await pick("ElevenLabs");
    expect(fixture.putConfig.mock.calls).toEqual([[{ tts: { provider: "elevenlabs" } }]]);
  });

  it("offers no key controls for a voice that needs none or comes with the plan", () => {
    show(config({ provider: "system", configured: true }));
    expect(picker()!.textContent).toBe("Built-in computer voice");
    expect($("[data-bot-voice-fix]")).toBeNull();
    show(config({ configured: true, included: true }));
    expect($("[data-bot-voice-fix]")).toBeNull();
    expect($("[data-bot-voice-remove]")).toBeNull();
  });
});
