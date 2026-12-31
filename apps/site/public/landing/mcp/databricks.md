---
title: "Databricks MCP server setup, URLs and write access"
description: "Connect Databricks MCP to Claude, Codex or Grok Build. Find the Genie, SQL, functions and AI Search URLs, limit writes and see what costs extra."
url: https://dusk.bot/mcp/databricks
---

# which databricks mcp server should i connect?

databricks hosts its official genie one mcp server at `https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID`. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/databricks#how-made)

sign in with databricks oauth using your app’s client id. [3] the `ai-gateway` token also covers other gateway servers and models your grants allow. [6] [10] genie runs read-only sql but can save ontology drafts and send feedback. [5] [4]

## at a glance

| databricks | official |
| --- | --- |
| who makes it [1] | databricks |
| address [2] | `https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID` |
| where it runs [1] | genie one runs through unity gateway in your databricks workspace |
| sign-in [17] | oauth with a client id and the shared ai-gateway scope |
| what you need [6] | workspace assignment plus execute, use catalog and use schema privileges |
| read-only switch [6] | use a custom deny policy to block calls to the two ontology write tools (beta) |
| cost [29] | ontology reads are free within limits. genie questions count toward genie usage |

## connect databricks

you need **Consumer access** or **Workspace access**. [3] the `ai-gateway` token lets your app call gateway mcps and models you have `EXECUTE` on. [6] [10] that can include billed models and sql writes. [21] [32]

for genie one alone, ask an admin to grant you `EXECUTE` only on `system.ai.genie_one_mcp`, directly or through a tag `GRANT` policy. review other direct and inherited grants too. [6]

