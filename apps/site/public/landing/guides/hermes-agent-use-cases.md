---
title: "5 Hermes Agent use cases with prompts to copy"
description: "Try five Hermes Agent prompts. Catch a calendar clash, draft a reply without inbox access or send Discord alerts only when a service fails."
url: https://dusk.bot/guides/hermes-agent-use-cases
---

# what can hermes agent do?

hermes agent can turn notes into a morning brief, sort email, research a report, open a pull request or monitor a service. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-use-cases#how-made)

try a morning brief by pasting your plans into chat and asking hermes to flag conflicts and missing details. you can leave your calendar disconnected. [2] to run it every morning, keep the gateway running. [20]

## what should i ask hermes to do, and how often will it run?

**try the brief and the email draft by hand before connecting any accounts.** [2] here are example schedules for a full week. zero means you start the job yourself. a scheduled run can delegate more work or run a script without calling a model. [4] [5]

| job | what to ask | what it needs | what you review | when it starts | scheduled starts a week |
| --- | --- | --- | --- | --- | --- |
| morning journal [1] [3] | save today's plans as a dated note | file access and a writable folder | missing details | weekdays at 9am | 5 |
| inbox triage [7] [8] [14] [2] | draft the replies i owe today | a pasted thread, or gmail through nous and memory | deadlines and reply text | on request | 0 |
| research draft [3] [4] [6] | compare the release notes with the help article | web search and delegation | quotes and source links | mondays at 9am | 1 |
| pull request [1] [9] [10] | plan a bug fix and add a test | a git repository and a signed-in github cli | plan, changes and test results | on request | 0 |
| service monitor [5] [11] [12] | alert me if any site fails | public health urls, python and discord | script and alert channel | every 30 minutes | 336 |

