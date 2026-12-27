---
title: "Add blocks to a Notion page with AI in the right place"
description: "Have a bot add paragraphs, headings and lists to a Notion page. Choose the parent and insertion point, and check long text for truncation."
url: https://dusk.bot/integrations/notion/add-multiple-content-blocks
---

# add a batch of notes to an existing notion page

**get the latest test notes under the heading where people will read them.** a bot can add paragraphs, headings and lists to an existing notion page.

by [the dusk bot team](https://dusk.bot/about) · checked 12 november 2026 · [how we made this](https://dusk.bot/integrations/notion/add-multiple-content-blocks#how-made)

append them at the bottom or insert them after a chosen block. keep long notes in shorter blocks: text can cut off, so open the saved section and read its final line.

## add multiple content blocks (bulk, user-friendly), in plain words

**keep the structure you already have.** give the bot short notes with headings and bullets. it can add several supported block types together.

name the page and insertion point. the bot reads the page to find them. without a chosen position, notes go at the bottom. adding after a heading and nesting inside a block are different placements.

## a routine to copy

paste this into a chat with your bot

```
every thursday at 12:15, read new glaze test files from the glaze tests folder in my project folder. prepare a short heading and bullets for the marlowfen pottery notion page. skip notes already on the page. read the page and show where the batch will go after test results. ask me before you change anything. after i agree, add the notes and read back the saved text, including its ending. never replace blocks or guess missing measurements.
```

**when**

thursdays at 12:15

**needs**

access to the glaze tests project folder; notion read and write for page reads and additions

what comes back looks like this (an example)

```
marlowfen glaze tests
- position: after test results on the existing page
- celeste found pinholes on the blue sample.
- firing temperature: not available

proposed placement: directly after test results.
```

## good jobs for it

- **test results:** add a short summary after the existing heading.
- **interview notes:** append observations as a heading and bullets.
- **workshop planning:** insert a section between two existing parts of the plan.

## before it runs

dusk bot counts **Add multiple content blocks (bulk, user-friendly)** as a change: it alters something in Notion, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Notion asks for to run it: `Insert content`.

## how to start

1. **connect the writer.** allow notion read and write, limited to reading and adding blocks.
2. **choose the spot.** link the page and name the heading the notes should follow.
3. **read the preview.** ask for short notes and their position before any addition.
4. **read the saved ending.** open notion and read the end of each paragraph. pause if repeated runs add the same notes.

## limits worth knowing

- **100 blocks fit in one request.** split larger additions into separate batches and confirm each lands once.
- **choose after or inside.** adding after a heading and nesting inside a block put the notes in different places.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `content_blocks` | yes | ⚠️ CRITICAL: Notion API enforces 2000 char limit per text.content field. |
| `parent_block_id` | yes | The UUID of the parent page or block where content will be added AS CHILDREN (nested inside). |
| `after` | no | Block ID to insert content AFTER (as siblings). |

from composio's catalog for Notion (action `NOTION_ADD_MULTIPLE_PAGE_CONTENT`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Notion

- [replace page content](https://dusk.bot/integrations/notion/replace-page-content)
- [create a page](https://dusk.bot/integrations/notion/create-notion-page)
- [create comment](https://dusk.bot/integrations/notion/create-comment)
- [add database row](https://dusk.bot/integrations/notion/insert-row-database)
- [move page](https://dusk.bot/integrations/notion/move-page)
- [query database with filter](https://dusk.bot/integrations/notion/query-database-with-filter)
- [update page properties](https://dusk.bot/integrations/notion/update-page)
- [add or update database rows](https://dusk.bot/integrations/notion/upsert-database-rows)

[everything a bot can do in Notion](https://dusk.bot/integrations/notion)

read the last line. cut-off text often looks fine at the top.

## try it in 2 minutes

1. link a notion page
2. give it a heading and two short notes
3. ask where it would insert them before writing
4. open the saved section and read its last line

## what it looks like

before

```
test results
old notes only; celeste's new findings sit in a file.
```

after the bot

```
test results
new glaze test
- blue sample: pinholes
- firing temperature: not available

older notes remain.
```

an illustration with made-up names and numbers.

## mistakes people make

**saying "add this to the page"**

name the heading it should follow.

**pasting one enormous paragraph**

split the text into shorter blocks, then read the saved ending.

## questions

### can it insert text after a heading instead of at the bottom?

**yes. name the heading.** the bot reads the page, finds that spot and adds the notes after it.

### does adding blocks erase the rest of the page?

**it adds content rather than replacing it.** name the position so the notes reach the people reading that section.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**give new notion notes a proper home** new notes, under the parent you chose.](https://dusk.bot/integrations/notion/create-notion-page)
- [**review a notion rewrite before replacing its blocks** a rewrite needs more than a backup.](https://dusk.bot/integrations/notion/replace-page-content)
- [**a notion bot that keeps the next step easy to find** clearer notes, with a smaller edit scope.](https://dusk.bot/integrations/notion)
- [**turn promises in notion meeting notes into tasks** give each task a line in the minutes.](https://dusk.bot/routines/notion-meeting-notes-to-tasks)
- [**leave a useful notion comment where it belongs** a review note in its intended discussion.](https://dusk.bot/integrations/notion/create-comment)
- [**turn a clear request into a notion database row** your notes, in the right database fields.](https://dusk.bot/integrations/notion/insert-row-database)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
