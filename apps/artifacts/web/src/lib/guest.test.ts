import { beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_PEER_COLORS } from "../../../../../shared/artifacts.ts";
import { guestIdentity, liveDenial } from "./live.ts";

const saved = new Map<string, string>();
const localStorage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
beforeEach(() => {
  saved.clear();
  vi.stubGlobal("localStorage", localStorage);
});

describe("a guest's identity", () => {
  it("is made once, from the caret palette, and remembered in this browser", () => {
    const first = guestIdentity();
    expect(first.name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(LIVE_PEER_COLORS).toContain(first.color);
    expect(guestIdentity()).toEqual(first);
  });

  it("replaces a stored name or colour that would not pass the server", () => {
    localStorage.setItem("dusk-art-guest", JSON.stringify({ name: "‮​", color: "#30A46C" }));
    expect(guestIdentity().name).not.toBe("");
    localStorage.setItem("dusk-art-guest", JSON.stringify({ name: "Pip", color: "url(x)" }));
    expect(LIVE_PEER_COLORS).toContain(guestIdentity().color);
  });
});

describe("live refusals", () => {
  it("reads a rate limit as too many changes, not as no access", () => {
    expect(liveDenial("rate-limited")).toBe("slow");
    expect(liveDenial("forbidden")).toBe("access");
  });
});
