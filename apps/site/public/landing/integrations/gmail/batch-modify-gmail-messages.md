---
title: "How to label and archive Gmail messages in bulk with AI"
description: "Label emails in bulk with Gemini in Gmail or schedule a cleanup in dusk bot. See which replies stay in your inbox and how to undo a mistake."
url: https://dusk.bot/integrations/gmail/batch-modify-gmail-messages
---

# how do i use ai to label gmail messages in bulk?

in gmail on your computer, click **Ask Gemini** and name an existing label.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages#how-made)

try “apply the deliveries label to last month’s delivery confirmations.” review the matches, then confirm. [4] you need an eligible google ai or google workspace plan. if more than 10,000 threads match, narrow the dates and try again. [4] for a scheduled cleanup, dusk bot can label or archive up to 1,000 individual messages per request. [5]

## what it does

**create the label in gmail first if it’s missing.** gemini can’t create it for you. [4] click **Create new label** next to **Labels**, type `deliveries` and click **Create**. [6]

you have up to **60 seconds** to undo a change after you confirm it in gemini. sending another prompt ends that window early. [4]

## when you would use it

- **a few newsletters.** select them in gmail and click **Labels** to apply the same label to all of them. [6]
- **workshop registrations from one address.** a gmail filter can label new signups. select a registration, open **More** and choose **Filter messages like these**. [7]
- **delivery notices mixed with customer replies.** ask dusk bot to archive confirmations and leave questions about missing parcels in the inbox.

## try it

paste this into a chat with your bot

```
on the second wednesday of each month at 4 pm, search my work gmail inbox for last month’s delivery confirmations. exclude delivery estimates, failed deliveries and customer replies. show me the sender, subject and date for each match here and ask before changing anything. once i agree, use batch modify to add my existing “deliveries” label and archive only the messages i approved. leave read status alone and never delete mail. read back each message’s labels and report any changes you couldn’t verify.
```

**when**

the second wednesday of each month at 4 pm

**needs**

work gmail with read and write access and a label called “deliveries”

what comes back looks like this (an example)

```
3 october · heron parcel notices · delivered to studio
9 october · heron parcel notices · left at reception

left out “delivery window updated” because it gives an estimate.

label and archive these 2 confirmations?
```

