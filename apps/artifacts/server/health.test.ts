import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepo } from "./db/memory.ts";
import { client, startFixture, type Fixture } from "./test-harness.ts";

let f: Fixture;
afterEach(async () => { await f?.close(); });

describe("health", () => {
  it("answers 200 while the database answers a ping", async () => {
    f = await startFixture();
    const health = await client(f).call("GET", "/v1/health");
    expect(health.status).toBe(200);
    expect(health.body).toMatchObject({ ok: true });
  });

  it("answers 503 with a plain body when the database refuses or does not answer in time", async () => {
    for (const ping of [async () => { throw new Error("connection refused"); }, () => new Promise<void>(() => {})]) {
      f = await startFixture({ repo: { ...createMemoryRepo(), ping } });
      const started = Date.now();
      const health = await client(f).call("GET", "/v1/health");
      expect(health.status).toBe(503);
      expect(health.body).toEqual({ ok: false, error: "The database is not answering." });
      expect(Date.now() - started).toBeLessThan(4_000);
      await f.close();
    }
  });
});
