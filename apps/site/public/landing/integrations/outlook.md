---
title: "How to use Claude with Outlook on the $0 plan or Pro"
description: "Connect Outlook to Claude for $0 or install the add-in with Pro. See which can send, search a shared inbox or prepare a brief before your first call."
url: https://dusk.bot/integrations/outlook
---

# how do i use claude with outlook?

to search outlook from claude, use the microsoft 365 connector on the $0 plan. [5] [6] claude pro ($20 a month) includes the claude for outlook add-in. [6] [7]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook#how-made)

the add-in puts drafts beside your email in outlook. it requires an exchange online mailbox. you click **Send** yourself. [7] the connector can search your calendar and send mail with your permission. [5]

## what a bot can do in Outlook

**for a shared mailbox at work, use the microsoft 365 connector.** claude can search even a single folder shared with you. the add-in works only in your own mailbox. [5] [7]

| what you need | where to start | monthly cost |
| --- | --- | --- |
| outlook.com or hotmail in claude | open [connectors](https://claude.ai/customize/connectors) on the web. choose **Microsoft 365**, **Connect**, then **Personal account** and sign in. [5] | individual plans from $0. team and enterprise don’t offer this option. [5] [6] |
| work or school mail in claude | your microsoft entra administrator must grant access first. in [connectors](https://claude.ai/customize/connectors), select **Add** beside **Microsoft 365**. sign in with your work or school account. [5] | all claude plans, from $0. on team and enterprise, a claude owner must also enable the connector. [5] [6] |
| claude beside an open email | select **Get it now** on [microsoft marketplace](https://marketplace.microsoft.com/en-us/product/WA200010724?tab=Overview). open an email in outlook, select **Claude** and sign in. [7] [8] | claude pro $20, plus your microsoft 365 subscription. max, team and enterprise also include the add-in. [6] [7] |
| separate work and personal inboxes in dusk bot | connect up to 5 outlook accounts. label each one and choose the actions your bot can use. [1] | on your computer, $0 for personal use or $12 for work. your ai provider bills you separately. [9] [14] |

### do i need to set up an outlook mcp server for claude?

**no. choose microsoft 365 from claude’s list of connectors.** you can connect one microsoft account at a time. to switch accounts, disconnect microsoft 365 and sign in again. [5]

### can a bot prepare a meeting brief without changing my inbox?

**yes. set outlook to read only in dusk bot.** the first three actions below are enough to match a meeting to its emails and quote the last agreement in chat. [1]

dusk bot is a desktop app for running ai bots. you choose the ai for each bot, including claude through claude code. [10]

for actions that go beyond reading, the table assumes **Sending on your behalf** is set to **Ask every time**. [3]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List events | read | find meetings by subject on the calendar you name. ask for individual dates on recurring calls |
| Search Outlook messages | read | find renewal mail with `subject:renewal`. search returns up to 25 messages per page |
| Get email message | read | read the full email and quote the line that confirms the price |
| List mail folders | read | look up the top-level `renewals` folder before asking the bot to read or file mail there |
| List mail folder messages | read | read the `renewals` folder. this skips its subfolders, so name those separately |
| Move message to folder | change | file the signed agreement in a folder in the same mailbox |
| Create email draft | change | start a new conversation. you can attach a file and leave the recipient blank |
| Create a draft reply | send: emails wait for your yes, the rest can go out alone | save an unsent reply in the original thread. dusk bot counts it as a send because the action name includes “reply” |
| Send draft | send: emails wait for your yes, the rest can go out alone | deliver the draft you reviewed in outlook |
| Reply to Email | send: emails wait for your yes, the rest can go out alone | reply directly to the original email, without saving a draft first |

composio, the connection service behind dusk bot's apps, lists **333 Outlook actions** (version 20261104_00, read 12 november 2026 [15]). dusk bot treats 139 as reads, 29 as sends and 165 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like reply to email.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [claude for outlook](https://dusk.bot/guides/claude-for-outlook), [excel](https://dusk.bot/integrations/excel), [status of outlook.com, the personal mailbox](https://dusk.bot/status/outlook)

## more things a bot can do in Outlook

- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)

## connect Outlook

1. open **Connected apps** in the sidebar.
2. pick Outlook and sign in on Outlook's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Outlook.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**choose Connect apps in dusk bot and link your own free composio account once.** sign in with microsoft for each account. choose your bot and set outlook to read only for a brief. [1]

start with a short date range. try “in my work inbox, find last week’s renewal emails. what price did we agree on? show me the subject and date of the message that confirms it.” open that email before you quote the price.

## routines to copy

**the first two routines only read outlook.** the friday review also needs permission to save reply drafts. replace `renewals` with your folder name.

send a message below to your dusk bot. the schedule card shows when it will run. to try it now, select the routine in the bot’s side panel and choose **Run now**. [2]

### what did we agree before today’s calls?

```
every weekday at 8:30 am, list today’s meetings on my work outlook calendar, including recurring ones. for each renewal call, search the past 30 days of mail by subject and attendee. quote the last agreement and give the email subject and date. list open questions and any reply i owe. flag gaps. report here only. leave my calendar and mail unchanged.
```

weekdays at 08:30 · a [meeting brief](https://dusk.bot/routines/meeting-prep-brief) with the emails behind it

### what did i promise to send?

```
every wednesday at 4 pm, read this week’s sent items in my work outlook account. look for promises i made to send something. read later replies in each thread. skip anything i’ve already sent. quote each remaining promise here with its due date, if any. flag any you’re unsure about. don’t send reminders or edit mail.
```

wednesdays at 16:00 · promises that may still need a reply

### which renewals still need an answer?

```
every other friday at 10 am, review the renewals folder in my work outlook account. compare unanswered questions with my sent items. if the thread confirms the answer, show me the text here and ask before saving each draft reply. leave it unsent. list missing decisions here. never guess a price or move mail.
```

alternate fridays at 10:00 · unsent drafts after approval and a list of decisions for you

## what it asks you first

**when you approve a draft reply in dusk bot, it stays unsent in outlook.** for drafts only, allow the read actions your bot needs plus **Create a draft reply**. leave **Reply to Email** and **Send draft** off. [1]

dusk bot’s sending rules apply to connected apps. a new bot starts on **Full access**. new emails and direct replies still wait for your yes there. **Send draft**, **Reply all** and **Forward message** can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

- you can read and edit a new email or direct reply on its approval card. **Allow a daily amount** lets emails go out without asking up to the limit you set.
- **moving mail or changing a meeting skips the sending rule.** even **Decline calendar event** counts as a change, though outlook notifies the organiser by default. choose **Ask for approval** to review changes. for a specific routine, include “ask me before you change anything.”
- **browser clicks follow different rules.** a bot can click **Send** on a web page without asking.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the permissions for a bot that asks before changing your calendar or sending mail through the outlook connection.

## what it cannot do

- **save a draft with read-only access.** the bot can suggest a reply in chat. saving a [new outlook draft](https://dusk.bot/integrations/outlook/create-email-draft) needs write access.
- **use an outlook account you haven’t connected to dusk bot.** signing in to claude doesn’t give a dusk bot your mailbox. [1]
- **work on a sleeping computer.** a local routine needs dusk bot open and the computer awake. if you return less than 12 hours late, the missed routine runs once. dusk bot skips older runs. dusk cloud wakes up for the scheduled time. [2] [11]

## where is the claude button in outlook?

**in outlook on the web and new outlook for windows, select an email and open Apps.** if the button is missing, restart outlook. make sure you used the same microsoft account in marketplace and outlook. [7]

- **classic outlook for windows.** under **View**, set **Reading Pane** to **Right** or **Bottom**. look under **Home** or **All Apps**.
- **mac.** set **Reading Pane** to **Right** or **Below** under **View**. look for **Claude** on the toolbar or in its three-dot menu. [7]

the add-in doesn’t support a [gmail account](https://dusk.bot/integrations/gmail) you’ve added to outlook. [7] if you use both in dusk bot, gmail has separate actions for labels and drafts.

## can claude cowork check my outlook inbox every morning?

**yes. paid claude plans include scheduled tasks in cowork.** connect microsoft 365 and a cloud task can read outlook with your laptop shut. [5] [12]

in cowork, open **Scheduled**, then **New task** and **Create with Claude**. if chat and cowork share a message box, ask there. [12]

```
every weekday at 8 am, find the first client call on my outlook calendar.
search the last 14 days of email with the attendees.
what did we agree, what’s still open and who owes the next reply?
quote the email behind each answer. don’t send or change anything.
```

review the time and choose **Schedule**. if a tool needs your approval, the run can pause or finish without that tool. [12]

## why did my dusk bot miss a meeting or an email?

**name the calendar and folder you want the bot to read.** outlook’s **Search calendar events** looks in your primary calendar. for another calendar, ask the bot to use **List events** there.

- **missing mail.** the **Query Emails** action looks in one folder at a time. dusk bot treats it as a change. for [read-only email triage](https://dusk.bot/use-cases/email-triage), use **Search Outlook messages** and narrow the dates.
- **missing attachment.** the download action needs a file attached to the message. it can’t download a link or an embedded item.

## did we promise last year’s price?

**no. the promise was to confirm the price by noon.**

outlook thread · seat renewal

```
monday · maureen
can we renew all 12 seats at last year’s $40 per seat?

tuesday · you
i’ll confirm the rate by noon on thursday.
```

brief for thursday’s 10 am call

```
maureen asked for $40 per seat.
the thread has no approval for that rate.

on the call, agree on a price for 12 seats.
you owe maureen an answer by noon.
```

an illustration with made-up names and numbers.

## questions

### why can claude search my work email but not send a reply?

your organisation can allow searches and block sending. ask your microsoft entra administrator to confirm write permissions. on claude team or enterprise, ask the owner to review the email tools under **Organization settings**, **Connectors**, **Microsoft 365**. then disconnect and reconnect microsoft 365. [13]

### how do i stop claude from sending email without asking?

in claude chat or cowork, choose **Manual** and set the microsoft 365 send tools to **Always ask** where available. **Automatically approve** can let mail go out without a prompt. [5] to keep the connector read-only, turn off its write tools under **Microsoft 365**, **Tool permissions**. [5]

### can claude forward an outlook email with attachments?

no. claude’s microsoft 365 connector can’t forward, send or draft emails with attachments. [5] the outlook add-in can read `.docx` and `.xlsx` attachments. ask for a draft, then attach the file and send it yourself in outlook. [7]

### can i use claude with outlook on my phone?

yes, through the microsoft 365 connector in claude for ios or android. connect your account on the web first. [5] the add-in doesn’t run in outlook’s mobile apps. [7] for dusk bot, pair your phone with a computer running the app. pair with dusk cloud to get replies and approvals with your computer off. [4]

## sources

1. [dusk bot docs: connected accounts](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending permission](https://dusk.bot/docs/computer)
4. [dusk bot docs: phone pairing](https://dusk.bot/docs/phone)
5. [anthropic, connect a work, school or personal microsoft account to claude](https://support.claude.com/en/articles/15183774-connect-to-microsoft-365), checked 28 december 2026
6. [anthropic, claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
7. [anthropic, use claude for outlook](https://claude.com/docs/office-agents/outlook), checked 28 december 2026
8. [microsoft marketplace, claude for outlook](https://marketplace.microsoft.com/en-us/product/WA200010724?tab=Overview), checked 28 december 2026
9. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
10. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
11. [dusk bot docs, how dusk cloud runs routines](https://dusk.bot/docs/dusk-cloud)
12. [anthropic, schedule recurring tasks in claude cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
13. [anthropic, microsoft 365 administrator setup and write permissions](https://support.claude.com/en/articles/12542951-set-up-the-microsoft-365-connector), checked 28 december 2026
14. [dusk bot docs, licenses and separate ai billing](https://dusk.bot/docs/account-and-billing)
15. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**which ai sales agent should i use?** which emails wait for your approval?](https://dusk.bot/guides/ai-sales-agent)
- [**how do i use chatgpt to write and send emails?** write the reply before connecting your inbox.](https://dusk.bot/guides/chatgpt-email)
- [**how do i connect gmail to openclaw?** let the reader read. you press send.](https://dusk.bot/guides/openclaw-gmail)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
