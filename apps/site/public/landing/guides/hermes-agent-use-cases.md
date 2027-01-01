---
title: "5 Hermes Agent use cases with prompts to copy"
description: "Try five Hermes Agent jobs, from a morning journal to a pull request. See what to connect, when to review the work and how many runs to expect."
url: https://dusk.bot/guides/hermes-agent-use-cases
---

# what can hermes agent do?

hermes agent can turn daily briefs into a journal, sort email, research and write a report, open pull requests and monitor services. [1] try a brief first.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-use-cases#how-made)

paste tomorrow's plans and ask hermes to put them in time order and flag missing details. you don't need calendar access. [2]

## what should i ask hermes to do, and how often will it run?

these are example schedules for a full week. zero means you start the job yourself. a scheduled run can delegate more work or run a script without calling a model. [4] [5]

all three schedules need a running gateway. run `hermes gateway` in another terminal and leave it open. [19] on linux or macos, install a background service with `hermes gateway install` and start it with `hermes gateway start`. [20] [18]

if you need a [model](https://dusk.bot/guides/best-model-for-hermes-agent), choose one with `hermes model` first. [21] open the interactive terminal with `hermes --tui` for the prompts below. it needs node.js 20 or later. if it won't open, run `hermes doctor` to verify the version. [13]

| job | what to ask | what it needs | what you review | when it starts | scheduled starts a week |
| --- | --- | --- | --- | --- | --- |
| morning journal [1] [3] | save today's plans as a dated note | file access and a writable folder | missing details | weekdays at 9am | 5 |
| inbox triage [7] [8] [14] | draft the replies i owe today | gmail through nous and memory | deadlines and reply text | on request | 0 |
| research draft [3] [4] [6] | compare the release notes with the help article | web search and delegation | quotes and source links | mondays at 9am | 1 |
| pull request [1] [9] [10] | plan a bug fix and add a test | a git repository and a signed-in github cli | plan, changes and test results | on request | 0 |
| service monitor [5] [11] [12] | alert me if any site fails | public health urls, python and discord | script and alert channel | every 30 minutes | 336 |

see also: [hermes vs claude code](https://dusk.bot/vs/hermes-agent-vs-claude-code), [grok bot prompts](https://dusk.bot/guides/grok-bot-prompts)

## how do i turn a morning brief into a journal?

**give each day its own file so you can look back at what was still open on monday.** [22]

try the format in chat first with the plans from the hermes starter exercise. [2]

```
sort these plans by time. list missing details separately.
dinner at 19:00, address to come. cake pickup at 16:00.
library books due by noon.
```

the books should come first. the dinner address belongs under missing details. if hermes fills it in, ask which note mentioned it. [2]

put your own dated plans in a file called `notes.md` inside a writable folder. replace `[notes folder]` with its full path. each scheduled run starts fresh, so include the instructions again. [3] [23]

```
weekdays at 9am, use [notes folder] as the working directory.
use the file toolset with no_mcp.
read today's plans from notes.md. put timed items in order.
list missing details separately. save a new markdown file named
for today's date. if it exists, leave it alone. deliver locally.
```

review the schedule and model on the approval card. hermes asks before saving a job with file-writing tools in interactive chat. [3]

keep the journal separate from the usual cron output folder. hermes keeps the newest 50 cron output files per job by default. [23]

## what should my inbox assistant remember?

**save your rule for spotting urgent mail. leave individual deadlines in the messages.** [22] [14]

asking for drafts alone won't stop hermes from sending mail. each tool defaults to `allow`. [24] for a first pass without mailbox access, paste a redacted thread into chat.

before connecting gmail, add this rule to `~/.hermes/config.yaml`. it asks before running any hosted gmail tool with `send` in its name. [7] [24]

```
approvals:
  tools:
    "connectors__gmail__*send*": ask
```

ask hermes to connect your gmail account as `work` and follow the link. the hosted connector uses a nous identity. by default, connecting your first app creates one if needed. [7]

ask hermes to use `tool_search` to list gmail's send tools without calling them. replace `<tool>` below with each full name, including `connectors__gmail__`. [7]

```
hermes approvals test --tool '<tool>' --args '{}'
```

look for `ask`. the test sends nothing. if you see `allow`, add that exact tool name under `approvals.tools` with the value `ask` and test again before continuing. [24]

the memory tool writes immediately by default. [25] type `/memory approval on` to review new entries first. [14]

```
use the memory tool to save this preference to my profile:
put replies due today first and quote the line that sets the deadline.
apply that rule to unread gmail in work. draft replies here only.
don't send or change any mail.
```

if the save is pending, type `/memory pending` and read the entry. use its id in `/memory approve <id>` if it contains the preference alone. [14]

## how do i split the research and keep the final edit?

**give each research task a separate source and ask for the evidence alongside the draft.** [22] [4]

try this when a product update might have made your help article wrong. replace both addresses with the pages you want compared.

```
every monday 9am, use web and delegation with no_mcp.
delegate two parallel tasks. find changes from the past week in
[release notes url]. separately, find the current instructions at
[help article url]. have each task return quotes and links.
compare them. draft a correction for each outdated instruction.
if a source is missing, name it and stop. deliver locally.
```

the scheduled job waits for both tasks. each spends tokens, and the default puts no cap on how many turns each can take. [4] [26]

if the job can't search, ask hermes to check for `web` in the job's `enabled_toolsets`. [6] that list overrides the `cron` settings in `hermes tools`. [23] an empty `enabled_toolsets` list gives a job no tools. a nonempty list normally includes enabled mcp servers too. `no_mcp` excludes them. [23]

open the links before accepting a correction. if an editor needs to pick up the draft after a restart, use a [kanban card](https://dusk.bot/guides/hermes-agent-kanban) for the handoff. [1]

## how do i see the plan before hermes opens a pull request?

**use `/plan [task]` to get a written plan before implementation.** [27]

in a turn you request, hermes can push and merge without another prompt. keep repository write access off until you're ready to publish. [24]

1. from your git repository, run `hermes --tui -w` for a separate branch and working folder. [16] [9]
2. send `/plan [task]` with the bug and a way to reproduce it in place of `[task]`. look in `.hermes/plans/` for the plan. [15]
3. once you agree, ask it to implement the plan, add a regression test and run it. ask it to leave changes unstaged. type `/diff` to inspect those changes and new files. [15]
4. sign in to github with `gh auth login` using an account that can push the branch. [10] then send the message below. [22]

```
commit only the fix and its test. push this branch and open a pull
request. include the test result and return the link. leave the
merge to me.
```

when you quit, hermes can remove a clean, pushed worktree. keep copies of important ignored files elsewhere. even a worktree archive leaves those files out. [16] [9]

## can hermes watch several services without a model call each time?

**yes. have a script write the alert itself.** [23]

in a channel where you've [connected discord](https://dusk.bot/guides/hermes-agent-discord), send `/sethome` to make it the destination for alerts. choose a channel where the bot has **Send Messages** permission. [12]

```
write a python script to visit each public health url in [list] once.
report connection errors, timeouts and http errors with the service
name. print nothing if all respond successfully. schedule it as a
script-only job every 30 minutes. deliver to my discord home channel.
```

read the script on the approval card before saving. it will run unattended. [3] a successful script with empty output sends no message. if the script itself fails or times out, hermes sends an error alert. [5]

use this for external services. a monitor running inside the hermes gateway can't warn you that the gateway itself went down. [5]

## how many runs should i budget for each week?

**the monitor accounts for 336 scheduled starts and uses no model tokens on those runs.** [5] [11]

here's a full week on the example schedules, excluding setup chats, manual runs and retries. recurring schedules keep going by default. [3] [4]

```
monitor      2 starts an hour × 24 hours × 7 days = 336
journal      1 start per weekday × 5 weekdays = 5
research     1 start on monday = 1
scheduled    336 + 5 + 1 = 342 starts
agent runs   5 briefs + 1 research draft = 6
delegated    1 research draft × 2 tasks = 2 extra tasks
```

a model pinned to the journal or research job takes priority over `cron.model`. if neither is set, the job uses your main model at run time. [23] set `cron.model` to keep chat model changes from affecting unpinned jobs. [3]

changing the delivery address can change the [model bill](https://dusk.bot/ai-plans/hermes-agent). choose `bot-chat` and each delivery starts a full agent turn. [23]

use `/usage` for the current chat's token count and `/agents` for a breakdown of delegated work in that session. [13]

## questions

### can one hermes specialist handle several accounts?

yes. in the interactive terminal, type `/connectors` and press `a` to add an account. pick the app, enter a name and open the link. [15] there's no default account. when all active accounts have names, hermes must name one. a missing or invalid choice returns the valid names. [17]

### why didn't my scheduled report arrive?

run `hermes cron list` to find the job id, state and next start. use `hermes cron status` to see if the scheduler is running. [3] if it's down, run `hermes gateway` in another terminal and leave it open. [18] if the job ran, use `hermes cron runs <job_id>` to distinguish a failed delivery from a silent run. [3]

### does a test run use up the next scheduled run?

no, provided you start it early. a manual run can write files and send real alerts. review the destination before using `hermes cron run <job_id_or_name>` with your job id. if the job is already due, that run counts as the scheduled one. [23]

### how do i pause scheduled work without losing the jobs?

use `hermes cron pause <job_id_or_name>` for one job. `hermes pause` holds new scheduled work, kanban dispatch and gateway turns, including interactive chats. [3] [21] active runs finish and manual triggers still work. due work can catch up after you run `hermes resume` again. [3]

## sources

1. [hermes on recurring journals, inbox assistants and team workflows](https://hermesagent.com/docs/user-guide/features/kanban), checked 29 december 2026
2. [hermes first-week planning and memory exercises](https://hermesagent.com/docs/getting-started/first-week), checked 29 december 2026
3. [hermes scheduled tasks, approvals, delivery and run history](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
4. [hermes on parallel research and delegated work](https://hermesagent.com/docs/user-guide/features/delegation), checked 29 december 2026
5. [hermes script-only jobs and alert delivery](https://hermesagent.com/docs/guides/cron-script-only), checked 29 december 2026
6. [hermes file, web, memory and delegation tools](https://hermesagent.com/docs/reference/toolsets-reference), checked 29 december 2026
7. [hermes hosted connectors and account authorization](https://hermesagent.com/docs/user-guide/features/tool-search), checked 29 december 2026
8. [hermes bundled inbox triage and github skills](https://hermesagent.com/docs/reference/skills-catalog), checked 29 december 2026
9. [hermes git worktrees, cleanup and recovery](https://hermesagent.com/docs/user-guide/git-worktrees), checked 29 december 2026
10. [hermes github setup and command-line authentication](https://hermesagent.com/docs/guides/github-pr-review-agent), checked 29 december 2026
11. [hermes automation examples for uptime monitoring and research](https://hermesagent.com/docs/guides/automation-blueprints), checked 29 december 2026
12. [hermes discord permissions and home channel](https://hermesagent.com/docs/user-guide/messaging/discord), checked 29 december 2026
13. [hermes interactive terminal requirements and usage panels](https://hermesagent.com/docs/user-guide/tui), checked 29 december 2026
14. [hermes on saving preferences and approving memory writes](https://hermesagent.com/docs/getting-started/memory-explained), checked 29 december 2026
15. [hermes planning, account and file review commands](https://hermesagent.com/docs/reference/slash-commands), checked 29 december 2026
16. [hermes terminal sessions and worktree cleanup on quit](https://hermesagent.com/docs/user-guide/cli), checked 29 december 2026
17. [hermes on choosing between connected accounts](https://hermesagent.com/docs/user-guide/features/tool-gateway), checked 29 december 2026
18. [hermes troubleshooting for missed schedules and missing reports](https://hermesagent.com/docs/guides/cron-troubleshooting), checked 29 december 2026
19. [hermes: scheduled jobs and the gateway](https://hermesagent.com/docs/guides/cron-troubleshooting.md), checked 29 december 2026
20. [hermes: gateway service installation](https://hermesagent.com/docs/user-guide/messaging.md), checked 29 december 2026
21. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
22. [hermes: kanban](https://hermesagent.com/docs/user-guide/features/kanban.md), checked 28 december 2026
23. [hermes: scheduled task context](https://hermesagent.com/docs/user-guide/features/cron.md), checked 29 december 2026
24. [hermes: security](https://hermesagent.com/docs/user-guide/security.md), checked 28 december 2026
25. [hermes: memory write approval](https://hermesagent.com/docs/getting-started/memory-explained.md), checked 29 december 2026
26. [hermes: delegated task limits](https://hermesagent.com/docs/user-guide/features/delegation.md), checked 29 december 2026
27. [hermes: planning command](https://hermesagent.com/docs/reference/slash-commands.md), checked 29 december 2026

## read next

- [**how much does n8n cost?** a whole workflow counts as one execution.](https://dusk.bot/ai-plans/n8n)
- [**how much does zapier cost?** one lead can use several tasks.](https://dusk.bot/ai-plans/zapier)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**how to connect zapier mcp and limit what it can do** find the email without sending one.](https://dusk.bot/mcp/zapier)
- [**what’s the difference between an ai agent and agentic ai?** a single agent can be agentic.](https://dusk.bot/vs/ai-agent-vs-agentic-ai)
- [**what's the difference between grok bot and grok?** grok bot can sign in and fetch the invoice.](https://dusk.bot/vs/grok-bot-vs-grok)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
