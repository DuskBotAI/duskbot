---
title: "Typeform AI assistant for response summaries and intake gaps"
description: "Summarize completed Typeform responses, separate skipped questions from missing answers and review the wording people see when they submit an intake form."
url: https://dusk.bot/integrations/typeform
---

# turn typeform answers into a useful intake brief

**find the intake forms that need a follow-up before you promise anyone a call.** a typeform bot in dusk can read responses alongside the questions and branching rules.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/typeform#how-made)

ask it to pull out the requested service, timing and missing details. keep each response id beside its summary so you can open the original.

## what a bot can do in Typeform

**read the question the respondent saw.** the word “other” means little without its field and choices. use the form definition to match each answer to its prompt. use the response type to decide which submissions belong in the brief.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get Workspace | read | confirm which workspace owns the client intake forms |
| List Forms | read | find the active intake form among similarly titled copies |
| Get Form | read | read field definitions and follow the branches between questions |
| Get Form Responses | read | select completed responses in a date window and page through the results |
| Get Form Messages | read | inspect custom button labels and error messages during a wording review |
| Patch Form | change | apply a chosen change to a form setting without replacing the whole form |

composio, the connection service behind dusk bot's apps, lists **35 Typeform actions** (version 20261101_00, read 20 november 2026 [3]). dusk bot treats 16 as reads, 0 as sends and 19 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [new typeform responses](https://dusk.bot/routines/typeform-new-responses-summary), [client onboarding](https://dusk.bot/use-cases/client-onboarding), [typeform outages, day by day](https://dusk.bot/status/typeform)

## connect Typeform

1. open **Connected apps** in the sidebar.
2. pick Typeform and sign in on Typeform's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Typeform.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**use the form id from the live intake form.** connect typeform to your bot and choose read only. give it your reporting time zone and the questions that matter to the handoff. try an answer from a short branch before scheduling the summary.

## routines to copy

**choose the cutoff before you count responses.** the retrieval action can take up to 30 minutes to show recent submissions. a morning review of yesterday gives late-arriving responses time to appear.

### yesterday’s intake requests

```
every morning at 9, read all completed responses to my intake form submitted yesterday in my time zone. group them by requested service. include the response id, requested timing and one detail i need before a call. keep contact details out of the summary here.
```

daily at 9 am · a service-by-service intake brief

### why the budget field is empty

```
every monday at noon, review last week’s completed intake responses with no budget answer. read the form logic. separate responses whose answers skip the budget question from cases that need a follow-up. if the form changed since submission, mark any uncertain paths as unclear. give me response ids here.
```

mondays at noon · a list of budget gaps worth asking about

### form wording before the next cohort

```
on fridays at 10, read our intake form’s questions, choices and custom messages. look for error messages that ask for a different format from the question. quote both lines and propose a correction here. leave the live form alone.
```

fridays at 10 am · pairs of conflicting instructions with suggested copy

## what it asks you first

**draft the wording in chat first.** a suggestion can stay entirely in dusk. editing form settings, changing messages and deleting responses are writes without a send prompt. keep the bot read only or give an editing routine the instruction “ask me before you change anything”.

## what it cannot do

- **guarantee the last few minutes are complete.** recent responses may take up to 30 minutes to appear in a response lookup.
- **recover an unspoken reason for a blank field.** form logic can explain a skipped question. an unexplained blank stays an open question.
- **use the all-files download for just one respondent.** that action retrieves an archive of uploads for the entire form. these reviews need no file download.

## when to ask the respondent

**let the person supply the missing fact.** if the client chose a service but left the deadline open, carry that question into the call. if you just need to read one submission, open it in typeform. the bot earns its place when you need to compare submissions and branches.

## what it looks like

a fictional example.

before

```
ruth nolan chooses the consultation option. the intake form only asks for a delivery address on the installation branch.
```

after the bot

```
consultation request: no address follow-up. ruth’s answer skips installation. ask about the preferred call date instead.
```

an illustration with made-up names and numbers.

## questions

### can i count just the people who finished the form?

**choose completed responses and a submission window.** ask for all result pages and the total used in the brief. keep partial responses out of that count.

### can this tell me which question people found confusing?

**it can identify wording worth reviewing.** a confusing instruction and an empty answer are clues. ask respondents before concluding why they stopped.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [composio, Typeform toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/typeform), checked 20 november 2026

## read next

- [**how do i use a google sheets bot from chat?** a blank stock count is different from zero.](https://dusk.bot/integrations/google-sheets)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**a dropbox bot for files that arrive out of order** settle the destination before moving the file.](https://dusk.bot/integrations/dropbox)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
