---
title: "Create a Notion page with AI under the right parent"
description: "Turn your notes into a new Notion page under an existing page or database. Choose the right parent page and review the title and content before writing."
url: https://dusk.bot/integrations/notion/create-notion-page
---

# give new notion notes a proper home

**get the field notes out of chat and into the project.** a bot can create a notion page with a title and markdown, or start a blank page for later.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/notion/create-notion-page#how-made)

give it an existing parent page or database. that's where the new note will live; this action can't make a top-level workspace page.

## create notion page, in plain words

**a new page needs a home, not just a title.** give the bot the parent page or database and your note. it can start with markdown content or an empty page for later.

paste the parent's link when names repeat. otherwise the bot searches by name, and a familiar title can lead to the wrong project. this creates a fresh page rather than extending an existing one.

not sure of the parent? [search pages and databases](https://dusk.bot/integrations/notion/search-notion-pages-and-databases) first, then create under the match. adding more later? use [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks) on the new page.

## a routine to copy

paste this into a chat with your bot

```
each monday at 16:25, read field visit notes added today to the alderfinch restoration project folder. group notes from the same visit. look under the notion field visits parent for existing pages first.

show the title, parent and markdown for each new visit here. ask before creating its page, then return the page reference. never invent observations or repeat a visit already saved. if no new notes exist, create nothing.
```

**when**

mondays at 16:25

**needs**

read access to the field-notes folder; notion read and write for parent lookup and child-page creation

what comes back looks like this (an example)

```
new visit proposal

- title: alderfinch, north stair visit
- parent: field visits
- note: noemi noted ceiling staining. no moisture reading in the file.

the title, parent and text are ready for your review.
```

## good jobs for it

- **file the site visit under its building.** turn the note into a separate child page.
- **prepare for each interview.** create a clearly titled blank page before the research session.
- **save the agreed workshop outline.** give it a page without rewriting the project home.
- **start a supplier file under its account page.** give it a title now and fill it after the call.

## before it runs

dusk bot counts **Create Notion page** as a change: it alters something in Notion, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Notion asks for to run it: `insert_content`.

## how to start

1. **connect notion.** allow search and page creation with read and write. give the bot the field-notes folder.
2. **confirm the parent.** paste its link and ask where the new page will appear.
3. **preview a short note.** read the title and markdown before allowing creation.
4. **open the first child page.** verify placement. use **edit** on the routine card to change collection time.

## limits worth knowing

- **the parent must exist and be accessible.** this action cannot create a top-level workspace page.
- **names repeat.** use the parent link when search could find more than one match.
- **a lost reply can hide a successful save.** rapid creation can also hit conflicts. look for the page before retrying.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `title` | yes | The title of the new page to be created. |
| `parent_id` | yes | CRITICAL: Must be either: 1) A valid Notion UUID in dashed format (8-4-4-4-12 hex characters like '59833787-2cf9-4fdf-8782-e53db20768a5') or dashless format (32 hex characters like '598337872cf94fdf8782e53db20768a5') of an existing Notion page or database. |
| `icon` | no | An emoji to be used as the icon for the new page. |
| `cover` | no | The URL of an image to be used as the cover for the new page. |
| `markdown` | no | Page content as Notion-flavored Markdown. |

from composio's catalog for Notion (action `NOTION_CREATE_NOTION_PAGE`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Notion

- [replace page content](https://dusk.bot/integrations/notion/replace-page-content)
- [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [create comment](https://dusk.bot/integrations/notion/create-comment)
- [move page](https://dusk.bot/integrations/notion/move-page)
- [update page properties](https://dusk.bot/integrations/notion/update-page)
- [add database row](https://dusk.bot/integrations/notion/insert-row-database)
- [query database with filter](https://dusk.bot/integrations/notion/query-database-with-filter)
- [add or update database rows](https://dusk.bot/integrations/notion/upsert-database-rows)

[everything a bot can do in Notion](https://dusk.bot/integrations/notion)

give the note a parent before giving it a clever title.

## try it in 2 minutes

1. choose an existing notion parent page
2. paste its link with a short note
3. ask for a title and content preview
4. allow creation, then open the child page

## what it looks like

before

```
yusuf: "new page for the zeno lighting visit notes."
two pages called site visits exist.
```

after the bot

```
parent: site visits (link you pasted)
title: zeno lighting visit
body: your four notes as markdown
no other page touched.
```

an illustration with made-up names and numbers.

## mistakes people make

**naming the parent when two projects share it**

paste the link. moving a misplaced note later is avoidable work.

**retrying before checking notion**

look for the first page. a lost reply does not mean creation failed.

**asking for a page at the very top of the workspace**

every new page needs a parent. pick an existing page or database to hold it.

## questions

### can it make a blank notion page?

**yes.** give it the title and parent without body text. fill the page later.

### can it add a cover image?

**yes, from a public image address.** a private file on your computer is not a usable cover link.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**add a batch of notes to an existing notion page** add the notes where they belong.](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [**review a notion rewrite before replacing its blocks** a rewrite needs more than a backup.](https://dusk.bot/integrations/notion/replace-page-content)
- [**a notion bot that keeps the next step easy to find** clearer notes, with a smaller edit scope.](https://dusk.bot/integrations/notion)
- [**turn promises in notion meeting notes into tasks** give each task a line in the minutes.](https://dusk.bot/routines/notion-meeting-notes-to-tasks)
- [**turn meeting notes into a decision log** keep the words behind each decision.](https://dusk.bot/use-cases/meeting-notes)
- [**leave a useful notion comment where it belongs** a review note in its intended discussion.](https://dusk.bot/integrations/notion/create-comment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
