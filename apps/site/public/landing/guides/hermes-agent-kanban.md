---
title: "Set up Hermes Agent Kanban with three linked cards"
description: "Link a brief, draft and review in Hermes Agent Kanban. See what a worker receives, diagnose a stalled card and fix a finished job without losing its history."
url: https://dusk.bot/guides/hermes-agent-kanban
---

# how do i use kanban in hermes agent?

hermes agent kanban is a shared task board that survives restarts. [9]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-kanban#how-made)

create a card with `hermes kanban create`, choose a worker with `--assignee` and use `--parent` to make it wait for another card's result. [2] a running gateway can start ready work automatically. [9] see the board with `hermes kanban list` in a terminal or `/kanban list` in chat. [9]

## what goes on the first three cards?

**give the reviewer the brief as well as the draft.** in this example, a library needs a sign for a closed book drop. readers should take returns to the front desk. the brief gives no reopening date.

make the outline and draft parents of the review card. the reviewer gets both summaries and can catch a date the writer made up. [2] [9]

| card title | starts with | what to do | done when |
| --- | --- | --- | --- |
| outline [3] | the library brief | put the closure first, then say where to go | the summary preserves the brief and the outline |
| draft [3] | the outline summary | write a sign someone can read at the book drop | the summary contains the full sign |
| review [1] [3] | both earlier summaries | compare the sign with the brief | the summary gives the final wording and any corrections |

## how do i create a board and switch back to it?

**use `--switch` to make the new board active when you create it.** [9] [2]

run `hermes kanban boards list` in your terminal. a fresh install shows `default`. you can skip `hermes kanban init` because the first kanban command handles setup. [1] [3]

for a new board called `library`, run these commands. look for the board name, database path and task counts. [2] [10]

```
hermes kanban boards create library --switch
hermes kanban boards show
```

to return to an existing board, run `hermes kanban boards switch library` or `hermes kanban boards switch default` in your terminal. [1] the examples below use `--board library` so they work even if another board is active. [2]

when everyone has finished, `hermes kanban boards rm library` archives the board. you can restore it by moving its folder back. for permanent deletion with no recovery, add `--delete`. [10] [1]

## where does hermes store my cards, and who can read them?

**any agent on the board can read and comment on your cards.** keep private client notes and keys out of briefs and summaries. [1] [4]

hermes keeps a separate sqlite database for each board. [3]

- `default` uses `~/.hermes/kanban.db` [11]
- `library` uses `~/.hermes/kanban/boards/library/kanban.db` [2]

a worker's kanban tools see only its assigned board. [9] its terminal runs locally by default, with your account's file access. [1] [12]

if a dangerous command would trigger an approval prompt, the worker's default `approvals.single_query_mode` setting of `deny` blocks it. [4] [7]

