---
title: "Sort Google Sheets rows with AI using clear column rules"
description: "Ask a bot to sort a bounded Google Sheets range by one or more columns. Keep headers and related cells together and approve the row order first."
url: https://dusk.bot/integrations/google-sheets/sort-range
---

# sort a google sheets range without splitting records

**put dispatch in due-date order, with every customer still beside their own job.** the bot can sort a google sheets range by several columns.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/sort-range#how-made)

later rules break ties, such as customer name after due date. include the full width of each record, with headers and totals outside. ask it to show the range and wait before reordering.

## what it does

**a date must travel with its customer and quantity.** sorting one column can separate values that belong together. give the bot the sheet link, tab and full record width.

keep headers and totals outside the range. name the last row or ask the bot to find where records end.

put rules in order: due date first, customer second. the second rule only breaks ties in the first.

rows still arriving? sort after [append values](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet) adds them. want a temporary view, not a new order? use [set basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter).

see also: [dropbox inbox folder sort](https://dusk.bot/routines/dropbox-inbox-folder-sort), [upsert rows in google sheets](https://dusk.bot/integrations/google-sheets/upsert-rows)

## when you would use it

- **put dispatch in order.** sort by due date, then customer for matching dates.
- **find attendees faster.** alphabetise complete records while leaving the header above.
- **group the job list.** sort by stage, then scheduled date within each stage.

## try it

paste this into a chat with your bot

```
every thursday at 16:30, inspect the dispatch tab in the ottervale joinery spreadsheet. find all current job records and include every record column. exclude the header and totals. propose sorting by due date ascending, then customer ascending. show the exact range and both rules here. ask me before you change anything and wait for agreement. sort only that range, then confirm completion here. never sort one record column on its own.
```

**when**

thursdays at 16:30

**needs**

google sheets read and write for inspecting and sorting the agreed range

what comes back looks like this (an example)

```
ottervale dispatch sort proposal
records: dispatch a2:f24
first: due date, earliest first
then: customer, a to z
header and totals excluded. waiting before reordering.
```

## set it up

1. **limit the access.** connect sheets with read and write for inspection and sorting.
2. **describe the table.** include its link, tab, full record width and where records end.
3. **choose rule priority.** name directions and tie-breakers. require a range preview and your agreement.
4. **follow a familiar customer.** their date and quantity should travel with them. pause the routine if the layout changes.

## how dusk bot handles it

dusk bot counts **Sort Range** as a change: it alters something in Google Sheets, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Sheets asks for to run it: `spreadsheets`, `drive.file`, `drive`.

## where it stops

- **everything in the range moves.** include full rows of record data and leave headers and totals out.
- **rule order changes the answer.** customer first gives a different queue from due date first.
- **follow the data after sorting.** open a familiar customer’s row and confirm its date still belongs to it.

## more a bot can do in Google Sheets

- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [search spreadsheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

an invented dispatch example

before

```
otto sorts only the due-date column. the dates no longer sit beside their own customers.
```

after the bot

```
the proposed range covers dispatch a2:f24, with the header and totals outside. each complete record moves together.
```

an illustration with made-up names and numbers.

## mistakes people make

**sorting only the date column**

include the customer, quantity and every other record column.

**letting the header join the sort**

preview the first and last rows before allowing the change.

## questions

### can it sort by two columns?

**yes.** put the rules in priority order. the second breaks ties where the first column has matching values.

### will sorting wait for me to approve it?

**only if you tell the bot to wait.** the sending setting does not pause this edit. include an ask-before-changing instruction.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**match receipts to card lines for an expense report** account for every line before filing.](https://dusk.bot/use-cases/expense-reports)
- [**let a bot fill a web form up to the review screen** review the fields before you submit.](https://dusk.bot/use-cases/form-filling)
- [**watch the unit price on items you reorder** compare the pack you actually buy.](https://dusk.bot/use-cases/price-monitoring)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
