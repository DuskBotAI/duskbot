---
title: "Find Google spreadsheets with AI by name or content"
description: "Use a bot to find Google spreadsheets by filename, content, dates or sharing status. Understand prefix matches and incomplete shared-drive searches."
url: https://dusk.bot/integrations/google-sheets/search-spreadsheets
---

# find the google spreadsheet before opening its rows

**the supplier sent the sheet. now the link is buried.** a bot finds accessible google spreadsheets by name, content, dates or sharing status.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/search-spreadsheets#how-made)

it returns candidate files without changing cells. name searches start at the beginning of filenames, so give it the opening words or ask for a broader match when you only remember the middle.

## search spreadsheets, in plain words

**start with the bit of the filename you remember.** name mode matches from the beginning. you can also find starred files, shared files or spreadsheets changed after a date.

content search covers names and descriptions too. ask where the word matched before assuming it came from a cell. have the bot gather the full result list. already have the link? use it and skip the hunt.

once it finds the file, [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values) reads the range you need.

## a routine to copy

paste this into a chat with your bot

```
every other thursday at 09:50, find google spreadsheets shared with me whose names begin "brackenport supplier".

- include shared drives
- finish reading all results
- return candidate names and file references here
- say if the shared-drive search is incomplete

never edit cells or export files. if names are ambiguous, leave the choice to me.
```

**when**

alternate thursdays at 09:50

**needs**

google sheets connected with read only; allow only spreadsheet search

what comes back looks like this (an example)

```
brackenport supplier candidates
- brackenport supplier rates - west
- brackenport supplier contacts
2 file references ready to open.
```

## good jobs for it

- **recover supplier prices.** find a shared sheet after losing the email with its link.
- **resume planning.** collect starred spreadsheets changed since the project restarted.
- **find a project’s trackers.** search filenames beginning with its project code.
- **search beyond the title.** use a venue clue when you forget the spreadsheet name.

## before it runs

dusk bot counts **Search Spreadsheets** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Google Sheets asks for to run it: `drive`, `drive.appdata`, `drive.file`, `drive.meet.readonly`.

## how to start

1. **keep the lookup read only.** connect google sheets for this bot.
2. **allow search only.** limit its app actions to spreadsheet search.
3. **try the name’s beginning.** if that misses, try a content clue.
4. **open the closest candidate.** once it finds the right files, schedule the search and update the prefix as the project changes.

## limits worth knowing

- **a content match can come from the title.** read the cells separately before claiming a row contains your term.
- **name a shared drive when a familiar file is missing.** searches across shared drives can be incomplete; an empty list is not a full inventory.
- **trash stays out by default.** ask to include it when recovering a discarded tracker.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `query` | no | Search query to filter spreadsheets. |
| `order_by` | no | Sort order (comma-separated list for multi-field sorting). |
| `page_token` | no | Token for retrieving the next page of results. |
| `max_results` | no | Maximum number of spreadsheets to return (1-1000). |
| `search_type` | no | How to search: 'name' searches filenames only (prefix matching from the START of filenames), 'content' uses fullText search which searches file content, name, description, and metadata (Google Drive API limitation: cannot search content exclusively without also matching filenames), 'both' explicitly |
| `starred_only` | no | Whether to return only starred spreadsheets. |

from composio's catalog for Google Sheets (action `GOOGLESHEETS_SEARCH_SPREADSHEETS`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Google Sheets

- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

before

```
you remember "q3" at the start of the name.
nothing else.
```

after the bot

```
name search, prefix "q3": 4 files
shared drives included, though those results may be incomplete
you pick one and the bot reads it next
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. connect google sheets with read only
2. ask for filenames beginning with a familiar project name
3. request all candidates and any search gaps
4. choose the file before asking about its cells

if you remember only the middle of the name, say that. a prefix search will miss it.

## mistakes people make

**assuming content means cell contents only**

ask where the word matched. a title or description can cause the result.

**searching again when you already have the link**

give the bot the link and move on to the range you need.

## questions

### why does a word in the middle of the filename miss?

**name mode starts at the beginning.** ask the bot to search anywhere in the filename instead.

### does this read every row too?

**no, it finds spreadsheet files.** choose one, then ask to read the relevant cells with a separate action.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**make a pdf of the google sheets tab you chose** a pdf from the tab you actually need.](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**match receipts to card lines for an expense report** account for every line before filing.](https://dusk.bot/use-cases/expense-reports)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
