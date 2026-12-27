---
title: "Notion AI agent for page upkeep and clearer project notes"
description: "Find the missing owner or next step before the project meeting. Give a dusk bot focused Notion routines for gap reports, decision notes and page upkeep."
url: https://dusk.bot/integrations/notion
---

# a notion bot that keeps the next step easy to find

**find out who owns the next step before the project meeting.** connect notion to a dusk bot and ask for incomplete records.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/notion#how-made)

it can find pages, read text and update allowed entries. choose the ai you want. start with the gap report here, then decide which page or database fields it may change.

## what a bot can do in Notion

**get the next step out of the meeting notes and into view.** these actions find the project page, read its records and add an update where you want it. name the source and destination separately.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search Notion pages and databases | read | find the project home by its title |
| Get page markdown | read | read a document as text before suggesting a revision |
| Fetch All Notion Block Contents | read | collect page blocks for a content review |
| Fetch Database | read | inspect the database before interpreting its records |
| Fetch database row | read | read the owner, date and next step on one project record |
| Fetch comments | read | include review comments when assessing an unfinished page |
| Append text blocks (paragraphs, headings, lists) | change | add a dated decision note beneath an agreed heading |
| Update Database Row (Page) | change | update a specific record after you define the field rules |

composio, the connection service behind dusk bot's apps, lists **60 Notion actions** (version 20261101_00, read 12 november 2026 [5]). dusk bot treats 24 as reads, 2 as sends and 34 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [airtable](https://dusk.bot/integrations/airtable), [confluence](https://dusk.bot/integrations/confluence)

## more things a bot can do in Notion

- [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [create comment](https://dusk.bot/integrations/notion/create-comment)
- [create a page](https://dusk.bot/integrations/notion/create-notion-page)
- [fetch comments](https://dusk.bot/integrations/notion/fetch-comments)
- [get page markdown](https://dusk.bot/integrations/notion/get-page-markdown)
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

**get a report from the page your team already uses.** connect notion through **connected apps** and choose the bot handling documentation. notion handles the sign-in.

paste the source page reference in chat. name any destination separately, and ask what the bot found before enabling upkeep.

## routines to copy

**keep missing fields, decisions and old instructions as separate jobs.** each needs a named source. the bot should report a gap before it tries to fill one.

### find incomplete records

```
each monday at 2, read the linked notion project database. group records missing an owner, next step or target date by project. show the missing field beside each record. never guess or edit. if all are complete, say so in one line.
```

mondays at 14:00 · a checklist of incomplete project records

### prepare decision notes

```
every thursday at 4, read this week’s entries on the bellwether meeting-notes page in notion. collect only agreed decisions and their stated reasons. compare them with the decision log. draft missing additions here. ask me before you change anything in notion.
```

thursdays at 16:00 · proposed additions to the decision log

### find old instructions

```
on the first monday each month at 10, read the linked notion onboarding pages and their comments. flag dated instructions, unresolved questions and references an owner needs to revisit. explain why each needs attention. never rewrite or archive pages.
```

first monday of the month at 10:00 · pages to inspect, with a reason for each

see also: [meeting notes to notion tasks](https://dusk.bot/routines/notion-meeting-notes-to-tasks)

## what it asks you first

**choose the heading it may add to, then keep the rest out of reach.** read only blocks page and database changes. a writer can use an exact action list and a confirmation step in the routine. page edits don't wait for a sending card.

comments count as posts, so sending controls apply. leave comment creation disabled for a private review.

a new bot starts on **Full access**, where comments can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

## what it cannot do

- **a reader can give you the report privately.** read only blocks rewriting, moving and archiving pages.
- **leave missing owners and dates as questions for the team.** the bot can use facts in records and notes; it should leave gaps blank.
- **put recurring upkeep on an awake computer.** local jobs stop during sleep or when dusk closes. dusk cloud hosts the bot instead.

## name the source and destination separately

**turn an agreed decision into a note the team can find again.** meeting notes hold the evidence; the decision log is the destination. name both and the headings where additions belong.

if delivery work lives in [linear](https://dusk.bot/integrations/linear), link to that tracker. prose about progress can lag behind the work.

a suggestion in the notes stays a suggestion. only agreed decisions belong in the log.

## choose where your notes actually live

**notion pages and an obsidian folder need different access.** notion uses connected app actions. [obsidian](https://dusk.bot/integrations/obsidian) uses files on your computer.

choose the source your team maintains, rather than making a second copy no one owns.

for the wider planning week, see the [product manager workflow](https://dusk.bot/for/product-managers). start with one small upkeep job before asking a bot to maintain everything.

## what it looks like

a made-up project review with invented people.

before

```
ella opens a neat project page. the launch date looks settled, but nobody owns the next step.
```

after the bot

```
the bot lists the missing owner and links the record. it leaves the field blank. ella asks the team who will take it.
```

an illustration with made-up names and numbers.

## mistakes people make

**asking it to fill missing dates**

ask for a gap report unless a source states the date.

**using one page as both evidence and permission**

name where the facts come from and where edits may go.

## questions

### can i use claude with notion pages?

**yes, choose claude or another ai for the bot.** connect notion and grant only the actions that page job needs. the bot keeps its own chats and memory.

### can it maintain my wiki without changing everything?

**begin with a reader’s report.** for writing, name the destination, allowed edit and ask-first instruction.

### does a bot remember the way we write project notes?

**yes, tell it the rules you want kept.** read and edit its notes under the bot’s memory settings.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: bot memory](https://dusk.bot/docs/memory)
4. [dusk bot docs: app permissions](https://dusk.bot/docs/computer)
5. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn meeting notes into a decision log** keep the words behind each decision.](https://dusk.bot/use-cases/meeting-notes)
- [**openclaw setup without the terminal** the installer is only the start.](https://dusk.bot/alternatives/openclaw-no-setup)
- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
