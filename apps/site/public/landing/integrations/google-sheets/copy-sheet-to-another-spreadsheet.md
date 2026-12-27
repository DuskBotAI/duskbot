---
title: "Copy a Google Sheets tab to another file with AI"
description: "Move a copy of one Google Sheets tab into an existing spreadsheet with a bot. Identify the source tab and destination file before creating the duplicate."
url: https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet
---

# copy one google sheets tab into another spreadsheet

**give the meeting its briefing tab without handing over the whole workbook.** the bot copies one google sheets tab into an existing destination spreadsheet.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet#how-made)

give it both file links, the direction and the tab name. the original stays put. the copy is a snapshot, so later source edits won't follow.

## copy sheet to another spreadsheet, in plain words

**hand over the useful tab without sending the whole workbook.** the bot finds the tab from its name and copies it into the destination file. say which link is the source and which is the destination.

the destination must already exist. this action can't choose a new tab name or copy just a few cells. those need separate steps. it's a snapshot: later edits to the source won't follow.

no destination yet? [create a google sheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet) makes one first. want a print-ready copy instead? use [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf).

## a routine to copy

paste this into a chat with your bot

```
every other wednesday at 15:10, find this fortnight's dated briefing tab in the research workbook. look in the steering workbook for an existing copy of that briefing.

if a copy exists, stop and tell me. otherwise show both file names and the dated tab here. ask me before copying the complete tab. never copy other tabs or rename anything.
```

**when**

alternate wednesdays at 15:10

**needs**

google sheets read and write; access to the source and permission to add a destination tab

what comes back looks like this (an example)

```
copy proposal

- source: ivo marsh's research workbook, this fortnight's briefing tab
- destination: willow bend steering
- scope: one complete tab

ready for you to approve this direction.
```

## good jobs for it

- **put the agenda where the meeting happens.** copy its prepared tab into the existing meeting workbook.
- **start a project from an agreed plan.** copy the planning tab from your template file.
- **hand over one report.** add the selected reporting tab to the review workbook.
- **experiment away from the original.** copy the worksheet into a separate analysis file.

## before it runs

dusk bot counts **Copy Sheet to Another Spreadsheet** as a change: it alters something in Google Sheets, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Sheets asks for to run it: `spreadsheets`, `drive.file`, `drive`.

see also: [search spreadsheets in google sheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets), [upsert rows in google sheets](https://dusk.bot/integrations/google-sheets/upsert-rows)

## how to start

1. **connect both files.** the bot needs google sheets read and write, plus access to source and destination.
2. **give both links.** say which direction to copy and name the tab.
3. **read the proposal.** require your yes before it adds the tab.
4. **inspect the first copy.** keep the routine only for fresh dated briefings. pause after a one-time handoff.

## limits worth knowing

- **similar tab names are easy to mix up.** use the exact one you want.
- **the whole tab goes across.** this action has no cell selection. choose another approach for an excerpt.
- **a retry can create another copy.** inspect the destination after a timeout before trying again.
- **copies grow apart.** later source edits do not update the destination. decide separately whether to copy again.

## more a bot can do in Google Sheets

- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)
- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [update spreadsheet values](https://dusk.bot/integrations/google-sheets/update-spreadsheet-values)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

before

```
template file: agenda tab.
destination: the quarterly review workbook, already created.
```

after the bot

```
agenda tab copied into the review workbook
the tab name follows google, not your choice
later edits to the template stay behind
```

an illustration with made-up names and numbers.

## mistakes people make

**expecting the copy to stay current**

treat it as a snapshot. later source edits need a separate update.

**retrying when the reply is unclear**

look in the destination first. the tab may already be there.

## questions

### does it copy the whole spreadsheet?

**no, just one tab.** the other tabs stay in the source file.

### can it make a new destination spreadsheet too?

**make that file first.** use **create a google sheet**, then give the new file link as the destination.

### can i choose the new tab name in the same request?

**this copy action cannot name it.** renaming needs another allowed action.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**match receipts to card lines for an expense report** account for every line before filing.](https://dusk.bot/use-cases/expense-reports)
- [**let a bot fill a web form up to the review screen** review the fields before you submit.](https://dusk.bot/use-cases/form-filling)
- [**watch the unit price on items you reorder** compare the pack you actually buy.](https://dusk.bot/use-cases/price-monitoring)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
