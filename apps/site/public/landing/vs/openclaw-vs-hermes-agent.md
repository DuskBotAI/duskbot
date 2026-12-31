---
title: "Hermes Agent vs OpenClaw: what they learn and what you pay"
description: "OpenClaw and Hermes Agent both learn skills. See how to control edits, what your AI plan covers and why $4.99 hosting can cost more up front than $20."
url: https://dusk.bot/vs/openclaw-vs-hermes-agent
---

# hermes agent vs openclaw: which should you run?

hermes agent and openclaw both write their own skills. [8] [19] we make dusk bot for people who want several bots on their computer using a chatgpt or claude plan. [20]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/openclaw-vs-hermes-agent#how-made)

choose openclaw if you want one gateway sending work and family chats to different agents. [6] it supports about 30 channels. [1] choose hermes to lock the instructions for a recurring job. [21] nous hosts hermes from $20 a month. [2]

## the short version

### pick openclaw if

- you want one gateway sending work and family chats to different agents. [6]
- you want imessage through your own mac. [22] hermes connects through a service called photon instead. [34]
- you have claude pro and can budget for extra usage. hermes won't accept that login. [11] [7]

### pick hermes agent if

- you want the agent to improve a weekly report, then leave the instructions alone once they're right. [21]
- you want nous research to look after the server. [2]
- you want to switch between your laptop, pc and hermes cloud in one phone app. [9]