see also: [hermes vs opencode](https://dusk.bot/vs/hermes-agent-vs-opencode)

## how do i make the draft wait for the outline?

**give the draft an outline to wait for.** add `--parent` when you create the draft. once a worker has started it, adding the link is too late. [1]

run `hermes kanban assignees` to see agent names. these examples use `default` on a single install. if separate hermes installations share the database, use unique names. each has a `default` and the wrong one could claim the card. [1] [2]

if you haven't connected a [model](https://dusk.bot/guides/best-model-for-hermes-agent), run `hermes model` in your terminal first. [10] a running gateway can start the outline as soon as you create it. [9]

**outline.** run this first in bash or zsh, then copy the `id` from the response without its quotes. [3]

```
hermes kanban --board library create "outline" \
  --assignee default \
  --body "the book drop is closed. return books at the front desk. no reopening date is known. include this brief and an outline for the sign in your completion summary." \
  --json
```

**draft.** replace `OUTLINE_ID` with that id. save the draft's own `id` for the review. [2] [3]

```
hermes kanban --board library create "draft" \
  --assignee default \
  --parent OUTLINE_ID \
  --body "write the sign from the outline. put the full text in your completion summary. a separate card handles review." \
  --json
```

**review.** replace both ids. repeating `--parent` gives the reviewer both summaries. [2] [9]

```
hermes kanban --board library create "review" \
  --assignee default \
  --parent OUTLINE_ID --parent DRAFT_ID \
  --body "compare the draft with the brief. remove unsupported details. put the final sign and any corrections in your completion summary." \
  --json
```

save the review id and run `hermes kanban --board library list` to see the cards. while the outline is unfinished, the others wait. a card whose parents have already finished starts in `ready`. [2] [9]

see also: [hermes agent dashboard](https://dusk.bot/guides/hermes-agent-dashboard), [uninstall hermes](https://dusk.bot/guides/uninstall-hermes-agent)

## what starts the work?

**the gateway looks for ready cards every 60 seconds by default, as of 30 december 2026.** it checks every board, so switching boards won't pause work. [9] [2]

run `hermes gateway list` to see what's running. starting the full gateway also connects configured messaging channels and lets scheduled jobs run when due. [2] [6]

- if the full gateway is already running, you can go straight to watching the cards. [1]
- for a stopped background service on linux or macos, run `hermes gateway start` in your terminal. [2]
- without a service, run `hermes gateway run` in another terminal and leave it open. use this on wsl too. [2]

for live updates, run `hermes kanban --board library watch` in a spare terminal. look for the outline to finish before the draft starts. [1] [3]

## how do i see what the reviewer received?

**use `context` to read the reviewer's instructions and `runs` to read what it wrote.** replace `REVIEW_ID` with the last id you saved. [10] [2]

```
hermes kanban --board library context REVIEW_ID
hermes kanban --board library runs REVIEW_ID --json
```

after the draft finishes, look under **Parent task results** for the brief and the draft. once review is `done`, read the completed run's `summary` for the final sign. [1] [3]

look for a reader's next step. if the sign says the drop is closed but leaves out the front desk, the job still needs work. the board can say `done` either way.

hermes gives workers their tools automatically. [9] `kanban_show` reads the card, earlier attempts and comments. [1] `kanban_complete` saves the handoff. a worker missing information can ask for help with `kanban_block` instead. [4]

## how do i change a sign after the review card is done?

**create a follow-up card and make the finished review its parent.** the next worker gets the review summary. add anything you learned since then to the new card itself. [1] [9]

say the library moves returns to the side entrance after you approve the sign. first read the review summary. does it include the sign itself? if it only says the review passed, copy the approved text into the new brief.

replace `REVIEW_ID` before running this example. a running gateway can pick up the new card straight away. [1] [9]

```
hermes kanban --board library create "move book returns" \
  --assignee default \
  --parent REVIEW_ID \
  --body "returns now go to the side entrance. replace the old location in the approved sign. keep the closure. add no reopening date. include the revised sign in your completion summary." \
  --json
```

the old review explains why the first sign sent people to the front desk. the new card records when that instruction changed. [1]

**what reaches the new worker?**

1. **finished review** the old sign directs readers to the front desk
2. **new card** the brief moves returns to the side entrance
3. **your final read** look for the new location and no reopening date

the worker reads the old summary alongside your new instructions. [1]

## why is a card stuck?

**a card that hasn't reached `ready` can be waiting for a parent. a `ready` card is waiting for the dispatcher.** [3]

read the events on the stuck card. replace `CARD_ID` with its task id, including the `t_` prefix. [1] [2]

```
hermes kanban --board library show CARD_ID
hermes kanban --board library diagnostics
```

**the review card hasn't reached `ready`.** look at the draft first. if it's blocked, resolve that before touching review. [9]

by default, diagnostics flags a `ready` card nobody claims within 30 minutes as `stranded_in_ready`. [13]

**`ready` with `skipped_nonspawnable`.** the name might be wrong, the installation might exclude that worker or a plugin might run it elsewhere. hermes won't choose a substitute. [13] [1] pick a name from `hermes kanban assignees` and use it for `PROFILE_NAME` in `hermes kanban --board library assign CARD_ID PROFILE_NAME` [2]

**`ready` with the right name.** look for `kanban.dispatch_profiles` in diagnostics. omitting the key allows any existing agent. an empty list, a blank value or `null` means this installation claims nothing. [9] [1]

**the gateway is running and the assignee is right.** run `hermes kanban --board library dispatch --dry-run` and look for `Guarded (<reason>): <task id>`. reasons include a rate limit, an authentication error or a recent successful run. [9] [2]

**`blocked` with `gave_up`.** hermes blocks the card after `kanban.failure_limit` consecutive failures to start a worker, 2 by default. fix the cause, then run `hermes kanban --board library unblock CARD_ID` to resume retries. [11] [1]

**`blocked` for missing information.** replace `YOUR_ANSWER` with your answer, keeping the quotes. the next worker reads your comment when it picks the task back up. [2]

```
hermes kanban --board library comment CARD_ID "YOUR_ANSWER"
hermes kanban --board library unblock CARD_ID
```

**the draft needs help, but the help card won't start.** if you made the draft its parent, each task now waits for the other. put the draft id in the help card's description instead. to remove an accidental dependency, first confirm which card should start. removing the link can release work immediately. [1]

replace `DRAFT_ID` and `HELP_ID` below. the waiting help card goes last. [1]

```
hermes kanban --board library unlink DRAFT_ID HELP_ID
```

**which card needs attention first?**

**waiting for a parent**

- read the unfinished parent's last comment
- resolve a missing detail there first

**ready**

- confirm the gateway is running
- inspect the assignee and dispatch rules

**blocked**

- read the reason on the card
- answer or repair the problem before resuming

the board's events distinguish a dependency from a failed attempt. [1]

## when should i use /kanban in chat?

**use `/kanban --board library list` to see progress while your agent is busy.** gateway chats process board commands immediately. [5]

if you create a card in a gateway chat, `/kanban create` subscribes that chat by default. when work finishes or blocks, `notify+wake` sends a message and can start another agent turn. [1] [9]

to keep the result out of a group chat, create the card in a terminal. that won't subscribe the group. [1]

## questions

### why does hermes desktop show a different board?

desktop remembers its own selection. on the **Kanban** page, choose **Board** beside the title and pick `library` from the list. this leaves the terminal's current board alone. [1]

### can i keep the draft as a file?

yes. ask the worker to include the file in `artifacts` when it calls `kanban_complete` so hermes saves a copy as an attachment. hermes deletes the default `scratch` folder on completion. don't count on recovering files left only there. [9] [1]

### can hermes split a brief into cards for me?

yes. add `--triage` to `hermes kanban create` with a title. by default the gateway asks a model to split triage work into tasks and choose agents automatically. set `kanban.auto_decompose` to `false` to leave those cards waiting for you. [1] [2]

### does hermes send kanban usage data to nous?

sharing usage metrics is off by default. if you opt in, they can include when you first used a kanban tool. choose **No thanks** at setup or set `telemetry.shared_metrics.send` to `false` to stop future uploads. that leaves earlier uploads in place. [8]

## sources

1. [hermes kanban boards, worker tools and task handoffs](https://hermesagent.com/docs/user-guide/features/kanban), checked 30 december 2026
2. [hermes terminal commands for boards, tasks and the gateway](https://hermesagent.com/docs/reference/cli-commands), checked 30 december 2026
3. [hermes tutorial on linked tasks and completion summaries](https://hermesagent.com/docs/user-guide/features/kanban-tutorial), checked 29 december 2026
4. [hermes worker assignments, reviews and failure events](https://hermesagent.com/docs/user-guide/features/kanban-worker-lanes), checked 29 december 2026
5. [hermes slash commands in chat](https://hermesagent.com/docs/reference/slash-commands), checked 29 december 2026
6. [hermes on what starts with the full gateway](https://hermesagent.com/docs/user-guide/features/web-dashboard), checked 29 december 2026
7. [hermes security and approval rules for unattended work](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
8. [hermes usage metrics and sharing with nous](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
9. [hermes: kanban](https://hermesagent.com/docs/user-guide/features/kanban.md), checked 28 december 2026
10. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
11. [hermes: kanban tutorial](https://hermesagent.com/docs/user-guide/features/kanban-tutorial.md), checked 29 december 2026
12. [hermes: file access on the local backend](https://hermesagent.com/docs/user-guide/profiles.md), checked 29 december 2026
13. [hermes: stranded task detection](https://hermesagent.com/docs/user-guide/features/kanban-worker-lanes.md), checked 29 december 2026

## read next

- [**what can hermes agent do?** start with tomorrow's plans.](https://dusk.bot/guides/hermes-agent-use-cases)
- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**a todoist bot for deciding what gets tomorrow morning** pick a first task without moving every date.](https://dusk.bot/integrations/todoist)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
