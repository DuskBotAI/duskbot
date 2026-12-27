---
title: "How to summarise a Notion page with AI in chat"
description: "Paste a Notion link to get the Markdown or a short AI summary in chat. See how to include a meeting transcript and spot text the bot missed."
url: https://dusk.bot/integrations/notion/get-page-markdown
---

# how do i get ai to read a notion page as markdown?

**connect notion to dusk bot with read-only access.** paste a page link in chat and ask for the markdown or a five-line summary.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/notion/get-page-markdown#how-made)

notion can cut a page short at about 20,000 blocks, so ask the bot to flag any missing sections. [4] meeting transcripts stay out unless you request them. [4]

## where it helps

- “did we agree to move opening night to friday? quote the decision if you can find it.”
- “turn the setup instructions into a checklist in plain english. keep each exception beside the step it changes.”
- “which deadlines changed since the brief i attached? show the old and new dates side by side.”

## the short version

**the original page keeps its text and formatting.** notion treats each paragraph or list item as a block. the bot can read them together as markdown in one request, including nested lists. [10] for the exact wording, send this with the link.

```
read the notion page.
put the markdown in a code block.
keep the original wording.
list any gaps below the code block.
```

see also: [add database row in notion](https://dusk.bot/integrations/notion/insert-row-database)

## step by step

1. in dusk bot, open **Connect apps** and choose notion. use a notion token or your own composio account. [1]
2. set notion to **read only** for the bot. for an internal notion connection, open the page menu and choose **Connections**, then **+ Add connection**. [5]
3. paste the link and your question in chat. no link? ask the bot to [search by title](https://dusk.bot/integrations/notion/search-notion-pages-and-databases) and confirm the match.
4. for a weekly comparison, tell the bot which times to remember. then send the routine below. pause it if the plan moves to another page. [2]

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

find notion in connect apps. choose connect beside its name.

## send this to your bot

paste this into a chat with your bot

```
every tuesday at 11:50 am, read the notion event plan i linked above. compare setup times with the agreed schedule in your memory notes. reply here with a checklist of changes. quote each new time. if part of the plan is missing, say which part. only report “no changes” if you could compare both schedules in full. leave notion untouched.
```

**when**

tuesdays at 11:50 am, before the planning meeting. on your computer, keep dusk bot open and the computer awake. [2]

**needs**

read-only access to the notion page and the agreed times in the bot's [memory](https://dusk.bot/docs/memory)

what comes back looks like this (an example)

```
partial checklist for opening night
- move soundcheck from 4 pm to 3 pm. the plan says “soundcheck at 3 pm sharp”.
- confirm the lighting call in notion. i couldn't read the lighting schedule.
```

see also: [meeting notes to notion tasks](https://dusk.bot/routines/notion-meeting-notes-to-tasks)

## what can go wrong

- **even a short page can come back incomplete.** notion sets `truncated` to `true` if it hits the size limit or can't access a child page. [4]
- **ask the bot to retry missing blocks by id.** notion lists them in `unknown_block_ids`. if the page was too long, a second request can recover the missing section. if notion returns `404`, check the link and the connection's access. [4]
- **look for `<unknown>` in the markdown.** a link preview can leave this tag even when the text doesn't cut off. follow the link in the tag to see the block in notion. [10]

## permissions and asking first

dusk bot counts **Get page markdown** as a read: it looks and changes nothing. a bot you allow only to read can use it.

to [replace the page text](https://dusk.bot/integrations/notion/replace-page-content) or [leave a comment](https://dusk.bot/integrations/notion/create-comment), the bot needs write access. before you grant it, choose **Ask for approval** for edits. set **Sending on your behalf** to **Ask every time** for comments through the connection. [3]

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

## did opening night move to friday?

**the notes only confirm that someone proposed friday.** the missing block is the one you need.

markdown from the meeting notes

```
## proposed dates
zara suggests moving opening night from thursday to friday.

## final decision
<unknown url="…" />
```

summary in chat

```
friday is unconfirmed.

“zara suggests moving opening night from thursday to friday.”

open “final decision” in notion before you change the invitations.
```

an illustration with made-up names and numbers.

## questions

### can chatgpt or claude summarise a notion page in dusk bot?

**yes.** dusk bot is a desktop app for running ai bots. choose chatgpt or claude for the bot that reads notion. [6] on your computer, dusk bot costs $0 for personal use. a work license costs $12 a month. any ai provider charges are separate. [7]

### does the summary include meeting transcripts and comments?

**no, unless you ask for them.** ask the bot to include the meeting transcript when it reads the page. that turns on `include_transcript`. [4] to [read unresolved comments](https://dusk.bot/integrations/notion/fetch-comments), the bot needs a separate action and permission to read comments.

### what if i want the summary on the notion page itself?

**use notion ai if you already have it.** type `/AI Block` on the page and ask for a summary. select **Done**, then **Generate**. click **Generate** again to refresh it. [8]

### can i download the markdown without connecting a bot?

**yes.** on a computer, open the notion page menu and choose **Export**. select **Markdown & CSV**, then **Export**. unzip the download to find the markdown file. a full-page database exports as csv. [9]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [notion docs: retrieve a page as markdown](https://developers.notion.com/reference/retrieve-page-markdown), checked 28 december 2026
5. [notion docs: give an internal connection access to a page](https://developers.notion.com/guides/connections-and-tokens/internal-connections), checked 28 december 2026
6. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
7. [dusk bot pricing](https://dusk.bot/pricing)
8. [notion help: ai blocks](https://www.notion.com/help/notion-ai-faqs), checked 28 december 2026
9. [notion help: export your content](https://www.notion.com/help/export-your-content), checked 28 december 2026
10. [notion docs: markdown blocks and missing content](https://developers.notion.com/guides/data-apis/working-with-markdown-content), checked 28 december 2026
11. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn meeting notes into a decision log** keep the words behind each decision.](https://dusk.bot/use-cases/meeting-notes)
- [**ask for the notion records that match your conditions** the matching rows, with their criteria clear.](https://dusk.bot/integrations/notion/query-database-with-filter)
- [**match a notion record before adding another row** match the reference before writing the record.](https://dusk.bot/integrations/notion/upsert-database-rows)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
