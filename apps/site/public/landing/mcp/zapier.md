---
title: "Zapier MCP server setup, task costs and permissions"
description: "Connect Zapier MCP to Claude, Claude Code, Codex or Grok Build. Find the shared URL, count tasks per call and restrict Gmail to starred mail."
url: https://dusk.bot/mcp/zapier
---

# how to connect zapier mcp and limit what it can do

zapier’s official mcp server uses `https://mcp.zapier.com/api/v1/connect` across all apps. [2] sign in with oauth, or use a connection token for unlisted apps. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/zapier#how-made)

a successful standard call costs 0 tasks until noon et on january 5, 2027, then 1. [24] [25] mcp shares your task allowance with zaps. [1] until then, free and trial accounts get up to 250 calls per day. [26]

## at a glance

| zapier | official |
| --- | --- |
| who makes it [20] | zapier |
| address [2] | `https://mcp.zapier.com/api/v1/connect` |
| where it runs [27] | in zapier’s cloud |
| sign-in [2] | oauth in your app or a connection token |
| what you need [28] | a zapier account and an app that supports streamable http |
| read-only switch [18] | choose managed mode and keep only read actions |
| cost [24] | 0 tasks per successful standard call during the offer |

see also: [zapier pricing](https://dusk.bot/ai-plans/zapier)

## connect zapier

the default **Agentic mode** enables actions for your connected apps. without connections, you start with no app actions. your ai can add actions, send or trash mail and delete workflows or skills. [3] [7]

on some servers it can also write and run custom code against your apps. [3] session approval can let later writes run without asking. [4]

for read-only access, limit your server first. if oauth creates it, pause after sign-in. [2] in claude and claude code, copy the setup prompt to continue, but don’t paste it. [11] [12] onboarding can enable apps and read across them for a live summary. [4]

1. at [zapier mcp](https://mcp.zapier.com), open your server → **Settings** → **Managed mode** → **Save changes**. only the owner can switch modes. this affects every connected client. [5]
2. remove writes under **Apps**. switching modes keeps existing actions. [5] [9]
3. keep only gmail’s **Find Email** for this example. use **+ Add tool** if needed. **Find or Send Email** can send when nothing matches. [19] [7]
4. to restrict searches, open **⋮** beside **Find Email** → **Configure**. set a fixed search query of `is:starred` and click **Save**. [6] [8]

**claude code**

run this in a terminal

```
claude mcp add --transport http zapier https://mcp.zapier.com/api/v1/connect
```

then open claude code, type `/mcp`, pick **zapier** and sign in.

the command adds zapier only to this project. add `--scope user` before `zapier` for every project. [13] on claude team or enterprise, an owner may need to approve the server first. [12] with a claude.ai login, look for zapier in `/mcp` before adding it again. [13] after a direct install, restart claude code and choose **Authenticate**, then **Copy prompt** → **Continue** → **Allow** after reviewing access. [12]

**claude, on the web and in the desktop app**

on claude team and enterprise, an owner or primary owner enables zapier in **Organization settings** → **Connectors**. zapier’s rollout requires a zapier team or enterprise account with each member added. members still sign in individually. [10]

owners, connect your own account first. open **Tools** → **Tool permission restrictions**. on zapier team, set each tool under **Write/delete tools** to **Ask** or **Block** for the whole organization. on zapier enterprise, you can use zapier’s app access policies instead. [10]

on web or desktop, open **Customize** → **Connectors** → **Zapier** → **Connect**. sign in, choose **Copy prompt** → **Continue**, review the account and click **Allow**. [10] [11]

**codex**

run this in a terminal

```
codex mcp add zapier --url https://mcp.zapier.com/api/v1/connect
```

codex opens the sign-in by itself. if it doesn't, or to sign in again, run `codex mcp login zapier`.

skip the login command if adding zapier opened your browser. confirm `zapier` appears in the `/mcp` list after sign-in. [14]

**cursor (now grok build)**

the plugin adds four skills, including onboarding, and a rule for every zapier interaction. [15] if your team already enabled it, skip installation. [16]

run in grok build

```
/add-plugin zapier
```

or open **Customize**, find **Zapier** in the marketplace and click **Install**. use this route if your team chose **Default Off**. [23] [16]

open a new **Agent** chat and ask which zapier actions you have enabled. sign in when prompted. [15] [16]

**dusk bot, which we make**

use the token route below to keep the limits from steps 1–4. [2] if you use **Connect apps** → **Zapier** instead, give each bot read-only access there. the docs don’t say which mcp server the built-in connection uses. [22]

no server yet? at [zapier mcp](https://mcp.zapier.com), click **Add MCP server** → **Other**, then follow steps 1–4 above. [17]

on that server, open **Settings** → **API token** → **Generate token**. copy the token and keep it out of chat and git. [17]

open **Connect apps** → **MCP servers** → **Add server**. enter `https://mcp.zapier.com/api/v1/connect` and add the header `Authorization: Bearer YOUR_CONNECTION_TOKEN` with your token. [22] [17]

refresh your tool list. look for your first gmail search in the server’s **History** tab. [5] [1]

see also: [no-code ai agent builders](https://dusk.bot/guides/no-code-ai-agent-builder)

## what it can read and change

managed mode limits your ai to the actions you choose. only agentic mode supports server skills and building zaps. [3]

|  | read | change |
| --- | --- | --- |
| gmail [7] [18] | find a message | send, forward, archive or trash a message, or change labels |
| google sheets [18] | find a row | add rows or update data |
| zaps [3] | review runs | publish, disable or delete a workflow |
| skills [3] | read saved instructions | create, edit or delete a skill |

testing a zap draft can send real mail. address it to yourself. published zaps keep running after chat closes. [4]

## a safe first question

paste this into your ai app

```
what’s the subject of my newest starred email? search gmail once through zapier using is:starred and return only the subject or “no match”. change nothing.
```

compare the newest message in gmail → **Starred**. wrong subject? review the account under **Apps** → **Find Email** → **⋮** → **Configure**. [8] [6]

## will my other ai app get the same tools?

oauth puts new clients on your default server. open **Clients** to see which apps share its actions and mode. [2] [21]

a connection token belongs to one server. the base url stays the same. [2]

anyone with the token can run your tools as you. zapier shows it once. save it in a secret manager, away from chat and git. **Settings** → **API token** → **Rotate token** revokes it immediately. [2] [17]

## how many tasks does one prompt use?

a gmail search and a [slack](https://dusk.bot/mcp/slack) post take two calls. at the january rate, that’s 2 tasks if both succeed. a batch of rows in one call counts once. [1] [25]

failed calls and tool listings cost 0. ai by zapier keeps its own rate, even during the offer. zap runs count separately. [1]

when you exhaust your allowance, pay-per-task billing charges for extra tasks up to a cap. without it, calls stop until your billing cycle resets or you upgrade. [1]

owners, admins and super admins can see mcp totals under **Billing** → **Usage Insights**. **History** lists calls without task counts. [1]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| calls stop after 250 in a day [7] | until noon et on january 5, 2027, the free and trial cap covers the whole account. | retry after midnight utc. |
| calls fail with a task-limit error [1] | your account has used up its available tasks. | wait for the billing reset, upgrade or enable pay-per-task billing if available. keep your existing connection. |
| grok build sign-in loops [16] | some older versions have an oauth bug. | update grok build and sign in again. |
| removed tools still appear [5] [9] [13] [14] | your app may have cached the old list. | restart claude desktop or reload the grok build window. in claude code, open `/mcp` → `zapier` → **Reconnect**. in the chatgpt desktop app (codex), open **Settings** → **MCP servers** and select **Restart**. in the codex ide extension, open the gear menu → **MCP servers** → **Restart extension**. in other apps, restart the app first. if tools still look stale and you use oauth, remove the app under **Clients**, then sign in to zapier again from that app. with a token, compare the server url with **Settings**. |
| one app shows a warning icon [9] | its connection may have expired. | in **Apps**, open the app’s menu → **Update authentication**. |

see also: [zapier status](https://dusk.bot/status/zapier)

## when a plain integration is simpler

need one subject line? search [gmail](https://dusk.bot/mcp/gmail) for `is:starred` and copy it from the results. [8]

## questions

### can it explain a classic zap?

not directly. import the classic zap first, then give your ai the new, disabled copy. the original stays unchanged. your ai can also do the import, but only in agentic mode. on enterprise, see the next question. [20] [3]

### why can’t i build zaps on enterprise?

an account owner or super admin must enable **Next Gen Zaps** under **Admin Center** → **Beta features**. individual app actions don’t need this. [4]

## sources

1. [zapier: how mcp tasks count](https://docs.zapier.com/mcp/overview/usage), checked 29 december 2026
2. [zapier: mcp connections and tokens](https://docs.zapier.com/mcp/overview/how-connections-work), checked 29 december 2026
3. [zapier: mcp tools and permissions](https://docs.zapier.com/mcp/overview/how-tools-work), checked 29 december 2026
4. [zapier: mcp quickstart](https://docs.zapier.com/mcp/get-started/quickstart), checked 29 december 2026
5. [zapier: switch server modes](https://docs.zapier.com/mcp/manage/switch-modes), checked 29 december 2026
6. [zapier: configure actions and accounts](https://docs.zapier.com/mcp/manage/configure-your-actions), checked 29 december 2026
7. [zapier: gmail actions and free call limits](https://zapier.com/apps/gmail/integrations.md), checked 29 december 2026
8. [google: find starred mail in gmail](https://support.google.com/mail/answer/5904?hl=en), checked 29 december 2026
9. [zapier: missing mcp tools](https://docs.zapier.com/mcp/troubleshoot/tools-missing-in-client), checked 29 december 2026
10. [zapier: claude organization setup](https://docs.zapier.com/mcp/get-started/rollout/claude), checked 29 december 2026
11. [zapier: claude connector](https://docs.zapier.com/mcp/get-started/connect/claude), checked 29 december 2026
12. [zapier: claude code sign-in](https://docs.zapier.com/mcp/get-started/connect/claude-code), checked 29 december 2026
13. [anthropic: claude code mcp scopes, connectors and refresh](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
14. [zapier: codex setup](https://docs.zapier.com/mcp/get-started/connect/codex), checked 29 december 2026
15. [grok build: zapier marketplace plugin](https://cursor.com/marketplace/zapier), checked 29 december 2026
16. [zapier: grok build setup](https://docs.zapier.com/mcp/get-started/connect/cursor), checked 29 december 2026
17. [zapier: connection tokens for other clients](https://docs.zapier.com/mcp/get-started/connect/other), checked 29 december 2026
18. [zapier: mcp integration examples](https://docs.zapier.com/mcp/home), checked 29 december 2026
19. [zapier: server access and roles](https://docs.zapier.com/mcp/manage/server-access), checked 29 december 2026
20. [zapier: what is zapier mcp](https://help.zapier.com/hc/en-us/articles/48308034391821-What-is-Zapier-MCP), checked 29 december 2026
21. [zapier: connecting multiple clients](https://docs.zapier.com/mcp/manage/add-multiple-clients), checked 29 december 2026
22. [dusk bot: files and apps](https://dusk.bot/docs/files-and-apps), checked 29 december 2026
23. [grok build: installing marketplace plugins](https://docs.grok.com/build/agents-window/plugins.md), checked 29 december 2026
24. [zapier: current mcp rate](https://docs.zapier.com/mcp/overview/usage.md), checked 29 december 2026
25. [zapier: mcp pricing change](https://zapier.com/mcp), checked 29 december 2026
26. [zapier: build week call limits](https://community.zapier.com/build-week-143/that-s-a-wrap-on-build-week-but-the-challenges-are-still-open-54169), checked 29 december 2026
27. [zapier: mcp hosting and security](https://docs.zapier.com/mcp/manage/security), checked 29 december 2026
28. [zapier: mcp prerequisites](https://docs.zapier.com/mcp/get-started/quickstart.md), checked 29 december 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how much does n8n cost?** a whole workflow counts as one execution.](https://dusk.bot/ai-plans/n8n)
- [**what are some real examples of ai agents?** nine real jobs, two you can try today.](https://dusk.bot/guides/ai-agent-examples)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**which ai agent platform should i use?** five ways to put an agent to work.](https://dusk.bot/guides/ai-agent-platforms)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
