import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({ DurableObject: class {} }));
const entry = await import("../src/index.js");

describe("the worker's entry module", () => {
  // workerd (wrangler 4, compatibility 2026-08-18) refuses to load a module whose named export is neither a handler nor a class
  it("exports only the fetch handler and the durable object classes", () => {
    for (const [name, value] of Object.entries(entry)) {
      if (name === "default") expect(typeof value.fetch, name).toBe("function");
      else expect(typeof value, name).toBe("function");
    }
  });
});
