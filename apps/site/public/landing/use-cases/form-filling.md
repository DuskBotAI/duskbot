---
title: "Fill recurring web forms from an approved answer sheet"
description: "Use a bot’s own browser to copy approved answers into a recurring form. See where to take control, resolve ambiguous fields and submit it yourself."
url: https://dusk.bot/use-cases/form-filling
---

# let a bot fill a web form up to the review screen

**the venue wants the same stall details again, but this time the form asks for watts.** let a bot copy the answers you already approved into its own browser.

by [the dusk bot team](https://dusk.bot/about) · checked 20 november 2026 · [how we made this](https://dusk.bot/use-cases/form-filling#how-made)

tell it to stop at unfamiliar units, declarations or the final button. you settle the exceptions while you can still see the fields.

## the routine

**pick an application you can review before it goes through.** confirm how the site saves entries first.

paste this into a chat with your bot

```
each monday at 10, look for a row marked ready in my stalls sheet. use the first ready row only. ask me to confirm it hasn't already gone through. open its venue link on your own desktop. enter approved answers only where the field, unit and event date match. skip blanks. if a next button might send the application, stop there.

show me what you entered and what needs an answer. stop before declarations, uploads, signatures, payment or submission. don't start a second copy. if the site saves entries as you type and i haven't approved that, stop before typing.
```

**when**

mondays at 10 am when the stall coordinator is available

**needs**

an approved row in google sheets, read only access and the bot's own browser

what comes back looks like this (an example, not a real inbox)

```
example field review
curtis | saturday craft stall | frontage 3 metres entered
power draw | blank | sheet says 'one socket', form asks for watts
trader declaration | untouched | coordinator needs to read and sign
```

## decide what can safely go in the boxes

**reuse answers only where the question still means the same thing.** “stall frontage” and “total floor area” can both look like size fields. keep the form label, value and unit together. include the event date so last year's insurance details don't slip in.

## move from the sheet to the form

**keep the source row open beside the work.**

1. have the bot read the named range from google sheets. [1]
2. open the venue form on the bot's own desktop. use screen to watch the field labels. [2]
3. enter the clear matches. read back the visible entries after any page transition. report fields the site cleared or changed.

## take over at the point of commitment

**you make the declaration and press submit.** take control to handle a sign-in, captcha or two-step code. hand control back when the form is ready. [2] if the site blocks automation, finish it manually.

choose ordinary browser autofill for a simple address form. dusk bot makes sense when you have several differently worded questions to match.

## the guard rails

- confirm whether typing creates a saved draft. use a blank practice form if the site's behavior is unclear.
- keep passwords, payment details and signatures out of the answer sheet. enter them yourself when needed.
- read only applies to the sheets connection. watch what the bot types into the website separately.
- for connected-app sends, dusk asks first by default. [2] browser forms still need a clear stopping point.

## what it looks like

an invented application for a weekend market

before

```
curtis has a three-metre stand and asks for a socket. the venue wants frontage in metres, total watts and the trader's signature.
```

after the bot

```
frontage goes in as 3. the bot leaves watts blank. curtis reads the appliance label, enters the correct draw and signs after reviewing the venue terms.
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. choose a permitted practice form
2. prepare a sheet row with one exact match and one missing value
3. watch the bot fill the match and stop at the gap

## mistakes people make

**treating a required box as permission to guess**

leave it blank and quote the full question. a required field still needs a true answer.

**starting again after a timeout**

look for an existing draft or receipt first. the site may already hold the entry.

## what it could save you

about 5 minutes on a familiar form if these timings fit

```
9 minutes reading and typing by hand
- 4 minutes supervising and reviewing the filled form
= 5 minutes per application
```

a rough estimate. it assumes:

- time yourself on the same form version
- include corrections, takeovers and time spent preparing the sheet
- include the final review under both methods

## questions

### can i give it a verification code in chat?

enter the code yourself with take control. that also lets you see which account and site requested it.

### what if there is no final review screen?

choose an earlier stopping point with a clear boundary. if the first field commits the entry, fill that form yourself.

## sources

1. [composio: google sheets actions](https://docs.composio.dev/toolkits/googlesheets), checked 12 november 2026
2. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
3. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
4. [dusk bot docs: routines](https://dusk.bot/docs/routines)

## read next

- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**an ai agent that controls a computer for you** a first task on a bot's own desktop.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**watch the unit price on items you reorder** compare the pack you actually buy.](https://dusk.bot/use-cases/price-monitoring)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**add new records to the end of a google sheets table** new entries after the table you chose.](https://dusk.bot/integrations/google-sheets/append-values-to-spreadsheet)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
