---
title: "Filter Notion database rows with AI by status or date"
description: "Have a bot retrieve a filtered, sorted subset of a Notion database. Identify the database correctly and carry the query through every result page."
url: https://dusk.bot/integrations/notion/query-database-with-filter
---

# ask for the notion records that match your conditions

**stop scanning the whole tracker for a handful of rows.** name the status, date or other condition you need. the bot asks notion for matches and sorts the results.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/notion/query-database-with-filter#how-made)

give the database's own link. dusk counts this query as a change, so allow read and write for this exact action and its lookups.

## what it does

**get next week's confirmed bookings in one dated list.** paste the database's own link, or ask the bot to find it. a page containing a tracker is a different thing.

the bot reads the field names and types, applies your conditions and sorts by session date. for a large list, tell it to keep going until notion has no more matches.

a match that needs a change goes to [update page](https://dusk.bot/integrations/notion/update-page). a missing record goes to [insert a row](https://dusk.bot/integrations/notion/insert-row-database).

## when you would use it

- list confirmed studio bookings in the next fortnight
- find equipment loans still out after their due date
- sort approved grant applications by decision date
- pull records from an archived year for a historical report

## try it

paste this into a chat with your bot

```
at 17:05 each sunday, read the fields in my linked studio bookings database. find confirmed bookings with session dates in the coming week. sort by session date and keep going until notion has no more matches. put the dated list here. report missing dates or failed reads without guessing. never edit bookings, assign owners or change the database.
```

**when**

sundays at 17:05

**needs**

notion with read and write, limited to the query and its database lookups

what comes back looks like this (an example)

```
confirmed studio bookings
- monday: emma, portrait room
- thursday: noah, recording booth
sorted by session date. the week's matches are all here.
```

## set it up

1. connect notion. allow read and write for this query and the database lookups it needs.
2. paste the database link. ask the bot to read field names and types first.
3. try a filter with matches you already know. compare their dates and order.
4. schedule the weekly query. **Edit** shows its next run. leave row-edit actions out.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `database_id` | yes | The UUID of the Notion database to query (32 character hex string, with hyphens or without). |
| `sorts` | no | List of sort criteria in order of precedence. |
| `filter` | no | $53 |
| `page_size` | no | Maximum number of items to return (1–100). |
| `start_cursor` | no | Cursor from a prior response's `next_cursor` for fetching the next page. |
| `composio_execution_message` | no | Internal message about any automatic conversions made during execution. |

from composio's catalog for Notion (action `NOTION_QUERY_DATABASE_WITH_FILTER`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Query database with filter** as a change: it alters something in Notion, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Notion asks for to run it: `read_content`.

## where it stops

- **use the database link.** the surrounding page's link can point the query at the wrong thing.
- **100 rows is one batch.** ask the bot to keep reading until it has every match.
- **sort by the date you plan around.** created date and your booking-date column can give very different lists.
- **allow this query without handing over row edits.** dusk classes it as a write, so read only blocks it. limit access to the query and its lookups.

## more a bot can do in Notion

- [add or update database rows](https://dusk.bot/integrations/notion/upsert-database-rows)
- [add database row](https://dusk.bot/integrations/notion/insert-row-database)
- [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [create comment](https://dusk.bot/integrations/notion/create-comment)
- [create a page](https://dusk.bot/integrations/notion/create-notion-page)
- [move page](https://dusk.bot/integrations/notion/move-page)
- [replace page content](https://dusk.bot/integrations/notion/replace-page-content)
- [update page properties](https://dusk.bot/integrations/notion/update-page)

[everything a bot can do in Notion](https://dusk.bot/integrations/notion)

## what it looks like

before

```
tariq asks for studio bookings next fortnight with status confirmed.
the table holds 230 rows.
```

after the bot

```
filter: status is confirmed, session date in range
sort: session date, oldest first
matches: 18, one batch of up to 100
no rows changed.
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. copy the database's own link into your request
2. ask for confirmed rows due next week, sorted by the due-date column
3. compare the matches with a filter you know

an empty list is lovely until you discover it filtered the wrong date column.

## mistakes people make

**pasting the page around an inline database**

open the database and copy its own link.

**sorting by row creation instead of the booking date**

name the date column you actually plan around.

## questions

### why does a database query need read and write access?

**dusk counts this action as a change.** narrow the allowance to the query and its database lookups. you do not need general page edits.

### can it combine a status with a date condition?

**yes.** the bot reads the real field names and types, then sends the combined conditions to notion.

### does sorting the query rearrange my notion database?

**no.** sorting controls the returned list. it does not rearrange the database itself.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**match a notion record before adding another row** match the reference before writing the record.](https://dusk.bot/integrations/notion/upsert-database-rows)
- [**a notion bot that keeps the next step easy to find** clearer notes, with a smaller edit scope.](https://dusk.bot/integrations/notion)
- [**turn promises in notion meeting notes into tasks** give each task a line in the minutes.](https://dusk.bot/routines/notion-meeting-notes-to-tasks)
- [**add a batch of notes to an existing notion page** add the notes where they belong.](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [**leave a useful notion comment where it belongs** a review note in its intended discussion.](https://dusk.bot/integrations/notion/create-comment)
- [**give new notion notes a proper home** new notes, under the parent you chose.](https://dusk.bot/integrations/notion/create-notion-page)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
