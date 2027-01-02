---
title: "Salesforce MCP server setup and read-only access"
description: "Connect Salesforce MCP to Claude, Codex or Grok Build. Get the hosted URL, register your app and look up deals with read-only access."
url: https://dusk.bot/mcp/salesforce
---

# how to connect salesforce mcp to your org

salesforce hosts its official mcp server for org data at `https://api.salesforce.com/platform/mcp/v1/platform/headless` in production. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/salesforce#how-made)

sign in with salesforce oauth using your registered app’s client id. [32] [34] salesforce leaves the server off by default. [26] production requires usage-based billing before an admin can activate it and register your app. sandboxes skip that requirement. [25]

## at a glance

| salesforce | official |
| --- | --- |
| who makes it [35] | salesforce |
| address [1] | `https://api.salesforce.com/platform/mcp/v1/platform/headless` |
| where it runs [32] | salesforce hosts it |
| sign-in [34] | per-user oauth 2.0 with pkce |
| what you need [23] | personal agents included on starter, pro suite, enterprise, unlimited, core, advanced and max |
| read-only switch [2] | for record lookups, connect to the sobject reads server |
| cost [34] | production requires usage-based billing |

## connect salesforce

**only looking up deals?** the custom setups below use **SObject Reads**. it cannot change records. [2]

`https://api.salesforce.com/platform/mcp/v1/platform/sobject-reads`

for sandbox or scratch, use `https://api.salesforce.com/platform/mcp/v1/sandbox/platform/sobject-reads` [2]

developer edition uses the production url. on professional or performance, ask your account executive about upgrading for included personal agent access. [7] [23]

**need writes?** the full server can edit and delete records without asking. under **Setup** → **MCP Servers** → **Salesforce** → **Governance** → **User Consent for Dispatch**, choose **Require consent every 15 minutes** before connecting. [1]

a scope alone leaves tasks, events and setup objects under your usual permissions. [5]

**for your admin**

1. confirm data 360, digital wallet and flex credits for production. assign **Manage Headless Toolkit** to the admin. [3] [4]
2. **Setup** → **API Catalog** → **MCP Servers** → **SObject Reads** → **Activate**. choose **Salesforce** for the full server or claude plugin. [26] [27]
3. **Setup** → **Users** → **Permission Sets** → **New**. save, then use **Manage Assignments** to add only the intended users. [4]
4. get the callback from your app below. in **Headless Toolkit App** → **Secure** → **Agent Identity** → **Register an Agent**, choose local or hosted, then **With Salesforce (OAuth)**. enter the callback under **Redirect URL**. salesforce allows one redirect per agent. [6] [4]
5. select your permission set. without one, anyone in your org can authorize the app. [6] [4]
6. choose **Create a new scope** → **Create from scratch** → **Add Objects** → **Opportunity**. allow only **Read** → **Create & Apply**. [4]
7. reopen the agent → **Consumer Key and Secret**. replace `YOUR_CLIENT_ID` with the consumer key. only hosted clients need the secret. keep it out of chat and git. [32] [8]

**claude code**

with a claude.ai login, look for the existing connector in `/mcp` first. otherwise register a local agent with `http://localhost:8080/callback` [8] [9]

use claude code v2.1.231 or later. v2.1.229 sends `127.0.0.1` instead of `localhost`, and salesforce allows only one redirect per agent. [9] [6]

run in your project terminal

```
claude mcp add --transport http --client-id YOUR_CLIENT_ID --callback-port 8080 salesforce https://api.salesforce.com/platform/mcp/v1/platform/sobject-reads
```

open `/mcp` and select `salesforce` to sign in. [9]

**claude, on the web and in the desktop app**

the salesforce plugin needs claude team or enterprise with plugins, code execution and file creation enabled. salesforce requires enterprise or higher with flex credits. [27]

your salesforce admin turns on **Salesforce in Claude** in **Salesforce Go**, activates **Salesforce** and registers a hosted agent with `https://claude.ai/api/mcp/auth_callback` [27] [8]

