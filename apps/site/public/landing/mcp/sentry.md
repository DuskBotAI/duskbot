---
title: "Sentry MCP server setup, project URLs and Seer costs"
description: "Connect Sentry MCP to Claude Code, Claude, Codex or Grok Build. Limit access to one project, avoid Seer charges and use stdio for self-hosted Sentry."
url: https://dusk.bot/mcp/sentry
---

# how to connect sentry mcp to one project

sentry runs its official mcp server at `https://mcp.sentry.dev/mcp`. [1] sign in to sentry with oauth in your browser. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/sentry#how-made)

the first approval screen selects every permission. [24] that can let your app resolve issues and permanently delete dashboards. [2] [3] to investigate a crash, choose one project and keep only **Inspect Issues & Events**. [5]

## at a glance

| sentry | official |
| --- | --- |
| who makes it [37] | sentry |
| address [1] | `https://mcp.sentry.dev/mcp` |
| where it runs [38] | sentry hosts the server in the cloud |
| sign-in [1] | oauth with your sentry account on the first connection |
| what you need [39] | access to the sentry organization and project you want to inspect |
| read-only switch [5] | keep only inspect issues & events selected at sign-in |
| cost [36] | optional seer analysis uses credit. paid sentry plans include $5 each billing cycle |

## connect sentry

self-hosting sentry? skip the hosted addresses and use the stdio instructions below. [17]

in sentry, open **Settings** → **Projects** and select your project. [5] for `acme.sentry.io/projects/checkout/` the organization slug is `acme` and the project slug is `checkout`. ignore the numeric `project` query parameter. [6]

replace the base address in your app’s setup before connecting. [1]

- one project: `https://mcp.sentry.dev/mcp/YOUR_ORG/YOUR_PROJECT`
- one organization: `https://mcp.sentry.dev/mcp/YOUR_ORG`

use your slugs in place of the capitals. a distributed trace can still show spans from other projects you can access. [4]

at sign-in, clear every box except **Inspect Issues & Events**, then click **Approve**. this also leaves seer off. [2] [24]

**claude code**

run this in a terminal

```
claude mcp add --transport http sentry https://mcp.sentry.dev/mcp
```

then open claude code, type `/mcp`, pick **sentry** and sign in.

using a claude.ai login? open `/mcp` and turn off any broader sentry connector for this project. [7]

**claude, on the web and in the desktop app**

if the connectors page already lists sentry and its tools cover your job, connect it there. for this exact address, press **+ add**, then **add custom connector**, and paste it.

server address

```
https://mcp.sentry.dev/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

the directory’s **Sentry** connector uses the base address. [8] for one project, choose **+ Add** → **Add custom connector** and paste the longer address. [9]

**codex**

replace both slugs and run in your terminal

```
codex mcp add sentry --url https://mcp.sentry.dev/mcp/YOUR_ORG/YOUR_PROJECT
```

run unless you already signed in

```
codex mcp login sentry
```

approve in your browser with only **Inspect Issues & Events** selected. [5] [28]

run `codex mcp get sentry` and look for `enabled: true` plus both slugs. [5]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "sentry": {
      "url": "https://mcp.sentry.dev/mcp"
    }
  }
}
```

keep the project address in `.cursor/mcp.json` to use it only in this codebase. the file under `~/.cursor/mcp.json` applies across projects. [10]

**dusk bot, which we make**

open **Connect apps** → **MCP servers** and paste your project address. [35]

replace both slugs before pasting

```
https://mcp.sentry.dev/mcp/YOUR_ORG/YOUR_PROJECT
```

at sentry’s oauth prompt, keep only **Inspect Issues & Events** selected. [1] [5]

ask your app to run sentry’s `whoami` and return only `sessionConstraints`. for a project connection, look for both `organizationSlug` and `projectSlug`. a `null` result means the connection has no url restrictions. [11]

