---
title: "SharePoint MCP server setup with Microsoft Work IQ"
description: "Connect to Microsoft’s SharePoint MCP tools with read-only access. Get the Work IQ URL, admin steps and a shorter route for file search in Claude."
url: https://dusk.bot/mcp/sharepoint
---

# how to set up read-only sharepoint mcp

microsoft’s official sharepoint mcp tools run in public preview at `https://workiq.svc.cloud.microsoft/mcp` through work iq. [1] [11]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/sharepoint#how-made)

sign in through microsoft entra with a registered app and your work or school account. [2] you don’t need a microsoft 365 copilot license. [29] your admin must approve the app and cover you under a spending policy. [2] microsoft bills usage in copilot credits. [29]

## at a glance

| sharepoint | official |
| --- | --- |
| who makes it [2] | microsoft |
| address [11] | `https://workiq.svc.cloud.microsoft/mcp` |
| where it runs [2] | microsoft hosts the remote work iq server |
| sign-in [30] | delegated sign-in through microsoft entra id |
| what you need [11] | an admin must enable work iq and approve your app |
| read-only switch [1] | request only the work iq read permission |
| cost [29] | microsoft bills work iq usage in copilot credits |

## connect sharepoint

only searching files in claude? skip to **Microsoft 365** in the claude row. [8]

**before setting up billing**, confirm single-tenant sign-in with microsoft and your app’s maker. your app discovers sign-in settings through work iq. [26] if discovery selects `/organizations` or `/common`, sign-in may fail for the single-tenant app in step 3. keep the tenant restriction. [2]

for work iq, request `WorkIQ.Read` as your only work iq permission. it lets the app read microsoft 365 data you can access through work iq, across all your sharepoint sites and beyond. [3]

tenant policy blocks changes by default. [4] with `WorkIQ.Act` and a policy change, your app could share files or delete libraries. [1] [4]

ask for an approved client id. if you need one, send your admin these steps. [2]

1. a global or billing admin sets up usage-based billing and activates the default spending policy. [2] [5] a global admin then [enables work iq once](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/enable-work-iq). [25]
2. in the microsoft 365 admin center, open **Copilot** → **Cost Management** → **Configuration**. confirm an identity-based policy covers your group and **Work IQ API for custom apps and agents**. [2] [5] if you set a user limit, allow at least 2,000 credits per person monthly. [5]
3. in **Entra ID** → **App registrations** → **New registration**, name the app. choose **Accounts in this organizational directory only** → **Register**. [2]
4. under **API permissions** → **Add a permission** → **APIs my organization uses**, find `fdcc1f02-fc51-4226-8753-f668596af7f7`. [2] select **Delegated permissions** → `WorkIQ.Read` → **Add permissions**. review permissions before selecting **Grant admin consent**. [2] [3]
5. for `localhost` callbacks, open **Authentication** → **Redirect URI configuration** → **Add Redirect URI** → **Mobile and desktop applications**. [6] for `http://127.0.0.1` use **Manifest** as shown below. [15]

replace `YOUR_CLIENT_ID` with **Overview** → **Application (client) ID**. [2]

**claude code**

register `http://localhost:8080/callback` in entra. [7]

in your project terminal

```
claude mcp add-json sharepoint '{"type":"http","url":"https://workiq.svc.cloud.microsoft/mcp","oauth":{"clientId":"YOUR_CLIENT_ID","callbackPort":8080,"scopes":"api://workiq.svc.cloud.microsoft/WorkIQ.Read"}}'
```

in `/mcp`, select `sharepoint` and sign in. [7]

**claude, on the web and in the desktop app**

for file search, use **Microsoft 365**. an entra global admin must consent. on team and enterprise, a claude owner enables it first. [8]

that one-time consent covers your whole tenant. it includes reading and sending mail and teams messages, editing calendars and writing files. [9]

an admin can then revoke unwanted permissions. in entra, open **Enterprise Applications**, remove the application type filter and open **M365 MCP Server for Claude** → **Permissions** → **Admin consent**. in the **Microsoft Graph** list, select each unwanted permission and click **…** to revoke it. [9]

overlapping permissions can keep access. granting admin consent again restores every permission, including write permissions. revoke any you still want removed. [9]

write tools start on for organizations that first added the connector after november 9, 2026. since december 9, untouched write tools that were blocked by default may now be on **Always ask**. [9] **Always allow** can let claude delete folders without asking. [9] [10]

on team and enterprise, ask your admin to set every write tool, including new ones, to **Blocked** under **Organization settings** → **Connectors** → **Microsoft 365**. [9]

choose **Connectors** → **Microsoft 365** → **Add** → **Work or school account**. sign in. on free, pro, max and ultra, turn off every write tool yourself under **Tool permissions**. [8]

skip the custom connector for sharepoint tools. claude takes scopes from the server. [12] microsoft’s example requests `WorkIQAgent.Ask`, which needs separate admin consent and permits writes. [2] [3] that scope alone hides `/sharepoint` paths. [1] [11] use a client that requests `WorkIQ.Read` once you confirm sign-in support.

