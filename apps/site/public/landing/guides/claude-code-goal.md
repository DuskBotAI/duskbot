---
title: "How Claude Code /goal works and when it stops"
description: "Write a Claude Code /goal that can finish, see what the evaluator reads and set a turn limit. Choose between /goal, /loop and a cloud routine."
url: https://dusk.bot/guides/claude-code-goal
---

# how does the claude code /goal command work?

claude code's `/goal` command keeps claude working until a condition you write is met. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-goal#how-made)

a separate model reads the conversation to decide whether claude needs another turn. [1] name the proof you want to see, such as passing test results after the last edit. add a time or turn limit in case the work stalls. [1]

## should i use /goal, /loop or a routine in claude code?

| claude code feature | use it to | what triggers another run? | what to watch for |
| --- | --- | --- | --- |
| `/goal` [1] | fix failing tests now | a separate model reads the conversation and decides claude still has work to do | ask for the test output and set a turn limit. hitting that limit can leave tests failing |
| `/loop` [2] | watch a build that's still running | a delay you set or let claude choose | keep the session running. ask claude to cancel a fixed schedule when you're done |
| cloud scheduled task (formerly a routine) [2] [3] | review each new pull request, even with your laptop closed | a schedule, an api call or a github event | cloud runs use a fresh copy of the repository, so local edits won't be there |

## what do i type after /goal?

put the result you want right after `/goal` in the claude code prompt. work starts as soon as you press enter. [1]

from the docs, read 28 december 2026. [1]

```
/goal all tests in test/auth pass and the lint step is clean
```

ask for fresh results **after the last edit**. if claude fixes a lint error after the tests pass, you still want to know whether the fix broke a test.

here's our wording for the part after `/goal`, using anthropic's example of a 20-turn limit. [1]

```
all tests in test/auth pass as written, with no skips, and lint reports no errors.
show the test count and lint result after the last code change.
if you reach 20 turns first, stop and list what's still failing.
```

replace `test/auth` with your test folder and name the command that runs that suite. from v2.1.354, the condition can be up to 8,000 characters. older versions stop at 4,000, so ask claude to read long logs separately. [7]

claude code allows one active goal per session. sending a new goal replaces the old one. [1]

## which model checks whether the goal is met?

claude code uses the small, fast model configured for your session as the evaluator. `ANTHROPIC_DEFAULT_HAIKU_MODEL` controls that choice and also affects other tasks, including session titles. [1]

the evaluator gets your condition and the conversation so far. it can't open files or run commands. [1] if your test runner saves a report to disk, ask claude to show the results in the conversation. a path alone won't show which tests failed.

claude code normally evaluates each completed turn. if a [subagent](https://dusk.bot/guides/claude-code-subagents) or background shell command is still running, claude code waits. the next turn that ends with no background work gets a verdict. [1]

- **not yet met** means claude takes another turn with the evaluator's reason to guide the work. [1]
- **met** clears the goal. the reason distinguishes success from reaching a limit you set. [1]
- **impossible** clears the goal and records why the evaluator thinks claude can't finish. [1]

press CtrlO in the terminal to see why the evaluator reached its verdict. [1] the evaluator's tokens count toward your usage on top of the main turn. [1]

see also: [openclaw commands](https://dusk.bot/guides/openclaw-commands), [claude code cheat sheet](https://dusk.bot/guides/claude-code-cheat-sheet)

## how do i set a turn limit or stop a goal early?

tell claude when to stop in the goal itself. you can give a turn count or a time limit. [1] the evaluator reads that limit at the end of a turn. don't count on a time limit to interrupt a long command mid-run. [1]

enter `/goal` on its own to see elapsed time and token use. the turn count and latest reason appear after the first evaluation. [1]

```
/goal
```

after a goal ends, the same command can show whether claude finished or hit your limit. if there's work left, set the goal again with a new limit. [1]

to stop an active goal early, enter this in the same session. [1]

```
/goal clear
```

clearing a goal leaves file changes in place. [1] claude code can rewind files it touched with its editing tools. rewind misses files changed only by shell commands. [5]

## why did claude code stop before the goal was met?

claude code can hand control back to you if claude repeatedly answers the evaluator without using a tool. [1] ask claude to run the missing test or read the failure log. your message starts another turn. [1]

after an error, look for a notice in the terminal. in interactive sessions, claude code explains retries and pauses starting with v2.1.269. [1]

- **still active** means claude code will retry a temporary failure like a dropped connection. claude code pauses after three failed automatic retries. [1]
- **paused** can mean you reached a [claude usage limit](https://dusk.bot/ai-plans/claude-limits). once you have access again, send a message to continue. [1]
- **cleared** means you need to set the goal again. fix the cause first, such as an unavailable model or an empty credit balance. [1]

## does /goal let claude run commands without asking?

no. `/goal` does not change your permission mode. [1] in manual mode, claude can still stop to ask permission to run the tests. [1]

in claude code v2.1.283 and later, interactive terminal sessions default to auto mode when available. your settings can override that default. [4] auto mode can approve commands and file edits without asking you. choose manual mode before starting a goal if you want to review those requests. [4]

## what if i want the same job to run again tomorrow?

use a [claude code routine](https://dusk.bot/guides/claude-code-routines) if the job needs to start with your laptop closed. routines are now called cloud scheduled tasks. [3] use `/schedule` to set one up. `/routines` still works as an alias. [8]

claude code offers cloud scheduled tasks in research preview on pro, max, ultra, team and enterprise. claude code rejects cloud schedules that repeat more than once an hour. [3] for shorter waits, `/loop` accepts intervals down to one minute in an open session. [2]

cloud tasks can run shell commands and make changes in connected apps under your name. new cloud sessions start in auto mode when available, so most actions won't wait for your approval. remove any connections the job doesn't need. runs count toward your subscription usage. organizations that enable usage credits can pay for runs beyond that allowance. [3]

## questions

### does a claude code goal survive a restart?

yes, if the goal was active when you left and you [resume the same session](https://dusk.bot/guides/restart-claude-code). claude code resets the goal's timer and turn count when you resume. [1]

### can i run /goal from a script?

yes. claude code's print mode (`-p`) can run the whole goal in one call. [1] the default text output appears only when the run ends. press CtrlC to interrupt it. [1] print mode also accepts `--max-turns` to limit how many turns claude can take. [6]

### can i make the test command decide when claude stops?

yes. use a stop hook, a rule claude code runs when a turn ends. a script in that hook can decide whether to keep going based on the test command's exit code. the hook applies to every session its settings cover. [1]

### why is /goal missing in claude code?

check your version first. `/goal` arrived in claude code v2.1.139. [7] it runs on a stop hook, so the same workspace trust rules apply. the command is unavailable if `disableAllHooks` is true or your organization has set `allowManagedHooksOnly`. [1]

## sources

1. [claude code goals, evaluation and stop rules](https://code.claude.com/docs/en/goal), checked 28 december 2026
2. [claude code loops and scheduling options](https://code.claude.com/docs/en/scheduled-tasks), checked 28 december 2026
3. [claude code cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
4. [claude code permission modes and defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
5. [which file changes claude code can rewind](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
6. [claude code command line flags and turn limits](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
7. [anthropic: claude code changelog](https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md), checked 28 december 2026
8. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026

## read next

- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