see also: [email triage](https://dusk.bot/use-cases/email-triage)

## set it up

1. open **Connect apps** in dusk bot. link your own composio account and sign in to the [gmail account](https://dusk.bot/integrations/gmail) you want to use. [1]
2. start with **read only**. ask for five delivery confirmations and the line in each that says the parcel arrived.
3. choose **Ask for approval** before granting **read and write** access to gmail. [3] you can limit the bot to searching, reading messages, looking up labels and changing them in bulk.
4. paste the routine into chat and review the next run on the card. **Pause** stops future runs while you adjust the search. [2]

## how dusk bot handles it

dusk bot counts **Batch modify Gmail messages** as a change: it alters something in Gmail, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Gmail asks for to run it: `https://mail.google.com/`, `gmail.modify`.

**a new bot starts on Full access.** if you allow it to write to gmail, it can change a batch without asking. **Ask for approval** makes it wait for your yes. [3]

adding a label to a single email counts as a send. on **Full access** with no sending rule, it uses one of the 25 daily sends without asking. **Ask every time** makes that single label change wait.

see also: [openclaw and gmail](https://dusk.bot/guides/openclaw-gmail), [gmail outages, day by day](https://dusk.bot/status/gmail)

![The dusk bot permissions panel shows Ask for approval under Before it acts and Ask every time under Sending on your behalf.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

to review bulk label changes, set **Before it acts** to **Ask for approval**.

## where it stops

- **finish the search before changing labels.** a [gmail search](https://dusk.bot/integrations/gmail/fetch-emails) returns up to 500 messages per page. [9] ask the bot to collect message ids from every page. group the approved ids into batches of up to 1,000. [5]
- **look up the label in the right account.** you can say “deliveries”, but the bot needs the label’s id. the name alone can leave mail unchanged.
- **verify the result on each message.** gmail accepts a batch without saying which emails changed. [5] after archiving, ask which of the approved messages still have `INBOX`.

## how do i archive emails in gmail without marking them read?

**remove only the `INBOX` label.** gmail keeps the message in **All Mail** and leaves its read status alone. [10] [11]

| what you want | what to change |
| --- | --- |
| label mail and keep it in the inbox | add the custom label only |
| clear an old project label | remove it from the messages you reviewed |
| mark newsletters read | remove `UNREAD` |
| mark messages unread again | add `UNREAD` |
| archive and mark read | remove both `INBOX` and `UNREAD` |

## how do i get a message back after a cleanup?

**for archived mail, search gmail for `in:archive` and select the message.** click **Move to Inbox**. [11]

if you [move one message to trash](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages), the rest of the conversation stays put. you have up to 30 days to restore the message. emptying trash ends that option sooner. [12]

if you move a whole thread to trash, you can restore it with its replies. the separate **Delete thread** action permanently deletes every message in the conversation. [15]

## more a bot can do in Gmail

- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [draft a reply](https://dusk.bot/integrations/gmail/create-email-draft)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)

[everything a bot can do in Gmail](https://dusk.bot/integrations/gmail)

## why is a thread still in my inbox after archiving?

**a reply in the same thread may still have the `INBOX` label.** gmail can show a label on a conversation even when only one message has it. [8]

before the cleanup

```
139 unread delivery notices
1 unread reply from bram in a delivery thread
“the box arrived damaged. can you replace it?”
```

after archiving and marking notices read

```
139 notices archived and marked read
bram’s reply still unread in the inbox
```

an illustration with made-up names and numbers.

## questions

### can i use chatgpt or claude to label gmail messages?

**yes.** in dusk bot, a desktop app for running ai bots, choose chatgpt or claude and connect gmail. [13] [1] on your computer, dusk bot costs $0 for personal use or $12 a month for a work license. [14] your ai provider bills you separately.

### will new replies get the same gmail label?

**no.** later replies don’t inherit a label from the conversation. [8] a gmail filter can label a new reply if it matches the filter’s rules. [7]

### how do i undo a bulk label change without losing older labels?

**remove the label only from messages that gained it in this batch.** before adding it, ask the bot to skip any email that already has it. save the list of message ids that changed.

## sources

1. [dusk bot docs, files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs, routines](https://dusk.bot/docs/routines)
3. [dusk bot docs, a bot’s computer](https://dusk.bot/docs/computer)
4. [google, organising email with gemini in gmail](https://support.google.com/mail/answer/14355636), checked 28 december 2026
5. [google, gmail batch changes and the 1,000-message limit](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/batchModify), checked 28 december 2026
6. [google, organising and archiving email](https://support.google.com/mail/answer/9259770?hl=en), checked 28 december 2026
7. [google, creating gmail filters](https://support.google.com/mail/answer/6579?hl=en), checked 28 december 2026
8. [google, how gmail labels work on messages and threads](https://developers.google.com/workspace/gmail/api/guides/labels), checked 28 december 2026
9. [google, gmail search results and the 500-message limit](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list), checked 28 december 2026
10. [google, how gmail labels control archiving and read status](https://developers.google.com/workspace/gmail/api/guides/filter_settings), checked 28 december 2026
11. [google, finding archived mail and returning it to the inbox](https://support.google.com/mail/answer/6576), checked 28 december 2026
12. [google, deleting and recovering gmail messages](https://support.google.com/mail/answer/7401?hl=en), checked 28 december 2026
13. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
14. [dusk bot plans and work licenses](https://dusk.bot/pricing)
15. [google, permanent deletion of a gmail thread](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.threads/delete), checked 28 december 2026
16. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**what does an ai executive assistant do?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)
- [**an ai agent for the shop work between orders** order facts ready, customer reply drafted.](https://dusk.bot/for/ecommerce)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**how can real estate agents use ai between showings?** see which buyers still need an answer.](https://dusk.bot/for/real-estate-agents)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
