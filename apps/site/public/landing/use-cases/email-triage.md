---
title: "AI email triage for Gmail and Outlook with a prompt to copy"
description: "Copy a weekday routine that puts unanswered requests in deadline order. Try it read-only, then add Gmail labels, Outlook folders or saved drafts."
url: https://dusk.bot/use-cases/email-triage
---

# how does ai email triage work in gmail and outlook?

ai email triage separates unanswered requests from mail you can file. dusk bot, a desktop app for running ai bots, is free for personal use on your computer.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/email-triage#how-made)

a work license costs $12 a month. [5] give the bot read-only access to gmail or outlook. ask for a list each weekday at 7:30 am, earliest reply deadline first. suggested replies stay in chat.

## the routine

**monday’s list should include mail from friday morning onward.** asking for yesterday’s mail would miss friday afternoon and all of saturday.

in dusk bot, choose **Connect apps**. link [gmail](https://dusk.bot/integrations/gmail) or [outlook](https://dusk.bot/integrations/outlook) through your own composio account and choose read-only access for your inbox bot. [2] send the message below once. review the schedule on the card, then select **Run now** in the bot’s side panel. [1]

paste this into a chat with your bot

```
every weekday at 7:30 am, read my inbox using only the connected mail app. include mail since 7:30 am on the previous weekday, even if i’ve opened it. on monday, start at 7:30 am on friday.

read each conversation in time order, including my replies. skip requests we’ve settled. list who’s waiting and what they need. quote the words that set each reply deadline, earliest first. keep meeting times separate. if there’s no reply deadline, say so.

for clients, suggest a short reply only if the answer is in the thread. if i need to decide, ask me instead. count newsletters and receipts separately. flag anything unclear or unreadable for review.

put the list in this chat. leave my mailbox unchanged. don’t send, archive or delete anything.
```

**when**

weekdays at 7:30 am

**needs**

read-only access to gmail or outlook

what comes back looks like this (an example, not a real inbox)

```
monday, 7:30 am · 4 for you

1. anita, client · confirm thursday’s call “by noon today”.
   does 3 pm work for you?
2. rohan, client · needs the quote number “by thursday”.
   suggested reply from friday’s email · “the revised quote is number 0412.”
3. connie, landlord · can the boiler engineer visit on tuesday morning? no reply deadline.
4. gerard, printer · choose a cover finish. no reply deadline.

read later · 22 newsletters
receipts · 9
review · a new address asked for the quote. i can’t tell if it’s rohan.
```

see also: [ecommerce](https://dusk.bot/for/ecommerce), [openclaw and gmail](https://dusk.bot/guides/openclaw-gmail), [create an email draft in outlook](https://dusk.bot/integrations/outlook/create-email-draft)

![A dusk bot chat where a bot called Echo sums up five new emails, says two need a reply, and lists all five in a table by priority, sender and subject.](https://dusk.bot/art/shots/inbox.webp?v=036f12df)

in this demo inbox, two of five emails need a decision about a replacement.

## which emails should i answer first?

**sort by when you owe an answer.** the landlord proposes a tuesday visit. the client asks about thursday’s call but needs a decision by noon today. answer the client first.

to test the list, find a request you opened but left unanswered. it should be there. if a settled question appears too, see whether the bot found your sent reply.

## how do i add gmail labels and save drafts?

**give the bot write access only for labels and drafts.** keep the gmail read actions and allow **Modify email labels** and **Create email draft**. [6]

create the labels `needs me`, `read later` and `receipts` in gmail. replace “leave my mailbox unchanged” in the routine with “label open requests ‘needs me’, newsletters ‘read later’ and receipts ‘receipts’. save suggested client replies in drafts. leave uncertain mail alone.”

in dusk bot, adding a label to a single email counts as a send. labelling the 31 newsletters and receipts in the example individually would exceed the default allowance.

| dusk bot setting | what happens to each gmail label |
| --- | --- |
| **Full access**, no sending rule | uses one of 25 sends a day without asking |
| **Ask for approval**, no daily amount | waits for your approval |
| **Ask every time**, at any access level | waits for your approval |

## how do i sort outlook email into folders?

**use outlook folders for mail you want out of the inbox.** use categories if you want it to stay in view. [7]

1. make two top-level outlook folders called `read later` and `receipts`.
2. keep the bot’s read actions, including **List mail folders**. allow **Move message to folder**. [7]
3. replace “leave my mailbox unchanged” with “move newsletters to ‘read later’ and receipts to ‘receipts’. leave requests and uncertain mail in the inbox.”

want replies in the original conversation? allow **Create a draft reply** and add “save suggested replies as outlook drafts” to the routine. [7] dusk bot counts this action as a send for approvals. the reply stays in drafts.

## what if my laptop is asleep at 7:30?

**dusk bot runs the routine once when you return if you’re less than 12 hours late.** it skips older runs. your computer needs to be awake with the app open. [1]

missed monday entirely? tuesday’s list starts on monday morning. ask the bot to cover friday at 7:30 am through monday at 7:30 am separately. [dusk cloud](https://dusk.bot/docs/dusk-cloud) wakes up for the scheduled run even with your laptop closed.

## the guard rails

- a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes on a card you can read and edit. messages, comments and posts can go out without asking, up to 25 a day. [4]
- set **Sending on your behalf** to **Ask every time** to review each send through a connected app. **Allow a daily amount** lets emails go out without asking too. neither setting stops a bot from clicking send on a web page.
- use **Ask for approval** for the first few days, especially before allowing folder moves. [3] leave slack and your files out of this job.
- press ⌘. on mac or Ctrl. on windows to stop a run. [4]

see also: [grok bot marketplace](https://dusk.bot/guides/grok-bot-marketplace)

## questions

### can ai triage email as soon as it arrives?

chatgpt work is a better fit if you want incoming gmail to start a task. eligible accounts on chatgpt plus and above can filter by sender or subject. [8] on a new dusk bot installation, you choose a schedule. even a 15-minute interval leaves a gap. [1]

### can i triage work and personal email separately?

yes. dusk bot supports up to five accounts per app. label the accounts `work` and `personal`, then name the account in each routine. [2]

### how do i get drafts to sound like me?

give the bot a specific correction in your own chat. try “skip the greeting on follow-ups and sign off with my first name.” you can edit the notes it keeps in **Memory**. [9]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: tips for using bots](https://dusk.bot/docs/tips)
4. [dusk bot docs: a bot's computer, asking first](https://dusk.bot/docs/computer)
5. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
6. [composio’s gmail actions](https://docs.composio.dev/toolkits/gmail), checked 28 december 2026
7. [composio’s outlook actions](https://docs.composio.dev/toolkits/outlook), checked 28 december 2026
8. [openai on gmail triggers in chatgpt work](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026
9. [dusk bot docs on memory](https://dusk.bot/docs/memory)

## read next

- [**what’s in my daily brief from gmail and google calendar?** what needs a reply before your first meeting.](https://dusk.bot/use-cases/daily-briefing)
- [**what is a meeting brief and how do i write one?** one meeting brief in six lines.](https://dusk.bot/routines/meeting-prep-brief)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**what does an ai executive assistant do?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
