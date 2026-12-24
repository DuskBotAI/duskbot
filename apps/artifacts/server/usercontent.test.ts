import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";

import { BUILT_IN_PARENT_ORIGINS, createUsercontentHandler, usercontentConfig, usercontentHandler } from "./usercontent.ts";

const PROD = { DUSK_ARTIFACTS_USERCONTENT_ORIGIN: "https://usercontent.dusk.bot", DUSK_ARTIFACTS_USERCONTENT_MODE: "opaque", DUSK_ARTIFACTS_USERCONTENT_PORT: "4100" };

describe("the user-content config", () => {
  it("reads the deploy's env: origin, mode, port, and parents added to the built-in list", () => {
    expect(usercontentConfig(PROD)).toEqual({ origin: "https://usercontent.dusk.bot", mode: "opaque", parents: [...BUILT_IN_PARENT_ORIGINS], host: "127.0.0.1", port: 4100 });
    const staging = usercontentConfig({
      DUSK_ARTIFACTS_USERCONTENT_ORIGIN: "https://usercontent-preview.dusk.bot",
      DUSK_ARTIFACTS_PARENT_ORIGINS: " https://artifacts-preview.dusk.bot , ",
      DUSK_ARTIFACTS_USERCONTENT_PORT: "4101",
    });
    expect(staging.parents).toEqual([...BUILT_IN_PARENT_ORIGINS, "https://artifacts-preview.dusk.bot"]);
    expect(staging.mode).toBe("opaque");
  });

  it("runs locally with no env, trusting the dev shell host", () => {
    const local = usercontentConfig({});
    expect(local.origin).toBe("http://usercontent.localhost:5410");
    expect(local.parents).toContain("http://artifacts.localhost:5410");
  });

  it("refuses an unsafe env with a plain reason", () => {
    for (const [env, reason] of [
      [{ ...PROD, DUSK_ARTIFACTS_USERCONTENT_ORIGIN: "http://usercontent.dusk.bot" }, /https off loopback/],
      [{ ...PROD, DUSK_ARTIFACTS_USERCONTENT_ORIGIN: "https://usercontent.dusk.bot/shim" }, /bare origin/],
      [{ ...PROD, DUSK_ARTIFACTS_USERCONTENT_MODE: "open" }, /opaque or site/],
      [{ ...PROD, DUSK_ARTIFACTS_USERCONTENT_MODE: "site" }, /own registrable domain/],
      [{ ...PROD, DUSK_ARTIFACTS_PARENT_ORIGINS: "http://evil.example" }, /not https/],
      [{ ...PROD, DUSK_ARTIFACTS_PARENT_ORIGINS: "https://evil.example/path" }, /not a bare origin/],
      [{ ...PROD, DUSK_ARTIFACTS_PARENT_ORIGINS: "*" }, /not a bare origin/],
      [{ ...PROD, DUSK_ARTIFACTS_PARENT_ORIGINS: "https://usercontent.dusk.bot" }, /its own parent/],
      [{ ...PROD, DUSK_ARTIFACTS_USERCONTENT_PORT: "http" }, /port/],
    ] as const) expect(() => usercontentConfig(env), JSON.stringify(env)).toThrow(reason);
  });

  it("allows site mode on a separate registrable domain", () => {
    expect(usercontentConfig({ ...PROD, DUSK_ARTIFACTS_USERCONTENT_ORIGIN: "https://duskusercontent.com", DUSK_ARTIFACTS_USERCONTENT_MODE: "site" }).mode).toBe("site");
  });
});

let server: Server | null = null;
afterEach(() => new Promise<void>((resolve) => { if (server) server.close(() => resolve()); else resolve(); server = null; }));

async function serve(handler: ReturnType<typeof usercontentHandler>): Promise<string> {
  server = createServer(handler);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", () => resolve()));
  return `http://127.0.0.1:${(server!.address() as { port: number }).port}`;
}

describe("the user-content host", () => {
  it("serves the shim with the security headers, robots.txt, and 404 for anything else", async () => {
    const base = await serve(usercontentHandler(usercontentConfig(PROD)));
    const shim = await fetch(`${base}/shim/v1?parent=${encodeURIComponent("https://artifacts.dusk.bot")}`);
    expect(shim.status).toBe(200);
    expect(shim.headers.get("content-security-policy")).toMatch(/^default-src 'none'; .*webrtc 'block'; frame-ancestors https:\/\/artifacts\.dusk\.bot$/);
    expect(shim.headers.get("x-content-type-options")).toBe("nosniff");
    expect(shim.headers.get("referrer-policy")).toBe("no-referrer");
    expect(shim.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    expect(shim.headers.get("cache-control")).toBe("no-store");
    expect(shim.headers.get("set-cookie")).toBeNull();
    expect(shim.headers.get("access-control-allow-origin")).toBeNull();
    const html = await shim.text();
    expect(html).toContain("dusk.shim.hello");
    expect(html).not.toMatch(/dusk_ar_|__Host-|csrf/i);

    const robots = await fetch(`${base}/robots.txt`);
    expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
    expect(robots.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");

    for (const path of ["/", "/shim/v2", "/shim/v1/", "/a/a0123456789abcdefghijk", "/v1/artifacts", "/../etc/passwd"]) {
      const missing = await fetch(`${base}${path}`);
      expect(missing.status, path).toBe(404);
      expect(missing.headers.get("content-security-policy")).toBe("default-src 'none'; frame-ancestors 'none'");
    }
    const post = await fetch(`${base}/shim/v1`, { method: "POST", body: "x" });
    expect(post.status).toBe(405);
    const head = await fetch(`${base}/shim/v1`, { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
  });

  it("mounts in the service with the service's origin and mode", async () => {
    const base = await serve(createUsercontentHandler({ env: { DUSK_ARTIFACTS_PARENT_ORIGINS: "https://shell.example.test" }, origin: "http://usercontent.localhost:5410", mode: "opaque" }));
    const csp = (await fetch(`${base}/shim/v1`)).headers.get("content-security-policy") ?? "";
    expect(csp.endsWith("frame-ancestors https://artifacts.dusk.bot https://shell.example.test http://artifacts.localhost:5410")).toBe(true);
  });
});
