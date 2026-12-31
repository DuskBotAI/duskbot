---
title: "Power BI MCP server setup for read-only queries"
description: "Connect Power BI MCP to Claude, Codex or Grok Build. Get the Fabric IQ URL, Entra permissions and the switch that controls reader access."
url: https://dusk.bot/mcp/power-bi
---

# how to connect power bi mcp with fabric iq

microsoft’s official read-only power bi mcp server is fabric iq at `https://fabriciq.svc.cloud.microsoft/v1/mcp/fabriciq`. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/power-bi#how-made)

sign in through microsoft entra with your work or school account. [1] if your organization uses private links, use `https://api.fabric.microsoft.com/v1/mcp/fabriciq` instead. [1] your tenant’s home region must support all fabric workloads. [1] you need access to the report or semantic model. you can leave **Build** off. [1]

## at a glance

| power bi | official |
| --- | --- |
| who makes it [28] | microsoft |
| address [1] | `https://fabriciq.svc.cloud.microsoft/v1/mcp/fabriciq` |
| where it runs [28] | microsoft hosts the remote server |
| sign-in [28] | microsoft entra id with oauth 2.0 |
| what you need [25] | licensed access to the report or semantic model |
| read-only switch [2] | fabric iq tools are always read-only |
| cost [27] | no microsoft 365 copilot license required. your ai app’s billing applies |

## connect power bi

a report link guides your question. your app can still search other reports and models you can access. [1] [25] your app can send results to its ai provider. [15]

fabric iq only reads. its required `Item.Execute.All` permission also lets a fabric api token start jobs across workspaces on items you can execute. [1] [26] keep tokens, client secrets and sign-in redirect urls out of chat and git. [9] [12]

queries use premium or fabric capacity like report clicks. shared capacity adds no charge. [27] your ai app bills separately. [27]

skip registration for local codex or an existing claude connector you can access through your claude.ai account. [9] [6] for grok build or dusk, read the sign-in warning below first. otherwise, register an app in the entra admin center. ask an entra admin if **New registration** is unavailable. [4] [3]

1. open **Entra ID** → **App registrations** → **New registration**. name your app. [4]
2. choose **Multiple Entra ID tenants**. [4] microsoft’s setup guide says single-tenant. [1] its plugin guide says fabric iq uses `/organizations`, which rejects single-tenant apps. [3]
3. select **Register**. replace `YOUR_CLIENT_ID` with **Overview** → **Application (client) ID**. [4]
4. open **API permissions** → **Add a permission** → **APIs my organization uses** → **Power BI Service** → **Delegated permissions**. select `Item.Read.All` and `Item.Execute.All` → **Add permissions**. [1]
5. register your app’s callback below under **Authentication** → **Add Redirect URI**, unless the instructions call for the manifest. [5] [13]

**claude code**

