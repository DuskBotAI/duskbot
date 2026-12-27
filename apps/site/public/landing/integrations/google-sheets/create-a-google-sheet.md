---
title: "Create a Google spreadsheet with AI in the right folder"
description: "Start the month with a clearly named Google spreadsheet in the right folder. A bot creates the blank file and reports where it landed."
url: https://dusk.bot/integrations/google-sheets/create-a-google-sheet
---

# start a named google spreadsheet where it belongs

**start the month with a spreadsheet you can find by name.** a bot creates a blank google spreadsheet and places it in a drive folder.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/create-a-google-sheet#how-made)

give it a title and destination link; exact folder names can return choices. creation and filing can succeed separately, so recover the existing file after a failed move. ask for review before this write.

## what it does

**start a fresh file when the old one carries too much history.** this action creates a spreadsheet, not a new tab. a title is optional, but leaving it out gives you a default name.

folder names must match exactly. several matches return choices; no match returns an error. a folder link removes the naming guess. if filing fails after creation, recover the existing file before trying again.

add headers with [update spreadsheet values](https://dusk.bot/integrations/google-sheets/update-spreadsheet-values), then grow it row by row with [append values](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet).

see also: [create an email draft in outlook](https://dusk.bot/integrations/outlook/create-email-draft)

## when you would use it

- **separate a grant period.** give the new ledger its own name and location.
- **start workshop feedback cleanly.** create a blank file in the confirmed workshop folder.
- **leave old exhibition data behind.** make a fresh planning file rather than copying last year's rows.
- **prepare an expense tracker.** create the file now; add rows through a separate task.

## try it

paste this into a chat with your bot

```
on the first weekday of each month at 09:20, read the monthly tracker plan in the tallowmere guild expenses folder. use the current month's approved entry and skip it if that entry already links to a spreadsheet.

propose a title with the month and the destination folder. ask me before creating anything. return the file and whether folder placement succeeded. if filing fails, report the file you already made. never populate cells, share it or create another copy during recovery.
```

**when**

first weekday of the month at 09:20

**needs**

access to the monthly tracker plan; google sheets read and write with permission to create in the chosen folder

what comes back looks like this (an example)

```
monthly spreadsheet for leah

tallowmere guild expenses, november
creation: succeeded
folder placement: failed

file exists. no second copy created; cells remain empty.
```

## set it up

1. **allow file creation.** connect google sheets with read and write for this bot.
2. **give the name and destination.** if folder names repeat, choose the match or paste its link.
3. **put the pause in your request.** tell the bot to show the title and folder before creating anything.
4. **open the file in drive.** confirm its folder. pause the routine while recovering from a successful create and failed move.

see also: [create a folder in google drive](https://dusk.bot/integrations/google-drive/create-a-folder)

## how dusk bot handles it

dusk bot counts **Create a Google Sheet** as a change: it alters something in Google Sheets, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Sheets asks for to run it: `spreadsheets`, `drive.file`, `drive`.

## where it stops

- **build on the blank file next.** headers, values, formulas and validation need other actions.
- **partial names don't pick a folder.** exact names can return choices or no match.
- **recover the file after a failed move.** creation may already have succeeded; find that spreadsheet before making another.
- **local schedules need an awake machine.** misses under 12 hours run once when you return; older ones skip. dusk cloud runs on time.

## more a bot can do in Google Sheets

- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)
- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [search spreadsheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

before

```
"make a feedback sheet for the ridley workshop in the workshops folder"
two folders share that name.
```

after the bot

```
no file created yet
the bot shows both folders and asks which one
after your pick: a blank file, ridley workshop feedback
```

an illustration with made-up names and numbers.

## mistakes people make

**retrying after a failed folder move**

look for the spreadsheet already created. recover that file before making another.

**expecting a ready-to-use tracker**

creation gives you a blank file. request headers and values as a separate step.

## questions

### does this create a new file or a tab?

**a new spreadsheet file.** copying a tab into another existing spreadsheet uses a different action.

### can i tell it the folder name?

**yes, use the exact name.** multiple matches return choices. a folder link gives a clearer destination.

### should i retry if it says the folder move failed?

**find the spreadsheet first.** creation may have succeeded. repeating the whole job can leave an unwanted duplicate.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**how do i use ai to prepare an expense report?** two slips can still mean one train fare.](https://dusk.bot/use-cases/expense-reports)
- [**can ai fill out a web form from a spreadsheet?** see the answers before the bot types.](https://dusk.bot/use-cases/form-filling)
- [**watch the unit price on items you reorder** compare the pack you actually buy.](https://dusk.bot/use-cases/price-monitoring)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
