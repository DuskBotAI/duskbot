---
title: "Best AI for Excel formulas, charts and workbook edits"
description: "Compare Copilot, Claude, ChatGPT, GPTExcel and Gemini by price, edit controls and file limits. Copy an XLOOKUP prompt without sharing payroll."
url: https://dusk.bot/guides/best-ai-for-excel
---

# what's the best ai for excel?

use copilot to edit, clean up and chart the workbook you have open if your microsoft 365 plan includes it. [1] [31]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/best-ai-for-excel#how-made)

without it, chatgpt for excel starts at $0 with limited use and asks before it changes cells. [9] [2] claude for excel does similar work on a paid plan, so pick it if you already pay for claude. [3] for a single formula, any chat ai can work from cell addresses alone.

## which ai tools can edit the workbook i have open?

copilot, claude and chatgpt edit workbooks in excel. gemini edits in google sheets. we chose tools using makers' published prices, limits, licences and features. nobody here ran them side by side. gptexcel covers formulas, so we omitted better analyst (formerly formula bot). [4] [32] us prices for adults as of 29 december 2026. add-ins assume you have excel.

| tool and platform | plan and price | cell edits and review | published limits | where your data goes |
| --- | --- | --- | --- | --- |
| copilot in excel (windows, mac, web) [1] [6] [10] [31] | microsoft 365 personal includes copilot for the subscription owner at $9.99 a month at the regular price. [10] save to onedrive. microsoft recommends leaving autosave on. [31] | edits immediately by default. plan mode lets you approve the approach first | up to 2 million cells per table. sorting and filtering are exempt. [31] excel allows 1,048,576 rows per worksheet [34] | microsoft keeps activity history. no foundation model training |
| claude for excel (windows, mac, web) [3] [7] [8] | pro, $20 a month [35] | highlights cells, warns before overwrites and asks before risky edits | shares your claude allowance. no separate row limit listed | anthropic receives workbook content. pro training is opt-out |
| chatgpt for excel (desktop, web) [2] [9] | starts at $0 a month [36] | asks before changes and links to affected cells | limited use on free and go [9]. very large workbooks can give partial answers [2] | openai processes relevant cells. microsoft may also read workbook content |
| gptexcel formulas (web) [4] [15] [30] | starts at $0 [37] | you paste the formula into excel | 5 tool runs a day, then 1 credit per run. [37] this plan includes 50 credits a month [37] | send the description alone. training requires opt-in |
| chatgpt file upload (web) [11] [12] [13] [14] | starts at $0 a month [36] | analyzes a copy. inspect the calculation or chart in chat | about 50 mb per file, depending on row size [13] | openai and providers in the us and elsewhere. personal training is opt-out |
| gemini in google sheets (web) [5] [16] [17] [18] [33] | google ai pro, $19.99 a month, or ultra from $99.99 a month. [5] | open the `.xlsx` in sheets. choose **file**, then **save as google sheets**. preview, apply or undo edits in the copy. [16] [33] | you must be 18 or older. [17] 20 million cells or 100 mb for a converted sheet [38] | stays in workspace by default. no training on sheet content |

