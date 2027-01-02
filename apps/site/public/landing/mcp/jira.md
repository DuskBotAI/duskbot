---
title: "Jira MCP server setup, read-only access and limits"
description: "Connect Jira Cloud to Claude, Claude Code, Codex or Grok Build with Atlassian’s v2 MCP server. Limit writes and match one ticket against Jira."
url: https://dusk.bot/mcp/jira
---

# how to connect jira mcp to your ai app

use atlassian’s official jira mcp server at `https://mcp.atlassian.com/v2/mcp` for jira cloud. [4] [1] sign in to atlassian with oauth 2.1 in your browser. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/jira#how-made)

by default, your app inherits your permissions. [32] unless your admin blocks writes, it can move tickets, make [confluence](https://dusk.bot/integrations/confluence) pages or loom videos public, and merge bitbucket pull requests if you can. [2] [3]

## at a glance

| jira | official |
| --- | --- |
| who makes it [4] | atlassian |
| address [1] | `https://mcp.atlassian.com/v2/mcp` |
| where it runs [34] | atlassian hosts the server in the cloud |
| sign-in [4] | oauth 2.1 in your browser |
| what you need [26] | a jira cloud site. atlassian allows supported oauth callback domains by default |
| read-only switch [3] | ask your admin to block jira writes and turn off automatic approval for future write permissions |
| cost [2] | enriched tools use rovo credits even if your site has ai turned off |

## connect jira

for read-only access, ask your organization admin to open **Atlassian Administration** → **Connectors** → **Atlassian MCP server** → **Permissions** → **Write**. uncheck **Jira** and every other app that needs no writes. [3]

turn off **Allow all, apply permissions to future additions automatically** so new write permissions need review. save. this affects the whole organization. [3]

a separate read-only jira user needs a license. [30] codex can limit tools locally. [9]

select only the jira site you need at sign-in. skip unused bitbucket workspaces. [1] pipelines can incur extra build charges. [28]

leave `delete_jira` and `manage_jira` off. both start off by default. deletion permanently removes issues, comments and attachments. [2] [31]

**claude code**

run this in a terminal

```
claude mcp add --transport http atlassian https://mcp.atlassian.com/v2/mcp
```

then open claude code, type `/mcp`, pick **atlassian** and sign in.

missing attachments? review `network.allowedDomains` in your sandbox. atlassian lists `api.media.atlassian.com` and `*.frontend.public.atl-paas.net` for media access. [7]

**claude, on the web and in the desktop app**

open the [**Atlassian** connector](https://claude.com/marketplace/plugins/atlassian-connector). it covers jira. choose **Add to Claude** and sign in to atlassian. [31] [1]

upgrading from v1? disable the old **Custom Web** connection before reinstalling. [8]

on team or enterprise, auto-connect can skip your individual atlassian sign-in and consent screen. ask your admin which sites you get. [6] [22]

**codex**

run this in a terminal

```
codex mcp add atlassian --url https://mcp.atlassian.com/v2/mcp
```

codex opens the sign-in by itself. if it doesn't, or to sign in again, run `codex mcp login atlassian`.

for ticket lookups and jql searches only, add this under `[mcp_servers.atlassian]` in `~/.codex/config.toml` before your first request. [2] [9]

`enabled_tools = ["getAccessibleAtlassianResources", "searchJiraIssuesUsingJql", "getJiraIssue"]`

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "atlassian": {
      "url": "https://mcp.atlassian.com/v2/mcp"
    }
  }
}
```

using grok build web or agents? ask your admin to add `https://www.cursor.com/agents/mcp/oauth/callback` under **Atlassian Administration** → **Connectors** → **Atlassian MCP server** → **Add domain**. [10] [14]

desktop uses `localhost`, which atlassian allows by default. if desktop sign-in stops at an unauthorized redirect, ask your admin to add the web callback above too. [10] [26]

grok build asks before running tools by default. expand `transitionJiraIssue` to review the ticket and transition. [10] [2]

**dusk bot, which we make**

