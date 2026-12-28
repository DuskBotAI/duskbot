---
title: "OpenClaw vs dusk bot for personal use and work"
description: "Compare OpenClaw and dusk bot for personal use and work. See what a licence costs, which chats agents can read and what happens to a missed 9 am report."
url: https://dusk.bot/vs/openclaw
---

# should i use openclaw or dusk bot?

choose dusk bot if you want several bots in one desktop app, each with its own permissions. [6] [7] we make it. personal use on your computer costs $0.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/openclaw#how-made)

a work licence costs $12 a month. [13] openclaw is the better pick for whatsapp or signal. [3] its mit licence costs $0 even at work. [16] your ai provider bills you separately for paid usage. [13] [15]

## the short version

### pick openclaw if

- you want to route family and client messages to different agents on the same whatsapp number. [1]
- you want to change the code and use it in a commercial product. the mit licence allows that. [16]

### pick dusk bot if

- you want your bots to hand work to each other in a group chat. each keeps its own model and permissions. [20]
- you want to leave your laptop off without maintaining a server. dusk cloud plus includes daily backups for $20 a month. [12]

## what’s the difference between openclaw and dusk bot?

openclaw runs a program called the gateway. it uses rules called bindings to route incoming chats to agents. [1] in dusk bot, you can message a bot directly or bring several into one conversation. [6] [20]