a claude owner opens **Plugins** → **Salesforce** → **Add** → **Make available to org members**. if your sidebar says **Customize**, open the plugin’s **Connectors** tab and click **Add for your team** instead. [27]

plugin server url for production

```
https://api.salesforce.com/platform/mcp/v1/platform/headless
```

enter the consumer key in **OAuth Client ID** and the secret in **OAuth Client Secret**. click **Connect**. [27]

for read-only access, open **Organization settings** → **Connectors** → **Salesforce** → **Tools**. set **Dispatch** to **Blocked**. keep **Discover**, **Describe** and **Dispatch (Read-Only)** on **Always allow**. [30] [33]

beta connections end in march 2027. set tool restrictions again before users sign in. [27]

open **Plugins**, or **Customize** → **Plugins** → **Discover**. find **Salesforce** → **Add** → **Finish setup** if prompted. sign in with your salesforce account. [11] [31]

for a custom read-only connector, register a hosted agent with `https://claude.ai/api/mcp/auth_callback` even on desktop. [8] [10]

**Connectors** → **+ Add** → **Add custom connector**. team and enterprise owners use **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. [10]

paste the **SObject Reads** url → **Continue** → **OAuth** → **Your own OAuth client**. enter the consumer key and secret → **Add** → **Connect**. an existing salesforce session skips the login challenge. [8] [10]

**codex**

before registration, add the server to get its oauth callback. leave `YOUR_CLIENT_ID` unchanged for this step. [12] [13]

run in your terminal

```
codex -c 'mcp_oauth_callback_url="http://localhost:8765/callback"' -c mcp_oauth_callback_port=8765 mcp add salesforce --url https://api.salesforce.com/platform/mcp/v1/platform/sobject-reads --oauth-client-id YOUR_CLIENT_ID
```

give your admin the exact callback that codex prints, including any suffix. if none prints, copy `callback_url` from `[mcp_servers.salesforce.oauth]` in `~/.codex/config.toml` [12]

register a local agent. in that same section, replace `YOUR_CLIENT_ID` with your consumer key. keep the saved `callback_url`. [12]

sign in after registration

```
codex -c 'mcp_oauth_callback_url="http://localhost:8765/callback"' -c mcp_oauth_callback_port=8765 mcp login salesforce
```

**cursor (now grok build)**

register a local agent with `http://localhost:8787/callback` for desktop. merge this into `~/.cursor/mcp.json` and sign in through your browser. [15] [16]

grok build desktop

```
{
  "mcpServers": {
    "salesforce": {
      "url": "https://api.salesforce.com/platform/mcp/v1/platform/sobject-reads",
      "auth": {
        "CLIENT_ID": "YOUR_CLIENT_ID"
      }
    }
  }
}
```

**dusk bot, which we make**

on a team cloud, everyone can use an admin’s server. bots using that connection can read records with the signer’s salesforce permissions. [17] [28] dusk’s docs show no private option for oauth servers. [17]

if you’re a team cloud admin, sign in only with a salesforce account whose read access every teammate may share. limit the agent’s scope to **Opportunity** → **Read**. [4] [28]

bots inherit all enabled global servers by default. under **Tools** → **Access** → **MCP servers**, exclude salesforce from each bot you control that doesn’t need it. [17]

open **Connect apps** → **MCP servers** → **Add server**. paste the read-only url and save. [17]

server url

```
https://api.salesforce.com/platform/mcp/v1/platform/sobject-reads
```

edit the saved server. under **Sign-in app** → **Client ID**, enter `YOUR_CLIENT_ID` for now and save. copy the redirect uri the editor shows. the port stays fixed for this server address. register a local agent with that exact redirect uri. [17] [4]

redirect format

```
http://127.0.0.1:<port>/mcp-oauth/callback
```

under **Sign-in app** → **Client ID**, replace `YOUR_CLIENT_ID` with the consumer key. leave **Client secret** blank for local use. save, confirm the redirect matches, then click **Sign in**. [17] [32]

approve in salesforce. if you’re connecting from another computer, the return page won’t load. copy its full address into **Redirect URL** and choose **Complete sign-in**. finish within five minutes in the same session. keep that address private. [17]

