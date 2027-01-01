---
title: "Linear MCP server setup and read-only access"
description: "Connect Linear MCP to Claude Code, Claude, Codex or Grok Build. Get the read-only URL, choose one team and verify access with a single issue."
url: https://dusk.bot/mcp/linear
---

# how to connect linear mcp and limit team access

linear’s official mcp server at `https://mcp.linear.app/mcp` allows reads and writes by default. [1] sign in to linear with oauth in your browser. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/linear#how-made)

your app can edit issues. if it lists an issue deletion tool, it can delete them too. [2] choose read-only access and select the teams you need at sign-in. workspace data stays visible. [1]

## at a glance

| linear | official |
| --- | --- |
| who makes it [18] | linear |
| address [1] | `https://mcp.linear.app/mcp` |
| where it runs [1] | linear hosts and manages the server |
| sign-in [1] | oauth 2.1 with automatic client registration |
| what you need [12] | paid workspaces can require approval for third-party apps |
| read-only switch [1] | choose read-only at sign-in or use the read-only endpoint |

## connect linear

for read-only tools, replace the address below with `https://mcp.linear.app/mcp/readonly` before connecting. [1] at sign-in, select only the teams you need. [1]

codex starts sign-in automatically. for read-only access, run this instead of both codex lines below. [1] [5]

```
codex mcp add linear --url https://mcp.linear.app/mcp/readonly
```

**claude code**

run this in a terminal

```
claude mcp add --transport http linear https://mcp.linear.app/mcp
```

then open claude code, type `/mcp`, pick **linear** and sign in.

if you use a claude.ai login, look for linear in `/mcp` before adding another connection. [6]

**claude, on the web and in the desktop app**

if the connectors page already lists linear and its tools cover your job, connect it there. for this exact address, press **+ add**, then **add custom connector**, and paste it.

server address

```
https://mcp.linear.app/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

first find **Linear** in **Connectors** and connect it there. [1] for `/mcp/readonly` use a custom connector with **Automatic registration (DCR)**. [1] [4]

owners and primary owners can add custom connectors on team and enterprise. enterprise also allows custom roles with **Manage access to Libraries**. [4]

**codex**

run this in a terminal

```
codex mcp add linear --url https://mcp.linear.app/mcp
```

codex opens the sign-in by itself. if it doesn't, or to sign in again, run `codex mcp login linear`.

skip the login line if `add` signed you in. [1] to remove write access, revoke the grant in linear before running `codex mcp login linear --scopes read` [5] [14]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "linear": {
      "url": "https://mcp.linear.app/mcp"
    }
  }
}
```

open **Customize**, find linear and sign in through your browser when prompted. [9] linear supports automatic client registration, so leave out `CLIENT_ID` and the `auth` block. [1] [9]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://mcp.linear.app/mcp
```

press **sign in** when it asks.

review permissions in linear under **Settings** → **Account** → **Security & Access** → **Authorized applications**. [10] [11]

see also: [jira](https://dusk.bot/mcp/jira), [notion](https://dusk.bot/mcp/notion)

## what it can read and change

connecting alone changes no issues. apps can run write tools without asking, including during claude research. [8] [4]

these examples include tools upstash listed for its upsy proxy in december 2026. linear’s tool names can change. check your app’s own list. in claude code, open `/mcp` to see the tools. [2] [6]

|  | read | change |
| --- | --- | --- |
| issues [1] [2] | find issues by team, assignee or cycle | create issues, change status, priority or assignee, and delete issues where available |
| comments [1] [2] | read the discussion on a bug | post findings or edit a comment |
| projects [1] [2] | find projects and follow their progress | create a project, edit it or add milestones |
| project updates [2] | read earlier updates and project activity | save a private draft or publish an update |
| documents [1] [13] | read a planning document | create or edit a document |

to recover a deleted issue within 30 days, press `G` then `X` for team archives. open **Recently deleted issues**, select the issue and press `#` to restore it. [3]

## a safe first question

paste this into your ai app

```
in linear, what’s the newest issue i created that you can see? return only its id, title and status. make no changes.
```

press `G` then `M` for **My Issues**. switch to **Created** and compare the first issue from a team you allowed. [7]

if the titles differ, review your workspace and team selection. [1]

## can i limit access to one project?

linear lets you pick teams at sign-in. its mcp setup shows no project picker. other issues in that team and workspace data stay visible. [1]

for a single bug, copy the issue into chat instead.

## will it ask before posting a comment?

linear normally puts your name on the comment. if your app automatically approves the tool, it can post without asking. [14] [8]

in claude, **Research** can run connector tools without further approval. first disable linear’s write tools under **Search and tools** or use the read-only address. **Allow always** also skips future prompts for that tool. [4] [1]

grok build’s default **Auto-review** mode runs allowlisted mcp tools immediately. a classifier reviews the rest, so linear writes can run without asking. [9] [17] to block writes, use the read-only address. [1]

