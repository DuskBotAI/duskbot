---
title: "Export a Google Sheets tab as PDF with AI"
description: "Export one Google Sheets tab or rectangular range as PDF. Choose orientation and gridlines, then open the file to spot tiny text and awkward page breaks."
url: https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf
---

# make a pdf of the google sheets tab you chose

**get a printable roster without exporting the budget beside it.** a bot can export one google sheets tab or rectangle as a pdf.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf#how-made)

give the original sheet link and tab name, then choose portrait, gridlines or fit to width. dusk counts export as a change, so it needs read and write access. your source cells stay untouched.

## what it does

**get the right rows onto readable pages.** paste the normal sheet link and name the tab or rectangle. the export works on that selection rather than guessing which workbook content you want.

choose orientation, margins, sheet names and repeated frozen rows. google leaves some print settings, including margins, unclear. fit to width can still leave tiny text. open the pdf at normal size.

the pdf shows the tab as it stands. put rows in order with [sort range](https://dusk.bot/integrations/google-sheets/sort-range) first if the order matters.

## when you would use it

- **print the duty roster alone.** keep budget tabs out of the export.
- **show only the quote that matters.** choose its approved rectangle for review.
- **give a wide attendance table room.** try landscape.
- **file a clean totals table.** turn gridlines off for the pdf.

## try it

paste this into a chat with your bot

```
every tuesday at 15:45, open the fernwater production spreadsheet saved in the production folder. confirm the rehearsal roster tab and export its current version as a landscape pdf. fit it to width and repeat frozen rows. ask me before exporting. put the pdf here for me to read. never include other tabs, change cells or email the result.
```

**when**

tuesdays at 15:45

**needs**

google sheets connected with read and write for pdf export; access to the production folder containing the spreadsheet link

what comes back looks like this (an example)

```
fernwater rehearsal roster
tab: rehearsal roster
layout: landscape, fit to width, frozen rows repeated
pdf attached. open it at normal size to read the column headings.
```

## set it up

1. connect google sheets with read and write. allow the pdf export action.
2. paste the original sheet link with the chosen tab open. published viewing links won't work.
3. name the tab or whole cell block and choose orientation. ask for review before export if wanted.
4. open the pdf. look for clipped edges and awkward page breaks before keeping the schedule.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `sheet_id` | yes | Numeric ID of the sheet tab to export (the gid in a Sheets URL), not the tab title or spreadsheet ID. |
| `spreadsheet_id` | yes | Google Sheets spreadsheet ID or original docs.google.com Sheets URL, not the spreadsheet title. |
| `portrait` | no | Whether to use portrait orientation, mapped to portrait. |
| `top_margin` | no | Top margin passed to the sample-backed top_margin control. |
| `left_margin` | no | Left margin passed to the sample-backed left_margin control. |
| `fit_to_width` | no | Value for the sample-backed fitw PDF print control. |

from composio's catalog for Google Sheets (action `GOOGLESHEETS_EXPORT_SHEET_AS_PDF`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Export Sheet as PDF** as a change: it alters something in Google Sheets, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Sheets asks for to run it: `drive`, `drive.readonly`, `spreadsheets`, `spreadsheets.readonly`.

## where it stops

- **copy the link from the right tab.** it tells the bot which one to export.
- **published viewing links won't work.** use the original spreadsheet link, not a /d/e/ address.
- **give the whole rectangle.** say `a1:f30` rather than asking the bot to guess the edge.
- **look at the margins in the pdf.** google leaves some print settings unclear, so the file itself is your guide.

## more a bot can do in Google Sheets

- [search spreadsheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets)
- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

before

```
duty roster tab, the gid in its link is 418.
wide table, eight columns.
```

after the bot

```
landscape pdf, gridlines off
sheet name printed on top
frozen header row repeated on each page
budget tabs left out
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. open the tab you want and copy its normal link
2. ask for that tab as a landscape pdf
3. choose gridlines and repeated frozen rows
4. open the file at normal size and read the smallest text

repeat frozen rows when the reader needs column headings on every printed page.

## before you share the pdf

- only the intended tab or rectangle appears
- the smallest text is readable
- headings and page breaks make sense
- no source cells changed

## mistakes people make

**copying a published viewing link**

open the original spreadsheet and copy its link instead.

**trusting fit to width**

open the pdf at normal size. fitting everything can make it unreadable.

## questions

### can i export only part of a tab?

**yes. give a rectangular range.** name the whole block, such as `a1:f30`, so the bot doesn't guess where your table ends.

### will asking every time for sends approve this export?

**no. dusk treats export as a change.** put 'ask me before exporting' in the routine if you want that checkpoint.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**find the google spreadsheet before opening its rows** find the spreadsheet before the cell work.](https://dusk.bot/integrations/google-sheets/search-spreadsheets)
- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**match receipts to card lines for an expense report** account for every line before filing.](https://dusk.bot/use-cases/expense-reports)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
