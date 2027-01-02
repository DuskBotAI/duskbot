---
title: "Zendesk MCP server setup and early access"
description: "Find your Zendesk MCP URL, join early access and limit Claude, Codex or Grok Build to ticket lookups. See what to use without Bridge."
url: https://dusk.bot/mcp/zendesk
---

# how to connect zendesk mcp for read-only ticket lookup

zendesk’s official mcp server uses `https://YOUR_SUBDOMAIN.zendesk.com/mcp`. [1] sign in through zendesk bridge with oauth 2.1. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/zendesk#how-made)

your admin must join the free external ai early access program. [2] zendesk plans to run it through 26 february 2027. [21] pricing and plan packaging may change at general availability. [2] [3] admins and agents with access to the connection can use it. [1]

## at a glance

| zendesk | official |
| --- | --- |
| who makes it [22] | zendesk |
| address [1] | `https://YOUR_SUBDOMAIN.zendesk.com/mcp` |
| where it runs [3] | remotely, with each tool running in its zendesk service |
| sign-in [3] | oauth 2.1 |
| what you need [1] | enrollment in the external ai early access program |
| read-only switch [18] | keep only lookup tools under tools and agents |
| cost [2] | free during early access, pricing and plans may change at general availability |

## connect zendesk

zendesk lists suite team, growth, professional, enterprise and enterprise plus. support plans include team, professional and enterprise. [1]

new custom and pre-built connections start active with no tools. [18] [2] your app controls confirmation prompts. [11] claude’s **Research** can skip them. grok build’s **Auto-review** runs allowlisted tools immediately. [8] [12]

1. admins join under **Admin Center** → **AI** → **External AI** → **External AI early access**. review the terms, then **I agree** → **Submit**. [2]
2. choose **Add connection** → **Use a pre-built provider** → **Next** for **Claude Code**, **Claude** or **Codex**. zendesk handles client registration. [1] during early access, each account gets one connection per pre-built provider. if yours already exists, use **Bring your own provider** below. [1]
3. name the connection, describe the lookup and select admins or your group. for read-only access, select only **Look up ticket** under **Add tools**. click **Next** → **Save**. [1] [4]
4. replace `YOUR_MCP_URL` below with the full address from **Setup** → **Tools**. keep any extra path. [1] [9]

**other apps and second connections** need a separate client before step 2. open **Admin Center** → **Apps and integrations** → **APIs** → **OAuth clients** → **Add OAuth client**. choose **Public** for pkce. leave **Allowed scopes** blank as bridge requires. this lets the client request any scope, including write. [1] [6]

choose **Add connection** → **Bring your own provider** with that client. continue at step 3. [1]

**second claude connection?** choose **Your own OAuth client** in claude and enter that client’s **Identifier**. reusing claude’s published identity gives you the existing connection’s tools, including any write tools, even with a different url. [9]

**marketplace plugins** have fixed tools. grok build’s can update tickets. [5] [11] claude’s can create and update tickets and help center articles, and edit translations. [19] if you accept that access, complete step 1 and follow the plugin instructions below.

**claude code**

use the client id from **Setup**. for **Bring your own provider**, use your oauth client’s **Identifier**. run this in your project to limit access to that project. [1] [7]

for **Bring your own provider**, register `http://localhost:8080/callback` under the zendesk client’s **Redirect URLs**. add `--callback-port 8080` before `--transport` below. otherwise claude code picks a random port. [6] [7]

run in your terminal

```
claude mcp add --client-id 'YOUR_CLIENT_ID' --transport http zendesk 'YOUR_MCP_URL'
```

open `/mcp` in claude code and complete browser sign-in. [7]

**claude, on the web and in the desktop app**

on free, pro, max and ultra, open **Connectors** → **+ Add** → **Add custom connector**. free allows one custom connector. [8]

on team and enterprise, an owner adds it under **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. enterprise also allows custom roles with **Manage access to Libraries**. members then find it under **Connectors** and click **Connect**. **Auto-connect** skips individual sign-in when configured. [8]

