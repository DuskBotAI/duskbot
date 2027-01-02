---
title: "AI assistant for startup founders | 3 prompts to copy"
description: "Find overdue replies in Gmail, prepare for a pricing call and draft an investor update. See when Claude Pro is enough and what a $12 work license covers."
url: https://dusk.bot/for/founders
---

# what can an ai assistant do for startup founders?

an ai assistant for startup founders can flag overdue promises, brief you before sales calls and draft investor updates.

by [the dusk bot team](https://dusk.bot/about) · edited 2 jan 2027 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/for/founders#how-made)

start with read-only gmail access and ask it to quote what you promised above each draft reply. [6] [11] as of 28 december 2026, a dusk bot work license costs $12 a month. [3]

## what can i hand off this week?

| when | what a bot does |
| --- | --- |
| 7:30 am | finds customer and investor promises in sent mail. puts overdue replies first and flags any decision it needs from you. |
| 8 am | flags overlapping meetings in [google calendar](https://dusk.bot/integrations/google-calendar). for each customer call, pulls the last unanswered question from gmail. [12] [11] |
| before a sales call | compares your quote with competing offers for the same seats and features. shows how much the buyer would owe up front. |
| after a release | turns your release notes into a changelog entry and two [short posts](https://dusk.bot/use-cases/social-media-posting). you choose what to publish. |
| friday at 4 pm | compares what shipped with last week's investor email. if you connect [stripe](https://dusk.bot/integrations/stripe), it lists new subscriptions separately from charges. [13] |

## the routines

### who's still waiting for an answer?

```
every weekday at 7:30 am, read customer and investor threads active in my work gmail over the past week. include sent mail. revisit unresolved promises from the previous brief, even if the thread went quiet.

read each thread in time order. look for a later message i sent that answers the question. ignore unsent drafts.

show me up to five people still waiting on me, overdue promises first. give the subject and quote my exact words. separate dates i agreed to from dates they requested.

draft a short reply here in my voice. if you need a decision or a new deadline, ask me first. don't send anything. stay quiet if nobody's waiting.
```

gmail can return messages out of order. [18] to [save replies in gmail drafts](https://dusk.bot/integrations/gmail/create-email-draft), add **Create email draft** to the read actions and change “here” to “in gmail drafts”. [11]

### what would this buyer pay a competitor?

```
ask me for our quote, the buyer's seat count, the feature they need and my notes from our last call. open the brief with their last objection and any question i left unanswered.

compare our quote with the alternatives the buyer mentioned. if they didn't name any, find up to five close competitors. read each company's pricing page and recent announcements.

find the cheapest plan that covers the whole team and the required feature. include seat minimums and required extras. show currency, total due up front, billing period and annual commitments in a table. link and date each price. leave the amount blank if it requires a quote. don't contact anyone.
```

send the researcher an excerpt from your [call notes](https://dusk.bot/use-cases/meeting-notes) and leave gmail off. if it uses its own browser, open **Screen** to watch or **Take control** to handle a sign-in. [4]

### what should i tell investors on friday?

```
every friday at 4 pm, compare last week's investor email with the release notes and figures i attach here. flag anything we promised last week that my notes don't mention. ask me for missing figures before writing.

draft the update here in under 250 words. lead with what shipped and what slipped. put this week's figures beside last week's. explain a change only if my notes give a reason.

finish with next week's priority and one specific request for help. ask me what to request if i haven't said. don't email anyone.
```

for a document, allow **Create a document** in google docs or **Create a File from Text** in google drive. [14] [15] choose a private folder and ask for the link in chat.

see also: [email triage](https://dusk.bot/use-cases/email-triage)

## which ai assistant should i pay for as a solo founder?

**if you already pay for claude pro and only need a weekly draft, try cowork first.** as of 2 january 2027, pro costs $20 a month. [16] scheduled tasks can use files saved to your claude account while your laptop sleeps. access to local files needs claude desktop open. [17] [19]

we make dusk bot. choose it if you want to decide which apps each bot can use. your inbox assistant can read gmail while your researcher works from a quote you attach. [6]

| where your work runs | monthly cost | what to expect |
| --- | --- | --- |
| your laptop | $12 | a work license. the app needs to be open and your computer awake. [3] [5] |
| [your own server](https://dusk.bot/docs/your-own-server) | $12 plus hosting | you look after the server and bring your own ai. |
| dusk cloud plus with a work license | $32 | the $20 cloud plan runs your morning brief with the laptop shut. company work needs the separate license. [3] [9] |
| dusk cloud pro | $50 | priority wake and a work license for one person. [9] |

[dusk bot prices](https://dusk.bot/pricing) as of 28 december 2026. the $0 desktop option covers personal use. the desktop app and dusk cloud come with free models. [20] if you use a paid ai plan, your provider bills you separately. [3]

see also: [claude startups](https://dusk.bot/guides/claude-startup-program)

## how do i set up a morning brief without coding?

**give your inbox bot read-only access to work gmail and keep the replies in chat.**

1. choose **New bot** and describe its job in plain words. [10] set **Before it acts** to **Ask for approval** for the first few days. [1]
2. open **Connect apps**. use a gmail app password or link your own composio account and sign in on google's page. select your work mailbox and give the bot read-only access. [6]
3. paste the first prompt into chat. read the next run time on the schedule card, then choose **Run now** in the bot's side panel. [5]
4. find a thread where you drafted a reply but never sent it. if the brief treats it as answered, correct the bot in chat before the next run. [21]

for a [morning brief with meetings](https://dusk.bot/use-cases/daily-briefing), add read-only calendar access. name your work calendar and time zone, especially if your primary calendar is personal. [22]

## can dusk bot send a message without asking me?

**yes. set a sending rule before you give a bot access to work messages.**

for gmail and messages through composio, as of 28 december 2026, a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [4]

those rules don't cover a bot clicking **Send** or **Post** on a website. app tokens you paste directly also bypass the bot's read-only and sending rules.

leave payment apps off for the writer. handle payments, contracts and investor emails yourself.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the settings after you turn on both approval options. each bot has its own.

## did i promise a monday start or an answer by friday?

**you promised an answer by friday.** leena asked for monday. your confirmation is still in drafts.

the pilot kickoff thread

```
tuesday, from leena
“can we start the pilot on monday?”

tuesday, your sent reply
“i'll let you know by friday whether we can start then.”

thursday, your unsent draft
“monday works for us.”
```

friday's morning brief

```
leena is waiting for a decision today.

you wrote “i'll let you know by friday whether we can start then.”

can you commit to monday?

if yes, here's a draft.
“hi leena, we can start the pilot on monday. what time suits you?”
```

an illustration with made-up names and numbers.

## questions

### can an ai chief of staff help me decide what to do first?

yes. ask it to put promises due before your next meeting first. for each one, ask for the deadline, the email it came from and the decision only you can make.

choose **Leader** in a [group chat](https://dusk.bot/ai-group-chat) to have a lead bot assign the research and drafting. [2] bots don't learn from group chats, so send lasting instructions directly to the bot that needs them. [7] see the [ai chief of staff setup](https://dusk.bot/ai-executive-assistant).

### what happens if my laptop is asleep at 7:30 am?

by default, a missed routine runs once if you reopen the app less than 12 hours late. open it at 9 am and the brief runs then. come back at 8 pm and it skips that morning's run. [5] you can change how late a routine may start or turn catch-up off. [21]

### can i use dusk bot from my phone?

yes. scan the pairing code to text your bots while your computer is awake and running dusk bot. for dusk cloud, sign in on your phone with the same email. you can then leave your laptop shut. [8]

### does the bot writing my investor update need my inbox?

no. leave gmail off for the writer and attach last week's update and this week's figures directly in chat. [6] bots can read each other's chats by default. turn that off under **Permissions** before sharing sensitive figures. [21] you can review or edit the writer's notes in **Memory**. [7]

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
11. [composio gmail threads and drafts](https://docs.composio.dev/toolkits/gmail), checked 2 january 2027
12. [composio google calendar events](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026
13. [composio stripe subscriptions and charges](https://docs.composio.dev/toolkits/stripe), checked 2 january 2027
14. [composio google docs actions](https://docs.composio.dev/toolkits/googledocs), checked 2 january 2027
15. [composio google drive actions](https://docs.composio.dev/toolkits/googledrive), checked 2 january 2027
16. [anthropic plans and scheduled tasks](https://claude.com/pricing), checked 2 january 2027
17. [anthropic on where claude cowork runs](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 2 january 2027
18. [composio gmail message order and draft labels](https://docs.composio.dev/toolkits/gmail.md), checked 2 january 2027
19. [anthropic on scheduling recurring tasks in cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 2 january 2027
20. [dusk bot models and getting started](https://dusk.bot/docs/faq)
21. [dusk bot changes to routines and chat access](https://dusk.bot/changelog)
22. [composio google calendar event lists and time zones](https://docs.composio.dev/toolkits/googlecalendar.md), checked 2 january 2027

## read next

- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**how can real estate agents use ai between showings?** see which buyers still need an answer.](https://dusk.bot/for/real-estate-agents)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)
- [**how can i use ai to follow up on overdue invoices?** two £480 invoices and one bank transfer.](https://dusk.bot/use-cases/invoice-follow-up)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
