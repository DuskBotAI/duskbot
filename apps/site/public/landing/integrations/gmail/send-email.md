---
title: "Send Gmail emails with AI: review the message first"
description: "Tell a bot what to email, who gets it and which files belong with it. Review recipients and the 20 MB attachment total before you tap Allow."
url: https://dusk.bot/integrations/gmail/send-email
---

# send a gmail email by telling your bot what to say

**get the payroll email ready without assembling it again every friday.** a bot can send through your connected gmail, with cc, bcc, attachments and your signature.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/gmail/send-email#how-made)

give at least one address and a subject or body. sends ask first by default unless you set a daily amount. review the recipients as carefully as the words before tapping allow.

## where it helps

- **supplier details:** send the delivery address you just confirmed.
- **signed paperwork:** send your attached order form, copying only the buyer you name.
- **an announcement:** send the text you approved to your chosen list.
- **travel notes:** email yourself the instructions you gave the bot.

## the short version

**this writes and sends in one step.** give the bot at least one email address, plus a subject or body. a first name alone isn't an address.

- plain text or formatted email
- extra recipients, cc and bcc if you name them
- your gmail signature, when the connection can read it
- attachments totalling no more than 20 mb

still choosing the words? ask to see them in chat first.

**want a second look first?** ask for [a draft instead](https://dusk.bot/integrations/gmail/create-email-draft). answering an existing conversation? [reply in the thread](https://dusk.bot/integrations/gmail/reply-to-email-thread) so it stays together.

## step by step

1. **choose the account.** connect gmail with read and write; read only cannot send.
2. **set the sending rule.** choose ask every time. give the exact addresses and source material.
3. **send yourself a test.** read to, cc and bcc, then the wording and file list before allow.
4. **then repeat it.** add the friday instruction and read the time on the schedule card.

## send this to your bot

paste this into a chat with your bot

```
every friday at 4, read this week's entries in the hours tab of my payroll sheet. add the hours from monday onwards. show me an email to payroll@harlow.example with the daily figures and total. wait for my allow before sending from work gmail. if the sheet has no entries, stay quiet. never add recipients or guess missing hours.
```

**when**

fridays at 16:00

**needs**

work gmail read and write; google sheets access for reading the hours tab; sending set to ask every time

what comes back looks like this (an example)

```
ready for your allow

to: payroll@harlow.example
subject: hours, week of 9 november

31.5 hours this week
- monday: 7.5
- tuesday: 8
- wednesday: 8
- thursday: 8
```

## what can go wrong

- careful with **Full access**: a bot there with no sending rule can send up to 25 a day without asking. give it **Ask every time**.
- **the from address must be yours.** use the connected address or an alias already set up under gmail's send mail as.
- **your signature might be missing.** it needs a saved signature and permission to read it. inspect the sign-off.
- **20 mb is the total attachment limit.** add the file sizes together, rather than judging each alone.

## permissions and asking first

dusk bot counts **Send Email** as a send: it reaches people or moves money, so it waits for your **Allow** (unless you set a daily amount, or the bot is on **Full access** with no sending rule, which lets it send up to 25 a day). a bot you allow only to read can never call it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.modify`, `gmail.compose`, `gmail.send`.

## inputs

| input | required | what it is |
| --- | --- | --- |
| `cc` | no | Carbon Copy (CC) recipients' email addresses. |
| `bcc` | no | Blind Carbon Copy (BCC) recipients' email addresses. |
| `body` | no | Email content (plain text or HTML). |
| `is_html` | no | Set to `True` if the email body contains HTML tags. |
| `subject` | no | Subject line of the email. |
| `attachment` | no | File(s) to attach. |

from composio's catalog for Gmail (action `GMAIL_SEND_EMAIL`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Gmail

- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [send draft](https://dusk.bot/integrations/gmail/send-draft)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [reply to email thread](https://dusk.bot/integrations/gmail/reply-to-email-thread)
- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [list drafts](https://dusk.bot/integrations/gmail/list-drafts)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

a good email to the wrong person is still a bad send.

## try it in 2 minutes

1. set gmail sending to ask every time
2. ask for a two-line test email to yourself
3. read the address and attached filenames
4. tap allow and open the email in your inbox

## what it looks like

before

```
you: send the floor plan to ebba and copy callum.
file: a 26 mb scan.
```

after the bot

```
bot stops: attachments over 20 mb won't go.
a 4 mb export attached instead.
to ebba@bexley.example, cc callum@bexley.example.
sent after you allow it.
```

an illustration with made-up names and numbers.

## quick checklist

- the outgoing account is right
- to, cc and bcc contain only the intended people
- attachments are correct and within 20 mb
- the signature looks right

## mistakes people make

**saying "send it to alex"**

give the exact email address, especially when names overlap.

**forgetting the saved signature**

ask to see the sign-off with the body; the connection needs permission to read it.

**reading the body but skipping cc**

read to, cc and bcc separately before allow.

## questions

### can i send to more than one person?

**yes. name each group.** give the main recipient, extra recipients, cc and bcc. ask to see them separately before allow.

### will this keep an email waiting in drafts?

**no. it sends now.** use create email draft if you want to finish and send it in gmail yourself.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**ask ai to send the gmail draft you already checked** your finished draft, ready to release.](https://dusk.bot/integrations/gmail/send-draft)
- [**a gmail assistant that sorts, drafts and briefs you** what a bot can really do in your inbox.](https://dusk.bot/integrations/gmail)
- [**get the gmail attachment you actually need** the file from the email you meant.](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
