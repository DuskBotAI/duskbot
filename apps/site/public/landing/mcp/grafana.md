---
title: "Grafana MCP server setup for Cloud and self-hosted"
description: "Connect Grafana MCP to Claude, Claude Code, Codex or Grok Build. Choose read-only Cloud access or limit self-hosted Grafana 10.2+ to one dashboard."
url: https://dusk.bot/mcp/grafana
---

# how to connect grafana mcp with read-only access

grafana labs hosts the official grafana mcp server for cloud at `https://mcp.grafana.com/mcp` over streamable http. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/grafana#how-made)

sign in to grafana in your browser with oauth 2.1. [26] self-hosted grafana needs the local server. it exposes write tools by default. [1] [18] for read-only access, run `uvx mcp-grafana --disable-write` with a service account token. [19] [27]

## at a glance

| grafana | official |
| --- | --- |
| who makes it [1] | grafana labs |
| address [1] | `https://mcp.grafana.com/mcp` |
| where it runs [28] | grafana hosts the cloud server |
| sign-in [26] | oauth 2.1 in your browser with your grafana permissions |
| what you need [2] | assistant cloud mcp user role, included with editor and above by default |
| read-only switch [1] | keep read access. clear both write access and query any data source |
| cost [2] | connecting counts toward monthly assistant usage and billing, even at zero tokens |

## connect grafana

**self-hosted?** skip the cloud rows. on grafana 10.2 or later, the local setup below limits access to one dashboard. [13] [14] claude on the web can’t run local commands. use claude desktop instead. [24]

**cloud** requires **Assistant Cloud MCP User**. editors and admins get it by default. [2] connecting counts you as an active assistant user that month, even at zero tokens. active users affect your bill and count toward your monthly limit. [see plan rates](https://grafana.com/pricing/) [2] [23]

eligible free and pro stacks accept assistant terms automatically on first use. for additional terms, an admin opens **Administration** → **Plugins and data** → **Plugins** → **Grafana Assistant** → **Enable Assistant**, accepts them and clicks **Save**. [4]

when grafana asks, enter your stack url (`https://YOUR_STACK.grafana.net`) to reach the consent page. [1]

keep **Read access**. clear **Write access** and **Query any data source**. leaving the second on lets sql change data if the data source credentials allow writes. [1]

**Tool areas** starts with everything selected unless your app requests fewer areas. choose **Clear** → **Dashboards** → **Allow access** for the first question. no area picker yet? your stack grants all areas at your chosen access level. [1] [3]

**claude code**

run this in a terminal

```
claude mcp add --transport http grafana https://mcp.grafana.com/mcp
```

then open claude code, type `/mcp`, pick **grafana** and sign in.

using a claude.ai login? look for grafana in `/mcp` first. adding the same url hides the existing [claude connector](https://dusk.bot/guides/claude-connectors). [7]

**claude, on the web and in the desktop app**

open **Customize** → **Connectors** → **Browse connectors**. search for **Grafana Cloud** by grafana labs. [1] [6]

click **Connect** and enter your stack url when prompted. **Request** means your claude admin must add it first. [1]

**codex**

run this in a terminal

```
codex mcp add grafana --url https://mcp.grafana.com/mcp
```

codex opens the sign-in by itself. if it doesn't, or to sign in again, run `codex mcp login grafana`.

for the first question, set `enabled_tools = ["get_dashboard_property"]` under `[mcp_servers.grafana]` in `~/.codex/config.toml` to limit codex to that tool. [3] [8]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "grafana": {
      "url": "https://mcp.grafana.com/mcp"
    }
  }
}
```

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://mcp.grafana.com/mcp
```

press **sign in** when it asks.

review **AI** → **Settings** → **Connectors** → **MCP clients** → **Your connections**. to narrow access, click **Revoke** and reconnect. [2]

