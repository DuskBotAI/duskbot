---
title: "How to connect Claude to Notion and check what it can see"
description: "Connect Claude to Notion on Claude’s $0 plan. See what it can edit, why a date filter might fail and when you’ll need Notion credits."
url: https://dusk.bot/integrations/notion
---

# how do i connect claude to notion?

claude’s $0 plan includes the notion connector. [5] [7] open [notion’s listing](https://claude.com/marketplace/plugins/notion-connector) and select **Add to Claude**.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/notion#how-made)

sign in to notion, choose one workspace and allow access. [6] paste a page link in chat and ask for a summary. claude inherits your read and edit permissions in that workspace, even on pages you didn’t link. [6]

## what a bot can do in Notion

**ask claude to separate decisions from suggestions in your meeting notes.** on the web or desktop, select **Allow in this chat** if claude asks to show the page. [6]

```
read the linked notion meeting notes.
what did we agree on? quote the line behind each decision.
include owners and dates only where the notes name them.
list proposals and missing details as open questions.
reply here. leave notion unchanged.
```

for a single summary, stay in claude. if you need to limit which pages an agent sees, use a claude agent inside notion. it sees only what you share with it. each run costs notion credits on business or enterprise. [8]

in dusk bot, a desktop app for running ai bots, you can choose the notion actions each bot may use. [1] [12] for a weekly review, allow **Fetch comments** and leave **Create comment** off.

the approval steps below assume **Ask for approval** and **Ask every time**. by default, a bot with permission to comment can post without asking. [4]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search Notion pages and databases | read | find a page by title. ask to search databases too, since the default only returns pages |
| Get page markdown | read | [summarise a page](https://dusk.bot/integrations/notion/get-page-markdown) from its text. meeting transcripts stay out unless you ask for them |
| Fetch All Notion Block Contents | read | read nested sections. ask which blocks the bot couldn’t reach before relying on the summary |
| Fetch comments | read | read unresolved comments on a page or block. the connection needs permission to read comments |
| Fetch Database | read | see column names and status options. to see the entries, ask for rows |
| Fetch database row | read | read the owner and date on a known row. open the page separately for the notes inside |
| Query database with filter | change | find rows with an empty owner. ask for every batch, since each holds up to 100 rows |
| Append text blocks (paragraphs, headings, lists) | change | add a dated decision after a heading. each text item can hold 2,000 characters |
| Update Database Row (Page) | change | change a field on a specific row using its page id. match the column name exactly |

composio, the connection service behind dusk bot's apps, lists **60 Notion actions** (version 20261101_00, read 12 november 2026 [17]). dusk bot treats 24 as reads, 2 as sends and 34 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [airtable](https://dusk.bot/integrations/airtable), [confluence](https://dusk.bot/integrations/confluence)

## more things a bot can do in Notion

- [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [create comment](https://dusk.bot/integrations/notion/create-comment)
- [create a page](https://dusk.bot/integrations/notion/create-notion-page)
- [fetch comments](https://dusk.bot/integrations/notion/fetch-comments)
- [summarise a page](https://dusk.bot/integrations/notion/get-page-markdown)
- [add database row](https://dusk.bot/integrations/notion/insert-row-database)
- [move page](https://dusk.bot/integrations/notion/move-page)
- [query database with filter](https://dusk.bot/integrations/notion/query-database-with-filter)
- [replace page content](https://dusk.bot/integrations/notion/replace-page-content)
- [search pages and databases](https://dusk.bot/integrations/notion/search-notion-pages-and-databases)
- [update page properties](https://dusk.bot/integrations/notion/update-page)
- [add or update database rows](https://dusk.bot/integrations/notion/upsert-database-rows)

## connect Notion

1. open **Connected apps** in the sidebar.
2. pick Notion and sign in on Notion's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Notion.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**in dusk bot, select Connect apps and link your own composio account.** you can also connect notion with a token. [1]

for a private review, give the bot **read only** access to notion and paste the project link into chat. if you later allow edits, name the source and destination separately. for example, “read the meeting notes. add agreed decisions under ‘approved’ in the decision log.”

if the notes live in [obsidian](https://dusk.bot/integrations/obsidian), give the bot the local project folder instead. [1]

## routines to copy

**the monday report needs a filtered search.** dusk bot treats **Query database with filter** as a change, even when you’re only looking for blank fields. in the bot’s action list, allow **Fetch Database** to read the column names and **Query database with filter** to find the rows. leave row updates off. [1]

on **Ask for approval**, each of these searches waits for your yes. [4]

the other routines work with read-only access. paste a message and your links into the bot’s chat. to try it today, open the routine in the side panel and select **Run now**. [2]

### which projects are missing an owner?

```
every monday at 2 pm, search the linked notion project database for rows missing an owner, next step or target date. read all batches. group the links by project and name each empty field. if a batch fails, tell me where you stopped. if all rows are complete, say so in one line. don’t change anything.
```

mondays at 14:00 · a list of gaps for the [project review](https://dusk.bot/for/product-managers)

### which decisions never made it into the log?

```
every thursday at 4 pm, compare this week’s notion meeting notes with the decision log. use the two links above. draft only missing decisions here, with the stated reason and a link to the notes. keep proposals separate. ask me before changing anything in notion.
```

thursdays at 16:00 · draft entries for the decision log

### which onboarding instructions need another look?

```
on the first monday of each month at 10 am, read the linked notion onboarding pages and their unresolved comments. quote any instructions that still refer to past deadlines. list open questions beside the relevant heading. link each page and explain what its owner should review. don’t edit, comment or archive anything.
```

first monday of the month at 10:00 · a private review in chat

see also: [meeting notes to notion tasks](https://dusk.bot/routines/notion-meeting-notes-to-tasks)

## what it asks you first

**to review notion page edits, choose Ask for approval in dusk bot.** on **Full access**, a bot with edit permission can change the page without asking. a notion comment counts as a send. [4]

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [4]

these sending rules cover connected apps only. a bot can click a website’s send or post button without asking.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

in dusk bot, the top setting covers page edits. the bottom one covers comments sent through connected apps.

## what it cannot do

- **edit, move or archive pages through a read-only connection.** dusk bot blocks changes before they reach notion. if you allow edits, naming a heading in chat won’t restrict write access to that heading. [1]
- **start an inline discussion with composio’s Create comment action.** the bot can comment on the page or reply to an existing thread.
- **run locally while your computer sleeps or dusk bot is closed.** when you return, dusk bot runs a missed review once if it’s less than 12 hours late. it skips older runs. dusk cloud wakes up for scheduled reviews. [2] [15]

## do i need claude pro or notion ai?

**no. claude’s $0 plan works with any notion plan for page summaries.** the side panel is still rolling out, so you might see a link instead. [5] [6]

| where you work | access | what you pay |
| --- | --- | --- |
| notion connector in claude | pages you can access in one workspace | claude plans start at $0 [5] [6] |
| claude agent in notion | pages you share with the agent | business or enterprise, plus notion credits per run [8] |
| dusk bot on your computer | notion actions you allow for that bot | $0 for personal use or $12 a month for work, plus your ai costs [1] [14] |

to run an agent inside notion, choose **Agents**, then **New Agent**, then **Claude**. the beta uses notion credits even if you already pay for claude pro. [8] notion charges $10 per 1,000 monthly credits. [10] tasks that need more reading or more steps can cost more. [8]

dusk bot runs claude through claude code. individual subscriptions that include claude code start with pro, at $20 billed monthly or $17 a month if you pay for a year. [12] [5] your ai provider bills you separately. [16]

## why did claude include old notion pages in last week’s report?

**notion can skip a date filter and still return results.** claude’s connector uses notion mcp, the service that lets claude search and update your workspace. [6] [11] filtering by last edit and sorting by date require full notion mcp on business or enterprise. [9]

when notion drops a filter, it includes a notice in the results. [9] try asking claude to verify the dates directly.

```
open each matching page. show its last edit date beside the link.
keep only pages last edited during the week i asked about.
tell me which filters notion skipped and which pages you couldn’t open.
```

if your team tracks delivery in [linear](https://dusk.bot/integrations/linear), use the issue to confirm what shipped. a recent edit might only be a spelling correction.

## how do i connect claude code to notion mcp?

**add notion’s hosted mcp server from your terminal.** with claude code installed, run the following in your project folder. [11]

```
claude mcp add --transport http notion https://mcp.notion.com/mcp
```

open claude code and type `/mcp` to sign in to notion. use the same command to see which servers you’ve connected. [11]

## who agreed to sign off the proof?

**nobody yet.** ella agreed to ask about delivery.

notion meeting notes, 6 may

```
we agreed on 600 copies to stay within budget.
ella will ask if the printer can deliver by 12 may.
could ella sign off the proof too?
```

review in chat

```
6 may · print 600 copies to stay within budget.

next step · ella to ask about delivery.
still open · delivery date and who signs off the proof.
```

an illustration with made-up names and numbers.

## questions

### why can’t claude find my notion page?

the page may be in a different workspace. notion’s panel opens one workspace at a time. [6] ask claude which notion workspace it’s using. [9] if the page belongs to that workspace, paste its link into a new chat and ask to open it in the notion panel. [6]

### can i review claude’s changes before they appear in notion?

yes. on notion business or enterprise, ask claude to suggest wording in the notion panel. the original stays in place until someone with edit access accepts the suggestion. on other plans, ask for a draft in chat. [6]

### can i use chatgpt with notion instead?

yes. install the notion plugin in chatgpt if your account allows it. sign in to notion and choose a workspace. [6] in dusk bot, switching a bot from claude to chatgpt keeps its chats, files and memory. [13]

### can a bot remember how we write project notes?

yes. each dusk bot has its own chats and memory. [13] tell it which headings and date format to use. you can edit those notes in the bot’s **Memory** settings. [3]

## sources

1. [dusk bot docs, files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs, routines](https://dusk.bot/docs/routines)
3. [dusk bot docs, bot memory](https://dusk.bot/docs/memory)
4. [dusk bot docs, app permissions](https://dusk.bot/docs/computer)
5. [anthropic, claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
6. [notion, opening and editing pages in claude and chatgpt](https://www.notion.com/help/use-notion-pages-in-chatgpt), checked 28 december 2026
7. [anthropic, notion connector](https://claude.com/marketplace/plugins/notion-connector), checked 28 december 2026
8. [notion, claude agents, access and billing](https://www.notion.com/help/use-claude-agents-in-notion), checked 28 december 2026
9. [notion, mcp search filters and page details](https://developers.notion.com/guides/mcp/tools-search-reference), checked 28 december 2026
10. [notion, monthly and annual credit prices](https://www.notion.com/help/what-are-notion-credits), checked 28 december 2026
11. [notion, setting up notion mcp in claude code](https://developers.notion.com/guides/mcp/get-started-with-mcp), checked 28 december 2026
12. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
13. [dusk bot docs, changing models](https://dusk.bot/docs/bots)
14. [dusk bot plans and licenses](https://dusk.bot/pricing)
15. [dusk bot docs, cloud routines](https://dusk.bot/docs/dusk-cloud)
16. [dusk bot docs, ai costs and billing](https://dusk.bot/docs/account-and-billing)
17. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn meeting notes into a decision log** keep the words behind each decision.](https://dusk.bot/use-cases/meeting-notes)
- [**openclaw setup without the terminal** the installer is only the start.](https://dusk.bot/alternatives/openclaw-no-setup)
- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