paste the tools url. choose **Continue** → **OAuth**. for a pre-built connection, select **Claude's OAuth client (CIMD)**. [8] [9]

for **Bring your own provider**, register `https://claude.ai/api/mcp/auth_callback` under the zendesk client’s **Redirect URLs**. [6] [8] choose **Your own OAuth client** and enter that client’s **Identifier** to keep the tool lists separate. [9] select **Add**, then **Connect**. [8]

for the marketplace plugin, admins can choose **Zendesk MCP Bridge** → **Add to Claude** and authorize zendesk. [19] [5]

**codex**

for a pre-built connection, use the codex command in **Setup** when available. otherwise run this. [1] [10]

pre-built provider

```
codex mcp add zendesk --url 'YOUR_MCP_URL'
```

for **Bring your own provider**, use this command instead. replace `YOUR_CLIENT_ID` with your oauth client’s **Identifier**. [1] [6]

custom provider

```
codex mcp add zendesk --url 'YOUR_MCP_URL' --oauth-client-id 'YOUR_CLIENT_ID'
```

copy the callback that codex prints into **Redirect URLs** and click **Save**. codex can add a different port at each sign-in. [6] [10]

if zendesk rejects the redirect, open `~/.codex/config.toml` and set `callback_port = 8080` under `[mcp_servers.zendesk.oauth]`. add `:8080` after `127.0.0.1` in both `callback_url` and zendesk’s **Redirect URLs**. keep the full callback path. [10] [6]

sign in if needed

```
codex mcp login zendesk
```

**cursor (now grok build)**

for read-only desktop access, choose **Bring your own provider**. register `http://localhost:8787/callback` under **Redirect URLs**. replace `YOUR_CLIENT_ID` with the client’s **Identifier**. [6] [12]

merge into ~/.cursor/mcp.json and sign in

```
{
  "mcpServers": {
    "zendesk": {
      "url": "YOUR_MCP_URL",
      "auth": {
        "CLIENT_ID": "YOUR_CLIENT_ID"
      }
    }
  }
}
```

the optional plugin can update tickets and draft internal notes. you can’t remove those tools in zendesk. [11] [5] grok build asks before running tools by default. [12]

install only if you want ticket updates

```
/add-plugin zendesk
```

authorize the plugin as an admin in both services. [11] [5]

**dusk bot, which we make**

paste the tools url under **Connect apps** → **MCP servers** → **Add server**. save the custom client’s **Identifier** under **Sign-in app** → **Client ID**. [13] [6]

copy the displayed callback into the zendesk client’s **Redirect URLs** before choosing **Sign in**. [13] [6]

plugin connections start admins-only. after authorization, open the connection under **External AI** → **Basic information**. choose **Admins and agents in select groups**, select the groups and click **Save**. [5]

after a lookup, admins can open **Admin Center** → **Account** → **Logs** → **Transaction log**. find your name under **Actor** and **Successful** under **Outcome**. [14]

