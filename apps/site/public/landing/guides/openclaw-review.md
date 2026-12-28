---
title: "OpenClaw review for anyone weighing self-hosting"
description: "Weigh five reasons to run OpenClaw against five to skip it. See what runs without asking, what can cost extra and what happens when your laptop sleeps."
url: https://dusk.bot/guides/openclaw-review
---

# is openclaw worth running yourself?

openclaw is worth hosting if you want to text an ai assistant that can work with files on your computer. [1] [2] skip it for occasional questions.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-review#how-made)

you maintain the machine, and shell commands run without asking by default. [3] [22] we based our verdict on the project’s docs. we haven’t tested the app.

## when is openclaw worth it and when should i pass?

pick a job you do every week. think about what that job needs and what you’d be willing to look after.

| decision | what openclaw offers | worth it if | skip it if |
| --- | --- | --- | --- |
| phone access [1] [2] | ask about a file on your computer from telegram | you need answers away from your desk | you usually have the file open already |
| timing [3] [9] | the gateway runs jobs on a schedule | you have a computer that stays on | your only laptop sleeps through a deadline you can’t miss |
| model costs [1] [3] [5] | use a supported subscription, an api key or a local model | you want to choose the model and how you pay | you want one monthly price covering every model call |
| file access [4] [6] | shell commands can change files without asking | you can set aside a machine and limit access | you expect a prompt before every edit from day one |
| sharing [4] | an agent without a sandbox can read other agents’ chats by default | everyone sharing the gateway trusts each other | you need to keep unrelated clients’ work private on one gateway |

