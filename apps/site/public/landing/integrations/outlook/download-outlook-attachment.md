---
title: "Download an Outlook attachment with AI from its message"
description: "Ask a bot to retrieve a specific Outlook email attachment and name the downloaded copy. See which attachments work and which don't."
url: https://dusk.bot/integrations/outlook/download-outlook-attachment
---

# retrieve the actual file attached to an outlook email

**get the delivery note out of the email before the van arrives.** a bot can find an outlook message, list its attachments and download the file you name.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/outlook/download-outlook-attachment#how-made)

give the copy a filename you will recognise next week. read-only outlook access is enough. this action needs an actual attached file; cloud links and embedded items need a different route.

## download outlook attachment, in plain words

**you name the email and file. the bot finds the rest.** describe the sender, subject and attachment you want.

it finds the message, often with [query emails](https://dusk.bot/integrations/outlook/query-emails) on the right folder, lists what's attached and saves the chosen file under a name you'll recognise. if two files look alike, ask it to show the choices before downloading.

file saved? [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder) can then file the email where it belongs.

## a routine to copy

paste this into a chat with your bot

```
each friday at 13:15, search outlook for this week's delivery-note emails from beth at coldbrook fittings. list each message's attachments. download only actual pdf files and name the copies with their delivery references. return the files and subjects here. report links and embedded items as unsupported. never forward mail or move it to another folder.
```

**when**

fridays at 13:15

**needs**

outlook read only for finding messages, listing attachments and downloading files

what comes back looks like this (an example)

```
coldbrook fittings
- email: delivery cb-217 paperwork, from beth
- file: coldbrook-cb-217-note.pdf

cloud link skipped: not an attached file.
```

## good jobs for it

- **delivery paperwork:** get the supplier's attached note before a shipment arrives.
- **a print proof:** retrieve the image attached to the customer's email.
- **signed forms:** collect the file without forwarding the conversation.
- **a month of receipts:** download them in a steady run. microsoft slows down bursts of parallel downloads from one mailbox.

## before it runs

dusk bot counts **Download Outlook attachment** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Outlook asks for to run it: `Mail.Read`.

## how to start

1. **connect read only.** that covers this outlook collection job.
2. **describe one file.** give the sender or subject. ask the bot to find the email and list its attachments.
3. **resolve lookalikes.** choose the right attachment and a useful filename.
4. **open the download.** open one copy before scheduling collections. pause if unsupported items keep appearing.

## limits worth knowing

- **a cloud link isn't a file attachment.** links and embedded items can't download through this action.
- **similar names can hide different files.** match the filename to its sender and subject before downloading.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `file_name` | yes | The desired filename for the downloaded attachment. |
| `message_id` | yes | The unique identifier of the email message that contains the attachment to be downloaded. |
| `attachment_id` | yes | The Microsoft Graph API attachment identifier (NOT the filename). |

from composio's catalog for Outlook (action `OUTLOOK_DOWNLOAD_OUTLOOK_ATTACHMENT`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Outlook

- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder)
- [query emails in a folder](https://dusk.bot/integrations/outlook/query-emails)
- [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events)
- [send email](https://dusk.bot/integrations/outlook/send-email)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## try it in 2 minutes

1. name one email and the attachment you want
2. ask the bot to list its attachments
3. choose the file and a useful saved name
4. open the downloaded copy

the sender and subject often matter more than "final.pdf".

## what it looks like

before

```
delivery cb-217 paperwork
beth attached a pdf and included a separate cloud link.
```

after the bot

```
coldbrook-cb-217-note.pdf downloaded.
cloud link skipped. original email stays where it was.
```

an illustration with made-up names and numbers.

## mistakes people make

**asking it to download a cloud link**

list the attachments and look for a file, rather than a link.

**trusting "final.pdf"**

match it to the email, sender and other attachments first.

**asking for the picture inside the email text**

embedded images are not attached files. ask for real attachments only.

## questions

### can it download a cloud link attached to an email?

**not through this action.** it needs the attached file itself. a link or embedded item won't do.

### why does it need to list attachments first?

**so it chooses the right file.** listing shows what the message actually carries, instead of guessing from a filename.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**start a new outlook email as a draft** a new email, saved for you to finish.](https://dusk.bot/integrations/outlook/create-email-draft)
- [**an outlook bot for the mail around your meetings** meeting context from the mail you have.](https://dusk.bot/integrations/outlook)
- [**ai file organizer for sorting one project folder** one folder, a backup, a plan first.](https://dusk.bot/use-cases/file-organizer)
- [**put the next step in your microsoft to do list** an agreed task, in its chosen list.](https://dusk.bot/integrations/outlook/create-to-do-task)
- [**decline a specific outlook invitation after your review** choose the invitation and the response first.](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [**find outlook meeting options that fit your attendees** find a time with the right people free.](https://dusk.bot/integrations/outlook/find-meeting-times)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