in codex, put `default_tools_approval_mode = "writes"` under `[mcp_servers.linear]` in `~/.codex/config.toml` to require approval for tools that lack a read-only label. [5]

## how do i take back write access?

under **Authorized applications**, hover over your app and choose **Revoke access**. sign in again with read-only access. [10] [14]

using [claude code](https://dusk.bot/guides/claude-code-mcp-servers) with a claude.ai login? open `/mcp` and turn off other linear connections that can write. [6]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| an old setup using `/sse` fails to connect [1] | linear retired its sse endpoint. | remove any `sse-only` setting. use `https://mcp.linear.app/mcp` over streamable http. |
| linear asks you to request app approval [12] | your workspace requires approval for third-party apps. | request approval there. a workspace owner handles enterprise requests. an admin handles other paid plans. |
| reconnecting still shows the wrong workspace [1] | linear keeps the workspace tied to the existing oauth session. | use separate sign-ins per workspace. with `mcp-remote`, give each workspace its own `MCP_REMOTE_CONFIG_DIR` and authorize each separately. |
| linear returns `401` with `invalid_token` [1] | the token expired or someone revoked it. linear doesn't say which. | if your app can't refresh the token, reconnect linear in mcp settings and sign in again. |

see also: [linear status](https://dusk.bot/status/linear)

## when a plain integration is simpler

rewriting one bug report? open it in linear, press `Cmd/Ctrl + K` and choose **Copy issue as Markdown**. review the title, description and any video transcript before pasting into chat. [15]

## questions

### can i use a linear api key instead of oauth?

yes, if your app supports bearer tokens. [1] a personal key acts as you. keep it out of chat, shared configs and git. [14] [16]

on claude team or enterprise, everyone using a custom connector shares its api key’s access. linear attributes changes made with your personal key to you. [4] [14] prefer oauth. if you use a shared key, grant only **Read** and limit it to teams members should see. [11]

in codex, store the key in an environment variable and set `bearer_token_env_var = "LINEAR_API_KEY"` under `[mcp_servers.linear]`. [5]

if permitted, create a key under **Settings** → **Account** → **Security & Access**. choose only **Read** and the teams you need. linear accepts the key in the `Authorization` header with the `Bearer` prefix. [1] [11]

if it leaks, ask an admin to revoke it under **Settings** → **Administration** → **API**. [11]

### do i have to reconnect every 25 days?

not necessarily. linear’s 25-day window can renew when your app refreshes its credentials. if it can’t, sign in again when the window expires. [13]

### why did claude skip the linear consent screen?

auto-connect (beta) requires matching emails, linear business or enterprise and claude team or enterprise. admins configure both services. [1]

you keep your linear permissions, including any write access. you can’t pick read-only access or teams at sign-in. ask your admin for a read-only connector instead. [1] [4]

## sources

1. [linear: mcp server](https://linear.app/docs/mcp), checked 29 december 2026
2. [upstash: linear issue and project tools through upsy](https://upstash.com/kb/ai-project-manager), checked 29 december 2026
3. [linear: delete and archive issues](https://linear.app/docs/delete-archive-issues), checked 29 december 2026
4. [anthropic: custom connectors using remote mcp](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
5. [openai: codex mcp configuration and oauth scopes](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
6. [anthropic: claude code mcp and claude.ai connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
7. [linear: my issues](https://linear.app/docs/my-issues), checked 29 december 2026
8. [model context protocol: tool calls and user control](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), checked 29 december 2026
9. [grok build: mcp setup, oauth and tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
10. [linear: security and access](https://linear.app/docs/security-and-access), checked 29 december 2026
11. [linear: api keys and permissions](https://linear.app/docs/api-and-webhooks), checked 29 december 2026
12. [linear: third-party app approvals](https://linear.app/docs/third-party-application-approvals), checked 29 december 2026
13. [linear: mcp server markdown reference](https://linear.app/docs/mcp.md), checked 29 december 2026
14. [linear: oauth actor authorization and scope changes](https://linear.app/developers/oauth-actor-authorization), checked 29 december 2026
15. [linear: editor and markdown shortcuts](https://linear.app/docs/editor), checked 29 december 2026
16. [openai: api key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety), checked 29 december 2026
17. [grok build: run modes and auto-review](https://docs.grok.com/build/agents-window/agent/security/run-modes.md), checked 29 december 2026
18. [linear: official mcp server announcement](https://linear.app/changelog/2025-05-01-mcp), checked 29 december 2026

## read next

- [**slack mcp setup and client ids by app** find the thread without posting.](https://dusk.bot/mcp/slack)
- [**a linear bot that spots missing context before planning** better issue context before the planning call.](https://dusk.bot/integrations/linear)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**which ai project manager should you use?** the seat price is only part of the bill.](https://dusk.bot/guides/ai-project-manager)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
