---
title: "Salesforce AI assistant for deal reviews and lead checks"
description: "Review Salesforce opportunities, leads and follow-up tasks with dusk bot. Copy bounded routines and see where read-only access stops record changes."
url: https://dusk.bot/integrations/salesforce
---

# a salesforce assistant that checks the record first

**find the deal with no next step on monday, before it slips at quarter end.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/salesforce#how-made)

a dusk bot can search salesforce opportunities, leads and follow-up tasks with read-only access. get the owner, close date and missing next step together in chat. creating tasks or changing deals needs write access. start with the review; let the owner answer the gap.

## what a bot can do in Salesforce

**choose the record type and review question first.**

- an opportunity review should cite opportunity details.
- a lead intake check should stay with lead fields.
- these actions support those jobs without making the bot roam through every crm object.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search opportunities | read | pull every deal closing this month before the monday meeting |
| Get opportunity | read | open a deal before describing its next step |
| Search leads | read | find leads matching the intake criteria you set |
| Get lead | read | inspect a lead before flagging missing information |
| Search tasks | read | find the follow-up that should happen before the deal closes |
| Search contacts | read | locate the contact relevant to a customer question |
| Create task | change | record an agreed follow-up as a new task |
| Update opportunity | change | fix a field you asked it to fix, nothing else |

composio, the connection service behind dusk bot's apps, lists **327 Salesforce actions** (version 20261104_00, read 12 november 2026 [4]). dusk bot treats 175 as reads, 10 as sends and 142 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send email.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [crm updates](https://dusk.bot/use-cases/crm-updates)

## connect Salesforce

1. open **Connected apps** in the sidebar.
2. pick Salesforce and sign in on Salesforce's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Salesforce.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give the bot the fields that define your question.**

allow salesforce for your sales bot in **connected apps**. start with the read actions needed for an opportunity and task review. name the team, records and fields.

if your crm uses terms in a special way, explain them before scheduling.

## routines to copy

**keep the pipeline where it is. bring the gaps here.** define the fields your team uses. these routines read records and ask questions; they don't rewrite stages or owners.

### close-date review

```
every monday at 8, find our team's salesforce opportunities expected to close this month. read the deal details and related follow-up tasks where available. list those with no saved next step here. show the saved close date and owner. leave both alone. flag any records you cannot read.
```

mondays at 8:00 · deals with missing next steps for the pipeline meeting

### lead intake gaps

```
every weekday at 2, review new leads in salesforce that match our intake criteria. flag missing company or contact details. separate those gaps from leads ready for our qualification check. link findings to the records here. never guess field values, enrich details or convert leads.
```

weekdays at 14:00 · an intake checklist beside the source lead records

### friday follow-up audit

```
every friday at 10, find my salesforce tasks due this week. compare their saved status with related opportunity details you can read. list unfinished follow-ups and unclear links here. leave task statuses alone. if all are complete, say so in one line.
```

fridays at 10:00 · unfinished follow-ups and unclear links in your chat

see also: [hubspot stale deals](https://dusk.bot/routines/hubspot-stale-deals)

## what it asks you first

**keep the review read only until you want record changes.** that blocks task creation and opportunity edits. if you later allow writes, put "ask me before you change anything" in the job. the sending setting does not hold record changes.

a new bot starts on **Full access**, where sends other than single emails can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

## what it cannot do

- **it cannot change stages, owners or tasks with read-only access.** allow specific writes only if record maintenance becomes part of the job.
- **it cannot fill gaps without evidence.** report an empty field as empty and ask its owner.
- dusk classes **query contacts by name** as a write, so a read-only bot can't use it. use the search actions above instead.
- **a sleeping local computer cannot deliver the review.** keep dusk open and the machine awake, or use dusk cloud.

## define what counts as a next step

**find the ownerless next step on monday, rather than at quarter end.** tell the bot where your team saves next steps. a linked task and a vague note need different follow-up. ask it to bring both into the review.

use [lead research](https://dusk.bot/use-cases/lead-research) for a separate company brief. if your pipeline lives in [hubspot](https://dusk.bot/integrations/hubspot), start with its own record actions.

## mail needs its own connection

**bring the customer thread into the deal review when it matters.** connect [gmail](https://dusk.bot/integrations/gmail) separately and name the threads to read. salesforce access alone does not include that inbox.

keep the crm finding beside the email evidence. missing correspondence belongs in the questions for the owner.

## what it looks like

before

```
leah sees a deal closing this month. the next-step field is empty.
```

after the bot

```
review question
- close date: saved in salesforce
- next step: missing
- follow-up tasks: read before calling it stalled

question for the owner: what happens before the close date?
```

an illustration with made-up names and numbers.

## mistakes people make

**calling a deal healthy from a close date**

ask what saved next step supports that judgment.

**letting a reviewer fix fields**

keep it read only until you choose a separate maintenance job.

**assuming every lookup is a read**

use the exact search and get actions listed above.

## questions

### what can a salesforce ai agent do without editing my crm?

**bring record gaps into your chat.** the listed read actions cover opportunity searches, lead details and tasks. these routines return lists without changing records.

### can claude update salesforce opportunities?

**yes, if you allow that update action.** your bot uses the ai you choose. keep reviews read only, or tell it to ask before every record change.

### how do i stop the bot making up missing lead information?

**make missing values part of the result.** define the required fields and forbid guesses. open the linked records in the first reports and compare their fields.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: approval and sending](https://dusk.bot/docs/computer)
4. [composio, Salesforce toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/salesforce), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
