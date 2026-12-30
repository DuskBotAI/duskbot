---
title: "How to build a Node.js MCP server in one file"
description: "Build a Node.js MCP server in plain JavaScript. Connect Claude Code and Codex, call a tool with Inspector, then run it over local HTTP."
url: https://dusk.bot/guides/how-to-build-an-mcp-server
---

# how to build an mcp server in node.js

to build a node.js mcp server, install `@modelcontextprotocol/server` and `zod` with npm.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/how-to-build-an-mcp-server#how-made)

register a tool with `registerTool()` and use `serveStdio(buildServer)` to handle local requests. [1] your client launches one plain javascript file. there’s no build step. the `find_order` tool reads an order from a separate json file.

## set up the server

use node.js 24 or newer and npm. [1] these commands install the v2 server package. [2] local servers run code on your machine. review the packages first and stick to sample orders. [3]

```
mkdir orders-server && cd orders-server
npm init -y
npm pkg set type=module
npm install @modelcontextprotocol/server zod
```

save `orders.json` in the new folder.

```
[
  { "id": "1001", "customer": "maya", "status": "shipped", "total": 42.5 },
  { "id": "1002", "customer": "theo", "status": "waiting for stock", "total": 18 }
]
```

save `server.js` alongside it.

```
import { readFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

const file = new URL('./orders.json', import.meta.url);

function buildServer() {
  const server = new McpServer({ name: 'orders', version: '1.0.0' });
  server.registerTool(
    'find_order',
    {
      description: 'Look up one order by its number. Read only.',
      inputSchema: z.object({ id: z.string().describe('the order number, like 1001') }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const order = JSON.parse(await readFile(file, 'utf8')).find((o) => o.id === id);
      if (!order) return { isError: true, content: [{ type: 'text', text: `No order ${id}.` }] };
      return { content: [{ type: 'text', text: JSON.stringify(order) }] };
    },
  );
  return server;
}

serveStdio(buildServer);
console.error('orders server is running');
```

we ran this file on 29 december 2026 with node `v26.7.0` on macos. we used `@modelcontextprotocol/server@2.6.0` and `zod@4.6.7` for stdio. our client listed `find_order` as the only tool.

## connect claude code and codex

on macos or linux, run your client’s commands from the `orders-server` folder. each client launches the command after `--` for you. [4] [5]

**claude code** keeps the server private to you in this project by default. add `--scope user` before `orders` for all projects. [4]

```
claude mcp add orders -- node "$PWD/server.js"
claude mcp list
```

in our run, `claude mcp list` showed `orders` as `✔ Connected`.

**codex** stores your user settings in `~/.codex/config.toml` by default. [5]

```
codex mcp add orders -- node "$PWD/server.js"
codex mcp list
```

ask either client, “use `find_order` to get the status of order 1002.” expect `waiting for stock` in the reply.

## call the tool with mcp inspector

`tools/list` can succeed even if the data file is missing. only `tools/call` runs the lookup. inspector starts a fresh stdio server for each command. [6]

```
npx @modelcontextprotocol/inspector --cli node server.js --protocol-era modern --method tools/list
npx @modelcontextprotocol/inspector --cli node server.js --protocol-era modern --method tools/call --tool-name find_order --tool-args-json '{"id":"1002"}'
```

our client got this text for order 1002.

```
{"id":"1002","customer":"theo","status":"waiting for stock","total":18}
```

repeat the call with `"id":"9"` inside the braces. our client got `isError: true` and `No order 9.` back. inspector prints that result and exits with code `5` for a tool error. [6]

swap `modern` for `legacy` to reproduce an older client’s handshake. [1]

## run the same tool over local http

keep this server on `127.0.0.1` with sample data. it has no sign-in. other processes on your machine can reach the port. [3]

we used `@modelcontextprotocol/node@2.1.3` for streamable http.

```
npm install @modelcontextprotocol/node
```

save `http.js` beside the orders file. keep both header guards ahead of the handler. [7]

```
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node';
import * as z from 'zod/v4';

const file = new URL('./orders.json', import.meta.url);

function buildServer() {
  const server = new McpServer({ name: 'orders', version: '1.0.0' });
  server.registerTool(
    'find_order',
    {
      description: 'Look up one order by its number. Read only.',
      inputSchema: z.object({ id: z.string().describe('the order number, like 1001') }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const order = JSON.parse(await readFile(file, 'utf8')).find((o) => o.id === id);
      if (!order) return { isError: true, content: [{ type: 'text', text: `No order ${id}.` }] };
      return { content: [{ type: 'text', text: JSON.stringify(order) }] };
    },
  );
  return server;
}

const hostOk = localhostHostValidation(), originOk = localhostOriginValidation();
const handle = toNodeHandler(createMcpHandler(buildServer));
createServer((req, res) => {
  if (hostOk(req, res) && originOk(req, res)) handle(req, res);
}).listen(3987, '127.0.0.1');
```

