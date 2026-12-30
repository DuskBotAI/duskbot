---
title: "What is an always-on AI agent? 5 ways to run one overnight"
description: "Compare five ways to run an AI agent with your laptop closed. See what each costs and why a report scheduled for 7 am can miss a 7 am deadline."
url: https://dusk.bot/glossary/always-on-ai-agent
---

# what is an always-on ai agent?

an always-on ai agent waits for a scheduled time or an event, then starts work without another prompt.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/glossary/always-on-ai-agent#how-made)

for a monthly trend digest while your laptop sleeps, self-host an open-source agent like openclaw or hermes agent on a cloud server. [5] [6] [12] keep its gateway running there so it can start the job and send the report to your team's chat. [13] [14] [25]

## in one line

a background agent can finish a job you started. an always-on agent can start tomorrow's job on its own.

## an example

you want a daily trend report **by 7 am**.

| app | what 7 am means | what to expect |
| --- | --- | --- |
| gemini | delivery time | gemini prepares the report during the hour before 7 am. [4] |
| chatgpt on eligible paid plans | target start time | chatgpt can schedule a start between 6:55 and 7:05 am. the result can arrive later. [3] |

if new figures come out at 6:45 am, gemini could miss them. if those figures matter more than the 7 am deadline, move delivery to 8 am. [4]

## which open-source ai agents can i run on a schedule in the cloud?

**openclaw and hermes agent can both send a monthly trend digest from a cloud server you manage.** keep the gateway running on that server so it starts the job even when your laptop is closed. [12] [13] [25]

both projects use the mit license. [5] [6] for an 8:30 am start on the first of every month, use `30 8 1 * *`. choose your team's time zone when you set up the job. [13] [22]

| agent | where to send the digest | how to see what happened |
| --- | --- | --- |
| openclaw | for slack, set `--announce`, `--channel slack` and `--to` with the channel id. [22] | find the job with `openclaw cron list`. see past runs with `openclaw cron runs <job-id>`. [14] |
| hermes agent | schedule it in your team's discord channel and the reply goes there by default. jobs created in the terminal default to a file on the server. [13] | `hermes cron status` shows whether the scheduler is running. `hermes cron list` shows delivery failures. [13] |

before you wait a month, schedule a one-off digest for a few minutes from now. close your laptop. open the team's chat on your phone and follow a source link in the report.

if your team requires an open-source license, skip dusk bot. it's [self-hostable](https://dusk.bot/guides/self-hosted-ai-agent) under the polyform noncommercial license. personal use is free. work requires a license, starting at $12 a month as of 28 december 2026. [1] [15]

see also: [ai agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox)

## which ai agent can run a report while my laptop is closed?

**for scheduled research summaries with a delivery deadline, i'd pick gemini.** tell it when you want to read the report. gemini prepares it during the preceding hour and sends a notification to your phone. [4]

gemini allows up to 10 active schedules, including monthly reports. you need a personal google account or a qualifying workspace account with history on. [4]