see also: [openclaw vs nanoclaw](https://dusk.bot/vs/openclaw-vs-nanoclaw), [openclaw vs claude](https://dusk.bot/vs/openclaw-vs-claude)

## how do openclaw and hermes agent differ?

openclaw's gateway can route your work slack to one agent and your personal telegram to another. run `openclaw agents list --bindings` to see those assignments. [6] hermes can carry a conversation from one app to another. [8] both have desktop apps, schedules, sub-agents and local models. [14] [8]

|  | OpenClaw | Hermes Agent |
| --- | --- | --- |
| hosting by the maker [3] [2] | none. run it yourself or pay a [third-party host](https://dusk.bot/alternatives/openclaw-hosting) | nous portal plus includes model usage and one cloud agent with 4 gb ram and 25 gb disk for $20 a month |
| chat channels [1] [35] | about 30, including imessage, signal, microsoft teams, line and wechat | telegram, discord, slack, whatsapp, signal, email, imessage, microsoft teams, line and wechat, among others |
| phone apps [12] [13] | iphone (ios 26.2 or later) and android. both need a running gateway | iphone and android. connect to your computer or hermes cloud [9] |
| memory [26] [27] | long-term notes in `MEMORY.md`, daily notes in separate files | by default, 2,200 characters for notes and 1,375 for your profile |
| skills [14] [8] | write or install skills, or let skill workshop learn from corrections [19] | saves the steps of a difficult task and revises them as it works |
| chatgpt sign-in [10] [7] | yes, through codex | yes, through codex |
| claude sign-in [11] [7] | can reuse your claude cli login. anthropic may charge extra | max with purchased usage credits only. the plan allowance stays untouched |
| imports [15] [5] | hermes agent, claude and codex | openclaw, with a preview before you confirm |

see also: [grok bot vs hermes](https://dusk.bot/vs/grok-bot-vs-hermes-agent), [self-improving agents](https://dusk.bot/guides/self-improving-ai-agent)

## can openclaw learn from mistakes like hermes agent?

**yes. both agents can turn a correction into instructions for the next job.** [19] [8]

say a client pays a february invoice in march. memory can hold that fact. a skill tells the agent to group payments by the day the money arrived, even on next month's report.

**openclaw** applies changes by default and gives you an undo button. to review background changes first, choose **propose** under **plugins → skill workshop**. review the drafts there or type `/learn drafts` in chat. the chat command won't work in a sandboxed session. [19] [33]

**hermes** also edits skills by default. some reddit users reported losing their own edits. [16] type `/skills approval on` to review each change. to protect a particular skill, run `hermes curator lock <skill>` with its name. hermes can still use it, but can't rewrite it. [21]

## which costs less to run?

**the software costs $0 either way.** you pay for any server you rent and for model usage outside your plan. [3] [8]

if you need hosting for three months, hermes cloud costs less up front than hostinger's $4.99 openclaw offer. nous bills monthly. hostinger collects two years at checkout. [2] [23]

here's what you'd pay at 28 december 2026 prices, before extra ai charges.

```
hermes cloud, 3 months     3 × $20   =  $60.00
hermes cloud, 6 months     6 × $20   = $120.00
openclaw on hostinger     24 × $4.99 = $119.76
```

by month six you've paid about the same. you still have 18 months of hosting left with hostinger. it renews at $9.99 a month. [23]

## will my chatgpt or claude plan cover it?

**both can use an eligible chatgpt plan. don't count on claude pro covering either.** [24] [25]

on **chatgpt go, plus, pro or business**, both apps draw on your existing allowance. to limit each app's share, open **settings → usage → app limits** in chatgpt. pick a weekly percentage beside the app and save. [24]

**claude pro** can work through openclaw's local claude login. anthropic may charge usage credits for third-party requests. [11] [25] hermes rejects pro sign-in. even on **claude max**, hermes spends only extra credits you buy. [7]

both agents accept an api key for separate, per-token billing. [10] [7] check your provider's [current terms](https://dusk.bot/guides/apps-that-use-your-ai-subscription) before you connect.

see also: [hermes agent alternatives](https://dusk.bot/alternatives/hermes-agent)

## can i switch without losing my scheduled jobs?

**you'll need to recreate the schedules in either direction.** both importers archive the old jobs. [4] [5]

**from openclaw to hermes**, install the importer once per profile. then preview the move. [5]

```
hermes plugins install agent-importers
hermes import-agent openclaw --dry-run
```

run `hermes import-agent openclaw` to copy your persona, memory and skills. the command skips api keys unless you add the `--migrate-secrets` flag. if you accept the import during `hermes setup`, it adds that flag automatically. [5]

**from hermes to openclaw**, stop the openclaw gateway first. the command won't start while it runs. [15] then preview the move. [4]

```
openclaw migrate hermes --dry-run
```

the `openclaw migrate` command asks about copying credentials. the default answer is yes. [15] choose no if you plan to keep using the same login in hermes. [4]

test the replacement once. turn off the old schedule before you enable the new one.

## is hermes agent safer than openclaw?

**the advisory counts can't tell you which is safer.** on 28 december 2026, github listed 723 openclaw advisories, including 14 critical ones. all but one listed a patched version. [17] hermes had 4 published advisories. [18]

[openclaw](https://dusk.bot/guides/is-openclaw-safe) leaves sandboxing off by default. turn it on to limit which files an agent's tools can reach. [28]

in a shared hermes chat, anyone you've admitted can approve a command by default. use `approvals.approvers` to restrict who can say yes. [29]

keep either app up to date, read skills before installing them and keep the gateway off the public internet.

## what if i want several bots with separate jobs?

**openclaw can already run several separate agents behind one gateway, each on its own model.** [6] dusk bot does the same with bots you make in a desktop app. they can work together in a group chat.

it can bring in bots from both openclaw and hermes agent. personal use on your computer costs $0. [32]

stay with openclaw or hermes if you need whatsapp or open-source software. dusk bot has no whatsapp, and its code is source-available. [32]

## can i bring my telegram or discord bot into dusk bot?

**yes. the same people can keep talking to the same telegram or discord bot.**

in [dusk bot](https://dusk.bot/alternatives/openclaw), open **settings → general → start import** on the computer running openclaw or hermes. the import reads the bot's setup, memory, skills and routine list. it skips logins, keys and chat history. the original files stay put.

a new or imported bot starts on **Full access**. in connected apps, emails wait for your yes. messages, comments and posts can go out without asking, up to 25 a day.

set **Sending on your behalf** to **Ask every time** to review each message sent through a connected app. this doesn't cover a send button the bot clicks on a web page.

## how we checked

we compared both projects' docs, prices and github advisories on 28 december 2026. the examples from reddit come from kilo's review. [16] we didn't benchmark the agents or measure what the same job would cost in model usage.

## questions

### can i run openclaw and hermes agent together?

yes. they use separate folders. some people use openclaw to plan a job and hermes to carry it out. [16] if you import an openai login into openclaw, sign in again in one app before running both. [4]

### can i run openclaw or hermes from my phone with my laptop off?

yes, if the agent runs elsewhere. openclaw's iphone and android apps need a live gateway on another machine. [12] [13] hermes mobile can reach an agent on hermes cloud even when your laptop is off. [9]

### what happens when an agent's memory fills up?

openclaw keeps the full `MEMORY.md` file on disk. if it's too long, the agent sees a shorter copy when a chat starts. [26] hermes rejects a note that won't fit. the agent can shorten or remove older entries and try again. [27]

### are openclaw, hermes agent and dusk bot all open source?

openclaw and hermes agent are open source under the mit licence. [30] [8] dusk bot is source-available. personal use on your computer costs $0. work use needs a licence. [32] bots on your computer stop when it sleeps. [31]

## sources

1. [openclaw chat channels](https://docs.openclaw.ai/channels), checked 28 december 2026
2. [hermes agent and nous portal plans](https://hermesagent.com/), checked 28 december 2026
3. [openclaw faq: what it is and who funds it](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
4. [openclaw: migrating from hermes](https://docs.openclaw.ai/install/migrating-hermes), checked 28 december 2026
5. [hermes: migrate from openclaw](https://hermesagent.com/docs/guides/migrate-from-openclaw), checked 28 december 2026
6. [openclaw multi-agent routing](https://docs.openclaw.ai/concepts/multi-agent), checked 28 december 2026
7. [hermes model providers](https://hermesagent.com/docs/integrations/providers), checked 28 december 2026
8. [hermes agent repository](https://github.com/NousResearch/hermes-agent), checked 28 december 2026
9. [hermes mobile](https://hermesagent.com/mobile), checked 28 december 2026
10. [openclaw model sign-in](https://docs.openclaw.ai/concepts/oauth), checked 28 december 2026
11. [openclaw on claude billing](https://docs.openclaw.ai/providers/anthropic), checked 28 december 2026
12. [openclaw iphone app](https://docs.openclaw.ai/platforms/ios), checked 28 december 2026
13. [openclaw android app](https://docs.openclaw.ai/platforms/android), checked 28 december 2026
14. [openclaw](https://openclaw.ai/), checked 28 december 2026
15. [openclaw migrate command](https://docs.openclaw.ai/cli/migrate), checked 28 december 2026
16. [kilo: what reddit says about both](https://kilo.ai/openclaw/vs-hermes), checked 28 december 2026
17. [openclaw security advisories](https://github.com/openclaw/openclaw/security/advisories), checked 28 december 2026
18. [hermes security advisories](https://github.com/NousResearch/hermes-agent/security/advisories), checked 28 december 2026
19. [openclaw self-learning](https://docs.openclaw.ai/tools/self-learning), checked 28 december 2026
20. [dusk bot getting started](https://dusk.bot/docs/getting-started)
21. [hermes skills, approvals and locks](https://hermesagent.com/docs/user-guide/features/skills), checked 28 december 2026
22. [openclaw imessage setup](https://docs.openclaw.ai/channels/imessage), checked 28 december 2026
23. [hostinger openclaw pricing and renewals](https://www.hostinger.com/managed-openclaw), checked 28 december 2026
24. [openai sign in with chatgpt and app limits](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
25. [anthropic sign-in and third-party usage credits](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 28 december 2026
26. [openclaw memory](https://docs.openclaw.ai/concepts/memory), checked 28 december 2026
27. [hermes persistent memory](https://hermesagent.com/docs/user-guide/features/memory), checked 28 december 2026
28. [openclaw sandboxing](https://docs.openclaw.ai/gateway/sandboxing), checked 28 december 2026
29. [hermes command approvals in shared chats](https://hermesagent.com/docs/user-guide/security), checked 28 december 2026
30. [openclaw repository and licence](https://github.com/openclaw/openclaw), checked 28 december 2026
31. [dusk bot routines](https://dusk.bot/docs/routines)
32. [dusk bot licence and personal use](https://dusk.bot/docs/faq)
33. [openclaw skill workshop and draft review](https://docs.openclaw.ai/tools/skill-workshop), checked 28 december 2026
34. [Hermes Agent: iMessage through Photon](https://hermesagent.com/docs/user-guide/messaging/photon), checked 28 december 2026
35. [Hermes Agent: messaging channels](https://hermesagent.com/docs/user-guide/messaging), checked 28 december 2026

## read next

- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)
- [**openclaw vs manus for a week of small jobs** your machine or a cloud computer on credits.](https://dusk.bot/vs/openclaw-vs-manus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
