---
title: "Add Google Sheets dropdowns and validation with AI"
description: "Ask a bot to add dropdowns, number checks or formula validation to a Google Sheets range. Choose rejection or warnings and include filtered rows deliberately."
url: https://dusk.bot/integrations/google-sheets/set-data-validation-rule
---

# give a google sheets column the choices your team uses

**stop a status column becoming five spellings of the same thing.** a bot can add dropdowns, number checks or formula rules to a google sheets range.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-sheets/set-data-validation-rule#how-made)

choose warnings or rejection. name the spreadsheet, tab and cells. these edits don't automatically ask first, so tell the bot to show the range before changing it.

## where it helps

- **booking status:** limit choices to held, confirmed or cancelled.
- **expenses:** offer the categories your team agreed.
- **quantities:** require entries to meet a number rule.
- **an old dropdown:** remove its rule from the exact cells you name.

## the short version

**one clear rule beats another cleanup.** use a fixed list, choices from another range, or a condition each entry must meet.

- set applies the rule
- clear removes the rule, leaving cell contents alone
- strict validation rejects wrong entries by default

name the cells, such as bookings!d2:d40. the bot finds the tab and handles google's numbering.

old entries keep their typos. read them with [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values), then correct them with [update spreadsheet values](https://dusk.bot/integrations/google-sheets/update-spreadsheet-values).

## step by step

1. **connect the sheet.** allow read and write for its details and entry rules.
2. **name the cells.** paste the file link, tab and range. the bot finds the tab.
3. **choose the behaviour.** rejection or warnings? filtered rows too? ask to see the choices before any edit.
4. **test the rule.** try one valid and one invalid entry. edit the routine if it reaches too far.

## send this to your bot

paste this into a chat with your bot

```
every tuesday at 08:40, read the bookings tab in my workshop sheet. find the last filled row. inspect column d from row 2 to that row. propose extending the dropdown only where needed, with held, confirmed and cancelled as the choices. reject invalid entries and include filtered rows. show the range here and ask me before you change anything. leave existing values and the header alone. if the rule already covers the rows, stay quiet.
```

**when**

tuesdays at 08:40

**needs**

google sheets read and write for inspecting the sheet and changing entry rules

what comes back looks like this (an example)

```
rosa's workshops: dropdown proposal
- range: bookings!d2:d40
- choices: held, confirmed, cancelled
- wrong entries: reject
- filtered rows: include

proposed range ends at row 40; the header and existing values stay.
```

see also: [upsert rows in google sheets](https://dusk.bot/integrations/google-sheets/upsert-rows)

## what can go wrong

- **one row off can catch the header.** read the proposed range before agreeing.
- **filtered rows stay out by default.** ask to include them if every row needs the rule.
- **name the allowed entries.** a rule needs choices, a source range or a clear number condition.
- **clear removes the rule.** it doesn't empty the cells or correct their values.

## permissions and asking first

dusk bot counts **Set Data Validation Rule** as a change: it alters something in Google Sheets, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Sheets asks for to run it: `spreadsheets`, `drive`, `drive.file`.

## more a bot can do in Google Sheets

- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)
- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [search spreadsheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets)

[everything a bot can do in Google Sheets](https://dusk.bot/integrations/google-sheets)

## what it looks like

before

```
bookings!d2:d40 holds free text.
conf, confirmed and cnfrmd all mean the same.
```

after the bot

```
dropdown on d2:d40: held, confirmed, cancelled
new wrong entries get rejected
old typos stay until you fix them
```

an illustration with made-up names and numbers.

## mistakes people make

**including the header**

start at row 2 when row 1 holds column names.

**forgetting filtered rows**

ask to include them if the rule belongs on every row.

**expecting old typos to fix themselves**

review existing values separately.

## questions

### can it warn people instead of blocking an entry?

**yes. ask for warnings.** strict rules reject wrong entries by default. warnings let people keep what they typed.

### can dropdown options come from cells on another tab?

**yes. give both ranges.** name the cells holding the choices and the cells receiving the dropdown.

### does setting validation correct values already in the column?

**no. it changes the rule.** review existing values separately; a dropdown won't repair earlier entries.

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
