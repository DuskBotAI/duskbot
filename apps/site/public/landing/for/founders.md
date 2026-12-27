---
title: "An AI assistant for startup founders from $12 a month"
description: "Copy three routines for customer follow-ups, competitor pricing and investor updates. See what the $12 work license covers and which messages need approval."
url: https://dusk.bot/for/founders
---

# what can an ai assistant do for a startup founder?

dusk bot is a desktop app for running ai bots that draft customer replies and investor updates. a solo founder's work license costs $12 a month. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/for/founders#how-made)

your ai plan is separate. start with read-only gmail access. ask for a list of people you owe an answer, with your exact promise above each draft reply in chat. if you already pay for claude pro and only need a weekly draft, try claude cowork first. [16]

## what can i hand off in a typical week?

| when | what a bot does |
| --- | --- |
| 7:30 am | matches promises you made to customers and investors with replies in sent mail. puts overdue follow-ups first. |
| 8 am | flags clashes in today's google calendar. [12] if you connect [stripe](https://dusk.bot/integrations/stripe), it lists yesterday's new subscriptions separately from payments. [13] |
| before a sales call | compares your quote with five competitors' prices for the same team size. shows which prices require annual billing. |
| after a release | turns your release notes into a changelog entry and two short posts. ask for drafts in chat and publish them yourself. |
| friday at 4 pm | compares your notes with last week's investor email. asks for missing figures before drafting the update. |

## the routines

### who's still waiting for an answer?

```
every weekday at 7:30 am, read the past week's customer and investor threads in my work gmail. include sent mail. sort each thread by time. don't count a draft as a reply.

show me the 3 to 5 most urgent threads still waiting on me, fewer if that's all. put overdue promises first. name the person and the subject. quote what i promised. distinguish dates they requested from dates i agreed to.

draft a short reply in my voice here. ask me before promising a new date. don't send anything.
```

