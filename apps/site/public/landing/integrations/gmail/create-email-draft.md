---
title: "How to use AI to draft Gmail replies for review"
description: "Draft one reply with Gemini in Gmail or schedule a morning batch with dusk bot. Keep replies in the original thread and skip emails you’ve already answered."
url: https://dusk.bot/integrations/gmail/create-email-draft
---

# can ai draft gmail replies without sending them?

yes, dusk bot can save gmail replies as drafts each morning without sending them. [4] [8] the desktop app costs $0 for personal use or $12 a month for work. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail/create-email-draft#how-made)

for one reply, use gemini in gmail if you have **Help me write**. on your computer, click **Reply**, describe what to say in the prompt bar and click **Create**. [6]

## create email draft, in plain words

**Create email draft** saves your reply in gmail for review. **Reply to email thread** sends it. [8]

### how do i keep the draft in the original gmail thread?

**ask dusk bot to use the same thread and leave the subject field blank.** even copying the original subject into that field starts a new conversation. [8]

```
find shreya’s last email about invoice 1042. save a reply to shreya alone in that thread. leave the subject field blank. say i’ll check both shipping charges and get back to her by 3 pm. don’t send it.
```

if the thread won’t open, look in **Drafts** before trying again. the gmail connection saves a separate draft using any subject you gave it. [8]

## a routine to copy

paste this into a chat with your bot

```
ask me once which client email domain to use. every weekday at 9 am, find gmail messages from that domain since the last run. start with the past 24 hours on the first run.

read each thread. skip it if i’ve answered the latest message or there’s already a draft. if you need a decision, ask me here instead of drafting a reply.

save one short reply per thread in gmail drafts. address only the sender. use the original thread and leave the subject field blank. keep it friendly, no exclamation marks. sign with my first name. never send.

list each draft here by sender and subject. stay quiet if there’s nothing new.
```

**when**

weekdays at 9 am. monday’s run picks up mail since friday morning.

**needs**

gmail read and write access for this bot, limited to reading mail and creating drafts

what comes back looks like this (an example)

```
1 draft · shreya · revised quote
the reply confirms receipt of the new file.

1 question · dinesh · delivery date
can we deliver by friday? i left this one for you.
```

see also: [email triage](https://dusk.bot/use-cases/email-triage)

## good jobs for it

- turn call notes into a follow-up. cc the project lead and include only the dates you agreed on.
- reply to a supplier with the invoice from their last email attached.
- decline an invitation in two lines. thank the host without inventing an excuse.

## before it runs

dusk bot counts **Create email draft** as a change: it alters something in Gmail, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.compose`, `gmail.modify`, `gmail.readonly`.

### can dusk bot send an email without asking me?

**yes, if you choose Allow a daily amount or the bot clicks Send on a web page.** the sending rule only covers connected apps. [3]

a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

see also: [openclaw and gmail](https://dusk.bot/guides/openclaw-gmail)

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

here the bot asks before saving a draft and before sending through a connected app. these are two separate settings.

## how to start

1. open **Connect apps** in dusk bot and choose gmail. to use these actions, link your own composio account and sign in to gmail. [1]
2. give this bot **read and write** access. limit its gmail actions to fetching emails, reading threads and creating drafts. [1]
3. tell the bot what to remember about your writing. try “short and warm, first name only.” you can edit the note in **Memory**. [2]
4. read the first draft in gmail and tell the bot what to change. once two or three sound right, paste the routine into chat. try **Run now** in the bot’s side panel. [4]

see also: [is gmail down right now?](https://dusk.bot/status/gmail)

## limits worth knowing

- **the whole draft must stay under 25 mb.** encoding attachments adds to their size, so even a smaller file can put you over. use a google drive link for large files. [8]
- **keep dusk bot open and your computer awake for the 9 am run.** if you reopen the app at 6 pm, it still runs that morning’s job. dusk bot catches up once for delays under 12 hours and skips older runs. [4]

## how do i find, edit or send a saved gmail draft?

**open Drafts in gmail to read, edit or send the reply yourself.** for help from chat, give the bot access to the gmail action you need. [8]

| what you want to do | what to look for |
| --- | --- |
| find a draft | match the recipient and subject. new drafts can take a moment to appear or show up out of order. |
| review the reply | ask for the full text and every address in **To**, **Cc** and **Bcc**. |
| change a line | when the bot [edits a saved draft](https://dusk.bot/integrations/gmail/create-email-draft), it replaces the message. ask it to reattach every file. |
| send the final copy | press **Send** in gmail or ask the bot to [send the saved draft](https://dusk.bot/integrations/gmail/create-email-draft). the bot uses the exact text and addresses in that draft. |
| discard a duplicate | compare both copies first. the bot’s **Delete Draft** action is permanent. |

## more a bot can do in Gmail

- [label and archive emails in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

## how do i reply before i know whether the invoice is wrong?

**say what you’ll check and when you’ll reply.** two shipping charges alone don’t prove a billing error.

the client’s email

```
invoice 1042 shows two shipping charges. did we pay twice? can you send a corrected invoice?
```

saved in the same thread

```
hi shreya,

i’ll check both shipping charges on invoice 1042 and get back to you by 3 pm.

mona
```

an illustration with made-up names and numbers.

## questions

### can chatgpt or claude draft replies in my gmail account?

yes. dusk bot is a desktop app for running ai bots. choose chatgpt or claude to write the reply. [7] connect gmail separately so the bot can read the thread and save a draft. [1]

### can i see the wording before anything goes into gmail?

yes. ask for the wording in chat. read-only gmail access lets the bot read the thread but blocks it from saving a draft through that connection. [1]

### can i leave the recipient blank?

yes. ask for a draft with the to, cc and bcc fields empty. add the addresses yourself in gmail once you’re happy with the wording. [8]

### can the draft include my gmail signature?

yes, if the connection can read the signature under **Send mail as** in gmail. ask the bot to include it. if the draft already ends with that signature, the bot skips the second copy. [8]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: memory](https://dusk.bot/docs/memory)
3. [dusk bot docs: a bot's computer, asking first](https://dusk.bot/docs/computer)
4. [dusk bot docs: routines](https://dusk.bot/docs/routines)
5. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
6. [Google Help, draft emails with Gemini in Gmail](https://support.google.com/mail/answer/13955415?co=GENIE.Platform%3DDesktop&hl=en), checked 28 december 2026
7. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
8. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**what is a meeting brief and how do i write one?** one meeting brief in six lines.](https://dusk.bot/routines/meeting-prep-brief)
- [**what’s in my daily brief from gmail and google calendar?** what needs a reply before your first meeting.](https://dusk.bot/use-cases/daily-briefing)
- [**how can i use ai to follow up on overdue invoices?** two £480 invoices and one bank transfer.](https://dusk.bot/use-cases/invoice-follow-up)
- [**how do i use chatgpt to write and send emails?** write the reply before connecting your inbox.](https://dusk.bot/guides/chatgpt-email)
- [**how to connect gmail mcp with read-only access** search your inbox without send access.](https://dusk.bot/mcp/gmail)
- [**what does an ai executive assistant do?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
