---
title: "How to use Claude in Slack and what Claude Tag costs"
description: "Set up Claude Tag for replies in Slack, search from Claude Desktop or schedule a private thread summary in dusk bot. See who pays and who can post."
url: https://dusk.bot/integrations/slack
---

# how do i use claude in slack?

mention `@Claude` in a slack thread to use claude tag on team or enterprise. [5] in the us, claude team starts at $50 for 2 seats billed monthly, plus usage. [6] [7]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack#how-made)

for a private answer, open **Customize** in claude desktop. select **Connectors**, click **+**, add slack and sign in to your workspace. [8]

## what a bot can do in Slack

**everyone in the channel can see claude tag's reply.** [5] if several dates come up, ask which reply confirmed the decision.

```
@Claude which day did we agree on for the demo?
quote the reply that confirms it.
if nobody agreed, list the dates still open.
```

### how do i add @claude to slack?

**a slack workspace admin gets a pairing code for the owner of your claude organisation.** the code works once and expires in 15 minutes. [9]

1. the owner opens [claude tag settings](https://claude.ai/admin-settings/claude-tag) and selects **Start setup**.
2. the slack admin adds the [claude app](https://claude.com/claude-for-slack) to the workspace and runs `/invite @Claude` in a channel.
3. the admin sends `@Claude connect` alone in a new message, then shares the code privately with the owner.
4. the owner pastes the code and selects **Pair workspace**. after choosing a public channel, the owner clicks **Launch Claude Tag**. [9]

on claude team, your organisation needs usage credits before claude will answer in channels. [7]

### how do i keep a draft out of slack?

**in claude desktop, ask for a draft and say “keep it here in chat.”** the slack connector can send messages too. [17] your slack admin needs to approve the connection. [8]

dusk bot is a desktop app for running ai bots. for a scheduled brief, choose claude or chatgpt and give your bot read-only slack access. it can draft replies in dusk chat without permission to post them. [1] [12]

the table and setup steps below assume you've set **Sending on your behalf** to **Ask every time**. a new bot can post without asking if you give it permission to send.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search messages | read | find mentions of the demo in one channel with `in:#launch demo` |
| Fetch conversation history | read | read the main channel timeline for yesterday. this skips replies inside threads |
| Retrieve conversation replies | read | follow each discussion from the opening message through all available replies |
| Retrieve message permalink | read | link to the reply that confirmed the date. slack still limits who can open it |
| List pinned items in a channel | read | find the handover instructions among the messages and files pinned to a channel |
| Lookup users by email | read | identify a teammate by their work email. a hidden address can prevent a match |
| Search Slack files | read | find the slides someone shared during the discussion |
| Send message | send: emails wait for your yes, the rest can go out alone | reply to the original message. leave broadcast off to keep the reply in the thread |

composio, the connection service behind dusk bot's apps, lists **171 Slack actions** (version 20261101_00, read 12 november 2026 [18]). dusk bot treats 67 as reads, 8 as sends and 96 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send message.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [openclaw on slack](https://dusk.bot/guides/openclaw-slack), [discord](https://dusk.bot/integrations/discord), [claude code in chat apps](https://dusk.bot/guides/claude-code-telegram-discord-slack), [microsoft teams](https://dusk.bot/integrations/microsoft-teams)

## more things a bot can do in Slack

- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [create slack canvas](https://dusk.bot/integrations/slack/create-slack-canvas)
- [slack to-do lists](https://dusk.bot/integrations/slack/create-slack-list-item)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)

## connect Slack

1. open **Connected apps** in the sidebar.
2. pick Slack and sign in on Slack's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Slack.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**read-only access covers all three routines below.** in dusk bot, click **Connect apps** and link your own free composio account once. then select slack and sign in. [1] if you forget the channel name, ask your bot to find it by topic or purpose.

**what if you allow posts through a connected app?** a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

choose connect beside slack and sign in on slack's own page.

## routines to copy

**swap in your channel name and send the message to your bot.** name any threads to skip. the bot shows the next runs on a schedule card. to try it today, open the routine in the bot's side panel and select **Run now**. [2]

### what did we agree on yesterday?

```
every weekday at 11 am, read yesterday's messages in #launch and the replies in each thread. list confirmed decisions here with links to the replies that settled them. put proposed dates and open questions under “still open”. if you can't read a whole thread, flag it. don't change anything in slack.
```

weekdays at 11:00 · a private [channel digest](https://dusk.bot/routines/slack-channel-digest) with links

### which questions still need an answer?

```
every 30 minutes on weekdays, look for new product questions in #help. read the replies before drafting an answer. skip questions someone has answered. show me the rest here with a link and a suggested reply for each. if none need me, stay quiet. don't post or react.
```

weekdays, every 30 minutes · reply drafts in dusk chat

### what needs handing over on friday?

```
every friday at noon, read this week's #operations threads and the pinned handover instructions. draft the handover here. link each unfinished task to its thread. name the owner only if someone took responsibility. otherwise write “owner unknown”. don't assign work or post the draft.
```

fridays at 12:00 · a handover draft with unfinished work and owners

## what it asks you first

**choose Ask every time to review replies.** let the bot read slack and allow **Send message**. tap **Allow** or **Deny** on the card. [3] if a send times out, look in the thread before trying again. sending twice posts twice.

- **Allow a daily amount** lets that many sends go through without asking, including emails.
- **scheduling and editing** count as changes. **Ask every time** alone won't catch them. a bot can schedule a message up to 120 days ahead.
- **reactions and canvases** count as changes too. when a bot creates a canvas with a channel selected, slack adds it there as an editable tab.

choose **Ask for approval** to review changes, including edits to channel settings. you can also leave those actions off or tell the bot “ask me before you change anything.” [3]

sending rules cover connected apps. a bot that clicks **Send** in a browser can post without asking.

## what it cannot do

- **find conversations your slack account can't see.** ask for links to any [github issues](https://dusk.bot/integrations/github) or [notion pages](https://dusk.bot/integrations/notion) mentioned in the discussion. the bot needs separate access to those apps to read the linked work. [1]
- **post through a read-only slack connection.** the bot can suggest wording in dusk chat. it can't react to a message or change a channel through that connection.
- **run on your computer while it sleeps or dusk bot is closed.** a missed routine runs once when you return if it's less than 12 hours late. older runs are skipped. dusk cloud wakes up for scheduled work. [2] [16]

## how much does claude in slack cost?

**claude tag adds no seat fee to an existing team or enterprise plan.** your organisation pays for channel work and can set a budget for each channel. [5] [7]

by default, people can tag claude in a channel without their own claude seat. an owner can restrict that. if you've linked your claude account, a one-to-one message to claude counts against your own seat. [5]

| what you want | where to ask | monthly cost |
| --- | --- | --- |
| a shared reply | claude tag in slack | claude team from $50 in the us on monthly billing, plus usage. enterprise also supports tag [5] [6] |
| a private search | slack connector in claude desktop | claude includes connectors on its $0 plan. slack admin approval still applies [8] [14] |
| a single thread summary | slack's **Summarize** button | included on slack pro, business+ and enterprise+ [11] |
| a scheduled brief with your choice of ai | dusk bot on your computer | $0 for personal use or $12 for a work license. your ai provider bills separately [13] [15] |

a new claude team plan requires at least 2 seats. these are us prices for standard seats on 28 december 2026, before tax and channel usage. [6]

```
monthly billing
2 × $25 = $50 a month

annual billing
2 × $20 = $40 a month
12 × $40 = $480 a year
```

## why did my slack summary miss the decision?

**dusk bot's channel history action leaves out threaded replies.** even if you know when someone replied, filtering the main channel by that time won't find the reply.

ask the bot to open the thread from the original message. if slack lists more replies than the bot found, have it fetch the next page. flag the thread as incomplete if any are still missing.

ask for a link to the reply that confirms each decision. open it before changing your plans.

## did we move the demo to friday?

**no. the demo is on thursday.** the last mention of friday is about the recording.

in the slack thread

```
09:05 · beatrice
could we move the demo to friday?

09:11 · you
thursday works better.

09:18 · beatrice
agreed. thursday it is.

09:24 · you
should we send the recording on friday?
```

in dusk chat

```
confirmed · demo on thursday
beatrice at 09:18, “agreed. thursday it is.”

still open · send the recording on friday?
no reply yet to the 09:24 question.
```

an illustration with made-up names and numbers.

see also: [reddit](https://dusk.bot/integrations/reddit)

## questions

### does claude pro include claude tag?

no. claude tag needs a team or enterprise organisation. anthropic retired the earlier claude code integration for slack. [10] if `@Claude` says the workspace isn't set up, ask your claude owner to finish pairing and launch claude tag. [9]

### how do i connect slack mcp to claude code?

in a claude code session, run `/plugin install slack` and sign in to your workspace. your slack admin must approve the integration. [8] the plugin brings slack into claude code. for replies to `@Claude` inside slack, use claude tag. [10]

### can slack summarise a whole thread without claude?

yes. on slack pro, business+ or enterprise+, open the thread on desktop and click **Summarize** at the top. open **More details** to see the messages behind the summary. your admin can restrict access. [11]

### can i read my dusk bot summary on my phone?

yes. if you pair your phone with your computer, keep the computer awake with dusk bot open. pair with dusk cloud to read the summary while your computer is off. [4]

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: scheduled work](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending controls](https://dusk.bot/docs/computer)
4. [dusk bot docs: phone access](https://dusk.bot/docs/phone)
5. [anthropic, claude tag plans, visibility and billing](https://claude.com/docs/claude-tag/overview), checked 28 december 2026
6. [anthropic, claude team minimum and us seat prices](https://support.claude.com/en/articles/9266767-what-is-the-team-plan), checked 28 december 2026
7. [anthropic, claude tag usage credits and spend limits](https://claude.com/docs/claude-tag/admins/set-spend-limit), checked 28 december 2026
8. [slack, connect slack mcp to claude desktop or claude code](https://docs.slack.dev/ai/slack-mcp-server/connect-to-claude/), checked 28 december 2026
9. [anthropic, pairing a slack workspace and launching claude tag](https://claude.com/docs/claude-tag/admins/setup-overview), checked 28 december 2026
10. [anthropic, what replaced claude code in slack](https://code.claude.com/docs/en/slack), checked 28 december 2026
11. [slack, thread summaries and plans](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack), checked 28 december 2026
12. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
13. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
14. [anthropic, claude plans and connectors](https://claude.com/pricing), checked 28 december 2026
15. [dusk bot docs, who bills for ai](https://dusk.bot/docs/account-and-billing)
16. [dusk bot docs, running routines on dusk cloud](https://dusk.bot/docs/dusk-cloud)
17. [slack, reading threads and sending messages over mcp](https://docs.slack.dev/ai/slack-mcp-server/), checked 28 december 2026
18. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**permanently delete one gmail conversation with ai** permanent means every message in it.](https://dusk.bot/integrations/gmail/delete-thread)
- [**how do i get ai meeting notes without recording?** who agreed to what, in their own words.](https://dusk.bot/use-cases/meeting-notes)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