**codex**

if `add` starts sign-in, cancel before approving. [27] copy the exact callback codex prints, including any characters after `/callback`. [14]

in your terminal

```
codex mcp add sharepoint --url https://workiq.svc.cloud.microsoft/mcp --oauth-client-id YOUR_CLIENT_ID
```

in entra, open the app’s **Manifest**. add the callback to `publicClient.redirectUris` and choose **Save**. keep existing entries. [13] [15]

example only, use your printed callback

```
"publicClient": {
  "redirectUris": ["http://127.0.0.1/callback/XuuuHAzzHOni"]
}
```

`--scopes` applies to one login. for future sign-ins, find `[mcp_servers.sharepoint]` in `~/.codex/config.toml` and put this line after `url = …`, above `[mcp_servers.sharepoint.oauth]` [14] `offline_access` lets entra issue a refresh token. [28]

keep read-only access with token refresh

```
scopes = ["offline_access", "api://workiq.svc.cloud.microsoft/WorkIQ.Read"]
```

after registering the callback

```
codex mcp login sharepoint --scopes offline_access,api://workiq.svc.cloud.microsoft/WorkIQ.Read
```

**cursor (now grok build)**

register `http://localhost:8787/callback` for grok build desktop. merge this into `~/.cursor/mcp.json` and sign in through your browser. `offline_access` lets entra issue a refresh token. [16] [28]

for every project

```
{
  "mcpServers": {
    "sharepoint": {
      "url": "https://workiq.svc.cloud.microsoft/mcp",
      "auth": {
        "CLIENT_ID": "YOUR_CLIENT_ID",
        "scopes": ["offline_access", "api://workiq.svc.cloud.microsoft/WorkIQ.Read"]
      }
    }
  }
}
```

**dusk bot, which we make**

under **Connect apps** → **MCP servers** → **Add server**, choose **Connect to a URL**. paste `https://workiq.svc.cloud.microsoft/mcp` and open **Edit details** → **Sign-in app**. fill **Client ID** and **Scopes**. [17]

read-only access with token refresh

```
offline_access api://workiq.svc.cloud.microsoft/WorkIQ.Read
```

save and copy the displayed redirect, including its port. [17] in entra’s **Manifest**, add it to `publicClient.redirectUris`. keep existing entries. [13] [15]

use the port shown in the editor

```
"publicClient": {
  "redirectUris": ["http://127.0.0.1:YOUR_PORT/mcp-oauth/callback"]
}
```

choose **Save** in entra, then **Sign in** in the editor. [17]

