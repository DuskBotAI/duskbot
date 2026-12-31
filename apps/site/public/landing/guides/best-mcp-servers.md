---
title: "Best MCP servers by job and how to limit access"
description: "Pick an MCP server for docs, browser bugs, issues, designs or databases. Compare sign-in, read-only settings and three ways to start without an account."
url: https://dusk.bot/guides/best-mcp-servers
---

# best mcp servers by job

use [context7](https://dusk.bot/mcp/context7) for library docs and [linear](https://dusk.bot/mcp/linear) to read issues. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/best-mcp-servers#how-made)

pick [chrome devtools](https://dusk.bot/mcp/chrome-devtools) to spot failed requests on a broken web page. [2] start with one [mcp server](https://dusk.bot/mcp). give it read access and ask a question whose answer you know. compare the reply with the original source.

## which mcp server fits your job?

find the question you want answered. the last column tells you where to limit access. some servers enforce that limit themselves. others need your app or an admin to do it. in codex, that is the `enabled_tools` list in the server’s entry in `~/.codex/config.toml` [16]

| your job | server | maker | sign-in | how to keep it to reading |
| --- | --- | --- | --- | --- |
| look up a library function [1] | [context7](https://dusk.bot/mcp/context7) | upstash | browser oauth with a choice of teamspace | keep the two core lookup tools. turn off automatic experimental tools. [25] |
| debug a web page in chrome [2] [16] [20] | [chrome devtools](https://dusk.bot/mcp/chrome-devtools) | google | none | google collects usage statistics by default. performance tools may send page urls to google. [20] in codex, allow only `list_pages`, `list_console_messages` and `list_network_requests`. [2] [16] ask it to list pages. open the broken page yourself in the chrome window that starts, then reproduce the bug. [20] `get_network_request` can reveal cookies and save response bodies to disk. [2] |
| read an issue before fixing it [3] | [linear](https://dusk.bot/mcp/linear) | linear | oauth 2.1 with automatic client registration | choose read-only at sign-in or use `https://mcp.linear.app/mcp/readonly` [3] |
| review a pull request [4] | [github](https://dusk.bot/mcp/github) | github | personal access token or oauth through a registered app | use `https://api.githubcopilot.com/mcp/readonly` to remove write tools. [26] |
| answer a question about a design [5] [16] [21] | [figma](https://dusk.bot/mcp/figma) | figma | oauth with your figma account | in codex, allow only `get_metadata` and `get_screenshot` for sizes and appearance. [16] view and collab seats get up to 20 read calls a month on any plan. full and dev seats on paid plans get daily limits. [21] |
| find errors in application logs [6] | [splunk](https://dusk.bot/mcp/splunk) | splunk llc | encrypted mcp token | ask your admin for a role that can only run read tools. [27] |
| ask a project database a question [7] [16] | [supabase](https://dusk.bot/mcp/supabase) | supabase | browser oauth | `read_only=true` runs sql as a read-only postgres user. `project_ref` limits the session to one project. [7] [28] in codex, allow only `execute_sql` for queries. [7] [16] |
| search company notes [8] | [notion](https://dusk.bot/mcp/notion) | notion | oauth or an mcp token | on business or enterprise, ask an owner for a token with read tools only. [29] |
| find a decision in a public channel [9] [22] [23] | [slack](https://dusk.bot/mcp/slack) | slack | workspace oauth through a partner or internal app | give an internal app only the `search:read.public` user scope. [22] a partner app sets its own scopes. revoke any broader token first. your workspace may require admin approval before sign-in. [23] [30] |
| find a microsoft code example [10] | [microsoft learn](https://dusk.bot/mcp/microsoft-learn) | microsoft | none | all three tools search or fetch content. you need no setting. [10] |
| compare files in one folder [11] | [filesystem](https://dusk.bot/mcp/filesystem) | the mcp steering group | your computer account | use `--read-only --confine-roots` with the folder path. [31] |
| search a personal notes vault [12] | [obsidian](https://dusk.bot/mcp/obsidian) | bitbonsai (community) | none | put `--read-only` after the vault path. [32] |

## how we chose these servers

we preferred servers the product maker builds or runs. we looked for clear answers to two questions. what can it change? can you restrict it to reading or one project?

we looked for connection methods that work in claude, claude code, codex and cursor. claude needs its desktop app for local servers. [13] [15] individual products can still limit which apps connect. [33]

we read the makers' docs and repositories on 29 december 2026. we did not run these servers. dusk bot uses mcp servers. we make it.

## three to start with that need no account

**microsoft learn** is our first pick for a public lookup. ask it to find a code example and link the original article. you need neither a microsoft login nor an api key. [34]

**filesystem** makes sense when you keep copying files into chat. it uses your computer's permissions. create an empty folder at `~/mcp-share` and put only the files you want to share there. [35]

with node.js 24 or later, add it to claude code on mac or linux. [31] [13]

```
claude mcp add files -- npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots ~/mcp-share
```

**obsidian** suits a vault you want to search by topic. the community server allows edits and deletions by default. your ai provider may receive note content even with read-only access. [36] [37]

use a copy containing only notes you can share. open a terminal inside that copy. with node.js 22.12.0 or later, add it to codex. [32] [16]

```
codex mcp add obsidian -- npx -y @bitbonsai/mcpvault@latest "$PWD" --read-only
```

see also: [ai agent integration](https://dusk.bot/guides/ai-agent-integration)

## add microsoft learn to the app you use

a remote server receives your search. keep private code and credentials out of the question. use the same address in each app. [10]

**claude on free, pro and max** · open **Connectors**, then **+ Add** and **Add custom connector**. enter `https://learn.microsoft.com/api/mcp` and choose **No sign-in**. free accounts get one custom connector. [14]

**claude on team and enterprise** · an owner adds it under **Organization settings** > **Connectors** > **Add** > **Custom** > **Web**. on enterprise, a member with a custom role that includes **Manage access to Libraries** can add it too. each member then selects **Connect** under **Connectors**. [14]

**claude code** · run these commands from the project folder. the second shows connection status. [13]

```
claude mcp add --transport http microsoft-learn https://learn.microsoft.com/api/mcp
claude mcp list
```

**codex** · add the remote address from your terminal. [16]

```
codex mcp add microsoft-learn --url https://learn.microsoft.com/api/mcp
```

**grok build (cursor)** · put this in a new `.cursor/mcp.json` for one project. if the file exists, add the entry inside `mcpServers`. [17]

```
{
  "mcpServers": {
    "microsoft-learn": {
      "url": "https://learn.microsoft.com/api/mcp"
    }
  }
}
```

## leave payments, sign-in rules and production for later

**payments.** with [stripe](https://dusk.bot/mcp/stripe), you cannot undo voiding a finalized invoice. [38] start in a sandbox and turn on tool approval in your app. set oauth permissions separately for each environment. for persistent access, give an agent api key only the permissions it needs. [24]

**sign-in rules.** [okta](https://dusk.bot/mcp/okta) can change policies and credentials. [19] ask a super admin to grant the app only read scopes. [39] [40]

**production databases.** start with a development project. use production only when you need evidence from it. [7] on supabase, `project_ref` narrows the session. the oauth token can still cover other projects. [28]

## how many mcp servers should you add?

add one at a time. keep it if it saves you a repeated lookup. add another when you can name the missing information.

claude code loads tool names and server instructions into context before you use a tool. it fetches the full definitions later by default. [18] run `/context` to see what takes space. open `/mcp` to disable servers you aren't using. [18]

## when the best mcp server is none

if you have one error message, paste the relevant lines after removing private data. if you already have the design screenshot, attach it. neither job needs ongoing access to the account.

already using `gh` for pull requests? claude code can run it directly. the cli takes less context because it adds no tool listing. [18]

see also: [best claude code mcp servers](https://dusk.bot/guides/best-mcp-servers-for-claude-code)

## questions

### does a temporary chrome profile make browser tools read-only?

no. chrome keeps its mcp profile between runs by default. use `--isolated` for a temporary profile. [41] [42] add `--no-usage-statistics` to stop usage reports and `--no-performance-crux` to stop trace url lookups. [20] use `enabled_tools` in codex to limit actions. [16]

### can a read-only mcp server still expose private data?

yes. with personal oauth, your app can read everything your notion account can read in that workspace. [43] a retrieved document can also contain instructions aimed at your assistant. that's [prompt injection](https://dusk.bot/glossary/prompt-injection). [13]

### why won't the microsoft learn address open in my browser?

the address expects an mcp client. opening it in a browser can return `405 Method Not Allowed`. add it through your app and ask for an article instead. [10]

## sources

1. [context7 lookup tools and supported clients](https://context7.com/docs/resources/all-clients), checked 29 december 2026
2. [chrome devtools mcp tool reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md), checked 29 december 2026
3. [linear mcp server and read-only access](https://linear.app/docs/mcp), checked 29 december 2026
4. [github mcp server configuration and read-only address](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/configure-mcp-servers), checked 29 december 2026
5. [figma mcp tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/), checked 29 december 2026
6. [splunk mcp server access and tool management](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/about-splunk-mcp-server/about-mcp-server-for-splunk-platform), checked 29 december 2026
7. [supabase mcp project limits and read-only queries](https://supabase.com/docs/guides/ai-tools/mcp), checked 29 december 2026
8. [notion mcp connections and tokens](https://developers.notion.com/guides/mcp/get-started-with-mcp), checked 29 december 2026
9. [slack mcp server and search permissions](https://docs.slack.dev/ai/slack-mcp-server/), checked 29 december 2026
10. [microsoft learn mcp server overview](https://learn.microsoft.com/en-us/training/support/mcp), checked 29 december 2026
11. [filesystem reference server repository](https://github.com/modelcontextprotocol/servers/blob/main/src/filesystem/README.md), checked 29 december 2026
12. [bitbonsai community obsidian server repository](https://github.com/bitbonsai/mcpvault), checked 29 december 2026
13. [claude code mcp setup and permissions](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
14. [claude remote custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
15. [local mcp servers in claude desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
16. [codex mcp configuration and tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
17. [grok build mcp configuration and cursor compatibility](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
18. [claude code mcp context costs](https://code.claude.com/docs/en/costs.md), checked 29 december 2026
19. [okta managed mcp server policy and credential changes](https://help.okta.com/mcp/en-us/content/topics/releasenotes/mcpserver/versions/release-mcp-2026-50-1.htm), checked 29 december 2026
20. [chrome devtools mcp browser startup and data collection](https://github.com/ChromeDevTools/chrome-devtools-mcp), checked 29 december 2026
21. [figma mcp plan limits and access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/), checked 29 december 2026
22. [slack public channel search scopes](https://docs.slack.dev/apis/web-api/real-time-search-api/), checked 29 december 2026
23. [slack oauth scopes and token revocation](https://docs.slack.dev/authentication/installing-with-oauth/), checked 29 december 2026
24. [stripe mcp permissions and tool approval](https://docs.stripe.com/mcp), checked 29 december 2026
25. [context7: experimental tool controls](https://context7.com/docs/howto/experimental-tools), checked 29 december 2026
26. [github: read-only toolsets](https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md), checked 29 december 2026
27. [splunk: control access to individual tools](https://www.splunk.com/en_us/blog/artificial-intelligence/splunk-mcp-server-2-0.html), checked 29 december 2026
28. [supabase: project limits and oauth grants](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/mcp-scoped-access.md), checked 29 december 2026
29. [notion: workspace-owned connections](https://developers.notion.com/guides/mcp/tools-search-reference), checked 29 december 2026
30. [slack: app approval](https://docs.slack.dev/ai/slack-mcp-server/connect-to-harnesses/), checked 29 december 2026
31. [model context protocol: read-only mode](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem), checked 29 december 2026
32. [bitbonsai: read-only mode](https://mcpvault.org/install/), checked 29 december 2026
33. [figma: supported mcp clients](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/), checked 29 december 2026
34. [microsoft: learn mcp server authentication](https://github.com/MicrosoftDocs/mcp), checked 29 december 2026
35. [model context protocol: local server permissions](https://modelcontextprotocol.io/docs/develop/connect-local-servers.md), checked 29 december 2026
36. [bitbonsai: default tool access](https://github.com/bitbonsai/mcpvault/blob/main/README.md), checked 29 december 2026
37. [bitbonsai: where note content goes](https://mcpvault.org/features/), checked 29 december 2026
38. [stripe: void an invoice](https://docs.stripe.com/api/invoices/void), checked 29 december 2026
39. [okta: granting oauth scopes](https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/), checked 29 december 2026
40. [okta: read and write scopes for groups](https://help.okta.com/mcp/en-us/content/topics/mcpserver/group-management.htm), checked 29 december 2026
41. [google: chrome profile storage](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/advanced-usage.md), checked 29 december 2026
42. [google: browser launch options](https://developer.chrome.com/docs/devtools/agents/get-started/configuration), checked 29 december 2026
43. [notion: mcp permissions](https://www.notion.com/help/notion-mcp), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**what is mcp, and why would a bot need it?** connect the bot to where the work lives.](https://dusk.bot/guides/what-is-mcp)
- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)
- [**how to connect azure devops mcp and limit write access** read a work item without editing it.](https://dusk.bot/mcp/azure-devops)
- [**how to connect the salesforce dx mcp server to one sandbox** keep production out of your dx tools.](https://dusk.bot/mcp/salesforce-dx)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
