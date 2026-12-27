---
title: "Send a Gmail draft with AI after checking its contents"
description: "Send a saved Gmail draft after checking its recipients, text and cc or bcc. Keep each send under review with the right sending setting."
url: https://dusk.bot/integrations/gmail/send-draft
---

# ask ai to send the gmail draft you already checked

**finish the proposal in gmail, then release it when the client says yes.** the bot sends the saved draft to its saved recipients, including cc and bcc.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail/send-draft#how-made)

it uses the text exactly as it stands. open that copy before allowing the send; edits in chat need a separate draft update.

## where it helps

- send a proposal you finished in gmail once the customer confirms the deadline
- send the venue confirmation after checking its booking reference
- release an introduction after both people agree

## the short version

**write it once in gmail. send that exact copy from chat.** use a draft you wrote yourself or one a bot prepared earlier. ask it to [list your drafts](https://dusk.bot/integrations/gmail/list-drafts) and open the match.

the saved to, cc and bcc decide who receives it. [update the draft](https://dusk.bot/integrations/gmail/update-draft) for a wrong address or sentence, then read the saved email. sending asks by default unless you allow a daily amount.

see also: [email triage](https://dusk.bot/use-cases/email-triage)

## step by step

1. connect gmail and give the bot read and write access.
2. allow listing and opening drafts alongside sending. it needs to show you the saved email.
3. set **Sending on your behalf** to **Ask every time**. test with a draft addressed to yourself.
4. read the saved copy, then allow the send. **Pause** stops the daily ready-draft review.

## send this to your bot

paste this into a chat with your bot

```
every weekday at 4, list gmail drafts whose subject starts with "ready:". show each draft's to, cc, bcc and full text here. ask before each send. send only the copies i allow, exactly as saved. if several drafts fit, ask which i mean. never rewrite a draft or send one i have not seen.
```

**when**

weekdays at 16:00

**needs**

gmail with read and write; sending set to ask every time

what comes back looks like this (an example)

```
1 ready draft
subject: ready: orchard quay venue confirmation
to: nina@orchardquay.example
cc: none
bcc: none

we confirm the room booking for the agreed date. please keep the entrance clear for our equipment.

send this saved copy?
```

## what can go wrong

- careful with **Full access**: a bot there with no sending rule can send up to 25 a day without asking. give it **Ask every time**.
- **save your correction into the draft.** a correction in chat alone leaves the gmail copy unchanged.
- **same subject, different drafts.** ask the bot to show both and let you choose.

see also: [invoice follow-up](https://dusk.bot/use-cases/invoice-follow-up)

## permissions and asking first

dusk bot counts **Send Draft** as a send: it reaches people or moves money, so it waits for your **Allow** (unless you set a daily amount, or the bot is on **Full access** with no sending rule, which lets it send up to 25 a day). a bot you allow only to read can never call it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.compose`, `gmail.modify`.

## more a bot can do in Gmail

- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [send email](https://dusk.bot/integrations/gmail/send-email)
- [update a draft](https://dusk.bot/integrations/gmail/update-draft)
- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [list drafts](https://dusk.bot/integrations/gmail/list-drafts)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

## what it looks like

before

```
draft: "ready: emberwick quote"
to: bettina@emberwick.example
bcc: an old work address
```

after the bot

```
bot shows to, cc and bcc before asking.
you spot the bcc, ask for a draft update, read it again.
sent as saved, to bettina only.
```

an illustration with made-up names and numbers.

## mistakes people make

**fixing an address only in chat**

ask for a draft update, then inspect the saved address.

**leaving bcc out of the preview**

show all three recipient lists. hidden recipients still receive the email.

## questions

### can it change the recipient when it sends the draft?

**change it before the send.** this action uses the saved recipient list. update the draft and read it again first.

### how does it know which draft i mean?

**name the subject and account.** the bot lists drafts and opens the match. if two fit, ask it to show both.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**clear one gmail message without deleting it forever** clear the message, keep recovery possible.](https://dusk.bot/integrations/gmail/move-to-trash)
- [**reply in the gmail conversation you mean** the same subject, with your answer.](https://dusk.bot/integrations/gmail/reply-to-email-thread)
- [**look up a gmail contact before choosing an address** recognise the person before using the address.](https://dusk.bot/integrations/gmail/search-people)
- [**bring a gmail message out of trash** recover the email you meant to keep.](https://dusk.bot/integrations/gmail/untrash-message)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