gmail can return messages out of order. [11] to save replies in gmail, add **Create email draft** to the read actions and change “here” to “in gmail drafts”. see [email triage](https://dusk.bot/use-cases/email-triage).

### what would this customer pay a competitor?

```
ask me for our pricing page, the customer's seat count and the feature they need. find the five closest competitors. read their pricing pages and recent announcements.

compare our offer with each company's cheapest plan that includes the feature. put the full team price, currency and billing period in a table. flag annual commitments. link each price. if a company requires a quote, say so and leave the amount blank.
```

text the question from your phone before a call. if the researcher uses its own browser, open **Screen** to watch or **Take control** to click through yourself. [4]

### what should i tell investors on friday?

```
every friday at 4 pm, use the notes, figures and previous investor update i attach here. tell me which promises from last week i haven't addressed. ask me for missing numbers.

draft the update here in under 250 words. lead with what shipped. show each figure beside last week's. explain what's next and end with one specific request for help. don't email anyone.
```

prefer a document? allow **Create a document** in google docs or **Create a File from Text** in google drive. [14] [15] ask for the link in chat and choose a private folder.

see also: [relevance ai alternatives](https://dusk.bot/alternatives/relevance-ai), [read an invoice in stripe](https://dusk.bot/integrations/stripe/retrieve-invoice)

## can dusk bot send a message without asking me?

**yes. a new bot starts on Full access.** with no sending rule, emails through connected apps wait for your approval. messages, comments and posts can go out without asking, up to 25 a day. [4]

under **Sending on your behalf**, choose **Ask every time**. you can then review each message before the bot sends it through a connected app. this rule doesn't cover clicks on **Send** or **Post** on a website.

for the first few days, set **Before it acts** to **Ask for approval** too. [1] leave banking and payment apps off for the writer. handle payments, contracts and investor emails yourself.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

how the permissions look after you change both settings. each bot has its own.

## which plan do i need as a solo founder?

**choose the $12 work license if your morning brief can wait until you open your laptop.** dusk bot can use your existing ai plan. your provider bills you separately. [3]

| option | per month | what it covers |
| --- | --- | --- |
| dusk bot on your computer | $0 | personal use only |
| dusk bot work license | $12 | company work on your computer or [your own server](https://dusk.bot/docs/your-own-server). server costs and upkeep are yours |
| dusk cloud plus | $20 | scheduled work while your laptop sleeps. company use still requires a separate work license |
| dusk cloud pro | $50 | the 7:30 brief with your laptop shut, including a work license for one person. [9] |
| claude pro | $20 | scheduled tasks in claude cowork. tasks using files on your computer still need it awake. [16] [17] |

[dusk bot prices](https://dusk.bot/pricing) and claude prices as of 28 december 2026.

## what happens if my laptop is asleep at 7:30?

**on your laptop, dusk bot catches up once if you reopen the app less than 12 hours late.** open it at 9 am and the 7:30 brief runs then. come back at 8 pm and dusk bot skips that morning's run. [5]

## did i promise a monday start or an answer by friday?

**you promised an answer by friday.** the only confirmation of monday is still in drafts.

one gmail thread

```
tuesday, sent to leena
“i'll let you know by friday whether we can start the pilot on monday.”

thursday, unsent draft
“monday works for us.”
```

friday's inbox brief

```
you owe leena an answer today. can you confirm monday?

if you can, here's a draft.
“hi leena, we can start the pilot on monday. what time suits you?”
```

an illustration with made-up names and numbers.

## questions

### can i set up the inbox routine without coding?

yes. choose **New bot** and describe the inbox job in plain words. [10] open **Connect apps**. use a gmail app password or link your own composio account and sign in on google's page. give the bot read-only access. [6]

paste the routine in chat. read the next run time on the schedule card, then try **Run now** in the bot's side panel. [5]

### can i use dusk bot from my phone?

yes. scan the pairing code to text your bots while your computer is awake and running dusk bot. for dusk cloud, sign in on your phone with the same email. you can then leave your laptop shut. [8]

### can dusk bot work as an ai chief of staff?

yes, for delegating work. choose **Leader** in a [group chat](https://dusk.bot/ai-group-chat) to have a lead bot assign tasks. [2] each bot keeps its own memory. bots don't learn from group chats, so send friday's figures and any relevant excerpts directly to the writer. [7] see the [ai chief of staff setup](https://dusk.bot/ai-executive-assistant).

### does my investor update need access to my inbox?

no. attach last week's update and this week's figures directly to the writer's chat. leave out customer secrets. you can edit the bot's notes in **Memory** or open the plain text files yourself. [7]

## sources

1. [dusk bot docs: tips for using bots](https://dusk.bot/docs/tips)
2. [dusk bot docs: group chats](https://dusk.bot/docs/group-chats)
3. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
4. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
5. [dusk bot routines and missed runs](https://dusk.bot/docs/routines)
6. [dusk bot files and connected apps](https://dusk.bot/docs/files-and-apps)
7. [what a bot remembers](https://dusk.bot/docs/memory)
8. [dusk bot on your phone](https://dusk.bot/docs/phone)
9. [dusk cloud plans](https://dusk.bot/docs/dusk-cloud)
10. [creating a bot and choosing its ai](https://dusk.bot/docs/bots)
11. [composio gmail threads and drafts](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026
12. [composio google calendar events](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026
13. [composio stripe subscriptions and charges](https://docs.composio.dev/toolkits/stripe), checked 12 november 2026
14. [composio google docs actions](https://docs.composio.dev/toolkits/googledocs), checked 20 november 2026
15. [composio google drive actions](https://docs.composio.dev/toolkits/googledrive), checked 12 november 2026
16. [anthropic plans and scheduled tasks](https://claude.com/pricing), checked 28 december 2026
17. [anthropic on where claude cowork runs](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026

## read next

- [**what’s in my daily brief from gmail and google calendar?** what needs a reply before your first meeting.](https://dusk.bot/use-cases/daily-briefing)
- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
