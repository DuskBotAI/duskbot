---
title: "ServiceNow MCP server setup for ITSM tickets"
description: "Connect the ServiceNow MCP server to Claude, Codex or Grok Build. Get the ITSM URL, admin roles, OAuth callbacks and a read-only ticket lookup."
url: https://dusk.bot/mcp/servicenow
---

# servicenow mcp server setup for read-only ticket lookups

servicenow’s official itsm mcp server normally runs at `https://YOUR_INSTANCE.service-now.com/sncapps/mcp-server/mcp/sn_itsm_mcp_server_itsm_default` on your instance. [4] [21]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/servicenow#how-made)

an admin registers your app, then you sign in with your servicenow account through oauth 2.0. [15] [6] the server starts inactive. activation exposes all registered tools. [1] even requesters can resolve their own active incidents through `incident.modify`. [2]

## at a glance

| servicenow | official |
| --- | --- |
| who makes it [23] | servicenow |
| address [21] | `https://YOUR_INSTANCE.service-now.com/sncapps/mcp-server/mcp/sn_itsm_mcp_server_itsm_default` |
| where it runs [21] | on your servicenow instance |
| sign-in [6] | oauth 2.0 authorization code with your servicenow account |
| what you need [15] | sn_mcp_server.viewer plus the roles each tool requires |
| read-only switch [24] | ask an admin to expose only lookup tools. this limits mcp tools only |
| cost [15] | external mcp tool calls consume servicenow assists |

## connect servicenow

claude **Research** can run tools without asking again. [7] for ticket status alone, ask your admin to limit tools before connecting.

**read-only applies to the mcp tool list only.** without token restrictions, the app’s token can also read and change records through other rest apis wherever your permissions and api policies allow. [3] [5]

1. confirm your itsm entitlement. activate `sn_itsm_gen_ai`, `sn_mcp_server` and `sn_itsm_mcp_server`. [1] [14]
2. as `sn_mcp_server.admin` or `admin`, open **All** → **MCP Server Console** → **Configuration** → **Servers** → **ITSM MCP Server**. switch the application scope to **ITSM MCP Server**. [1]
3. under **Tools**, keep only `sn_itsm_mcp_server.requester.check_status` for this lookup. coordinate changes with anyone sharing the server. [2] [16] if inactive, select **Activate** from the **Deactivate** list. copy **Server URL**. [1] [16]
4. as `oauth_admin` or `admin`, open **All** → **Machine Identity Console** → **Inbound integrations** → **New integration** → **OAuth - Authorization code grant**. [1] [3]
5. register your app’s redirect url below. for claude code, codex and grok build desktop, select **This is a public client**. public clients get no refresh token. you’ll sign in again after 30 minutes by default. admins can change **Access token lifespan** (1800 seconds). [5] [17]
6. for claude web or desktop and dusk, use a separate confidential integration with a client secret. clear **This is a public client**. confidential clients get a refresh token that lasts 100 days by default. [17] [5] admins can shorten **Refresh token lifespan** or clear **Active** to stop the integration processing requests. [5]
7. under **Advanced options**, set **Token Format** to `JWT`. leave **Allow access only to APIs in selected scope** clear for tool discovery. [3]
8. to limit the token to listed apis, select **Enforce token restriction** there too. the rest api access policy must then allow the mcp endpoint. [5] servicenow’s mcp instructions don’t say how to allow it, so test discovery and the lookup before rollout. [3] [5]
9. for the lookup alone, choose **Skip for now** if prompted for **Auth scope**. [3] servicenow calls for `a2aauthscope` to enable ai agent tools such as `incident.create`. [1] [2]

use your regular account with `sn_mcp_server.viewer`. [2] replace each example address below with the full **Server URL** from step 3. replace `YOUR_CLIENT_ID` with your app’s client id. [4]

**claude code**

using a claude.ai login? look in `/mcp` for an existing itsm connection first. [9]

otherwise have your admin register `http://localhost:8080/callback` for this command. [9]

run in your terminal with your server url

```
claude mcp add --transport http --client-id YOUR_CLIENT_ID --callback-port 8080 servicenow https://YOUR_INSTANCE.service-now.com/sncapps/mcp-server/mcp/sn_itsm_mcp_server_itsm_default
```

open `/mcp`, select `servicenow` and sign in. [9]

**claude, on the web and in the desktop app**

