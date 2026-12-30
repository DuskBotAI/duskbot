---
title: "Zapier Agents alternatives and what a migrated Zap costs"
description: "Compare dusk bot, n8n and Gumloop with AI by Zapier. See why 750 tasks can cover 50 or 250 Slack alerts and how to avoid sending each alert twice."
url: https://dusk.bot/alternatives/zapier-agents
---

# what should i use instead of zapier agents?

we make dusk bot for people who prefer to start jobs in chat. you can run separate bots on your computer with your existing chatgpt or claude plan. [4] [7]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/alternatives/zapier-agents#how-made)

personal use costs $0. a work license costs $12 a month plus any ai charges. [12] if a form submission starts the job, keep zapier. [17] to publish that agent in ai by zapier, you need a paid plan. [15] pricing starts at $19.99 a month, billed annually. [2]

## the short version

### pick zapier if

- you need an app event to start a job while your computer is off. zapier runs it in the cloud. [1] [13]
- you rely on a less common app. zapier lists 10,000+ apps. dusk bot lists 60+. [1] [6]

### pick dusk bot if

- you want to message a bot by name. each bot keeps its own chats and memory, even when you switch models. [4]
- you want to watch a bot use a website. it can have a separate browser and desktop. open **Screen** to watch or **Take control** to step in. [11]

## what do zapier agents, dusk bot, n8n and gumloop cost?

**you can run a standalone zapier agent for $0.** zapier is moving agents into the zap editor. before the move, each agent draws from a monthly activity allowance. afterward, it uses the same tasks as your other zaps. [13] [14]

|  | price | what you get |
| --- | --- | --- |
| Zapier Agents Free [2] [14] | $0 | 400 activities a month, including tests. the agent pauses for your input after 10 activities in a run |
| Zapier Agents Pro [2] [14] | $400 a year ($33.33 a month) in november 2026. current price unconfirmed | 1,500 activities a month, excluding tests. the agent pauses after 40 activities in a run |
| AI by Zapier [2] [15] | from $19.99 a month on professional, billed annually | 750 tasks. on zapier free, even with 100 tasks available, you can only preview the standard ai model |
| dusk bot on your computer [12] [21] | $0 for personal use or $12 a month for work | a source-available desktop app. your ai provider bills you for any paid usage |
| Dusk Cloud Plus [8] [12] | $20 a month or $200 a year | a hosted computer that wakes for scheduled jobs. work requires a separate license |
| Dusk Cloud Pro [8] [12] | $50 a month or $500 a year | priority wake and a work license for one person |
| n8n Cloud Starter [18] | €20 a month, billed annually | 2,500 workflow runs a month, regardless of how many steps each run takes |
| Gumloop Pro [19] | $37 a month on the standard plan | 20,000 credits a month. the standard 8% orchestration fee rises to 16% with your own api key |

