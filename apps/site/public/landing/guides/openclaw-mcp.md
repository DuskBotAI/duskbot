---
title: "OpenClaw MCP setup for adding tools and sharing chats"
description: "Add a read-only MCP server to OpenClaw, verify a search in chat and limit tool access. See what another app can do when OpenClaw is the server."
url: https://dusk.bot/guides/openclaw-mcp
---

# how do i use openclaw mcp as a client or a server?

openclaw acts as an mcp client when your agent uses another app's tools. [16]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-mcp#how-made)

as an mcp server, openclaw lets another app read your chats, reply and answer approval requests. [2] to add tools, open **settings → mcp → add server**. pick the tools your agent needs, then stop the gateway to test the connection. [1] [3]

## do i need openclaw as a client or a server?

the [model context protocol (mcp)](https://dusk.bot/guides/what-is-mcp) lets one app call another app's tools. [11] the openclaw gateway keeps your chat channels connected. [12]

| your question | openclaw as the client | openclaw as the server |
| --- | --- | --- |
| who gets access? [1] [2] | your agent gets tools from a local program or a remote service | the other app can read and reply to every listed chat and answer approval requests |
| how do i limit access? [1] [2] | put the exact tool names you need in `toolFilter.include` | only connect a client you trust with all channels on that gateway |
| where do i set it up? [16] [2] | in openclaw, choose **settings → mcp → add server** | set the other app to launch `openclaw mcp serve` |
| how do i test it? [1] [2] | stop the gateway for `openclaw mcp doctor <name> --probe`, then start it again and try a search | keep the gateway running. call `conversations_list` to see chats without posting |

see also: [openclaw home assistant](https://dusk.bot/guides/openclaw-home-assistant)

## how do i add an mcp server to openclaw?

in openclaw's web dashboard, open **settings → mcp**. choose **add server** under **configured servers**. [16]

for a read-only test, connect openai's public documentation server. your agent can search guides without making api calls on your behalf. [5] openai receives the search terms, so leave private details out. [6] [11]

1. name the server `docs`. if you already use that name, pick another and use it throughout. [16]
2. openclaw offers streamable http, sse or stdio. [16] for openai's docs, choose **streamable http** and enter `https://developers.openai.com/mcp` as the url. [5]
3. select **add server**, then find `mcp.servers.docs` in the config editor below the list. [16]
4. set `toolFilter.include` to `["search_openai_docs"]` to show only the search tool from this server. [1] [6]

an empty `include` lets every tool through unless another rule blocks it. [7] to block the entire server, switch it off in settings. openclaw keeps the setup for later. [3]

## how do i test an mcp server in openclaw?

stop the gateway to probe the server, then start it again to try a search in chat. [1] saving in settings doesn't test the connection. even **signed in** only tells you openclaw saved a login. [3]

if you can't interrupt chats right now, inspect the saved settings and sign-in without connecting. [1] commands are from the docs, read 28 december 2026.

```
openclaw mcp status --verbose
```

if you run the gateway as a **background service**, use a terminal on that computer. stopping the service interrupts chats. [9] [15] replace `docs` if you chose a different name. [16]

```
openclaw gateway stop
openclaw mcp doctor docs --probe
openclaw gateway start
```

if the gateway runs **in your terminal**, press CtrlC there instead. use only the middle line above, then [start openclaw again](https://dusk.bot/guides/restart-openclaw) in that terminal. [9]

```
openclaw gateway run
```

look for `search_openai_docs` in the probe results. openclaw may prefix it with `docs__`. [1] [6]

in a new chat, ask the agent to use `docs` to find openai's guide to streaming responses. a correct answer alone doesn't tell you which tool the agent used. expand the tool activity and look for the search terms and the link the tool returned. [8]

## how do i run openclaw as an mcp server?

have the other app start openclaw's mcp server while the gateway runs. [2] a coding agent like claude code or codex can then read every listed conversation and send replies. the client can also approve requests to run commands or use plugins. [2]

if you only need a summary, share the relevant messages by hand. for a client you trust with all those channels, use this launch command. [17]

```
openclaw mcp serve
```

- for a **local gateway**, add an `openclaw` entry under `mcpServers` if your client uses that format. set `command` to `openclaw` and `args` to `["mcp", "serve"]` there. [2]
- for a **remote gateway**, add `--url` with the gateway's secure websocket address. use `--token-file` to keep the [gateway token](https://dusk.bot/guides/openclaw-gateway-token) out of the command. [2]

to verify access without posting, call `conversations_list` in the client. choose a familiar chat and read its history with `messages_read`. [2]

## how do i add a local mcp server from the terminal?

use `--command` to tell openclaw which program to start. a stdio server runs code on the gateway computer. [16] verify the publisher and watch for look-alike package names. give the program access only to the files it needs.

if the program needs an api key, don't type the key into openclaw's config. write a reference such as `${MCP_TOKEN}` there and set the environment variable. [4] [1]

stop the gateway before using the commands below. while it's running, `add` requires `--no-probe` and saves without connecting. [1] openclaw's example assumes you already have a node script. replace the folder and script path with yours. [16]

```
openclaw mcp add local-tools --command node --arg ./dist/mcp-server.js --cwd /srv/openclaw-tools
openclaw mcp doctor local-tools --probe
```

start the gateway again. if the script works in your terminal but fails in chat, make sure the gateway can find `node` and open the folder in `--cwd`. [16]

## how do i limit what an openclaw agent can do?

choose a read-only account for lookups and limit the tools your agent can see. openclaw applies its usual tool policy to mcp tools. [16]

- for **one chat**, an administrator can open **+ → plugins → manage plugins**, select **add mcp server** and choose **this session**. openclaw saves the entry globally but leaves it off elsewhere. [8]
- on a **shared gateway**, everyone uses the same oauth login for a server by default. for separate accounts, set `oauth.identity` to `per-requester`. this requires `gateway.publicOrigin`, normally an https address. send sign-in links privately. whoever opens one can link their account to the intended recipient. [4]
- in **codex sessions**, the default full permissions let codex call tools without asking. set the server's `codex.defaultToolsApprovalMode` to `prompt` to ask on every call. the setting applies only to codex. [1]

a read-only mcp server doesn't make the agent read-only. by default, openclaw's `exec` tool runs commands on the gateway computer without asking. those commands can change or delete files. if the agent doesn't need a shell, add `exec` to `tools.deny` in its [tool permissions](https://dusk.bot/guides/is-openclaw-safe). [10]

see also: [openclaw vs dusk bot](https://dusk.bot/vs/openclaw)

## why does the mcp server show up but its tools are missing?

if the probe lists the tool, look at the agent's permissions first. the `minimal` profile leaves mcp tools out. `coding` and `messaging` include them, subject to the agent's other rules. [1]

- if the **wrong tools** appear, compare `toolFilter.include` and `toolFilter.exclude` with the server's tool names. `read_*` matches every name starting with `read_`, even ones the server adds later. [1]
- if a **remote connection fails**, match the provider's transport. openclaw assumes sse for a url unless you choose streamable http. [4]
- if **oauth fails**, openclaw hides the tools until you sign in again. for a shared account, an administrator can choose **sign in** under **settings → mcp**. [3] [16]

## questions

### do i need mcporter to add mcp to openclaw?

no. openclaw saves servers directly under `mcp.servers`. its built-in commands skip entries in `config/mcporter.json` that the separate mcporter tool manages. [1] [17]

### can i give claude code access to just one openclaw session?

partly. the `attach` command gives claude code temporary access to one session's tools. openclaw's page doesn't say those tools stay inside that chat. openclaw picks the main session unless you choose another. access ends when claude code exits. your [other claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers) won't load for that run. [13]

### why is a chat missing from the openclaw mcp server?

openclaw needs a saved channel and recipient so it knows where to reply. if only older messages are missing, use `messages_read`. live events start when the client connects. [2]

### does openclaw include my mcp searches in its usage reports?

no. openclaw's telemetry service receives installation counts, update requests and update outcomes by default. those reports exclude prompts and messages.

each update check is stored with an approximate location, down to the city. feature statistics start disabled. if you plan to update manually, `update.checkOnStart: false` stops automatic updates and those gateway reports. [14] the mcp server still receives your query. [11]

## sources

1. [openclaw on saving servers, probing connections and limiting tools](https://docs.openclaw.ai/cli/mcp/registry.md), checked 28 december 2026
2. [openclaw as an mcp server and what the client can do](https://docs.openclaw.ai/cli/mcp/serve.md), checked 28 december 2026
3. [openclaw mcp settings and sign-in status](https://docs.openclaw.ai/cli/mcp/control-ui.md), checked 28 december 2026
4. [openclaw mcp transports and oauth accounts](https://docs.openclaw.ai/cli/mcp/transports.md), checked 28 december 2026
5. [openai's read-only documentation server](https://developers.openai.com/learn/docs-mcp.md), checked 28 december 2026
6. [openai's documentation search tool and the data it receives](https://developers.openai.com/api/docs/guides/tools-connectors-mcp), checked 28 december 2026
7. [how openclaw handles empty tool filters in the source code](https://github.com/openclaw/openclaw/blob/main/src/agents/mcp-tool-filter.ts), checked 28 december 2026
8. [openclaw chat controls and tool activity](https://docs.openclaw.ai/web/control-ui/chat.md), checked 28 december 2026
9. [openclaw on stopping and starting the gateway](https://docs.openclaw.ai/help/faq/logging-and-debugging.md), checked 28 december 2026
10. [openclaw shell commands and default permissions](https://docs.openclaw.ai/tools/exec.md), checked 28 december 2026
11. [model context protocol on clients, servers and tool calls](https://modelcontextprotocol.io/docs/learn/architecture), checked 28 december 2026
12. [how the openclaw gateway connects to chat channels](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
13. [temporary access to openclaw session tools for claude code](https://docs.openclaw.ai/cli/attach), checked 28 december 2026
14. [openclaw telemetry and update controls](https://docs.openclaw.ai/gateway/telemetry.md), checked 28 december 2026
15. [openclaw gateway service commands](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
16. [openclaw on adding servers and testing connections](https://docs.openclaw.ai/tools/mcp.md), checked 28 december 2026
17. [openclaw: mcp cli](https://docs.openclaw.ai/cli/mcp.md), checked 28 december 2026

## read next

- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)
- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)
- [**how do i connect gmail to openclaw?** let the reader read. you press send.](https://dusk.bot/guides/openclaw-gmail)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
