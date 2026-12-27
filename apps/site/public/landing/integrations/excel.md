---
title: "Excel AI assistant for workbooks, tables and .xlsx files"
description: "Get budget versus actual before the meeting. Connect a OneDrive workbook or drop an .xlsx into dusk bot for range, table and chart work."
url: https://dusk.bot/integrations/excel
---

# an excel bot for the workbook you actually mean

**get budget versus actual before the board meeting, without hunting through workbook copies.** dusk's excel connection reads and changes ranges, tables and charts.

by [the dusk bot team](https://dusk.bot/about) · checked 12 november 2026 · [how we made this](https://dusk.bot/integrations/excel#how-made)

two ways in: a workbook in onedrive, or a file you drop in the chat. say which. name the sheet and where the result belongs. start with a report here before letting the bot write cells.

## what a bot can do in Excel

**choose a connected workbook or attach the file.**

- the excel toolkit uses composio's microsoft excel connection. its workbook actions are separate from local attachments.
- choose a connected workbook for ongoing app work.
- attach the .xlsx when the job concerns that file.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search Drive Files | read | locate a workbook by name before inspecting its contents |
| List Worksheets | read | confirm which sheets are present in that workbook |
| Get Worksheet Used Range | read | find the occupied area of a sheet for review |
| Get Range | read | read budget vs actual for the range you name |
| List Table Rows | read | inspect the entries in a named workbook table |
| Update Range | change | write the numbers into the cells you named |
| Add Chart | change | chart this month against last for the board deck |
| Export Workbook to PDF | change | prepare a pdf version of the workbook for review |

composio, the connection service behind dusk bot's apps, lists **125 Excel actions** (version 20261103_00, read 12 november 2026 [4]). dusk bot treats 60 as reads, 1 as sends and 64 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create comment, and waits for your **Allow** unless you set a daily amount.

## more things a bot can do in Excel

- [add table](https://dusk.bot/integrations/excel/add-table)
- [search workbook files](https://dusk.bot/integrations/excel/search-drive-files)

## connect Excel

1. open **Connected apps** in the sidebar.
2. pick Excel and sign in on Excel's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Excel.
4. ask in plain words. reading and drafting happen freely; sending asks you first.

**name the file and sheet before asking for an edit.**

for connected work, choose excel in **connected apps** and sign in through microsoft. allow the workbook bot to use it.

for a file task, drop the .xlsx into chat or use **attach files**. say what to inspect and ask for the result as a file in chat. you can also give it a project folder.

## routines to copy

**get a useful report before handing over the cells.** name the workbook, sheet and columns. let it write only after a few correct reports.

### budget variance reading

```
every monday at noon, read the budget and actual columns in the connected planning workbook. list the largest differences with both inputs and each row label. keep currencies separate. change no formulas, values or formatting. if you cannot read a source value, say so.
```

mondays at 12:00 · a variance report here, with source values beside each difference

### staffing table gaps

```
every wednesday at 9, read the allocation table in the connected staffing workbook. flag rows missing a person, week or assigned hours. name the row and missing field. leave entries and table order alone. if every row is complete, say so briefly.
```

wednesdays at 09:00 · a checklist of incomplete entries; the staffing table stays unchanged

### month-end report copy

```
on the last day of each month at 3, find the connected monthly workbook for that month. show me its sheet names. wait for my confirmation before edits or export. after i confirm, make a pdf here for review. don't email it or reuse last month's file if the current one is missing.
```

last day of the month at 15:00 · the selected workbook and its pdf report here after your review

## what it asks you first

**keep the figures intact while you try the reports.** give the bot read-only excel access. for cell changes later, restrict the action list and write "ask me before you change anything". cell edits use app permissions, so they can happen without a sending prompt.

attached-file work uses the bot's computer permissions instead. start on **ask for approval** while you see how it handles your workbook.

## what it cannot do

- **edit a connected range with read-only access.** a report here can stay separate from workbook writes.
- **react to each workbook edit through this connection.** the excel catalog has no events. schedule the report instead.
- **finish local workbook work during sleep.** the app and machine must stay awake. move timed jobs to an always-on bot machine when needed.

## make the file route explicit

**name the source and stop the copy hunt.** for a one-off, say "review this attached workbook and return findings here". for recurring work, name the connected file and sheet.

ask which workbook the bot read. [google sheets](https://dusk.bot/integrations/google-sheets) uses a different connection, so name that source separately.

## decide where the report belongs

**put the report where you will use it.** generated files appear in chat and live in the bot's folder or a project folder you give it.

choose that folder for a [file organisation routine](https://dusk.bot/use-cases/file-organizer). to email a report later, connect [outlook](https://dusk.bot/integrations/outlook) separately and review the send there.

## try it in 2 minutes

1. drop in one .xlsx for a file-only trial
2. name the sheet and a small range
3. ask for findings here without edits
4. compare one reported value with the workbook

ask for source values beside the conclusion. a variance without its inputs is harder to trust.

## what it looks like

before

```
ben has a planning workbook and an older copy with a similar name.
the request says only: check the budget.
```

after the bot

```
clearer request:
read the connected planning workbook, budget tab.
show budget and actual beside each large difference.
keep currencies separate and change no cells.
```

an illustration with made-up names and numbers.

## mistakes people make

**letting the filename stand in for the source**

ask for the workbook and sheet before comparing figures.

**assuming read access allows corrections**

keep the report here first. allow specific write actions only when you want edits.

## which one fits

| you have | use |
| --- | --- |
| one workbook file to inspect | attach the .xlsx |
| a connected workbook to review regularly | excel connection and a schedule |
| a report to email | a separate mail connection and send review |

## questions

### can i just drop an excel file into the chat?

**yes, attach the .xlsx.** describe the job and ask for the result here. giving the bot that file needs no microsoft account connection.

### is this an excel connection or desktop screen control?

**the highlighted tools are app actions.** they use composio's microsoft excel connection. attached-file work is another route. neither promises control of an open excel window.

### can it watch every workbook edit as it happens?

**schedule the report instead.** the excel catalog has no triggers for workbook edits. choose how often you need fresh figures.

## sources

1. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: computer approvals](https://dusk.bot/docs/computer)
3. [dusk bot docs: scheduled routines](https://dusk.bot/docs/routines)
4. [composio, Excel toolkit (catalog version 20261103_00)](https://docs.composio.dev/toolkits/excel), checked 12 november 2026

## read next

- [**an outlook bot for the mail around your meetings** meeting context from the mail you have.](https://dusk.bot/integrations/outlook)
- [**ai file organizer for sorting one project folder** one folder, a backup, a plan first.](https://dusk.bot/use-cases/file-organizer)
- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**make a real excel table from the range you choose** a table with its boundaries agreed.](https://dusk.bot/integrations/excel/add-table)
- [**find the excel workbook before reading its cells** find candidate workbooks before opening.](https://dusk.bot/integrations/excel/search-drive-files)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
