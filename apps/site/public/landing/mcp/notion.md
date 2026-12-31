---
title: "Notion MCP server setup and page permissions"
description: "Connect Notion MCP to Claude, Claude Code, Codex or Grok Build. See which pages your app can edit and how to allow only read tools."
url: https://dusk.bot/mcp/notion
---

# how to connect notion mcp and limit what it can edit

notion hosts its official mcp server at `https://mcp.notion.com/mcp`. [1] sign in to notion with oauth in your browser and choose a workspace. [21] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/notion#how-made)

your app gets your full permissions there, including access to private pages. [2] [13] wherever your permissions allow, it can edit pages and delete whole databases, rows included. [4] [5]

## at a glance

| notion | official |
| --- | --- |
| who makes it [14] | notion |
| address [1] | `https://mcp.notion.com/mcp` |
| where it runs [1] | notion hosts and maintains the server |
| sign-in [21] | oauth 2.0 with pkce |
| what you need [1] | workspace membership. guests cannot connect |
| read-only switch [3] | on business or enterprise, ask a workspace owner to select only read tools for an mcp token |
| cost [1] | available on every notion plan |

## connect notion

**need one page only?** skip sign-in and export that page. [17] personal oauth gives your app everything you can access in that workspace. [2]

**need read-only tools?** on business or enterprise, ask a workspace owner to open **Developer portal** → **New MCP token**. select only `notion-search` and `notion-fetch`. [1] [3]

notion doesn’t say which pages an mcp token can reach. ask the owner to verify page access before sharing it. [1] [3]

anyone with the token can use its permissions. keep it out of chat and git. if it leaks, ask the owner to revoke it immediately and review recent page changes. notion doesn’t publish revocation steps for mcp tokens. contact notion support for help. [1] [16]

**workspace token setup for codex.** other apps that accept bearer headers can send the same token without browser sign-in. [1] in zsh, run `read -rs NOTION_MCP_TOKEN` then paste the token and press enter. the terminal hides your input. [20]

run both lines below, then start codex in the same shell. skip the oauth setup below. [1] [19]

```
export NOTION_MCP_TOKEN
codex mcp add notion --url https://mcp.notion.com/mcp --bearer-token-env-var NOTION_MCP_TOKEN
```

**in each new terminal**, repeat only the `read` and `export` lines before starting codex. [19] [20] if notion won’t connect, don’t run `codex mcp login notion` to fix it. without `NOTION_MCP_TOKEN`, codex can use saved oauth credentials with your full notion permissions. [8] [2]

**using personal oauth in codex?** for a read-only start, put this in `~/.codex/config.toml` instead of running the add command. codex allows only workspace identification and sidebar listings. [3] [8] both tools still use your full notion permissions. [2]

```
[mcp_servers.notion]
url = "https://mcp.notion.com/mcp"
enabled_tools = ["notion-get-self", "notion-list-pages"]
```

then run `codex mcp login notion` [1]

**claude code**

run this in a terminal

```
claude mcp add --transport http notion https://mcp.notion.com/mcp
```

then open claude code, type `/mcp`, pick **notion** and sign in.

using a claude.ai subscription login? look for notion in `/mcp` first. adding the same address locally hides the claude.ai connector. [10]

**claude, on the web and in the desktop app**

if the connectors page already lists notion and its tools cover your job, connect it there. for this exact address, press **+ add**, then **add custom connector**, and paste it.

server address

```
https://mcp.notion.com/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

the **Notion** listing in claude’s marketplace uses the same server. choose **Add to Claude** to skip custom setup. [11]

**codex**

run this in a terminal

```
codex mcp add notion --url https://mcp.notion.com/mcp
```

codex opens the sign-in by itself. if it doesn't, or to sign in again, run `codex mcp login notion`.

to read page content too, add `"notion-search", "notion-fetch", "search", "fetch"` to `enabled_tools` to cover both spellings. [3] [8] use `/mcp` to see which names codex lists. [19]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "notion": {
      "url": "https://mcp.notion.com/mcp"
    }
  }
}
```

