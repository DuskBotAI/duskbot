---
title: "Context7 MCP server setup and free limits"
description: "Connect Context7 MCP to Claude Code, Claude, Codex or Grok Build without an API key. See what it sends and what private repos cost."
url: https://dusk.bot/mcp/context7
---

# how to set up context7 mcp without an api key

upstash runs the official context7 mcp server at `https://mcp.context7.com/mcp/oauth`. [24] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/context7#how-made)

sign in with oauth in your browser and pick a teamspace, without an api key. [25] [5] on free, you get 1,000 api calls a month for public libraries. [26] [2] anonymous lookups have a separate limit. upstash doesn’t publish the number. [23]

## at a glance

| context7 | official |
| --- | --- |
| who makes it [24] | upstash |
| address [1] | `https://mcp.context7.com/mcp/oauth` |
| where it runs [28] | context7 hosts the remote server |
| sign-in [25] | browser oauth with a choice of teamspace |
| what you need [2] | private repositories need pro or enterprise |
| read-only switch [4] | no dedicated switch shown. turn off experimental tools under tools in the dashboard |
| cost [26] | 1,000 free api calls a month when you sign in |

## connect context7

for public docs, choose your personal free teamspace at sign-in. on pro, lookups never stop at the limit. context7 charges $5 per 1,000 calls past 2,000 per seat each month. [2] keep secrets and private code out of lookup questions. [2] [3]

context7 can enable a feedback tool automatically. for lookups only, open the context7 dashboard → **Tools**. turn off **All experimental tools**, individual experiments and **Allow experimental tools by default** if it appears. [4]

prefer to stay signed out? add `https://mcp.context7.com/mcp?experimental=0` as a custom server without credentials. skip the plugins and login steps. quote the address in a terminal. [4] [26]

**claude code**

already connected through claude? open `/mcp` first. the same claude login brings context7 into claude code. [5] [6]

otherwise, type this in claude code

```
/plugin install context7@claude-plugins-official
```

restart claude code. open `/mcp`, select **Context7** and choose **Authenticate** to sign in. [5] [25]

**claude, on the web and in the desktop app**

find **Context7** in the claude directory under **Reference docs**. choose **Add to Claude** and sign in when prompted. [7] [5]

**codex**

run in your terminal

```
codex mcp add context7 --url https://mcp.context7.com/mcp/oauth
```

then start sign-in

```
codex mcp login context7
```

pick a teamspace in your browser and select **Connect**. [9] [25] on a remote terminal, add `--no-browser` to the login command. open the link and paste the full redirect url back into the terminal. [9]

the manual connection skips the plugin’s automatic lookup skill. [8] to allow only the two lookup tools, add `enabled_tools = ["resolve-library-id", "query-docs"]` under `[mcp_servers.context7]` in `~/.codex/config.toml`. [9]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "context7": {
      "url": "https://mcp.context7.com/mcp/oauth"
    }
  }
}
```

open **Customize** and click **context7** when it shows **Needs authentication**. [10] [5] sign in, pick a teamspace and select **Connect**. [25] grok build asks before each tool call by default. expand the arrow beside `query-docs` to inspect the question and library id before sending. [10] [1]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://mcp.context7.com/mcp/oauth
```

press **sign in** when it asks.

look for `resolve-library-id` and `query-docs` in your app. [1] after a signed-in lookup, open your context7 dashboard → **Overview** → **Requests** to see usage. [11]