claude connects from anthropic’s cloud, even on desktop. if your instance filters incoming traffic, ask your admin to allow [anthropic’s outbound connector ip ranges](https://platform.claude.com/docs/en/api/ip-addresses#outbound-ip-addresses) on port 443 unless your organisation uses an mcp tunnel. [7] [20]

if your admin added itsm to [claude connectors](https://dusk.bot/guides/claude-connectors), choose **Connect**. [7] [8]

otherwise register `https://claude.ai/api/mcp/auth_callback` and choose **Connectors** → **+ Add** → **Add custom connector**. on team and enterprise, ask an owner to add it first. [7]

paste the server url from step 3

```
https://YOUR_INSTANCE.service-now.com/sncapps/mcp-server/mcp/sn_itsm_mcp_server_itsm_default
```

choose **Continue** → **OAuth** → **Your own OAuth client**. enter the confidential integration’s client id and secret. choose **Add**, then **Connect**. [7]

**codex**

pin the callback port before adding servicenow. these settings apply to all codex mcp servers. [10]

put at the top of ~/.codex/config.toml before any section

```
mcp_oauth_callback_port = 5555
mcp_oauth_callback_url = "http://127.0.0.1:5555/callback"
```

run in your terminal with your server url

```
codex mcp add servicenow --url https://YOUR_INSTANCE.service-now.com/sncapps/mcp-server/mcp/sn_itsm_mcp_server_itsm_default --oauth-client-id YOUR_CLIENT_ID
```

have your admin register the full callback url codex prints. if it prints none, use the `redirect_uri` from the browser’s authorization request. copy only that value, decoded, including port `5555` and any id after `/callback`. [10] [17]

sign in through your browser unless already connected

```
codex mcp login servicenow
```

**cursor (now grok build)**

register `http://localhost:8787/callback` for grok build desktop. merge this entry into `~/.cursor/mcp.json` for all projects. [11]

or use .cursor/mcp.json for one project

```
{
  "mcpServers": {
    "servicenow": {
      "url": "https://YOUR_INSTANCE.service-now.com/sncapps/mcp-server/mcp/sn_itsm_mcp_server_itsm_default",
      "auth": { "CLIENT_ID": "YOUR_CLIENT_ID" }
    }
  }
}
```

sign in through your browser. grok build asks before running tools by default. [11]

**dusk bot, which we make**

open **Connect apps** → **MCP servers** → **Add server**. [12]

name the server servicenow and paste the url from step 3

```
https://YOUR_INSTANCE.service-now.com/sncapps/mcp-server/mcp/sn_itsm_mcp_server_itsm_default
```

choose **Save**. have your admin register the **Redirect URL**. under **Sign-in app**, enter **Client ID** and **Client secret**. choose **Save** and **Sign in**. [12]

for this lookup, expect only `sn_itsm_mcp_server.requester.check_status` in the tool list. [2] [4]

see also: [zendesk](https://dusk.bot/mcp/zendesk), [slack](https://dusk.bot/mcp/slack)

## what it can read and change

these are the wider itsm tools. your admin chooses which ones appear. your servicenow roles still apply. [6] `incident.create` is on by default and uses the create incident ai agent. [2]

|  | read | change |
| --- | --- | --- |
| incidents as a requester [2] | read your ticket’s state and priority | comment, escalate or resolve your own active incident |
| incidents as a fulfiller [2] | read work notes with `itil` or `sn_incident_read` | change any editable field on any incident with `itil` or `sn_incident_write` |
| requested items [2] | see approval status and estimated delivery | add a customer-visible comment to your open item |
| change requests [2] | find scheduling conflicts with `sn_change_read` and `itil` | create a change or planned outage with `itil` |
| approvals [2] | list pending approvals on a change with `sn_change_read` and `itil` | approve or reject your oldest pending change or incident approval |
| knowledge [2] | read a published article | link it to an incident |

## a safe first question

paste this into your ai app

```
use servicenow’s requester status tool to find my latest incident. return only its ticket number and state. make no changes.
```

in service portal, open **My Requests**. search for the full number and compare the state. if the ticket is missing, switch **View** between open and closed requests. [13]

## which release and licence do i need?

mcp server console requires zurich patch 9 or australia patch 2 at minimum. [22] the console itself needs no separate licence. [18]

servicenow lists itsm foundation, advanced and prime. older itsm pro plus or enterprise plus contracts with now assist may qualify. tools vary by tier. [14]

## does looking up a ticket use assists?

yes. external mcp tool calls consume servicenow assists. one question can trigger several calls. [15] [19]

ask your servicenow account team how your contract counts server calls and record reads. [15]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| sign-in fails on the redirect [3] [6] [10] | the callback differs from the one your admin registered. codex chooses a port at sign-in by default. | match the host, port and path in **Redirect URLs**. in codex, pin both the listener and callback url to port `5555`. include any callback id after `/callback` in the registration. |
| sign-in succeeds but no tools appear [1] [3] [5] | the oauth integration may restrict access to selected apis. | confirm the server is active. tool discovery requires **Allow access only to APIs in selected scope** to stay clear. if **Enforce token restriction** is on, ask your admin to verify that the rest api access policy allows the mcp endpoint. |
| `incident.get_details` returns `404` [2] | requesters get this response for incidents they don’t own. | use an incident where you’re the caller. |
| a tool returns `403` [2] [4] | your role or an access rule blocks the operation. | ask your admin to review that tool’s permissions. for ticket status, request the lookup tool alone. |

## when a plain integration is simpler

writing one handoff? find the incident by number in **My Requests**. copy its state and a redacted short description into chat. [13]

## questions

### why does my server url end in `sn_mcp_server_default`?

that’s the quickstart server. its lookup and summary tools depend on installed apps. ask your admin for the itsm server url. [4] [6]

### can the app read internal work notes?

`incident.get_details` includes work notes for users with `itil` or `sn_incident_read`. requesters see only comments in their own incidents’ activity history. [2]

## sources

1. [servicenow: activate the itsm mcp server](https://www.servicenow.com/docs/r/it-service-management/set-up-itsm-mcp-server.html), checked 29 december 2026
2. [servicenow: itsm mcp server tools and roles](https://www.servicenow.com/docs/r/it-service-management/itsm-mcp-server-tools-reference.html), checked 29 december 2026
3. [servicenow: create an oauth inbound integration](https://www.servicenow.com/docs/r/intelligent-experiences/create-oauth-inbound-integration-mcp-client.html), checked 29 december 2026
4. [servicenow: connect an mcp client and troubleshoot tool calls](https://www.servicenow.com/docs/r/intelligent-experiences/configure-client-connect-server.html), checked 29 december 2026
5. [servicenow: configure an oauth authorization code grant](https://www.servicenow.com/docs/r/platform-security/authentication/configure-an-oauth-authorization-code-grant.html), checked 29 december 2026
6. [servicenow: mcp server console faq](https://www.servicenow.com/community/servicenow-otto-articles/mcp-server-console-faq/ta-p/3550125), checked 29 december 2026
7. [anthropic: custom connectors using remote mcp](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
8. [anthropic: servicenow connector by servicenow](https://claude.com/marketplace/plugins/servicenow), checked 29 december 2026
9. [anthropic: claude code oauth credentials and callback ports](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
10. [openai: codex mcp client registration and callbacks](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
11. [grok build: static oauth and mcp tool approvals](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
12. [dusk: mcp server editor and sign-in fields](https://raw.githubusercontent.com/DuskBotAI/duskbot/main/src/locales/en.json), checked 29 december 2026
13. [servicenow: my requests widget and search filters](https://www.servicenow.com/docs/r/platform-user-interface/service-portal/my-request-widget-portal.html), checked 29 december 2026
14. [servicenow: itsm product team licensing clarification](https://www.servicenow.com/community/itsm-blog/servicenow-launches-out-of-the-box-mcp-servers-for-claude/bc-p/3599421), checked 29 december 2026
15. [aws: servicenow mcp integration and assists consumption](https://docs.aws.amazon.com/quick/latest/userguide/servicenow-integration.html), checked 29 december 2026
16. [servicenow: server tools and endpoint configuration](https://www.servicenow.com/docs/r/intelligent-experiences/create-mcp-server.html), checked 29 december 2026
17. [servicenow: public oauth clients and pkce](https://www.servicenow.com/docs/r/platform-security/authentication/authorization-workflow.html), checked 29 december 2026
18. [servicenow: mcp server console licensing](https://www.servicenow.com/docs/r/intelligent-experiences/mcp-platform-manager-landing.html), checked 29 december 2026
19. [servicenow: how the itsm mcp server handles requests](https://www.servicenow.com/docs/r/it-service-management/itsm-mcp-server-overview.html), checked 29 december 2026
20. [anthropic: outbound ip addresses for mcp connections](https://platform.claude.com/docs/en/api/ip-addresses), checked 29 december 2026
21. [microsoft: default servicenow itsm mcp endpoint](https://learn.microsoft.com/en-us/microsoft-365/copilot/connectors/servicenow-admin-published-federated-connector), checked 29 december 2026
22. [servicenow: action fabric release requirements](https://www.servicenow.com/community/servicenow-otto-articles/action-fabric-mcp-server-mcp-client-and-a2a-explained/ta-p/3557794), checked 29 december 2026
23. [servicenow: official mcp server launch](https://www.servicenow.com/community/itsm-blog/servicenow-launches-out-of-the-box-mcp-servers-for-claude/ba-p/3596376), checked 29 december 2026
24. [servicenow: mcp server console tool controls](https://www.servicenow.com/community/servicenow-otto-articles/what-s-new-in-mcp-server-console-from-skills-to-full-platform/ta-p/3541621), checked 29 december 2026

## read next

- [**how to connect jira mcp to your ai app** find your ticket. leave the sprint alone.](https://dusk.bot/mcp/jira)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
