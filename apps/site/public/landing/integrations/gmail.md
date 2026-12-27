---
title: "How to connect Claude to Gmail and review replies before sending"
description: "Connect Gmail to Claude, add a second inbox and choose when to approve replies. Copy three dusk bot routines for morning mail, client drafts and receipts."
url: https://dusk.bot/integrations/gmail
---

# how do i connect claude to gmail?

open [claude's connectors](https://claude.ai/connectors), pick gmail, click **Connect** and sign in with google. [7] the $0 plan covers gmail search and drafts. [5] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail#how-made)

choose **Manual** to approve each send. **Auto** mode can send without asking. [5] in dusk bot, you can connect up to 5 gmail accounts and limit a bot to reading threads and saving drafts.

## what a bot can do in Gmail

**for a one-off reply, use claude's gmail connector.** replace “print order” with a subject from your inbox. claude cites the messages it used, with links when available. [5]

```
find the gmail thread about the print order.
which delivery date did we agree on? quote the line that confirms it.
if the new date is still open, draft a reply asking for confirmation.
keep the reply here in chat. don't send it.
```

dusk bot is a desktop app for running ai bots. you choose which gmail actions each bot can use. [1] allow only the first 3 below and the bot can save replies in gmail drafts. it can't send or delete mail through that connection.

the table assumes you've set **Sending on your behalf** to **Ask every time**.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Fetch emails | read | find unread mail with `is:unread` or narrow a search to `from:acme newer_than:7d` |
| Fetch Message by Thread ID | read | read the whole thread. look at the times because the newest reply may come first |
| Create email draft | change | save a reply in gmail drafts. if the bot can't fetch the thread, it creates a separate draft |
| Get Gmail attachment | read | download the invoice or contract attached to a specific message |
| Update draft | change | shorten a reply. editing drops the attachments unless the bot adds them again |
| Modify email labels | send: emails wait for your yes, the rest can go out alone | add `receipts` to one email. on **Full access** with no sending rule, this uses 1 of 25 daily sends without asking |
| Send Email | send: emails wait for your yes, the rest can go out alone | send the email now. attachments can total up to 20 MiB before encoding |
| Move to Trash | change | move a message to trash, where you can recover it. ask to see the list first |

composio, the connection service behind dusk bot's apps, lists **63 Gmail actions** (version 20261105_00, read 12 november 2026 [15]). dusk bot treats 25 as reads, 8 as sends and 30 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send email.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [recruiters](https://dusk.bot/for/recruiters), [claude code for email](https://dusk.bot/guides/claude-code-for-email)

## more things a bot can do in Gmail

- [change message labels in bulk](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [create email draft](https://dusk.bot/integrations/gmail/create-email-draft)
- [delete thread](https://dusk.bot/integrations/gmail/delete-thread)
- [fetch emails](https://dusk.bot/integrations/gmail/fetch-emails)
- [get an attachment](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [list drafts](https://dusk.bot/integrations/gmail/list-drafts)
- [move to trash](https://dusk.bot/integrations/gmail/move-to-trash)
- [reply to email thread](https://dusk.bot/integrations/gmail/reply-to-email-thread)
- [search people](https://dusk.bot/integrations/gmail/search-people)
- [send draft](https://dusk.bot/integrations/gmail/send-draft)
- [send email](https://dusk.bot/integrations/gmail/send-email)
- [restore trashed message](https://dusk.bot/integrations/gmail/untrash-message)
- [update a draft](https://dusk.bot/integrations/gmail/update-draft)

## connect Gmail

1. open **Connected apps** in the sidebar.
2. pick Gmail and sign in on Gmail's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Gmail.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**in dusk bot, select Connect apps even if gmail already works in claude.** link your own free composio account once, then sign in on google's page. your password never reaches the bot. composio holds the connection and **Disconnect** revokes it there too. [1]

you can also use a gmail app password. name your inboxes `work` and `personal`, then ask for “a brief from my work inbox only.”

## routines to copy

**paste one message into your bot's chat.** the schedule card shows the next run. to try it today, open the routine in the bot's side panel and select **Run now**. [2]

the brief only needs read access. replace `acme.com` with your client's domain for drafts. the friday routine needs permission to label mail.

### which emails need me today?

```
every weekday at 8 am, read gmail since 8 am the previous weekday. include the weekend on mondays. skip newsletters and receipts. list up to 5 threads that need me today. give the sender, decision and deadline on one line each. if none need me, say so in one line. don't change or send anything.
```

weekdays at 08:00 · a short [inbox brief](https://dusk.bot/use-cases/email-triage) in chat

### which client emails need a draft?

```
every 30 minutes on weekdays, look for new gmail from addresses ending in @acme.com. read each thread. skip it if i've answered the latest question or there's a draft already. save a short, friendly reply in gmail drafts. if you need a decision, ask me here instead. list the drafts here. never send them.
```

weekdays, every 30 minutes · unsent drafts in gmail and a note in chat

### which invoices have no matching receipt?

```
every friday at 4 pm, find this week's receipts and invoices in gmail. list sender, amount and date in a table here. put amounts over $500 first. match receipts to invoices so each purchase appears once. flag invoices without a matching receipt. add the receipts label to each email. leave everything else alone.
```

fridays at 16:00 · labelled mail and a table in chat

![A dusk bot chat where a bot called Echo sums up five new emails, says two need a reply, and lists all five in a table by priority, sender and subject.](https://dusk.bot/art/shots/inbox.webp?v=036f12df)

a bot's morning inbox summary, in the app. the shop and its orders are demo data.

## what it asks you first

**dusk bot's sending rules apply to connected apps.** a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

- **email.** read and edit the text on the card in the app or on your phone before you tap **Allow**. **Allow a daily amount** lets the bot send up to the limit you set without asking, including emails.
- **labels.** adding a label to a single email counts as a send. on **Ask for approval** or **Ask every time**, each label waits for a tap. with no sending rule on **Full access**, it goes through and counts towards the 25.
- **browser clicks.** if the bot clicks **Send** on a web page, the email can go out without asking. use the gmail connection for replies you want to review.

## what it cannot do

- **save a draft with read-only access.** the bot can write suggested text in chat. dusk bot blocks changes through the connection before they reach google.
- **undo a send.** the gmail action sends immediately. review the recipients and attachments while the email is still a draft.
- **change every gmail setting.** filters, vacation replies, imap, pop, forwarding, send-as addresses and delegates need extra google permissions. the bot tells you what's missing. add those permissions in your own composio project or ask support on dusk cloud.
- **react the instant mail arrives.** on a new installation, choose how often the bot looks for mail, such as every 15 or 30 minutes.
- **run locally while your computer sleeps or dusk bot is closed.** when you return, dusk bot runs a missed routine once if it's less than 12 hours late. it skips older runs. need the brief at 8 even with your laptop shut? dusk cloud wakes up for it. [2] [10]

## why isn't gmail showing up in claude?

**the gmail connector may be off for this chat.** click **+** in claude, open **Connectors** and turn on gmail. [5] if it isn't listed, open **Manage connectors** and click **+** beside **Connectors** to find it. [7]

on team or enterprise, an owner may need to enable gmail first. if google blocks sign-in, ask your google workspace administrator whether your organisation allows claude. [5]

see also: [real estate agents](https://dusk.bot/for/real-estate-agents)

## do i need claude pro for gmail?

**no. claude's $0 plan includes the gmail connector.** [5] [6] if you already pay for pro, you can schedule a morning brief in claude. [9]

tell claude when to summarise your inbox and confirm **Schedule**. a gmail-only task can run with your laptop closed. if you add a local folder, keep your computer awake and claude desktop open. [9]

| what you need | plan | monthly cost |
| --- | --- | --- |
| search and drafts in claude | claude free | $0 [5] [6] |
| a scheduled gmail brief in claude | claude pro | $20 [6] [9] |
| a choice of ai on your own computer | dusk bot | $0 for personal use, $12 for work [11] |
| a dusk bot routine with your laptop shut | dusk cloud | plus $20 for personal use, pro $50 with a work license [10] [11] |

dusk bot runs claude through claude code. individual plans with claude code start at pro. [6] your ai plan and [dusk bot license](https://dusk.bot/pricing) have separate bills.

if you draft client mail on your own computer, here's how the two monthly bills add up. [6] [11]

```
claude pro                $20
dusk bot work license   + $12
monthly total             $32
```

## can i use chatgpt or gemini for gmail instead?

**yes. in dusk bot, pick chatgpt or gemini for your inbox bot.** dusk bot has no model of its own. you can also sign in to claude or grok, add an api key or run a local model. [12]

when you switch models, the bot keeps its chats, files and memory. [13] to shape its drafts, tell it “answer the question in the first line. sign off with my first name.” you can edit the note in **Memory**. [14]

## did anyone confirm the new delivery date?

**no. devika offered friday and agreed to ask the driver about thursday.**

in the gmail thread

```
monday, 09:10 · devika
we can deliver the prints on friday.

monday, 11:20 · you
could you do thursday instead?

monday, 11:45 · devika
let me ask the driver.
```

draft for review

```
hi devika,

did the driver confirm thursday, or should we still expect the prints on friday?
```

an illustration with made-up names and numbers.

## questions

### can i connect two gmail accounts to claude?

yes. on claude's individual free, pro and max plans, open **Customize**, select **Gmail** and choose **Add another account**. searching multiple inboxes in one chat is in beta. [8] dusk bot supports up to 5 gmail accounts, each with its own label.

### can claude send an email without asking me?

yes. in **Auto** mode, claude can send without asking. otherwise, it asks by default before sending, replying or forwarding. choose **Manual** or set the tool to **Always ask** if available. on team and enterprise plans, your organisation can require approval. [5]

### why can claude read the email but not open the attachment?

claude's gmail connector can open files up to about 12 MB each. in chat, turn on **Code execution and file creation**. if your organisation requires approval to read mail or blocks reading, claude can't open attachments. [5]

### who sees my email when i use dusk bot?

if you connect gmail through composio, mail reaches the bot through composio. if you use a cloud model, the text then goes from the machine your bot runs on to your ai provider. your dusk bot account never sees your messages. [4] see [privacy and your data](https://dusk.bot/docs/privacy-and-data).

## sources

1. [dusk bot docs, files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs, routines](https://dusk.bot/docs/routines)
3. [dusk bot docs, a bot's computer, asking first](https://dusk.bot/docs/computer)
4. [dusk bot docs, privacy and your data](https://dusk.bot/docs/privacy-and-data)
5. [anthropic, gmail actions, permissions and attachment limits](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors), checked 28 december 2026
6. [anthropic, claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
7. [anthropic, connecting an app to claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 28 december 2026
8. [anthropic, connecting multiple google accounts](https://claude.com/changelog/connect-multiple-google-accounts), checked 28 december 2026
9. [anthropic, scheduling recurring tasks in claude cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
10. [dusk bot docs, how dusk cloud works](https://dusk.bot/docs/dusk-cloud)
11. [dusk bot plans and work licenses](https://dusk.bot/pricing)
12. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
13. [dusk bot docs, switching models](https://dusk.bot/docs/bots)
14. [dusk bot docs, editing memory](https://dusk.bot/docs/memory)
15. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**what’s in my daily brief from gmail and google calendar?** what needs a reply before your first meeting.](https://dusk.bot/use-cases/daily-briefing)
- [**an outlook bot for the mail around your meetings** meeting context from the mail you have.](https://dusk.bot/integrations/outlook)
- [**how do i use claude as a google calendar bot?** find 90 minutes without moving a meeting.](https://dusk.bot/integrations/google-calendar)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**what does an ai executive assistant do?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
