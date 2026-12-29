---
title: "7 OpenClaw alternatives compared by price, setup and imports"
description: "Compare 7 OpenClaw alternatives by cost, hosting and chat apps. See which ones import your memory and which make you rebuild scheduled jobs."
url: https://dusk.bot/alternatives/openclaw
---

# which openclaw alternative should i use?

choose hermes agent for an openclaw alternative with whatsapp and telegram, or rakazo to bring your scheduled jobs across paused. [1] [5]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/alternatives/openclaw#how-made) · [Deutsch](https://dusk.bot/de/openclaw-alternative)

to keep your telegram or discord bot and the people you’ve allowed, try dusk bot, a desktop app we make for running ai bots. [34] personal use costs $0 on your computer, where routines stop during sleep. [26] [27] dusk cloud plus runs them with your laptop off for $20 a month, with paid ai usage separate. [12]

## the short version

### pick openclaw if

- you rely on chat apps such as signal or wechat. look up your exact channel before moving. [7]
- the terminal put you off. the windows, mac and linux apps now guide you through your first chat without it. [8]

### pick a hosted alternative if

- you already pay for claude pro and want a weekly report. cowork comes with your plan. [14] [15]
- you want to use whatsapp without looking after a computer. meta’s muse has a $0 plan with a usage limit. [4] [18]

