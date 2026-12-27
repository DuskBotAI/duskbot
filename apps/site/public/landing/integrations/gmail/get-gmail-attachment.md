---
title: "Download Gmail attachments with AI from the right email"
description: "Bring the signed Gmail attachment to your next call. Find it by sender, subject and filename, get a copy in chat and leave the original in Gmail."
url: https://dusk.bot/integrations/gmail/get-gmail-attachment
---

# get the gmail attachment you actually need

**walk into the call with the signed agreement open.** give the bot the sender, subject and filename.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail/get-gmail-attachment#how-made)

it finds the gmail message, selects the attachment and returns a download in your chat. you get a copy. the original email and attachment stay in gmail, ready to find again.

## what it does

**last month's unsigned contract is no help on today's call.** the bot finds the email, reads its attachment list and downloads the file you mean. it can name the downloaded copy so you recognise it.

give it the sender and rough date as well as the filename. open the returned file and look for the signature.

**it starts from the email, not the filename.** the download needs the message and the attachment's internal id. the bot [searches your mail](https://dusk.bot/integrations/gmail/fetch-emails) to get both. once you've read the file, it can [reply in the same thread](https://dusk.bot/integrations/gmail/reply-to-email-thread).

see also: [download an attachment in outlook](https://dusk.bot/integrations/outlook/download-outlook-attachment)

## when you would use it

- **bring the signed agreement to the call.** fetch it from the venue booking email.
- **use the corrected drawing.** choose the supplier message that replaced the earlier version.
- **find the travel receipt again.** start from the airline email instead of guessing where you saved it.
- **rename the copy you keep.** save a supplier's "scan001.pdf" under the order name, so you find it next time.

## try it

paste this into a chat with your bot

```
every tuesday at 9:30, find emails received since last tuesday from yasmin at fenwick hall. retrieve pdf attachments that the messages describe as signed agreements. return each download here with its email subject and date.

if two files could be the signed version, ask which i mean. if no new agreement arrived, say so briefly. never forward files or change messages.
```

**when**

tuesdays at 9:30

**needs**

gmail read only, with message searches and attachment downloads allowed

what comes back looks like this (an example)

```
new agreement from fenwick hall

- sender: yasmin
- subject: countersigned venue terms
- file: fenwick-signed-venue.pdf

copy ready here. the original stays in gmail.
```

## set it up

1. **connect the inbox holding the file.** give this bot gmail read-only access.
2. **describe the email and attachment.** include sender and subject. ask it to inspect the message first.
3. **open one returned copy.** look for the signature and version date, then set the collection routine. pause it when agreements stop arriving.

## how dusk bot handles it

dusk bot counts **Get Gmail attachment** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.modify`, `gmail.readonly`.

## where it stops

- **same filename, different emails.** name the sender and rough date to distinguish them.
- **local schedules need an awake computer.** a run under 12 hours late runs once when you return. older runs skip; dusk cloud runs on time.

see also: [file organizer](https://dusk.bot/use-cases/file-organizer)

## more a bot can do in Gmail

- [list drafts](https://dusk.bot/integrations/gmail/list-drafts)
- [send email](https://dusk.bot/integrations/gmail/send-email)
- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [move to trash](https://dusk.bot/integrations/gmail/move-to-trash)
- [reply to email thread](https://dusk.bot/integrations/gmail/reply-to-email-thread)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

## what it looks like

before

```
two emails from brackenhill joinery both hold "drawing.pdf":
one from 3 march, one from 17 march.
```

after the bot

```
the bot opens the 17 march email and reads its attachment list.
saved as brackenhill-drawing-rev-b.pdf.
the 3 march version stays in gmail, untouched.
```

an illustration with made-up names and numbers.

## mistakes people make

**asking for contract.pdf with no context**

add who sent it and roughly when. filenames repeat.

**assuming newest means signed**

read the email and open the file. a newer attachment can still be a draft.

## questions

### can i ask for an attachment by filename?

**yes, as a clue.** the bot still finds the email and checks its attachments before downloading.

### does downloading remove the attachment from gmail?

**no.** you get a copy. the original email and file stay where they were.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**look up a gmail contact before choosing an address** recognise the person before using the address.](https://dusk.bot/integrations/gmail/search-people)
- [**ask ai to send the gmail draft you already checked** your finished draft, ready to release.](https://dusk.bot/integrations/gmail/send-draft)
- [**bring a gmail message out of trash** recover the email you meant to keep.](https://dusk.bot/integrations/gmail/untrash-message)
- [**revise a gmail draft without starting over** shorter draft, same files attached.](https://dusk.bot/integrations/gmail/update-draft)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
