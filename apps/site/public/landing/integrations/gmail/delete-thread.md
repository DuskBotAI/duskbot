---
title: "Delete a Gmail thread with AI: permanent removal"
description: "Remove a whole Gmail conversation permanently with AI. Read every reply before deciding; use trash instead if you might need the conversation back."
url: https://dusk.bot/integrations/gmail/delete-thread
---

# permanently delete one gmail conversation with ai

**that old thread can take the signed attachment with it.** delete thread removes every message in a gmail conversation immediately and permanently.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail/delete-thread#how-made)

it skips trash, so there is no undo. use it only for mail you want gone for good. sending approval does not hold deletion; tell the bot to ask before it removes anything.

## what it does

**read back to the first reply before saying goodbye.** a search may match the last message, while the signed file sits further back. the bot needs the thread's id, so it [searches your mail](https://dusk.bot/integrations/gmail/fetch-emails) and reads the match back. have it show the subject, people and message count, then open the whole conversation.

for an ordinary inbox clear-out, [move the message to trash](https://dusk.bot/integrations/gmail/move-to-trash) instead. permanent deletion is for the conversation you have decided must go.

see also: [email triage](https://dusk.bot/use-cases/email-triage)

## when you would use it

- **a secret sent by mistake:** remove a thread containing a password or bank details after you decide it must go.
- **the wrong file:** delete the named conversation after checking every reply.
- **an obsolete conversation:** review it alone, instead of wiping a folder.

## try it

paste this into a chat with your bot

```
every friday at 5, find gmail conversations labelled "to shred". show each subject, everyone in the conversation and its message count here. ask me before deleting anything. delete permanently only the conversations i choose. if i don't reply, delete nothing. leave every other conversation alone.
```

**when**

fridays at 17:00

**needs**

gmail read and write for this bot; keep the allowed actions narrow

what comes back looks like this (an example)

```
2 conversations labelled to shred
- old lease scan: you and vesna, 4 messages
- deposit bank details: you and the letting agent, 2 messages

which conversation should go forever?
```

## set it up

1. **find it first.** connect gmail read only while the bot searches.
2. **read the whole thread.** ask for its subject, people and message count.
3. **allow deletion deliberately.** enable read and write with only the needed actions. say "ask me before deleting anything".
4. **try one proposal.** compare the people and message count with gmail. pause the friday review when you no longer need it.

## how dusk bot handles it

dusk bot counts **Delete thread** as a change: it alters something in Gmail, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Gmail asks for to run it: `https://mail.google.com/`.

## where it stops

- **choose trash while you still have the choice.** it is the route for mail you might need again. this action removes the entire conversation for good.
- **keep deletion out of everyday sorting.** allow only the reads and deletion this job needs, rather than the full gmail action list.

## more a bot can do in Gmail

- [send draft](https://dusk.bot/integrations/gmail/send-draft)
- [reply to email thread](https://dusk.bot/integrations/gmail/reply-to-email-thread)
- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [list drafts](https://dusk.bot/integrations/gmail/list-drafts)
- [move to trash](https://dusk.bot/integrations/gmail/move-to-trash)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

## what it looks like

before

```
search: "bank details" from dalia
match: the last of 6 replies
the signed lease sits in reply 2
```

after the bot

```
bot shows the subject, people and all 6 messages.
you save the lease first, then allow the delete.
the thread is gone for good. trash never held it.
```

an illustration with made-up names and numbers.

## mistakes people make

**using permanent deletion for a tidy inbox**

choose trash when you might want the mail back.

**approving from the subject alone**

read the whole conversation first.

**expecting to restore it later**

this skips trash and has no undo. trash keeps [a way back](https://dusk.bot/integrations/gmail/untrash-message) until it empties.

## questions

### can i restore the thread from gmail trash?

**no. there is no copy in trash.** this action deletes permanently. choose the separate trash action if recovery matters.

### does deleting a thread remove only my last reply?

**it removes them all.** have the bot read the whole conversation, including older replies, before you decide.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**look up a gmail contact before choosing an address** recognise the person before using the address.](https://dusk.bot/integrations/gmail/search-people)
- [**send a gmail email by telling your bot what to say** your words, checked before sending.](https://dusk.bot/integrations/gmail/send-email)
- [**revise a gmail draft without starting over** shorter draft, same files attached.](https://dusk.bot/integrations/gmail/update-draft)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**ai executive assistant or ai chief of staff: which do you need?** one runs your day. one chases the loose ends.](https://dusk.bot/ai-executive-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
