import { afterEach, describe, expect, it } from "vitest";

import {
  initializeRelayTimeoutMs,
  maxResponseBytes,
  relayTimeoutMs,
} from "./connector-proxy.ts";

describe("connector proxy timeout and size configurability", () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it("uses the documented defaults when no env is set", () => {
    delete process.env.DUSK_CONNECTOR_MAX_RESPONSE_BYTES;
    delete process.env.DUSK_CONNECTOR_RELAY_TIMEOUT_MS;
    delete process.env.DUSK_CONNECTOR_INITIALIZE_RELAY_TIMEOUT_MS;

    expect(maxResponseBytes()).toBe(20 * 1024 * 1024);
    expect(relayTimeoutMs()).toBe(10 * 60_000);
    expect(initializeRelayTimeoutMs()).toBe(1_000);
  });

  it("honours DUSK_CONNECTOR_MAX_RESPONSE_BYTES", () => {
    process.env.DUSK_CONNECTOR_MAX_RESPONSE_BYTES = "5242880"; // 5 MiB
    expect(maxResponseBytes()).toBe(5 * 1024 * 1024);
  });

  it("honours DUSK_CONNECTOR_RELAY_TIMEOUT_MS", () => {
    process.env.DUSK_CONNECTOR_RELAY_TIMEOUT_MS = "300000"; // 5 min
    expect(relayTimeoutMs()).toBe(300_000);
  });

  it("honours DUSK_CONNECTOR_INITIALIZE_RELAY_TIMEOUT_MS", () => {
    process.env.DUSK_CONNECTOR_INITIALIZE_RELAY_TIMEOUT_MS = "2500";
    expect(initializeRelayTimeoutMs()).toBe(2_500);
  });

  it("falls back to the default when the env value is not a positive number", () => {
    process.env.DUSK_CONNECTOR_MAX_RESPONSE_BYTES = "not-a-number";
    process.env.DUSK_CONNECTOR_RELAY_TIMEOUT_MS = "-100";
    process.env.DUSK_CONNECTOR_INITIALIZE_RELAY_TIMEOUT_MS = "0";

    expect(maxResponseBytes()).toBe(20 * 1024 * 1024);
    expect(relayTimeoutMs()).toBe(10 * 60_000);
    expect(initializeRelayTimeoutMs()).toBe(1_000);
  });
});
