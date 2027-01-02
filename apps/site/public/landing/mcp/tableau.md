---
title: "Tableau MCP server setup for Cloud and Server"
description: "Connect Tableau MCP with Cloud OAuth or a local Server token. Limit tools to a workbook lookup, verify the site and fix 401 or 403 errors."
url: https://dusk.bot/mcp/tableau
---

# how to connect tableau mcp to your ai app

tableau runs its official mcp server at `https://mcp.tableau.com` for every tableau cloud edition. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/tableau#how-made)

sign in with your tableau cloud account through oauth 2.1, without a personal access token. [35] each connection uses your permissions on one site. [1] for tableau server, use your company’s own mcp address or run tableau’s package locally. [1] [21]

## at a glance

| tableau | official |
| --- | --- |
| who makes it [39] | tableau |
| address [1] | `https://mcp.tableau.com` |
| where it runs [39] | tableau hosts it on every tableau cloud pod |
| sign-in [35] | oauth 2.1 with your tableau cloud account |
| what you need [1] | any tableau cloud edition |
| read-only switch [27] | an admin can restrict site tools to list-workbooks. this leaves oauth permissions unchanged |

## connect tableau

your app can move or publish workbooks if your permissions allow it. [3] claude’s **Research** can run connector tools without asking again. [6]

review consent carefully. admin access can include deletions and user changes. [15] [4] allowing only `list-workbooks` limits tool calls. oauth permissions can still be broader. [6] [11]

for a site-wide limit, an admin can set `INCLUDE_TOOLS` to `list-workbooks` through the mcp site settings api. [4] [5]

at sign-in, choose **Switch site** or **Switch username** if either looks wrong. [1]

