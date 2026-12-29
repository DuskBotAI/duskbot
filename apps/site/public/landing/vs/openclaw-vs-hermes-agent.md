---
title: "Hermes Agent vs OpenClaw for chat, scheduled jobs and cost"
description: "Compare Hermes Agent and OpenClaw on ChatGPT and Claude billing, phone access and hosting costs. See which skills, sign-ins and schedules survive a move."
url: https://dusk.bot/vs/openclaw-vs-hermes-agent
---

# hermes agent vs openclaw: which should you run?

choose openclaw to route work and family messages to different agents on the same gateway. [6]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/vs/openclaw-vs-hermes-agent#how-made)

choose hermes agent to pass a job from writer to reviewer on a kanban board, or to lock a skill once it works. [41] [21] both cost $0 to run on your own hardware before model charges. [3] [8] both can use chatgpt, with limits. [24] [38]

## the short version

### pick openclaw if

- you want work slack and personal telegram messages to reach different agents. [6]
- you already use messages on a mac and want to connect it through `imsg`. [22]
- you have a claude code login on the gateway computer and can budget for extra usage. [11] [25]

### pick hermes agent if

- you want a [weekly report](https://dusk.bot/guides/hermes-agent-use-cases) to follow a skill the agent can read but can't edit. [21]
- you want nous research to look after the server. [36]
- you want to switch between your laptop, pc and hermes cloud in one phone app. [9]

see also: [openclaw vs claude](https://dusk.bot/vs/openclaw-vs-claude)

## how do openclaw and hermes agent differ?

**both can answer you on telegram while your laptop sleeps.** both need another computer to run on. [23] [36] both have desktop apps and can schedule jobs. [14] [8] both can also use local models. [30] [7] here’s where they differ as of 30 december 2026.

|  | OpenClaw | Hermes Agent |
| --- | --- | --- |
| self-hosting [3] [8] | $0 for the software. bring a model and a machine | $0 for the software. bring a model and a machine |
| hosting [3] [2] | no hosting from the maker. [hostinger](https://dusk.bot/alternatives/openclaw-hosting) charges $119.76 for the first 24 months [23] | nous portal plus costs $20 monthly with ai usage, up to 4 gb of ram and 25 gb of storage. credit billing is also available [36] |
| chat channels [1] [35] | about 30, including [telegram](https://dusk.bot/guides/openclaw-telegram), signal, microsoft teams, line and wechat | telegram, discord, slack, whatsapp, signal, email, microsoft teams, line and wechat, among others |
| imessage [22] [37] [34] | use a mac signed in to messages | bluebubbles on a mac or photon without a mac relay |
| phone apps [12] [13] | iphone (ios 26.2 or later) and android. both need a running gateway | [hermes mobile](https://dusk.bot/guides/hermes-agent-mobile) for iphone (ios 26 or later) and android (9 or later). use your computer or hermes cloud [42] |
| memory [26] [27] | long-term notes in `MEMORY.md`, daily notes in separate files | by default, 2,200 characters for notes and 1,375 for your profile |
| skills [14] [8] | write or install skills, or let skill workshop learn from corrections [19] | saves the steps of a difficult task and revises them as it works |
| sub-agents [45] [8] | check a helper’s progress under **panels → subagents** or with `/subagents list` | choose a separate provider, model and limits for helpers in **settings → model → subagents** |
| chatgpt sign-in [38] [24] | codex login uses your codex allowance. **Sign in with ChatGPT** can use plan limits or credits | openai lists hermes for plan usage. hermes also supports codex login [7] |
| claude sign-in [11] [7] | can reuse a local claude code login. anthropic may charge usage credits [25] | max with purchased usage credits only. the plan allowance stays untouched |
| imports [15] [5] | hermes agent, claude and codex. rebuild archived hermes schedules [4] | openclaw, with a preview. rebuild archived openclaw schedules |
| command approvals [39] [29] | gateway commands run without a prompt by default | smart mode can approve low-risk commands without asking you |

see also: [grok bot vs hermes](https://dusk.bot/vs/grok-bot-vs-hermes-agent), [openclaw vs nanoclaw](https://dusk.bot/vs/openclaw-vs-nanoclaw)

## can openclaw learn from mistakes like hermes agent?

**yes. both agents can turn a correction into instructions for the next job.** [19] [8]

say a client pays a february invoice in march. memory can hold that fact. a skill tells the agent to group payments by the day the money arrived, even on next month's report.

**openclaw** applies changes by default and gives you an undo button. to review background changes first, choose **propose** under **plugins → skill workshop**. review the drafts there or type `/learn drafts` in chat. the chat command won't work in a sandboxed session. [19] [33]

**hermes** also edits skills by default. kilo's review collected complaints about overwritten edits. [16] type `/skills approval on` to review changes made through `skill_manage`. to protect a particular skill, run `hermes curator lock <skill>` with its name. hermes can still use it, but can't rewrite it. [21]

## which costs less to run?

**if you're trying the software on your laptop, both cost $0 before model usage.** if you want replies while you travel, compare the money due today. [3] [8]

as of 30 december 2026, hostinger's vm 1 for openclaw costs $4.99 monthly, billed for 24 months up front. it renews at $9.99 monthly for another 24 months. budget separately for ai credits. [23]

[hermes cloud](https://dusk.bot/ai-plans/hermes-agent) comes with nous portal plus at $20 monthly, including model usage. [2] you can also pay from credits. deployment needs an active subscription or at least $2 in credits. that credit minimum gets you started. it buys no fixed amount of time. [36]

```
nous plus for 3 months    3 × $20   =  $60.00
nous plus for 6 months    6 × $20   = $120.00
hostinger vm 1           24 × $4.99 = $119.76
```

after six months you've spent about the same on those plans before extra usage. you still have 18 months of hosting left with hostinger. if you only want a season's worth of reports, the smaller monthly price means a larger initial payment. [2] [23]

**what comes out of hermes cloud credits?**

- **compute** metered while the instance runs
- **storage** still costs money after you stop the instance
- **models and tools** charged separately from the instance

for pay-as-you-go hosting. nous bills the instance daily from your credits. [36]

## will my chatgpt or claude plan cover it?

**yes for eligible chatgpt requests. don't count on claude pro paying for either agent.** [24] [25]

as of 30 december 2026, openai lists eligible **chatgpt go, plus, pro and business** accounts. signing in and granting **Use your ChatGPT plan** are separate decisions. a business admin can limit access. [24]

- **openclaw.** a codex login uses your codex allowance. **Sign in with ChatGPT** uses plan limits or credits for eligible requests. the latter supports weekly app limits but leaves out openai-hosted plugins. [38] [10]
- **hermes.** openai lists hermes agent among apps with plan usage. [24] the separate codex login in `hermes model` supports chatgpt. nous doesn't say how that route counts against your limits. [7]

for a connected app in **settings → usage → app limits**, pick a weekly percentage and save. that puts a ceiling on the app's share. it doesn't reserve that share or add usage. [24]

**claude sign-in.** openclaw can use the claude code login on the same computer. [11] anthropic can bill third-party requests against usage credits. hermes rejects pro sign-in. even on **claude max**, hermes spends only extra credits you buy. [25] [7]

both agents accept an api key for separate billing. [38] [7] read your provider's [current terms](https://dusk.bot/guides/apps-that-use-your-ai-subscription) before you connect.

## can i switch without losing my scheduled jobs?

**you'll need to recreate the schedules in either direction.** both importers archive the old jobs. [4] [5]

**from openclaw to hermes**, install the importer once per profile. then preview the move. [5]

```
hermes plugins install agent-importers
hermes import-agent openclaw --dry-run
```

run `hermes import-agent openclaw` to copy your persona, memory and skills. the command skips api keys unless you add the `--migrate-secrets` flag. if you accept the import during `hermes setup`, it adds that flag automatically. [5] look for your old schedules in `archive/cron-config.json` and recreate them with `hermes cron create`. [5]

**from hermes to openclaw**, stop the openclaw gateway first. the command won't start while it runs. [15] then preview the move. [4]

```
openclaw migrate hermes --dry-run
```

the `openclaw migrate` command asks about copying credentials. the default answer is yes. [15] choose no if you plan to keep using the same login in hermes. the imported `cron/` folder stays in the migration report. [4]

say your monday report goes to a client. run a sample to yourself first. compare the time zone, recipient and date range with the old job. turn off the original before enabling the replacement.

**how do i keep monday’s report from going out twice?**

1. **before the move** copy the time zone, date range and destination
2. **before the first send** compare a private draft with the last report
3. **before monday** disable the old job, then enable its replacement

## is hermes agent safer than openclaw?

**neither app asks before every command by default.** before you add either to a family chat, check who can approve a command. [39] [29]

**openclaw** runs commands on its gateway and nodes without approval by default. in `tools.exec.mode`, choose `ask` to review commands outside the allowed list. [39] [sandboxing](https://dusk.bot/guides/openclaw-sandbox) starts off. if you turn it on, the default docker tool container has no network. the sandbox browser uses a separate network. [28] [40]

**hermes** uses a model to review flagged commands in smart mode. it can approve low-risk commands by itself. [29] by default, anyone admitted to a messaging chat can answer a pending approval there. setting `approvals.approvers` to an empty list still lets the requester and platform admins approve. use `approvers_only` with a named list for independent review. [29]

as of 30 december 2026, github lists 723 advisories for openclaw and 4 for hermes. [17] [18] those totals don't tell you which issues affect your version. read the affected versions before choosing an [openclaw security fix](https://dusk.bot/guides/is-openclaw-safe) or updating hermes.

## how do i keep work out of the family chat?

**in openclaw, give each agent its own workspace and route messages by account.** you can choose a different model for each job. run `openclaw agents list --bindings` to see the assignments. [6]

try a harmless question in each chat before you share a work file. if a message misses every rule, it goes to the configured system agent. with several agents and no owner, nobody gets it. telegram can deliver the message later after you add a rule. [6]

a workspace alone doesn't prevent access to other files on that machine. [6]

hermes can continue a conversation across chat apps. [8] use [kanban](https://dusk.bot/guides/hermes-agent-kanban) for a handoff where everyone on the board can read the work. keep private client notes off a shared board. [41]

## can i keep my telegram or discord bot if i switch apps?

**yes, if you're moving a local openclaw or hermes bot to [dusk bot](https://dusk.bot/alternatives/hermes-agent), a desktop app we make for running ai bots.** you can keep the same telegram or discord bot and the people you already allowed.

on the same computer, choose **settings → general → start import**. the importer reads setup, memory, skills and the routine list. it skips logins, keys and chat history. your original files stay put.

you can use your chatgpt or claude sign-in and have bots work together in a group chat. [20] [44] personal use on your own computer costs $0. you need a licence for work. our code is source-available. [32] on your own computer, routines pause when the computer sleeps or the app closes. [31]

stay with openclaw or hermes if you need whatsapp. [1] [35] both also have an mit licence. [30] [8]

an imported bot starts with the same permissions as a new one. for sends through composio, here’s the default. [43]

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

outlook's send draft, reply all and forward skip the email card. the rule doesn't cover pasted app tokens or a click on a web page.

## how we checked

we read the projects' docs, github advisories and hosting prices on 30 december 2026. the comparison uses us dollars and excludes extra model usage. we didn't benchmark the agents or run the same job on both.

## questions

### can i run openclaw and hermes agent together?

yes. give each its own sign-in. after moving an openai login from hermes to openclaw, sign in again in one app before running both. [4] leave each recurring job active in only one place.

### can i run openclaw or hermes from my phone with my laptop off?

yes, if the agent runs elsewhere. openclaw's iphone and android apps need a live gateway on another machine. [12] [13] hermes mobile can reach an agent on hermes cloud even when your laptop is off. [9]

### what happens when an agent's memory fills up?

openclaw keeps the full `MEMORY.md` file on disk. if it's too long, the agent sees a shorter copy when a chat starts. [26] hermes rejects a note that won't fit. the agent can shorten or remove older entries and try again. [27]

### which licence do openclaw and hermes agent use?

both projects use the mit licence. [30] [8] you can run either on your own machine. to keep scheduled work running with your laptop off, use a [server](https://dusk.bot/guides/hermes-agent-vps) or hosted version. [23] [36]

## sources

1. [openclaw chat channels](https://docs.openclaw.ai/channels), checked 30 december 2026
2. [hermes agent and nous portal plans](https://hermesagent.com/), checked 30 december 2026
3. [openclaw faq: what it is and who funds it](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 30 december 2026
4. [openclaw: migrating from hermes](https://docs.openclaw.ai/install/migrating-hermes), checked 30 december 2026
5. [hermes: migrate from openclaw](https://hermesagent.com/docs/guides/migrate-from-openclaw), checked 30 december 2026
6. [openclaw multi-agent routing](https://docs.openclaw.ai/concepts/multi-agent), checked 30 december 2026
7. [hermes model providers](https://hermesagent.com/docs/integrations/providers), checked 30 december 2026
8. [hermes agent repository](https://github.com/NousResearch/hermes-agent), checked 30 december 2026
9. [hermes mobile](https://hermesagent.com/mobile), checked 30 december 2026
10. [openclaw model sign-in](https://docs.openclaw.ai/concepts/oauth), checked 30 december 2026
11. [openclaw on claude billing](https://docs.openclaw.ai/providers/anthropic), checked 30 december 2026
12. [openclaw iphone app](https://docs.openclaw.ai/platforms/ios), checked 30 december 2026
13. [openclaw android app](https://docs.openclaw.ai/platforms/android), checked 30 december 2026
14. [openclaw](https://openclaw.ai/), checked 30 december 2026
15. [openclaw migrate command](https://docs.openclaw.ai/cli/migrate), checked 30 december 2026
16. [kilo: what reddit says about both](https://kilo.ai/openclaw/vs-hermes), checked 30 december 2026
17. [openclaw security advisories](https://github.com/openclaw/openclaw/security/advisories), checked 30 december 2026
18. [hermes security advisories](https://github.com/NousResearch/hermes-agent/security/advisories), checked 30 december 2026
19. [openclaw self-learning](https://docs.openclaw.ai/tools/self-learning), checked 30 december 2026
20. [dusk bot getting started](https://dusk.bot/docs/getting-started)
21. [hermes skills, approvals and locks](https://hermesagent.com/docs/user-guide/features/skills), checked 30 december 2026
22. [openclaw imessage setup](https://docs.openclaw.ai/channels/imessage), checked 30 december 2026
23. [hostinger openclaw pricing and renewals](https://www.hostinger.com/managed-openclaw), checked 30 december 2026
24. [openai sign in with chatgpt and app limits](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
25. [anthropic sign-in and third-party usage credits](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 30 december 2026
26. [openclaw memory](https://docs.openclaw.ai/concepts/memory), checked 30 december 2026
27. [hermes persistent memory](https://hermesagent.com/docs/user-guide/features/memory), checked 30 december 2026
28. [openclaw sandboxing](https://docs.openclaw.ai/gateway/sandboxing), checked 30 december 2026
29. [hermes command approvals in shared chats](https://hermesagent.com/docs/user-guide/security), checked 30 december 2026
30. [openclaw repository and licence](https://github.com/openclaw/openclaw), checked 30 december 2026
31. [dusk bot routines](https://dusk.bot/docs/routines)
32. [dusk bot licence and personal use](https://dusk.bot/docs/faq)
33. [openclaw skill workshop and draft review](https://docs.openclaw.ai/tools/skill-workshop), checked 30 december 2026
34. [Hermes Agent: iMessage through Photon](https://hermesagent.com/docs/user-guide/messaging/photon), checked 30 december 2026
35. [Hermes Agent: messaging channels](https://hermesagent.com/docs/user-guide/messaging), checked 30 december 2026
36. [nous on credit requirements and daily hosting charges](https://portal.nousresearch.com/cloud), checked 30 december 2026
37. [hermes agent on imessage with bluebubbles](https://hermesagent.com/docs/user-guide/messaging/bluebubbles), checked 30 december 2026
38. [openclaw on codex, chatgpt and api billing](https://docs.openclaw.ai/providers/openai/authentication), checked 30 december 2026
39. [openclaw command approvals and defaults](https://docs.openclaw.ai/tools/exec), checked 30 december 2026
40. [openclaw docker sandbox network defaults](https://docs.openclaw.ai/gateway/sandboxing/docker-backend), checked 30 december 2026
41. [hermes kanban tasks and handoffs](https://hermesagent.com/docs/user-guide/features/kanban), checked 30 december 2026
42. [hermes mobile setup and operating system requirements](https://hermesagent.com/docs/user-guide/mobile), checked 30 december 2026
43. [bot permissions and approvals](https://dusk.bot/docs/computer)
44. [group chats and mentions](https://dusk.bot/docs/group-chats)
45. [openclaw sub-agents and progress checks](https://docs.openclaw.ai/tools/subagents), checked 30 december 2026

## read next

- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