see also: [excel](https://dusk.bot/integrations/excel), [append values to spreadsheet in google sheets](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)

## how do i get an excel formula for free without uploading my file?

**give your usual ai chat the cell addresses and the rule. keep the records in excel.** gptexcel's formulas tool lets you save your excel version and argument separator. it can also explain a formula you paste in. [4]

in gptexcel, choose **generate** and **microsoft excel**. here's a prompt for finding the shelf where an item belongs.

```
write an excel formula for f2 using xlookup and commas.
find the item code in e2 in a2:a100.
return the shelf from b2:b100 for the first exact match.
return "missing" if there is no match.
keep both lookup ranges fixed when i fill down.
```

the formula should look like this. [19] [20]

```
=XLOOKUP(E2,$A$2:$A$100,$B$2:$B$100,"missing",0)
```

try it on a blank sheet with these example entries.

- put `tea` in both `A2` and `A3`. put `top` in `B2` and `bottom` in `B3`.
- enter `tea` in `E2` and `coffee` in `E3`. paste the formula into `F2` and fill down to `F3`.
- expect `top` and `missing`. now change `E3` to `tea`. both answers should read `top`. [19]

if the second answer says `bottom`, look at the dollar signs. the search range may have slipped down a row. [20]

## which ai should i use to clean up a messy excel sheet?

**use chatgpt for excel if you want to see proposed edits before they happen.** it asks permission and links its answers to the cells it changes. [2]

work on a copy. an order number can appear twice because the customer bought different items. give the tool a rule for spotting duplicates before asking it to remove anything.

```
flag rows where order id, item code and quantity all match.
put the flag in a new column.
keep every original row and show me the matching pairs.
```

already have copilot? choose **plan mode** to review and confirm its approach before it edits. choose **chat only** to discuss the problem without changing cells. copilot opens in edit mode by default and can change the workbook immediately. [1]

where available, select **review edits** below its reply. you can jump to a changed range or undo the request. some undo options disappear as the workbook changes. [21]

## which ai can explain a spreadsheet model i inherited?

**start with claude for excel if you already pay for pro.** ask it to follow a result back through the sheets. its answers include clickable cell references. [3]

```
trace the units forecast in summary!f12 back to its inputs.
list each sheet and cell along the way.
which inputs are typed numbers and which are formulas?
leave the workbook unchanged.
```

open each cited cell. change an input in a copy and see whether the forecast moves as expected.

chatgpt for excel can also explain formulas across tabs. [2] keep it if that solves the problem. claude for excel doesn't support macros, vba operations or excel data tables. [3]

on a mac, the claude add-in needs macos 13.3 or later. older macs can use excel on the web. [3] see [claude vs copilot for excel](https://dusk.bot/vs/claude-vs-copilot) for setup and plan differences.

## can i use ai on a payroll workbook without sharing it?

**keep payroll out of the prompt and the add-in unless your employer approves that tool and account.** a blank sheet with invented records is enough to work out a formula.

an add-in can send data elsewhere even when you never click upload. with a direct claude sign-in, anthropic receives the workbook content claude reads. clearing the local chat leaves the server copy intact. [3] anthropic can transfer personal data to the us and other countries. [8]

openai's excel add-in processes your prompt and relevant workbook content. microsoft may also be able to read your workbook, attachments and prompts. [9] for personal chatgpt conversations, turn off **improve the model for everyone** under **settings**, **data controls** to opt out of training. [11]

on microsoft 365 personal, save the workbook to onedrive. microsoft's pricing page says copilot in excel requires autosave. [10] its excel tutorial says copilot also works with autosave off for cloud workbooks. [31]

microsoft keeps copilot activity history. it excludes prompts, responses and file content from foundation model training in its home apps. [6] work accounts have separate controls, including retention policies your administrator can set. [22]

for a formula alone, even a service with opt-in training can process your prompt overseas. gptexcel's policy allows storage in the us and other countries. [15]

## what should i use for a large excel file?

**use power query to reduce a large export before asking ai to explain it.** for a sales report, keep the original rows and make a separate summary by region and month.

1. in the power query editor, choose **home**, then **group by**.
2. choose **advanced** and group by your region and month columns.
3. add **sum** for sales and **count rows** for the number of records in each group. [23]

compare the grouped row counts with the source export. include a group for blank regions so missing labels stay visible.

for a chart or an explanation, chatgpt can analyze an approved copy and show its calculation method. [14] its spreadsheet upload allowance is about 50 mb per file. [13] the excel add-in has a different problem. a very large workbook can give an incomplete answer. [2]

ask which sheets and rows it used. for work across several files or a database, see [ai for data analysis](https://dusk.bot/guides/best-ai-for-data-analysis).

## which ai makes a chart that updates when the numbers change?

**copilot in excel can link an editable chart to the source cells.** it can do the same for pivottables. [1] chatgpt for excel can also build charts in the workbook. [9]

ask for a column chart of monthly orders using the existing month and order columns. change a source value in your copy. the corresponding bar should move.

in google sheets, gemini puts a generated chart and its underlying data on a new tab. the chart follows that tab. changes to the original range won't flow through automatically for an ordinary sheet. [16]

for personal accounts, google lists sheets analysis on google ai pro and ultra. [17] chatgpt also offers a [google sheets add-on](https://dusk.bot/integrations/google-sheets) with limited use on free and go. [9]

google says gemini in sheets doesn't use your workspace content for model training. on google ai plans, it needs your permission to store the prompt or generated answer. [18]

## what does ai get wrong in excel?

**look for fixed answers, hidden rows and dates that excel reads as text.** each can leave you with a convincing result that breaks next month.

- **a fixed answer.** enter `=ISFORMULA(F2)` in a spare cell. `FALSE` means the cell contains no formula. [25] if it returns `TRUE`, change an input too. a formula can still contain a fixed number.
- **hidden rows.** if you asked for visible sales only, compare the answer with the formula below. it skips filtered rows and rows you hid manually. [26]

```
sales amounts occupy d2:d100
sum only the visible amounts
=SUBTOTAL(109,D2:D100)
```

- **dates stored as text.** try `=ISTEXT(C2)` on a date you expect excel to recognize. [27] if it returns `TRUE`, try `=DATEVALUE(C2)` in a spare column and format the result as a date. confirm the day and month against the original export before filling down. [28]

## questions

### do i need to buy copilot separately for excel?

microsoft 365 personal includes copilot in excel for the subscription owner, with usage limits. [10] at work, look for **microsoft 365 copilot (basic)**. that licence includes in-app access without a separate copilot add-on. **copilot chat (basic)** alone doesn't include it. [29]

### can i make an excel chart without installing an ai add-in?

yes. with a microsoft 365 subscription, select a cell in your table and choose **home**, then **analyze data**. you can insert a suggested chart or pivottable. [24] the tool supports datasets of up to 1.5 million cells. [24]

### how many excel files can i upload to chatgpt for free?

as of 29 december 2026, chatgpt's $0 plan allows 3 file uploads a day. [36] [13] openai can lower the allowance during busy periods. failed uploads can count too. [13] you can ask for a formula using column names alone without spending an upload.

### does deleting a chatgpt conversation delete my spreadsheet?

deleting the conversation leaves any copy saved separately in library or space. remove that file separately too. [13] openai says it stores consumer content on its systems and its providers' systems in the us and elsewhere. [12]

## sources

1. [microsoft on copilot editing modes and charts linked to source data](https://support.microsoft.com/en-us/excel/copilot/get-started-with-copilot-in-excel), checked 29 december 2026
2. [openai on spreadsheet edit approvals, cell links and large workbooks](https://chatgpt.com/apps/spreadsheets/), checked 29 december 2026
3. [anthropic on claude for excel plans, model tracing and data handling](https://claude.com/docs/office-agents/excel), checked 29 december 2026
4. [gptexcel on generating formulas and saving version and separator settings](https://gptexcel.uk/docs/guides/formulas), checked 29 december 2026
5. [google on us monthly prices for google ai pro and ultra](https://gemini.google/us/subscriptions/?hl=en), checked 29 december 2026
6. [microsoft on copilot activity history and training in home subscriptions](https://support.microsoft.com/en-us/privacy/copilot-in-microsoft-365-apps-for-home-your-data-and-privacy), checked 29 december 2026
7. [anthropic on highlighted cells in excel](https://claude.com/claude-for-microsoft-365), checked 29 december 2026
8. [anthropic on consumer training choices and international data transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
9. [openai on chatgpt for excel and google sheets plans and privacy](https://help.openai.com/en/articles/20001063-chatgpt-for-excel-and-google-sheets), checked 29 december 2026
10. [microsoft on personal plan usage limits, subscription ownership and the onedrive and autosave requirements](https://www.microsoft.com/en-us/microsoft-365/buy/compare-all-microsoft-365-products), checked 29 december 2026
11. [openai on personal training preferences and business defaults](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 29 december 2026
12. [openai on where it stores consumer content](https://help.openai.com/en/articles/7039943-how-openai-handles-data-in-consumer-services), checked 29 december 2026
13. [openai on spreadsheet upload limits and deleting saved files](https://help.openai.com/en/articles/8555545-uploading-files-audio-and-videos-to-chatgpt), checked 29 december 2026
14. [openai on inspecting calculations and analyzing uploaded spreadsheets](https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt), checked 29 december 2026
15. [gptexcel on model training and international storage](https://gptexcel.uk/policy), checked 29 december 2026
16. [google on gemini action previews and where generated charts get their data](https://support.google.com/docs/answer/14356410?hl=en), checked 29 december 2026
17. [google on which personal plans include sheets analysis](https://support.google.com/docs/answer/13952129), checked 29 december 2026
18. [google on workspace content, prompt storage and model training](https://support.google.com/docs/answer/14615114?hl=en), checked 29 december 2026
19. [microsoft on xlookup exact matches, search order and missing values](https://support.microsoft.com/en-us/excel/functions/xlookup-function), checked 29 december 2026
20. [microsoft on keeping cell references fixed when copying formulas](https://support.microsoft.com/en-us/excel/switch-between-relative-absolute-and-mixed-references), checked 29 december 2026
21. [microsoft on reviewing and undoing copilot edits](https://support.microsoft.com/en-us/excel/copilot/copilot-in-excel-review-undo), checked 29 december 2026
22. [microsoft on work account activity history and administrator retention policies](https://learn.microsoft.com/en-us/copilot/plan/microsoft-365-copilot-privacy), checked 29 december 2026
23. [microsoft on grouping and counting rows in excel power query](https://support.microsoft.com/en-us/excel/group-rows-of-data-power-query), checked 29 december 2026
24. [microsoft on analyze data in excel and its chart suggestions](https://support.microsoft.com/en-us/excel/analyze-data-in-excel), checked 29 december 2026
25. [microsoft on detecting a formula with isformula](https://support.microsoft.com/en-us/excel/functions/isformula-function), checked 29 december 2026
26. [microsoft on subtotal and manually hidden or filtered rows](https://support.microsoft.com/en-us/excel/functions/subtotal-function), checked 29 december 2026
27. [microsoft on finding text values with istext](https://support.microsoft.com/en-us/excel/functions/is-functions), checked 29 december 2026
28. [microsoft on datevalue and regional date settings](https://support.microsoft.com/en-us/excel/functions/datevalue-function), checked 29 december 2026
29. [microsoft on the difference between copilot chat basic and microsoft 365 copilot basic](https://learn.microsoft.com/en-us/copilot/plan/copilot-overview), checked 29 december 2026
30. [gptexcel on its browser tools and credit system](https://gptexcel.uk/docs), checked 29 december 2026
31. [microsoft on copilot support for cloud workbooks with autosave off](https://support.microsoft.com/en-us/accessibility/copilot/copilot-with-excel-tutorial-for-screen-reader-users), checked 29 december 2026
32. [better analyst on its former name formula bot and excel formula generation](https://betteranalyst.com/), checked 29 december 2026
33. [google on converting an excel workbook to sheets while keeping the original unchanged](https://support.google.com/docs/answer/9331167), checked 29 december 2026
34. [microsoft: rows per excel worksheet](https://support.microsoft.com/en-us/excel/excel-specifications-and-limits), checked 29 december 2026
35. [claude pricing](https://claude.com/pricing), checked 31 december 2026
36. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026
37. [gptexcel: free plan](https://gptexcel.uk/pricing), checked 29 december 2026
38. [google: size limits when converting a workbook to sheets](https://support.google.com/drive/answer/37603?hl=en), checked 29 december 2026

## read next

- [**microsoft copilot vs chatgpt** start with where your files live.](https://dusk.bot/vs/copilot-vs-chatgpt)
- [**what's the best ai for an editable powerpoint?** click the title before you send the deck.](https://dusk.bot/guides/best-ai-for-powerpoint)
- [**how do i install and use claude for excel?** follow a total back to its source cells.](https://dusk.bot/guides/claude-for-excel)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)
- [**claude vs chatgpt vs gemini vs grok** one pick per job and a pair worth keeping.](https://dusk.bot/vs/claude-chatgpt-gemini-grok)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
