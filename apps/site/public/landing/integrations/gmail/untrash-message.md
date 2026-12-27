---
title: "Restore a trashed Gmail message with AI"
description: "Recover a Gmail message from trash by asking a bot to find and restore the exact email. Learn which reference it needs and what recovery cannot promise."
url: https://dusk.bot/integrations/gmail/untrash-message
---

# bring a gmail message out of trash

**bring back the email you meant to keep.** tell the bot which gmail account, who sent it and roughly when.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/gmail/untrash-message#how-made)

it finds the message in trash and restores the match you choose. restoration needs write access and does not automatically pause. ask to see the subject and date first so a familiar title does not pick the wrong email.

## what it does

**you emptied a newsletter folder and took the flight confirmation with it.** the bot can search trash and restore that message. give it the account, sender, date or subject so it can separate similar results.

restoring undoes [a move to trash](https://dusk.bot/integrations/gmail/move-to-trash). this action has no destination-folder choice, so you may still need to find where gmail put it. ask the bot to [search your mail](https://dusk.bot/integrations/gmail/fetch-emails) afterwards.

permanently deleted mail is beyond this action’s reach.

## when you would use it

- **rescue a travel confirmation.** get it back before checking the ticket number.
- **undo a bad cleanup.** restore the customer approval you still need.
- **find proof of purchase.** recover the warranty email before a repair visit.

## try it

paste this into a chat with your bot

```
find the email from claire@ledgerly.example i deleted last week, show me the subject and date, and restore it when i say yes. use my work gmail account. restore only that message. never empty trash or restore other mail.
```

**when**

once, when you ask to recover the email

**needs**

gmail connected with read and write to restore messages

what comes back looks like this (an example)

```
1 match in work gmail trash
from: claire@ledgerly.example
subject: your q3 return is ready to sign
date: 5 november 2026

restore this message?
```

## set it up

1. **name the account.** label your gmail connection so the bot searches the right mailbox.
2. **find before restoring.** read only can find the message; restoration needs read and write.
3. **choose the match.** read its sender, subject and date, then say yes to that email.
4. **open gmail afterwards.** confirm the message has left trash and find its new location.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `message_id` | yes | Required. |

from composio's catalog for Gmail (action `GMAIL_UNTRASH_MESSAGE`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Untrash Message** as a change: it alters something in Gmail, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.modify`.

## where it stops

- **permanently deleted mail cannot come back here.** search trash before asking this action to restore it.
- **work and personal trash are different places.** name the account in the request.

## more a bot can do in Gmail

- [move to trash](https://dusk.bot/integrations/gmail/move-to-trash)
- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [list drafts](https://dusk.bot/integrations/gmail/list-drafts)
- [reply to email thread](https://dusk.bot/integrations/gmail/reply-to-email-thread)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

## what it looks like

before

```
trash: 3 emails titled "your booking".
only the 2 june one from caradoc air holds the flight.
```

after the bot

```
restored: the 2 june caradoc air email.
the other two stay in trash.
out of trash, though this action picks no folder.
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. name the gmail account
2. describe one trashed email
3. ask to see its subject and date first
4. restore that match and find it in gmail

searching trash can stay read only until you have found the email you want.

## mistakes people make

**restoring every matching subject**

compare sender and date too. similar subjects can hide different messages.

**expecting a chosen folder**

restore first, then ask separately if you need the email moved.

**asking it to restore a thread it deleted for good**

permanent deletion skips trash. nothing here can bring it back.

## questions

### does restore always put the message in my inbox?

**no destination choice comes with this action.** it removes the email from trash. look for it in gmail afterwards.

### can it recover every message from a conversation at once?

**this action restores one message. the untrash thread action restores the whole conversation.** ask for the list first either way.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**clear one gmail message without deleting it forever** clear the message, keep recovery possible.](https://dusk.bot/integrations/gmail/move-to-trash)
- [**a gmail assistant that sorts, drafts and briefs you** what a bot can really do in your inbox.](https://dusk.bot/integrations/gmail)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**permanently delete one gmail conversation with ai** permanent means every message in it.](https://dusk.bot/integrations/gmail/delete-thread)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