see also: [terraform](https://dusk.bot/mcp/terraform), [splunk](https://dusk.bot/mcp/splunk), [tableau](https://dusk.bot/mcp/tableau)

## what it can read and change

granting **Write access** requires **Assistant Admin**. [5] with every area enabled, a write connection can create, change or delete anything your grafana permissions allow. that includes installing plugins and creating or editing data sources. [2] [3]

**Raw API & CLI** can call any grafana api, bypassing other areas’ limits. **Grafana Pages** can query any data source you can read. **Grafana Assistant** uses its own full toolset. `ask_assistant` and `create_investigation` spend tokens and can add to your bill. [3] [23]

grok build may start in **Auto-review**. allowlisted tools run immediately. a classifier can approve the rest without asking. [9] [25] for a write connection, open **Settings** → **Agents** → **Approvals & Execution**. choose **Allowlist** with an empty allowlist so grok build asks before every mcp call. [25]

the rows below show examples of cloud tools. [3]

|  | read | change |
| --- | --- | --- |
| dashboards [3] | read panel queries and saved versions | create or overwrite whole dashboards, patch panels, create folders, delete snapshots and permanently delete notebooks |
| annotations [3] | find deploy markers by dashboard and time | add, edit or permanently delete a marker |
| alerting and incidents [3] | inspect rules, silences, incidents and oncall alert groups | create, change or delete rules and silences, add contact points, create or update incidents, acknowledge or resolve oncall alert groups |
| observability [3] | run promql and logql, inspect web vitals and browser errors | create or update frontend observability apps and manage their custom tabs |

## a safe first question

paste this into your ai app

```
use get_dashboard_property on grafana dashboard uid YOUR_UID. return only its title and first tag, or “untagged”. don’t run panel queries or make changes.
```

replace `YOUR_UID` with the segment after `/d/` in the dashboard url. [10] search **Dashboards** for the title and select the returned tag under **Filter by tags**. [11] [12]

if search or the tool finds no match, check that you’re on the same stack. the uid must match the segment after `/d/` exactly.

## how do i connect self-hosted grafana?

install `uv` for `uvx`. use grafana 9.0 or later for full support. [19] [26]

ask an admin to open **Administration** → **Users and access** → **Service accounts** → **Add service account**. name it and click **Create**. [13]

on 10.2 or later, choose the **None** role. on the dashboard, open **Dashboard settings** → **Permissions** → **Add a permission**. select **Service Account**, your account, **View**, then **Save**. [13] [14]

before 10.2, **None** isn’t available. by default, a **Viewer** can read all dashboards and query all data sources in the organization. [13] [15]

on grafana enterprise with custom rbac, scope `dashboards:read` to `dashboards:uid:YOUR_UID` for `get_dashboard_property`. [15] [16]

on the account, choose **Add service account token**, name it, then **Set expiration date** → **Generate token**. tokens inherit account permissions and never expire by default. delete leaked tokens there. [13]

## local setup for one dashboard

save the token alone in a private file outside git. keep it out of chat. replace the url and absolute path below. unset `GRAFANA_SERVICE_ACCOUNT_TOKEN` because it overrides the file. [17] [22]

these examples expose only dashboard read tools. [18] choose your app.

claude code [7]

```
claude mcp add --env GRAFANA_URL=https://grafana.example.com GRAFANA_SERVICE_ACCOUNT_TOKEN_FILE=/private/path/grafana-token --transport stdio grafana -- uvx mcp-grafana --disable-write --enabled-tools=dashboard
```

codex [8]

```
codex mcp add grafana --env GRAFANA_URL=https://grafana.example.com --env GRAFANA_SERVICE_ACCOUNT_TOKEN_FILE=/private/path/grafana-token -- uvx mcp-grafana --disable-write --enabled-tools=dashboard
```

merge the json below into your app’s file. [20] [9]

- claude desktop on macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- claude desktop on windows: `%APPDATA%\Claude\claude_desktop_config.json`
- grok build: `~/.cursor/mcp.json`

```
{
  "mcpServers": {
    "grafana": {
      "command": "uvx",
      "args": ["mcp-grafana", "--disable-write", "--enabled-tools=dashboard"],
      "env": {
        "GRAFANA_URL": "https://grafana.example.com",
        "GRAFANA_SERVICE_ACCOUNT_TOKEN_FILE": "/private/path/grafana-token"
      }
    }
  }
}
```

after saving, restart grok build or fully quit and reopen claude desktop (`Cmd+Q` on macOS). closing the window won’t reload the file. start a new chat. [1] [20]

in dusk bot, which we make, open **Connect apps** → **MCP servers** → **Add server**. paste the entire `mcpServers` json block above with your grafana url and token file path. click **Add**. [17] [19]

see also: [kubernetes](https://dusk.bot/mcp/kubernetes)

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| **MCP clients** says the server is off [2] | your stack lacks cloud mcp. | ask grafana support to enable it. |
| a viewer can’t connect [5] | viewers lack the default cloud mcp grant. | ask an admin to open **Administration** → **Users and access** → **Users**, select you, then **Role** → **Assistant** → **Assistant Cloud MCP User** → **Apply**. |
| only production or staging appears [1] | claude code and grok build can treat matching urls as duplicates despite different headers. | give each stack a distinct name and path like `https://mcp.grafana.com/mcp/YOUR_STACK.grafana.net` and authorize each separately. |
| no loki tools on cloud [1] [3] | the **Dashboards** area excludes log searches. | revoke and reconnect with **Observability** and **Read access**. |

## when a plain integration is simpler

need one panel’s numbers? edit the panel and open **Query inspector** → **Data** → **Download CSV**. remove sensitive columns before sharing the file. [21]

## questions

### do dashboard reads use assistant tokens?

no. only calls that use assistant features spend tokens, including investigations. [2] **AI** → **Usage** requires `grafana-assistant-app.usage:read`, which **Assistant Admin** includes by default. [23]

### when will grafana ask me to sign in again?

after 30 days. until then, oauth refreshes the one-hour token automatically. [1]

## sources

1. [grafana: cloud mcp server and consent](https://grafana.com/docs/grafana-cloud/ai-tools/mcp-servers/cloud-mcp/), checked 29 december 2026
2. [grafana: cloud mcp roles, usage and revocation](https://grafana.com/docs/grafana-cloud/platform/grafana-assistant/configure/cloud-mcp/), checked 29 december 2026
3. [grafana: cloud mcp tools and areas](https://grafana.com/docs/grafana-cloud/ai-tools/mcp-servers/cloud-mcp/tools/), checked 29 december 2026
4. [grafana: enable assistant in grafana cloud](https://grafana.com/docs/grafana-cloud/platform/grafana-assistant/get-started/grafana-cloud/), checked 29 december 2026
5. [grafana: assistant rbac and mcp access](https://grafana.com/docs/grafana-cloud/platform/grafana-assistant/privacy-and-security/rbac/), checked 29 december 2026
6. [anthropic: grafana cloud in claude marketplace](https://claude.com/marketplace/plugins/grafana-cloud), checked 29 december 2026
7. [anthropic: claude code mcp and claude.ai connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [openai: codex mcp configuration](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
9. [grok build: mcp settings and tool approvals](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
10. [grafana: dashboard links by uid](https://grafana.com/docs/grafana/latest/ai-tools/mcp/guides/generate-deeplinks-to-grafana/), checked 29 december 2026
11. [grafana: dashboard search and tag filters](https://grafana.com/docs/grafana/latest/visualizations/dashboards/search-dashboards/), checked 29 december 2026
12. [grafana: dashboard json fields](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/view-dashboard-json-model/), checked 29 december 2026
13. [grafana: service accounts and token permissions](https://grafana.com/docs/grafana/latest/administration/service-accounts/), checked 29 december 2026
14. [grafana: grant dashboard permissions](https://grafana.com/docs/grafana/latest/administration/user-management/manage-dashboard-permissions/), checked 29 december 2026
15. [grafana: organization roles and dashboard access](https://grafana.com/docs/grafana/latest/administration/roles-and-permissions/), checked 29 december 2026
16. [grafana: mcp tools and rbac scopes](https://grafana.com/docs/grafana/latest/ai-tools/mcp/reference/mcp-tools-table/), checked 29 december 2026
17. [grafana: local mcp authentication and token files](https://grafana.com/docs/grafana/latest/ai-tools/mcp/configure/authentication/), checked 29 december 2026
18. [grafana: local mcp flags and defaults](https://grafana.com/docs/grafana/latest/ai-tools/mcp/configure/command-line-flags/), checked 29 december 2026
19. [grafana: install with uvx](https://grafana.com/docs/grafana/latest/ai-tools/mcp/set-up/install-with-uvx/), checked 29 december 2026
20. [grafana: local server in claude desktop](https://grafana.com/docs/grafana/latest/ai-tools/mcp/clients/claude-desktop/), checked 29 december 2026
21. [grafana: panel inspector and csv export](https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/panel-inspector/), checked 29 december 2026
22. [grafana: storing service account tokens](https://grafana.com/docs/learning-paths/deploy-alert-terraform/create-service-account/), checked 29 december 2026
23. [grafana: assistant pricing, usage and limits](https://grafana.com/docs/grafana-cloud/platform/grafana-assistant/pricing/), checked 29 december 2026
24. [anthropic: local mcp servers on claude desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
25. [grok build: run modes and auto-review classifier](https://docs.grok.com/build/agents-window/agent/security/run-modes.md), checked 29 december 2026
26. [grafana: cloud and local authentication](https://grafana.com/docs/grafana/latest/ai-tools/mcp/), checked 29 december 2026
27. [grafana: local read-only mode](https://grafana.com/docs/grafana/latest/ai-tools/mcp/configure/enable-and-disable-tools/), checked 29 december 2026
28. [grafana: mcp server options](https://grafana.com/docs/grafana-cloud/ai-tools/mcp-servers/), checked 29 december 2026

## read next

- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
