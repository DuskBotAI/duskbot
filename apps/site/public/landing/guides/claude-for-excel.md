---
title: "Claude for Excel setup, limits and 4 useful prompts"
description: "Find the official Claude Excel add-in, see which plans and Excel versions work, and try four prompts with a way to verify each result."
url: https://dusk.bot/guides/claude-for-excel
---

# how do i install and use claude for excel?

claude for excel can trace formulas across tabs and edit your open workbook. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-for-excel#how-made)

on a paid claude plan, install **claude for microsoft 365** from microsoft appsource. [1] [3] select **get it now**. [1] in excel, activate claude and sign in under **home → add-ins** on windows or **tools → add-ins** on mac. [1]

## what can claude do in excel?

the add-in earns its place when you inherit a workbook and need to explain a total. claude gives you clickable cell references, so you can follow its explanation back through the tabs. [1] if the job is fixing the macro that imports the numbers, skip it. [1]

| excel feature | what claude can do | what to look for |
| --- | --- | --- |
| cells and formulas [1] [4] | read and edit values and formulas across tabs. [4] | make sure a calculated cell still contains a formula after an edit. |
| pivot tables [1] [4] | read and edit pivot tables. [4] | compare the grand total with the source rows under the same filters. |
| charts [4] | read and create charts in excel. [4] | inspect the source range. a totals row can sneak in as another month. |
| conditional formatting [1] | apply rules, sort and filter rows, and add dropdowns. [1] | for an over-budget rule, a value exactly on budget should stay unmarked. |
| macros and vba [1] | macro and vba operations are unsupported. [1] | keep any step that runs or changes a macro outside the add-in. |
| data tables [1] | unsupported. [1] | excel data tables and pivot tables have different support. |
| file size [1] [5] | anthropic gives no workbook size limit for the excel add-in. [1] | the 30 mb per file limit applies to uploads and downloads when creating files in claude chat. [5] |

## which claude plan and excel version do i need?

**pro is the cheapest individual plan that includes the add-in.** [3] as of 29 december 2026, it costs $20 a month when billed monthly. [3]

