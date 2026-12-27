---
title: "AI form filling from Google Sheets, one row at a time"
description: "Copy a Google Sheets header row and a routine for filling web forms with AI. See which fields to leave blank and when to take over."
url: https://dusk.bot/use-cases/form-filling
---

# can ai fill out a web form from a spreadsheet?

dusk bot can fill a web form from one row in google sheets. [1] [2] on your computer, the app costs $0 for personal use or $12 a month for work. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/form-filling#how-made)

review the answers in chat before the bot types. some sites save as you go. the bot can click submit without asking.

## the routine

**start with a practice form.** if the sheet says “one socket” and the form asks for watts, the bot should leave that field blank.

in dusk bot, a desktop app for running ai bots, choose **Connect apps** and link your own composio account. give the bot read-only access to [google sheets](https://dusk.bot/integrations/google-sheets). [3] for a one-off application, start the message at “look up”.

paste this into a chat with your bot

```
every monday at 10 am, look up the first row marked “ready” in my stalls spreadsheet. search stalls!A2:F. if there’s no match, stop.

show me the trader, event date as displayed and venue link. wait for me to confirm there’s no draft or receipt.

open the form in the browser i chose. stop if the event dates differ. before typing, show each question beside its proposed answer and unit. leave blanks for missing answers or mismatched units.

wait for me to confirm how the site saves entries. fill only the fields i approve. read them back and stop before “next” or “submit”. leave uploads, declarations, signatures and payment to me. don’t start another copy.
```

**when**

mondays at 10 am. if you run dusk bot on your computer, keep it awake and the app open. [4]

**needs**

a sheet named `stalls`. use your own screen or the bot’s separate desktop on dusk cloud or your server. [2]

what comes back looks like this (an example, not a real inbox)

```
curtis · saturday craft market · preview before typing

stall frontage (metres) → 3
floor area (square metres) → blank. i only have the width.
total power (watts) → blank. the sheet says “one socket”.
trader declaration → for curtis to read and sign
```

see also: [append values to spreadsheet in google sheets](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet), [client onboarding](https://dusk.bot/use-cases/client-onboarding), [job applications](https://dusk.bot/use-cases/job-applications)

## how do i set up google sheets for form filling?

**use one row per application.** name the spreadsheet and its tab `stalls`. paste these headings into cell `A1`.

```
status	trader	event date	venue link	frontage (metres)	power request
```

1. fill in row 2. include the year in the event date to catch last year’s details.
2. type `ready` in `A2` once you approve the row. reserve that word for the status column. **Look up spreadsheet row** finds the first row with a matching cell anywhere in the range. [1]
3. when you get a receipt, change `ready` to `submitted` yourself. the read-only connection can’t do that for you.

## will dusk bot ask before it submits a form?

**dusk bot can submit a web form without a prompt.** in a browser, only the last step of a purchase always stops for approval. read-only access to sheets has no effect on the venue’s website.

watch in **Screen** and choose **Take control** before clicking **Next**. [2] keep the sheet open beside the form. after each page change, look for entries the site cleared or changed.

if you can’t risk an early submission, skip the routine. attach a screenshot of the blank form and your approved answers in chat. [3] ask for the matches, then enter them yourself.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

for connected apps, this bot has **Ask every time** switched on. that setting doesn’t cover a submit button in the browser.

## which form filler should i use?

**use chrome autofill for a saved name and address.** [6] use ai when a form asks familiar questions in different words.

| job | tool | what to expect |
| --- | --- | --- |
| review each web form | dusk bot | watch the bot fill approved fields. [2] on your computer, $0 for personal use or $12 a month for work. [5] |
| fill and sign a pdf | adobe acrobat fill & sign | upload the file and sign in to fill it online for free. [7] |
| submit one form per row | axiom.ai | loop through the sheet and mark completed rows. [8] starter costs $15 a month for 5 hours of runtime. [9] |

## the guard rails

- use a form that permits automation. if the site blocks the bot, finish by hand.
- keep passwords, signatures and payment details out of the sheet. enter them yourself.
- a new bot starts on **Full access**. on **Auto**, it can use your own screen. choose the computer before the first run. [2]
- on **Full access** with no sending rule, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, up to 25 a day.
- through connected apps, purchases, bookings and payments wait for your tap unless you’ve already told the bot to go ahead. [2]

## questions

### what if the form requires an answer i don’t have?

leave it blank and ask for the full question. in the stall example, curtis reads the wattage on the appliance label. he enters it himself and reviews the terms before signing and submitting.

### should i give the bot a verification code in chat?

no. choose **Take control** to sign in, solve a captcha or enter a two-step code yourself. verify the site and account first. choose **Hand control back** when you’re ready. [2]

### what if there’s no review screen?

stop before the first button that could send the form, even if it says next. if typing in the first field commits the entry, fill it yourself.

### should i start again if the form times out?

look for a saved draft or receipt before trying again. mark the row `hold` until you know whether the site received the application.

## sources

1. [composio: google sheets actions](https://docs.composio.dev/toolkits/googlesheets), checked 28 december 2026
2. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
3. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
4. [dusk bot docs: routines](https://dusk.bot/docs/routines)
5. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
6. [google chrome help, fill out forms automatically](https://support.google.com/chrome/answer/142893?hl=en), checked 28 december 2026
7. [adobe acrobat, fill and sign a pdf](https://www.adobe.com/acrobat/online/sign-pdf.html), checked 28 december 2026
8. [axiom.ai, automate form filling](https://axiom.ai/automate/form-filling/), checked 28 december 2026
9. [axiom.ai, browser automation plans](https://axiom.ai/pricing/), checked 28 december 2026

## read next

- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**watch the unit price on items you reorder** compare the pack you actually buy.](https://dusk.bot/use-cases/price-monitoring)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**what is a browser agent?** look at the filters behind the answer.](https://dusk.bot/glossary/browser-agent)
- [**how do i use ai to prepare an expense report?** two slips can still mean one train fare.](https://dusk.bot/use-cases/expense-reports)
- [**a lead research bot that explains why each company fits** a shortlist with reasons, not guesses.](https://dusk.bot/use-cases/lead-research)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
