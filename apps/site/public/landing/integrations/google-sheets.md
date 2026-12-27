---
title: "Google Sheets bot for stock reports, row updates and charts"
description: "Give a Google Sheets bot one tab to review. Get low-stock items with row numbers, prepare new intake rows or make a chart from the range you choose."
url: https://dusk.bot/integrations/google-sheets
---

# a google sheets bot that flags low stock by row

**a google sheets bot can tell you which stock lines need reordering and where to find them.**

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-sheets#how-made)

give it the inventory tab and the columns for available units and reorder level. ask for row numbers in chat. for edits, name the destination range and add “ask me before you change anything” to the routine.

## what a bot can do in Google Sheets

**tell the bot where headers end and formulas live.**

these actions find the right table and read its structure. they also let the bot update only the cells you intend.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search Spreadsheets | read | find the tracker by title before touching a similarly named file |
| Get spreadsheet info | read | read the workbook structure and find the inventory tab |
| Get sheet names | read | confirm the current tab names rather than guessing |
| Look up spreadsheet row | read | find the row for a particular order reference |
| Get Table Schema | read | inspect the table columns before preparing new entries |
| Update spreadsheet values | change | write agreed values to a named destination range |
| Append Values to Spreadsheet | change | add new records after existing entries instead of overwriting them |
| Create Chart in Google Sheets | change | make a chart from the range you selected |

composio, the connection service behind dusk bot's apps, lists **58 Google Sheets actions** (version 20261101_00, read 12 november 2026 [4]). dusk bot treats 16 as reads, 0 as sends and 42 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [airtable](https://dusk.bot/integrations/airtable), [clickup](https://dusk.bot/integrations/clickup), [mailchimp](https://dusk.bot/integrations/mailchimp), [form filling](https://dusk.bot/use-cases/form-filling)

## more things a bot can do in Google Sheets

- [append values to spreadsheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [copy a tab to another spreadsheet](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [create a spreadsheet](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [export sheet as pdf](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [get spreadsheet values](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)
- [search spreadsheets](https://dusk.bot/integrations/google-sheets/search-spreadsheets)
- [set a basic filter](https://dusk.bot/integrations/google-sheets/set-basic-filter)
- [set data validation](https://dusk.bot/integrations/google-sheets/set-data-validation-rule)
- [sort a range](https://dusk.bot/integrations/google-sheets/sort-range)
- [update spreadsheet values](https://dusk.bot/integrations/google-sheets/update-spreadsheet-values)
- [upsert rows](https://dusk.bot/integrations/google-sheets/upsert-rows)

## connect Google Sheets

1. open **Connected apps** in the sidebar.
2. pick Google Sheets and sign in on Google Sheets's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Google Sheets.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give the bot the tab and the actions it needs.**

in **connected apps**, sign in to google sheets and allow your spreadsheet bot to use it. google receives the sign-in. paste the spreadsheet reference into chat and name the tab.

for controlled updates, allow only the actions the job needs. don't grant the entire catalog.

## routines to copy

**the bot needs column meanings, not just a file link.** say what counts as an exception and where changes may go. each message below names the result you should get.

### stock exceptions

```
each monday at 9, read the inventory tab in my stock sheet. compare available units with each row's reorder level. list items below that level here, with row numbers. leave values and row order alone. if none are below it, say so in one line.
```

mondays at 09:00 · a list of stock exceptions with their row numbers

### intake rows

```
every weekday at 5, read new request files added today to the intake requests project folder. compare them with the intake sheet to skip existing requests. prepare new rows using the sheet's column names. show the rows here and wait for me to approve the append. append only the rows i choose. never overwrite existing requests or guess missing details.
```

weekdays at 17:00 · new rows for your review, then an append only after your yes

### weekly chart check

```
every friday at 2, read the weekly totals table in my sales sheet. report its covered dates and any empty weeks. propose a chart from only that table. wait for me to choose it before creating it. leave the source values alone.
```

fridays at 14:00 · a date coverage check and a chart to approve

see also: [price monitoring](https://dusk.bot/use-cases/price-monitoring), [typeform](https://dusk.bot/integrations/typeform)

## what it asks you first

**keep cell changes tied to the range you chose.** updates, sorting and charts do not automatically wait for an approval card. put "ask me before you change anything" in the editing job.

leave find and replace off a reading bot's exact action list. dusk counts it as a read even though it changes cells. some lookup-like actions count as writes. choose actions by what they do, rather than how their names sound.

## what it cannot do

- **a reading bot needs an exact action list here.** updates, appends and formatting need writes. find and replace is the exception: dusk counts it as a read, so leave it off.
- **"clean this up" doesn't name a safe range.** identify the tab, headers and cells to leave alone. read the proposed edits first.
- **a closed local app misses the monday check.** a run less than 12 hours late runs once on return. older runs skip.

## tell it what blank means

**tell the bot whether that blank means missing stock or none left.** name the columns with formulas too. ask for the source range beside each finding so you can open the row that needs attention.

working from a file dropped in chat? see [excel files](https://dusk.bot/integrations/excel). that is a different route from a connected spreadsheet.

## start the chart with the right transactions

**a missing transaction stays missing in a beautiful chart.** if the question starts with billing records, read [stripe](https://dusk.bot/integrations/stripe) before planning the update.

connect [google drive](https://dusk.bot/integrations/google-drive) separately for other source files. say which source wins when figures disagree.

## what it looks like

before

```
nina sees a blank stock cell and a zero stock cell. both look low.
```

after the bot

```
stock review
- blank: missing count, ask the owner
- zero: compare with reorder level

next step: ask the owner for the missing count.
```

an illustration with made-up names and numbers.

## mistakes people make

**asking it to clean the whole workbook**

name one range and the columns it must leave alone.

**assuming blank means zero**

say whether blanks mean missing, zero or not applicable.

**allowing find and replace on a reading bot**

remove it from the exact action list; dusk counts it as a read.

## questions

### can claude or chatgpt update my google sheet?

**yes, through a bot using your chosen ai.** it needs the connected account, permission for that write and a clear destination range.

### does it ask before changing a cell?

**not automatically.** cell edits sit outside the send approval rule. include the ask-first line and keep the allowed actions narrow.

### can it just tell me which rows look wrong?

**yes. keep the result in chat.** ask for row numbers and reasons, and tell it to leave source values alone.

### can a spreadsheet bot find an order if i don't know the row number?

**give it the order reference and the range to search.** the row lookup returns the first match. if an order can span several rows, ask the bot to read the whole range before it totals the order.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines and missed runs](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**match receipts to card lines for an expense report** account for every line before filing.](https://dusk.bot/use-cases/expense-reports)
- [**gemini scheduled actions: how to set one up, and the limit of 10** 10 schedules, ready up to an hour early.](https://dusk.bot/guides/gemini-scheduled-actions)
- [**a gmail assistant that sorts, drafts and briefs you** what a bot can really do in your inbox.](https://dusk.bot/integrations/gmail)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
