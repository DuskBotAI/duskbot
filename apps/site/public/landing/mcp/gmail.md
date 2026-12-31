---
title: "Gmail MCP server setup and sending permissions"
description: "Connect Google’s Gmail MCP server to Claude Code, Claude, Codex or Grok Build. Start with read-only search and see when Google asks before sending."
url: https://dusk.bot/mcp/gmail
---

# how to connect gmail mcp with read-only access

google runs its official gmail mcp server at `https://gmailmcp.googleapis.com/mcp/v1` as a remote service. [16]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/gmail#how-made)

for read-only access, sign in with your own google cloud oauth client and request only the `gmail.messages.readonly` scope. [1] [7] google’s claude plugin includes sending tools. [5] with write access, google lets apps save drafts and email you without asking. it asks by default before sending to others. [3]

## at a glance

| gmail | official |
| --- | --- |
| who makes it [16] | google |
| address [16] | `https://gmailmcp.googleapis.com/mcp/v1` |
| where it runs [27] | remotely on google’s servers |
| sign-in [27] | google oauth 2.0 with a registered ai agent client |
| what you need [15] | your own oauth client needs a google cloud project with the gmail api and gmail mcp api enabled |
| read-only switch [28] | request only gmail.messages.readonly to search and read email |
| cost [26] | standard tier includes 5,000 free requests per project daily |

## connect gmail

for read-only searches, request only `https://www.googleapis.com/auth/gmail.messages.readonly` in your app. [7] [8] to read drafts and settings too, use `https://www.googleapis.com/auth/gmail.readonly` instead. [25] [21]

**claude web and desktop** custom connectors request everything gmail advertises, including full mailbox access. [11] [8] grant only read access if google offers that choice. otherwise cancel and use claude code, codex or grok build to limit scopes.

[google’s personal mode](https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=web&isAgent=true) works only for your own google account. select or create a project. google enables core workspace services and skips separate consent screen setup. [1]

missing `resourcemanager.projects.create`? select an existing project or ask your admin for the **Project Creator** role. [1]

1. name your **Web application**. under **Authorized redirect URIs** → **+ Add URI**, enter your app’s callback below.
2. select **Use this client for an AI-powered agent**. review and accept the policy, then click **Continue**. [1]
3. save the **Client ID** and **Client Secret**. keep the secret out of chat and git. [9]

