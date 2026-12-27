---
title: "Set a Google Sheets filter with AI for a specific table"
description: "Show the Google Sheets rows your team needs: name a table and condition, preview the range, then let a bot set its filter."
url: https://dusk.bot/integrations/google-sheets/set-basic-filter
---

# show the google sheets rows that match your question

**bring the unassigned applications to the top of the meeting.** the bot can filter or sort a chosen google sheets range using your condition.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/set-basic-filter#how-made)

name the tab and table, then ask for a preview. it needs write access because the filter changes the shared sheet. want your own list? ask for matching rows in chat.

## set basic filter, in plain words

**show the rows your team needs right now.** give the spreadsheet link, tab and columns. describe the condition in ordinary words, such as applications without a reviewer. the bot sets the filter.

for a private report, ask it to read values and list matches in chat. that leaves everyone else's sheet view alone.

want matches in chat only? [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values) reads them without a filter. to reorder rows for good, use [sort range](https://dusk.bot/integrations/google-sheets/sort-range).

## a routine to copy

paste this into a chat with your bot

```
on alternate mondays at 10:55, inspect the applications table in my linked rosehollow bursary sheet. propose a basic filter for rows whose reviewer field is empty. show the tab, range and condition here. ask me before setting it. after i agree, set the filter and report it here. never delete hidden rows or edit applicant details.
```

**when**

alternate mondays at 10:55

**needs**

google sheets with read and write for reading the table and setting its filter

what comes back looks like this (an example)

```
rosehollow bursary filter proposal
- tab: applications
- range: A1:H41
- condition: reviewer is empty
set this filter for the selection meeting?
```

## good jobs for it

- show applications with no reviewer before a selection session
- show confirmed orders in a bounded table before packing
- filter the working table to the region and status your team needs
- show only overdue invoices on the shared finance tab during a monday call

## before it runs

dusk bot counts **Set Basic Filter** as a change: it alters something in Google Sheets, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Sheets asks for to run it: `spreadsheets`, `drive.file`, `drive`.

## how to start

1. connect google sheets. allow table reading and setting a basic filter with read and write.
2. link the spreadsheet and name the tab and table. explain which values should count as empty.
3. ask for the proposed range and condition. keep "ask me before setting it" in the routine.
4. look at the visible rows after the change. **Pause** if the selection rules change before the next run.

## limits worth knowing

- **the filter belongs to the sheet.** it is not a private report inside dusk chat.
- **name the table and the rows you want.** the spreadsheet link alone leaves the bot guessing.
- **the filter stays after the bot leaves.** turn it off in sheets when the review ends.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `filter` | yes | The filter to set. |
| `spreadsheetId` | yes | The ID of the spreadsheet. |
| `responseRanges` | no | Limits the ranges included in the response spreadsheet. |
| `responseIncludeGridData` | no | True if grid data should be returned. |
| `includeSpreadsheetInResponse` | no | Determines if the updated spreadsheet resource appears in the response. |

from composio's catalog for Google Sheets (action `GOOGLESHEETS_SET_BASIC_FILTER`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Google Sheets

- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [search spreadsheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

before

```
applications tab, a1:f120.
reviewer column e is blank on some rows.
```

after the bot

```
filter on a1:f120: reviewer is empty
only the unassigned rows show
everyone with the sheet open sees the same view
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. connect sheets and paste the spreadsheet link
2. name the tab, table and condition you want
3. compare the proposed range with your table before agreeing

missing applications? look for an active filter before rebuilding the list.

## mistakes people make

**asking for a private list but allowing a sheet change**

request matching rows in chat when other people should keep their view.

**including the wrong table in the range**

match the tab and first and last columns to your table before setting the filter.

## questions

### does filtering delete rows that do not match?

**the rows stay in the file.** the filter hides non-matching rows. keep deletion actions out of this bot's allowance.

### can i get a list without changing the sheet filter?

**yes, ask for matches in chat.** the bot needs a value-reading action for that. set basic filter changes the spreadsheet itself.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**ask about the values in a specific google sheets range** the numbers from the range you chose.](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [**sort a google sheets range without splitting records** sort records with all their columns.](https://dusk.bot/integrations/google-sheets/sort-range)
- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**add new records to the end of a google sheets table** new entries after the table you chose.](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [**copy one google sheets tab into another spreadsheet** the briefing tab goes where you need it.](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [**start a named google spreadsheet where it belongs** a named spreadsheet with its location checked.](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
