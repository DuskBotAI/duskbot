---
title: "Add Notion database rows with AI from your approved notes"
description: "Turn an approved decision into a Notion database row with matching columns and a short page body. See how to keep missing fields and duplicate rows out."
url: https://dusk.bot/integrations/notion/insert-row-database
---

# turn a clear request into a notion database row

**get the approved purchase out of your notes and into the tracker.** a bot adds a notion database row with table properties and a short page body.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/notion/insert-row-database#how-made)

missing fields can stay empty. share the database with the connection first, and use a database with one data source. put any approval step in the request.

## what it does

**put the headline in the table and the detail inside the row.** properties fill the columns; content blocks hold the longer note. paste the database link and have the bot read its columns first.

keep entries short. long text can lose its ending, and extra blocks arrive after the page exists. open the body to see the whole note. this inserts a new row rather than updating an old one.

before adding, [query the database](https://dusk.bot/integrations/notion/query-database-with-filter) for a match. if rows may already exist, [upsert them](https://dusk.bot/integrations/notion/upsert-database-rows) instead.

## when you would use it

- record a confirmed equipment purchase in your purchasing database
- add an accepted research proposal with its short brief inside
- log a workshop booking after the date and organiser agree
- save an idea with its source and leave undecided fields empty
- **log a returned loan with the database id you pasted.** the row needs that id; a page link around the table will not do.

## try it

paste this into a chat with your bot

```
every thursday at 12:35, read new approval files added this week to the 'approved purchases' google drive folder for thistledown theatre. look for existing entries in the linked notion purchasing database. show proposed rows here with the source file and matching columns. ask me before you change anything. create only the rows i confirm, with short source notes. never guess costs or update old rows. if an insert result is uncertain, look for the row before trying again.
```

**when**

thursdays at 12:35

**needs**

google drive read only; notion read and write; a single-source database shared with the connection

what comes back looks like this (an example)

```
thistledown theatre purchase preview
item: portable lectern
source: approved purchases / lectern-approval.pdf
cost: missing, left empty
confirm this preview to create the row.
```

## set it up

1. connect notion and share the intended database with the connection
2. allow **read and write**, limited to inspection and insertion
3. match one short entry to the actual columns before inserting
4. open the saved row and its body; pause if anything went missing

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `database_id` | yes | Identifier (UUID) of the Notion database where the new page (row) will be inserted. |
| `icon` | no | Emoji to be used as the page icon. |
| `cover` | no | URL of an external image to set as the page cover. |
| `properties` | no | $52 |
| `child_blocks` | no | A list of `NotionRichText` objects defining content blocks (e.g., paragraphs, headings, media) to append to the new page's body. |

from composio's catalog for Notion (action `NOTION_INSERT_ROW_DATABASE`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Insert row database** as a change: it alters something in Notion, and the sending setting does not cover it. a bot you allow only to read can never call it.

## where it stops

- **choose a database with one data source.** this action cannot insert into a multi-source database.
- **a row can exist before its whole body arrives.** inspect long notes and extra blocks.
- **inserts do not ask first by default.** put the review instruction in your message.

## more a bot can do in Notion

- [move page](https://dusk.bot/integrations/notion/move-page)
- [query database with filter](https://dusk.bot/integrations/notion/query-database-with-filter)
- [add or update database rows](https://dusk.bot/integrations/notion/upsert-database-rows)
- [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [create comment](https://dusk.bot/integrations/notion/create-comment)
- [create a page](https://dusk.bot/integrations/notion/create-notion-page)
- [replace page content](https://dusk.bot/integrations/notion/replace-page-content)
- [update page properties](https://dusk.bot/integrations/notion/update-page)

[everything a bot can do in Notion](https://dusk.bot/integrations/notion)

## try it in 2 minutes

1. share one notion database with the connection
2. ask the bot to read its columns
3. preview one short row with missing fields empty
4. confirm, then inspect the row and body

an empty cost is more useful than a confident guess.

## what it looks like

before

```
ursula approves a new projector purchase.
purchasing database columns: item, cost, owner, status.
```

after the bot

```
new row: projector, 640, ursula, ordered.
body: the supplier quote summary.
last part of the body arrives a moment later.
```

an illustration with made-up names and numbers.

## mistakes people make

**retrying because the body looks unfinished**

look for the row first. its body can still be arriving.

**feeding the routine approvals buried in chat**

point it at new approval files in a connected folder.

**pointing it at a database with more than one data source**

this action needs a single-source database. use a different table or a different action.

## questions

### is a database row different from a notion page?

**the row is a page inside the database.** its properties fill the table. its content blocks form the page body.

### will it replace a row with the same title?

**each insert adds a fresh row.** look for an existing entry before retrying an uncertain result, even when the title is the same.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**put a notion page under its new parent** move the page, with a clear destination.](https://dusk.bot/integrations/notion/move-page)
- [**a notion bot that keeps the next step easy to find** clearer notes, with a smaller edit scope.](https://dusk.bot/integrations/notion)
- [**turn promises in notion meeting notes into tasks** give each task a line in the minutes.](https://dusk.bot/routines/notion-meeting-notes-to-tasks)
- [**add a batch of notes to an existing notion page** add the notes where they belong.](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [**leave a useful notion comment where it belongs** a review note in its intended discussion.](https://dusk.bot/integrations/notion/create-comment)
- [**give new notion notes a proper home** new notes, under the parent you chose.](https://dusk.bot/integrations/notion/create-notion-page)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