ask the admin to [remove the default schema grant](https://docs.databricks.com/aws/en/ai-gateway/govern-access-to-models-with-grant-policies#remove-default-schema-grant) on `system.ai`. everyone relying on that grant loses model access too. arrange replacement grants first. [6]

to block ontology writes, a workspace admin enables **Previews** → **Unity Gateway Service Policies**. a metastore admin first grants themselves `MANAGE` on `system.ai` to manage access. [6]

whoever attaches the policy needs `MANAGE` on `system.ai.genie_one_mcp`, `USE CATALOG` and `USE SCHEMA`. [6]

adapt databricks’ `push_files` example in govern an mcp. keep `event:type::string = 'request'` and remove both actor conditions. return `DENY` when `event:context.tool.name::string` matches `ontology_create_page` or `ontology_submit_feedback`. run the sql to create the function. [6] [4]

this custom policy blocks calls for everyone it covers. both tools still appear in `tools/list`. [6]

open the mcp’s **Policies** → **New policy**. name it and choose callers under **Applied to**. choose **Custom** under **Guardrail type**, then **Custom function** under **Implementation**. click **Select function**, pick yours, set **Rank** and click **Create policy**. [6]

only need one genie agent? copy its id from **Settings**. use `https://YOUR_WORKSPACE_HOSTNAME/api/2.0/mcp/genie/YOUR_AGENT_ID` with scope `genie`. this requires **Managed MCP Servers** under workspace **Previews** and bypasses gateway policies. [19]

for genie one, copy the url from **Unity Gateway** → **MCPs** → `system.ai.genie_one_mcp`. if your browser url lacks `o=`, get the workspace id from any databricks rest api response’s `x-databricks-org-id` header. [2] [33]

**claude code**

run in your project folder

```
claude mcp add --transport http --client-id https://claude.ai/oauth/claude-code-client-metadata --callback-port 3118 databricks "https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID"
```

in [claude code](https://dusk.bot/guides/claude-code-mcp-servers), open `/mcp` and sign in to `databricks` for this project. [8] [9]

**claude, on the web and in the desktop app**

claude connects from anthropic’s servers. if your workspace restricts inbound traffic, ask an admin to allow claude’s outbound ips. [2] [11]

open **Customize** → **Databricks Genie** → **Connect** and sign in. your admin first picks **Connect for your team** and enters the genie one url. [2]

for a [custom connector](https://dusk.bot/guides/claude-connectors), choose **Connectors** → **+ Add** → **Add custom connector**. [11]

on team or enterprise, an owner opens **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. enterprise also allows custom roles with **Manage access to Libraries**. [11]

genie one for web and desktop

```
https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID
```

paste the url, then choose **Continue** → **OAuth** → **Claude's OAuth client (CIMD)** → **Add**. each member clicks **Connect** and signs in with their own databricks account. [2] [11]

**codex**

in your terminal

```
codex mcp add databricks --url "https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID" --oauth-client-id https://chatgpt.com/oauth/codex/client.json
```

then sign in

```
codex mcp login databricks --scopes ai-gateway,offline_access
```

reopen codex after sign-in. [12] [13]

**cursor (now grok build)**

for one project, merge this into `.cursor/mcp.json`. databricks provides the cursor client id. restart grok build and sign in through your browser. [14] [15]

manual setup for one project

```
{
  "mcpServers": {
    "databricks": {
      "url": "https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID",
      "auth": {
        "CLIENT_ID": "https://cursor.com/oauth/mcp-client.json",
        "scopes": ["ai-gateway", "offline_access"]
      }
    }
  }
}
```

for every project, use `~/.cursor/mcp.json` instead. [14]

**dusk bot, which we make**

restrict other bots under **Tools** → **Access** → **MCP servers** first. by default they inherit enabled servers. [16]

save under Connect apps → MCP servers → Add server → Add

```
https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID
```

copy the editor’s redirect uri. [16] ask an account admin to register it under **Settings** → **App connections** → **Add connection** in the account console. select `ai-gateway` and clear **Generate a client secret**. [17] [18]

enter the **Client ID** under **Sign-in app**. set **Scopes** to `ai-gateway offline_access`, save and click **Sign in**. [16]

a new oauth app can take 30 minutes to work. if sign-in fails immediately, wait and try again. [18]

see also: [tableau](https://dusk.bot/mcp/tableau), [postgres](https://dusk.bot/mcp/postgres), [power bi](https://dusk.bot/mcp/power-bi)

## what it can read and change

grok build asks before calls by default. claude’s **Allow always** skips future prompts for that tool. [15] [11]

|  | read | change |
| --- | --- | --- |
| genie one [2] [4] [5] [7] | workspace data through read-only sql, plus ontology pages and domains you can see | submit feedback or draft a page with permission. databricks doesn’t say if `genie_ask` can act in connected apps such as slack or jira |
| genie agent [19] | one agent’s tables and views | no table writes |
| databricks sql [21] [22] | run queries and inspect schemas | `execute_sql` can insert, update or delete rows |
| ai search (formerly vector search) [23] | find documents in one index | no index edits listed |
| unity catalog functions [24] [25] | call a named function | depends on its code. a function can post to slack |

delta’s `RESTORE` rolls back the whole table. it needs `MODIFY` and old files that `VACUUM` may have removed. [26]

## a safe first question

paste this into your ai app

```
call only `ontology_list_domains` on databricks. what’s one domain i can see? return its name or say none.
```

compare the name with the map under **Discover** → **Ontology**. if it’s missing, confirm your workspace and account. [27] [4]

## workspace urls and oauth scopes

a workspace admin turns on **Managed MCP Servers** from the username menu → **Previews**. these endpoints bypass unity gateway tracing and policies. [1] [28]

- sql (`sql`) · `https://YOUR_WORKSPACE_HOSTNAME/api/2.0/mcp/sql`
- functions (`unity-catalog`) · `https://YOUR_WORKSPACE_HOSTNAME/api/2.0/mcp/functions/YOUR_CATALOG/YOUR_SCHEMA/YOUR_FUNCTION`
- ai search (`ai-search`) · `https://YOUR_WORKSPACE_HOSTNAME/api/2.0/mcp/ai-search/YOUR_CATALOG/YOUR_SCHEMA/YOUR_INDEX` [1]

find the object in **Catalog**. turn `main.tools.lookup_customer` into `main/tools/lookup_customer` in the url. [1]

## can i limit sql to reads?

ask for `SELECT` without `MODIFY`, `INSERT`, `UPDATE` or `DELETE`. include inherited grants. [22] on unity gateway, an admin can block `execute_sql` or require approval. [6] [21]

approval needs mcp `2025-11-25` or later with url-mode elicitation. open the link, approve, then retry. if your app can’t, ask the admin to block `execute_sql`. [34]

gateway sql requires an account admin to enable **Previews** → **Enhanced Unity Gateway**. [21] use `https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.dbsql?o=YOUR_WORKSPACE_ID` with `ai-gateway`. databricks picks a warehouse automatically. [14] [21]

for codex alone, under your sql server in `~/.codex/config.toml` set `enabled_tools = ["execute_sql_read_only", "poll_sql_result"]`. [13] [21]

## what does databricks bill?

ontology reads are free within limits. genie questions count toward genie usage. [29] each named user gets 150 free dbus monthly for genie llm usage across genie one, genie agents and genie code. the ui and api share that allowance. [30]

selected models and service principals get no allowance. warehouse compute costs extra. [30] databricks bills other foundation models through unity gateway at their usual rates. [32]

genie agent mcp and sql use databricks sql pricing. functions use serverless general compute. indexes use ai search pricing. [19] [1]

unity gateway charges no mcp management fee. storing traces in databricks-managed telemetry can cost extra. [32] [31]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| `/api/2.0/mcp/genie` fails without an id [2] | databricks retired that route on november 30, 2026. | switch to `https://YOUR_WORKSPACE_HOSTNAME/ai-gateway/mcp-services/system.ai.genie_one_mcp?o=YOUR_WORKSPACE_ID` and request the `ai-gateway` scope. |
| genie one denies access after sign-in [2] | you may lack a grant. | request `EXECUTE` on `system.ai.genie_one_mcp`, `USE CATALOG` on `system` and `USE SCHEMA` on `system.ai`. |
| a shared genie agent refuses questions [20] | one missing table grant blocks every question. | request `SELECT` on every attached table and view, plus `CAN VIEW` or `CAN RUN` on the agent. |
| gateway sql returns `400` [21] [28] | the account beta may be off. | ask an account admin to enable **Previews** → **Enhanced Unity Gateway** in the account console. |
| a working oauth connection stops signing in [18] | an admin may have disabled the default apps. | ask them to review **Previews** → **AI assistant OAuth Apps** in the account console. |

see also: [when databricks last had trouble](https://dusk.bot/status/databricks)

## when a plain integration is simpler

for one question, open **New chat** in genie one. **Auto** picks a warehouse. you need `CAN USE` on one. [7]

## questions

### does the old vector search url still work?

yes. databricks still accepts the `/api/2.0/mcp/vector-search/` prefix and `vector-search` scope. the index needs databricks-managed embeddings. [23]

### does gateway approval cover repeat calls?

yes. a gateway `ASK` policy remembers identical calls for one hour after approval. your app must retry the original call. [34]

## sources

1. [databricks: provided mcp servers](https://docs.databricks.com/aws/en/agents/mcp-tools/built-in-mcp-services), checked 29 december 2026
2. [databricks: genie one mcp server](https://docs.databricks.com/aws/en/agents/mcp-tools/genie-mcp), checked 29 december 2026
3. [databricks: default oauth client ids](https://docs.databricks.com/aws/en/partner-connect/ai-agents), checked 29 december 2026
4. [databricks: unity ontology mcp tools](https://docs.databricks.com/aws/en/agents/mcp-tools/unity-ontology), checked 29 december 2026
5. [databricks: how genie runs sql](https://docs.databricks.com/aws/en/databricks-ai/databricks-ai-trust/), checked 29 december 2026
6. [databricks: mcp permissions and policies](https://docs.databricks.com/aws/en/ai-gateway/govern-mcp-service), checked 29 december 2026
7. [databricks: chat in genie one](https://docs.databricks.com/aws/en/genie-one/chat), checked 29 december 2026
8. [databricks: connect claude code](https://docs.databricks.com/aws/en/ai-gateway/coding-agent-claude), checked 29 december 2026
9. [anthropic: claude code mcp scope and oauth](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
10. [databricks: claude desktop model access and oauth scopes](https://docs.databricks.com/aws/en/ai-gateway/coding-agent-claude-desktop), checked 29 december 2026
11. [anthropic: custom connectors and approvals](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
12. [databricks: connect codex](https://docs.databricks.com/aws/en/ai-gateway/coding-agent-codex), checked 29 december 2026
13. [openai: codex mcp sign-in and tool limits](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
14. [databricks: connect cursor](https://docs.databricks.com/aws/en/ai-gateway/coding-agent-cursor), checked 29 december 2026
15. [grok build: static oauth and project settings](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
16. [dusk: custom mcp servers and sign-in](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
17. [databricks: oauth for other mcp clients](https://docs.databricks.com/aws/en/ai-gateway/coding-agent-mcp-skills), checked 29 december 2026
18. [databricks: manage oauth applications](https://docs.databricks.com/aws/en/integrations/enable-disable-oauth), checked 29 december 2026
19. [databricks: genie agent mcp server](https://docs.databricks.com/aws/en/agents/mcp-tools/genie-agent), checked 29 december 2026
20. [databricks: share a genie agent](https://docs.databricks.com/aws/en/genie-agents/set-up), checked 29 december 2026
21. [databricks: sql mcp server](https://docs.databricks.com/aws/en/agents/mcp-tools/databricks-sql), checked 29 december 2026
22. [databricks: table write privileges](https://docs.databricks.com/aws/en/data-governance/unity-catalog/access-control/fine-grained-dml-privileges), checked 29 december 2026
23. [databricks: ai search mcp server](https://docs.databricks.com/aws/en/agents/mcp-tools/ai-search), checked 29 december 2026
24. [databricks: unity catalog functions workspace endpoint](https://docs.databricks.com/aws/en/agents/mcp-tools/built-in-mcp-services#endpoints-not-governed-by-unity-gateway), checked 29 december 2026
25. [databricks: a function that posts to slack](https://docs.databricks.com/aws/en/agents/mcp-tools/rest-api-proxy), checked 29 december 2026
26. [databricks: restore a delta table](https://docs.databricks.com/aws/en/tables/history), checked 29 december 2026
27. [databricks: ontology manager](https://docs.databricks.com/aws/en/unity-ontology/ontology-manager/), checked 29 december 2026
28. [databricks: workspace and account previews](https://docs.databricks.com/aws/en/admin/workspace-settings/manage-previews), checked 29 december 2026
29. [databricks: unity ontology and search pricing](https://www.databricks.com/product/pricing/unity-ontology), checked 29 december 2026
30. [databricks: genie pricing](https://www.databricks.com/product/pricing/genie), checked 29 december 2026
31. [databricks: unity gateway trace billing](https://docs.databricks.com/aws/en/ai-gateway/unified-trace-table), checked 29 december 2026
32. [databricks: unity gateway pricing](https://www.databricks.com/product/pricing/ai-gateway), checked 29 december 2026
33. [databricks: find the workspace id](https://docs.databricks.com/aws/en/workspace/workspace-details), checked 29 december 2026
34. [databricks: tool approval policies](https://docs.databricks.com/aws/en/data-governance/unity-catalog/service-policies), checked 29 december 2026

## read next

- [**how to connect grafana mcp with read-only access** read a dashboard without editing it.](https://dusk.bot/mcp/grafana)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
