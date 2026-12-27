---
title: "Find Excel workbooks in OneDrive with AI by asking"
description: "Find Excel workbooks in OneDrive by name or project, including shared files. Pick the right copy before asking a bot to read its cells."
url: https://dusk.bot/integrations/excel/search-drive-files
---

# find the excel workbook before reading its cells

**get the right workbook without opening every file named final.** give the bot a name fragment or project phrase.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/excel/search-drive-files#how-made)

it searches onedrive, including shared files if you ask, and lists matching excel files. pick the copy you want, then ask it to read the cells. the search itself opens and changes nothing.

## what it does

**you remember the project. the bot finds the file.** a search can match names, file details or content. name another drive if your default isn't the right one.

- include shared files, or search only your own folders
- ask for xlsx and xlsm if other files clutter the results
- choose a workbook before asking a separate excel action to read its cells

found the right workbook? [add table](https://dusk.bot/integrations/excel/add-table) can turn its raw cells into a proper table.

## when you would use it

- find an old installation budget when only the project name rings a bell
- track down a shared costing workbook outside your own folders
- compare matching xlsx and xlsm files before choosing the report source
- find a staff roster by a name inside it, since search reads file content as well as titles

## try it

paste this into a chat with your bot

```
on the first of each month at 9, search my onedrive for excel files with "timesheet" in the name. include files shared with me. keep going until onedrive has no more results. list names and available file details here. flag files for the current month and any unclear matches. never open or change workbooks.
```

**when**

the 1st of each month at 9:00

**needs**

excel connected; read only is enough for this search

what comes back looks like this (an example)

```
timesheet workbooks
- timesheets-2026.xlsx
- timesheets-november-contractors.xlsm: matches this month
which copy should i read?
```

## set it up

1. connect excel in **Connected apps**. give this finder read only access.
2. give a name fragment and say whether shared files belong in the search.
3. name the file types you want. tell it to follow the results to the end before reporting no matches.
4. pick the right copy before requesting cell values. **Edit** changes the routine search.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `query` | yes | Search query text to find items (e.g., filename like 'roster.xlsx' or partial name). |
| `top` | no | Maximum number of items to return. |
| `scope` | no | Search scope: 'drive' searches entire drive including items shared with current user; 'root' searches within user's drive hierarchy only. |
| `drive_id` | no | ID of the drive to search (use 'me' for the user's default drive in delegated auth, or a specific drive ID). |
| `skip_token` | no | Opaque pagination token from a previous response's next_link URL ($skiptoken value). |
| `file_extensions` | no | Optional list of file extensions to filter results (e.g., ['.xlsx', '.xlsm']). |

from composio's catalog for Excel (action `EXCEL_SEARCH_FILES`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Search Drive Files** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Excel asks for to run it: `Files.Read`, `Files.ReadWrite`, `Files.Read.All`, `Files.ReadWrite.All`.

## where it stops

- **look in onedrive for this job.** local folders and google drive need a different search.
- **keep going after an empty result.** excel filters each batch separately. the next batch may hold your workbook.

## more a bot can do in Excel

- [add table](https://dusk.bot/integrations/excel/add-table)

[everything a bot can do in Excel](https://dusk.bot/integrations/excel)

## what it looks like

before

```
halden asks for "the roof budget".
three files match: roof-budget.xlsx, roof-budget-old.xlsm and a pdf quote.
```

after the bot

```
filtered to xlsx and xlsm: two workbooks
both shown with their folders
the pdf quote left out
halden picks roof-budget.xlsx before any figures are read.
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. connect excel with read only access
2. ask: "find my november timesheet workbooks, including shared files"
3. compare the names and file details before picking one

final-final.xlsx still needs a project and a month. filenames get optimistic.

## mistakes people make

**opening the first similar filename**

ask which folder and project it belongs to before reading figures.

**calling an empty result the end**

ask it to keep going until onedrive has no further results, even after an empty batch.

**reading a short batch as "that's all"**

the file type filter runs on each batch, so a batch can come back short. keep going to the end.

## questions

### can it find an excel file someone shared with me?

**yes, if your account can see it.** ask to include shared files. say "only my own files" for a narrower search.

### does this search inside spreadsheet rows?

**find the workbook, then ask about its rows.** content can match the file search, but a separate action reads the table or cells.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Excel toolkit (catalog version 20261103_00)](https://docs.composio.dev/toolkits/excel), checked 12 november 2026

## read next

- [**an excel bot for the workbook you actually mean** connected workbooks or a file in chat.](https://dusk.bot/integrations/excel)
- [**ai file organizer for sorting one project folder** one folder, a backup, a plan first.](https://dusk.bot/use-cases/file-organizer)
- [**make a real excel table from the range you choose** a table with its boundaries agreed.](https://dusk.bot/integrations/excel/add-table)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