see also: [power bi](https://dusk.bot/mcp/power-bi), [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## what it can read and change

work iq needs `WorkIQ.Act`, tenant approval and your own sharepoint permissions for these changes. [1] [4]

|  | read | change |
| --- | --- | --- |
| documents [1] | read selected pages or find a passage | move, rename or recycle files |
| lists and libraries [1] | inspect columns and views | edit items or delete a list or library |
| sharing [1] | see who can open a file | send a sharing link or remove direct access |

to undo a deletion, open **Recycle bin**, select the item and choose **Restore**. the site and site collection bins share a 93-day window from deletion. [18]

## a safe first question

paste this into your ai app

```
which document libraries can work iq see on the sharepoint site linked below? return names only. don’t open files or change anything.
```

paste the site url after the question. compare library names under **Settings** → **Site contents** → **Contents**. [19] missing one? open it with the same work account. [1]

## does the url need my tenant id?

no. microsoft’s catalog uses `mcp_SharePointRemoteServer` as its operation id. the legacy sharepoint server uses the same id. [20] [21] only the legacy address below needs your tenant id.

`https://agent365.svc.cloud.microsoft/agents/tenants/YOUR_TENANT_ID/servers/mcp_SharePointRemoteServer`

`YOUR_TENANT_ID` means your entra tenant id. microsoft recommends the shared work iq endpoint for new connections. [21] [22]

## can i limit access to one site?

a link narrows your question. `WorkIQ.Read` covers other microsoft 365 data you can see. [3] claude’s [microsoft 365 connector](https://dusk.bot/guides/claude-connectors) also searches across sites. it doesn’t support `Sites.Selected`. [8]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| work iq is missing under **API permissions** [2] [25] | your tenant may lack the work iq service principal. | ask a global admin to provision it, then search by resource id. |
| sign-in reports a single-tenant error with `/organizations` or `/common` [2] [26] | discovery may have selected a shared sign-in endpoint for your single-tenant app. | keep the tenant restriction. confirm support with microsoft and your app’s maker. |
| `AADSTS9010010` or `invalid_target` in claude or any app that sends the mcp url as the oauth resource [2] [3] | entra may reject the mcp url because it differs from the work iq app id uri. | send microsoft support the error, time and correlation id. leave the app id uri unchanged. |
| `search_paths` finds nothing under `/sharepoint` [1] [3] [26] | `WorkIQAgent.Ask` alone hides these paths. | get admin consent for `WorkIQ.Read` and sign in again requesting it. |
| work iq reports a billing error [2] [5] | the spending policy may exclude your group. | ask the billing admin to review group membership, services and credit limits. |

## when a plain integration is simpler

for one list, choose **Export** → **Export to CSV**. on mac, select **Export to CSV** directly. remove private rows and columns before sharing. [23]

## questions

### what’s sharepoint embedded mcp for?

microsoft’s `@microsoft/spe-mcp` runs locally to help developers build and manage sharepoint embedded apps. [24]

### why didn’t microsoft ask for consent?

prior admin consent can skip that prompt. your own sharepoint permissions still apply. [2]

## sources

1. [microsoft: sharepoint tools in work iq](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/sharepoint-iq), checked 29 december 2026
2. [microsoft: connect work iq to claude](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/claude), checked 29 december 2026
3. [microsoft: work iq api permissions](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/permissions), checked 29 december 2026
4. [microsoft: work iq mcp tenant policy](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/mcp/policy-governance-mcp), checked 29 december 2026
5. [microsoft: copilot credit spending policies](https://learn.microsoft.com/en-us/copilot/implement/usage-based-billing-manage-copilot-credits), checked 29 december 2026
6. [microsoft: add an entra redirect uri](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-redirect-uri), checked 29 december 2026
7. [anthropic: claude code mcp sign-in and scopes](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [anthropic: connect to microsoft 365](https://support.claude.com/en/articles/15183774-connect-to-microsoft-365), checked 29 december 2026
9. [anthropic: microsoft 365 admin setup and write permissions](https://support.claude.com/en/articles/12542951-set-up-the-microsoft-365-connector), checked 29 december 2026
10. [anthropic: microsoft 365 file tools](https://support.claude.com/en/articles/12684923-microsoft-365-connector-security-guide), checked 29 december 2026
11. [microsoft: introducing sharepoint tools in work iq](https://techcommunity.microsoft.com/blog/SPBlog/introducing-sharepoint-tools-in-work-iq/4569917), checked 29 december 2026
12. [anthropic: how claude requests oauth scopes](https://claude.com/docs/connectors/building/authentication), checked 29 december 2026
13. [microsoft: public client redirects in the graph app manifest](https://learn.microsoft.com/en-us/entra/identity-platform/reference-microsoft-graph-app-manifest), checked 29 december 2026
14. [openai: codex mcp clients, callbacks and scopes](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
15. [microsoft: loopback redirect restrictions](https://learn.microsoft.com/en-us/entra/identity-platform/reply-url), checked 29 december 2026
16. [grok build: desktop mcp and static oauth](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
17. [duskbotai: custom mcp servers and sign-in apps](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
18. [microsoft: recover deleted sharepoint items](https://support.microsoft.com/en-us/sharepoint/admin/restore-items-in-the-recycle-bin-that-were-deleted-from-sharepoint-or-teams), checked 29 december 2026
19. [microsoft: sharepoint site contents](https://support.microsoft.com/en-us/sharepoint/sites-pages/sharepoint-site-contents-page), checked 29 december 2026
20. [microsoft: work iq sharepoint connector catalog](https://learn.microsoft.com/en-us/mcp-servers/reference/w/workiqsharepoint/), checked 29 december 2026
21. [microsoft: legacy sharepoint mcp server](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-sharepoint-tools), checked 29 december 2026
22. [microsoft: choosing a server in agent 365](https://learn.microsoft.com/en-us/microsoft-agent-365/tooling-servers-overview), checked 29 december 2026
23. [microsoft: export a sharepoint list](https://support.microsoft.com/en-us/sharepoint/lists/data-and-lists/export-to-excel-from-sharepoint-or-lists), checked 29 december 2026
24. [microsoft: sharepoint embedded mcp server](https://learn.microsoft.com/en-us/sharepoint/dev/embedded/build/sharepoint-embedded-mcp-server), checked 29 december 2026
25. [microsoft: enable work iq in a tenant](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/enable-work-iq), checked 29 december 2026
26. [microsoft: work iq mcp overview](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/mcp/overview), checked 29 december 2026
27. [openai: codex mcp add and automatic login](https://github.com/openai/codex/blob/main/codex-rs/cli/src/mcp_cmd.rs), checked 29 december 2026
28. [microsoft: offline access and refresh tokens](https://learn.microsoft.com/en-us/entra/identity-platform/scopes-oidc), checked 29 december 2026
29. [microsoft: work iq licensing](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/), checked 29 december 2026
30. [microsoft: work iq authentication](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/api-overview), checked 29 december 2026

## read next

- [**how to connect google drive mcp with read-only access** see who can open that file.](https://dusk.bot/mcp/google-drive)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i cancel my copilot subscription?** find the charge before you cancel office.](https://dusk.bot/guides/cancel-copilot-subscription)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