anthropic’s excel guide lists pro, max, team and enterprise. [1] anthropic’s pricing table also includes ultra and excludes free. [3] excel draws on your [usual claude usage limits](https://dusk.bot/ai-plans/claude-limits). [1]

- **windows:** you need a microsoft 365 subscription and excel build `16.0.13127.20296` or later. [1] find your build under **file → account → about excel**. [6]
- **mac:** excel 16.46 or later, build `21011600` or later, with macos 13.3 or later. [1] microsoft’s example uses word. in excel, open the same about dialog under **excel menu → about excel** to see your version. [6]
- **web:** excel in a browser works. [1] use a current browser if your mac is too old for the desktop add-in. [1]

excel 2016 and 2019 perpetual or volume licences, older microsoft 365 builds without sharedruntime, ipad and android are unsupported. [1]

for a personal claude account, you must be at least 18, or older where local law requires, and in a supported country or region. [7] [8]

see also: [claude for outlook](https://dusk.bot/guides/claude-for-outlook), [claude vs copilot](https://dusk.bot/vs/claude-vs-copilot), [claude for word](https://dusk.bot/guides/claude-for-word)

## which claude add-in do i install from the microsoft store?

**look for claude for microsoft 365, product id `WA200010725`.** [1] that’s the listing anthropic links to from its excel guide. [1]

start with a copy of a workbook you trust. [1]

1. open the [official microsoft marketplace listing](https://marketplace.microsoft.com/en-us/product/office/WA200010725?tab=Overview) and select **get it now**. [1]
2. open excel. choose **home → add-ins** on windows or **tools → add-ins** on mac. [1] on the web, use **home → add-ins**. [9]
3. activate claude and sign in with your claude account. [1]

if your company has disabled the office store, your admin can still install the add-in for you. [1]

## how do i deploy claude for excel at work?

**a microsoft 365 admin can assign the add-in to selected people, a group or the whole company.** [1]

**if your company allows the office store**

1. in microsoft 365 admin center, open **settings → org settings → user owned apps and services**. enable **let users access the office store**. [1]
2. open **settings → integrated apps → add-ins**. search appsource for **claude for microsoft 365**, then assign it to the people who need it. [1]

**if the store stays disabled**, download the excel manifest xml from anthropic’s excel guide. [1] go to **settings → integrated apps → upload custom apps → office add-in**. choose **i have a manifest file on this device**, upload the excel manifest, assign users and select **deploy**. [10]

the add-in can take up to 72 hours to appear. users may need to restart office to see it. [10]

if deployment fails with an admin role activated through microsoft entra pim, integrated apps won’t recognise that role. use an authorised account with the required role permanently active. [1]

## what workbook data goes to anthropic?

**when you connect directly, anthropic receives your conversation, the workbook content claude reads and any files you attach.** [1] an attachment can upload before you send the message. [11]

**keep untrusted workbooks away from the add-in.** downloaded templates, vendor spreadsheets and imports can hide instructions that trick claude into exposing data or changing records. that’s [prompt injection](https://dusk.bot/glossary/prompt-injection). [1]

- **on your device**, chat history lives in the browser’s indexeddb. it doesn’t sync across devices. reinstalling keeps it. clearing history in **settings** removes the local copy only. [1] the add-in keeps your 50 most recent conversations per office app in each organisation and automatically deletes older ones. [11]
- **if browser storage fills up**, the add-in deletes the oldest conversations to make room. in office for mac and in safari, it keeps those conversations but stops saving new messages in any chat that no longer fits. [11]
- **on anthropic’s servers**, inputs and outputs normally get deleted within 30 days, with exceptions. cached data can remain for hours afterward. the add-in doesn’t inherit your company’s custom retention settings. [1]
- **attachments** normally expire 28 days after upload. [11] if anthropic doesn’t accept an expiry for your organisation, the add-in uploads them without one. the add-in never deletes the files itself. [11]
- **model training** is opt-out on pro, max and ultra. team and enterprise content stays out of training by default, according to anthropic’s plan comparison. [3]

if your company connects through its own cloud provider or gateway, the conversation goes to its configured model endpoint. the add-in still sends usage events to anthropic. [11]

## how do i review and undo claude’s changes in excel?

**excel highlights the cells claude changes.** [15] anthropic’s claude for microsoft 365 product page says saving waits for your approval. [15]

claude warns before overwriting existing data. [1] it requests confirmation for operations it considers risky. [1]

before a broad edit, save a separate copy. anthropic’s excel guide gives no add-in undo shortcut. [1] if the edit goes wrong, you can return to the untouched workbook.

already saved it? restoring an earlier version discards all edits made since then. [13] if you need those edits, open the earlier version and copy back the affected inputs instead.

microsoft 365 version history works only for workbooks stored in onedrive or sharepoint. [12]

- **windows:** select the workbook’s title → **version history**. open the version you want, then select **restore**. [12]
- **mac:** select the workbook’s title → **browse version history**. choose a version to open it in a separate window. microsoft’s mac instructions stop there. [12]

## what are four useful prompts for claude in excel?

**start with a total you can verify yourself.** replace the example tab names and cells below with yours. use a fresh workbook copy for each rate change.

**trace a revenue total** [1]

```
trace revenue in summary!C42 back to the source rows. show each formula and cite its input cells across tabs. make no edits.
```

click the cited inputs. compare the first and last rows in the formula with the period the total should cover.

**find a division error** [1]

```
find the cause of #DIV/0! in sales!H15. identify the denominator and trace it back to its source. suggest a fix without changing any cells.
```

inspect the denominator. a missing sales figure needs a different fix from a genuine zero.

**change one assumption** [1]

```
if inputs!B6 is the discount rate and contains a value, change it to 8%. otherwise stop. leave all formulas alone. show the effect on summary!F20.
```

confirm that `B6` holds the new rate and `F20` recalculated using its original formula.

**compare two growth scenarios** [1]

```
record the terminal value in model!F30. if inputs!B7 is the growth assumption and currently holds 5%, change it to 10%. report both terminal values and restore B7 to 5%.
```

compare the two reported values. after the reset, `B7` should read 5% and `F30` should match its starting value.

## when should i use claude sheets or upload a file instead?

**keep the add-in if your colleagues need to keep working in the existing excel workbook.** [14]

**use claude sheets** for a new shared tracker or budget you want to edit together inside claude. it’s rolling out across plans, including free, subject to organisation settings. [14] you can export an `.xlsx` file, but sheets lacks macros, vba and power query. [14]

sheets has its own **undo** on the completion card when available. once it disappears, **version history** can restore an earlier version and remove subsequent edits. [14]

**upload a file in claude chat** for a one-off analysis or a downloadable excel model with working formulas. file creation is available on free and paid plans, although company owners can disable it. [5] that’s where i’d start before buying [claude pro](https://dusk.bot/ai-plans/claude) for a single spreadsheet.

## questions

### why did my claude chat history disappear after an excel update?

the september and october 2026 microsoft 365 updates on windows can leave the add-in looking in an empty storage folder. nothing has been deleted. your earlier data is still in the old folder on your device. [11] **don’t clear the office add-in cache.** clearing it deletes the earlier data. ask your it team to follow anthropic’s recovery instructions. [11]

### can i make claude remember my excel formatting preferences?

yes. open **settings → instructions** in the excel sidebar and enter your preferred number formats, currency or heading style. those instructions apply to future excel conversations and stay separate from your word and powerpoint preferences. [1]

### does everyone at work need an individual claude account?

an admin can deploy the add-in without individual claude accounts through amazon bedrock, google cloud vertex ai, microsoft foundry or a model gateway. the available models then depend on the platform and your admin’s configuration. [1]

### can claude turn an excel analysis into a powerpoint presentation?

yes. the microsoft 365 add-ins can carry the conversation from your open workbook into [powerpoint](https://dusk.bot/guides/claude-slides). [4] you can ask for slides based on the analysis without explaining the workbook again. [2]

## sources

1. [anthropic’s excel guide on installation, supported builds, workbook edits and data handling](https://claude.com/docs/office-agents/excel), checked 29 december 2026
2. [anthropic’s changelog on carrying an excel analysis into powerpoint](https://claude.com/changelog/claude-for-excel-powerpoint-word-generally-available), checked 29 december 2026
3. [anthropic’s plan comparison for microsoft 365 access and model training defaults](https://claude.com/pricing), checked 29 december 2026
4. [anthropic on excel charts, pivot tables and conversations across office apps](https://claude.com/docs/office-agents/overview), checked 29 december 2026
5. [anthropic on creating excel files in chat and upload and download limits](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude), checked 29 december 2026
6. [microsoft on finding your office version and build number](https://support.microsoft.com/en-us/office/lifecycle/lc-account/about-office-what-version-of-office-am-i-using), checked 29 december 2026
7. [anthropic’s consumer terms on minimum age](https://www.anthropic.com/legal/consumer-terms?lang=en), checked 29 december 2026
8. [anthropic’s list of supported countries and regions](https://www.anthropic.com/legal/supported-regions), checked 29 december 2026
9. [microsoft on finding add-ins in excel for the web](https://support.microsoft.com/en-us/excel/insert-office-add-ins-into-excel-for-the-web), checked 29 december 2026
10. [anthropic’s custom manifest deployment steps referenced by its excel guide](https://claude.com/docs/office-agents/word), checked 29 december 2026
11. [anthropic on office add-in storage, attachments, usage events and windows recovery](https://claude.com/docs/office-agents/data-storage), checked 29 december 2026
12. [microsoft on opening and restoring earlier workbook versions](https://support.microsoft.com/en-us/office/collab-files/view-previous-versions-of-office-files), checked 29 december 2026
13. [microsoft on what restoring an earlier excel file replaces](https://support.microsoft.com/en-us/excel/restore-a-previous-version-of-an-excel-file), checked 29 december 2026
14. [anthropic on claude sheets, shared editing, excel compatibility and undo](https://support.claude.com/en/articles/18324300-get-started-with-claude-sheets), checked 29 december 2026
15. [anthropic’s claude for microsoft 365 product page on highlighted cells and approval before saving](https://claude.com/claude-for-microsoft-365), checked 29 december 2026

## read next

- [**what is claude for small business and what do pro and team cost?** start with one overdue invoice.](https://dusk.bot/guides/claude-for-small-business)
- [**what's the best ai for excel?** get the formula without sharing payroll.](https://dusk.bot/guides/best-ai-for-excel)
- [**can claude generate images?** from svg code to a png you can use.](https://dusk.bot/guides/can-claude-generate-images)
- [**what are claude artifacts and how do i share them?** share the work without a public chat link.](https://dusk.bot/guides/claude-artifacts)
- [**can lawyers use claude for legal work?** ask for the clause and the page.](https://dusk.bot/guides/claude-for-legal-work)
- [**does anthropic offer free access to claude for teachers?** a school login isn’t permission to share records.](https://dusk.bot/guides/claude-for-teachers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
