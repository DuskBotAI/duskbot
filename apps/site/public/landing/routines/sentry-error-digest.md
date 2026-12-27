---
title: "Sentry error digest for the morning engineering handoff"
description: "Give the next engineer a short list of unresolved production errors in Sentry, with issue IDs and the last time each error appeared in the past day."
url: https://dusk.bot/routines/sentry-error-digest
---

# a morning digest of unresolved sentry errors

**give the morning engineer an issue to open for each error that kept happening overnight.**

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/routines/sentry-error-digest#how-made)

this routine reads unresolved sentry issues with production events in the last day. you get one line per issue in dusk chat, with the latest occurrence you can inspect. repeated events stay together.

## the message

paste this into a chat with your bot

```
every day at 8am, list unresolved sentry issues with production events in the past 24 hours. use only project id 427136 in the organization millbank-tools.

follow the issue pages. for each group, read its events in that same window and environment. take the newest event time you can verify. in this chat list the five most recently seen groups, newest first. include the issue id, error title, latest event time with zone, and owner if available. say how many other groups qualified.

never resolve or assign an issue. leave raw event bodies out of chat. stay quiet if the whole search succeeds with no matches. if any read fails, name the missing coverage.
```

**when**

daily at 8am in your time zone, looking back 24 hours

**needs**

sentry read access to your organization, the project’s issues and their events. replace the organization slug and project id with yours.

## what comes back

an example, not a real run

```
production · past 24 hours · 08:00 utc
web-418 · timeout saving delivery address · latest 07:42 utc · owner nell finch
web-405 · missing receipt template · latest 03:16 utc · no owner listed
no other groups qualified.
```

## make it yours

- **pick the handoff hour.** schedule the digest just before someone takes the queue. keep the time zone beside each event.
- **separate test traffic.** use the exact environment name your project uses for live traffic.
- **choose the cutoff.** for a weekend handoff, widen the event window and label it in the digest.

see also: [gitlab merge request digest](https://dusk.bot/routines/gitlab-merge-request-digest)

## when it goes wrong

- **an old error looks new.** the latest event tells you when it happened again. open the issue before calling it a new defect.
- **a familiar error disappears.** compare the project id, environment and time window with a known event. a mistyped filter can return an empty list. [1]

## what the handoff leaves out

**this digest answers which errors recurred and still need a look.** a burst that someone resolved overnight falls outside the search. if you need an incident timeline, include resolved issues in a separate review.

a morning routine is the wrong pick for waking the on-call engineer during an outage. keep your incident alerts for that job.

see also: [sentry](https://dusk.bot/integrations/sentry)

## questions

### does the first issue have the biggest impact?

**the order tells you which error happened most recently.** an event at 07:59 can outrank an older outage. use the issue details to judge severity.

### why does the same id appear on consecutive mornings?

**the error happened in both windows and still qualifies.** keeping the id makes it easier to follow the investigation across handoffs.

## sources

1. [composio: sentry actions](https://docs.composio.dev/toolkits/sentry), checked 20 november 2026
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)

## read next

- [**triage a github issue when it opens** a new report, with context for a maintainer.](https://dusk.bot/routines/github-issue-triage)
- [**triage bug reports before they reach an engineer** give the engineer a better starting point.](https://dusk.bot/use-cases/bug-triage)
- [**which urgent zendesk tickets still need an owner?** start the shift with unclaimed urgent work.](https://dusk.bot/routines/zendesk-urgent-tickets)
- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)
- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