leave this running.

```
node http.js
```

in another terminal, call the running server by url. [6]

```
npx @modelcontextprotocol/inspector --cli http://127.0.0.1:3987/mcp --transport http --method tools/call --tool-name find_order --tool-args-json '{"id":"1001"}'
```

our http client listed `find_order` and got order 1001. a request with `Host: evil.example` got `403` in our run.

to connect by url, pick the line for your client. [4] [5]

```
claude mcp add --transport http orders-http http://127.0.0.1:3987/mcp
codex mcp add orders-http --url http://127.0.0.1:3987/mcp
```

see also: [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers), [claude desktop mcp](https://dusk.bot/guides/claude-desktop-mcp-servers)

## make the lookup yours

- give each tool a unique **name**. use the description to say what it reads and what it returns. [8]
- match `inputSchema` to your data. here `"1002"` passes, but the sdk rejects the number `1002` before your handler runs. [1]
- return `isError: true` with a message that helps the caller correct the input. [8]
- start with **read access only** when you replace the file lookup. `readOnlyHint` tells clients what to expect but cannot prevent writes. [1] [3]

if the caller only needs the status, return that field. leave the customer name and total out of the response.

## what breaks the connection

- **logs on stdout.** a single `console.log()` can corrupt protocol messages. use `console.error()` for logs and look for dependencies that write to stdout. [1] [14]
- **relative paths.** clients can start in another directory. pass an absolute script path and keep the data path relative to `import.meta.url` inside the script. [9] [13]
- **old package names.** older examples use `@modelcontextprotocol/sdk` for v1. use `@modelcontextprotocol/server` for v2 and add `@modelcontextprotocol/node` for the http version. [2]

## before you make the server public

anyone who can call this tool can read an order by guessing its number. require sign-in and verify the caller’s access to that order on every request. [8] if you use oauth, accept only tokens meant for your mcp server. [3]

use `hostHeaderValidation(['mcp.example.com'])` for your server hostnames and `originValidation(['app.example.com'])` for trusted browser origin hostnames. omit schemes and ports from both arrays. [15] [16] reject an invalid `Origin` with http `403` to guard against dns rebinding. [10]

validate inputs, limit how often callers can run the tool and sanitize outputs. [8]

## questions

### why does node sit there after the startup message?

the stdio server waits for mcp messages on standard input. let your client or inspector launch it and send the first request. [11]

### do i need typescript to build an mcp server?

no. the sdk works with plain javascript. node runs the example directly, so you can skip the compiler and build script. [2]

### can i build an mcp server in python?

yes. python has its own official mcp sdk. [12]

## sources

1. [build an mcp server](https://modelcontextprotocol.io/docs/develop/build-server.md), checked 29 december 2026
2. [mcp sdk v2 packages](https://github.com/modelcontextprotocol/typescript-sdk), checked 29 december 2026
3. [mcp security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md), checked 29 december 2026
4. [claude code mcp setup](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
5. [codex mcp setup](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
6. [mcp inspector cli](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md), checked 29 december 2026
7. [node.js http adapter and header guards](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/packages/middleware/node/README.md), checked 29 december 2026
8. [mcp tools and errors](https://modelcontextprotocol.io/specification/2026-07-28/server/tools.md), checked 29 december 2026
9. [debugging mcp servers](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md), checked 29 december 2026
10. [streamable http security](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md), checked 29 december 2026
11. [stdio transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md), checked 29 december 2026
12. [official python sdk](https://github.com/modelcontextprotocol/python-sdk), checked 29 december 2026
13. [node.js module-relative file loading](https://nodejs.org/api/esm.html#importmetaurl), checked 29 december 2026
14. [mcp sdk troubleshooting](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/troubleshooting.md), checked 29 december 2026
15. [node.js host header validation](https://raw.githubusercontent.com/modelcontextprotocol/typescript-sdk/main/packages/middleware/node/src/middleware/hostHeaderValidation.ts), checked 29 december 2026
16. [node.js origin hostname validation](https://raw.githubusercontent.com/modelcontextprotocol/typescript-sdk/main/packages/middleware/node/src/middleware/originValidation.ts), checked 29 december 2026

## read next

- [**what is mcp, and why would a bot need it?** connect the bot to where the work lives.](https://dusk.bot/guides/what-is-mcp)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**gpt-5.6 sol vs claude fable 5** one code review, four api bills.](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