if you signed in to claude code with your claude.ai account, reuse an existing [claude connector](https://dusk.bot/guides/claude-connectors) in `/mcp`. [6] otherwise register **Mobile and desktop applications** → `http://localhost:8080/callback` [3]

run in your project folder

```
claude mcp add --transport http --client-id YOUR_CLIENT_ID --callback-port 8080 fabriciq https://fabriciq.svc.cloud.microsoft/v1/mcp/fabriciq
```

restart claude code. sign in through `/mcp` → **fabriciq** → **Authenticate**. [3]

**claude, on the web and in the desktop app**

claude connects from anthropic’s cloud, even on desktop. if your tenant only accepts private network traffic, use a local client on that network. [7]

on team and enterprise, members choose **Connectors** → **Microsoft Fabric IQ** → **Connect** after an owner adds it. **Auto-connect** skips individual sign-in when available and configured. [7]

register **Web** → `https://claude.ai/api/mcp/auth_callback` and add `offline_access` under **API permissions** for token renewal. [3] [21]

open **Certificates & secrets** → **Client secrets** → **New client secret**. copy the value. delete it there if exposed. [8]

on free (one custom connector), pro, max or ultra, choose **Connectors** → **+ Add** → **Add custom connector**. on team or enterprise, an owner chooses **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. [7]

remote server url

```
https://fabriciq.svc.cloud.microsoft/v1/mcp/fabriciq
```

choose **Continue**. name it **Microsoft Fabric IQ**. select **OAuth** → **Your own OAuth client**. enter the id and secret. select **Add** → **Connect** and sign in. [7] [3]

**codex**

local codex 0.153.4 or newer can reuse an azure cli sign-in in the same environment. [9] [10] the helper requests a fabric api token. its permissions can extend beyond the two above. [9] [21]

only if you need to sign in

```
az login --tenant YOUR_TENANT_ID --allow-no-subscriptions
```

merge this into `~/.codex/config.toml` and let codex run the helper. running it separately prints a token. [9] the routing header pins the current v2 toolset. [1] [10]

fabric iq with the v2 toolset

```
[mcp_servers.fabriciq]
url = "https://fabriciq.svc.cloud.microsoft/v1/mcp/fabriciq"
http_headers = { "X-Variants" = "Fabric.Routing.FabricIQ.V2" }
http_headers_helper = '''az account get-access-token --resource https://api.fabric.microsoft.com --query "{Authorization: join(' ', ['Bearer', accessToken])}" --output json --only-show-errors'''
```

restart codex. look for fabric iq in `/mcp` [9]

microsoft’s codex example pins v1. if calls fail or the tools differ, check the routing header and restart codex. [9] [1]

**cursor (now grok build)**

direct sign-in remains unverified. grok build reads fabric iq’s advertised resource, which entra can reject with `AADSTS9010010`. [11] [3] local codex with azure cli avoids that exchange. [9]

for desktop, register **Mobile and desktop applications** → `http://localhost:8787/callback` [11] [5]

merge into .cursor/mcp.json for this project

```
{
  "mcpServers": {
    "fabriciq": {
      "url": "https://fabriciq.svc.cloud.microsoft/v1/mcp/fabriciq",
      "auth": {
        "CLIENT_ID": "YOUR_CLIENT_ID",
        "scopes": ["https://api.fabric.microsoft.com/.default"]
      }
    }
  }
}
```

sign in through your browser. add `offline_access` to `scopes` if you want automatic renewal. [11] [3]

**dusk bot, which we make**

direct sign-in remains unverified. entra can reject fabric iq’s advertised resource with `AADSTS9010010`. [3] local codex with azure cli avoids that exchange. [9]

existing bots inherit enabled servers by default. narrow **Tools** → **Access** → **MCP servers** first. [12]

open **Connect apps** → **MCP servers** → **Add server**. paste the url. enter your client id under **Edit details** → **Sign-in app**. [12]

server url

```
https://fabriciq.svc.cloud.microsoft/v1/mcp/fabriciq
```

scopes

```
https://api.fabric.microsoft.com/.default
```

add `offline_access` after a space if you want automatic renewal. [12] [21]

save. add the displayed `127.0.0.1` callback to `publicClient.redirectUris` in entra’s **Manifest**. [13] [14] use that callback even over https. choose **Sign in**. [12]

if the browser lands on an error page, copy the entire address-bar url. paste it into **Redirect URL** → **Complete sign-in** in the same session within five minutes. keep that url private. [12]

open a power bi report. copy the url from your browser’s address bar for the first question. avoid share links. [1]

see also: [databricks](https://dusk.bot/mcp/databricks), [tableau](https://dusk.bot/mcp/tableau)

## what it can read and change

your app writes the dax. fabric iq runs it read-only. [1] the table covers fabric iq tools. the token can authorize other fabric api operations. [26]

|  | read | change |
| --- | --- | --- |
| reports [1] | find a report by name or browser url | no |
| report pages [1] | inspect pages and visuals, sometimes only a subset | no |
| semantic models [1] | read the schema and find stored values | no |
| query results [1] | run dax against one model at a time | no |

## a safe first question

paste this into your ai app

```
use fabric iq to read only the metadata for YOUR_REPORT_URL. what’s the name of one report page? skip dax and data rows.
```

match the name to a side or bottom tab in **Reading view**. [19] confirm the report url if it differs. metadata can omit pages. [1]

## which switch controls reader access?

hosted authoring needs **Users can use the Power BI Model Context Protocol server endpoint (preview)**. fabric iq ignores it. [18] [1]

if sign-in works but read-only users can’t find or query one model, ask someone with **Write** on it to turn **Copilot and Microsoft's MCP tools** back on under **Explore and AI access**. it’s on by default. [2] [25]

## which server can edit a measure?

power bi authoring needs **Write** for edits. use hosted authoring for fabric workspaces, including on mac. hosted edits also need the tenant setting above. [16]

for power bi desktop or pbip files, use local authoring with a client like [claude desktop](https://dusk.bot/guides/claude-desktop-mcp-servers) on windows. [16] [24] for models in a fabric workspace, local authoring also needs the capacity’s xmla endpoint set to **Read Write**. [16]

local authoring enables writes by default and asks once per database. it can delete tables or measures. back up first. use `--readonly` to block writes. [17] [16]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| **Admin approval required** [1] [3] | your tenant restricts app consent. | ask an entra admin to review both delegated permissions. reconnect after approval. |
| `AADSTS50011` [13] | the callback differs from the address in entra. | match the redirect uri exactly, including the hostname and path. |
| `AADSTS9010010` [3] [9] | entra rejects the resource path that fabric iq advertises during token exchange. | use the local codex setup above. its azure cli helper requests `https://api.fabric.microsoft.com` directly. |
| fabric iq can’t find your report [1] | you lack access, the name is ambiguous, or it’s a dashboard, paginated report or power bi app. | check that you can open the standard report in power bi. paste its browser url. |
| your colleague gets a different total [2] | power bi still applies row-level and object-level security. | ask the model owner which rows each account can read. |

## when a plain integration is simpler

need one chart’s numbers? select **More options** → **Show as a table** on the visual. [20]

## questions

### why do older setups require build permission?

the consumption preview at `/v1/mcp/powerbi` requires **Build**. microsoft now recommends fabric iq. [22]

### why did my query stop at 250 rows?

`ExecuteQuery` defaults to 250 rows. request a higher `maxRows` or group sales by month. [1]

## sources

1. [microsoft: fabric iq mcp setup and tools](https://learn.microsoft.com/en-us/fabric/iq/connectors/fabric-iq-mcp), checked 29 december 2026
2. [microsoft: fabric iq governance and model access](https://learn.microsoft.com/en-us/fabric/iq/connectors/governance), checked 29 december 2026
3. [microsoft: fabric iq setup for claude and third-party clients](https://github.com/microsoft/fabriciq-thirdparty-plugins), checked 29 december 2026
4. [microsoft: register an entra application](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app), checked 29 december 2026
5. [microsoft: add a redirect uri](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-redirect-uri), checked 29 december 2026
6. [anthropic: claude code mcp and oauth](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
7. [anthropic: remote custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
8. [microsoft: create and manage client secrets](https://learn.microsoft.com/en-us/entra/msidweb/authentication/client-secrets), checked 29 december 2026
9. [microsoft: fabric mcp setup for local codex](https://github.com/microsoft/skills-for-fabric/blob/main/mcp-setup/README.md), checked 29 december 2026
10. [openai: codex mcp configuration and header helpers](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
11. [grok build: static oauth and desktop callbacks](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
12. [our docs: custom mcp servers and sign-in apps](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
13. [microsoft: loopback redirect uri restrictions](https://learn.microsoft.com/en-us/entra/identity-platform/reply-url), checked 29 december 2026
14. [microsoft: public client redirect uris in the app manifest](https://learn.microsoft.com/en-us/entra/identity-platform/reference-microsoft-graph-app-manifest), checked 29 december 2026
15. [microsoft: power bi mcp server choices and data handling](https://learn.microsoft.com/en-us/power-bi/developer/mcp/mcp-servers-overview), checked 29 december 2026
16. [microsoft: hosted and local power bi authoring](https://learn.microsoft.com/en-us/power-bi/developer/mcp/power-bi-authoring-mcp), checked 29 december 2026
17. [microsoft: local modeling server write defaults](https://github.com/microsoft/powerbi-modeling-mcp), checked 29 december 2026
18. [microsoft: fabric integration tenant settings](https://learn.microsoft.com/en-us/fabric/admin/service-admin-portal-integration), checked 29 december 2026
19. [microsoft: report page tabs in reading view](https://learn.microsoft.com/en-us/power-bi/create-reports/power-bi-report-settings), checked 29 december 2026
20. [microsoft: show a visual’s data in reading view](https://learn.microsoft.com/en-us/power-bi/explore-reports/end-user-reading-view), checked 29 december 2026
21. [microsoft: oauth scopes and offline access](https://learn.microsoft.com/en-us/entra/identity-platform/scopes-oidc), checked 29 december 2026
22. [microsoft: earlier power bi consumption endpoint](https://learn.microsoft.com/en-us/power-bi/developer/mcp/remote-mcp-server-get-started), checked 29 december 2026
23. [microsoft: tenant and organizations sign-in audiences](https://learn.microsoft.com/en-us/entra/identity-platform/msal-client-application-configuration), checked 29 december 2026
24. [anthropic: local mcp servers on claude desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
25. [microsoft: fabric iq item search and ai access controls](https://learn.microsoft.com/en-us/fabric/iq/connectors/item-search), checked 29 december 2026
26. [microsoft: delegated permissions for running fabric jobs](https://learn.microsoft.com/en-us/rest/api/fabric/core/job-scheduler/run-on-demand-item-job), checked 29 december 2026
27. [microsoft: power bi query execution](https://learn.microsoft.com/en-us/fabric/iq/connectors/overview), checked 29 december 2026
28. [microsoft: fabric mcp servers](https://learn.microsoft.com/en-us/rest/api/fabric/articles/mcp-servers/fabric-mcp-servers-list), checked 29 december 2026

## read next

- [**how to connect grafana mcp with read-only access** read a dashboard without editing it.](https://dusk.bot/mcp/grafana)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
