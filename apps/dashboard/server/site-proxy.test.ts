import { afterEach, describe, expect, it } from "vitest";
import { createServer as createNetServer, type Socket } from "node:net";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDashboardApp } from "./app.ts";
import { memoryMailer } from "./auth/mail.ts";

// a site that answers one request per connection and resets any later one on it: what a reused keep-alive socket meets
// when the site's idle timer closes it just as the next request is sent
function oneShotSite() {
  const sockets = new Set<Socket>();
  const server = createNetServer(socket => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    let answered = false, buffered = "";
    socket.on("data", chunk => {
      buffered += chunk.toString("latin1");
      if (!buffered.includes("\r\n\r\n")) return;
      buffered = "";
      if (answered) { socket.resetAndDestroy(); return; }
      answered = true;
      socket.write("HTTP/1.1 200 OK\r\ncontent-type: text/plain\r\ncontent-length: 4\r\nconnection: keep-alive\r\nkeep-alive: timeout=60\r\n\r\nsite");
    });
    socket.on("error", () => {});
  });
  return { server, close: () => { for (const socket of sockets) socket.destroy(); return new Promise<void>(resolve => server.close(() => resolve())); } };
}

describe("the site behind the account service", () => {
  let site: ReturnType<typeof oneShotSite> | null = null, server: Server | null = null, dataDir = "";
  let app: ReturnType<typeof createDashboardApp> | null = null;
  afterEach(async () => {
    app?.close();
    if (server) await new Promise<void>(resolve => { server!.close(() => resolve()); server!.closeAllConnections(); });
    await site?.close();
    if (dataDir) rmSync(dataDir, { recursive: true, force: true });
  });

  it("is reached on a fresh connection each time, so a connection the site just closed never fails a visit", async () => {
    site = oneShotSite();
    await new Promise<void>(resolve => site!.server.listen(0, "127.0.0.1", resolve));
    dataDir = mkdtempSync(join(tmpdir(), "dusk-site-proxy-"));
    app = createDashboardApp({ dataDir, publicUrl: "https://dusk.test", mailer: memoryMailer(), staticDir: null, pageBase: "/dashboard", siteUpstream: `http://127.0.0.1:${(site.server.address() as { port: number }).port}` });
    server = createServer(app.handle);
    await new Promise<void>(resolve => server!.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const statuses: number[] = [];
    for (const path of ["/", "/pricing", "/blog", "/"]) {
      const answer = await fetch(`${url}${path}`, { redirect: "manual" });
      await answer.text();
      statuses.push(answer.status);
    }
    expect(statuses).toEqual([200, 200, 200, 200]);
  });
});