if your site filters ips, hosted mcp needs regional salesforce ranges on its allowlist. use your pod’s mcp address from [tableau’s pod table](https://tableau.github.io/tableau-mcp/docs/extras/ip-filtering). [7]

for local setup, follow the token instructions below first. a token acts as you. keep it out of chat and git. [28]

**claude code**

run this in a terminal

```
claude mcp add --transport http tableau https://mcp.tableau.com
```

then open claude code, type `/mcp`, pick **tableau** and sign in.

approve only `list-workbooks` and remove blanket tableau approvals in `/permissions` [30]. claude code hides the [claude connector](https://dusk.bot/guides/claude-connectors) if you add the same url directly. [8]

**claude, on the web and in the desktop app**

without ip filtering, open **Customize** → **Connectors** → **Add** → **Browse connectors**. search for `tableau`. [2]

select **Tableau Cloud** → **Connect to Claude**. sign in and start a new chat. [2]

with ip filtering, open **Connectors** → **+ Add** → **Add custom connector**. paste your pod’s mcp address. choose **Continue**, **OAuth** and **Claude's OAuth client (CIMD)**, then **Add**. [6] [7]

on team or enterprise, an owner adds it first under **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. then choose **Connect** in your connectors list. [6]

**Auto-connect** skips individual sign-in. confirm whose tableau account each member uses before enabling it. [6] [1]

before your first question, open **Search and tools** and disable every tableau tool except `list-workbooks` [6].

**codex**

without ip filtering, open **Plugins** in chatgpt desktop or type `/plugins` in codex cli. install **Tableau**, connect your account and start a new session. [9] [10]

the plugin can edit and publish workbooks when your site enables `authoring-tools` and `mcp-apps` and your permissions allow it. [9]

for ip filtering or workbook listings only, skip the plugin. add this to `~/.codex/config.toml` before signing in. for ip filtering, replace the url with your pod’s mcp address. [11] [7]

add to your codex config

```
[mcp_servers.tableau]
url = "https://mcp.tableau.com"
enabled_tools = ["list-workbooks"]
```

`enabled_tools` leaves the oauth request unchanged. `scopes` controls that request separately. [11]

sign in to the direct connection

```
codex mcp login tableau
```

**cursor (now grok build)**

use the local token setup below for cloud or server. grok build describes automatic registration and fixed client ids. hosted tableau sign-in remains unverified here. [12]

merge the grok build example below into `~/.cursor/mcp.json` and set `TABLEAU_PAT` in your terminal. [12] [21] run `grok` in that terminal to open the grok build terminal app. [34]

grok build asks before running tools by default. if you later enable `move-workbook`, inspect the destination `projectId` before approving. [12] [13]

**dusk bot, which we make**

use the local token setup below. open **Connect apps** → **MCP servers** → **Add server** and paste this command. [33] [21]

run tableau locally

```
npx -y @tableau/mcp-server@latest
```

open **Edit details** → **Run a command**. add `SERVER`, `SITE_NAME`, `PAT_NAME` and `INCLUDE_TOOLS` with the value `list-workbooks` for the last one. [33] [27]

enter the token secret in the write-only `PAT_VALUE` environment field. [33] [21]

see also: [databricks](https://dusk.bot/mcp/databricks), [power bi](https://dusk.bot/mcp/power-bi), [grafana](https://dusk.bot/mcp/grafana)

## what it can read and change

hosted tools depend on your site and permissions. [1] locally, admin tools start off and flow changes start on. set `FLOW_WRITE_TOOLS_ENABLED=false` to disable flow changes. [4] [27]

|  | read | change |
| --- | --- | --- |
| workbooks [3] [14] | find workbooks, projects and views | move or publish. overwrite defaults to `false` |
| data sources [3] [19] | inspect fields and query published data with vizql | publish a data source |
| views [3] [25] | get dashboard images or filtered csv data | no |
| prep flows [3] [27] | inspect steps and recent runs | run or cancel flows. runs can overwrite outputs |
| extract refreshes [3] [15] | list scheduled tasks as an admin | change a cloud schedule or delete it permanently |
| users [3] [4] | list users (admins) | change a user’s site role (admins) |

flow changes require data management with prep conductor and **Run Now**. [27]

admins with deletion tools can delete workbooks and published data sources. even a preview adds a pending-deletion tag. [15]

**Recycle Bin** offers temporary recovery when enabled. restored items inherit destination permissions. you lose custom views, tags, comments, subscriptions, alerts and schedules. [16]

## a safe first question

paste this into your ai app

```
in tableau, use only list-workbooks with limit 1. what’s the workbook’s name, project and link? don’t open any views or query the data.
```

open **Explore** → **All Workbooks**. compare the title and project. [17] [5]

if it’s missing, compare the site in the link with yours. [18]

## which tableau server version do i need?

a personal token works on supported versions. tableau oauth needs 2025.3 or later. [36]

- 2025.1 adds published data source queries. [37]
- 2026.2 adds mcp site settings. [38]
- 2026.3 adds embedded data queries with admin approval. [19]

## how do i connect locally with a personal access token?

use a separate token per app. [28] open your profile → **My Account Settings** → **Personal Access Tokens**. enter a **Token Name**, click **Create Token**, then **Copy Secret**. [20]

revoke it there with **Revoke** on server or **Revoke Token** on cloud, then **Delete**. [20]

use node.js 22.7.5 or later. `SERVER` is your cloud pod or tableau server url. `SITE_NAME` follows `/site/` in your browser. leave it empty for the default server site. replace the examples below. [21] [22]

for claude code or codex, enter the secret privately in bash or zsh. [31] [32] the add commands save it in your user configuration. [8] [11]

```
printf 'tableau token: '; IFS= read -rs PAT_VALUE; printf '\n'
```

run one command in that terminal.

claude code, user scope. [8]

```
[ -n "$PAT_VALUE" ] && claude mcp add --scope user --env SERVER=https://tableau.example.com --env SITE_NAME=sales-example --env PAT_NAME=my-mcp-example --env PAT_VALUE="$PAT_VALUE" --env INCLUDE_TOOLS=list-workbooks --transport stdio tableau-local -- npx -y @tableau/mcp-server@latest
unset PAT_VALUE
```

codex, user config. [11]

```
[ -n "$PAT_VALUE" ] && codex mcp add tableau-local --env SERVER=https://tableau.example.com --env SITE_NAME=sales-example --env PAT_NAME=my-mcp-example --env PAT_VALUE="$PAT_VALUE" --env INCLUDE_TOOLS=list-workbooks -- npx -y @tableau/mcp-server@latest
unset PAT_VALUE
```

grok build, merge into `~/.cursor/mcp.json` [12] [21]

```
{
  "mcpServers": {
    "tableau-local": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@tableau/mcp-server@latest"],
      "env": {
        "SERVER": "https://tableau.example.com",
        "SITE_NAME": "sales-example",
        "AUTH": "pat",
        "PAT_NAME": "my-mcp-example",
        "PAT_VALUE": "${env:TABLEAU_PAT}",
        "INCLUDE_TOOLS": "list-workbooks"
      }
    }
  }
}
```

enter your secret in bash or zsh. [31] [32]

```
printf 'tableau token: '; IFS= read -rs TABLEAU_PAT; printf '\n'
[ -n "$TABLEAU_PAT" ] && export TABLEAU_PAT
```

in that terminal, run `grok` to open the grok build terminal app. it reads `~/.cursor/mcp.json` [12] [34]

in claude desktop, skip node.js. open **Settings** → **Desktop app** → **Manage** beside **Extensions**. choose **Browse extensions**, install **Tableau** and enter your connection details. [29] [2]

review tableau’s tools under **+** → **Connectors**. disable unwanted tools in **Search and tools**. [29] [6]

## can i limit queries to one data source?

set `INCLUDE_DATASOURCE_IDS` to one published source’s id. this also blocks embedded queries. [23]

restrict workbook listings and view downloads separately with `INCLUDE_WORKBOOK_IDS` or `INCLUDE_VIEW_IDS`. [23] [25]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| the workbook list belongs to another site [18] [1] | tableau remembers the approved site. reconnecting can skip oauth. | disconnect, sign out of tableau cloud and sign in to the right site. reconnect. clear cookies if necessary. in claude code, use `/mcp` → **Tableau** → **Re-authenticate**. |
| `401 Unauthorized` with a personal token [21] [28] | tokens expire after 15 unused days. reusing one ends the earlier session. | verify `SERVER`, `SITE_NAME` and `PAT_NAME`. replace expired tokens. use one per app. |
| `403 Forbidden` when querying a data source [21] | you may lack **API Access** on that source. | ask the project owner or admin for **API Access** on that source. |
| `Access FORBIDDEN for this IP address` [7] [21] | your cloud site filters incoming addresses. | under **Settings** → **Security** → **IP Filtering**, have an admin add regional salesforce ranges. keep existing ranges and include the ip shown to avoid lockout. allow 15 minutes. use your pod’s mcp address. |

## when a plain integration is simpler

need one chart’s numbers? apply filters, then choose **Download** → **Crosstab**. select the dashboard sheet and `.csv` under **Select Format**. the export keeps your filters. [24]

## questions

### can it use the filters in my saved custom view?

yes. ask for `list-custom-views`, then `get-custom-view-data` using the custom view’s id. the published view has a different id. [25] [3]

### why did my top ten results shrink after filtering by region?

tableau can rank the full dataset first. ask for `context: true` on the region filter to rank within that region. [19]

### can it edit the workbook open in tableau desktop?

use tableau’s separate desktop authoring server. it needs a running tableau desktop instance with the external client api enabled. the npm package contains web tools only. [26]

## sources

1. [tableau: hosted mcp, permissions and switching sites](https://tableau.github.io/tableau-mcp/docs/hosted-tableau-mcp), checked 29 december 2026
2. [tableau: claude connectors and desktop extension](https://tableau.github.io/tableau-mcp/docs/hosted-tableau-mcp/client-integrations), checked 29 december 2026
3. [tableau: web tools catalog](https://tableau.github.io/tableau-mcp/docs/category/web-tools), checked 29 december 2026
4. [tableau: mcp configuration for site administrators](https://tableau.github.io/tableau-mcp/docs/configuration/mcp-config/site-administrators), checked 29 december 2026
5. [tableau: list workbooks and limit results](https://tableau.github.io/tableau-mcp/docs/web-tools/workbooks/list-workbooks), checked 29 december 2026
6. [anthropic: connector permissions and research](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
7. [tableau: cloud ip filtering and pod addresses](https://tableau.github.io/tableau-mcp/docs/extras/ip-filtering), checked 29 december 2026
8. [anthropic: claude code and claude.ai connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
9. [openai: tableau plugin for chatgpt and codex](https://openai.com/business/plugins/tableau/), checked 29 december 2026
10. [openai: installing plugins in codex](https://developers.openai.com/codex/plugins.md), checked 29 december 2026
11. [openai: codex mcp configuration, oauth scopes and tool limits](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
12. [grok build: mcp tool approvals and environment variables](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
13. [tableau: move workbook](https://tableau.github.io/tableau-mcp/docs/web-tools/workbooks/move-workbook), checked 29 december 2026
14. [tableau: publish workbook and overwrite defaults](https://tableau.github.io/tableau-mcp/docs/web-tools/workbooks/publish-workbook), checked 29 december 2026
15. [tableau: delete content and preview changes](https://tableau.github.io/tableau-mcp/docs/web-tools/content/delete-content), checked 29 december 2026
16. [tableau: recycle bin and recovery limits](https://help.tableau.com/current/pro/desktop/en-us/recycle_bin.htm), checked 29 december 2026
17. [tableau: finding all workbooks in explore](https://help.tableau.com/current/pro/desktop/en-us/subscribe_user.htm), checked 29 december 2026
18. [tableau: oauth and multiple connections](https://tableau.github.io/tableau-mcp/docs/configuration/mcp-config/authentication/oauth), checked 29 december 2026
19. [tableau: data source queries and filter order](https://tableau.github.io/tableau-mcp/docs/web-tools/data-qna/query-datasource), checked 29 december 2026
20. [tableau: creating and revoking personal access tokens](https://help.tableau.com/current/pro/desktop/en-us/useracct.htm), checked 29 december 2026
21. [tableau: local setup and connection errors](https://tableau.github.io/tableau-mcp/docs/getting-started), checked 29 december 2026
22. [tableau: finding the site content url](https://help.tableau.com/current/api/rest_api/en-us/REST/rest_api_concepts_auth.htm), checked 29 december 2026
23. [tableau: restricting tools to selected content](https://tableau.github.io/tableau-mcp/docs/configuration/mcp-config/tool-scoping), checked 29 december 2026
24. [tableau: downloading a filtered crosstab](https://help.tableau.com/current/pro/desktop/en-us/export.htm), checked 29 december 2026
25. [tableau: get custom view data](https://tableau.github.io/tableau-mcp/docs/web-tools/views/get-custom-view-data), checked 29 december 2026
26. [tableau: desktop authoring server](https://tableau.github.io/tableau-mcp/docs/getting-started/desktop), checked 29 december 2026
27. [tableau: environment variables and tool defaults](https://tableau.github.io/tableau-mcp/docs/configuration/mcp-config/env-vars), checked 29 december 2026
28. [tableau: server token expiration and concurrent sessions](https://help.tableau.com/current/server/en-us/security_personal_access_tokens.htm), checked 29 december 2026
29. [anthropic: local mcp servers and desktop extensions](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
30. [anthropic: claude code permission prompts and rules](https://code.claude.com/docs/en/permissions), checked 29 december 2026
31. [zsh: read options and hidden terminal input](https://zsh.sourceforge.io/Doc/Release/Shell-Builtin-Commands.html), checked 29 december 2026
32. [bash: read options and silent input](https://man7.org/linux/man-pages/man1/bash.1.html), checked 29 december 2026
33. [duskbotai: custom mcp servers and write-only environment values](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
34. [grok build: launching the terminal ui](https://docs.grok.com/build/overview), checked 29 december 2026
35. [tableau: hosted mcp authentication](https://github.com/tableau/tableau-mcp), checked 29 december 2026
36. [tableau: server deployment prerequisites](https://tableau.github.io/tableau-mcp/docs/enterprise/tableau-server), checked 29 december 2026
37. [tableau: vizql data service availability](https://help.tableau.com/current/api/vizql-data-service/en-us/index.html), checked 29 december 2026
38. [tableau: mcp site settings](https://tableau.github.io/tableau-mcp/docs/configuration/mcp-config/site-settings), checked 29 december 2026
39. [tableau: official mcp server introduction](https://tableau.github.io/tableau-mcp/docs/intro), checked 29 december 2026

## read next

- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
