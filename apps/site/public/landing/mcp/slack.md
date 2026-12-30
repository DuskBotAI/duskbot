---
title: "Slack MCP server setup for Claude, Codex and Grok Build"
description: "Connect Slack MCP to Claude Code, Claude, Codex or Grok Build. See which apps need a client ID and how to search without posting."
url: https://dusk.bot/mcp/slack
---

# slack mcp setup and client ids by app

slack runs its official mcp server at `https://mcp.slack.com/mcp`. [1] sign in with oauth and choose your workspace in the browser. [22] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/slack#how-made)

slack blocks automatic client registration. [1] claude code and grok build (cursor) offer plugins. [11] claude supports plugins on all plans. its built-in slack connector requires team or enterprise. [32] [4] direct setup in codex or dusk bot (which we make) needs your slack app’s client id and secret. [3] [25]

## at a glance

| slack | official |
| --- | --- |
| who makes it [1] | slack |
| address [1] | `https://mcp.slack.com/mcp` |
| where it runs [35] | slack hosts and manages the server |
| sign-in [22] | oauth with your slack workspace |
| what you need [1] | a ready-made partner connection or your own internal slack app |
| read-only switch [3] | use your own slack app and grant only read scopes under oauth & permissions |

## connect slack

`chat:write` lets your app send and schedule messages as you. [1] [33] automatic approval can let it post without another prompt. [9] get admin approval if your workspace requires it. [3]

