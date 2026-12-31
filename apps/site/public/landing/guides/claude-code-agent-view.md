---
title: "Claude Code agent view commands and shortcuts"
description: "Open Claude Code agent view, find sessions that need a reply and switch between them. Learn when deleting a row can erase uncommitted work."
url: https://dusk.bot/guides/claude-code-agent-view
---

# how do i use agent view in claude code?

run `claude agents` in your terminal to open claude code’s agent view. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-agent-view#how-made)

it lists background sessions across projects on this computer and shows which ones need you. [1] each session draws on your plan’s allowance. [1] select a row and press Space to reply or Enter for the full conversation. [1]

## should i use agent view, subagents or agent teams?

use agent view when you want to give each session its own job and read the results yourself. [2] if you want claude to collect the answers in the conversation you already have open, use a [subagent](https://dusk.bot/guides/claude-code-subagents). [2]

before handing off edits, decide who will push them. in a worktree claude creates, it can commit without asking and push the branch to your remote. tell it you’ll handle git yourself if you want to review the changes first. [1]

| what you want | what to use | what happens |
| --- | --- | --- |
| watch independent jobs in one terminal [1] [2] | `claude agents` in your shell | each background conversation gets a row. you decide when to step in |
| give the current chat your terminal’s place in the background [1] [3] | `/bg` inside claude code | the conversation continues and you get your shell back |
| keep chatting while a copy works [1] [3] | `/fork` in claude code v2.1.212 or later | with agent view on, the copy gets its own row. give it a prompt to start work |
| get a finding back in this chat [2] | a subagent | claude delegates the search and gets a summary back |
| find a command or subagent running inside this chat [2] [3] | `/tasks` inside claude code | the list includes this session’s background work and finished subagents |
| have claude divide a project among teammates [2] | agent teams | a lead assigns work and teammates can message each other. this feature is experimental and off by default |
| read two conversations side by side [4] | desktop app → `Code` → sidebar | right-click a session and choose `Open in` → `Split view` |

see also: [claude code and conductor](https://dusk.bot/guides/claude-code-conductor), [claude code /fork](https://dusk.bot/guides/claude-code-fork)

## how do i open agent view and start a background session?

**open an interactive terminal in your project folder and run the command below.** [5] [7]

```
claude agents
```

claude code introduced agent view in v2.1.139. [6] anthropic lists it as a research preview on pro, max, ultra, team, enterprise and claude api plans. [7]

if claude code asks whether you trust this folder, accept only if you do. declining closes claude code. [1]

an empty list is normal on the first run. each task uses your allowance. type a request in the box at the bottom and press Enter. [1]

```
find where login.test.ts sets its timeout. report the file and line. leave the files unchanged.
```

watch for a new row. another task in that box starts another conversation. [1]

if you already have a conversation open, press ← at its empty prompt to move it into the list. v2.1.196 changed the shortcut from two presses to one. [1]

from v2.1.218 through v2.1.336, press ← again if you see `Press ← again to open agents`. this appears if you press ← within two seconds of a deletion that empties the prompt or of moving through prompt history. v2.1.337 restored one press in both cases. [1] [6]

if you want your shell back, type this inside the conversation after sending at least one message. [1]

```
/bg
```

from v2.1.153 onward, claude can finish its current response in the background when you do this. [6]

## how do i find the sessions waiting for me?

**type `s:blocked` in the box at the bottom of agent view.** the list narrows as you type. [1]

```
s:blocked
```

from v2.1.287 onward, the `n:` filter searches names and first prompts. combine both filters to find the login task if it needs an answer. [1]

```
s:blocked n:login
```

clear the box to bring the other rows back. read the color and movement of each icon first. [1]

- **yellow.** `Needs input` means claude has a question or needs a decision. an animated icon means claude is working. [1]
- **dim.** the session is idle and ready for another prompt. [1]
- **green, red or grey.** the task succeeded, failed or stopped, respectively. all three can appear under `Completed`. [1]

then look at the shape. `✻` or an animated `✽` means the process is running or needs you. `∙` means the process exited. you can still read its last output. `✢` means a `/loop` session is waiting for its next run. [1]

press Ctrl+S to group rows by directory. to see only sessions from one project, open agent view from your shell with `--cwd`, available since v2.1.141. replace the example path with yours. [1]

```
claude agents --cwd ~/projects/my-app
```

## how do i reply without starting another agent?

**select the row with ↑ or ↓ and press Space before you type.** that opens the peek panel for this conversation. [1]

1. **read the question.** the panel shows the full question, result or current activity. the time beside `waiting` tells you how long claude has waited. the age on the row counts from the start of the session. [1]
2. **send a follow-up.** type your reply in the panel and press Enter. for the login task, you could ask which tests share that timeout. [1]
3. **answer a permission request.** a text reply won’t settle a permission dialog. leave the reply box empty and press → to open the session. answer the dialog there. [1]

for the full conversation, press Enter on the row. claude gives you a recap. press ← at an empty prompt to return to the list and leave the work running. [1]

if a dialog catches the arrow key, press Ctrl+Z to detach. while claude is responding, Ctrl+C interrupts the response. [1]

## how do i stop a session without losing its edits?

**stop the session and keep its row. deleting the row can erase uncommitted work in a worktree claude created.** commit or copy out anything you need first. reopening the transcript won’t restore those files. [1]

select the individual session. on a group heading, the delete confirmation covers the whole group. [1]

- **stop.** press Ctrl+X once, then Esc to dismiss the delete confirmation. [1]
- **delete.** a second Ctrl+X within two seconds requests deletion. since v2.1.216, that second press can delete the session even if stopping it failed. [1]

if claude code warns about commits you haven’t pushed, pause there. from v2.1.260 onward, confirming deletion again can discard those commits too. [1]

**where did the files go?** in a git repository, a new session normally moves into a separate checkout under `.claude/worktrees/` before editing. attach to the session and look at its working directory. [1]

a conversation you moved with ← or `/bg` keeps editing where it started. outside git, sessions share the working directory unless you configure a `WorktreeCreate` hook. avoid sending them to edit the same file. [1]

## will background agents keep working if i close my laptop?

**you can close the terminal. if the computer sleeps, the sessions pause and resume when it wakes.** shutting down stops them. [1]

a separate process on your computer runs the background sessions. you can leave agent view with Esc and open it again later. a regular terminal conversation still needs its terminal until you move it to the background. [1]

if a session stops responding after sleep, open its row. claude code restarts the process and continues the interrupted response. [1]

after a shutdown, a task that made progress within the past 48 hours can show as `Failed`. open it and ask claude to continue. older runs can show as `Stopped` and ask you to confirm before resuming. a session waiting for your answer stays under `Needs input`. [1]

for [work that must continue while your laptop is off](https://dusk.bot/run-claude-code-24-7), use a cloud thread in claude projects. claude coordinates those sessions for you. [2]

## why does claude agents list subagents or show no sessions?

**a list of subagent names followed by a return to the shell means agent view is unavailable. an empty screen with section headings means it opened.** [1]

if the command prints names and exits, [update claude code](https://dusk.bot/guides/update-claude-code) from your shell, then open agent view again. [1]

```
claude update
claude agents
```

if it still exits, look for `disableAgentView` set to `true` or the `CLAUDE_CODE_DISABLE_AGENT_VIEW` environment variable. an administrator can enforce the setting. [1]

if the screen opens but a particular job is missing, look at where you started it. [1]

- **another terminal.** move the conversation to the background in that terminal first. [1]
- **a task inside a conversation.** open the parent chat and use [the tasks list](https://dusk.bot/guides/claude-code-tasks). subagents and [agent teammates](https://dusk.bot/guides/claude-code-agent-teams) don’t get separate rows in agent view. [1] [2]
- **another project.** clear any filter and reopen agent view without `--cwd` to see the other projects. [1]

## questions

### can i make agent view open by default?

yes. in a regular claude code session, go to `/config` → `Open agents view by default` and turn it on. you can also type this at the claude code prompt. [1]

```
/config defaultToAgentsView=true
```

exit and run `claude` without arguments in your shell. to go back to opening a new chat, type the following in a regular or attached session. [1]

```
/config defaultToAgentsView=false
```

### how fast do background agents use my claude limit?

background sessions use the same allowance as interactive sessions. running a few at once uses it up faster. [1] the short summaries on each row also cost something. your provider bills a short request at the end of a turn and each time the model rewrites a summary during a long turn. [1]

if you’re close to your [claude usage limit](https://dusk.bot/ai-plans/claude-limits), start the next task when the current one finishes.

### can i bring a deleted session back into agent view?

yes, if its local transcript still exists. from v2.1.212 onward, open agent view in the original repository without flags. type the following in the bottom box with nothing after it. [1]

```
/resume
```

select the conversation and press Enter. it returns as a background session. the picker leaves out conversations that already have a row. [1] any uncommitted files lost with the worktree stay gone. [1]

### can i list background sessions from a script?

yes. claude code added `--json` in v2.1.145 and `--all` in v2.1.169. [6] run this in your shell to include completed background sessions. [5]

```
claude agents --json --all
```

look for entries with `kind` set to `background`. a `state` of `blocked` means the session needs you. when present, `waitingFor` tells you what kind of answer it needs. [1]

## sources

1. [claude code agent view, shortcuts and version history](https://code.claude.com/docs/en/agent-view), checked 29 december 2026
2. [ways to run claude code agents in parallel](https://code.claude.com/docs/en/agents), checked 29 december 2026
3. [claude code background, fork and tasks commands](https://code.claude.com/docs/en/commands), checked 29 december 2026
4. [parallel sessions in the claude desktop sidebar](https://code.claude.com/docs/en/desktop), checked 29 december 2026
5. [claude agents terminal commands and flags](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026
6. [claude code command changes by version](https://code.claude.com/docs/en/changelog), checked 29 december 2026
7. [anthropic’s agent view preview and eligible plans](https://claude.com/resources/articles/agent-view-in-claude-code), checked 29 december 2026

## read next

- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**what's the best terminal for claude code?** start a new line without sending the prompt.](https://dusk.bot/guides/best-terminal-for-claude-code)
- [**how do i get a claude code buddy?** one buddy per account. pick it in each app.](https://dusk.bot/guides/claude-code-buddy)
- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i start a new line in claude code without sending?** start a new line without sending the prompt.](https://dusk.bot/guides/claude-code-new-line)
- [**how do i get notified when claude code finishes?** hear when claude needs an answer.](https://dusk.bot/guides/claude-code-notifications)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