see also: [chrome devtools](https://dusk.bot/mcp/chrome-devtools)

## what it can read and change

**Inspect Issues & Events** gives you read-only access. seer analysis needs a separate permission. other actions depend on your sentry permissions. [2] [4]

claude’s **Allow always** lets a tool run again without asking. grok build asks before each tool call by default. [9] [10]

|  | read | change |
| --- | --- | --- |
| issues [2] [12] [30] | read the latest stack trace, suspect commit and event details | with **Triage Issues**, assign or resolve an issue or post a note the whole team sees. no mcp tool deletes the note |
| traces and replays [2] [4] | follow spans across services and inspect a session replay | no |
| projects, teams and dsns [2] [19] [25] | find projects, teams and dsns | create or change them with **Manage Projects & Teams**. a project connection hides `create_project` |
| dashboards [2] [3] [13] | read widget queries, filters and layout | create, edit or permanently delete a dashboard and its widgets |
| alerts and monitors [2] [25] [26] [31] [32] [33] | inspect alert rules and cron, uptime and metric monitors | create or edit rules and monitors. deleting a rule permanently removes its notifications for every connected project and monitor. sentry keeps the monitors. separate tools permanently delete uptime monitors, metric monitors or individual cron environments |
| snapshots [2] [25] | view snapshots and their images | with **Approve Snapshots**, approve changes so the status check passes |
| seer [12] [14] | with **Seer** access, see an existing root cause and suggested fix. inspect alone hides the analysis | start a new analysis with **Seer** access. no mcp tool can cancel it |

see also: [sentry](https://dusk.bot/integrations/sentry)

## a safe first question

paste this into your ai app

```
which unresolved issue did sentry see most recently in this project over the past 24 hours? search all environments. return only its short id, title and last seen time. skip seer and make no changes.
```

open **Issues** → **Feed**, select the same project and last 24 hours, then filter by `is:unresolved`. sort by **Last Seen**. [20] [27]

compare the first row. if it differs, clear any environment filter and refresh.

## when does seer spend credit?

reading a stack trace needs no seer run. granting **Seer** to read an old analysis also lets `analyze_issue_with_seer` start a paid run. it does that when no analysis exists or the last run failed. [12] [14]

seer charges per action. you can use it on a paid plan or trial. paid plans include $5 in credit each billing cycle. [16] [36]

in the billing overview, open the seer credit section. set a daily usage limit. with auto-reload on, sentry buys more credit when your balance reaches $5 or less. [15]

## how do i connect self-hosted sentry over stdio?

use the sentry cli. local connections normally include write tools and omit seer on self-hosted instances. [17] [19]

for oauth on sentry 26.1.0 or later, open **Settings** → **Developer Settings** → **Applications** → **Create New Application**. choose **Public**. enter a name and any redirect url, such as `https://example.com/callback` then save and copy the **Client ID**. [18]

replace the client id and host, then run these commands in your terminal. [17] [18]

```
npm install -g sentry
SENTRY_CLIENT_ID=YOUR_CLIENT_ID sentry auth login --url https://sentry.example.com
```

choose your app below. replace the host and both slugs. each setup limits tools to reads and switches off server telemetry. [17] [19]

**codex** [28]

```
codex mcp add sentry --env SENTRY_HOST=sentry.example.com --env SENTRY_CLI_NO_TELEMETRY=1 -- sentry mcp YOUR_ORG/YOUR_PROJECT --access=inspect
```

**claude code** [7]

```
claude mcp add --env SENTRY_HOST=sentry.example.com --env SENTRY_CLI_NO_TELEMETRY=1 --transport stdio sentry -- sentry mcp YOUR_ORG/YOUR_PROJECT --access=inspect
```

**grok build** uses `.cursor/mcp.json` in your project. [10]

**claude desktop** uses these files. [34]

- macos: `~/Library/Application Support/Claude/claude_desktop_config.json`
- windows: `%APPDATA%\Claude\claude_desktop_config.json`

add the `sentry` entry under `mcpServers` in your app’s file.

```
{
  "mcpServers": {
    "sentry": {
      "command": "sentry",
      "args": ["mcp", "YOUR_ORG/YOUR_PROJECT", "--access=inspect"],
      "env": {
        "SENTRY_HOST": "sentry.example.com",
        "SENTRY_CLI_NO_TELEMETRY": "1"
      }
    }
  }
}
```

restart claude desktop. [34] open **Settings** → **Desktop app** → **Manage** next to **Extensions**. look under **Local MCP servers** for the connection status. [29]

use [claude desktop’s local server settings](https://dusk.bot/guides/claude-desktop-mcp-servers) for this setup. claude on the web can’t reach your local stdio server because its connectors run from anthropic’s cloud. [9] [29]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| `find_projects` disappears after sign-in [1] [19] | the project address hides the project picker. | ask about the project directly. if you need to compare projects, reconnect with the organization address. |
| claude code says `MCP server sentry already exists in local config` [7] | you already added a server with that name at the same scope. | open `/mcp` and inspect the existing connection before adding another. |
| sentry returns `Rate Limited` [17] | parallel tool calls can exhaust sentry’s api allowance. | wait until the time in the message. ask your app to fetch one issue at a time. |
| self-hosted sign-in fails even with `SENTRY_HOST` set [18] | the cli requires the host in the login command before it trusts that server. | include `--url` with your instance’s full https address when you sign in. |
| the local server connects but ai search tools are missing [12] [17] | natural language search needs a model provider on the local server. | give your app one issue url and ask for `get_issue_details`. that lookup works without a search provider. |

see also: [sentry status](https://dusk.bot/status/sentry)

## when a plain integration is simpler

for one exception, open the event in sentry and find **Stack Trace**. copy the failing line and nearby frames into chat. leave out request headers, cookies and customer details. [21]

## questions

### why does sentry still ask for write permissions after i choose inspect?

sentry’s hosted server requests the same api permissions for every connection. the mcp permission screen controls which tools your app gets. the server keeps the broader credential. [4]

### what if my self-hosted version predates 26.1.0?

create a personal token under **Account Settings** → **Developer Settings** → **Personal Tokens**. [18] [22] for reads, choose `org:read`, `project:read`, `team:read` and `event:read` only. [19]

pass it through `SENTRY_AUTH_TOKEN` in the local server’s environment. it acts as you and overrides the saved login. [17] [22] keep it out of chat and git. revoke it under **Personal Tokens**. [22]

### do i need to install sentry’s mcp monitoring sdk?

no. mcp monitoring records calls and failures in servers you build. to investigate errors your project already reports, connect to sentry’s hosted server. [23] [1]

## sources

1. [sentry: mcp server setup and project urls](https://mcp.sentry.dev/), checked 29 december 2026
2. [sentry: mcp access groups and permission names](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/access.ts), checked 29 december 2026
3. [sentry: dashboard deletion and recovery](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/delete-dashboard.ts), checked 29 december 2026
4. [sentry: oauth permissions and trace constraints](https://raw.githubusercontent.com/getsentry/toolkit/main/docs/operations/security.md), checked 29 december 2026
5. [sentry: connect one project to codex](https://sentry.io/cookbook/telemetry-gardener-codex/), checked 29 december 2026
6. [sentry: finding organization and project slugs](https://docs.sentry.io/platforms/dotnet/guides/blazor-webassembly/configuration/msbuild/), checked 29 december 2026
7. [anthropic: sentry setup and claude.ai connectors in claude code](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [anthropic: sentry connector and server url](https://claude.com/marketplace/plugins/sentry-connector), checked 29 december 2026
9. [anthropic: custom connectors and tool approval](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
10. [grok build: project settings and mcp approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
11. [sentry: whoami and session constraints](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/whoami.ts), checked 29 december 2026
12. [sentry: issue details and stack traces](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/get-issue-details.ts), checked 29 december 2026
13. [sentry: dashboard details tool](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/get-dashboard-details.ts), checked 29 december 2026
14. [sentry: when the seer tool starts an analysis](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/analyze-issue-with-seer.ts), checked 29 december 2026
15. [sentry: seer billing and daily usage limits](https://docs.sentry.io/pricing/quotas/manage-seer-budget/), checked 29 december 2026
16. [sentry: seer pricing and trial access](https://sentry.io/product/seer/), checked 29 december 2026
17. [sentry: stdio setup, search providers and rate limits](https://github.com/getsentry/toolkit), checked 29 december 2026
18. [sentry: self-hosted cli login and oauth requirements](https://cli.sentry.dev/self-hosted/), checked 29 december 2026
19. [sentry: local access, token scopes and telemetry](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/README.md), checked 29 december 2026
20. [sentry: issues feed, filters and sorting](https://docs.sentry.io/product/issues/), checked 29 december 2026
21. [sentry: event details and stack trace](https://docs.sentry.io/product/issues/issue-details/), checked 29 december 2026
22. [sentry: personal tokens and revocation](https://docs.sentry.io/account/auth-tokens/), checked 29 december 2026
23. [sentry: mcp monitoring](https://docs.sentry.io/product/mcp-servers/), checked 29 december 2026
24. [sentry: oauth approval screen and remembered permissions](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-cloudflare/src/server/lib/approval-dialog.ts), checked 29 december 2026
25. [sentry: mcp tool catalog](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/index.ts), checked 29 december 2026
26. [sentry: alert rule deletion](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/delete-alert-rule.ts), checked 29 december 2026
27. [sentry: issue search filters and last seen order](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/search-issues.ts), checked 29 december 2026
28. [openai: codex stdio setup and oauth login](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
29. [anthropic: local mcp servers in claude desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
30. [sentry: team-visible issue notes](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/add-issue-note.ts), checked 29 december 2026
31. [sentry: cron monitor environment deletion](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/delete-monitor-environment.ts), checked 29 december 2026
32. [sentry: metric monitor deletion](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/delete-metric-monitor.ts), checked 29 december 2026
33. [sentry: uptime monitor deletion](https://raw.githubusercontent.com/getsentry/toolkit/main/packages/mcp-core/src/tools/catalog/delete-uptime-monitor.ts), checked 29 december 2026
34. [model context protocol: claude desktop configuration files](https://modelcontextprotocol.io/docs/develop/connect-local-servers), checked 29 december 2026
35. [dusk: files and apps](https://dusk.bot/docs/files-and-apps), checked 29 december 2026
36. [sentry: seer availability and credit](https://docs.sentry.io/product/ai-in-sentry/seer/), checked 29 december 2026
37. [sentry: why we built the mcp server](https://blog.sentry.io/yes-sentry-has-an-mcp-server-and-its-pretty-good/), checked 29 december 2026
38. [sentry: connect claude code](https://sentry.io/cookbook/debug-with-sentry-mcp-claude-code/), checked 29 december 2026
39. [sentry: organization and project access](https://raw.githubusercontent.com/getsentry/toolkit/main/docs/testing/remote.md), checked 29 december 2026

## read next

- [**how to connect github mcp to one repo** review the diff without a merge button.](https://dusk.bot/mcp/github)
- [**how to set up playwright mcp without saving logins** choose which logins the browser keeps.](https://dusk.bot/mcp/playwright)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