for public search only, [make your own slack app](https://dusk.bot/mcp/slack#connect-with-your-own-slack-app), add only `search:read.public` to it, and request only that scope in your ai app. [8] skip the plugins. cancel sign-in if slack lists more access. [23]

slack’s plugin lists `slack_search_public`, but slack’s mcp docs don’t say if that scope alone enables it. [21] [1]

claude’s built-in connector searches channels, dms and files. slack’s separate plugin for claude can also post. [4] [21]

**claude code**

type this in claude code

```
/plugin install slack
```

for the server alone, use slack’s published client id instead. [22] [2]

or run this in a terminal

```
claude mcp add --transport http --client-id 1601185624273.8899143856786 --callback-port 3118 slack https://mcp.slack.com/mcp
```

then open claude code, type `/mcp`, pick **slack** and sign in. [3]

**claude, on the web and in the desktop app**

on any plan, open [slack’s plugin](https://claude.com/marketplace/plugins/slack-connector), select **Add to Claude** and sign in. [32] [21] you don’t need your own slack app. the plugin can post. [22] [21]

for a custom connection, [create your slack app](https://dusk.bot/mcp/slack#connect-with-your-own-slack-app). on free, pro, max or ultra, open **Customize** → **Connectors** → **+ Add** → **Add custom connector**. free allows one custom connector. [23]

on team or enterprise, an owner or primary owner opens **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. enterprise also allows a custom role with **Manage access to Libraries**. [23]

enter `https://mcp.slack.com/mcp` and select **Continue** → **OAuth** → **Your own OAuth client**. enter your client id and secret, then select **Add**. [23]

members then select **Connect** under **Connectors**. if your organization enables **Auto-connect**, you skip individual sign-in. [23]

for the built-in connector on team or enterprise, a slack admin installs **Claude** from the slack marketplace. a claude owner enables **Slack** under **Organization settings** → **Connectors**. then open **Customize** → **Connectors** → **Slack** → **Connect**. [4]

when the built-in connector connects, **Disconnect** replaces **Connect**. in a chat, open **+** → **Connectors** and turn on **Slack**. [4]

**codex**

make [your own slack app](https://dusk.bot/mcp/slack#connect-with-your-own-slack-app) first. in bash, run `read -rs SLACK_CLIENT_SECRET` and enter its **Client Secret**. [3]

for public search only, don’t approve the first browser sign-in. it requests write access. [29] [20] press `Ctrl+C` in the terminal. codex has already saved the server, so continue with the login command below. [29]

run this in a terminal

```
codex mcp add slack --url https://mcp.slack.com/mcp --oauth-client-id YOUR_CLIENT_ID --oauth-client-secret "$SLACK_CLIENT_SECRET"
```

request only the public search scope

```
codex mcp login slack --scopes search:read.public
```

**cursor (now grok build)**

type this in agent chat

```
/add-plugin slack
```

for the server alone, use slack’s published client id. [11] [5]

or add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "slack": {
      "url": "https://mcp.slack.com/mcp",
      "auth": {
        "CLIENT_ID": "3660753192626.8903469228982"
      }
    }
  }
}
```

save and click **Connect**. [5]

**dusk bot, which we make**

[create your slack app](https://dusk.bot/mcp/slack#connect-with-your-own-slack-app). open **Connect apps** → **MCP servers** → **Add server** and paste the address below. [25]

server address

```
https://mcp.slack.com/mcp
```

under **Edit details** → **Sign-in app**, enter your client id, secret and `search:read.public` under **Scopes**. save. register the redirect shown in slack’s **OAuth & Permissions** → **Redirect URLs**. then press **Sign in**. [25] [3]

see also: [gmail](https://dusk.bot/mcp/gmail), [gong](https://dusk.bot/mcp/gong), [servicenow](https://dusk.bot/mcp/servicenow)

## what it can read and change

connecting posts nothing. your token determines which tools your app can call. [18] [34]

|  | read | change |
| --- | --- | --- |
| messages [1] | search by author or date, read a thread and its reactions | send now, schedule a message or add a reaction |
| channels [1] | list your channels and their members | start a channel, dm or group dm |
| pins [1] | list pinned messages | pin or unpin a message outside slack connect |
| canvases [1] | read a canvas as markdown | create, edit or share a canvas |
| files [1] | find and read files | upload a file and share it in a channel |
| lists and to-dos [1] | read list records and your to-dos | create or update lists, records and to-dos |
| salesforce [1] | find records and linked channels if you connected salesforce | create a channel and link it to its record in salesforce |

## a safe first question

paste this into your ai app

```
in slack, who posted the newest message containing “welcome” in #general? return only the author, date and link. don’t post or react.
```

search slack for `in:#general "welcome"` and select **Messages**. compare the link with the newest match by date. [12]

nothing found? swap in a public channel and a word you see there.

## connect with your own slack app

codex needs this. claude code and grok build can use it to grant less. claude web and desktop request slack’s advertised permissions, including writes. [23] [20]

1. open [slack app settings](https://api.slack.com/apps) → **Create New App** → **Pick features**. create an internal app. [16]
2. under **Agents**, enable **Slack Model Context Protocol (MCP) Server**. [3]
3. to limit access to public search, add only `search:read.public` under **OAuth & Permissions** → **Scopes** → **User Token Scopes**. [17] [8]
4. under **OAuth & Permissions** → **Redirect URLs**, save your app’s entry below. [3] leave **PKCE** off for these client-secret setups. only slack support can switch it back off. [7]
5. find **Client ID** and **Client Secret** under **Basic Information**. keep the secret out of chat and git. [3]

| app | redirect url |
| --- | --- |
| claude code | `http://localhost:3118/callback` [19] |
| codex | `http://127.0.0.1` without a port or path. slack accepts codex’s changing port and callback id. [3] [6] |
| claude web and desktop | `https://claude.ai/api/mcp/auth_callback` [23] |
| grok build desktop | `http://localhost:8787/callback` [10] |
| grok build web and agents | `https://www.cursor.com/agents/mcp/oauth/callback` [10] |
| dusk | `http://127.0.0.1:36284/mcp-oauth/callback` for the address above. use the redirect shown after saving. [24] [25] |

**claude code**

```
claude mcp add --transport http --client-id YOUR_CLIENT_ID --client-secret --callback-port 3118 slack https://mcp.slack.com/mcp
```

`--client-secret` hides your input. [3] [19] claude code saves the server under your current project by default. before running `/mcp`, open `~/.claude.json` and find `projects` → your folder → `mcpServers` → `slack` → `oauth`. add `"scopes": "search:read.public"` there. [19]

**grok build**

store the secret in the `SLACK_CLIENT_SECRET` environment variable. replace the published `auth` block in `~/.cursor/mcp.json` with this one. [10] [28]

```
"auth": {
  "CLIENT_ID": "YOUR_CLIENT_ID",
  "CLIENT_SECRET": "${env:SLACK_CLIENT_SECRET}",
  "scopes": ["search:read.public"]
}
```

if slack requests more than `search:read.public`, cancel sign-in and fix the scopes first. [23] [26]

already granted more? revoke your previous authorization first. [26] in slack, open **Tools & settings** → **Manage apps** → **Installed apps** → your app → **App details** → **Configuration**. under **Authorized members**, choose **See all** → **Revoke** beside your account. [27]

## can i restrict search to one channel?

`in:#general` filters one query. `search:read.public` reaches even public channels you haven’t joined. [12] [8]

omit `search:read.private` (private channels), `search:read.im` (dms) and `search:read.mpim` (group dms). [8]

## will it ask before sending?

in claude, **Always allow** skips future prompts. under **Tool permissions**, set every write tool to **Blocked**. remember canvas edits too. [9] [21]

claude code defaults to auto mode in interactive terminals from v2.1.283. [30] under `/permissions`, add an **Ask** rule for `mcp__plugin_slack_slack` if you installed the plugin. [19] [22] for a direct connection, use `mcp__slack` instead. both forms cover every tool from their server. [31]

in codex, set `default_tools_approval_mode = "writes"` under `[mcp_servers.slack]` to prompt for tools without a read-only label. [6]

grok build asks by default. expand the tool’s arrow to inspect the destination and text. [10]

dusk never pre-approves custom servers. prompts depend on your engine and approval mode. the claude engine shows **Allow**/**Deny** cards. the codex engine keeps its on-request policy. acp engines pass on the agent’s own prompts. [25]

## how do i limit codex to the public search scope?

for future logins, set `scopes = ["search:read.public"]` under `[mcp_servers.slack]` in `~/.codex/config.toml` [6]

without a scope setting or login flag, codex can request slack’s advertised permissions, including writes. [6] [20] keep the file private. codex stores the client secret there. [3]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| sign-in stops at dynamic client registration [1] [3] | slack requires a registered app. | use a partner connection or your internal app’s client id and secret. unlisted apps can’t connect. |
| codex installs slack without a sign-in prompt [11] [3] | slack’s codex plugin adds skills only. | connect directly with your internal app’s client id and secret. |
| sign-in never returns from slack [3] [6] [19] [28] | `localhost` and `127.0.0.1` count as different hosts. codex adds a port and callback id by default. | for codex, register `http://127.0.0.1` without a port or path. for claude code, use `--callback-port 3118` to match the table. on v2.1.229, upgrade to v2.1.231 or later, or also register `http://127.0.0.1:3118/callback` |
| search works but a public thread won’t open [1] [3] | history needs separate access. | if you need replies, add `channels:history` to both the app and the requested scopes. sign in again. |

see also: [when slack last had trouble](https://dusk.bot/status/slack)

## when a plain integration is simpler

for one thread on a paid slack plan, click **Summarize** at the top on desktop. **More details** shows the sources. [13] [14]

## questions

### is slackbot’s mcp client the same thing?

no. it lets slackbot call other apps from inside slack. [15]

### which other partners does slack list?

chatgpt, credal ai, devin, dropbox, guru, jasper, notion, perplexity, thoughtspot, wordsmith and workleap. slack’s openai and chatgpt entries link to the same setup. [15]

## sources

1. [slack: mcp tools and user scopes](https://docs.slack.dev/ai/slack-mcp-server/), checked 29 december 2026
2. [slack: connect ai tools to slack](https://docs.slack.dev/), checked 29 december 2026
3. [slack: connect the mcp server to agent harnesses](https://docs.slack.dev/ai/slack-mcp-server/connect-to-harnesses/), checked 29 december 2026
4. [anthropic: slack integration](https://claude.com/docs/connectors/slack), checked 29 december 2026
5. [slack: connect to cursor](https://docs.slack.dev/ai/slack-mcp-server/connect-to-cursor/), checked 29 december 2026
6. [openai: codex oauth clients, callbacks and scopes](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
7. [slack: using pkce](https://docs.slack.dev/authentication/using-pkce/), checked 29 december 2026
8. [slack: real-time search permissions](https://docs.slack.dev/apis/web-api/real-time-search-api/), checked 29 december 2026
9. [anthropic: connector tool permissions](https://claude.com/docs/connectors/getting-started), checked 29 december 2026
10. [grok build: mcp tool approval and oauth settings](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
11. [slack: mcp and skills plugin](https://docs.slack.dev/ai/slack-skills-plugin/), checked 29 december 2026
12. [slack: search filters and sorting](https://slack.com/help/articles/202528808-Search-in-Slack), checked 29 december 2026
13. [slack: summarize a thread](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack), checked 29 december 2026
14. [slack: ai features by plan](https://slack.com/help/articles/58690227336979-Guide-to-working-with-AI-in-Slack), checked 29 december 2026
15. [slack: server partners and the slackbot client](https://slack.com/help/articles/48855576908307-Guide-to-Model-Context-Protocol-in-Slack), checked 29 december 2026
16. [slack: create an app in app settings](https://docs.slack.dev/app-management/quickstart-app-settings/), checked 29 december 2026
17. [slack: add user token scopes](https://docs.slack.dev/apis/web-api/using-web-api-with-postman/), checked 29 december 2026
18. [model context protocol: tool calls and approval](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), checked 29 december 2026
19. [anthropic: claude code oauth, scopes, plugin tool names and callback ports](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
20. [slack: oauth permissions advertised to clients](https://mcp.slack.com/.well-known/oauth-protected-resource), checked 29 december 2026
21. [anthropic: slack tools](https://claude.com/marketplace/plugins/slack-connector), checked 29 december 2026
22. [slack: connect to claude](https://docs.slack.dev/ai/slack-mcp-server/connect-to-claude/), checked 29 december 2026
23. [anthropic: custom connectors and oauth redirects](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
24. [dusk: mcp oauth callback and registered clients](https://raw.githubusercontent.com/DuskBotAI/duskbot/main/server/mcp-oauth.ts), checked 29 december 2026
25. [dusk: sign-in app credentials, scopes and engine approvals](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
26. [slack: requesting and adding oauth scopes](https://docs.slack.dev/authentication/installing-with-oauth/), checked 29 december 2026
27. [slack: revoke an app authorization](https://slack.com/help/articles/360003125231-Remove-apps-and-custom-integrations-from-your-workspace), checked 29 december 2026
28. [slack: live oauth authorization server metadata](https://mcp.slack.com/.well-known/oauth-authorization-server), checked 29 december 2026
29. [openai: codex cli callback selection and automatic sign-in](https://raw.githubusercontent.com/openai/codex/main/codex-rs/cli/src/mcp_cmd.rs), checked 29 december 2026
30. [anthropic: claude code starting permission modes](https://code.claude.com/docs/en/permission-modes.md), checked 29 december 2026
31. [anthropic: claude code permission rules for mcp tools](https://code.claude.com/docs/en/permissions.md), checked 29 december 2026
32. [anthropic: plugin availability by plan](https://support.claude.com/en/articles/13837440-use-plugins-in-claude), checked 29 december 2026
33. [slack: user token identity](https://docs.slack.dev/authentication/tokens/), checked 29 december 2026
34. [slack: tool discovery](https://docs.slack.dev/ai/mcp-overview/), checked 29 december 2026
35. [slack: developing with the mcp server](https://docs.slack.dev/ai/slack-mcp-server/developing/), checked 29 december 2026

## read next

- [**how to connect linear mcp and limit team access** read the backlog without changing it.](https://dusk.bot/mcp/linear)
- [**how to connect notion mcp and limit what it can edit** know which pages your ai can edit.](https://dusk.bot/mcp/notion)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i use claude in slack?** ask in the thread or keep the reply private.](https://dusk.bot/integrations/slack)
- [**which apps can i connect to grok bot?** your bots share the apps you connect.](https://dusk.bot/guides/grok-bot-connectors)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
