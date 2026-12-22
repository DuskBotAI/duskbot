import { afterEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { newTrailId, TRAIL_HEADER } from "../../../electron/trail.mjs";
import { createDashboardApp } from "./app.ts";
import { memoryMailer } from "./auth/mail.ts";
import { SLOW_MS, traced, traceWorthy } from "./request-trail.ts";

describe("the service's request trail", () => {
  it("leaves out quick successful session polls and keeps everything else", () => {
    expect(traceWorthy("/api/cloud/desktop/session", 200, 40)).toBe(false);
    expect(traceWorthy("/api/cloud/desktop/session?x=1", 304, 40)).toBe(false);
    expect(traceWorthy("/api/cloud/desktop/session", 401, 40)).toBe(true);
    expect(traceWorthy("/api/cloud/desktop/session", 200, SLOW_MS)).toBe(true);
    expect(traceWorthy("/api/cloud/desktop/pairing", 200, 40)).toBe(true);
    expect(traceWorthy(undefined, 200, 40)).toBe(true);
  });

  it("leaves out the apps' timed asks answered as a matter of course, and keeps their failures and slow answers", () => {
    for (const path of ["/api/cloud/desktop/services/artifacts", "/api/cloud/desktop/services/pages", "/api/cloud/desktop/services/x-index", "/api/cloud/desktop/services/x"]) {
      expect(traceWorthy(path, 200, 40)).toBe(false);
      expect(traceWorthy(path, 404, 40)).toBe(false);
      expect(traceWorthy(path, 401, 40)).toBe(true);
      expect(traceWorthy(path, 503, 40)).toBe(true);
      expect(traceWorthy(path, 404, SLOW_MS)).toBe(true);
    }
    for (const path of ["/api/cloud/desktop/move-status", "/api/cloud/desktop/moved", "/api/cloud/desktop/kept", "/api/cloud/desktop/moved-to"]) {
      expect(traceWorthy(path, 200, 40)).toBe(false);
      expect(traceWorthy(path, 404, 40)).toBe(false);
      expect(traceWorthy(path, 400, 40)).toBe(true);
      expect(traceWorthy(path, 500, 40)).toBe(true);
    }
    expect(traceWorthy("/api/public/config", 200, 40)).toBe(false);
    expect(traceWorthy("/api/public/config", 404, 40)).toBe(true);
    // a 400 from the token route is routine only when the route says so
    expect(traceWorthy("/api/cloud/desktop/token", 400, 40)).toBe(true);
    // grants a person's action asks for stay lines
    expect(traceWorthy("/v1/app/link-grant", 200, 40)).toBe(true);
  });

  describe("on the account service", () => {
    let server: Server | null = null, dataDir = "", app: ReturnType<typeof createDashboardApp> | null = null;
    afterEach(async () => {
      app?.close();
      if (server) await new Promise<void>(resolve => { server!.close(() => resolve()); server!.closeAllConnections(); });
      if (dataDir) rmSync(dataDir, { recursive: true, force: true });
      server = null; app = null; dataDir = "";
    });

    it("keeps a desktop sign-in's waiting polls out and its refusals in", async () => {
      dataDir = mkdtempSync(join(tmpdir(), "dusk-trail-test-"));
      app = createDashboardApp({ dataDir, publicUrl: "http://127.0.0.1:7480", mailer: memoryMailer(), staticDir: null });
      const lines: Array<Record<string, unknown>> = [];
      server = createServer(traced(app.handle, fields => { lines.push(fields); }));
      await new Promise<void>(resolve => server!.listen(0, "127.0.0.1", resolve));
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Fixture did not start.");
      const url = `http://127.0.0.1:${address.port}`;
      const post = async (path: string, body: unknown) => {
        const response = await fetch(url + path, { method: "POST", headers: { "content-type": "application/json", [TRAIL_HEADER]: newTrailId() }, body: JSON.stringify(body) });
        return { status: response.status, body: await response.json() as { error?: string; deviceCode?: string } };
      };
      // the line is written when the response closes, after the client has its answer
      const settle = () => new Promise(resolve => setTimeout(resolve, 50));

      const { body: authorization } = await post("/api/cloud/desktop/authorize", { deviceName: "Fixture Mac", platform: "darwin", appVersion: "1.2.3" });
      await settle();
      lines.length = 0;

      expect(await post("/api/cloud/desktop/token", { deviceCode: authorization.deviceCode })).toEqual({ status: 400, body: { error: "authorization_pending" } });
      await settle();
      expect(lines).toEqual([]);

      // polled again at once: slow_down tells of an app polling too fast, which is worth a line
      expect((await post("/api/cloud/desktop/token", { deviceCode: authorization.deviceCode })).body.error).toBe("slow_down");
      expect((await post("/api/cloud/desktop/token", { deviceCode: "not-a-device-code-at-all" })).body.error).toBe("invalid_grant");
      await settle();
      expect(lines.map(line => [line.path, line.status])).toEqual([["/api/cloud/desktop/token", 400], ["/api/cloud/desktop/token", 400]]);
    });
  });
});