see also: [zapier pricing](https://dusk.bot/ai-plans/zapier)

## how many tasks does a migrated zapier agent use?

**a premium ai step with two successful tool calls uses 15 tasks.** make those calls regular zap steps and the whole zap uses 7 tasks. [15] [16]

say a customer submits a hubspot form. your agent looks up the contact and posts a summary of the request in slack. [17] when you migrate, zapier keeps both tools inside the ai step. [13] on premium, the step and each successful tool call cost 5 tasks apiece. [15]

if every alert goes to the same channel, use **Find Contact** and **Send Channel Message** as regular zap steps. [17] put the ai step between them to write the summary. you can keep premium or try standard. standard costs one task and can’t call tools. [15]

if you connect your own ai account, a premium step costs one task plus one per tool call, and your provider bills you for the ai. [15]

here’s how far 750 tasks go if every lookup and post succeeds and no other zap runs. the form trigger uses no tasks. [2] [16]

```
premium with both tools
5 + 5 + 5 = 15 tasks
750 ÷ 15 = 50 alerts

premium with separate steps
1 + 5 + 1 = 7 tasks
750 ÷ 7 = 107 alerts, 1 task left

standard with separate steps
1 + 1 + 1 = 3 tasks
750 ÷ 3 = 250 alerts
```

open a run in **Zap history** to see which tools the agent called and how many tasks it used. [13]

see also: [no-code ai agent builders](https://dusk.bot/guides/no-code-ai-agent-builder)

## how many runs do 400 zapier agents activities cover?

**in zapier’s inbox example, 400 activities cover 100 runs if each search finds one email.** the agent searches for a keyword, summarises the match, adds a trello card and sends a slack message. [14]

if two emails match, the search still counts once. the agent repeats the other steps for each email. [14]

```
one match per run
400 ÷ 4 = 100 runs

two matches per run
400 ÷ 7 = 57 complete runs, 1 activity left
```

these counts assume no tests or other jobs. open **Activities** in the agents sidebar to see your own usage. at the limit, you can still chat. app triggers stop until your allowance resets or you upgrade. [14]

## how do i move a zapier agent without sending duplicate alerts?

**turn off the original agent as soon as you publish the replacement.** otherwise, both can post the same alert. [13]

1. in your agent list, choose **Migrate your Zap**, then **Open Zap**. open the ai step and review its tools under **Configure**. [13]
2. use a test channel. if slack is a tool in the ai step, turn on **Require approval before running**. zapier can perform real actions during a test. [13] [16]
3. use **Preview** with a familiar contact. compare the result with the original and note the task count. then use **Test Zap** to try the whole workflow. zapier says these full tests currently use tasks like a live run. [13]
4. switch back to the intended channel. choose **Publish**, confirm with **Publish agent**, then select **Turn off agent**. [13]

missed the prompt? open the original agent. choose **Edit agent**, open the **Publish** menu and select **Unpublish**. [13]

## can i start the job in chat instead?

**yes. you can message a standalone zapier agent on the web or through its chrome extension.** it can answer questions using your company’s knowledge sources. [1] [14] the zap editor has no direct chat trigger. after migration, you can send a chat message to a webhook to start the zap. [13]

if you only need a weekly summary, put copies of your form exports in a dusk bot’s project folder. [4] [6] send the bot this message. [9]

```
every friday at 3 pm, read this week’s files in this folder.
list each filename and sum up the requests in one line.
flag requests marked as unanswered.
leave the files alone. report only in this chat.
```

open the bot’s side panel and choose **Run now** beside the routine. compare the filenames with the folder. if a submission arrives after you export, it won’t appear in the report. [9]

see also: [is zapier down right now?](https://dusk.bot/status/zapier)

## which alternative fits a workflow with lots of steps?

**choose [n8n](https://dusk.bot/alternatives/n8n) if you want to pay by the workflow run.** adding steps within a run doesn’t increase the execution count. [18] if you need to replay what an agent did in a browser, [gumloop](https://dusk.bot/alternatives/gumloop) records the session. [20]

try a contact lookup with two people who have the same name. if the replacement returns the wrong person, keep that step in zapier.

in dusk bot, open **Connect apps**. depending on the app, use its own sign-in, a token or your own composio account. to add an mcp server you trust, open **Plugins**, then **MCP servers**. [6]

see also: [perplexity comet alternatives](https://dusk.bot/alternatives/perplexity-comet)

## will dusk bot ask before posting to slack?

**no, unless you change the default settings.** a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. [11]

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. that setting doesn’t stop a bot from clicking send on a web page. [11]

for a first run, give the bot read-only access. you can also limit it to specific app actions. [6] choose **Ask for approval** if you want to review other changes too. [11]

![The dusk bot permissions panel with Ask for approval and Ask every time selected for this bot.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

both settings shown here are choices you make after creating the bot.

## how we checked

on 28 december 2026 we compared the vendors’ pricing and help articles with our own docs. zapier still lists the pro allowance and a custom enterprise plan. [14] the agents pro price is from 12 november 2026. we couldn’t verify it on the current pricing page. [2]

we calculated the slack example from published rates. we didn’t run the workflow or test every connection. for dusk bot, check your ai provider’s current terms before scheduling work.

## questions

### is zapier agents going away?

zapier is moving standalone agents into **AI by Zapier**. as of 28 december 2026, its migration guide gives no shutdown date. when you migrate, zapier creates a trigger and one ai step containing your instructions and tools. knowledge sources from hubspot, asana, zendesk, zoom and jira aren’t supported there yet, so check yours before you switch. [13]

### can one agent call another after migration?

yes. standalone zapier agents can call each other directly. [3] [13] after migration, set the receiving zap’s trigger to **Sub-Zap by Zapier**. point each calling zap to it. [13]

in a dusk bot group chat, bots hand off work by mentioning each other. each keeps its own permissions. [10]

### will my routine run if i close my laptop?

yes, if you use zapier or dusk cloud. [1] [8] local dusk bot routines need the app open and your computer awake. if you return less than 12 hours late, a missed routine runs once. older runs are skipped. [9]

a webhook can start a routine on dusk cloud. to use one on your computer, turn on **Remote access** as well. [9]

### can i get replies on my phone?

yes. on iphone, get dusk bot from the app store. on android, install the `.apk` from [our download page](https://dusk.bot/download). both notify you when a reply arrives. if you pair with your computer, keep it awake with the app open. pair with dusk cloud to chat while your computer is off. [5]

for other ways to get replies, compare [assistants you can text](https://dusk.bot/alternatives/ai-assistant-you-text).

## sources

1. [zapier agents](https://zapier.com/agents), checked 28 december 2026
2. [zapier pricing](https://zapier.com/pricing), checked 28 december 2026
3. [zapier on agent handoffs (original article now redirects)](https://zapier.com/blog/orchestrate-zapier-agents/), checked 12 november 2026
4. [dusk bot: bots](https://dusk.bot/docs/bots)
5. [dusk bot: phone](https://dusk.bot/docs/phone)
6. [dusk bot: files and apps](https://dusk.bot/docs/files-and-apps)
7. [dusk bot: getting started](https://dusk.bot/docs/getting-started)
8. [dusk bot: dusk cloud](https://dusk.bot/docs/dusk-cloud)
9. [dusk bot: routines](https://dusk.bot/docs/routines)
10. [dusk bot: group chats](https://dusk.bot/docs/group-chats)
11. [dusk bot: computer](https://dusk.bot/docs/computer)
12. [dusk bot account and billing](https://dusk.bot/docs/account-and-billing)
13. [migrating from agents to ai by zapier](https://help.zapier.com/hc/en-us/articles/47402591569805-Migrating-from-Agents-to-AI-by-Zapier), checked 28 december 2026
14. [how zapier counts agent activities](https://help.zapier.com/hc/en-us/articles/26559132765325-How-is-Zapier-Agents-usage-measured), checked 28 december 2026
15. [ai by zapier model tiers and task rates](https://help.zapier.com/hc/en-us/articles/46425475442829-AI-by-Zapier-model-tier-pricing), checked 28 december 2026
16. [how zapier counts tasks in classic zaps](https://help.zapier.com/hc/en-us/articles/8496196837261-How-is-task-usage-measured-in-Zapier), checked 28 december 2026
17. [zapier triggers and actions for hubspot and slack](https://zapier.com/apps/hubspot/integrations/slack), checked 28 december 2026
18. [n8n plans and workflow executions](https://n8n.io/pricing/), checked 28 december 2026
19. [gumloop credits and orchestration fees](https://docs.gumloop.com/core-concepts/credits), checked 28 december 2026
20. [gumloop browser session replays](https://www.gumloop.com/platform/browser), checked 28 december 2026
21. [dusk bot license and personal use](https://dusk.bot/docs/faq)

## read next

- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**chatgpt agent is gone: compare work with a team of bots** compare work, not retired agent mode.](https://dusk.bot/alternatives/chatgpt-agent)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**what can i use instead of claude duet?** the meeting was cancelled at 7:05.](https://dusk.bot/alternatives/claude-duet)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