atlassian allows local sign-in through `127.0.0.1` by default. [26] [27] for a hosted workspace, ask your admin to add `https://YOUR_WORKSPACE_HOST/mcp-oauth/callback` under **Atlassian Administration** → **Connectors** → **Atlassian MCP server** → **Add domain** first. [14] [27]

open **Connect apps** → **MCP servers** → **Add server** and paste this address. [27]

server address

```
https://mcp.atlassian.com/v2/mcp
```

choose **Add**, then **Sign in** when prompted. [27]

ask your app to list sites with `getAccessibleAtlassianResources`. look for the site in your jira tab. to change your selection, disconnect and reconnect. [2] [1]

see also: [linear](https://dusk.bot/mcp/linear), [jira](https://dusk.bot/integrations/jira), [servicenow](https://dusk.bot/mcp/servicenow)

## what it can read and change

your ai app controls tool approval. claude’s **Research** can run connector tools without asking again. disable unwanted tools under **Search and tools** first. [5]

|  | read | change |
| --- | --- | --- |
| work items [2] | find a ticket by key or jql | create tickets, edit fields or change status |
| comments and time [2] | read discussions and logged hours | post or edit comments and log time |
| boards and sprints [2] | see the active sprint, backlog and board filters | move tickets, start or close sprints |
| releases [2] | look up versions and related work | create, release or archive a version |
| confluence [2] | read a linked spec and its history | edit pages, comment or enable public links |
| bitbucket [2] | read pull requests, diffs and pipeline logs | merge pull requests, commit changes or run pipelines |
| loom [2] | read transcripts, comments and action items | rename, share or make a video public |

see also: [confluence](https://dusk.bot/integrations/confluence)

## a safe first question

paste this into your ai app

```
in jira, run this jql with maxResults set to 1. return only the first ticket’s key, summary and status. say if nothing matches. make no changes.

assignee = currentUser() ORDER BY updated DESC, key ASC
```

open **Filters** → **Search work items** → **JQL**. paste the query and press **Enter**. the first row should match. [11] [12]

if it differs, compare the site and account. `currentUser()` means whoever ran the search. [13] [23]

## what happened to `/v1/sse`?

atlassian ended support after 30 june 2026. use streamable http at `https://mcp.atlassian.com/v2/mcp` [33] [4]

atlassian plans to switch existing v1 connections to v2 tools automatically on 1 march 2027. [8]

## can i use a jira api token?

yes, for unattended jobs. your admin must enable **Atlassian Administration** → **Connectors** → **Atlassian MCP server** → **Authentication** → **API token**. [14]

a personal token acts as you across accessible sites. it skips oauth domain rules. [15]

open [api tokens](https://id.atlassian.com/manage-profile/security/api-tokens) → **Create API token with scopes**. name it, set an expiry and select the atlassian mcp app (`mcp-v2`). [15] [16]

atlassian’s pre-filled link selects all scopes, including write and delete, and the longest expiry. choose **Back** and clear the extra scopes. [15] [2]

for lookups and jql, keep only `read:jira:agent-interface` and `search:jira:agent-interface`. [2]

personal and service account tokens last 1 to 365 days. rotate before expiry. [16] [19]

store `Basic` followed by base64-encoded `email:api_token` in `ATLASSIAN_BASIC`. keep both secrets out of chat and git. choose **Revoke** beside a leaked token. [15] [16]

use personal settings, never a shared project file. [17]

**claude code**

already added `atlassian` with oauth? run `claude mcp remove atlassian -s local` first or name the token server `atlassian-token`. a local entry takes priority over a user entry with the same name. [29]

`claude mcp add --transport http --scope user atlassian https://mcp.atlassian.com/v2/mcp --header 'Authorization: ${ATLASSIAN_BASIC}'`

**codex** under `[mcp_servers.atlassian]` in `~/.codex/config.toml` [9]

`env_http_headers = { Authorization = "ATLASSIAN_BASIC" }`

**grok build** inside the server entry in `~/.cursor/mcp.json` [10]

`"headers": {"Authorization": "${env:ATLASSIAN_BASIC}"}`

**claude pro or max**

remove the atlassian directory connector first if you added it. claude rejects duplicate urls. [5] [31] choose **Add custom connector** and enter `https://mcp.atlassian.com/v2/mcp` [5]

choose **API key** → **Authorization (no prefix)** and paste the full value including `Basic`. [5]

**claude team or enterprise**

everyone using a shared connector gets the key’s access. never enter your personal token there. [5]

ask your atlassian admin for a service account key with `read:me`, `read:account` and the jira scopes above. [15] a claude owner then adds the connector with **API key** → **Authorization: Bearer**. [5]

admins revoke it under **Directory** → **Service accounts** → your account → **Credentials** → **Revoke**. [19]

in dusk bot, which we make, choose **Sign out** first. browser sign-in overrides `Authorization`. enter the full `Basic` value under **Edit details** and skip browser sign-in. [27]

## how many calls does your plan allow?

genai brief reported these hourly limits per site in october 2026. treat them as estimates for v2. [18]

- free gets 500 calls
- standard gets 1,000
- premium and enterprise get 1,000 plus 20 per user, up to 10,000

rovo credits count separately. enriched calls typically use 1 to 10 credits. for a known ticket key, ask for `getJiraIssue` instead. [2] [7]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| sign-in stops at an unauthorized redirect address [14] [26] | your organization blocks the app’s oauth callback. | send the callback address to your admin for review under **Domains** → **Add domain**. |
| jira reads work but writes fail [3] | your organization may block writes. | keep the block for read-only access. for edits, ask your admin to review **Permissions** → **Write** → **Jira**. |
| sign-in works but ticket requests return `403` [4] [5] [14] | jira permissions, missing scopes or ip rules can block requests. | review the denial first. for ip blocks, compare anthropic’s outbound ips for claude web or desktop, or your network’s outbound ip for local connections. |
| the ticket key matches but the summary belongs to another team [13] | two connected sites can use the same key. | paste the full jira ticket link or name the site. |
| only a few tools appear [2] | v2 finds less common tools on demand. | ask for the action by name. gateways needing the full list can use `https://mcp.atlassian.com/v2/mcp?tools=all` |

see also: [when jira last had trouble](https://dusk.bot/status/jira)

## when a plain integration is simpler

writing a one-off sprint report? run your jira filter and keep only the columns you need. choose **•••** → **Export** → **Export Excel CSV (current fields)**. review the rows before sharing. [20]

## questions

### does this work with jira data center?

the official server requires atlassian cloud. [4] [18] atlassian’s separate data center connector brings jira content into rovo search. [24]

### can my admin see which jira tools ran?

yes. on every tier, admins can open **Atlassian Administration** → **Insights** → **Audit log** and filter for **Atlassian MCP User Actions**. entries show the tool, action and user. [21]

### how do i withdraw my oauth permission?

open **Manage account** → **Connected apps** in atlassian. find the connection and revoke access. [25] [4]

## sources

1. [atlassian: connect clients and choose sites](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/), checked 29 december 2026
2. [atlassian: v2 tools, scopes and credit usage](https://support.atlassian.com/atlassian-ai-gateway/docs/supported-tools/), checked 29 december 2026
3. [atlassian: configure mcp server permissions](https://support.atlassian.com/security-and-access-policies/docs/configure-atlassian-mcp-server-permissions/), checked 29 december 2026
4. [atlassian: official mcp server repository](https://github.com/atlassian/atlassian-mcp-server), checked 29 december 2026
5. [anthropic: custom connectors and tool approvals](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
6. [atlassian: enterprise-managed authentication](https://support.atlassian.com/security-and-access-policies/docs/configuring-enterprise-managed-authentication/), checked 29 december 2026
7. [atlassian: claude code attachment access](https://developer.atlassian.com/cloud/rovo-mcp/guides/getting-started/), checked 29 december 2026
8. [atlassian: upgrade mcp connections from v1 to v2](https://support.atlassian.com/atlassian-ai-gateway/docs/how-to-upgrade-from-atlassian-mcp-v1-to-atlassian-mcp-v2/), checked 29 december 2026
9. [openai: codex mcp tool allowlists and headers](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
10. [grok build: mcp callbacks, tool approval and environment variables](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
11. [atlassian: open jql from jira filters](https://support.atlassian.com/jira/kb/configure-a-filter-subscription-for-issues-created-in-the-past-week/), checked 29 december 2026
12. [atlassian: run an advanced jira search](https://support.atlassian.com/jira-software-cloud/docs/what-is-advanced-search-in-jira-cloud/), checked 29 december 2026
13. [atlassian: troubleshoot mcp connections and site selection](https://support.atlassian.com/atlassian-ai-gateway/docs/troubleshoot-and-verify-your-setup/), checked 29 december 2026
14. [atlassian: domains, ip rules and token authentication](https://support.atlassian.com/security-and-access-policies/docs/control-atlassian-mcp-server-settings/), checked 29 december 2026
15. [atlassian: personal api token authentication and pre-filled mcp token link](https://support.atlassian.com/atlassian-ai-gateway/docs/configure-authentication-via-api-token/), checked 29 december 2026
16. [atlassian: create scoped tokens and revoke access](https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/), checked 29 december 2026
17. [openai: keeping api credentials private](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety), checked 29 december 2026
18. [genai brief: atlassian mcp rate limits and data center support](https://www.genaibrief.com/tools/atlassian-mcp-server/), checked 29 december 2026
19. [atlassian: service account token expiry and revocation](https://support.atlassian.com/user-management/docs/manage-api-tokens-for-service-accounts/), checked 29 december 2026
20. [atlassian: export jira search results](https://support.atlassian.com/jira-software-cloud/docs/export-search-results), checked 29 december 2026
21. [atlassian: monitor mcp server activity](https://support.atlassian.com/security-and-access-policies/docs/monitor-atlassian-mcp-server-activity/), checked 29 december 2026
22. [anthropic: auto-connect for team and enterprise](https://support.claude.com/en/articles/15537633-auto-connect-your-organization-s-apps-to-claude), checked 29 december 2026
23. [atlassian: current user in jql](https://support.atlassian.com/jira-software-cloud/docs/jql-functions/), checked 29 december 2026
24. [atlassian: rovo connectors for data center](https://www.atlassian.com/migration/rovo-connectors-data-center), checked 29 december 2026
25. [atlassian: review and revoke connected apps](https://support.atlassian.com/atlassian-account/docs/update-your-profile-and-visibility-settings), checked 29 december 2026
26. [atlassian: supported oauth callback domains and patterns](https://support.atlassian.com/security-and-access-policies/docs/available-atlassian-mcp-server-domains/), checked 29 december 2026
27. [dusk: custom mcp servers and browser callbacks](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
28. [atlassian: bitbucket pipeline build minutes and overages](https://support.atlassian.com/bitbucket-cloud/docs/manage-your-plan-and-billing/), checked 29 december 2026
29. [anthropic: claude code mcp headers and scope precedence](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
30. [atlassian: read-only jira users and licenses](https://support.atlassian.com/jira/kb/create-a-read-only-user-in-jira-cloud/), checked 29 december 2026
31. [anthropic: atlassian connector for claude](https://claude.com/marketplace/plugins/atlassian-connector), checked 29 december 2026
32. [atlassian: mcp access controls](https://developer.atlassian.com/cloud/rovo-mcp/), checked 29 december 2026
33. [atlassian: retired sse endpoint](https://support.atlassian.com/rovo/kb/troubleshooting-invalid-token-or-invalid-context-errors-when-connecting-to-the-atlassian-remote-mcp-server/), checked 29 december 2026
34. [atlassian: how the mcp server works](https://support.atlassian.com/atlassian-ai-gateway/docs/use-atlassian-mcp-server/), checked 29 december 2026

## read next

- [**slack mcp setup and client ids by app** find the thread without posting.](https://dusk.bot/mcp/slack)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
