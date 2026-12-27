---
title: "Read and summarise a Notion page with AI"
description: "Have a bot read a Notion page and turn it into a summary or checklist, without changing a word of it."
url: https://dusk.bot/integrations/notion/get-page-markdown
---

# ask ai to read a notion page for you

**turn a long notion page into the few lines you need before the meeting.** paste its link or ask the bot to find the title.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/notion/get-page-markdown#how-made)

it reads the page as markdown and makes a summary, comparison or checklist. the source stays untouched. have it name shortened text and unreadable blocks so you know which parts still need opening.

## where it helps

- **carry a procedure as a checklist.** leave the original alone.
- **spot changes in a brief.** compare it with earlier instructions you provide as a file.
- **make an event plan easier to follow.** ask for plain words without edits to notion.
- **recap a meeting privately.** ask to include its transcript.

## the short version

**get the page text in one read, then ask your question.** the bot doesn't need to open every nested block separately. paste the link or let it search the title.

meeting transcripts stay out by default; ask for them when needed. the result names shortened text and blocks it couldn't turn into markdown. the summary should carry those gaps with it.

want to rewrite what it read? hand the approved text to [replace page content](https://dusk.bot/integrations/notion/replace-page-content). to discuss it instead, [leave a comment](https://dusk.bot/integrations/notion/create-comment).

## step by step

1. connect notion as **read only** for this bot.
2. paste the link or give the exact title. confirm the match before reading.
3. ask whether the full text came back. have it list unreadable blocks.
4. try a checklist, then schedule a comparison with the last version. pause if the procedure moves.

see also: [query database with filter in notion](https://dusk.bot/integrations/notion/query-database-with-filter), [get spreadsheet values in google sheets](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)

## send this to your bot

paste this into a chat with your bot

```
each tuesday at 11:50, read the current notion page titled alder ferry evacuation procedure. make a checklist from the instructions that come back. compare it with the previous version in your memory notes and flag changes. say if text was cut short or any blocks could not be read. leave transcripts out. never edit the page or guess missing safety instructions. if nothing changed, say so in one line.
```

**when**

tuesdays at 11:50

**needs**

notion connected as read only, with title search and access to the procedure page

what comes back looks like this (an example)

```
alder ferry procedure: reading checklist
- gather at the marked assembly point.
- report to ines, the coordinator named in the text.
one block could not be read. open it in notion for the remaining instructions.
```

## what can go wrong

- **open the parts markdown couldn't read.** the answer should name unreadable blocks and say if text cut off.
- **include transcripts when your question needs them.** they stay out of the default read.
- **keep the original in notion.** read only access lets the bot work with its text without editing the page.

## permissions and asking first

dusk bot counts **Get page markdown** as a read: it looks and changes nothing. a bot you allow only to read can use it.

## more a bot can do in Notion

- [fetch comments](https://dusk.bot/integrations/notion/fetch-comments)
- [search pages and databases](https://dusk.bot/integrations/notion/search-notion-pages-and-databases)
- [create a page](https://dusk.bot/integrations/notion/create-notion-page)
- [move page](https://dusk.bot/integrations/notion/move-page)
- [replace page content](https://dusk.bot/integrations/notion/replace-page-content)
- [update page properties](https://dusk.bot/integrations/notion/update-page)
- [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [create comment](https://dusk.bot/integrations/notion/create-comment)

[everything a bot can do in Notion](https://dusk.bot/integrations/notion)

## what it looks like

before

```
zara pastes the link to the warehouse safety procedure.
the page holds a long table and an embedded form.
```

after the bot

```
procedure as markdown: 31 steps.
note: one embedded form could not be shown.
note: text cut short near the end.
nothing changed in notion.
```

an illustration with made-up names and numbers.

## mistakes people make

**assuming a successful read means complete text**

have the summary name cut-off text and unreadable blocks.

**repeating the same unchanged checklist each week**

compare current text with memory notes. stay brief when nothing changed.

## questions

### will the bot change the formatting in notion?

**no. this action only reads.** the bot gets text to work with. the source keeps its formatting.

### can it include a meeting transcript?

**yes, if you ask.** meeting transcripts stay out by default. name them when your recap needs them.

### what if part of the page is missing?

**the answer should show the gap.** ask which blocks it couldn't read and whether text came back cut short. inspect those parts yourself.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn promises in notion meeting notes into tasks** give each task a line in the minutes.](https://dusk.bot/routines/notion-meeting-notes-to-tasks)
- [**turn meeting notes into a decision log** keep the words behind each decision.](https://dusk.bot/use-cases/meeting-notes)
- [**turn a clear request into a notion database row** your notes, in the right database fields.](https://dusk.bot/integrations/notion/insert-row-database)
- [**match a notion record before adding another row** match the reference before writing the record.](https://dusk.bot/integrations/notion/upsert-database-rows)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
