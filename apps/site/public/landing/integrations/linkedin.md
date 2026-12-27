---
title: "LinkedIn AI assistant for post reviews, not inbox outreach"
description: "See what a dusk bot can do in LinkedIn: draft and publish posts, read page stats and company details. No inbox messages or connection requests."
url: https://dusk.bot/integrations/linkedin
---

# a linkedin assistant for posts worth reading

**turn a useful customer question into your next linkedin post.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/linkedin#how-made)

a dusk bot can draft in chat, publish posts and read named posts, company details and selected statistics. as of 12 november 2026, the toolkit has 29 actions. it has no inbox messaging, connection requests or general people search. give it the source posts and choose the ai you already sign in to.

## what a bot can do in LinkedIn

**give it the post that deserves a follow-up.** it can read that post, look up a profile or company, and gather available statistics. bring the links you want reviewed; the connection has no general people search.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get my info | read | show which account your post would appear under |
| Get company info | read | pull the company description before drafting a post about it |
| Get post content | read | read the post you linked before writing a follow-up |
| Get share statistics | read | bring the share statistics into your monday review |
| Get organization page statistics | read | pull your organisation page statistics for the team meeting |
| List reactions on entity | read | show who reacted to the post you named |
| Create a LinkedIn post | send: emails wait for your yes, the rest can go out alone | publish the post you approved |
| Create comment on LinkedIn post | send: emails wait for your yes, the rest can go out alone | add the comment you read and approved |

composio, the connection service behind dusk bot's apps, lists **29 LinkedIn actions** (version 20261101_00, read 12 november 2026 [4]). dusk bot treats 15 as reads, 7 as sends and 7 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create a linkedin post.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

## connect LinkedIn

1. open **Connected apps** in the sidebar.
2. pick LinkedIn and sign in on LinkedIn's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your LinkedIn.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start by asking which account is connected.** connect linkedin, confirm the identity and give the bot reading access. add the post links or company you want reviewed. private company stats still depend on what your linkedin account can see.

## routines to copy

**get the page review before the meeting and the draft before you need to post.** these jobs work from named posts and companies, with proposed copy kept in dusk. they need no feed reader or inbox watcher.

### page review before the team meeting

```
every monday at 11, read available linkedin page statistics for the organisation named in your memory notes. show each returned measure with its reporting period. flag missing data. don't claim a campaign caused a change without evidence. return the note here. never change or publish anything.
```

mondays at 11:00 · a page review with reporting periods and visible gaps

### follow-up from a post you pick

```
every wednesday at 2, read the linkedin post links added this week to the content review file in our project folder. pick one with a useful unanswered question. show its source, the question and proposed follow-up wording here. if there are no new links, say so briefly. never publish or comment.
```

wednesdays at 14:00 · one follow-up proposal tied to a named source post

### company wording check

```
on the first day each month at 10, read linkedin company information for the company named in your memory notes. compare its returned description with the approved company description file in our project folder. list wording differences here. never edit the company page or claim you can.
```

first day monthly at 10:00 · a comparison with the approved company description

## what it asks you first

**read the public words while they're still a private draft.** posts and comments count as sends.

a new bot starts on **Full access**, where posts and comments can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

read only blocks uploads, publication and deletion. if you enable changes, allow the exact actions needed. for changes beyond sending, add 'ask me before changing anything'.

## what it cannot do

- **no inbox outreach.** none of the 29 actions reads or sends linkedin direct messages.
- **no connection requests or general people search.** ad targeting search doesn't replace either one.
- **no full feed or comment-inbox digest.** you can read named posts and reactions, and create comments. there's no general feed reader or comment list.
- **no linkedin event triggers.** use scheduled reads rather than promising instant alerts.
- **no local review while your computer sleeps.** dusk cloud keeps schedules running with your desktop off.

## give the writer facts it can point to

**give the writer a fact worth saying in public.** keep approved wording and source post links in a file. tell the bot which facts it may use.

for [social posting](https://dusk.bot/use-cases/social-media-posting), decide who reviews before enabling publication. for [lead research](https://dusk.bot/use-cases/lead-research), use a separate workflow. this connection can't find people, email addresses or phone numbers.

see also: [x (twitter)](https://dusk.bot/integrations/twitter)

## keep the statistics brief small

**put the measure and reporting period where the team can see them.** choose measures your team already uses. a reaction increase says people reacted; sales need their own evidence.

have the report name unavailable statistics so the team knows which questions remain open.

## before any public post

- the connected account is right
- every company claim has a source
- the wording has a human reviewer
- sending is set to ask every time

## mistakes people make

**planning a direct-message campaign here**

the toolkit has no inbox messaging or connection requests.

**calling a reaction increase a sales result**

report the measure and period. keep causal guesses out.

## questions

### can a linkedin ai agent send connection requests and messages?

**not through this toolkit.** neither appears among its 29 actions. it supports posts and comments. set the bot to **Ask every time** to approve each one.

### can claude write my linkedin posts?

**yes. ask a dusk bot to draft in chat.** choose the ai and provide approved facts and source posts. publishing uses a separate action if you allow it later.

### can it monitor every new comment automatically?

**no. there are no event triggers or comment-listing action.** ask for a scheduled review of specific posts instead.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sends](https://dusk.bot/docs/computer)
4. [composio, LinkedIn toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/linkedin), checked 12 november 2026

## read next

- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask what an asana task actually says** the task details before you begin.](https://dusk.bot/integrations/asana/get-a-task)
- [**find the canva design someone shared with you** the shared design you were trying to find.](https://dusk.bot/integrations/canva/list-user-designs)
- [**make a real excel table from the range you choose** a table with its boundaries agreed.](https://dusk.bot/integrations/excel/add-table)
- [**find the excel workbook before reading its cells** find candidate workbooks before opening.](https://dusk.bot/integrations/excel/search-drive-files)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
