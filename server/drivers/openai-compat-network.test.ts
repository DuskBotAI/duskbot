import { afterEach, expect, it, vi } from "vitest";
import { onThisNetwork } from "./openai-compat.ts";

afterEach(() => vi.unstubAllEnvs());

it("treats fd00::/8 ULA as this network", () => {
  expect(onThisNetwork("http://[fd00::1]/v1")).toBe(true);
  expect(onThisNetwork("http://[fdab:1234::1]/v1")).toBe(true);
});

it("does NOT treat fc00::/8 reserved as this network", () => {
  expect(onThisNetwork("http://[fc00::1]/v1")).toBe(false);
  expect(onThisNetwork("http://[fcab:1234::1]/v1")).toBe(false);
});

it("treats loopback and .local as this network", () => {
  expect(onThisNetwork("http://127.0.0.1/v1")).toBe(true);
  expect(onThisNetwork("http://[::1]/v1")).toBe(true);
  expect(onThisNetwork("http://lm-studio.local/v1")).toBe(true);
});

it("treats RFC1918 IPv4 as this network", () => {
  expect(onThisNetwork("http://10.0.0.1/v1")).toBe(true);
  expect(onThisNetwork("http://192.168.1.1/v1")).toBe(true);
  expect(onThisNetwork("http://172.16.0.1/v1")).toBe(true);
});

it("does not treat public https host as this network", () => {
  expect(onThisNetwork("https://api.openrouter.ai/v1")).toBe(false);
  expect(onThisNetwork("http://example.com/v1")).toBe(false);
});

it("treats invalid URL as not this network", () => {
  expect(onThisNetwork("not-a-url")).toBe(false);
});