look for `soqlQuery` on **SObject Reads** or `dispatch_readonly` on the full server. [2] [1]

see also: [gong](https://dusk.bot/mcp/gong), [salesforce](https://dusk.bot/integrations/salesforce)

## what it can read and change

the full server inherits your permissions unless a scope narrows them. apex and flows in system mode can exceed those permissions. code, flows and packages can keep running for other users after the chat. use a sandbox first for admin work. [28] [1]

|  | read | change |
| --- | --- | --- |
| deals [1] [2] | read stage and close date | create, edit or delete opportunities |
| orders (commerce cloud order management) [1] | find an order | cancel it or issue a refund |
| fields [1] | inspect picklist values | create custom fields and validation rules |

deleted a deal? open **App Launcher** → **Recycle Bin**. select it and click **Restore**. you usually have 15 days. [18] [19]

## a safe first question

paste this into your ai app

```
ask me for one salesforce opportunity id. read only that deal. return its stage and close date. make no changes.
```

open **Opportunities** and copy the id from the deal’s url. compare **Stage** and **Close Date** under **Details**. [20] [21]

if either field is missing, review your field permissions. [28]

## will salesforce ask before changing a deal?

**Don’t require consent** skips prompts unless a skill asks. **Require consent every 15 minutes** covers reads too. each approval lasts 15 minutes. [1]

## when do reads cost flex credits?

salesforce didn’t meter agent actions at launch in december 2026. it promises 30 days’ written notice before metering starts. personal agents will use included actions before flex credits. [23] [29]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| the **MCP Servers** page is missing [14] | your org may lack the mcp service permission. | confirm your edition, then ask salesforce support to enable `MCPService` |
| a user can’t authorize the app [4] [5] | the agent requires a permission set they lack. | assign them the agent’s permission set under **Manage Assignments**. |
| sign-in fails on the redirect [6] [9] [24] | the callback must match exactly. | compare the host, port and path with the agent’s redirect uri. on claude code v2.1.229, upgrade to v2.1.231 or later. |
| `INVALID_OPERATION` during a read-only dispatch [1] [2] | the action needs write access. salesforce rolled it back. | to stay read-only, ask for stage and close date by opportunity id instead of running the skill. use `dispatch` only for intended changes. |
| your org blocks the standard login [7] | your org requires my domain. | find **My Domain Name** under **Setup** → **My Domain**. for read-only production access, use `https://api.salesforce.com/platform/mcp/v1/d/YOUR_MY_DOMAIN/platform/sobject-reads` |

## when a plain integration is simpler

for one deal, read **Details** in **Opportunities**. [21] use hosted mcp for org data and [salesforce dx mcp](https://dusk.bot/mcp/salesforce-dx) for apex tests and metadata deployments. [22]

## questions

### can i reuse my headless 360 beta setup?

register again and switch to `platform/headless` before the beta retires on march 8, 2027. your old external client app won’t carry over. [25]

### how do i pause access for everyone?

open **Setup** → **API Catalog** → **MCP Servers**. select the server and click **Deactivate**. this cuts access for every app using that server. [5] [26]

## sources

1. [salesforce: server tools and dispatch controls](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/references/reference/salesforce-mcp.html), checked 29 december 2026
2. [salesforce: sobject reads](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/references/reference/sobject-reads.html), checked 29 december 2026
3. [left main: assign the manage headless toolkit permission set](https://docs.leftmainrei.co/v1/docs/how-to-connect-claude-to-leftmain), checked 29 december 2026
4. [salesforce developers japan: prepare your org and create an opportunity scope](https://developer.salesforce.com/jpblogs/2026/12/headless-toolkit-app-agent-identity-jp), checked 29 december 2026
5. [salesforce geek: agent scope limits and server activation](https://salesforcegeek.in/connect-claude-salesforce-hosted-mcp-server-headless-toolkit/), checked 29 december 2026
6. [salesforce: register an agent with oauth](https://help.salesforce.com/s/articleView?id=platform.headless_toolkit_app_register_an_agent_web_server_flow.htm&language=en_US&type=5), checked 29 december 2026
7. [salesforce: server urls by org type](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/server-urls.html), checked 29 december 2026
8. [salesforce: configure claude](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/claude.html), checked 29 december 2026
9. [anthropic: claude code mcp](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
10. [anthropic: custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
11. [anthropic: salesforce in claude general availability](https://claude.com/changelog/salesforce-in-claude-is-generally-available), checked 29 december 2026
12. [openai: codex mcp and oauth callbacks](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
13. [openai: configuration overrides](https://developers.openai.com/codex/config-advanced.md), checked 29 december 2026
14. [avnish yadav: hosted mcp service permission](https://avnishyadav.com/blogs/day-4-salesforce-headless-360-enable-configure-mcp-server), checked 29 december 2026
15. [grok build: desktop mcp and static oauth](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
16. [salesforce: cursor configuration](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/cursor.md), checked 29 december 2026
17. [duskbotai: custom mcp servers](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
18. [provisio partners: recycle bin retention and recovery](https://provisiosupport.helpdocsite.com/general-salesforce/access-the-recycle-bin-system-admin-users), checked 29 december 2026
19. [cabincrm: restore records in lightning experience](https://cabincrm.app/how-to/salesforce-restore-from-recycle-bin/), checked 29 december 2026
20. [salesforce developers: record ids in lightning urls](https://developer.salesforce.com/blogs/2018/01/heres-need-know-new-url-format-lightning), checked 29 december 2026
21. [salesforce trailhead: opportunity details](https://trailhead.salesforce.com/content/learn/modules/automated-compliance-with-business-rules-engine-and-context-service/execute-opportunity-rules), checked 29 december 2026
22. [salesforce: hosted servers and salesforce dx](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/mcp-solutions.html), checked 29 december 2026
23. [salesforce: agent usage and metering notice](https://www.salesforce.com/news/stories/agents-pricing-packaging-update/?bc=DB), checked 29 december 2026
24. [salesforce developers: matching oauth callback urls](https://developer.salesforce.com/docs/platform/mobile-sdk/guide/connected-apps-howto.html), checked 29 december 2026
25. [salesforce: moving from headless 360](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/salesforce-mcp-server.html), checked 29 december 2026
26. [salesforce: activate standard servers](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/activate-mcp-servers.html), checked 29 december 2026
27. [anthropic: salesforce plugin setup and beta migration](https://support.claude.com/en/articles/16952184-set-up-salesforce-in-claude-for-your-organization), checked 29 december 2026
28. [salesforce developers: agent identity, scopes and field permissions](https://developer.salesforce.com/blogs/2026/12/safer-ai-agents-with-mcp-identity-access-and-tracing), checked 29 december 2026
29. [salesforce trailhead: included agent actions and flex credits](https://trailhead.salesforce.com/content/learn/modules/headless-toolkit-app-quick-look/get-to-know-the-headless-toolkit-app), checked 29 december 2026
30. [anthropic: connector action restrictions](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
31. [anthropic: add the salesforce plugin](https://support.claude.com/en/articles/16952186-use-salesforce-in-claude), checked 29 december 2026
32. [salesforce: local and hosted client credentials](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/client-connection-overview.html), checked 29 december 2026
33. [salesforce: required read tools for claude skills](https://www.salesforce.com/blog/what-claude-can-see-and-change-in-salesforce/?bc=OTH), checked 29 december 2026
34. [salesforce: hosted mcp authentication](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/hosted-mcp-servers-overview.html), checked 29 december 2026
35. [salesforce: standard mcp servers](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/references/reference/servers-reference.html), checked 29 december 2026

## read next

- [**slack mcp setup and client ids by app** find the thread without posting.](https://dusk.bot/mcp/slack)
- [**which ai sales agent should i use?** which emails wait for your approval?](https://dusk.bot/guides/ai-sales-agent)
- [**find open hubspot deals nobody has updated in two weeks** take a specific question to pipeline review.](https://dusk.bot/routines/hubspot-stale-deals)
- [**turn sales notes into crm updates you can verify** see the old value beside the new one.](https://dusk.bot/use-cases/crm-updates)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
