// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InstanceInfo } from "@/state/store";
import { AI_CONNECTED_BEFORE_KEY, disconnectedAi, noteConnectedAis, parseConnectedBefore } from "./ai-connected-before";

const ai = (instanceId: string, snapshot: InstanceInfo["snapshot"], extra: Partial<InstanceInfo> = {}): InstanceInfo => ({
  instanceId, driverKind: "antigravityAgent", displayName: instanceId, snapshot, models: { default: "", options: [] }, ...extra,
});
const ready = { state: "available", authenticated: true } as const;
const signedOut = { state: "available", authenticated: false } as const;
const saved = () => parseConnectedBefore(localStorage.getItem(AI_CONNECTED_BEFORE_KEY));

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value) });
});

describe("the AIs this device has seen connected", () => {
  it("remembers a ready AI and keeps it after it signs out", () => {
    noteConnectedAis([ai("antigravity", ready), ai("cursor", signedOut)]);
    expect([...saved()]).toEqual(["antigravity"]);
    noteConnectedAis([ai("antigravity", signedOut)]);
    expect(disconnectedAi(ai("antigravity", signedOut), saved())).toBe(true);
    expect(disconnectedAi(ai("antigravity", { state: "unavailable", reason: "gone" }), saved())).toBe(true);
    expect(disconnectedAi(ai("antigravity", ready), saved()), "connected again").toBe(false);
    expect(disconnectedAi(ai("cursor", signedOut), saved()), "never connected here").toBe(false);
  });

  it("never counts the free fallback as an AI of the person's own", () => {
    noteConnectedAis([ai("opencode", { ...ready, freeFallback: true })]);
    expect(saved().size).toBe(0);
  });

  it("reads a broken record as nothing", () => {
    expect(parseConnectedBefore("{not json").size).toBe(0);
    expect([...parseConnectedBefore(JSON.stringify(["a", 3, "b"]))]).toEqual(["a", "b"]);
  });
});