see also: [hermes vs claude code](https://dusk.bot/vs/hermes-agent-vs-claude-code)

## how do i turn a morning brief into a journal?

**give each day its own file so you can look back at what was still open on monday.** [21]

if you need a [model](https://dusk.bot/guides/best-model-for-hermes-agent), choose one with `hermes model` first. [22] open the interactive terminal with `hermes --tui` for the prompts below. it needs node.js 20 or later. if it won't open, run `hermes doctor` to verify the version. [13]

try this example in chat. include the old appointment and the correction to see which one hermes uses. [2]

```
make a brief from these notes alone. use the latest correction.
list confirmed times in order. flag clashes and unanswered questions.
train out of town at 09:40. local print pickup was set for 09:00.
update from printer: collect at 09:45 instead. platform unknown.
leave the bookings alone.
```

the train now leaves before pickup. a useful brief flags the clash and leaves the platform blank. reject any version that still sends you to the printer at 09:00.

the scheduled jobs in the table need a running gateway. run `hermes gateway` in another terminal and leave it open. [20] alternatively, on linux or macos, install a background service with `hermes gateway install` and start it with `hermes gateway start`. [23] [18]

put your own dated plans in a file called `notes.md` inside a writable folder. replace `[notes folder]` with its full path. each scheduled run starts fresh, so include the instructions again. [3] [24]

```
weekdays at 9am, use [notes folder] as the working directory.
use the file toolset with no_mcp.
read today's plans from notes.md. put timed items in order.
flag clashes and list missing details separately. save a new markdown file named
for today's date. if it exists, leave it alone. deliver locally.
```

review the schedule and model on the approval card. hermes asks before saving a job with file-writing tools in interactive chat. [3]

keep the journal separate from the usual cron output folder. hermes keeps the newest 50 cron output files per job by default. [24]

see also: [grok bot prompts](https://dusk.bot/guides/grok-bot-prompts)

**what belongs in the revised brief?**

**keep**

- 09:40 train
- 09:45 printer pickup

**resolve**

- can someone collect the prints?
- which platform?

**leave out**

- the old 09:00 pickup
- a guessed platform

example from the notes above. sort the latest times before looking for a clash.

## what should my inbox assistant remember?

**save your rule for spotting urgent mail. leave individual deadlines in the messages.** [21] [14]

asking for drafts alone won't stop hermes from sending mail. each tool defaults to `allow`. [25] for a first pass without mailbox access, paste a redacted thread into chat. [2]

```
use only this example email. draft a reply here. use no tools.
quote the exact deadline before your draft. flag any missing details.

please confirm the print run by noon today. we can hold your slot
until then. we still need the final quantity.
```

you owe an answer by noon. you don't know how many copies to order. a useful draft asks how late you can confirm the quantity without losing the slot.

before connecting gmail, add this rule to `~/.hermes/config.yaml`. it asks before running any hosted gmail tool with `send` in its name. [7] [25]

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

look for `ask`. the test sends nothing. if you see `allow`, add that exact tool name under `approvals.tools` with the value `ask` and test again before continuing. [25]

the memory tool writes immediately by default. [26] type `/memory approval on` to review new entries first. [14]

```
use the memory tool to save this preference to my profile:
put replies due today first and quote the line that sets the deadline.
apply that rule to unread gmail in work. draft replies here only.
don't send or change any mail.
```

if the save is pending, type `/memory pending` and read the entry. use its id in `/memory approve <id>` if it contains the preference alone. [14]

## how do i split the research and keep the final edit?

**give each research task a separate source and ask for the evidence alongside the draft.** [21] [4]

try this when a product update might have made your help article wrong. replace both addresses with the pages you want compared.

```
every monday 9am, use web and delegation with no_mcp.
delegate two parallel tasks. find changes from the past week in
[release notes url]. separately, find the current instructions at
[help article url]. have each task return quotes and links.
compare them. draft a correction for each outdated instruction.
if a source is missing, name it and stop. deliver locally.
```

the scheduled job waits for both tasks. each spends tokens, and the default puts no cap on how many turns each can take. [4] [27]

if the job can't search, ask hermes to check for `web` in the job's `enabled_toolsets`. [6] that list overrides the `cron` settings in `hermes tools`. [24] an empty `enabled_toolsets` list gives a job no tools. a nonempty list normally includes enabled mcp servers too. `no_mcp` excludes them. [24]

open the links before accepting a correction. if an editor needs to pick up the draft after a restart, use a [kanban card](https://dusk.bot/guides/hermes-agent-kanban) for the handoff. [1]

## how do i see the plan before hermes opens a pull request?

**use `/plan [task]` to get a written plan before implementation.** [28]

in a turn you request, hermes can push and merge without another prompt. keep repository write access off until you're ready to publish. [25]

1. from your git repository, run `hermes --tui -w` for a separate branch and working folder. [16] [9]
2. send `/plan [task]` with the bug and a way to reproduce it in place of `[task]`. look in `.hermes/plans/` for the plan. [15]
3. once you agree, ask it to implement the plan, add a regression test and run it. ask it to leave changes unstaged. type `/diff` to inspect those changes and new files. [15]
4. sign in to github with `gh auth login` using an account that can push the branch. [10] then send the message below. [21]

```
commit only the fix and its test. push this branch and open a pull
request. include the test result and return the link. leave the
merge to me.
```

when you quit, hermes can remove a clean, pushed worktree. keep copies of important ignored files elsewhere. even a worktree archive leaves those files out. [16] [9]

## can hermes watch several services without a model call each time?

**yes. have a script write the alert itself.** [24]

in a channel where you've [connected discord](https://dusk.bot/guides/hermes-agent-discord), send `/sethome` to make it the destination for alerts. choose a channel where the bot has **Send Messages** permission. [12]

```
write a python script to visit each public health url in [list] once.
report connection errors, timeouts and http errors with the service
name. print nothing if all respond successfully. schedule it as a
script-only job every 30 minutes. deliver to my discord home channel.
```

read the script on the approval card before saving. it will run unattended. [3] a successful script with empty output sends no message. if the script itself fails or times out, hermes sends an error alert. [5]

use this for external services. a monitor running inside the hermes gateway can't warn you that the gateway itself went down. [5]

**how can a monitor stay quiet all week?**

1. **scheduled start** gateway starts the script every half hour
2. **script** contact each service and print only problems
3. **discord** no message if the script succeeds and prints nothing

example with direct delivery. choosing `bot-chat` adds a model turn for each delivery. [5] [24]

## how many runs should i budget for each week?

**budget for 342 scheduled starts in a full week. the script handles 336 of them without a model call.** [5] [11]

here's a full week on the example schedules, excluding setup chats, manual runs and retries. recurring schedules keep going by default. [3] [4]

```
monitor      2 starts an hour × 24 hours × 7 days = 336
journal      1 start per weekday × 5 weekdays = 5
research     1 start on monday = 1
scheduled    336 + 5 + 1 = 342 starts
agent runs   5 briefs + 1 research draft = 6
delegated    1 research draft × 2 tasks = 2 extra tasks
```

a model pinned to the journal or research job takes priority over `cron.model`. if neither is set, the job uses your main model at run time. [24] set `cron.model` to keep chat model changes from affecting unpinned jobs. [3]

changing the delivery address can change the [model bill](https://dusk.bot/ai-plans/hermes-agent). choose `bot-chat` and each delivery starts a full agent turn. [24]

use `/usage` for the current chat's token count and `/agents` for a breakdown of delegated work in that session. [13]

## why didn't i get an alert?

**look at the run before you repeat it.** a quiet monitor can mean all the sites answered, or the report never reached you. [5] [24]

run `hermes cron list` to find the job id. replace `JOB_ID` below. these commands show the scheduler's health and your job's recent runs. [24] [3]

```
hermes cron status
hermes cron runs JOB_ID
```

| what you find | what to do |
| --- | --- |
| no run at the expected time | if the gateway is down, run `hermes gateway` in another terminal and leave it open. [18] |
| a successful script with no output | read the script. in this example, success on every site means silence. [5] |
| `delivery_failed` | read the reason in `hermes cron list`. fix delivery before running the script again. [24] |
| a script error or timeout | look for the error alert, then repair the script or its environment. [5] |

a long outage leaves a gap in your record. as of 30 december 2026, the local scheduler normally catches up once for a missed recurring job. it can't tell you whether a site was up during the gap. [24]

## questions

### can one hermes specialist handle several accounts?

yes. in the interactive terminal, type `/connectors` and press `a` to add an account. pick the app, enter a name and open the link. [15] there's no default account. when all active accounts have names, hermes must name one. a missing or invalid choice returns the valid names. [17]

### will hermes agent run a morning brief with the laptop closed?

only if the gateway is still running. the **While working** setting in hermes desktop lets the laptop sleep between tasks. closing the lid can still put it to sleep even on **Always**. [19] run the gateway on an [awake server](https://dusk.bot/guides/hermes-agent-vps) instead. [20]

### does a test run use up the next scheduled run?

no, provided you start it early. a manual run can write files and send real alerts. review the destination before using `hermes cron run <job_id_or_name>` with your job id. if the job is already due, that run counts as the scheduled one. [24]

### how do i pause scheduled work without losing the jobs?

use `hermes cron pause <job_id_or_name>` for one job. `hermes pause` holds new scheduled work, kanban dispatch and gateway turns, including interactive chats. [3] [22] active runs finish and manual triggers still work. due work can catch up after you run `hermes resume` again. [3]

## sources

1. [hermes on recurring journals, inbox assistants and team workflows](https://hermesagent.com/docs/user-guide/features/kanban), checked 30 december 2026
2. [hermes first-week planning and memory exercises](https://hermesagent.com/docs/getting-started/first-week), checked 30 december 2026
3. [hermes scheduled tasks, approvals, delivery and run history](https://hermesagent.com/docs/user-guide/features/cron), checked 30 december 2026
4. [hermes on parallel research and delegated work](https://hermesagent.com/docs/user-guide/features/delegation), checked 29 december 2026
5. [hermes script-only jobs and alert delivery](https://hermesagent.com/docs/guides/cron-script-only), checked 30 december 2026
6. [hermes file, web, memory and delegation tools](https://hermesagent.com/docs/reference/toolsets-reference), checked 29 december 2026
7. [hermes hosted connectors and account authorization](https://hermesagent.com/docs/user-guide/features/tool-search), checked 30 december 2026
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
19. [hermes desktop sleep settings and lid behavior](https://hermesagent.com/docs/user-guide/desktop), checked 30 december 2026
20. [hermes: scheduled jobs and the gateway](https://hermesagent.com/docs/guides/cron-troubleshooting.md), checked 29 december 2026
21. [hermes: kanban](https://hermesagent.com/docs/user-guide/features/kanban.md), checked 28 december 2026
22. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
23. [hermes: gateway service installation](https://hermesagent.com/docs/user-guide/messaging.md), checked 29 december 2026
24. [hermes: scheduled task context](https://hermesagent.com/docs/user-guide/features/cron.md), checked 29 december 2026
25. [hermes: security](https://hermesagent.com/docs/user-guide/security.md), checked 28 december 2026
26. [hermes: memory write approval](https://hermesagent.com/docs/getting-started/memory-explained.md), checked 29 december 2026
27. [hermes: delegated task limits](https://hermesagent.com/docs/user-guide/features/delegation.md), checked 29 december 2026
28. [hermes: planning command](https://hermesagent.com/docs/reference/slash-commands.md), checked 29 december 2026

## read next

- [**how much does n8n cost?** a whole workflow counts as one execution.](https://dusk.bot/ai-plans/n8n)
- [**how much does zapier cost?** one lead can use several tasks.](https://dusk.bot/ai-plans/zapier)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**what's the difference between grok bot and grok?** grok bot can sign in and fetch the invoice.](https://dusk.bot/vs/grok-bot-vs-grok)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
