---
title: "Move Gmail messages to trash with AI and a recovery path"
description: "Clear selected Gmail messages while keeping a recovery path. Preview the sender and subject, then have the bot move only the emails you approve."
url: https://dusk.bot/integrations/gmail/move-to-trash
---

# clear one gmail message without deleting it forever

**clear the old shipping notice and keep the booking you still need.** a bot can move a gmail message to trash while leaving the rest of its conversation alone.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/gmail/move-to-trash#how-made)

you can recover it until trash empties. it still uses storage until then. trash moves don't use sending approval, so put 'ask me before moving anything' in the request.

## move to trash, in plain words

**trash one email without wiping the conversation.** the bot searches for the message and checks its subject and first lines. other replies stay where they are.

trash keeps a recovery path until it empties. it doesn't free storage on its own. for a large clear-out, [change labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages) rather than repeating this one. trashed the wrong email? [restore it from trash](https://dusk.bot/integrations/gmail/untrash-message).

## a routine to copy

paste this into a chat with your bot

```
every saturday at 10, find this week's 'your order has shipped' emails from mossgate outfitters. show each date and subject here. ask me before moving anything to trash. move only the emails i approve, then list what moved. never empty trash or touch other mail.
```

**when**

saturdays at 10:00

**needs**

gmail connected with read and write access for message moves

what comes back looks like this (an example)

```
mossgate outfitters: 2 shipping emails this week
- thursday: your order has shipped
- friday: your order has shipped
move both to trash? the other replies will stay put.
```

## good jobs for it

- **drop the old delivery notice.** keep the replacement that has the right date.
- **remove a duplicate booking email.** leave the amended confirmation alone.
- **clear a shipping notice.** keep the replies around it.

## before it runs

dusk bot counts **Move to Trash** as a change: it alters something in Gmail, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.modify`.

## how to start

1. connect the gmail account in **connected apps** with read and write access.
2. start with a search preview showing the sender, subject and first lines.
3. add 'ask me before moving anything to trash' to the routine.
4. pause the routine if its matches drift. fix the search before another run.

## limits worth knowing

- **trash still uses storage.** space only clears when trash empties.
- **one email moves.** the rest of its conversation stays put.
- **put the pause in the request.** say when the bot should show its matches and ask you to choose.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `message_id` | yes | Required. |

from composio's catalog for Gmail (action `GMAIL_MOVE_TO_TRASH`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Gmail

- [restore trashed message](https://dusk.bot/integrations/gmail/untrash-message)
- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [list drafts](https://dusk.bot/integrations/gmail/list-drafts)
- [reply to email thread](https://dusk.bot/integrations/gmail/reply-to-email-thread)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

start with one email you'd recognise in trash, then widen the search.

## try it in 2 minutes

1. pick a harmless old email
2. ask the bot to find it without changing anything
3. match the sender and subject to the email you meant
4. approve that message only, then look in trash

## what it looks like

before

```
thread with dunmore deliveries:
notice for 12 may
replacement notice for 14 may
your reply
```

after the bot

```
the 12 may notice moved to trash.
the 14 may notice and your reply stay put.
storage use unchanged until trash empties.
```

an illustration with made-up names and numbers.

## before the move

- the connected inbox is right
- the sender and first lines match
- you approved individual messages
- the request forbids emptying trash

## mistakes people make

**trashing mail to free space immediately**

it still counts toward storage. don't confuse moving with permanent removal.

**matching only a common subject**

add the sender and date range. read the preview before saying yes.

**picking the email by its place in a list**

the bot needs the message's own id. let it search, then read back the subject and first lines.

## questions

### can i get the email back after the bot trashes it?

**yes, until trash empties.** ask the bot to restore it, or move it back from gmail's trash yourself.

### will this erase all replies with the same subject?

**no. it targets one email.** ask to see every selected message. matching subjects don't mean you approved a whole conversation.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**bring a gmail message out of trash** recover the email you meant to keep.](https://dusk.bot/integrations/gmail/untrash-message)
- [**a gmail assistant that sorts, drafts and briefs you** what a bot can really do in your inbox.](https://dusk.bot/integrations/gmail)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**permanently delete one gmail conversation with ai** permanent means every message in it.](https://dusk.bot/integrations/gmail/delete-thread)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
