---
title: "3 Hermes Agent alternatives that import your setup"
description: "Compare dusk bot, OpenClaw and Rakazo. See what happens to your saved memory, scheduled jobs and Telegram bot, and what $20 a month covers."
url: https://dusk.bot/alternatives/hermes-agent
---

# which hermes agent alternative can import my setup?

dusk bot, which we make, can import your hermes setup and keep the same telegram or discord bot. [28] personal use on your computer costs $0. [9]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/alternatives/hermes-agent#how-made)

for whatsapp groups or signal, openclaw is the closest open-source alternative. [16] [21] if you have a backup of your hermes folder, rakazo can import it. [17] its $20 monthly plan includes hosting and ai usage. [18]

## the short version

### pick hermes agent if

- you only want to stop running a server. nous portal plus hosts hermes for $20 a month, including ai usage. [1]
- you want your agent to remember how it solved a problem and write its own skills for next time. [1]

### pick an alternative if

- you want several bots in one chat. in **dusk bot**, each keeps its own job, memory and permissions. bots hand work to each other by @mention. [15] [8]
- you want to choose which skills to bring over. **openclaw** and **rakazo** both let you pick them individually. [19] [17]

see also: [hermes kanban](https://dusk.bot/guides/hermes-agent-kanban), [openclaw vs nanoclaw](https://dusk.bot/vs/openclaw-vs-nanoclaw), [hermes plugins](https://dusk.bot/guides/hermes-agent-plugins)

## what moves over from hermes agent?

all three alternatives can read your saved memory and skills. if you depend on a monday report, look at the schedule first.

|  | dusk bot | OpenClaw | Rakazo |
| --- | --- | --- | --- |
| scheduled jobs [10] [19] [17] | reads the routine list. confirm the next run on the schedule card | archives the `cron/` folder. recreate the jobs you still need | imports jobs as paused routines. turn them on when you're ready |
| import from [19] [17] | hermes on the same computer | the active hermes profile or a folder you choose | the hermes folder or a `.zip` or `.tar.gz` backup |
| instructions [19] [17] | reads the bot's configuration and persona | copies `SOUL.md` and `AGENTS.md` into the workspace | lets you choose which instructions to keep |
| memory [19] [17] | reads saved memory and skips chat transcripts | adds `MEMORY.md` and `USER.md` to workspace memory. archives sessions | saves notes for the new bot or shares them across bots, as you choose |
| skills [19] [17] | reads the bot's skill files | keeps skills with a `SKILL.md` file, including which ones you disabled | adds skills to a common library. skills with code or files start unticked |
| keys and sign-ins [19] [17] | copies telegram and discord bot tokens. skips other logins, keys and sessions | asks before copying supported keys or openai sign-ins. the terminal prompt defaults to yes | reads keys only if you select **include api keys** |

## how can i see what openclaw or rakazo will import?

**use openclaw's preview command or rakazo's import screen.** [19] [17]

on the computer with your hermes files, run `openclaw gateway stop` first. this command then lists what **openclaw** would copy or skip. it flags conflicts without changing any files. [19]

```
openclaw migrate hermes --dry-run
```

openclaw can copy model settings and custom server addresses. you'll need to pair your chat apps again and recreate scheduled jobs. [19]

openclaw warns against using the same imported openai sign-in in both apps. to leave out api keys and openai sign-ins, run this after reviewing the preview. openclaw still copies mcp tokens and sessions into its migration report, so keep that private. [19]

```
openclaw migrate hermes --no-auth-credentials
```

in **rakazo**, go to **settings**, then **general** and **import an agent**. select **hermes** and choose its folder or backup. untick any skills you don't want other bots to use. [17]

## can i keep my telegram or discord bot when i switch to dusk bot?

**yes. the people you already allowed can still talk to the same bot.** the import leaves your hermes folder untouched. turn telegram or discord off in hermes after the move. otherwise both apps answer and each gets only some of the messages.

1. on the computer running hermes, open dusk bot's **settings**. choose **general**, then **start import**.
2. pick **hermes agent** in **bring in from other apps**. connect your model. [3]
3. for a trial run, give the bot read-only access to the app it needs. [12]

new and imported bots start on **Full access**. without a sending rule, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, up to 25 a day. [14]

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. this won't stop a bot from clicking send or post on a web page.

![A dusk bot’s permissions panel with Ask for approval selected and Ask every time set for sends through connected apps.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

here the bot asks before editing files and before sending anything through a connected app. you choose both settings.

## which hermes agent alternative works in whatsapp groups?

**openclaw works in whatsapp groups.** by default, an allowed sender must mention the agent to get a reply. [21] rakazo supports direct messages only on whatsapp. [22] dusk bot doesn't support whatsapp or signal.

[hermes and openclaw](https://dusk.bot/vs/openclaw-vs-hermes-agent) both work in whatsapp, signal, telegram, discord and slack. [1] [16] hermes also answers by email. [4] compare [other assistants you can text](https://dusk.bot/alternatives/ai-assistant-you-text).

## how do i switch a routine without sending the same report twice?

**let hermes send the team report while you try the new routine in private.** if that report goes out through telegram or discord, compare before you import the bot. hermes takes schedules in plain words and runs them through its gateway. [34]

for a github report, send this to your dusk bot.

“every weekday at 8 am, list the github issues opened since the last report. include a link and a one-line summary for each. reply here only.”

the card shows the next runs, with **edit**, **pause** and **undo**. the bot's side panel has **run now** and recent results. [10]

compare the links for a week. if both lists cover the same issues, turn off the hermes job before sending the new report to the team.

## can i use my chatgpt or claude plan?

**hermes accepts chatgpt sign-in. its claude sign-in requires max and purchased extra usage credits.** [2] [24]

hermes spends those credits even if you haven't used any of your max allowance. claude pro doesn't qualify. you can pay by usage with an anthropic api key instead. [24] rakazo lists both pro and max for claude sign-in. [33]

as of 28 december 2026, openai lists hermes and openclaw for eligible chatgpt go, plus, pro and business accounts. both use your existing allowance. dusk bot isn't on that list. [23]

- **hermes.** run `hermes model` and choose **chatgpt or codex subscription**. you can also use nous portal, an api provider, a custom model server or a local model. [2]
- **dusk bot.** you sign in to the provider's own command-line app, such as codex or claude code, on the bot's machine. [11] you can also use an api key, ollama or lm studio. [3]

anthropic allows you to sign in to unmodified claude code with your own plan. [26] check your provider's current terms before scheduling work.

## what does $20 a month buy if i close my laptop?

**$20 a month covers hosting with nous, rakazo or dusk.** if you already pay for ai, compare what each plan includes.

| $20 monthly plan | computer | ai usage |
| --- | --- | --- |
| nous portal plus | hosted hermes agent with 4 gb of memory and 25 gb of disk space | included [1] |
| rakazo standard | a computer for 150 hours a month. idle time doesn't count | $20 of credits, shared by ai and the computer [18] |
| dusk cloud plus | 2 vcpu, 4 gb of memory, 20 gb of disk space and daily backups [6] | free models included. your provider bills you for any paid plan [5] [9] |

if you'd keep claude pro anyway, dusk cloud plus adds $20 a month. [6] if you're buying pro to run claude code, count both subscriptions. [25]

```
personal use, billed monthly
dusk cloud plus   $20
claude pro      + $20
total             $40
```

if a late report is fine, you may not need hosting. on your computer, dusk bot runs a missed routine once if you return less than 12 hours late. it skips older runs. [10]

your own server can also [run jobs with your laptop closed](https://dusk.bot/agents-when-laptop-closed). you maintain it and bring your own ai. [11]

## how we checked

we compared the makers' import guides, licences and monthly prices in us dollars on 28 december 2026. the dusk bot import and sending details come from our code at version 0.2.50.

we didn't run identical jobs, measure minimum hardware requirements or test how well each app isolates tasks.

## questions

### is hermes agent free?

yes. nous research publishes hermes agent under the mit licence. you can run it on your computer or server and change the code for work. you still need a model provider. [4]

as of 28 december 2026, nous portal's $0 tier limits you to free models unless you buy pay-as-you-go credits. only the paid plans include a cloud agent. plus costs $20 a month, super $100 and ultra $200. [1]

### which hermes agent alternatives are open source?

openclaw uses the same mit licence as hermes agent. [29] rakazo uses apache 2.0. [30] both cost $0 to run on your hardware, before model costs. [18] [20] openclaw has no hosting plan of its own. [20] compare [openclaw alternatives](https://dusk.bot/alternatives/openclaw) for hosted options.

dusk bot is source-available under polyform noncommercial. you can change and share it for noncommercial use if you include the licence and required notice. [32] a work licence costs $12 a month. [9]

### do i need to switch to get a desktop or phone app?

no. hermes desktop runs on macos 12 or later and windows 10 or 11. on linux, install it through the terminal. [31] hermes also has iphone and android apps. [1]

dusk bot runs on macos 12 or later, 64-bit windows 10 or 11 and ubuntu 24.04 in beta. [3] get the iphone app from the app store or the android `.apk` from [our download page](https://dusk.bot/download). both notify you of replies and questions. [7]

if you pair your phone with your computer, leave it awake with dusk bot open. pair with dusk cloud to use it with your computer off. [7]

### when should i stay with hermes agent?

keep hermes if you rely on isolated subagents. each has its own conversation and terminal. in hermes desktop, open **settings**, then **model** and **subagents** to choose a provider and model. [34] [27]

hermes also supports command approval, direct message pairing and container isolation. [4] the homepage lists five sandbox options. [1] read the security advisories before you give an agent access to your computer. [13]

## sources

1. [hermes agent homepage and nous portal tiers](https://hermesagent.com/), checked 28 december 2026
2. [hermes agent model connections](https://hermes-agent.nousresearch.com/docs/integrations/providers), checked 28 december 2026
3. [dusk getting started](https://dusk.bot/docs/getting-started)
4. [hermes readme and mit licence](https://github.com/NousResearch/hermes-agent), checked 28 december 2026
5. [dusk bot faq and included models](https://dusk.bot/docs/faq)
6. [dusk cloud machine and plans](https://dusk.bot/docs/dusk-cloud)
7. [dusk bot phone apps and notifications](https://dusk.bot/docs/phone)
8. [dusk group chats](https://dusk.bot/docs/group-chats)
9. [dusk bot billing and work licences](https://dusk.bot/docs/account-and-billing)
10. [dusk routines](https://dusk.bot/docs/routines)
11. [dusk ai apps on your server](https://dusk.bot/docs/your-own-server)
12. [dusk connected-app permissions](https://dusk.bot/docs/files-and-apps)
13. [hermes agent security advisories](https://github.com/NousResearch/hermes-agent/security/advisories), checked 28 december 2026
14. [dusk computer and approvals](https://dusk.bot/docs/computer)
15. [dusk bots](https://dusk.bot/docs/bots)
16. [openclaw homepage](https://openclaw.ai/), checked 28 december 2026
17. [rakazo import options and review](https://rakazo.com/docs/import-an-agent), checked 28 december 2026
18. [rakazo plans and computer time](https://rakazo.com/pricing), checked 29 december 2026
19. [openclaw migration commands and hermes import details](https://docs.openclaw.ai/cli/migrate), checked 28 december 2026
20. [openclaw hosting and funding](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
21. [openclaw in whatsapp groups](https://docs.openclaw.ai/channels/whatsapp), checked 28 december 2026
22. [rakazo support for chat apps](https://rakazo.com/docs/messaging-apps), checked 28 december 2026
23. [openai on chatgpt plan usage in other apps](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
24. [hermes agent on claude sign-in and extra usage](https://hermesagent.com/docs/integrations/providers), checked 28 december 2026
25. [claude plans and prices](https://claude.com/pricing), checked 28 december 2026
26. [anthropic on signing in to claude code](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
27. [hermes desktop subagent settings](https://hermesagent.com/docs/user-guide/desktop), checked 28 december 2026
28. [dusk bot changelog for telegram and discord](https://dusk.bot/changelog)
29. [openclaw mit licence](https://github.com/openclaw/openclaw), checked 28 december 2026
30. [rakazo apache licence](https://github.com/elie222/rakazo), checked 28 december 2026
31. [hermes desktop system requirements](https://hermesagent.com/desktop), checked 28 december 2026
32. [dusk bot licence and notice](https://dusk.bot/license)
33. [rakazo model subscriptions](https://rakazo.com/docs/model-subscriptions), checked 28 december 2026
34. [hermes agent scheduling and subagents](https://hermes-agent.nousresearch.com/), checked 28 december 2026

## read next

- [**which self-hosted ai agent should i run?** can a $12 server run the model too?](https://dusk.bot/guides/self-hosted-ai-agent)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**can i use my chatgpt subscription with openclaw?** which login uses your plan and what costs extra.](https://dusk.bot/guides/apps-that-use-your-ai-subscription)
- [**what’s the best model for hermes agent?** side jobs go on the bill too.](https://dusk.bot/guides/best-model-for-hermes-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
