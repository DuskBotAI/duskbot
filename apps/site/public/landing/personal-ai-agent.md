---
title: "What is a personal AI agent? 7 apps compared by task and price"
description: "Compare 7 personal AI agent apps by task, price and what runs while your laptop sleeps. Find out when your ChatGPT or Claude plan is enough."
url: https://dusk.bot/personal-ai-agent
---

# what is a personal ai agent, and which app should i use?

a personal ai agent can remember your preferences and act in your apps, like comparing each new train ticket with your calendar.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/personal-ai-agent#how-made)

for a daily digest, start with chatgpt free, or choose poke for reminders in whatsapp or imessage. [6] [2] dusk bot, the desktop app we make, gives each bot its own job, memory and choice of ai. [19] personal use costs $0 on your computer. it stops when the computer sleeps. [10] [18]

## how much does a personal ai agent app cost?

**a daily digest can cost $0 in chatgpt.** the free plan gives you a time window like “morning”. on an eligible paid plan, you can choose 7am. the task can still start up to five minutes early or late. allow time for the work itself. [6]

monthly prices as of 30 december 2026. a server or an ai plan you bring yourself costs extra.

| app | choose it for | monthly cost | works while your laptop sleeps? |
| --- | --- | --- | --- |
| chatgpt scheduled tasks [6] [16] | a [daily digest](https://dusk.bot/guides/chatgpt-scheduled-tasks) | $0 for 3 active tasks, each up to once a day | yes on web and mobile. local tasks need your computer |
| poke [1] [2] | texting in apple messages, whatsapp, telegram or rcs | $0, pro $19 or ultra $199. pro includes background automations | yes, in the cloud [17] |
| claude cowork [5] [13] | turning research into a document, spreadsheet or slide deck | from $20 with claude pro | yes, unless it needs local files, your browser or your screen |
| grok bot [3] [4] | ai and a cloud computer without server setup | from $30 on [the x subscription’s premium plan](https://dusk.bot/guides/grok-bot-pricing). usage draws on the plan’s weekly allowance | yes, even with your phone off |
| dusk bot [9] [10] [28] | bots with different jobs. each has its own memory and your choice of ai | $0 on your computer for personal use, $20 on dusk cloud plus | yes on dusk cloud or [your own server](https://dusk.bot/docs/your-own-server) |
| openclaw [7] [14] | a [self-hosted assistant](https://dusk.bot/guides/self-hosted-ai-agent) in your chat apps | $0 for the software. budget separately for ai and hosting | only if it runs on another computer that stays awake |
| n8n [8] [15] | mapping out a workflow step by step | $0 for personal use on your server. cloud starter €20, billed yearly | yes on n8n cloud or your server |

see also: [poke vs dusk bot](https://dusk.bot/vs/poke), [best ai assistant](https://dusk.bot/guides/best-ai-assistant)

## how is a personal ai agent different from a chatbot?

**use a chatbot to plan a trip and an agent to watch for changes after you book.**

try a journey you’ve rebooked. in dusk bot, choose **Connect apps**. connect gmail and google calendar through your own composio account and give the travel bot read-only access. the same read-only setting doesn’t cover a pasted app token. [20] keep your inbox signed out of the bot’s browser. [26]

```
find my latest train ticket to [destination] for [date].
quote the departure time and tell me which email it came from.
show the time on my calendar beside it. if either is missing, say so.
don’t change anything.
```

the old ticket and your calendar can agree and both be wrong. find the confirmation number on the replacement yourself. if the bot chose the right ticket, ask for the comparison each morning until you leave. [18]

![A chat with a bot called Nova in dusk bot: asked for three days in Lisbon under 600 euros, it answers with a day by day table and a total of about 540 euros.](https://dusk.bot/art/shots/chat.webp?v=2146b4d2)

nova offers a train reminder for saturday at 8. to confirm the routine, look for the schedule card in chat with the next run. [18] demo data.

## how do i know the agent found the right ticket?

**look for the booking reference and the time on the newest confirmation.** a newer email might only be a receipt for a seat upgrade.

say you move a train from 8:10 am to 9:40 am. your calendar still shows 8:10. here’s how to read the result.

| what the agent brings back | what to do |
| --- | --- |
| 8:10 in both places, with a link to the original ticket | point it to the rebooking and ask which ticket it replaces |
| 9:40 in the email, 8:10 on the calendar | confirm the new time with the operator before editing your event |
| 9:40 in the email, no matching event | look at the calendar account it searched. don’t let it create a duplicate |
| both times, with no way to tell which applies | ask it to mark the trip unresolved and leave the calendar alone |

if you only take that train once, changing the calendar yourself is quicker than setting up a routine.

## will i get a 7am reminder if my laptop is asleep?

**dusk bot can’t run a 7am routine on a sleeping laptop.** by default it catches up once if the routine is less than 12 hours late. reopen the app at 9am and it runs. wait until 8pm and it skips that run. [18]

for an 8am train, set an alarm on your phone. [run the ticket comparison elsewhere](https://dusk.bot/agents-when-laptop-closed). dusk cloud wakes up for it. [18] if a reminder is useless after departure, set the routine to skip late starts. [27]

**what has to happen before you catch the train?**

1. **the night before** the operator sends a replacement ticket.
2. **7 am** a cloud routine compares it with your calendar.
3. **before you leave** open the phone app and compare the alert with the ticket.

pair the phone with dusk cloud for this example. a sleeping laptop can’t run the comparison. [12] [18]

## can i choose what a personal ai agent remembers?

**yes. in dusk bot, a memory can have an end date.** use your checkout date for a hotel address. put your usual time zone under **Settings**, then **About me**, so every bot sees it. [24]

open **Memory** in the bot’s panel to see what it saved. undo a note there. turning off **Let this bot use memory** leaves existing notes on disk. [27] [24]

**a separate chat doesn’t give you separate memory.** the same bot uses its notes across threads. bots can also read each other’s chats by default. turn that off under **Permissions** before adding a private itinerary. [19] [27]

chats and files live on the machine that runs the bot. when you use an online model, your message goes from that machine to your ai provider. read the provider’s data policy before sharing a ticket. [29]

**which travel details should the agent keep?**

- **home time zone** set it once in About me for every bot.
- **hotel address** give the note an end date when you check out.
- **booking code** leave it out of saved notes. treat it like a password.

## can a personal ai agent send messages without asking?

**yes, if the bot can write through a connected app.** for example, a bot with calendar access can move an appointment. choose **Ask for approval** to review changes. for a travel bot that only reads dates, use a read-only connection through composio. [26] [20]

on a composio connection that allows writes, a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [26]

outlook’s send draft, reply all and forward skip the email card. the rule doesn’t cover pasted app tokens or a click on **Send** in a browser. on a website only the [last step of a purchase](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) always waits for you.

## do i need another subscription if i have claude pro?

**no. claude pro includes cowork.** start there for a report or a slide deck. [5] [13]

dusk bot runs the provider’s own app, such as claude code or openai’s codex. you sign in yourself. [9] [23] your provider’s terms and usage limits apply when you [use a plan you already pay for](https://dusk.bot/use-your-ai-subscription). [19]

dusk cloud plus is optional. the extra $20 a month pays for hosting. your claude allowance stays the same. [10] [28]

```
$20  claude pro
+ $20  dusk cloud plus
= $40  a month for personal use
```

if you don’t need claude, dusk cloud plus comes with free models. [25] grok bot starts at $30 a month and chooses the model for you. [3] [4]

## is there a free ai agent app that needs no api key?

**yes. dusk bot is a desktop app that needs no api key, account or card for personal use on your own computer.** [9] [10] free ai models come with it, so you can make a bot and give it a job right away. [25]

later you can sign in with a chatgpt, claude, gemini or grok plan, add an api key or run a local model. [9] [25]

the desktop app runs on macos, windows and ubuntu 24.04 (beta). [9] if one daily digest is all you want, chatgpt's $0 plan is simpler. it needs no api key either. [6]

## questions

### is there a free personal ai agent?

yes. the dusk bot desktop app is free for personal use. it comes with free models and needs no account or card. [9] [10] poke has a $0 plan. [1] openclaw is free to install. ai and hosting can cost extra. [7] [14]

### can i use a personal ai agent from my phone?

yes. choose [poke](https://dusk.bot/alternatives/ai-assistant-you-text) for imessage or whatsapp. [2] the dusk bot iphone and android apps need your paired computer awake with dusk bot open. if you use dusk cloud, sign in with the same email on your phone. your computer can stay off. [12]

### which personal ai agent has no waitlist?

claude duet has no waitlist on pro, max, ultra and team in 153 countries. eligibility depends on your billing country. the uk, switzerland and the european economic area don’t qualify. [21] chatgpt plus includes a dot for adults in supported regions, though some accounts still have to wait. [22]

### which personal ai agent is open source?

openclaw is open source under the mit license. [7] dusk bot is source-available under polyform noncommercial. [11] personal and other noncommercial use is free. a work license costs $12 a month. [10]

## sources

1. [poke pricing](https://poke.com/pricing), checked 30 december 2026
2. [poke docs: where it works](https://poke.com/docs), checked 30 december 2026
3. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 30 december 2026
4. [grok bot faq](https://docs.x.ai/grok-bot/faq.md), checked 30 december 2026
5. [claude help: get started with cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 30 december 2026
6. [openai help: scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
7. [openclaw on github](https://github.com/openclaw/openclaw), checked 30 december 2026
8. [n8n license](https://github.com/n8n-io/n8n/blob/master/LICENSE.md), checked 30 december 2026
9. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
10. [dusk bot pricing](https://dusk.bot/pricing)
11. [dusk bot license](https://dusk.bot/license)
12. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
13. [claude plans and pricing](https://claude.com/pricing), checked 30 december 2026
14. [openclaw on hosting and costs](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 30 december 2026
15. [n8n plans and hosting](https://n8n.io/pricing/), checked 30 december 2026
16. [openai on where chatgpt tasks run](https://help.openai.com/en/articles/20001275-agentic-tools-in-chatgpt), checked 30 december 2026
17. [cognition on how poke works](https://cognition.com/blog/interaction), checked 30 december 2026
18. [dusk bot routines and missed runs](https://dusk.bot/docs/routines)
19. [dusk bot models and usage limits](https://dusk.bot/docs/bots)
20. [dusk bot files and connected apps](https://dusk.bot/docs/files-and-apps)
21. [claude duet availability](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet), checked 30 december 2026
22. [openai on access to dots](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot), checked 30 december 2026
23. [dusk bot and the ai provider's own apps](https://dusk.bot/docs/your-own-server)
24. [dusk bot docs: memory and about me](https://dusk.bot/docs/memory)
25. [dusk bot docs: included models](https://dusk.bot/docs/faq)
26. [dusk bot on computer access and approvals](https://dusk.bot/docs/computer)
27. [dusk bot release notes on chat access, memory and routine settings](https://dusk.bot/changelog)
28. [dusk cloud pricing and your own ai plan](https://dusk.bot/docs/dusk-cloud)
29. [dusk bot privacy and data](https://dusk.bot/docs/privacy-and-data)

## read next

- [**what's the best ai app for android?** what to keep gemini for and what to add.](https://dusk.bot/guides/best-ai-app-for-android)
- [**what's the best ai app for iphone?** which apps work on the iphone you have.](https://dusk.bot/guides/best-ai-app-for-iphone)
- [**which ai agent can i text by sms?** plain sms, even on a flip phone.](https://dusk.bot/guides/ai-agent-you-can-text)
- [**what's the best ai for real estate agents?** see who sends the first text.](https://dusk.bot/guides/ai-for-real-estate-agents)
- [**what's the best free ai agent?** what $0 buys and what runs out first.](https://dusk.bot/guides/best-free-ai-agent)
- [**what is the best open source ai assistant?** read the licence before the feature list.](https://dusk.bot/guides/open-source-ai-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