| where the job runs | monthly cost | who keeps it running |
| --- | --- | --- |
| [scheduled tasks](https://dusk.bot/scheduled-ai-tasks) in chatgpt, gemini or claude | included on eligible plans, such as chatgpt free ($0) and claude pro ($20). [3] [10] | the provider, unless the task needs your computer |
| dusk bot on a spare computer | $0 for personal use, plus electricity [1] | you keep the computer awake and the app open [7] |
| openclaw, hermes agent or dusk bot on your server | server rental, plus any model or license fees | you maintain the server |
| dusk bot on [dusk cloud](https://dusk.bot/docs/dusk-cloud) | $20 for plus. $50 for pro with a work license. [1] | dusk handles upkeep and daily backups [8] |
| grok bot, xai's agent app | from $30 on the x subscription's premium plan, including ai usage [2] | xai runs the cloud computer [11] |

claude cowork runs scheduled reports in the cloud. if the task uses a folder on your laptop, leave the laptop awake with claude desktop open. [9]

[compare plans and prices](https://dusk.bot/agents-when-laptop-closed) as of 28 december 2026.

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

## how do i get an ai agent to work overnight while i sleep?

**schedule the job on a computer that stays awake or use a cloud service.** give the agent access to the files it needs overnight and tell it where to leave the result.

for a research summary, send the agent the links you follow and a request like this one.

“every weekday at 6 am london time, read the updates published at these links since the last report. group the changes by topic. include the date and source for each change. leave a draft here. tell me if a source wouldn't open.”

as of 30 december 2026, chatgpt free supports 3 active tasks, each limited to one run a day in a flexible time window. a specific start time needs an eligible paid plan. [3]

for coding, start a [claude code cloud session](https://dusk.bot/run-claude-code-24-7) with `claude --cloud` on an eligible plan. [19] remote control lets you steer a local session from your phone. the computer running that session has to stay awake. [20]

## why did my overnight report never arrive?

**the agent may have finished the report and failed to deliver it.** in hermes agent, `hermes cron list` shows `delivery_failed` and tells you why. [13]

in dusk bot, open the routine in the bot's side panel and look at recent runs. [7]

- **the run started late.** local routines stop while your computer sleeps or the app is closed. a routine less than 12 hours late runs once when you return. dusk bot skips older runs. [7]
- **the figures are out of date.** dusk cloud sleeps when idle and wakes in seconds for a job or message. if you share a folder, its cloud copy only updates while your laptop is on. [8]
- **the email is waiting.** if the routine sends through gmail via composio, look for an approval card. [21]

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [16] [21]

these sending rules don't cover pasted app tokens or buttons a bot clicks on a website. some outlook actions, including forwarding, can also bypass the email card. [21]

for overnight research, ask the agent to leave a draft in chat. have it include the date of the newest figures it could read.

see also: [background agent](https://dusk.bot/glossary/background-agent)

## questions

### which ai agent runs on its own computer when i close my laptop?

grok bot runs on a cloud computer that keeps working when you close your laptop or quit the app. your bots share its files, browser sessions and logins. [11] as of 30 december 2026, grok bot starts at $30 a month on the x subscription's premium plan. [2]

### can ai bots work 24/7, and do i pay while they wait?

yes. ai bots can take jobs around the clock if their host stays available. a rented server still costs money between jobs. the scheduler can wait without using the model. frequent runs use more of your ai allowance. on your own server with dusk bot, you bring the ai. [15] [17] [estimate monthly costs](https://dusk.bot/tools/always-on-cost).

### can my team still use an ai coworker from a phone after i close my laptop?

yes. run hermes agent on a server and connect it to discord. authorized teammates can mention the bot in a channel from their phones and ask follow-up questions. [13] [23] grant access only to people you trust with the agent's tools and files. a phone paired directly with a laptop running dusk bot still needs that laptop awake. [18]

### how do i give idle agents work without prompting them each time?

use [hermes agent kanban](https://dusk.bot/guides/hermes-agent-kanban) for a queue of different jobs. assign each task to an agent and keep the gateway running. it picks up ready tasks automatically. [24] for a repeating job in dusk bot, say “every 15 minutes, look for new issues. tell me here if any mention a failed payment. otherwise stay quiet.” [7]

## sources

1. [dusk bot pricing](https://dusk.bot/pricing)
2. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 30 december 2026
3. [openai help: scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
4. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 30 december 2026
5. [openclaw on github](https://github.com/openclaw/openclaw), checked 30 december 2026
6. [hermes agent on github](https://github.com/NousResearch/hermes-agent), checked 30 december 2026
7. [dusk bot docs: routines](https://dusk.bot/docs/routines)
8. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
9. [anthropic on scheduling tasks in claude cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 30 december 2026
10. [claude plans and prices](https://claude.com/pricing), checked 30 december 2026
11. [grok bot and cloud work](https://docs.x.ai/grok-bot/faq.md), checked 30 december 2026
12. [openclaw on choosing a server](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 30 december 2026
13. [hermes agent scheduled tasks and delivery](https://hermesagent.com/docs/user-guide/features/cron), checked 30 december 2026
14. [openclaw automations](https://docs.openclaw.ai/automation/cron-jobs), checked 30 december 2026
15. [dusk bot licensing and models](https://dusk.bot/docs/faq)
16. [dusk bot permissions and computer use](https://dusk.bot/docs/computer)
17. [getting started with dusk bot](https://dusk.bot/docs/getting-started)
18. [dusk bot phone pairing](https://dusk.bot/docs/phone)
19. [claude code cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 30 december 2026
20. [claude code remote control](https://code.claude.com/docs/en/remote-control), checked 30 december 2026
21. [dusk bot: app access and sending](https://dusk.bot/docs/files-and-apps)
22. [openclaw: scheduling, delivery and run history](https://docs.openclaw.ai/automation/cron-jobs/managing-jobs), checked 30 december 2026
23. [hermes agent: discord chat and access](https://hermesagent.com/docs/user-guide/messaging/discord), checked 30 december 2026
24. [hermes agent: kanban tasks and automatic assignment](https://hermesagent.com/docs/user-guide/features/kanban), checked 30 december 2026
25. [openclaw: how the gateway starts scheduled jobs](https://docs.openclaw.ai/automation/cron-jobs/how-it-works), checked 30 december 2026

## read next

- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**how do i use codex mobile on iphone or android?** choose where the code runs before you leave.](https://dusk.bot/guides/codex-mobile)
- [**how do i schedule a task in grok bot?** estimate weekly usage before you schedule.](https://dusk.bot/guides/grok-tasks)
- [**do you need a mac mini for openclaw?** a sleeping mac can miss a job.](https://dusk.bot/guides/openclaw-mac-mini)
- [**how to connect the terraform mcp server with read-only access** look up providers locally without a token.](https://dusk.bot/mcp/terraform)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
