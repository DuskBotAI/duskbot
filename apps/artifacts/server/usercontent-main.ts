// The user-content host on its own: node apps/artifacts/server/usercontent-main.ts
import { createServer } from "node:http";

import { usercontentConfig, usercontentHandler } from "./usercontent.ts";

let config;
try {
  config = usercontentConfig(process.env);
} catch (error) {
  console.error(`dusk-usercontent: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const handler = usercontentHandler(config);
const server = createServer((req, res) => {
  try {
    handler(req, res);
  } catch (error) {
    console.error("dusk-usercontent: request failed", error);
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Something went wrong\n");
  }
});

server.listen(config.port, config.host, () => {
  console.log(`dusk-usercontent: ${config.origin} (${config.mode}) on ${config.host}:${config.port}, parents ${config.parents.join(" ")}`);
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5_000).unref();
  });
}
