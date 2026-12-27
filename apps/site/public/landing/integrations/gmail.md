---
title: "Gmail AI assistant: Claude, ChatGPT or Gemini in your inbox"
description: "Connect Gmail to a bot in dusk bot running on Claude, ChatGPT or Gemini. What it can really do in your inbox, what it asks first, and three routines to copy."
url: https://dusk.bot/integrations/gmail
---

# a gmail assistant that sorts, drafts and briefs you

connect gmail once and a bot reads your mail, files it and writes replies in your voice.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/gmail#how-made)

it drafts on its own, and an email waits for your tap before it goes, unless you give the bot a daily amount. you pick the ai behind it: claude, chatgpt, gemini, whatever you already use. a routine can hand you the three emails that matter before your coffee's done.

## what a bot can do in Gmail

**it works your inbox the way you would.** search, open the thread, label it, write the reply, leave it in drafts. these are the actions that do the real work.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Fetch emails | read | search with gmail's own words, like `from:acme newer_than:7d` or `is:unread` |
| Fetch Message by Thread ID | read | read a whole conversation before answering it, not just the last reply |
| Get Gmail attachment | read | open the invoice or contract a message carries |
| Modify email labels | send: emails wait for your yes, the rest can go out alone | file mail under labels like `needs me` or `receipts` |
| Create email draft | change | write a reply and leave it in drafts for you to read |
| Update draft | change | fix a draft when you say "shorter" or "warmer" |
| Send Email | send: emails wait for your yes, the rest can go out alone | send, only after you tap **Allow** (or within a daily amount you set) |
| Move to Trash | change | clear out what you told it to clear; tell it to check with you first |

composio, the connection service behind dusk bot's apps, lists **63 Gmail actions** (version 20261105_00, read 12 november 2026 [5]). dusk bot treats 25 as reads, 8 as sends and 30 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send email.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [recruiters](https://dusk.bot/for/recruiters), [real estate agents](https://dusk.bot/for/real-estate-agents), [claude code for email](https://dusk.bot/guides/claude-code-for-email)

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

**more than one inbox? fine.** connect each gmail account with a label like `work` or `personal`, then tell the bot which one you mean. up to five accounts per app.

gmail connects through your own free composio account, which you link once. you can also connect it with a gmail app password.

## routines to copy

**send one of these and it runs from then on.** change the times and the words. that's the whole setup.

### morning inbox brief

```
every weekday at 8, read what came into my gmail since yesterday evening. tell me the 3 to 5 things that need me today, one line each, with who it's from. skip newsletters and receipts. don't reply to anything.
```

weekdays at 8:00 · a short list in your chat, nothing changed in gmail

### draft replies to clients

```
every 30 minutes on weekdays, look for new email from anyone at @acme.com. for each one, read the whole thread and draft a reply in my voice: short, friendly, no exclamation marks. leave it in drafts and tell me it's there. never send it yourself.
```

weekdays, every 30 minutes · a draft in gmail and a one-line note in your chat

### friday receipts sweep

```
every friday at 4, find this week's receipts and invoices in gmail, add the label receipts to each, and give me a table of sender, amount and date. if an amount is over $500, put it at the top.
```

fridays at 16:00 · labelled emails and a table in your chat

