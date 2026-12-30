---
title: "Perplexity MCP setup for Claude Code, Codex and Cursor"
description: "Connect Perplexity search to Claude Code, Codex, Cursor or Claude Desktop. See what each tool costs and how to add an MCP server to Perplexity."
url: https://dusk.bot/guides/perplexity-mcp
---

# how do i set up perplexity mcp?

for perplexity search in claude code, codex or cursor (now grok build), [10] add `https://api.perplexity.ai/mcp` as a remote server. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/perplexity-mcp#how-made)

sign in through your browser or use an api key. [1] perplexity charges api rates either way. [1] to use another app's tools inside perplexity, open **plugins** and add that app's mcp server. [4]

## which perplexity mcp connection do i need?

start with the app where you'll type your question. that's the [mcp client](https://dusk.bot/guides/what-is-mcp). the server provides the tools. [1] [4]

| what you want | what to add | how to connect |
| --- | --- | --- |
| web search in your editor [1] | hosted perplexity api server | browser sign-in or api key |
| search in a client that needs stdio [1] | local perplexity api server | api key and node.js |
| a task like creating a pdf [7] | perplexity computer at `https://www.perplexity.ai/rest/computer/mcp` | oauth only, uses computer credits, can act in apps you connect |
| another app's tools in perplexity [4] [5] | custom remote connector | the mcp server's https url, plus oauth or an api key if required |

## how do i add perplexity mcp to claude code or codex?

**browser sign-in requires an admin of an api organization that can pay for calls.** [1] if you need to create one, follow the link on the sign-in screen. then restart the connection from your editor. [1]

**claude code.** run this in your project folder. [1] [2]

```
claude mcp add --transport http perplexity https://api.perplexity.ai/mcp
```

open `/mcp` inside claude code. select **perplexity**, sign in and choose the api organization to bill. [1]

**codex.** run the command below and follow the browser prompts. [1]

```
codex mcp add perplexity --url https://api.perplexity.ai/mcp
```

if the browser doesn't open, run `codex mcp login perplexity` to start sign-in. [1]

send this prompt in either app.

```
use perplexity_search to find the latest stable python release. give me the release date and a link to the announcement on python.org.
```

look at the tool call behind the answer. you want to see `perplexity_search`. your editor's built-in search can also return convincing links. [1]

see also: [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

## where does the config go in cursor and claude desktop?

**cursor takes a json entry. claude desktop has a form for the same server.** [1]

in cursor on macos or linux, open `~/.cursor/mcp.json` and add the following entry. if you already have `mcpServers`, put `perplexity` alongside your other servers. [1]

```
{
  "mcpServers": {
    "perplexity": {
      "url": "https://api.perplexity.ai/mcp"
    }
  }
}
```

open cursor's mcp settings and connect **perplexity** to sign in. [1]

**on claude team or enterprise**, ask an authorized admin to add the server under **organization settings → connectors → add → custom → web** and configure authentication. [1] once it's available, open **customize → connectors** and select **connect** next to perplexity. [1]

**on a personal account**, open **customize → connectors → + add → add custom connector** in claude desktop. [1]

1. enter **perplexity** as the name. paste `https://api.perplexity.ai/mcp` into the remote server url field. [1]
2. select **continue**, review the authentication settings and select **continue** again. [1]
3. choose **sign in now** under **authentication**. click **add** and finish in your browser. [1]

## how do i keep the api key out of git?

**keep the key in your launch environment. save only its name in the project.** [1]

generate a key in perplexity's api portal. on macos or linux, set it in the shell where you'll start your client. [1]

```
export PERPLEXITY_API_KEY="your_api_key_here"
```

for **codex with an api key**, use this registration in place of the browser sign-in command. [1]

```
codex mcp add perplexity --url https://api.perplexity.ai/mcp --bearer-token-env-var PERPLEXITY_API_KEY
codex
```

for **local claude code**, install node.js 18.17 or later. use this option if you need a local process that communicates over stdio. [1]

```
claude mcp add perplexity --env 'PERPLEXITY_API_KEY=${PERPLEXITY_API_KEY}' -- npx -y @perplexity-ai/mcp-server
claude
```

that package and the hosted server are perplexity's own. [1] [6] copy the package name exactly. a lookalike would get your key.

keep the single quotes. they preserve the variable reference in claude code's private configuration. [1]

in a shared `.mcp.json`, keep `${PERPLEXITY_API_KEY}` in the `env` entry. [1] review the server command before giving it your key. when you first launch claude code in the project, approve the server if you trust it. [1] [2]

switching between local and hosted setups? replace the existing registration before adding another with the same name. [1]

see also: [notebooklm mcp](https://dusk.bot/guides/notebooklm-mcp)

## what does each perplexity mcp tool cost?

**use search for links and context for a page you already found.** the other tools charge for model tokens and the tools they call. [1] [3]

- `perplexity_search` costs $0.005 per successful request. set `search_type: "fast"` for $0.001 per successful request. [1] [3] fast search needs local server version 1.3.0 or later. the hosted server already supports it. [1]
- `perplexity_context` costs $0.001 per fetched url. asking it to score pages against criteria adds input token charges. [1] [3]
- `perplexity_ask` uses the agent api's fast setting for a short answer. `perplexity_reason` uses medium for analysis. `perplexity_research` uses high for a report with citations. [1]

those last three have no fixed price per answer. a standard agent api web search adds $0.0025 per invocation. a url fetch adds $0.0005 per invocation, plus any extraction model tokens. [3]

**one request can cover several searches.** `perplexity_search` accepts an array of up to five queries. perplexity counts a successful request as one billing unit, even if it finds nothing. [6] [3]

```
call perplexity_search once with this query array:
["python release schedule", "python supported versions"]
return the official source for each.
```

**does pro include api credits?** no. perplexity bills api usage separately, even on pro. [8] buy api credits first. some new api accounts get a one-time $10 credit that lasts 60 days. [9] **automatic top up** refills your balance when it drops below $2. leave it off if you want spending to stop. [9]

the 4,000 bonus credits on [perplexity pro](https://dusk.bot/ai-plans/perplexity) cover computer tasks. [11] [12] open **billing** in the api console for actual charges. [3]

## how do i add an mcp server to perplexity?

**only connect a server you trust.** its operator controls what the server stores and what its tools can do. [4] a connector can do everything its api key allows. give the key only the permissions you need. [4] when you stop using a connector, revoke its key in that service. [4]

1. on the web, open **plugins → add custom → add mcp connector → remote**. [4] in the mac app, open **plugins → add custom → connector → add mcp connector**. [5]
2. enter a name and the mcp server's https url. under **advanced**, choose the transport and authentication your server requires. [4] for oauth without dynamic client registration, get the client id and secret first. register `https://www.perplexity.ai/rest/connections/oauth_callback` with the service. [4] if your organization uses the enterprise subdomain, register `https://enterprise.perplexity.ai/rest/connections/oauth_callback` instead. [4]
3. review the requested access. tick the risk acknowledgement and select **add as plugin** or **add**. [4]
4. after **add as plugin**, select **connect** if it appears on the plugin's page. after **add**, open the connector card to authenticate and enable it. [4] name the connector in your first request. [4]

if your connector reads support tickets, try “using the support connector, list open tickets about failed uploads. include the link to each ticket.”

missing **add custom** at work? ask an admin to turn on **allow members to add custom connectors** under **organization settings → connectors**. it starts off. [4]

the perplexity mac app doesn't accept custom local command-based servers. an `npx` command from an editor setup won't work in its url field. [5]

## why is perplexity mcp not working?

**find out whether the server failed to start, sign in or finish a search.** in claude code, run `claude mcp list` to see the connection status. [2]

- **401 unauthorized.** open `/mcp`, select the server and sign in again. [2] if you configured an authorization header, verify the key. remove the header to switch to browser sign-in. claude code won't switch automatically after a rejected header. [2]
- **npx missing.** run `node --version` and `npx --version` from the environment that launches your client. make sure its `PATH` includes both programs, then restart the client. [1]
- **local server exits immediately.** a missing `PERPLEXITY_API_KEY` can cause exit code 1. set a nonempty value in the launch shell and restart. [1]
- **research times out.** the local server waits 5 minutes by default. set `PERPLEXITY_TIMEOUT_MS=600000` in its environment for longer research runs. [6]
- **claude code times out during startup.** run `MCP_TIMEOUT=60000 claude` to give the server a minute to start. [2]

## questions

### why does perplexity disappear when i switch projects in claude code?

claude code's default scope keeps the server private to your current project. add `--scope user` to the registration command to make it available across your projects on that machine. [2]

### why can i search but can't use perplexity_context?

the local server needs version 1.5.0 or later for `perplexity_context`. the hosted server already supports it. [1]

### does max_tokens make perplexity_ask give shorter answers?

no. for `perplexity_ask` and `perplexity_reason`, `max_tokens` limits the search material the model receives. `max_tokens_per_page` limits how much it takes from each result. neither sets the length of the reply. [6]

### does a timeout cancel a perplexity computer task?

no. computer can keep working after the mcp call stops waiting. call `read_thread` with the original `thread_id` to see its progress. look at `web_state.task_status` before sending the job again. [7]

## sources

1. [perplexity api mcp server setup, authentication and tools](https://docs.perplexity.ai/docs/getting-started/integrations/mcp-server), checked 29 december 2026
2. [claude code mcp configuration, scopes and troubleshooting](https://code.claude.com/docs/en/mcp), checked 29 december 2026
3. [perplexity api pricing for search, context and agent tools](https://docs.perplexity.ai/docs/getting-started/pricing), checked 29 december 2026
4. [perplexity help on adding custom remote connectors](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors), checked 29 december 2026
5. [perplexity help on local and remote mcp servers](https://www.perplexity.ai/help-center/en/articles/11502712-local-and-remote-mcps-for-perplexity), checked 29 december 2026
6. [perplexity's mcp server repository and troubleshooting instructions](https://github.com/perplexityai/modelcontextprotocol), checked 29 december 2026
7. [perplexity computer mcp authentication, credits and task status](https://docs.perplexity.ai/docs/getting-started/integrations/computer-mcp-server), checked 29 december 2026
8. [perplexity subscription comparison and api credits](https://www.perplexity.ai/help-center/en/articles/11187416-which-perplexity-subscription-plan-is-right-for-you), checked 29 december 2026
9. [perplexity help on api credits and automatic top-ups](https://www.perplexity.ai/help-center/en/articles/10354847-api-payment-and-billing), checked 29 december 2026
10. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
11. [perplexity pricing](https://www.perplexity.ai/hub/pricing), checked 30 december 2026
12. [perplexity help on computer task credit usage](https://www.perplexity.ai/help-center/en/articles/13837784-what-is-computer), checked 29 december 2026

## read next

- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
