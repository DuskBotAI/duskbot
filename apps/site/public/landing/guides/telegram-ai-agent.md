---
title: "Telegram AI bots compared and how to make your own"
description: "Compare Telegram AI bots by who gets your messages and who pays for the AI. Make your own with BotFather and see what it can read in a group."
url: https://dusk.bot/guides/telegram-ai-agent
---

# which telegram ai bot should i use?

for a ready-made bot, message [@mira](https://t.me/mira). it has a free plan, and pro starts at $27 a month.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/telegram-ai-agent#how-made)

poke is our pick for email and calendar, at $0 or $19 a month. if the bot should work with your own files, make one in botfather and connect it to openclaw or hermes agent, both open source. rakazo hosts an agent for $20 a month. whoever runs the bot gets the messages you send it.

## who gets my messages and who pays for the ai?

telegram stores bot chats. the bot receives what you send it. [1] [2] we compared features, privacy and prices on 28 december 2026 using the sources below. we chose by published prices, features and limits, and did not run them side by side. we make dusk bot.

| tool | pick it for | who gets your messages | who pays for the ai |
| --- | --- | --- | --- |
| mira [3] [4] [32] | scheduled reminders in private chats and groups | mira and sometimes outside providers. mira can't read messages in private mode | basic chat is free. generating images, videos or files can use prepaid credits |
| poke [5] [6] [34] [35] | email and calendar help | poke. its service providers may also process your data | ai included. free and pro switch to a lighter mode at their limits |
| openclaw [8] [9] [10] | running tools on your computer | your machine and any outside ai provider | use your own ai plan or run a local model |
| hermes agent [12] [13] [14] | scheduled group reports | your machine or hermes cloud, plus any outside ai provider | you cover any model costs |
| rakazo [15] [16] [36] | hosting with ai included | rakazo and any ai gateway or provider handling the request | standard includes an ai allowance for $20 monthly or $192 yearly |
| claude code channels [17] [18] | steering a coding session from your phone | your open claude code session and anthropic | your claude plan or api account. pro costs $20 monthly or $200 yearly |
| n8n [19] [20] [37] [38] | replies that follow fixed steps | your server or n8n cloud, plus any model you send the text to | n8n cloud charges by workflow runs. model costs depend on setup |
| dusk bot [22] [23] [31] [39] | choosing who can instruct your bot | your computer, server or dusk cloud, plus any outside ai provider | desktop and dusk cloud include free models. local or paid models work too |

see also: [discord ai bot](https://dusk.bot/guides/discord-ai-bot), [openclaw vs nanoclaw](https://dusk.bot/vs/openclaw-vs-nanoclaw)

## when should i make my own bot?

need a contract from your laptop? run openclaw there and give it access to the folder. [8] if it's in google drive, mira connects to drive and can summarise documents. [3]

mira lists a minimum age of 14 or the local consent age and requires parent or guardian permission for under-18s. [4]

**mira** can train on your content unless you [opt out by email](https://mira.tg/terms-of-use). it excludes **private mode** messages and replies from training. [3] [4]

**poke** connects to email and calendar for free. pro adds more capable models and higher limits. [6] poke says **maximum privacy** excludes your data from model training. [34] keep government id numbers out of chat. [7]

poke can retain connected gmail and calendar data, and its privacy notice allows storage outside your country, including in the us. [34]

## which open source agent works with telegram?

[openclaw and hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent) both do. openclaw runs tools on your computer by default in the main session. set up a sandbox to isolate them. [10]

by default, openclaw can run commands that change or delete files it has access to without asking. [40]

scan the qr code in **hermes agent** on desktop to create your bot. choose a model and leave hermes running. send `/sethome` in a group to get scheduled reports there. [12] [13]

## can a telegram ai bot read my whole group chat?

by default, no. in privacy mode, bots see commands and replies meant for them, messages sent through them and notices when people join or leave. [25] [13] if an @mention fails, reply to the bot. [11]

a bot can see everything people send from the moment you make it a group admin. turning off privacy mode in botfather and adding the bot back has the same effect. messages from other bots follow separate rules. [25]

**guest mode** lets you tag a bot without adding it. it sees your message and the one you're replying to. it sees later messages only if you tag it again or reply to it directly. [25] [26]

## can i run a telegram ai agent with my laptop off?

**yes.** hermes cloud's team gateway routes messages through a shared telegram bot. [13]

**rakazo standard** includes $20 of credits and 150 computer hours each month. [16] open telegram from rakazo's messaging settings. send the code within 10 minutes. confirm the account is yours before replying **YES**. [15]

each rakazo agent answers in one chat app at a time. group members must link individually and approve the group. broadcast channel posts never reach the bot. [15]

**dusk bot** is free for personal use on your computer. [31] when your computer sleeps, replies stop. run it on your own server or [dusk cloud](https://dusk.bot/docs/dusk-cloud) instead. plus costs $20 monthly or $200 yearly. [24] work requires a licence ($12 monthly on its own). [24] [29]

## can i control claude code from telegram?

yes, if you enable the telegram plugin and keep the session open. the channels preview needs bun and a claude.ai login or anthropic console api key. team and enterprise need an owner to enable channels. bedrock, google cloud's agent platform and microsoft foundry don't support them. [17]

if you enable usage credits, claude code costs extra at standard api rates after you reach your pro limit. [41]

## how do i automate telegram replies with n8n?

choose the message event in telegram trigger. [37] have the ai pull a delivery date from an order confirmation. use **send message** with the original chat id to send back the date. [38]

n8n cloud starter costs €20 a month billed annually. you get 2,500 runs a month. each incoming message here uses a run. [20]

n8n cloud can keep order confirmation data in saved workflow runs on servers in frankfurt, germany. [20]

n8n's telegram trigger can be limited to certain chats or people. leave both filters blank and anyone who can message the bot can start the workflow. [37]

use a separate bot for testing. telegram sends updates to one https address per bot (the webhook). switching to the test address cuts off the live workflow. [21]

## who can give my dusk bot instructions on telegram?

only you, once you claim it. you can let in a person or group by name. each dusk bot pairs with a single telegram bot.

a new bot starts on **Full access**. by default, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, [up to 25 a day](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer).

set **Sending on your behalf** to **Ask every time** to review each send. [30] this doesn't cover clicks on a website's send button.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

with Ask every time, the bot waits for your yes before sending through connected apps.

## how do i make my own telegram ai bot?

1. send `/newbot` to [@botfather](https://t.me/botfather). [25] [33]
2. choose a display name and a username ending in `bot`. [25]
3. keep the token secret. anyone with it can control the bot. [25]
4. add the token to your tool. in n8n, use telegram credentials. [19] in dusk bot, ask your bot to set up telegram, then paste the token there.
5. if your tool asks, choose a model. n8n can send fixed replies without ai. [38]
6. pair if prompted. dusk bot gives you a link or code. claude code pairs by code. [17]
7. message your bot privately. ask it to reply with “apricot”.

## questions

### how long can a telegram bot message be?

standard text messages allow 4,096 characters after formatting. bots that support telegram's rich messages can send up to 32,768 characters in that format. [27]

### are telegram bot chats end-to-end encrypted?

no. telegram stores bot chats encrypted on its servers, even when you run the model locally. only secret chats use end-to-end encryption. [1] [2]

### is there an official chatgpt telegram bot?

openai doesn't list a telegram bot among its official accounts and apps. [28] look for a link from openai to the exact username.

## sources

1. [telegram chat encryption](https://telegram.org/faq), checked 28 december 2026
2. [telegram bot privacy](https://telegram.org/privacy), checked 28 december 2026
3. [mira plans and tasks](https://mira.tg/compare/mira-vs-chatgpt), checked 28 december 2026
4. [mira terms and training](https://mira.tg/terms-of-use), checked 28 december 2026
5. [poke messaging apps](https://poke.com/docs), checked 28 december 2026
6. [poke plans and models](https://poke.com/pricing), checked 28 december 2026
7. [poke sensitive data terms](https://poke.com/terms), checked 28 december 2026
8. [openclaw features and licence](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
9. [openclaw model costs](https://docs.openclaw.ai/reference/api-usage-costs), checked 28 december 2026
10. [openclaw tools and sandboxing](https://raw.githubusercontent.com/openclaw/openclaw/main/README.md), checked 28 december 2026
11. [openclaw group mentions](https://docs.openclaw.ai/channels/telegram/setup), checked 28 december 2026
12. [hermes models and schedules](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/README.md), checked 28 december 2026
13. [hermes telegram setup](https://hermesagent.com/docs/user-guide/messaging/telegram), checked 28 december 2026
14. [hermes agent mit licence](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/LICENSE), checked 28 december 2026
15. [rakazo messaging limits](https://rakazo.com/docs/messaging-apps/), checked 28 december 2026
16. [rakazo pricing](https://rakazo.com/pricing/), checked 29 december 2026
17. [claude code channels](https://code.claude.com/docs/en/channels), checked 28 december 2026
18. [claude pro pricing](https://claude.com/pricing), checked 28 december 2026
19. [n8n telegram credentials](https://docs.n8n.io/integrations/builtin/credentials/telegram/), checked 28 december 2026
20. [n8n pricing](https://n8n.io/pricing), checked 28 december 2026
21. [n8n telegram webhooks](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.telegramtrigger/common-issues/), checked 28 december 2026
22. [dusk bot model choices](https://dusk.bot/docs/getting-started)
23. [dusk bot privacy](https://dusk.bot/docs/privacy-and-data)
24. [dusk cloud pricing](https://dusk.bot/pricing)
25. [telegram bot features](https://core.telegram.org/bots/features), checked 28 december 2026
26. [telegram guest bots](https://telegram.org/blog/ai-bot-revolution-11-new-features), checked 28 december 2026
27. [telegram bot message limits](https://core.telegram.org/bots/api), checked 28 december 2026
28. [openai account verification](https://help.openai.com/en/articles/11725090-verifying-communications-from-openai), checked 28 december 2026
29. [dusk bot licence](https://dusk.bot/license)
30. [dusk bot approvals](https://dusk.bot/docs/computer)
31. [dusk bot billing](https://dusk.bot/docs/account-and-billing)
32. [mira on telegram](https://t.me/mira), checked 28 december 2026
33. [botfather on telegram](https://t.me/botfather), checked 28 december 2026
34. [poke privacy notice](https://poke.com/privacy), checked 28 december 2026
35. [poke usage limits and resets](https://poke.com/docs/usage-and-resets), checked 28 december 2026
36. [rakazo privacy policy](https://rakazo.com/privacy/), checked 28 december 2026
37. [n8n telegram trigger events](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.telegramtrigger), checked 28 december 2026
38. [n8n telegram message operations](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.telegram/message-operations), checked 28 december 2026
39. [dusk bot included models](https://dusk.bot/docs/faq), checked 28 december 2026
40. [openclaw: what it can do without asking](https://docs.openclaw.ai/tools/exec), checked 28 december 2026
41. [claude code channels: charges and limits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 28 december 2026

## read next

- [**what's the best private ai assistant?** who sees your words before you get a reply.](https://dusk.bot/guides/best-private-ai)
- [**which self-hosted ai agent should i run?** can a $12 server run the model too?](https://dusk.bot/guides/self-hosted-ai-agent)
- [**which ai agent can i text by sms?** plain sms, even on a flip phone.](https://dusk.bot/guides/ai-agent-you-can-text)
- [**what is the best open source ai assistant?** read the licence before the feature list.](https://dusk.bot/guides/open-source-ai-assistant)
- [**what's the best ai assistant for linux?** match the package to your linux desktop.](https://dusk.bot/guides/ai-assistant-for-linux)
- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