see also: [servicenow](https://dusk.bot/mcp/servicenow), [zendesk](https://dusk.bot/integrations/zendesk), [jira](https://dusk.bot/mcp/jira), [gong](https://dusk.bot/mcp/gong)

## what it can read and change

each action needs its tool under **Tools and Agents**. grant only **Look up ticket** and this connection can only read tickets you can access. [3] [18] bridge enforces that limit through tool grants. blank oauth scopes still allow write requests, so keep your token private. [2] [6] early access excludes destructive actions and bulk exports. [2]

|  | read | change |
| --- | --- | --- |
| tickets [1] [4] | look up a ticket by number | create tickets or change their status and assignee |
| comments [3] [4] | search ticket conversations | add a private note or update a comment |
| macros [1] [4] | preview changes to a ticket | create or apply a shared reply |
| triggers [4] | inspect routing conditions | create a trigger that routes tickets to a group |
| admin settings [2] | search settings and review usage | no |

## a safe first question

paste this into your ai app

```
ask me for a zendesk ticket number. look up only that ticket. return its number, subject and status. make no changes.
```

search the same number in support. under **Tickets**, compare **ID**, **Subject** and the status icon. [15] [16]

if they differ, open the ticket. search results can lag behind recent changes. [16]

## what works without zendesk bridge?

reminia publishes an [unofficial local server](https://github.com/reminia/zendesk-mcp-server). ticket data passes through it to your app. it requests write access by default. [17]

create a separate **Public** oauth client. register `http://localhost:4567/callback` under **Redirect URLs**. set **Allowed scopes** to `tickets:read users:read hc:read`. [17]

`users:read` adds requester and assignee details. omit `hc:read` from both settings if you don’t need help center articles. [17]

clone and build the server with git and uv. [17]

```
git clone https://github.com/reminia/zendesk-mcp-server.git
cd zendesk-mcp-server
uv venv && uv pip install -e .
cp .env.example .env
```

in `.env` set `ZENDESK_SUBDOMAIN` to your subdomain, `ZENDESK_CLIENT_ID` to the client’s **Identifier** and `ZENDESK_OAUTH_SCOPES` to the same scopes. then run `uv run zendesk-auth` to sign in. [17]

it keeps your tokens in `~/.config/zendesk-mcp/tokens.json` by default. keep that file and `.env` out of chat and git. [17]

replace `/path/to/zendesk-mcp-server` with the repository’s absolute path. run the claude code command from your project. it adds the server to that project only. [7] codex adds it to `~/.codex/config.toml` for every project by default. [10]

```
claude mcp add zendesk -- uv --directory "/path/to/zendesk-mcp-server" run zendesk
```

```
codex mcp add zendesk -- uv --directory "/path/to/zendesk-mcp-server" run zendesk
```

for claude desktop, merge the entry below into your config file. save, then quit and reopen claude desktop. [17] [20]

- macos: `~/Library/Application Support/Claude/claude_desktop_config.json`
- windows: `%APPDATA%\Claude\claude_desktop_config.json`
- linux: `~/.config/Claude/claude_desktop_config.json`

for grok build, merge the same entry into `~/.cursor/mcp.json` for every project. [12]

```
{
  "mcpServers": {
    "zendesk": {
      "command": "uv",
      "args": ["--directory", "/path/to/zendesk-mcp-server", "run", "zendesk"]
    }
  }
}
```

in dusk bot, which we make, choose **Connect apps** → **MCP servers** → **Add server**. paste the `mcpServers` json block above into the box. [13]

## why does claude list a different zendesk address?

the **Zendesk MCP Bridge** plugin uses `https://mcp.zendesk.com/integrations/mcp`. its fixed tools can create and update tickets and help center articles, and update translations. [19] [5]

use a [custom connector](https://dusk.bot/guides/claude-connectors) with your account’s tools url to choose which actions zendesk exposes. [1]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| setup shows `0/150` [1] [4] [18] | the connection has no tools yet. | under **Tools and Agents**, add **Look up ticket** and click **Save**. |
| sign-in works but the ticket lookup fails [3] [14] | your role, group or connection permissions can block the request. | open the ticket in support. if you can read it there, ask your admin to inspect **Policy decision** in the transaction log. |
| two claude connections show identical tools [1] [6] [8] [9] | both connections can resolve to the same published claude identity. | use **Bring your own provider** for the second connection. register `https://claude.ai/api/mcp/auth_callback` under its own oauth client’s **Redirect URLs**. remove the second connector in claude. add it again using **Your own OAuth client** and that client’s **Identifier**. |

## when a plain integration is simpler

looking for your open queue? search `assignee:me status:open` in support. select **Tickets** and sort by **Updated**. no connection needed. [15] [16]

## questions

### do i need the zendesk mcp client?

no. the client lets zendesk call outside tools in action flows. bridge lets your ai app call zendesk tools. [1]

### how do i pause access for everyone?

under **External AI**, open the connection and choose **Actions** → **Deactivate**. access stops immediately. choose **Activate** to resume. [18]

## sources

1. [zendesk: external ai setup and supported plans](https://support.zendesk.com/hc/en-us/articles/11400026079130-Connecting-external-AI-agents-to-the-Zendesk-MCP-server-or-Zendesk-AI-agents-EAP), checked 29 december 2026
2. [zendesk: bridge permissions and enrollment](https://support.zendesk.com/hc/en-us/articles/11398710406554-Understanding-Zendesk-Bridge-and-allowing-external-AI-agents-to-perform-actions-in-Zendesk-EAP), checked 29 december 2026
3. [zendesk: bridge faq and troubleshooting](https://support.zendesk.com/hc/en-us/articles/11458059060250-Zendesk-Bridge-FAQ-EAP), checked 29 december 2026
4. [zendesk: ticket, macro and trigger playbooks](https://support.zendesk.com/hc/en-us/articles/11469226584986-Using-Zendesk-playbooks-with-external-AI-agents), checked 29 december 2026
5. [zendesk: partner plugins and group access](https://support.zendesk.com/hc/en-us/articles/11469397822746-Using-partner-AI-plugins-with-Zendesk), checked 29 december 2026
6. [zendesk: registering an oauth client for pkce](https://support.zendesk.com/hc/en-us/articles/4408845965210-Using-OAuth-authentication-with-your-application), checked 29 december 2026
7. [anthropic: claude code mcp scopes and sign-in](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [anthropic: custom web connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
9. [zendesk staff: claude identity and duplicate tools](https://community.zendesk.com/zendesk-eap-zendesk-bridge-173/having-issues-connecting-zdb-to-claude-desktop-and-official-external-ai-connectors-22923), checked 29 december 2026
10. [openai: codex mcp client registration](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
11. [zendesk: cursor plugin installation](https://support.zendesk.com/hc/en-us/articles/11662655046682-Announcing-new-supported-AI-plugins-for-Zendesk-Bridge), checked 29 december 2026
12. [grok build: oauth callbacks and tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
13. [dusk: custom mcp servers and registered clients](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
14. [zendesk: transaction log fields and filters](https://support.zendesk.com/hc/en-us/articles/11400455464090-Monitoring-external-AI-agents-and-tracking-their-activity-in-Zendesk-EAP), checked 29 december 2026
15. [zendesk: ticket search syntax](https://support.zendesk.com/hc/en-us/articles/4408882086298-Search-reference-for-tickets), checked 29 december 2026
16. [zendesk: support search filters and columns](https://support.zendesk.com/hc/en-us/articles/4408894221594-Searching-Zendesk-Support-data), checked 29 december 2026
17. [reminia: local server, scopes and token storage](https://github.com/reminia/zendesk-mcp-server), checked 29 december 2026
18. [zendesk: editing and deactivating connections](https://support.zendesk.com/hc/en-us/articles/11400523951642-Editing-and-managing-external-AI-agents-in-Zendesk-EAP), checked 29 december 2026
19. [anthropic: zendesk mcp bridge plugin and tools](https://claude.com/marketplace/plugins/zendesk-mcp-bridge), checked 29 december 2026
20. [model context protocol: claude desktop config paths and restart](https://modelcontextprotocol.io/docs/develop/connect-local-servers), checked 29 december 2026
21. [zendesk product team: open eap dates](https://community.zendesk.com/zendesk-eap-zendesk-bridge-173/welcome-to-the-zendesk-bridge-open-eap-22894), checked 29 december 2026
22. [zendesk: bridge launch](https://www.zendesk.com/blog/product-news/zendesk-bridge/), checked 29 december 2026

## read next

- [**slack mcp setup and client ids by app** find the thread without posting.](https://dusk.bot/mcp/slack)
- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**when does an ai customer service agent count a case as solved?** a handoff can still cost you money.](https://dusk.bot/guides/ai-customer-service-agent)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