see also: [playwright](https://dusk.bot/mcp/playwright), [github](https://dusk.bot/mcp/github)

## what it can read and change

neither core tool edits your files. [27] claude’s **Research** can run connector tools without asking again. [22]

|  | read | change |
| --- | --- | --- |
| library search [1] | find matching library ids, source reputation and snippet counts | no |
| docs and examples [1] | look up one topic by library, version and programming language | no |
| private docs [1] [14] | read sources your teamspace has added | no |
| feedback, when enabled [4] | use the docs result to rate its usefulness | send the library id, score, comment, issue type when applicable, optional query and tool name, client name and version, plus account details with oauth or a key |

with `submit-docs-feedback` enabled, context7 asks your app to rate each library after answering. [4]

## a safe first question

paste this into your ai app

```
use context7 query-docs for /vercel/next.js with version 16. what replaces middleware.ts in a project with src/app? return only the new file path and a source link. leave my files alone.
```

expect `src/proxy.ts` beside `src/app`. [13] on context7’s next.js library page, choose **Info**, enter `proxy file location` and select **Show Results**. [12]

if you get `middleware.ts`, look at the version your app sent. [1]

## what does context7 see from my chat?

your app writes a lookup query and sends it with the library name or id. your full conversation and codebase stay with your assistant. the tool instructions tell it to strip secrets. [3]

context7 also receives client and session details, sometimes a conversation id, and your ip for rate limits. [3]

it sends queries to models to rank results. it stores lookup queries without your identity for benchmarking, signed in or not. it excludes enterprise teamspaces from benchmarking. [3]

context7 keeps api logs for 30 days for debugging and analytics. [3]

## what does a private repo cost?

you can look up public library docs while working on private code for free. [2]

to index your own docs, an owner or admin opens **Sources** → **Add Private Source**. every teamspace member can read and refresh them. [14]

pro costs $10 per seat per month. [2] each seat gets 2,000 calls, then $5 per 1,000 more. [2]

private parsing costs $1 per 100 pages on pro and enterprise. each page holds up to 5 kb. unchanged pages cost nothing on refresh. [2]

leave **Generate docs** off to avoid another charge. each run costs $3 up to 1 mb of source, $5 up to 10 mb or $10 above that, plus the pages it writes. [2]

with **Generate docs** on, every refresh with new commits triggers another charge. private github repos can refresh automatically after every push. [14]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| the server connects but never opens sign-in [1] [23] | the plain `/mcp` address accepts anonymous requests. | use `https://mcp.context7.com/mcp/oauth` and start authentication from your app’s mcp settings. |
| an older cursor plugin hits the quota even after you upgrade [18] | older marketplace installs could keep using anonymous access. | update or reinstall the context7 plugin in grok build and sign in when prompted. |
| the example uses an api missing from your installed version [1] [19] | context7 defaults to the latest docs. it can also return the closest available version. | give your app the library id and installed version. ask it to pass the version separately in `query-docs` |
| free lookups stop after 1,000 calls [1] [2] [11] | you reached the monthly allowance. | you get 20 bonus calls each day while blocked. the full allowance resets on the first of the month in utc. |

## when a plain integration is simpler

for one question, use node.js 22.13 or newer. this works without signing in. [15]

```
npx ctx7 docs /vercel/next.js "where does proxy.ts go with src/app?" --tag 16
```

for repeat lookups in one [claude code](https://dusk.bot/guides/claude-code-mcp-servers) project, install the `find-docs` skill and its rule without mcp. setup signs you in and generates a key. [15]

```
npx ctx7 setup --cli --claude --project
```

the key’s lookups count against your plan’s monthly calls, counted per seat on pro. [2] it can read your teamspace’s settings and usage. [16] a key needs **Write access** to change the teamspace. context7 doesn’t say if setup grants it. [15] [16]

in **Settings**, the **Access** column of the **API Keys** card shows if your key is read only or has write access. keep it out of chat and git. revoke it under **Settings** → **API Keys** → **Revoke** → **Revoke API Key**. [16] [17]

## questions

### can i restrict searches to one library?

yes. an owner or admin can open **Policies** → **Library Filters** → **Select Manually**. add `/vercel/next.js` to allow that public library alone. the change affects everyone in the teamspace. [20]

### why did claude code connect without a consent screen?

claude code may already have your signed-in claude.ai connector. [6] the plain `/mcp` address also accepts anonymous requests. [23] run a lookup and watch **Overview** → **Requests** in your context7 teamspace. [11]

on enterprise, your employer may use okta cross-app access. claude code then uses your corporate sign-in and skips individual oauth consent. [21]

## sources

1. [context7: mcp clients and tool parameters](https://context7.com/docs/resources/all-clients), checked 29 december 2026
2. [context7: plans and private parsing charges](https://context7.com/plans), checked 29 december 2026
3. [context7: data privacy and query handling](https://context7.com/docs/security/data-privacy), checked 29 december 2026
4. [context7: experimental tools and feedback](https://context7.com/docs/howto/experimental-tools), checked 29 december 2026
5. [context7: installation and claude plugin](https://context7.com/docs/installation), checked 29 december 2026
6. [anthropic: claude code and claude.ai connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
7. [anthropic: context7 directory listing](https://claude.com/marketplace/plugins/context7-connector), checked 29 december 2026
8. [context7: codex plugin and manual setup](https://context7.com/docs/clients/codex), checked 29 december 2026
9. [openai: codex mcp login and tool restrictions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
10. [grok build: mcp settings and tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
11. [context7: usage dashboard and monthly reset](https://context7.com/docs/howto/usage), checked 29 december 2026
12. [context7: next.js library and search filters](https://context7.com/vercel/next.js), checked 29 december 2026
13. [next.js: proxy file location and migration](https://nextjs.org/docs/app/api-reference/file-conventions/proxy), checked 29 december 2026
14. [context7: adding private sources and member permissions](https://context7.com/docs/howto/private-sources), checked 29 december 2026
15. [context7: cli commands and skills setup](https://context7.com/docs/clients/cli), checked 29 december 2026
16. [context7: api key permissions and revocation](https://context7.com/docs/howto/api-keys), checked 29 december 2026
17. [context7: protecting api keys](https://context7.com/docs/security/best-practices), checked 29 december 2026
18. [upstash: cursor plugin anonymous quota fix](https://github.com/upstash/context7/issues/3406), checked 29 december 2026
19. [upstash: context7 library ids and versions](https://github.com/upstash/context7), checked 29 december 2026
20. [context7: teamspace library filters](https://context7.com/docs/howto/policies), checked 29 december 2026
21. [context7: enterprise-managed authorization with okta](https://context7.com/docs/enterprise/enterprise-managed-auth/okta), checked 29 december 2026
22. [anthropic: connector permissions during research](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
23. [upstash: anonymous endpoint and oauth behavior](https://github.com/upstash/context7/issues/3385), checked 29 december 2026
24. [upstash: context7 mcp announcement](https://upstash.com/blog/context7-mcp), checked 29 december 2026
25. [context7: oauth sign-in](https://context7.com/docs/howto/oauth), checked 29 december 2026
26. [upstash: hosted mcp allowance](https://github.com/upstash/context7/blob/master/packages/mcp/README.md), checked 29 december 2026
27. [upstash: mcp tool permissions](https://raw.githubusercontent.com/upstash/context7/master/packages/mcp/src/index.ts), checked 29 december 2026
28. [context7: hosted mcp server](https://context7.com/docs/clients/claude-code), checked 29 december 2026

## read next

- [**how much does google antigravity cost?** what happens when your quota runs out.](https://dusk.bot/ai-plans/antigravity)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
