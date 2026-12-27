---
title: "Read Google Sheets cell values with AI from a set range"
description: "Read a chosen Google Sheets range with a bot, using calculated values or formulas. Set the exact file, tab and range, and understand its dusk bot access rule."
url: https://dusk.bot/integrations/google-sheets/get-spreadsheet-values
---

# ask about the values in a specific google sheets range

**get the figures for your decision without digging through the workbook.** name the file, tab and cells.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values#how-made)

the bot can read displayed figures, raw calculated values or formulas from that range. dusk labels this lookup as a write, so allow read and write and limit the bot to this retrieval action.

## get spreadsheet values, in plain words

**get the number, or find out how the sheet got it.** choose what your question needs. paste the sheet link and name the tab and cells, such as 'cost review, a1 to d12'.

- displayed values are the default, including currency and date formatting
- raw calculated values suit arithmetic
- formulas show how the sheet gets its answer

for dates, choose readable dates or raw numbers.

lost the link? [search spreadsheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets) finds the file. spotted a wrong figure? [update spreadsheet values](https://dusk.bot/integrations/google-sheets/update-spreadsheet-values) fixes it as its own change.

## a routine to copy

paste this into a chat with your bot

```
every tuesday at 14:05, read a1:d12 on the cost review tab in the linked lunecrest print sheet. use raw calculated values to compare paper and binding costs. name the range beside the result here. show blanks separately from zero. never update cells or reorder rows. ask before reading beyond that range.
```

**when**

tuesdays at 14:05

**needs**

google sheets read and write, limited to get spreadsheet values

what comes back looks like this (an example)

```
lunecrest print, cost review a1:d12
paper: 180
binding: 95
difference: 85
blank delivery cost excluded. no cells changed.
```

## good jobs for it

- read a quoted price table without editing its source
- explain formulas in a small costing range
- compare a monthly summary without bringing in the whole workbook
- read a long sign-up tab in row chunks when one request would be too large

## before it runs

dusk bot counts **Get spreadsheet values** as a change: it alters something in Google Sheets, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Sheets asks for to run it: `drive`, `drive.readonly`, `drive.file`, `spreadsheets`.

**give it the lookup, keep the editing tools out.** allow this retrieval action only. reading a range needs no sorting or cell updates.

## how to start

1. connect sheets with **read and write**, allowing only this lookup action
2. paste the file link and name the tab and exact cells
3. ask for figures or formulas to match your question
4. compare one result with the sheet, then edit the schedule card if needed

## limits worth knowing

- **copy the tab name from the sheet.** a spelling mismatch can stop the lookup.
- **huge ranges can fail.** ask the bot to read a few hundred rows at a time.
- **use calculated values to do the maths.** formulas show the workings; readable dates save you from puzzling over raw date numbers.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `range` | yes | The A1 notation or R1C1 notation of the range to retrieve values from. |
| `spreadsheet_id` | yes | The unique identifier of the Google Spreadsheet from which to retrieve values. |
| `end_row` | no | 1-based row number to stop reading at (inclusive). |
| `start_row` | no | 1-based row number to start reading from (inclusive). |
| `major_dimension` | no | The major dimension for results. |
| `value_render_option` | no | How values should be rendered in the output. |

from composio's catalog for Google Sheets (action `GOOGLESHEETS_VALUES_GET`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Google Sheets

- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [update spreadsheet values](https://dusk.bot/integrations/google-sheets/update-spreadsheet-values)
- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

before

```
cost review!b2:b6 shows "£1,200" as formatted text.
you want a total.
```

after the bot

```
raw values: 1200, 450, blank, 980, 310
the blank listed on its own
total of the four filled cells: 2940
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. paste the spreadsheet link
2. name one tab and a small range
3. ask for raw figures or formulas
4. compare one returned cell with the sheet

include the column headings. 180 means little until you know what it pays for.

## mistakes people make

**treating an empty cost as zero**

tell the bot to list blanks separately and leave them out of totals.

**doing arithmetic on displayed currency text**

ask for raw calculated values first.

**reading a huge tab in one go**

ask for rows in chunks, such as 1 to 500 then 501 to 1000. one giant read can fail.

## questions

### can it show formulas instead of the displayed totals?

**yes, ask for formulas.** ask for calculated values instead when you want to compare the resulting figures.

### why is read-only access refusing a cell lookup?

**dusk classifies this lookup as a change.** give read and write access, then restrict it to this action. that keeps cell edits out.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**show the google sheets rows that match your question** the rows your next meeting needs.](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [**sort a google sheets range without splitting records** sort records with all their columns.](https://dusk.bot/integrations/google-sheets/sort-range)
- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**add new records to the end of a google sheets table** new entries after the table you chose.](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [**copy one google sheets tab into another spreadsheet** the briefing tab goes where you need it.](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [**start a named google spreadsheet where it belongs** a named spreadsheet with its location checked.](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
