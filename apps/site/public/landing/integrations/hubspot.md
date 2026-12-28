---
title: "HubSpot AI assistant for customer handovers and CRM notes"
description: "Use dusk bot to review HubSpot contacts, company links and open tickets. Copy customer handover routines and keep CRM changes under your instructions."
url: https://dusk.bot/integrations/hubspot
---

# a hubspot assistant for the customer handover

**learn the champion left before you walk into the kickoff call.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/hubspot#how-made)

ask the bot for a hubspot account brief ten minutes before: linked contacts, company details, deals and tickets, with record links beside the gaps. start read only. it hands you the questions the crm can answer and the ones a person still needs to ask. notes and tasks can come later.

## what a bot can do in HubSpot

**walk in with the account story, not a company-name guess.** start from the customer’s actual hubspot record. read linked contacts, company details and open tickets. keep real associations separate from records that merely look related.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search contacts by criteria | read | find the champion’s contact before the kickoff call |
| Search companies | read | find the customer company among similar names |
| Get company | read | read the account details before the meeting |
| List object associations | read | see which contacts and records really belong to this company |
| Search tickets | read | pull open tickets before promising a smooth launch |
| Get ticket | read | read the ticket behind the customer’s complaint |
| Create note | change | save the handover note you read and approved |
| Create task | change | add the follow-up you agreed in the handover |

composio, the connection service behind dusk bot's apps, lists **354 HubSpot actions** (version 20261104_00, read 12 november 2026 [4]). dusk bot treats 160 as reads, 8 as sends and 186 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create a new marketing email.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [mailchimp](https://dusk.bot/integrations/mailchimp)

## connect HubSpot

1. open **Connected apps** in the sidebar.
2. pick HubSpot and sign in on HubSpot's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your HubSpot.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start with the customer you meet next.** connect hubspot and allow the account bot read only. give it the company record or enough detail to find candidates. ask for linked contacts and open questions.

when that brief is useful, allow only the note or task action you need. leave other crm changes out.

## routines to copy

**get the brief before the call, not halfway through it.** paste a company link and choose the time. these jobs use hubspot records or details you put in chat; no separate files to hunt down.

### kickoff account brief

```
every monday at 2, prepare a read-only handover brief here for the hubspot customer companies whose links i put in this chat. inspect company details, linked contacts, deals and open tickets. give me record links and flag unclear associations or missing contact details. ask me which questions to take into the kickoff. never create contacts, link records or change anything.
```

mondays at 14:00; choose ten minutes before your usual kickoff · account context, linked contacts and open questions before the call

### ticket queue age review

```
every weekday at 9, search the hubspot support queue i name in this chat. use the ticket age and status rules i give you here; ask for them if missing. open each ticket that needs a person. report its owner and age when available, and flag missing details. never close tickets or change records.
```

weekdays at 9:00 · tickets needing the support lead’s attention, with their owners and ages

### save approved handover notes

```
every friday at 3, review handover notes i added to this chat during the week. find each company in hubspot and read existing notes to avoid duplicates. show the company link and proposed note here. ask me before creating anything. save only notes i choose, then report where they went. show unclear company matches and stop. never add a claim beyond my handover text.
```

fridays at 15:00 · your reviewed handover text saved to the chosen company records

see also: [hubspot stale deals](https://dusk.bot/routines/hubspot-stale-deals), [crm updates](https://dusk.bot/use-cases/crm-updates)

## what it asks you first

**notes and tasks go into the crm without an automatic approval stop.** the routine asks because you told it to. keep the action list narrow and the proposed text beside its company link. record links follow the same write rules.

hubspot marketing emails count as sends. a new bot starts on **Full access**, where marketing emails and other sends can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. leave marketing email actions out of a handover job.

## what it cannot do

- **repair records with read-only access.** finding a missing association and fixing it need different permissions.
- **identify a company from a name alone.** ask for actual associations and the evidence behind any proposed link.
- **send customer email with the highlighted reads.** connect the relevant mailbox separately if correspondence belongs in the job.
- **review support while its computer sleeps.** keep the app on an awake machine or use dusk cloud for scheduled work while you are away.

## find the person behind the company name

**the champion leaving is a terrible kickoff surprise.** use the brief to find who is actually linked to the company and what details are missing. hubspot can show its associations; a similar name is only a search clue. ask the customer about gaps the crm cannot settle.

[salesforce](https://dusk.bot/integrations/salesforce) has its own actions if that is your team’s crm. keep [lead research](https://dusk.bot/use-cases/lead-research) separate from customer facts until a person reviews it.

## internal doubts should not become customer promises

**read the open ticket before promising a clean handover.** an internal note can carry doubts and questions. a customer email turns your words into a promise.

name the approved note and company. if the next job uses [gmail](https://dusk.bot/integrations/gmail), name the account and ask for a draft. read it beside the customer record before sending.

## what it looks like

an invented kickoff example

before

```
marco opens the kickoff call and asks for the champion. the customer says she left. the account handover never reached him.
```

after the bot

```
ten minutes before the call, the bot lists the linked contacts, the open ticket and the missing role details. marco asks who now owns the rollout before promising dates.
```

an illustration with made-up names and numbers.

## mistakes people make

**linking records because their names match**

show existing associations and ask a person about uncertain matches.

**giving a note bot every crm writing action**

allow only the note and reading actions its job requires.

## questions

### what is a practical hubspot ai agent routine?

**prepare the account brief before the kickoff.** linked contacts, company details and open tickets give you questions to take into the call. start with read-only access.

### can claude add notes to hubspot for me?

**yes, if the bot can use the create-note action.** the routine above asks before saving because you told it to. note creation does not automatically wait.

### can it merge duplicate contacts safely on its own?

**keep this job to finding unclear matches.** these routines do not merge contacts. read-only access keeps possible duplicates as a review list.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sending](https://dusk.bot/docs/computer)
4. [composio, HubSpot toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/hubspot), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how can ai triage a customer support inbox in zendesk?** see which reply is due first.](https://dusk.bot/use-cases/customer-support-inbox)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
