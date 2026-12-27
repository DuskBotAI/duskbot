---
title: "AI expense reports from receipts and card statements"
description: "Copy a prompt to match receipts to card transactions in Google Sheets. See how to handle two slips for one fare, a missing receipt and a split bill."
url: https://dusk.bot/use-cases/expense-reports
---

# how do i use ai to prepare an expense report?

ai can draft an expense report by matching receipts to card charges. a work license for dusk bot, a desktop app for running ai bots, costs $12 a month. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/expense-reports#how-made)

ask for one line per purchase. in the example, a train ticket and a card slip support one £23.60 fare. leave the £8.40 charge out of the total until you find its receipt or your approver accepts an exception.

## the routine

**for one report, choose Attach files in dusk bot.** add your card spreadsheet, receipt images and trip notes. [2] copy the prompt starting at “match each receipt”.

for a weekly report, link [google sheets](https://dusk.bot/integrations/google-sheets) through **Connect apps** with your own composio account. allow only **Get Spreadsheet by Data Filter**. [1] [2] paste the spreadsheet link in chat and mark one trip `ready` in the sheet. use your own names, range and folder in the full prompt.

paste this into a chat with your bot

```
every friday at 2 pm, read trips!A2:J80 in the “travel ledger” spreadsheet i linked. use Get Spreadsheet by Data Filter and include the cell values. find the trip marked ready. if none is ready, stay quiet. if several are ready, ask which one.

read every row for that trip id and the notes beside it. open the folder with the same id under travel/receipts/ in your project folder. if you can’t read either source, tell me what’s missing and stop.

match each receipt to a card transaction by merchant, purchase date, amount and currency. compare ticket or payment references where available.

draft an expense report with one line per purchase. include the statement row, date, merchant, category and all matching filenames. put the original receipt amount and posted card charge in separate columns with their currencies. use only my notes for the business purpose. leave it blank if unclear.

count only matched business purchases in the total. give each card currency its own subtotal. leave out personal purchases. list unmatched charges, unmatched receipts and uncertain matches separately. flag possible duplicates and unreadable files. return the draft in chat. don’t edit anything or submit the report.
```

**when**

fridays at 2 pm. clear the ready mark after filing so the trip won’t appear again.

**needs**

read-only access to google sheets and legible receipt copies in a folder for each trip id

what comes back looks like this (an example, not a real inbox)

```
monica · depot visit
trips!A2:J80 · travel/receipts/depot/
2 charges reviewed · 1 in the draft

row 14 · 8 dec · station ticket office · rail
business purpose    depot visit
receipt             card (posted 9 dec)
£23.60              £23.60
rail-ticket.pdf     journey
card-slip.jpg       payment for the same fare

row 17 · £8.40 · no receipt in this folder
monica, do you have the receipt?

draft total         £23.60
```

see also: [invoice follow-up](https://dusk.bot/use-cases/invoice-follow-up), [stripe failed payments](https://dusk.bot/routines/stripe-failed-payments-check)

## how do i match receipts to card transactions?

**compare the merchant, purchase date, amount and currency.** a charge can post a day later. use the transaction date on the statement to match it to the receipt.

| what you have | what to look for | what to enter |
| --- | --- | --- |
| a ticket and a card slip | same fare, time and payment reference | one line with both filenames |
| two identical fares | separate charges and ticket references | both journeys if confirmed. otherwise flag them for review |
| a split restaurant bill | your card slip | only your share. keep the itemised bill. add attendees or a project if required |
| a foreign currency receipt | the original price and the posted charge | both amounts with their currencies. never guess an exchange rate |

## why did the report miss a row in google sheets?

**composio’s row lookup stops at the first match.** if you use **Look up spreadsheet row** to find the trip id, you’ll see row 14 in the example. [1] you’ll miss the £8.40 charge on row 17.

use **Get Spreadsheet by Data Filter** to read the full range, including cell values. [1] then trace each business charge on your statement to either a draft line or a question for you.

## how do i find missing receipts in gmail or outlook?

**search for the merchant and amount, even in mail that arrived after the trip.** for a [weekly receipt check](https://dusk.bot/routines/weekly-receipts-sweep), give the bot read-only access to your work [gmail](https://dusk.bot/integrations/gmail) or [outlook](https://dusk.bot/integrations/outlook) account. [5] [6] insert this request before “match each receipt” in the friday prompt.

“search my work email and attachments for this trip’s receipts. match by purchase date. group forwarded copies by receipt reference. show each email’s subject and date. say which mailbox and dates you searched.”

if an outlook email links to a receipt, save a copy in the trip folder. **Download Outlook attachment** needs an attached file. [6]

## when should i use expense software instead?

**expensify control is a better fit for enforcing receipt rules and routing approvals.** you can require an itemised receipt above a set amount. [7] you can also send reports over a limit to an extra approver. [8]

dusk bot can prepare the draft. file it in the system your employer requires so the approval history stays together.

## the guard rails

- hide full card numbers and unrelated purchases before sharing copies. keep the last few digits only if needed for matching. save the originals for your approver.
- keep google sheets read only. if the ledger includes other people’s expenses, make a copy with only your trip’s rows.
- a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. [9]
- set **Sending on your behalf** to **Ask every time** to review each send through a connected app. this setting doesn’t stop a bot clicking send on a web page.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

for the first run, choose ask for approval for file changes and ask every time for sends through connected apps.

## questions

### what if a receipt has no matching card charge?

ask the traveller how they paid before adding it to the report. if they paid cash, record the business purpose and follow your employer’s cash expense rules.

### can ai decide what i’ll get reimbursed for?

no. a receipt shows what you bought. your approver applies your employer’s rules on tips, split bills and missing receipts.

### can i try the friday routine now?

yes. send the full prompt, then select **Run now** in the bot’s side panel. [3] try a trip with a ticket and its card slip. the fare should appear once. keep your computer awake with dusk bot open for scheduled runs.

## sources

1. [composio: google sheets actions](https://docs.composio.dev/toolkits/googlesheets), checked 28 december 2026
2. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
5. [composio’s gmail message and attachment actions](https://docs.composio.dev/toolkits/gmail), checked 28 december 2026
6. [composio’s outlook message and attachment actions](https://docs.composio.dev/toolkits/outlook), checked 28 december 2026
7. [expensify workspace rules for receipts](https://help.expensify.com/articles/new-expensify/workspaces/Workspace-Rules), checked 28 december 2026
8. [expensify approval workflows](https://help.expensify.com/articles/new-expensify/workspaces/Workspace-Workflows), checked 28 december 2026
9. [dusk bot docs on permissions and approvals](https://dusk.bot/docs/computer)

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**add new records to the end of a google sheets table** new entries after the table you chose.](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)
- [**copy one google sheets tab into another spreadsheet** the briefing tab goes where you need it.](https://dusk.bot/integrations/google-sheets/copy-sheet-to-another-spreadsheet)
- [**start a named google spreadsheet where it belongs** a named spreadsheet with its location checked.](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)
- [**make a pdf of the google sheets tab you chose** a pdf from the tab you actually need.](https://dusk.bot/integrations/google-sheets/export-sheet-as-pdf)
- [**ask about the values in a specific google sheets range** the numbers from the range you chose.](https://dusk.bot/integrations/google-sheets/get-spreadsheet-values)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