see also: [openclaw, clawdbot and moltbot](https://dusk.bot/guides/openclaw-clawdbot-moltbot-explained)

## which openclaw alternative fits my setup?

as of 30 december 2026, a $0 download can still mean a server bill. compare the hosted prices if you want someone else to look after the machine.

|  | choose it for | monthly cost | openclaw import |
| --- | --- | --- | --- |
| Hermes Agent [1] [2] [38] [39] | the same mit licence as openclaw, plus telegram and whatsapp | $0 self-hosted. nous portal plus costs $20 with hosting and ai | preview the import, then rebuild schedules |
| dusk bot [11] [12] [34] [26] | keeping a telegram or discord bot and its allowed contacts | personal use $0 locally, $20 on dusk cloud plus. paid ai usage separate | reads settings, memory, skills and routine list on the same computer |
| Rakazo [3] [10] [5] | a team of bots in telegram or whatsapp | $0 self-hosted. standard costs $20 with $20 in credits and 150 computer hours | folder or backup. routines arrive paused |
| NanoClaw [9] [37] | a linux container per agent, with telegram and whatsapp | $0 to host yourself | a guided import skill in the repo, with steps for scheduled jobs |
| Claude Cowork [14] [15] | reports and spreadsheets on a paid claude plan | $20 for claude pro. anthropic hosts it and includes ai | none listed |
| Grok Bot [16] [17] | cloud routines where grok bot chooses the model | $30 for premium on the x subscription, including ai and hosting | none listed |
| Muse [4] [18] | a personal assistant in whatsapp, where available | meta hosts it. $0 up to a limit, then wait for a reset or pay $20 or $100 | none listed |

## what is easier to set up than openclaw?

**dusk bot comes with free ai models, so you can start with no api key, ai account or card.** [25] install the desktop app, make a bot and give it a job. add your chatgpt or claude plan later. [11]

it can bring in openclaw bots from the same computer: their settings, memory, skills and routine list. it doesn't read logins or keys, and it changes nothing in openclaw's folder.

**if the terminal put you off, try openclaw’s desktop app first.** it guides you through your first chat on windows, linux and mac. the mac app needs macos 26.2 or later. [8] compare setups without a terminal before you move.

## can i keep openclaw and stop looking after the server?

**yes. hostinger charges $119.76 up front to run openclaw for 24 months.** the advertised $4.99 monthly rate rises to $9.99 at renewal. [28]

openclaw itself is free under the mit licence and has no paid tier. [6] [39] if you like your setup, compare [openclaw hosting prices](https://dusk.bot/alternatives/openclaw-hosting) before moving your agent.

here’s what the monthly fee buys you elsewhere.

- **hermes cloud** comes with nous portal plus at $20, including ai usage. [1]
- **rakazo standard** costs $20. it includes $20 of credits for ai and computer use. you get 150 hours on a standard computer. idle time doesn’t count. [3]
- **dusk cloud plus** costs $20 for personal use. it covers the computer and daily backups. free models come with it. [25] your provider bills any paid ai usage separately. [12] [26]

**what stays on your to-do list?**

- **your server** keep it patched and decide where backups go.
- **a hosted service** review the plan’s ai allowance and any separate usage bills.
- **your laptop** leave the app open and the machine awake for scheduled work.

## can i use my chatgpt or claude plan instead of an api key?

**yes. you can sign in to openclaw with chatgpt instead of using an api key.** the work counts against your existing plan limits. [20] [29]

openclaw also accepts a claude login, though anthropic may charge extra for those requests. [21] [30]

if you pay for claude pro, you can use cowork, but you can’t sign in to hermes agent with that plan. [14] [31] hermes requires claude max and purchased credits for claude sign-in. it spends those credits even if you haven’t touched your max allowance. [31]

rakazo and dusk bot both work with an existing chatgpt or claude plan. [22] [11] read your provider’s current terms before you [use an existing subscription](https://dusk.bot/use-your-ai-subscription) for recurring work.

## how do i move my openclaw agent without losing its routines?

**rakazo imports scheduled jobs paused. hermes archives the schedules for you to rebuild.** [5] [2] dusk bot reads the routine list on the computer running openclaw. write down the next run time and where the result should go before switching.

- **rakazo.** open settings, then general, then **import an agent**. choose openclaw and select the `~/.openclaw` folder or a backup of it in `.zip` or `.tar.gz` format. leave **include api keys** off unless you mean to move those too. [5]
- **dusk bot.** on the computer running openclaw, go to settings, general, **start import**. the importer leaves your openclaw folder alone. it skips logins, keys, sessions and chat transcripts.
- **hermes agent.** install the importer once per profile, then preview the move. the preview changes nothing. these commands leave your api keys behind. [2]

```
hermes plugins install agent-importers
hermes import-agent openclaw --dry-run
```

run `hermes import-agent openclaw` to review and confirm the move. hermes archives schedules in `archive/cron-config.json`. recreate each job with `hermes cron create`. [2]

if you use whatsapp, run `hermes whatsapp` to pair it again after the move. [2]

keep the old setup until the replacement delivers a report in the right chat at the right time. then decide whether to [uninstall openclaw](https://dusk.bot/guides/uninstall-openclaw).

see also: [openclaw vs dusk bot](https://dusk.bot/vs/openclaw)

**switch a monday report without sending it twice**

1. **before you move** note the time zone, destination and next monday’s run.
2. **try a private copy** keep the schedule off. compare the draft with last week’s report.
3. **switch the schedule** stop the old job first. watch for one report in the right chat.

## is nanoclaw safer than openclaw?

**nanoclaw gives you more isolation by default.** it runs each agent in a separate linux container. its author kept the codebase small enough to inspect. you’ll want to be comfortable with git and docker. [9]

openclaw can also isolate tools, but sandboxing is off by default. [32] read the [openclaw security guide](https://dusk.bot/guides/is-openclaw-safe) and compare your installed version with the affected versions in the project’s security advisories. [19]

a container can limit which files an agent sees. an agent you connect to your inbox can still read your mail. that applies to dusk bot too. if the job only needs the date on one invoice, give it a copy of that invoice.

## what can an imported dusk bot send without asking?

**an imported bot can send a message before you see it.** imported bots follow the same defaults as new ones. for a composio connection, here’s what that means. [23]

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

outlook’s **send draft**, **reply all** and **forward** skip the email card. the sending rule won’t stop a click on a website or a direct call with a pasted app token. keep the bot signed out of webmail if you need to approve every send.

![A bot’s Permissions screen in dusk bot with Ask for approval and Ask every time selected for sends through connected apps.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

a dusk bot set to ask before each send through a connected app. you choose this setting after import.

## how we checked

we compared prices, setup guides and import instructions from 28 to 30 december 2026. the dusk bot import details come from our app and its code. “none listed” means we found no openclaw importer in the linked material.

prices are in us dollars. the $0 prices for self-hosting cover the software. server and model costs depend on your setup.

## questions

### what’s the easiest openclaw alternative for a non-technical person?

try muse in whatsapp if you want a hosted assistant with a $0 plan. [4] [18] if you already pay for claude, open cowork on the web. for work on local files, keep claude desktop open. [15]

for a desktop app without a terminal, try dusk bot, hermes desktop or rakazo. [11] [24] running rakazo locally usually requires docker. some builds can skip it on apple silicon macs running macos 26 or later. [33]

### which openclaw alternatives are free and open source?

hermes agent and nanoclaw use the mit licence. [38] [9] rakazo uses apache 2.0. [33] all three let you run the software for $0. hosting and model use can cost extra. dusk bot is source-available under polyform noncommercial. personal use on your computer costs $0, and a work licence costs $12 a month. [25] [26]

### can i keep my telegram bot if i switch from openclaw?

yes. you can keep the same telegram or discord bot when you move to dusk bot. [34] the people you’ve already allowed can still talk to it. dusk bot doesn’t support whatsapp.

for whatsapp groups, you can keep openclaw. [7] hermes agent and nanoclaw also support groups. [35] [36] hermes ignores groups until you allow them in its settings. [35] rakazo supports direct messages only on whatsapp. [10] neither the cowork guide nor the grok bot faq lists telegram or whatsapp. [15] [17]

### can i use dusk bot from my phone when my laptop is closed?

yes, if you pair your phone with dusk cloud. if you pair it with your laptop, the laptop must stay awake with dusk bot open. [12] [13]

by default, a missed local routine runs once if it’s less than 12 hours late. reopen the app at 10 am and your 8 am report runs late. reopen it at 9 pm and the app skips it. [27]

get the iphone app from the app store or the android `.apk` from [our download page](https://dusk.bot/download). both send notifications. [13]

## sources

1. [hermes agent and nous portal plans](https://hermesagent.com/), checked 30 december 2026
2. [hermes: migrate from openclaw](https://hermesagent.com/docs/guides/migrate-from-openclaw), checked 30 december 2026
3. [rakazo pricing](https://rakazo.com/pricing), checked 30 december 2026
4. [muse plans, meta help centre](https://www.meta.com/help/subscriptions/1021145227643680/), checked 30 december 2026
5. [rakazo import](https://rakazo.com/docs/import-an-agent), checked 30 december 2026
6. [openclaw faq: what it is and who funds it](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
7. [openclaw chat channels](https://docs.openclaw.ai/channels), checked 28 december 2026
8. [openclaw](https://openclaw.ai/), checked 30 december 2026
9. [nanoclaw repository](https://github.com/nanocoai/nanoclaw), checked 30 december 2026
10. [rakazo chat apps](https://rakazo.com/docs/messaging-apps), checked 30 december 2026
11. [dusk bot: getting started](https://dusk.bot/docs/getting-started)
12. [dusk bot: dusk cloud](https://dusk.bot/docs/dusk-cloud)
13. [dusk bot: phone](https://dusk.bot/docs/phone)
14. [claude plans and prices](https://claude.com/pricing), checked 30 december 2026
15. [claude help: cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026
16. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 30 december 2026
17. [grok bot faq from xai](https://docs.x.ai/grok-bot/faq.md), checked 30 december 2026
18. [muse in the uk](https://about.fb.com/news/2026/11/introducing-muse-in-the-uk-a-personal-ai-agent-you-control/), checked 28 december 2026
19. [openclaw security advisories](https://github.com/openclaw/openclaw/security/advisories), checked 28 december 2026
20. [openclaw model sign-in](https://docs.openclaw.ai/concepts/oauth), checked 30 december 2026
21. [openclaw on claude billing](https://docs.openclaw.ai/providers/anthropic), checked 30 december 2026
22. [rakazo model subscriptions](https://rakazo.com/docs/model-subscriptions), checked 30 december 2026
23. [dusk bot: computer and permissions](https://dusk.bot/docs/computer)
24. [rakazo desktop app](https://rakazo.com/docs/desktop-app), checked 28 december 2026
25. [dusk bot: faq](https://dusk.bot/docs/faq)
26. [dusk bot account and billing](https://dusk.bot/docs/account-and-billing)
27. [dusk bot routines](https://dusk.bot/docs/routines)
28. [hostinger managed openclaw pricing and renewals](https://www.hostinger.com/managed-openclaw), checked 30 december 2026
29. [openai on using your chatgpt plan in other apps](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
30. [anthropic on third-party tools and usage credits](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 30 december 2026
31. [hermes agent model providers and subscription limits](https://hermesagent.com/docs/integrations/providers), checked 30 december 2026
32. [openclaw sandboxing defaults](https://docs.openclaw.ai/gateway/sandboxing), checked 30 december 2026
33. [rakazo desktop requirements and licence](https://github.com/elie222/rakazo), checked 30 december 2026
34. [dusk bot changelog for telegram and discord](https://dusk.bot/changelog)
35. [hermes agent on whatsapp groups](https://hermesagent.com/docs/user-guide/messaging/whatsapp), checked 30 december 2026
36. [nanoclaw on whatsapp chats and groups](https://docs.nanoclaw.dev/channels/whatsapp), checked 29 december 2026
37. [nanoclaw’s guide to moving scheduled jobs from openclaw](https://github.com/nanocoai/nanoclaw/blob/main/.claude/skills/migrate-from-openclaw/MIGRATE_CRONS.md), checked 30 december 2026
38. [hermes agent mit licence](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/LICENSE), checked 30 december 2026
39. [openclaw’s mit licence](https://github.com/openclaw/openclaw), checked 30 december 2026

## read next

- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)
- [**openclaw vs manus for a week of small jobs** your machine or a cloud computer on credits.](https://dusk.bot/vs/openclaw-vs-manus)
- [**openclaw vs n8n for automation** a fixed path or a judgement call.](https://dusk.bot/vs/openclaw-vs-n8n)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
