import { afterEach, describe, expect, it, vi } from "vitest";

const capabilities = vi.hoisted(() => ({ remote: false, dictation: { available: true, engine: "windows-speech" } }));
vi.mock("../desktop", () => ({ desktopCapabilitiesNow: () => capabilities }));

const { currentVoiceDevice } = await import("./device");

afterEach(() => {
  vi.unstubAllGlobals();
  capabilities.remote = false;
});

describe("where voice input runs", () => {
  it("offers speech services on a dusk cloud the person chose, whose page has the voice bridge", () => {
    capabilities.remote = true;
    vi.stubGlobal("window", { duskDesktop: { platform: "win32", voiceInput: {} } });
    expect(currentVoiceDevice()).toEqual({ kind: "desktop", os: "windows", system: "windows-speech", providers: true, ownServer: false });
  });

  it("keeps a bare remote page, which gets no voice bridge, to the built-in recognizer", () => {
    capabilities.remote = true;
    vi.stubGlobal("window", { duskDesktop: { platform: "darwin" } });
    expect(currentVoiceDevice()).toMatchObject({ kind: "desktop", os: "mac", providers: false });
  });
});