see also: [openclaw vs manus](https://dusk.bot/vs/openclaw-vs-manus), [hermes agent review](https://dusk.bot/guides/hermes-agent-review)

## what can i ask openclaw to do from my phone?

**you can ask for a list of overdue invoices in telegram and get the answer in the same chat.** [1] [2]

the [gateway](https://dusk.bot/guides/openclaw-architecture) is the program on your computer or server that connects your chat apps to the agent. [23]

by default, `main` handles your private telegram messages. [24] [25] before the test, turn off the shell tool for that agent. in `~/.openclaw/openclaw.json`, add `"exec"` to `agents.entries.<agentId>.tools.deny` using your telegram agent’s id in place of `<agentId>`. [14] [26] the top-level `tools.deny` affects every agent. [8]

1. put a text copy of your invoice list in the agent’s workspace. leave out names and bank details. the default folder is `~/.openclaw/workspace` on the gateway computer. [14]
2. in your [private telegram chat](https://dusk.bot/guides/openclaw-telegram), send `/tools` on its own. continue only if the list includes `read` and leaves out `exec`. [27] [2]
3. give the agent the filename. ask it to list only unpaid invoices past their due date, with each invoice number and date. compare the reply with the file before scheduling anything.

if `read` is missing, open **Agents → Tools** in the dashboard. a tool blocked by a global rule has no switch there. [8]

after repeated requests, the agent may offer a schedule. confirm the time and task only if a test run is safe. openclaw runs it once in that chat and removes the new job if the test fails. [9]

## what can openclaw change without asking me?

**for a trusted owner, the default shell tool can create, change or delete files without approval.** [4] [26]

even if you disable the file editing tools, `exec` can still change files. [6]

the sandbox is off by default. an absolute path can reach outside the workspace. [28] [29] if you enable the default docker sandbox, its tool containers start with no network access. the gateway itself stays on the host. [30] [28]

in the dashboard’s chat box, choose **Permissions → Read only**. you need `operator.write` for this. it confines openclaw’s file reads to that session’s folder and blocks its shell commands. [7]

this covers telegram only if you choose it in the same session. by default, private telegram messages share the dashboard’s **Home** session. [7] [24]

changing permissions won’t stop a command already running or undo a deletion. some plugin tools can still run commands. [7] the `message` tool can reach any conversation on any connected channel by default. [31]

## will my morning report arrive if my laptop sleeps?

**if your laptop runs the gateway, it has to be awake when the report is due.** [3] [9]

by default, a repeating job catches up once after waking, even if it missed several runs. [23] if it starts more than three hours after its scheduled time or retry deadline, openclaw normally skips the chat announcement. a gateway restart can still deliver older reports. [32]

if a restart delays a main-session reminder past that limit, look in the conversation history for the result and the reason it didn’t go out. [21]

to skip overdue repeats at startup, set `cron.skipMissedJobs: true` in your config. one-time reminders still catch up. [32] [10]

for a deadline, put the gateway on an always-on server. its workspace lives there too, so make sure it has the latest invoice list. [3] [19]

**a crash is different.** if the gateway crashes before a scheduled agent delivers its report, openclaw retries once. a tool action can happen twice. [9] [33] that’s why i’d automate the list and send the payment reminders myself.

if the report is missing, choose **Automations** in openclaw’s Control UI, select the job and open **Activity history**. [10] for **Not delivered**, look for a delivery error or a reason the agent stayed silent. for **Unknown**, look in the destination chat before running it again. [11]

see also: [openclaw vs n8n](https://dusk.bot/vs/openclaw-vs-n8n)

## what will openclaw cost me each month?

**the self-hosted app costs $0 a month.** the foundation sells no hosted plan. [1] add any [server rental](https://dusk.bot/alternatives/openclaw-hosting) and the cost of the model you choose. [19] [5]

a rented server needs at least 1 vcpu, 1 gb of ram and about 500 mb of disk space. openclaw recommends 2 gb of ram or more. [34] [34]

- **model use.** you can run a local model, sign in with a supported subscription or pay for api use. [1] [3] replies and tool calls drive the [model bill](https://dusk.bot/ai-plans/openclaw). some web search providers charge separately. [5]
- **background work.** the built-in **Proactive check** starts off. [35] on a personal install, private chat recall is on by default unless you isolate direct messages. openai, the default embedding provider, can charge for indexing eligible chats before your first search. [36] [37]

open **Usage** in the dashboard. it starts with the last 30 calendar days. set the dates to match your bill and filter by provider. [12] **Unpriced** means openclaw lacks a price. [38] compare the local estimate with your provider’s invoice. [5] if totals are partial, narrow the dates and select **Refresh**. [12]

see also: [openclaw requirements](https://dusk.bot/guides/openclaw-system-requirements)

## do my conversations stay on my computer?

**your chat app and hosted model provider see what you send through them.** openclaw saves chats and memory on the gateway computer. [14] its docs don’t say whether your provider trains models on that data. read your provider’s terms before sharing client files.

even with a local chat model, `memory.search.provider` defaults to `"openai"`. if openclaw has access to openai embeddings, it can send eligible private chats to openai for indexing. [37] [36]

by default, openclaw can save corrections as skills for future jobs. [13] after 10 eligible model calls in a conversation, a background review comes due. it starts once the gateway has been idle for 30 seconds. [39]

that review can send the conversation and tool results to the model provider several times, at extra cost. [13] in **Plugins → Skill workshop**, choose `propose` to review drafts or `off` to stop background reviews. if a change already went through, choose **Undo** on the **Learned** row in the dashboard chat. [13]

## what maintenance am i signing up for?

**plan to keep backups and install gateway updates yourself.** openclaw looks for updates daily, but the gateway won’t install them automatically by default. [15] [40]

before a major update, make a verified backup. the archive includes saved logins, so keep it private. [16] [17] run this from a terminal on the gateway computer. [41]

```
openclaw backup create --verify
```

look for a dated `.tar.gz` archive in the current folder. if the backup includes that folder, look in your home folder instead. if a changing file interrupted the backup, retry when the workspace is idle. [16]

even a full backup skips completed `.jsonl` transcripts and logs in the session, cron run and log folders. copy them separately if you need them. [41]

for a global npm install, preview the release and planned restart with `openclaw update --dry-run` first. [18] when a restart won’t interrupt your work, run `openclaw update` and then use `openclaw update status` to see how it went. [17] [18]

## questions

### do i need to buy a mac mini for openclaw?

no. a small server or raspberry pi can run the gateway. imessage needs a mac signed into messages, even when the gateway runs elsewhere. [3]

### can i use my chatgpt subscription with openclaw?

yes, if your account has access to the model. codex limits are separate from chatgpt web usage. [3] when you hit a codex limit, openclaw can switch to the next saved openai profile without changing models. an api key on that profile can mean a separate bill. [20] [3]

### does deleting a chat stop the jobs i set up in it?

openclaw disables an agent job linked to the deleted chat at its next run. [42] command jobs keep running. [32] choose **Automations** and turn the job off separately. **Delete** removes the job permanently. deleting a reminder won’t erase earlier deliveries. [10]

### what does openclaw send to the foundation?

the daily update request includes version and platform details. the foundation records your approximate location. it can count installs and update outcomes without an identifier. feature statistics are off by default. these reports exclude prompts. [1] [15] set `update.checkOnStart: false` to stop gateway telemetry and automatic updates. clawhub has a separate switch, `CLAWHUB_DISABLE_TELEMETRY=1` for each process that uses it. [15]

## sources

1. [openclaw on everyday tasks, hosting and funding](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 29 december 2026
2. [openclaw file tools and browser actions](https://docs.openclaw.ai/tools), checked 29 december 2026
3. [openclaw on model accounts, hardware and laptop sleep](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
4. [openclaw on trusted owners and access across agents](https://docs.openclaw.ai/gateway/security/trust-model), checked 29 december 2026
5. [openclaw on model charges and other paid services](https://docs.openclaw.ai/reference/api-usage-costs), checked 29 december 2026
6. [openclaw shell commands and file changes](https://docs.openclaw.ai/tools/exec), checked 29 december 2026
7. [openclaw chat permissions and their limits](https://docs.openclaw.ai/gateway/permission-modes), checked 29 december 2026
8. [openclaw tool profiles and agent settings](https://docs.openclaw.ai/gateway/config-tools/tool-policy), checked 29 december 2026
9. [openclaw scheduled jobs, test runs and crash recovery](https://docs.openclaw.ai/automation/cron-jobs/how-it-works), checked 28 december 2026
10. [openclaw automation history and missed schedules](https://docs.openclaw.ai/automation/cron-jobs/managing-jobs), checked 29 december 2026
11. [openclaw delivery statuses and missing reports](https://docs.openclaw.ai/automation/cron-jobs/delivery), checked 29 december 2026
12. [openclaw usage totals, estimates and missing prices](https://docs.openclaw.ai/concepts/usage-tracking), checked 29 december 2026
13. [openclaw background learning, costs and controls](https://docs.openclaw.ai/tools/self-learning), checked 29 december 2026
14. [where openclaw keeps chats and what leaves the computer](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 29 december 2026
15. [openclaw update requests and telemetry switches](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
16. [openclaw backup contents, location and verification](https://docs.openclaw.ai/cli/backup), checked 29 december 2026
17. [openclaw upgrade preparation and gateway restarts](https://docs.openclaw.ai/install/updating), checked 29 december 2026
18. [openclaw update preview and status commands](https://docs.openclaw.ai/cli/update), checked 29 december 2026
19. [openclaw server hosting and workspace location](https://docs.openclaw.ai/vps), checked 29 december 2026
20. [openclaw on codex limits and switching accounts](https://docs.openclaw.ai/providers/openai/runtimes), checked 29 december 2026
21. [openclaw on late reminders and saved results](https://docs.openclaw.ai/releases/2026.12.8), checked 29 december 2026
22. [openclaw docs: security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 28 december 2026
23. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
24. [openclaw: the main session and home](https://docs.openclaw.ai/concepts/main-session.md), checked 29 december 2026
25. [openclaw: default agent](https://docs.openclaw.ai/concepts/multi-agent.md), checked 29 december 2026
26. [openclaw: disabling the shell tool](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
27. [openclaw: available tools in chat](https://docs.openclaw.ai/tools/slash-commands.md), checked 29 december 2026
28. [openclaw: sandboxing](https://docs.openclaw.ai/gateway/sandboxing.md), checked 28 december 2026
29. [openclaw: agent workspace](https://docs.openclaw.ai/concepts/agent-workspace.md), checked 28 december 2026
30. [openclaw: docker sandbox defaults](https://docs.openclaw.ai/gateway/sandboxing/docker-backend.md), checked 29 december 2026
31. [openclaw: messaging across conversations](https://docs.openclaw.ai/gateway/security/tool-permissions.md), checked 29 december 2026
32. [openclaw: late recurring announcements](https://docs.openclaw.ai/automation/cron-jobs/managing-jobs.md), checked 29 december 2026
33. [openclaw: interrupted scheduled runs](https://docs.openclaw.ai/automation/cron-jobs/how-it-works.md), checked 29 december 2026
34. [openclaw: hosting faq](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting.md), checked 28 december 2026
35. [openclaw: heartbeat migration](https://docs.openclaw.ai/gateway/heartbeat.md), checked 28 december 2026
36. [openclaw: private conversation recall defaults](https://docs.openclaw.ai/reference/memory-config.md), checked 29 december 2026
37. [openclaw: default memory embedding provider](https://docs.openclaw.ai/concepts/memory-builtin.md), checked 29 december 2026
38. [openclaw: missing prices in usage totals](https://docs.openclaw.ai/concepts/usage-tracking.md), checked 29 december 2026
39. [openclaw: background skill reviews](https://docs.openclaw.ai/tools/self-learning.md), checked 29 december 2026
40. [openclaw: automatic gateway updates](https://docs.openclaw.ai/install/updating/automatic-updates.md), checked 29 december 2026
41. [openclaw: verified backup](https://docs.openclaw.ai/cli/backup.md), checked 29 december 2026
42. [openclaw: jobs linked to deleted chats](https://docs.openclaw.ai/automation/cron-jobs/delivery.md), checked 29 december 2026

## read next

- [**do you need a mac mini for openclaw?** a sleeping mac can miss a job.](https://dusk.bot/guides/openclaw-mac-mini)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