![A dusk bot chat where a bot called Echo sums up five new emails, says two need a reply, and lists all five in a table by priority, sender and subject.](https://dusk.bot/art/shots/inbox.webp?v=036f12df)

a bot's morning inbox summary, in the app. the shop and its orders are demo data.

## what it asks you first

**reading and drafting just happen. an email waits for you.** you see the text on a card, in the app or on your phone, and you can edit it before it goes.

- want it to send a few on its own? set a daily amount, per bot. that many go out without asking.
- adding a label to a single email counts as a send in dusk's rules. on **Ask every time** each label waits for a tap too.
- want it hands-off entirely? allow gmail for that bot as read only. dusk bot blocks every change before it reaches google.

your google password never reaches a bot. you sign in on google's own page, composio holds the connection, and **Disconnect** removes it there too.

## what it cannot do

- set filters, your vacation reply, imap, pop, forwarding or send-as. the standard connection doesn't get those google permissions. the bot tells you instead of retrying. your own composio project can add them.
- work while your laptop sleeps. on your own computer, routines pause when it's asleep or dusk bot is closed. a run missed by less than 12 hours runs once when you're back. dusk cloud doesn't sleep.
- jump the second mail lands. the bot looks when its schedule says, so ask for every 15 or 30 minutes if a reply can't wait.
- read more than five gmail accounts, or one you connected somewhere else. connect each one from dusk bot.
- unsend. once you tap allow, it's gone, same as when you send it yourself.

## which ai does the work

**any of them. you choose per bot.** dusk bot has no model of its own. sign in to claude, chatgpt, gemini or grok, use an api key, or run a model on your own machine.

so "claude for gmail" and "chatgpt for gmail" are the same setup here. connect gmail once, pick the ai in the bot's model picker, swap any time. chats and memory stay put.

what you say to the bot goes from your machine to that ai, on your plan with them. not through us.

## teach it how you write

**tell it once. it remembers.** "i sign off with just my first name." "dana approves anything over $500." "never reply to recruiters."

those become notes you can read and edit under the bot's **Memory**. small fixes in the first week ("shorter", "skip newsletters") are what teach it.

## what it looks like

one morning, before and after.

before

```
47 unread
- 3 newsletters, 9 receipts, 22 notifications
- dana: q3 quote, by thursday?
- lee: invoice 1042 is wrong
- 10 more you'd have to open to judge
```

after the bot

```
3 need you today
1. dana (acme): q3 quote, by thursday. draft ready.
2. lee (acme): invoice 1042 has the wrong total. draft with the fixed pdf.
3. your bank: card ends next month. no reply needed.

filed: 22 read later, 9 receipts. nothing sent.
```

an illustration with made-up names and numbers.

## mistakes people make

**giving the inbox bot every app**

it only needs gmail. keep your files and slack out of its reach.

**letting it send in week one**

keep sending on **Ask every time** until the drafts sound like you.

**a routine with no quiet rule**

add "if nothing needs me, say so in one line" or it'll pad the brief.

## questions

### can it work with two gmail accounts?

yes. connect each one with its own label, like `work` and `personal`, and say which you mean: "brief me on work mail only". up to five accounts per app.

### will it send email without asking me?

not unless you let it. an email waits on a card where you can read and edit it. if you set a daily amount, that many go out without asking. change it back at any time.

### does dusk bot see my email?

the bot reads it to do the job, on the machine your bots run on, and the text goes to the ai you picked. dusk bot's account never sees your messages. see [privacy and your data](https://dusk.bot/docs/privacy-and-data).

### what does it cost?

the app is free for personal use on your own computer. the ai is billed by your ai provider on your plan with them. if you want routines to run while your laptop is shut, [dusk cloud](https://dusk.bot/pricing) starts at $20 a month.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer, asking first](https://dusk.bot/docs/computer)
4. [dusk bot docs: privacy and your data](https://dusk.bot/docs/privacy-and-data)
5. [composio, Gmail toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**ai email triage: let a bot sort your inbox and draft the replies** the routine, the guard rails, the limits.](https://dusk.bot/use-cases/email-triage)
- [**your morning brief: today's meetings and the mail behind them** today, with the context you need.](https://dusk.bot/use-cases/daily-briefing)
- [**an outlook bot for the mail around your meetings** meeting context from the mail you have.](https://dusk.bot/integrations/outlook)
- [**a calendar bot that finds you room to think** see the gaps before changing the week.](https://dusk.bot/integrations/google-calendar)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**ai executive assistant or ai chief of staff: which do you need?** one runs your day. one chases the loose ends.](https://dusk.bot/ai-executive-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