after saving, open **Customize** in the sidebar, enable **Notion** and sign in. [1] grok build asks before tool calls by default. before approving `notion-move-pages`, expand the arrow to inspect the new parent, which can change who sees the page. [12] [4]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://mcp.notion.com/mcp
```

press **sign in** when it asks.

**personal oauth** · ask “which workspace does `notion-get-self` report? return only the workspace name.” if it’s the wrong one, disconnect and sign in again. [3] [1]

**workspace token** · skip the workspace and favorites questions. ask “use `notion-search` to find a page titled ‘project brief’. return one title and link only.” use a title you know and compare it with **Search** in notion’s sidebar. [3] [13]

see also: [linear](https://dusk.bot/mcp/linear), [google drive](https://dusk.bot/mcp/google-drive), [postgres](https://dusk.bot/mcp/postgres)

## what it can read and change

connecting alone doesn’t import your chats. [18] your app controls approval prompts. claude’s **Research** can run tools without asking again, so turn off write tools under **Search and tools** first. [9]

|  | read | change |
| --- | --- | --- |
| pages [3] [4] | find a page and read its text | create, edit, move or delete pages |
| databases [5] | read rows from a saved view on any plan | change properties, add views or delete the database and its rows |
| comments [6] | read inline threads and resolved discussions | reply to a thread. on business or enterprise, edit or delete your own comments |
| page history [6] | see who changed what on pages you can edit, as far back as your plan keeps history | restore an earlier version, undoing later edits by everyone |

page and database deletions require `user_confirmed: true`. apps that honor the destructive tool label ask first. [4] [5]

open **Trash** in notion’s sidebar to restore a page or database. pages stay there for 30 days by default. [6] [22]

## a safe first question

paste this into your ai app

```
what’s the first item in my notion sidebar favorites? request one result only. give me its title and link without opening it. make no changes.
```

with personal oauth, compare the result with the first entry under **Favorites**. [3] [13]

if the section is missing, star a page in notion and ask again. [13] workspace tokens can’t list favorites. use the page-title search above instead. [3]

## can the older local server limit access to a few pages?

yes, but notion no longer actively maintains or supports `@notionhq/notion-mcp-server`. [14]

if you already run it, open its internal connection in the developer portal. under **Configuration**, keep only **Read content**. choose **Content access** → **Edit access** and select individual pages. sharing a parent includes every child page. [14] [15]

anyone with the token can act as that connection. keep it out of chat and git. if it leaks, open **Settings** → **Connections** → **Develop or manage connections**. select the connection and choose **Refresh**. [16]

## can a notion search reach slack?

on business or enterprise with notion ai, `notion-connector-search` can find [slack](https://dusk.bot/mcp/slack) threads through your existing connection. `notion-fetch` can send the whole thread to your ai app. [2] [3]

a thread can hide instructions to copy private notes elsewhere. that’s [prompt injection](https://dusk.bot/glossary/prompt-injection). review the destination and text before approving a write. [7]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| notion refuses to connect your guest account [1] | only workspace members can connect. | switch to a workspace where you’re a member or ask an owner about membership. |
| **Disabled by admin** beside your app [2] | your enterprise workspace allows only approved clients. | ask an owner to approve your app under **Settings** → **Notion MCP** → **Manage workspace clients** → **Approved MCP clients** → **Add approved MCP client**. |
| a new project brief is missing from the teamspace [4] [13] | without a parent, `notion-create-pages` creates a private page. | look under **Private** before creating another copy. confirm who can see the destination before moving it. |
| a database query returns `usage_limit_reached` [5] | your workspace used its shared hourly allowance for sql and row queries. business and enterprise with notion ai have unlimited queries. | ask for a saved view or wait the number of seconds in `retry_after_seconds` |

see also: [notion status](https://dusk.bot/status/notion)

## when a plain integration is simpler

for a rewrite of one meeting recap, open **•••** → **Export** → **Markdown & CSV**. leave **Include subpages** off. unzip the download and paste only the paragraphs you need. [17]

## questions

### why did claude connect without a notion consent screen?

on business or enterprise, an admin can enable auto-connect for claude. it skips individual approval. your usual notion permissions still apply. [2]

### does the old `/sse` address still work?

notion plans to retire it on 23 february 2027. switch to streamable http and use `https://mcp.notion.com/mcp` before then. sign in again if prompted. [1]

## sources

1. [notion: connect to notion mcp](https://developers.notion.com/guides/mcp/get-started-with-mcp), checked 29 december 2026
2. [notion: permissions, connected sources and admin controls](https://www.notion.com/help/notion-mcp), checked 29 december 2026
3. [notion: search, sidebar listings and tool access](https://developers.notion.com/guides/mcp/tools-search-reference), checked 29 december 2026
4. [notion: create, move and delete pages](https://developers.notion.com/guides/mcp/tools-pages-reference), checked 29 december 2026
5. [notion: database tools, query limits and deletion](https://developers.notion.com/guides/mcp/tools-databases-reference), checked 29 december 2026
6. [notion: comments, page history and recovery](https://developers.notion.com/guides/mcp/tools-comments-reference), checked 29 december 2026
7. [notion: mcp security and prompt injection](https://developers.notion.com/guides/mcp/mcp-security-best-practices), checked 29 december 2026
8. [openai: codex mcp configuration and tool limits](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
9. [anthropic: custom connectors and research permissions](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
10. [anthropic: claude code and claude.ai connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
11. [anthropic: notion plugin in claude marketplace](https://claude.com/marketplace/plugins/notion-connector), checked 29 december 2026
12. [grok build: mcp tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
13. [notion: sidebar favorites and private pages](https://www.notion.com/help/intro-to-workspaces), checked 29 december 2026
14. [notion: local mcp server and integration capabilities](https://github.com/makenotion/notion-mcp-server), checked 29 december 2026
15. [notion: internal connections and inherited page access](https://developers.notion.com/guides/connections-and-tokens/internal-connections), checked 29 december 2026
16. [notion: protect and replace api credentials](https://developers.notion.com/guides/authorization/credential-security), checked 29 december 2026
17. [notion: export a page as markdown](https://www.notion.com/help/export-your-content), checked 29 december 2026
18. [notion: mcp overview and personal memories](https://developers.notion.com/guides/mcp/overview), checked 29 december 2026
19. [openai: codex cli bearer tokens and /mcp](https://developers.openai.com/codex/cli/slash-commands), checked 29 december 2026
20. [zsh: hidden terminal input and environment variables](https://zsh.sourceforge.io/Doc/Release/Shell-Builtin-Commands.html), checked 29 december 2026
21. [notion: mcp client authentication](https://developers.notion.com/guides/mcp/build-mcp-client), checked 29 december 2026
22. [notion: delete and restore content](https://www.notion.com/help/duplicate-delete-and-restore-content), checked 29 december 2026

## read next

- [**how do i connect claude to notion?** a page link doesn’t limit access.](https://dusk.bot/integrations/notion)
- [**how to connect obsidian mcp to one folder** let ai read one folder of notes.](https://dusk.bot/mcp/obsidian)
- [**how to connect supabase mcp to one project** read the schema without changing it.](https://dusk.bot/mcp/supabase)
- [**can i use dusk bot for free as a student?** quiz me on my notes, one question at a time.](https://dusk.bot/for/students)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
