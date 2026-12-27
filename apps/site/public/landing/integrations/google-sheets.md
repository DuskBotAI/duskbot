---
title: "How to use a Google Sheets bot with Claude or ChatGPT"
description: "Read and update Google Sheets from chat. Copy a stock report prompt, flag missing counts and see how to review a change before it overwrites a formula."
url: https://dusk.bot/integrations/google-sheets
---

# how do i use a google sheets bot from chat?

open **Connect apps** in dusk bot and sign in to google sheets. [1] the desktop app costs $0 for personal use or $12 a month for work, plus any ai charges. [4] [14]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-sheets#how-made)

paste the sheet link and ask claude or chatgpt which rows fall below their reorder level. [5] choose **Ask for approval** to review cell edits first. [3]

## what a bot can do in Google Sheets

**ask your google sheets bot to separate low stock from missing counts.** zero means you're out. a blank might mean nobody counted the envelopes.

```
read Inventory!A1:C100 with grid data. row 1 has headers.
A is the item, B is available units and C is the reorder level.
for each item, flag blank or text values in B or C by cell address.
when both are numbers, list the item, row and values only if B is below C.
treat zero as a count. reply in chat and leave the sheet unchanged.
```

to highlight rows in place, [use a sheets formula](https://dusk.bot/integrations/google-sheets#can-google-sheets-flag-low-stock-without-a-bot). to fix a formula in the open file, [use the claude sidebar](https://dusk.bot/integrations/google-sheets#how-do-i-use-claude-in-google-sheets).

dusk bot is a desktop app for running ai bots. [5] for a report without edits, give the bot an exact list of actions. include only **Get Spreadsheet by Data Filter**. leave **Find and Replace** off. it changes cells. [16] read-only access blocks it, but **Ask for approval** treats it as a read and doesn't ask first.

the sending instructions below assume you've chosen **Ask every time**. [3]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get Spreadsheet by Data Filter | read | read `Inventory!A1:C100` with grid data to see the cell values |
| Search Spreadsheets | read | find a file by title. if a shared drive search misses it, paste the link |
| Get spreadsheet info | read | confirm the file title and tab details. by default this leaves out cell values |
| Get sheet names | read | copy the exact tab name, including spaces. the list includes hidden tabs by default |
| Look up spreadsheet row | read | find the first row with an exact order reference |
| Get Table Schema | read | infer columns from a sample. for new routines, read the headers directly because this action is deprecated |
| Get spreadsheet values | change | read the formulas behind the figures. dusk bot classifies this lookup as a change |
| Update spreadsheet values | change | replace a count in `Inventory!B7`. extra values can overwrite adjacent cells |
| Append Values to Spreadsheet | change | add requests after the last row of the table in the range you name |
| Create Chart in Google Sheets | change | plot weekly sales from one continuous range, with dates in the first column |

composio, the connection service behind dusk bot's apps, lists **58 Google Sheets actions** (version 20261101_00, read 12 november 2026 [16]). dusk bot treats 16 as reads, 0 as sends and 42 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [mailchimp](https://dusk.bot/integrations/mailchimp), [price monitoring](https://dusk.bot/use-cases/price-monitoring)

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

**link your own composio account once under Connect apps.** choose the bot that needs google sheets and pick its allowed actions. [1]

before scheduling a report, ask for the file title and one count you know. if the tab name contains spaces, put it in single quotes, as in `'Shop stock'!B7`.

## routines to copy

**paste the sheet link with the message you want to use.** change the tab names to match yours. to try it now, open the routine in the bot's side panel and select **Run now**. [2]

if your chart uses [stripe](https://dusk.bot/integrations/stripe) figures, compare the transactions first. connect [google drive](https://dusk.bot/integrations/google-drive) separately for other source files. tell the bot which source wins if totals disagree.

### what needs reordering on monday?

```
every monday at 9 am, read Inventory!A2:C with grid data. for each item in A, flag available units in B below its reorder level in C. include row numbers and both figures. list missing counts or levels separately. leave cells and row order unchanged. if both lists are empty, say so in one line.
```

mondays at 09:00 · a reorder list and the cells that need a count

### which requests are new?

```
every weekday at 5 pm, read today's new files in the intake requests project folder. compare request IDs with the Intake tab and each other. skip duplicates. flag missing details. show complete new rows in header order. ask me before you change anything. reread the IDs and append only approved rows. never overwrite a request.
```

weekdays at 17:00 · rows to review before you [add them to the intake sheet](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)

### are any weeks missing from the sales figures?

```
every friday at 2 pm, read the weekly totals table in my sales sheet. report the first and last dates. flag missing weeks and blank totals. keep zero sales as zero. show me the range you would use for a line chart. ask me before you change anything. create the chart only if i agree. leave the source values alone.
```

fridays at 14:00 · a date range, missing weeks and a proposed chart

see also: [airtable](https://dusk.bot/integrations/airtable)

## what it asks you first

**choose Ask for approval to review cell edits.** a new bot starts on **Full access**. [3] with write access, it can change cells, sort rows and create charts without asking. add “ask me before you change anything” to editing routines too.

on **Full access** with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to review each one first. [3]

that rule doesn't cover a **Send** button the bot clicks on a web page.

see also: [clickup](https://dusk.bot/integrations/clickup)

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

in this setup, the top setting pauses sheet edits for approval. the lower one pauses sends through connected apps.

## what it cannot do

- **keep an oversized update inside the range you typed.** the update action adjusts the range to fit the values. review the number of rows and columns before approving. [16]
- **react the moment a row arrives on a new installation.** choose how often the bot looks for new entries, such as every 15 minutes.
- **run locally while your computer sleeps or the app is closed.** if the report is less than 12 hours late, dusk bot runs it once when you return. it skips older runs. dusk cloud wakes up for scheduled reports. [2] [6]

see also: [form filling](https://dusk.bot/use-cases/form-filling)

## how do i use claude in google sheets?

**for help with a formula in an open sheet, use claude for google workspace.** by default, the sidebar shows the proposed change and waits for your approval. [7]

| what you need | what to use | monthly price |
| --- | --- | --- |
| read a sheet in claude chat | google drive connector | $0 on claude free [8] [9] |
| fix formulas inside google sheets | claude for google workspace, in beta | $20 on claude pro [7] [9] |
| schedule a report with your choice of ai | dusk bot on your computer | $0 for personal use or $12 for work, plus any ai costs [4] [14] |

1. install [claude from the google workspace marketplace](https://workspace.google.com/marketplace/app/claude/12459801340) and reload your sheet. [10] [7]
2. open **Extensions**, **Claude**, then **Open Claude**. review google's permissions and sign in to claude. [7]
3. select the formula cell and ask “does this total count any row twice?” leave **Ask before edits** on. [7]

closing the sidebar stops the task. google limits each operation to 6 minutes, so split long jobs by tab. [7]

**to edit from claude chat**, click **+**, open **Connectors** and turn on **Google Sheets**. paste your sheet link. google drive finds the file. the separate sheets connector edits it. [8]

in dusk bot, claude runs through claude code. [5] individual plans that include claude code start at pro. [9]

## can google sheets flag low stock without a bot?

**yes. use conditional formatting to highlight the rows in place.** select `A2:C100` in the inventory tab. open **Format**, then **Conditional formatting**. under **Format cells if**, choose **Custom formula is**. [11]

```
=AND(ISNUMBER($B2),ISNUMBER($C2),$B2<$C2)
```

pick a colour and click **Done**. [11] the rule highlights a row when available units in B fall below the reorder level in C. zero counts. blanks and numbers stored as text stay uncoloured. [12] [13]

## how do i update one row without overwriting a formula?

**ask the bot to stop if the destination contains a formula.** look up the item again in case someone sorted the sheet after the report. [16]

```
find envelopes in column A of Inventory. stop unless exactly one row matches.
show me the address in column B, the old count and the proposed count of 18.
stop if the cell contains a formula. ask me before you change anything.
after i agree, confirm the item is still there. update only that cell and read it back.
```

for new requests, append rows instead. if an append times out, look for the request ID before trying again. a second append can duplicate it.

## how do i sort or share the report without changing the original?

**copy the whole tab to a separate spreadsheet before sorting.** if you only need part of the report, give the bot the original sheet link and a range to export as a pdf. [16]

- ask for a new spreadsheet if you want a separate file. adding another `Inventory` tab can create `Inventory_2` in the original.
- sort all the columns that belong together. leave out headers and totals.
- a basic filter affects everyone. to filter only your view, open **Data** in google sheets and choose **Create filter view**. [15]
- when adding a dropdown, ask to include filtered rows. the validation rule skips those rows by default. [16]

## which rows should appear in the stock report?

**reorder the labels and ask for an envelope count.** the tape is exactly at its reorder level, so it stays off both lists.

inventory tab

```
row  item       units  reorder
  2  labels        0        5
  3  envelopes              8
  4  tape          4        4
```

report in chat

```
reorder
row 2 · labels · 0 left, below 5

missing count
B3 · envelopes · ask the owner
```

an illustration with made-up names and numbers.

## questions

### can chatgpt update a google sheet through dusk bot?

yes. choose chatgpt for your spreadsheet bot and allow **Update spreadsheet values** on the google sheets connection. [5] [1] name the tab, destination range and formula columns to leave alone. appending rows and changing formatting need their own write actions. [16]

### can a spreadsheet bot find an order without a row number?

yes. give it the order reference and the range to search. **Look up spreadsheet row** returns the first match. if one order spans several rows, ask for every matching row in the range before totalling it.

### do i need a google sheets mcp server?

no. dusk bot can connect to google sheets through your own composio account. if you already have an mcp server you trust, add it under **Plugins**, then **MCP servers**. [1]

### why can't i see claude in the extensions menu?

if the file ends in `.xlsx`, choose **File**, then **Save as Google Sheets**. for a google sheet, reload it and confirm you installed claude with the same google account. your workspace administrator may need to allow the add-on. [7] for a one-off review, you can also drop an [excel file](https://dusk.bot/integrations/excel) into dusk bot chat. [1]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines and missed runs](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
5. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
6. [dusk bot docs, scheduled work on dusk cloud](https://dusk.bot/docs/dusk-cloud)
7. [anthropic, the claude sidebar in google sheets](https://support.claude.com/en/articles/16951679-use-claude-in-google-docs-sheets-and-slides), checked 28 december 2026
8. [anthropic, google workspace connectors and live editing](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors), checked 28 december 2026
9. [anthropic, claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
10. [google workspace marketplace, claude by anthropic](https://workspace.google.com/marketplace/app/claude/12459801340), checked 28 december 2026
11. [google sheets, custom formulas for conditional formatting](https://support.google.com/docs/answer/78413?hl=en), checked 28 december 2026
12. [google sheets, ISNUMBER and numbers stored as text](https://support.google.com/docs/answer/3093296?hl=en), checked 28 december 2026
13. [google sheets, AND function](https://support.google.com/docs/answer/3093301?hl=en), checked 28 december 2026
14. [dusk bot docs, billing and ai costs](https://dusk.bot/docs/account-and-billing)
15. [google sheets, sorting and filter views](https://support.google.com/docs/answer/3540681?hl=en), checked 28 december 2026
16. [composio, Google Sheets toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**how do i use ai to prepare an expense report?** two slips can still mean one train fare.](https://dusk.bot/use-cases/expense-reports)
- [**how do gemini scheduled actions work?** 10 in chat, up to 50 in task mode.](https://dusk.bot/guides/gemini-scheduled-actions)
- [**how do i connect claude to gmail?** save the draft. decide who can send it.](https://dusk.bot/integrations/gmail)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
