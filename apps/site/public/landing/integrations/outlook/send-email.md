---
title: "Send Outlook email with AI after a recipient check"
description: "Let a bot prepare and send an Outlook email with a subject, body and optional files. Review recipients and attachments using dusk bot's sending controls."
url: https://dusk.bot/integrations/outlook/send-email
---

# send an outlook email with the details checked

**get the final dispatch note to the customer without another round of copying.** give the bot an outlook recipient, subject and text, plus files and any cc or bcc.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/outlook/send-email#how-made)

it prepares a preview and sends after you allow it by default. you can also set a daily amount. this action sends immediately rather than saving a draft.

## what it does

**turn the agreed words and final file into a ready-to-send email.** the bot needs a recipient, subject and body. it can attach one file or several; each needs content, a valid name and a file type.

a different from address needs send-as or send-on-behalf permission. typing an address grants nothing. use plain text unless formatting matters; the body and chosen format must match.

answering an email someone sent you? [reply to email](https://dusk.bot/integrations/outlook/reply-to-email) keeps the thread. want to read it in outlook first? [create email draft](https://dusk.bot/integrations/outlook/create-email-draft) saves it unsent.

## when you would use it

- email an agreed delivery note to the warehouse address you name
- send a workshop access letter with its final pdf
- send a short internal notice to a fixed list
- write a new supplier request as a new email, rather than pretending it belongs to an old thread

## try it

paste this into a chat with your bot

```
every thursday at 10:10, read final dispatch notes added this week to my local dispatch folder. use the customer contact address in each note. skip any note without a final mark or a complete address. show each recipient, subject, full body and attachment name here.

wait for my approval before sending through outlook. save a sent-items copy and report the result. never replace recipients or use unfinished files. if a send result is unclear, ask me before trying again.
```

**when**

thursdays at 10:10

**needs**

outlook with read and write; access to the dispatch folder; sending set to ask every time

what comes back looks like this (an example)

```
dispatch email for review
- customer: rachel at rivermint ceramics
- to: address from the final dispatch note
- subject: dispatch note for the kiln shelves
- attachment: final-dispatch-note.pdf
show the full address and body before allowing this send.
```

## set it up

1. connect the outlook mailbox and give the dispatch bot read and write.
2. set **Sending on your behalf** to **Ask every time**.
3. give the recipient address and final file. ask to see every recipient, the body and attachment name.
4. open the sent-items copy after the first send, then schedule the folder review.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `to` | yes | The primary recipient's email address(es). |
| `body` | yes | The content of the email body as a plain string (plain text or HTML based on `is_html`). |
| `subject` | yes | The subject line of the email. |
| `is_html` | no | Specifies if the email body is HTML; `True` for HTML, `False` for plain text. |
| `to_name` | no | The display name of the primary recipient. |
| `cc_emails` | no | List of email addresses for CC recipients. |

from composio's catalog for Outlook (action `OUTLOOK_SEND_EMAIL`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Send email** as a send: it reaches people or moves money, so it waits for your **Allow** (unless you set a daily amount, or the bot is on **Full access** with no sending rule, which lets it send up to 25 a day). a bot you allow only to read can never call it.

the permissions Outlook asks for to run it: `Mail.Send`.

## where it stops

- careful with **Full access**: a bot there with no sending rule can send up to 25 a day without asking. give it **Ask every time**.
- **use the full recipient address.** a name alone leaves room for a wrong match. a different from mailbox also needs permission.
- **an attachment can fail the send.** empty files, missing names or missing file types need fixing first.

## more a bot can do in Outlook

- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder)
- [query emails in a folder](https://dusk.bot/integrations/outlook/query-emails)
- [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## what it looks like

before

```
the delivery note for jessop yard is final.
you ask for it to go to the warehouse address, with greta on cc.
```

after the bot

```
to: the warehouse address you gave
cc: greta
subject: delivery note for thursday
attached: jessop-delivery-note.pdf
sent after your ok.
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. connect outlook and set sending to ask every time
2. ask for a short test email addressed to yourself
3. read the full preview and allow that send
4. open its sent-items copy

look in sent items before retrying. the customer may already have the first email.

## mistakes people make

**approving "attachment included" without a filename**

ask for each filename and make sure it matches the final copy.

**retrying when the send result is unclear**

look in sent items and ask before sending again.

## questions

### can it send the same email to more than one person?

**yes, including cc and bcc.** primary recipients can use comma-separated addresses. cc and bcc have separate lists. inspect all three before allowing the send.

### can it send from our shared mailbox?

**only with the right mailbox permission.** the action accepts a from address. the connected account still needs send-as or send-on-behalf access.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**an outlook bot for the mail around your meetings** meeting context from the mail you have.](https://dusk.bot/integrations/outlook)
- [**ai email triage: let a bot sort your inbox and draft the replies** the routine, the guard rails, the limits.](https://dusk.bot/use-cases/email-triage)
- [**start a new outlook email as a draft** a new email, saved for you to finish.](https://dusk.bot/integrations/outlook/create-email-draft)
- [**put the next step in your microsoft to do list** an agreed task, in its chosen list.](https://dusk.bot/integrations/outlook/create-to-do-task)
- [**decline a specific outlook invitation after your review** choose the invitation and the response first.](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [**retrieve the actual file attached to an outlook email** retrieve the attachment, not its link.](https://dusk.bot/integrations/outlook/download-outlook-attachment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
