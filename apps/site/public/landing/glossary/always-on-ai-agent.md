---
title: "What is an always-on AI agent? 5 ways to run one overnight"
description: "Compare five ways to run an AI agent with your laptop closed. See what each costs and why a report scheduled for 7 am can miss a 7 am deadline."
url: https://dusk.bot/glossary/always-on-ai-agent
---

# what is an always-on ai agent?

an always-on ai agent waits for a scheduled time or an event, then starts work without another prompt.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/glossary/always-on-ai-agent#how-made)

chatgpt free supports 3 active tasks, each limited to one run a day in a flexible time window. [3] for a report that runs while your laptop sleeps, use a cloud service or a computer that stays awake. make sure the agent can read its source files there, too.

## in one line

a background agent can finish a job you started. an always-on agent can start tomorrow's job on its own.

see also: [agent memory](https://dusk.bot/glossary/agent-memory)

## an example

you want a daily trend report **by 7 am**.

| app | what 7 am means | what to expect |
| --- | --- | --- |
| gemini | delivery time | gemini prepares the report during the hour before 7 am. [4] |
| chatgpt on eligible paid plans | target start time | chatgpt can schedule a start between 6:55 and 7:05 am. the result can arrive later. [3] |

if new figures come out at 6:45 am, gemini could miss them. if those figures matter more than the 7 am deadline, move delivery to 8 am. [4]

## which ai agent can run a report while my laptop is closed?

**for a monthly web digest with a delivery deadline, choose gemini.** gemini allows up to 10 active schedules, including daily and weekly reports. you need an eligible account with history on. [4]

| where the job runs | monthly cost | who keeps it running |
| --- | --- | --- |
| [scheduled tasks](https://dusk.bot/scheduled-ai-tasks) in chatgpt, gemini or claude | included on eligible plans, such as chatgpt free ($0) and claude pro ($20). [3] [10] | the provider, unless the task needs your computer |
| dusk bot on a spare computer | $0 for personal use, plus electricity [1] | you keep the computer awake and the app open [7] |
| openclaw, hermes agent or dusk bot on your server | server rental, plus any model or license fees | you maintain the server |
| dusk bot on [dusk cloud](https://dusk.bot/docs/dusk-cloud) | $20 for plus. $50 for pro with a work license. [1] | dusk handles upkeep and daily backups [8] |
| grok bot, xai's agent app | from $30 on the x subscription's premium plan, including ai usage [2] | xai runs the cloud computer [11] |

claude cowork runs scheduled reports in the cloud. if the task uses a folder on your laptop, leave the laptop awake with claude desktop open. [9]

[compare plans and prices](https://dusk.bot/agents-when-laptop-closed) as of 28 december 2026.

see also: [ai agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox)

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

## which open-source ai agents can i run on a schedule in the cloud?

**openclaw and hermes agent can both run a monthly digest on a small cloud server.** both use the mit license. [5] [6] keep the gateway running on the server. it's the part that starts the job while your laptop sleeps. [12] [13]

- **openclaw** can send the report to a chat channel. find the job id with `openclaw cron list` and view past runs with `openclaw cron runs <job-id>` [14]
- **hermes agent** accepts schedules in plain language or as a cron expression. `30 8 1 * *` means 8:30 am on the first of each month in the agent's time zone. use `hermes cron status` to see if the scheduler is running. [13]

dusk bot, a desktop app for running ai bots, is [another self-hosted option](https://dusk.bot/guides/self-hosted-ai-agent). its code is source-available under the polyform noncommercial license. personal use is free. work requires a license, starting at $12 a month. [1] [15]

## why did my overnight report never arrive?

**the agent may have finished the report and failed to deliver it.** in hermes agent, `hermes cron list` shows `delivery_failed` and tells you why. [13]

in dusk bot, open the routine in the bot's side panel and look at recent runs. [7]

- **the run started late.** local routines stop while your computer sleeps or the app is closed. a routine less than 12 hours late runs once when you return. dusk bot skips older runs. [7]
- **the figures are out of date.** dusk cloud sleeps when idle and wakes in seconds for a job or message. if you share a folder, its cloud copy only updates while your laptop is on. [8]
- **the email is waiting.** new bots start on **Full access**. through connected apps, emails wait for your yes by default. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to review each one. a bot can still click send on a website. [16] [21]

for overnight research, ask the agent to leave a draft in chat. have it include the date of the newest figures it could read.

see also: [background agent](https://dusk.bot/glossary/background-agent)

## questions

### how do i give an idle agent work without prompting it each time?

give it a recurring job. in dusk bot, send a message like “every 15 minutes, look for new issues. tell me here if any mention a failed payment. otherwise stay quiet.” the routine card shows the next runs. [7]

### does an always-on agent cost money while it waits?

you still pay for the server between jobs. the agent can wait without using the model. frequent runs use more of your ai allowance. dusk bot comes with free models on desktop and dusk cloud. you can use your own plan or api key. on your server you bring the ai. [15] [17] [estimate monthly costs](https://dusk.bot/tools/always-on-cost).

### can my team still reach the agent from a phone after i close my laptop?

yes, if the agent runs elsewhere. hermes agent on a server can deliver a digest to your team's discord channel. [13] to reach your own bots with the laptop off, sign in on your phone with your dusk cloud email. a phone paired with the laptop still needs it awake and running dusk bot. [18]

### how do i keep a coding agent running when my laptop sleeps?

start a [claude code cloud session](https://dusk.bot/run-claude-code-24-7) with `claude --cloud` on an eligible plan. [19] remote control lets you steer a local session from your phone. the computer running that session has to stay awake. [20]

## sources

1. [dusk bot pricing](https://dusk.bot/pricing)
2. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
3. [openai help: scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026
4. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 28 december 2026
5. [openclaw on github](https://github.com/openclaw/openclaw), checked 28 december 2026
6. [hermes agent on github](https://github.com/NousResearch/hermes-agent), checked 28 december 2026
7. [dusk bot docs: routines](https://dusk.bot/docs/routines)
8. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
9. [anthropic on scheduling tasks in claude cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
10. [claude plans and prices](https://claude.com/pricing), checked 28 december 2026
11. [grok bot and cloud work](https://docs.x.ai/grok-bot/faq.md), checked 28 december 2026
12. [openclaw on choosing a server](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
13. [hermes agent scheduled tasks and delivery](https://hermesagent.com/docs/user-guide/features/cron), checked 28 december 2026
14. [openclaw automations](https://docs.openclaw.ai/automation/cron-jobs), checked 28 december 2026
15. [dusk bot licensing and models](https://dusk.bot/docs/faq)
16. [dusk bot permissions and computer use](https://dusk.bot/docs/computer)
17. [getting started with dusk bot](https://dusk.bot/docs/getting-started)
18. [dusk bot phone pairing](https://dusk.bot/docs/phone)
19. [claude code cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
20. [claude code remote control](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
21. [dusk bot: app access and sending](https://dusk.bot/docs/files-and-apps), checked 28 december 2026

## read next

- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**how do i schedule a task in grok bot?** estimate weekly usage before you schedule.](https://dusk.bot/guides/grok-tasks)
- [**how do i triage github issues with ai?** two similar reports, one useful question.](https://dusk.bot/routines/github-issue-triage)
- [**draft the weekly report from the work log in google docs** let dated notes carry the weekly report.](https://dusk.bot/routines/google-docs-weekly-report-draft)
- [**find open hubspot deals nobody has updated in two weeks** take a specific question to pipeline review.](https://dusk.bot/routines/hubspot-stale-deals)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