sharing a client or enabling only gmail? follow [google’s manual setup](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server#enable-apis). add your chosen read scope under **Google Auth Platform** → **Data Access** → **Add or Remove Scopes**. [1]

**claude code**

with a claude.ai login, you can use google’s [gmail plugin](https://claude.com/marketplace/plugins/gmail) from claude. it includes sending tools. run `/reload-plugins` then `/mcp` to find it. [5] [10]

for a separate read-only connection, register `http://localhost:8080/callback` in google. replace `YOUR_CLIENT_ID` below. [10]

in your terminal

```
claude mcp add-json gmail '{"type":"http","url":"https://gmailmcp.googleapis.com/mcp/v1","oauth":{"clientId":"YOUR_CLIENT_ID","callbackPort":8080,"scopes":"https://www.googleapis.com/auth/gmail.messages.readonly"}}' --client-secret
```

enter the secret at the masked prompt. sign in with `claude mcp login gmail` [10]

**claude, on the web and in the desktop app**

open [google’s gmail plugin](https://claude.com/marketplace/plugins/gmail) in claude’s marketplace. click **Add to Claude** and sign in with google. [5]

on team or enterprise, an owner can add it under **Organization settings** → **Connectors** → **Browse connectors** → **Add to your team**. each member signs in individually. [6]

switching to your own client? claude allows one connector per url. google’s plugin uses the same address. remove it first through its three-dot menu → **Remove**. [5] [11]

on team or enterprise, an owner removes the shared connector under **Organization settings** → **Connectors**. this affects everyone. [11]

register `https://claude.ai/api/mcp/auth_callback` in google. [1] review the full mailbox permissions claude requests before accepting. [11] [8]

on free, pro, max or ultra, open **Connectors** → **+ Add** → **Add custom connector**. free allows one custom connector. [11]

paste `https://gmailmcp.googleapis.com/mcp/v1` and click **Continue**. choose **OAuth** → **Your own OAuth client**. enter both credentials and click **Add**. click **Connect** if prompted and sign in with google. [11] [6]

on team or enterprise, use [google’s manual setup](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server#enable-apis) for a shared client. under **Audience**, choose **Internal** if available. otherwise choose **External** and add test users. [1]

an owner opens **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. [11]

the owner pastes `https://gmailmcp.googleapis.com/mcp/v1` and clicks **Continue**. choose **OAuth** → **Your own OAuth client**. enter both credentials and click **Add**. each member then clicks **Connect** and signs in with google. [11]

**codex**

register `http://127.0.0.1:5555/callback` in google. add the configuration below before signing in. replace both credentials privately. codex stores the secret in plain text, so keep the file private. [12] [24]

merge into ~/.codex/config.toml

```
[mcp_servers.gmail]
url = "https://gmailmcp.googleapis.com/mcp/v1"
scopes = ["https://www.googleapis.com/auth/gmail.messages.readonly"]

[mcp_servers.gmail.oauth]
client_id = "YOUR_CLIENT_ID"
client_secret = "YOUR_CLIENT_SECRET"
callback_url = "http://127.0.0.1:5555/callback"
callback_port = 5555
```

sign in for read-only mail search

```
codex mcp login gmail
```

**cursor (now grok build)**

for grok build desktop, register `http://localhost:8787/callback` in google. set `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` in your system environment. [14]

merge into .cursor/mcp.json for one project or ~/.cursor/mcp.json for all projects

```
{
  "mcpServers": {
    "gmail": {
      "url": "https://gmailmcp.googleapis.com/mcp/v1",
      "auth": {
        "CLIENT_ID": "${env:GMAIL_CLIENT_ID}",
        "CLIENT_SECRET": "${env:GMAIL_CLIENT_SECRET}",
        "scopes": ["https://www.googleapis.com/auth/gmail.messages.readonly"]
      }
    }
  }
}
```

enable gmail under **Customize** and sign in with google in your browser. [14]

**dusk bot, which we make**

add servers under **Connect apps** → **MCP servers**. the docs don’t explain google’s oauth sign-in here. write to [hello@dusk.bot](mailto:hello@dusk.bot) or use the built-in connection below. [22]

the built-in [gmail connection](https://dusk.bot/integrations/gmail) routes your mail through composio. it doesn’t use google’s gmail mcp server. [23]

open **Connected apps** → **Gmail**. link your free composio account once, then sign in with google. choose read-only access for your bot. this limits that bot’s actions independently of google’s `gmail.messages.readonly` scope. [22] [23]

google lists tools before sign-in. run the search below to confirm mailbox access. [15]

see also: [google drive](https://dusk.bot/mcp/google-drive), [linkedin](https://dusk.bot/mcp/linkedin)

## what it can read and change

these tools come from google’s `/mcp/v1` endpoint. your oauth grant decides which ones work. [16] [1]

|  | read | change |
| --- | --- | --- |
| messages [1] [7] | search conversations by sender or subject | send, reply to or forward mail |
| drafts [1] [19] | list and read saved drafts | create, revise or send a draft |
| labels [2] [16] | list your labels | create, rename, apply or remove labels, including sensitive labels |
| filters [2] | inspect incoming mail rules | create a filter |
| spam [7] [16] | thread searches exclude spam | mark or unmark messages and threads as spam |
| trash [7] [16] | find deleted messages | trash or restore messages and threads |

google asks before each move to trash and blocks permanent deletion by third-party agents. [3] within 30 days, select the message under **More** → **Trash**, then **Move to** → **Inbox**. [17]

## a safe first question

paste this into your ai app

```
in gmail, call search_threads once with query in:inbox newer_than:7d, pageSize 1 and view THREAD_VIEW_SUMMARY. return only the thread link and message count. change nothing.
```

search gmail for `in:inbox newer_than:7d` and compare the linked conversation’s message count. confirm you’re in the same account. [7]

workspace may ask before reading external mail. google filters out suspicious, confidential and encrypted messages. [3] [7]

## how many searches are free?

the standard tier gives each project 5,000 free requests a day. each `search_threads` call uses 10, so you get 500 searches if you do nothing else. [26]

from 1 april 2027, scaled-tier projects pay from the first successful mcp request. [26]

## can i create drafts without sending rights?

`gmail.compose` includes sending. add only `https://www.googleapis.com/auth/gmail.drafts.create` to your read scope. [18] [19]

open **Drafts** in gmail to review recipients and send the reply yourself.

## who approves a forward?

an email can hide instructions to forward another thread. that’s [prompt injection](https://dusk.bot/glossary/prompt-injection). verify every recipient before choosing **Allow once**. **Always allow this tool** can cover new recipients too. [1] [3]

with claude’s built-in gmail connector, choose **Manual** to approve each send. **Auto** can send without asking. [4]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| `Access blocked` or `access_not_configured` on google’s sign-in page [4] [1] | your workspace admin controls which apps and ai agents can reach gmail. | ask your admin to trust claude or allow your oauth client and review external agent rules. |
| gmail looks connected but searches return `401` or `403` [1] [15] | google lets apps discover tools before authentication. | finish sign-in. confirm your read scope and enable **Gmail API** and **Gmail MCP API** in the client’s project. |
| `invalid token` [1] [2] | google may reject a client that lacks the ai agent setting. | open **Google Auth Platform** → **Clients**. select **Use this client for an AI-powered agent**. create a new client if you can’t update yours. |
| `redirect_uri_mismatch` [12] [20] | your app’s callback differs from google’s entry. | match the host, port and entire path under **Authorized redirect URIs**. in codex, use the same port for `callback_url` and `callback_port`. |
| `MissingRequiredClientCapability` [3] [10] [14] [16] | google needs approval and your app hasn’t declared support for approval forms. | claude code supports google’s `2026-07-28` approval flow. grok build lists elicitation without naming that revision. if the error persists, use `https://gmailmcp.googleapis.com/mcp/v1self` with the same read-only scope. it skips results that need approval and omits `send_message`. |

see also: [when gmail last had trouble](https://dusk.bot/status/gmail)

## when a plain integration is simpler

rewriting one reply? paste the relevant lines into chat and send the result from gmail. for regular searches, claude’s built-in [gmail connector](https://dusk.bot/guides/claude-connectors) saves you the google cloud setup. open **Connectors** → **+** → **Gmail** → **Connect**. [4] [6]

## questions

### how do i take back a saved approval?

open [workspace studio settings](https://studio.workspace.google.com/settings) → **Permissions** → **Non-Google**. find the agent and click **Remove**. [3]

revoke access in [google account connections](https://myaccount.google.com/connections) to block the app. saved approvals can survive reconnection for up to 90 days. [15]

### why does google ask me to sign in every hour?

web clients default to online access. to let your app renew access, add `offline_access` alongside your gmail scope. [1]

- in claude code, use `"scopes":"https://www.googleapis.com/auth/gmail.messages.readonly offline_access"` inside `oauth` [10]
- in codex, use `scopes = ["https://www.googleapis.com/auth/gmail.messages.readonly", "offline_access"]` under `[mcp_servers.gmail]` [12]
- in grok build, add `"offline_access"` as a second item in `auth.scopes` [14]

remove the existing connection in your google account and sign in again. [1]

claude’s custom connectors request `offline_access` when google advertises it. google doesn’t list it. [11] [24] without a refresh token, expect another sign-in about every hour. [1]

## sources

1. [google: configure the gmail mcp server](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server), checked 29 december 2026
2. [google: gmail release notes and sending tools](https://developers.google.com/workspace/gmail/release-notes), checked 29 december 2026
3. [google: mcp approval forms and saved permissions](https://developers.google.com/workspace/guides/mcp-elicitation), checked 29 december 2026
4. [anthropic: gmail connector and sending permissions](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors), checked 29 december 2026
5. [anthropic: google’s gmail listing and server address](https://claude.com/marketplace/plugins/gmail), checked 29 december 2026
6. [anthropic: connect apps to claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
7. [google: gmail thread search, result fields and exclusions](https://developers.google.com/workspace/gmail/api/reference/mcp/tools_list/search_threads), checked 29 december 2026
8. [google: gmail mcp supported oauth scopes](https://gmailmcp.googleapis.com/.well-known/oauth-protected-resource/mcp/v1), checked 29 december 2026
9. [google: manage oauth clients and protect client secrets](https://support.google.com/cloud/answer/15549257?hl=en), checked 29 december 2026
10. [anthropic: claude code connectors and preconfigured oauth credentials](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
11. [anthropic: custom connectors using remote mcp](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
12. [openai: codex mcp oauth clients, callbacks and scopes](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
13. [openai: codex automatic oauth login when adding a server](https://github.com/openai/codex/blob/main/codex-rs/cli/src/mcp_cmd.rs), checked 29 december 2026
14. [grok build: static oauth credentials and desktop callback](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
15. [google: workspace mcp authentication and troubleshooting](https://developers.google.com/workspace/guides/configure-mcp-servers), checked 29 december 2026
16. [google: gmail mcp tools by endpoint](https://developers.google.com/workspace/gmail/api/reference/mcp), checked 29 december 2026
17. [google: delete and recover gmail messages](https://support.google.com/mail/answer/7401?hl=en), checked 29 december 2026
18. [google: create draft permissions](https://developers.google.com/workspace/gmail/api/reference/mcp/tools_list/create_draft), checked 29 december 2026
19. [google: send message permissions](https://developers.google.com/workspace/gmail/api/reference/mcp/tools_list/send_message), checked 29 december 2026
20. [google: oauth web application redirect requirements](https://developers.google.com/identity/protocols/oauth2/web-server), checked 29 december 2026
21. [google: list drafts permissions](https://developers.google.com/workspace/gmail/api/reference/mcp/tools_list/list_drafts), checked 29 december 2026
22. [dusk: connected apps and read-only permissions](https://dusk.bot/docs/files-and-apps), checked 29 december 2026
23. [dusk: gmail connection and per-bot permissions](https://dusk.bot/integrations/gmail), checked 29 december 2026
24. [google: authorization server metadata and supported scopes](https://accounts.google.com/.well-known/openid-configuration), checked 29 december 2026
25. [google: gmail oauth scopes](https://developers.google.com/workspace/gmail/api/auth/scopes.md.txt), checked 29 december 2026
26. [google: gmail mcp quotas and billing](https://developers.google.com/workspace/gmail/api/guides/quotas), checked 29 december 2026
27. [google: remote gmail mcp server](https://developers.google.com/workspace/gmail/api/guides/configure-mcp-server.md.txt), checked 29 december 2026
28. [google: gmail api discovery document](https://raw.githubusercontent.com/googleapis/google-api-python-client/main/googleapiclient/discovery_cache/documents/gmail.v1.json), checked 29 december 2026

## read next

- [**slack mcp setup and client ids by app** find the thread without posting.](https://dusk.bot/mcp/slack)
- [**how do i use chatgpt to write and send emails?** write the reply before connecting your inbox.](https://dusk.bot/guides/chatgpt-email)
- [**how do i connect gmail to openclaw?** let the reader read. you press send.](https://dusk.bot/guides/openclaw-gmail)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**which ai sales agent should i use?** which emails wait for your approval?](https://dusk.bot/guides/ai-sales-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
