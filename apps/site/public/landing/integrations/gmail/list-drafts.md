---
title: "List Gmail drafts with AI and find unfinished emails"
description: "Find the Gmail reply you meant to finish. A bot reads recipients, subjects and draft text, then lists what each email still needs."
url: https://dusk.bot/integrations/gmail/list-drafts
---

# find the gmail drafts you have left unfinished

**find the reply you meant to finish last week.** a bot lists saved gmail drafts with recipients, subjects and full text, using read access alone.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail/list-drafts#how-made)

ask what each draft still needs and get a useful to-do list back. gmail returns drafts without a fixed order, in batches. new drafts can take time to appear, so let the bot finish the list.

## what it does

**find the half-written email before it becomes a missed reply.** full draft details let the bot see who it's for and what remains unfinished. a subject alone rarely tells the whole story.

gmail returns long lists in batches without sorting them by date. the bot needs to keep reading until there are no more. an incomplete search should say what it missed.

**found the draft? finish it there.** the bot can [rework the saved copy](https://dusk.bot/integrations/gmail/update-draft) or [send it as it stands](https://dusk.bot/integrations/gmail/send-draft) once you've read it.

see also: [email triage](https://dusk.bot/use-cases/email-triage), [daily briefing](https://dusk.bot/use-cases/daily-briefing)

## when you would use it

- **recover a forgotten follow-up.** find the unfinished grant reviewer email without opening every draft.
- **see what you might clear.** collect recipients and subjects before cleaning the folder yourself.
- **check a lost compose window.** look for the saved proposal before writing it again.
- **spot drafts with no recipient.** read the full details and flag any with an empty to line.

## try it

paste this into a chat with your bot

```
on mondays at 2, read all my gmail drafts with full details. keep fetching batches until the list ends.

show a checklist here for drafts addressed to pebblewake arts. include recipient, subject and what looks unfinished. mark anything you can't tell as unknown. say if an error leaves the list incomplete. never edit, delete or send a draft.
```

**when**

mondays at 14:00

**needs**

gmail read only, including full draft details

what comes back looks like this (an example)

```
pebblewake arts drafts
- marina: workshop proposal; closing paragraph unfinished.
- jun: materials list; body mentions an attachment to confirm.

end of draft list reached.
```

## set it up

1. **start with a reader.** give the bot gmail read only in connected apps.
2. **ask for the whole draft.** recipients and bodies help distinguish two emails with similar subjects.
3. **try one checklist.** inspect it before scheduling. use **edit** for timing and **pause** to stop future runs.

## how dusk bot handles it

dusk bot counts **List Drafts** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.compose`, `gmail.modify`, `gmail.readonly`.

## where it stops

- **give a fresh draft time to appear.** a short delay after saving is normal for this listing.
- **get the full folder, not its first batch.** the bot should say where an error stopped it.

## more a bot can do in Gmail

- [update a draft](https://dusk.bot/integrations/gmail/update-draft)
- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [move to trash](https://dusk.bot/integrations/gmail/move-to-trash)
- [reply to email thread](https://dusk.bot/integrations/gmail/reply-to-email-thread)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

## what it looks like

before

```
drafts folder: about 40 saves, in no order.
the one you need goes to agnes about a grant extension.
```

after the bot

```
bot reads every batch until none are left.
match: "re: grant extension", to agnes, last paragraph unfinished.
nothing changed, nothing sent.
```

an illustration with made-up names and numbers.

## mistakes people make

**assuming the first draft is the newest**

the list has no guaranteed order. ask for the details rather than trusting position.

**retrying a fresh save over and over**

wait, then ask again. fast repeated requests can make the list harder to retrieve.

## questions

### can it list draft bodies as well as subjects?

**yes, ask for full details.** the bot can read the draft text as well as its subject.

### why is the draft i just created missing?

**the listing can lag behind a save.** wait before asking again. rapid repeat requests can hit gmail rate limits.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**look up a gmail contact before choosing an address** recognise the person before using the address.](https://dusk.bot/integrations/gmail/search-people)
- [**send a gmail email by telling your bot what to say** your words, checked before sending.](https://dusk.bot/integrations/gmail/send-email)
- [**bring a gmail message out of trash** recover the email you meant to keep.](https://dusk.bot/integrations/gmail/untrash-message)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**ai executive assistant or ai chief of staff: which do you need?** one runs your day. one chases the loose ends.](https://dusk.bot/ai-executive-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