|  | dusk bot | OpenClaw |
| --- | --- | --- |
| licence [14] [16] | source-available under polyform noncommercial. work needs a paid licence | open source under mit, including for commercial use |
| desktop app [5] [17] | macos 12 or later, 64-bit windows 10 or 11, ubuntu 24.04 (beta) | macos 26.2 or later, windows 10 20h2 or later, windows 11, linux x64 |
| where you can chat [18] [3] | desktop, phone, telegram, discord, sms via twilio and email. no whatsapp or signal | whatsapp, signal, slack, telegram and discord, among others |
| phone apps [8] [17] | iphone from the app store. android as an [apk download](https://dusk.bot/download). both alert you to replies and approvals | iphone and android from the app store and google play. both need a running gateway |
| what each bot keeps [6] [1] | its job, chats, memory and choice of ai | its own workspace, sign-in profiles and sessions |
| limiting access [7] [22] | turn off an app for a bot, allow reading only, allow edits or choose specific actions | choose tools for each agent and turn on sandboxing to limit file access |
| recurring jobs [9] [4] | ask in chat. the bot’s side panel lists routines and recent runs | automations can send results to a chat channel or a webhook |
| who runs the computer [12] [15] | run it on your computer or server, or let us manage it on dusk cloud | you or a [third-party host](https://dusk.bot/alternatives/openclaw-hosting). openclaw offers no hosting plan |

see also: [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent)

## what happens if my laptop sleeps through a 9 am report?

**neither app can run the report on a sleeping laptop.** [9] [23]

**dusk bot** runs the job once if it’s less than 12 hours late. reopen the app at 8 pm and it runs. return at 10 pm and it skips that morning’s report. [9]

**openclaw** reschedules overdue agent jobs when the gateway restarts. [24] to skip missed recurring jobs, set `cron.skipMissedJobs` to `true` in the gateway configuration. one-time reminders still run. [30]

to see what ran, use `openclaw cron list` to find the job id, then `openclaw cron runs <job-id>` for its history. [4]

for a report that’s ready [before you open your laptop](https://dusk.bot/agents-when-laptop-closed), run either app on a server. [23] on dusk cloud, a routine can read a copy of a folder you share. that copy is read-only and updates only while your laptop is on. [12]

see also: [lindy ai vs openclaw](https://dusk.bot/vs/lindy)

## how much does it cost to self-host for work?

**for one person, openclaw adds $0 to your monthly server bill. dusk bot adds $12 for a work licence.** [16] [19] both figures exclude paid ai usage. [15] [13]

to [host dusk bot yourself](https://dusk.bot/docs/your-own-server), you need ubuntu 22.04 or 24.04 and at least 2 gb of memory. you handle updates and restarts. [26] dusk cloud pro costs $50 a month and includes the work licence. [12]

```
dusk cloud pro per month     $50
minus the work licence      −$12
hosting alone                $38
```

a server under $38 a month makes self-hosting cheaper than the monthly pro plan.

## can openclaw agents read each other’s chats?

**yes, agents on the same openclaw gateway can read each other’s sessions by default.** for strict separation, openclaw recommends separate gateways. [1]

a workspace alone doesn’t keep an agent inside that folder. openclaw leaves sandboxing off by default. run `openclaw sandbox explain` to see which folders and tools the sandbox allows. [1] [22]

in dusk bot, use separate bots for home and work. different threads with the same bot share its job and memory. [6] keep client details out of **settings → about me**. every bot sees what you put there. [21]

## what can i bring over from openclaw?

**you can keep the same telegram or discord bot.** anyone you’ve already let in can still talk to it. [18]

on the computer running openclaw, go to **settings → general → start import** in dusk bot. choose **openclaw** under **bring in from other apps**.

the importer reads the configuration, persona, memory, skills and routine list. it skips logins, keys, sessions and chat transcripts. your openclaw folder stays unchanged.

turn off the old schedule before you start its replacement. try this request with a folder of sample notes first.

“every weekday at 9 am, read this folder. list the decisions that still need my answer. reply here and leave the files unchanged.”

the card shows the next runs. you can edit, pause or undo the schedule there. in the bot’s side panel, pick the routine and choose **run now**. compare the list with the notes before you give the bot more access. [9]

## will dusk bot ask before changing a meeting or sending a message?

**a bot with calendar write access can move a meeting without asking by default.** choose **Ask for approval** to review app edits, commands and file changes. [11] if the bot only prepares a brief, give it read-only calendar access. dusk bot blocks changes before they reach the app. [7]

a new or imported bot starts on **Full access**. in connected apps, emails wait for your yes by default. messages, comments and posts can go out without asking, up to 25 a day. [7] [11]

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. if you choose **Allow a daily amount** instead, that allowance includes emails. neither setting stops a bot from clicking **send** or **post** on a web page. [7]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the owner of this bot chose to review edits and sends through connected apps. new and imported bots start on full access.

## how we checked

on 28 december 2026 we compared openclaw’s guides and github advisories with dusk bot’s docs and prices. the import and approval details come from dusk bot’s code. we didn’t run matching jobs, measure reliability or test either product for security flaws.

## questions

### do i need docker or a terminal to install openclaw?

no. the [desktop installers](https://dusk.bot/alternatives/openclaw) for mac, windows and linux handle setup. [17] the terminal route needs node.js 24 (from 24.16) or 26 (from 26.1). [2] the installer can add node.js for you. [17]

### can i use my chatgpt or claude subscription without an api key?

yes, with an eligible plan. dusk bot runs the provider’s own app, codex or claude code. [5] [26] openclaw supports chatgpt sign-in and can reuse your claude code login on the same computer. [25]

as of 28 december 2026, openai counts app use against your existing chatgpt allowance. [27] anthropic may charge usage credits for third-party requests, including some from openclaw. [28] [29] check your [provider’s current terms](https://dusk.bot/guides/apps-that-use-your-ai-subscription) before scheduling work.

### is dusk bot safer than openclaw?

the number of published flaws can’t tell you which is safer. on 28 december 2026, github listed 723 openclaw advisories, including 14 critical ones. most list a patched version, but one high-severity advisory for openclaw 2026.2.22 and earlier lists none. [10] [31]

use the [openclaw safety guide](https://dusk.bot/guides/is-openclaw-safe) to find your version. look for advisories that affect it and the features you use.

### can i use either from my phone with my computer off?

yes, if the bots run elsewhere. openclaw’s phone apps need a gateway running on another machine. [17] pair the dusk bot app with dusk cloud to use it with your computer off. if you pair it with your computer, that computer must stay awake with dusk bot open. [8] [12]

## sources

1. [openclaw: multi-agent routing](https://docs.openclaw.ai/concepts/multi-agent), checked 28 december 2026
2. [openclaw: getting started](https://docs.openclaw.ai/start/getting-started), checked 28 december 2026
3. [openclaw homepage](https://openclaw.ai/), checked 28 december 2026
4. [openclaw: automation scheduler](https://docs.openclaw.ai/automation/cron-jobs), checked 28 december 2026
5. [dusk bot desktop platforms and ai sign-in](https://dusk.bot/docs/getting-started)
6. [dusk bot: separate bots](https://dusk.bot/docs/bots)
7. [dusk bot: app access and sending](https://dusk.bot/docs/files-and-apps)
8. [dusk bot: phone pairing](https://dusk.bot/docs/phone)
9. [dusk bot: schedule and missed runs](https://dusk.bot/docs/routines)
10. [openclaw: published security advisories](https://github.com/openclaw/openclaw/security/advisories), checked 28 december 2026
11. [dusk bot: approval levels](https://dusk.bot/docs/computer)
12. [dusk bot: hosted and own computers](https://dusk.bot/docs/dusk-cloud)
13. [dusk bot licences and separate ai billing](https://dusk.bot/docs/account-and-billing)
14. [dusk bot: license and work use](https://dusk.bot/docs/faq)
15. [openclaw hosting and software costs](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
16. [openclaw’s mit licence](https://github.com/openclaw/openclaw/blob/main/LICENSE), checked 28 december 2026
17. [openclaw desktop installers and phone apps](https://openclaw.ai/install), checked 28 december 2026
18. [dusk bot messaging updates](https://dusk.bot/changelog)
19. [dusk bot licences and cloud prices](https://dusk.bot/pricing)
20. [dusk bot group chats](https://dusk.bot/docs/group-chats)
21. [dusk bot memory and about me](https://dusk.bot/docs/memory)
22. [openclaw sandbox settings](https://docs.openclaw.ai/gateway/sandboxing), checked 28 december 2026
23. [openclaw on laptops and servers](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
24. [openclaw missed jobs after a restart](https://docs.openclaw.ai/automation/cron-jobs/how-it-works), checked 28 december 2026
25. [openclaw model sign-in](https://docs.openclaw.ai/concepts/oauth), checked 28 december 2026
26. [dusk bot on your own server](https://dusk.bot/docs/your-own-server)
27. [openai on chatgpt plan limits in other apps](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
28. [openclaw on claude billing](https://docs.openclaw.ai/providers/anthropic), checked 28 december 2026
29. [anthropic on third-party tools and usage credits](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 28 december 2026
30. [openclaw scheduling settings for missed runs](https://docs.openclaw.ai/automation/cron-jobs/managing-jobs), checked 28 december 2026
31. [openclaw advisory with no patched version listed](https://github.com/openclaw/openclaw/security/advisories/GHSA-7xr2-q9vf-x4r5), checked 28 december 2026

## read next

- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
