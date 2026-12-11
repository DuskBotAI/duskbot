// a client that hangs up while its body is still coming is not a server error
import { createServer } from "node:http";
import { connect } from "node:net";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, it } from "vitest";

import { createLinkService } from "../src/app.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
let service, server, port, logged;

beforeEach(async () => {
  logged = [];
  service = createLinkService({ base: "http://link.test", scriptPath: `${root}install.sh`, agentPath: `${root}agent.mjs`, trustProxy: false, log: (line) => logged.push(line) });
  server = createServer((req, res) => void service.handler(req, res));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = server.address().port;
});
afterEach(async () => {
  service.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

it("logs nothing when the sender closes mid-body", async () => {
  const handled = new Promise((resolve) => server.once("request", (_req, res) => res.once("close", resolve)));
  const socket = connect(port, "127.0.0.1");
  await new Promise((resolve) => socket.once("connect", resolve));
  socket.write("POST /v1/push HTTP/1.1\r\nhost: link.test\r\ncontent-type: application/json\r\ncontent-length: 1000\r\n\r\n{\"service\":");
  await new Promise((resolve) => setTimeout(resolve, 50));
  socket.destroy();
  await handled;
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(logged).toEqual([]);
});
