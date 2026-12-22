import { afterEach, expect, test, vi } from "vitest";

const saved = { hasOwn: Object.hasOwn, arrayAt: Array.prototype.at, stringAt: String.prototype.at };
afterEach(() => {
  Object.defineProperty(Object, "hasOwn", { value: saved.hasOwn, configurable: true, writable: true });
  Object.defineProperty(Array.prototype, "at", { value: saved.arrayAt, configurable: true, writable: true });
  Object.defineProperty(String.prototype, "at", { value: saved.stringAt, configurable: true, writable: true });
});

// prod: "Object.hasOwn is not a function" on /dashboard/cloud/desktop from a linux cloud desktop's browser
test("a browser without Object.hasOwn and .at gets both before the page runs", async () => {
  Reflect.deleteProperty(Object, "hasOwn");
  Reflect.deleteProperty(Array.prototype, "at");
  Reflect.deleteProperty(String.prototype, "at");
  vi.resetModules();
  await import("./old-browsers");
  expect(Object.hasOwn({ blue: 1 }, "blue")).toBe(true);
  expect(Object.hasOwn({ blue: 1 }, "toString")).toBe(false);
  expect([1, 2, 3].at(-1)).toBe(3);
  expect([1, 2, 3].at(0)).toBe(1);
  expect([1, 2, 3].at(5)).toBeUndefined();
  expect("dusk".at(-1)).toBe("k");
});
