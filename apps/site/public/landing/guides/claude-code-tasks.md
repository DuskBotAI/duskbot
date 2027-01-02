---
title: "Claude Code tasks and when to use Ctrl+T or /tasks"
description: "Show Claude Code’s checklist, share it across sessions and fix an empty list. Learn how to stop one background command and find its output."
url: https://dusk.bot/guides/claude-code-tasks
---

# how do i find my tasks in claude code?

in claude code, press Ctrl+T to show or hide the checklist claude keeps as it works. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-tasks#how-made)

type `/tasks` at the prompt to see and stop background jobs in this session. [2] to move a running bash command into that second list, press Ctrl+B once, or twice in tmux. [1]

## which claude code task list do i need?

take a step called **run the csv export tests**. Ctrl+T shows whether claude marked that step complete. `/tasks` tells you whether the test command is still running in the background. [1] [2]

v2.1.329 added this session’s [scheduled tasks](https://dusk.bot/guides/claude-code-routines) and `/loop` wakeups to `/tasks`. [5]

| what you want to do | what to use | what happens |
| --- | --- | --- |
| see the steps claude has planned [1] | Ctrl+T at the prompt | the status area shows up to five items. press again to hide them |
| see the rest of a long list [1] [3] | ask claude to `show me all tasks` | claude lists every item and its status |
| use the same list in another terminal [4] | `CLAUDE_CODE_TASK_LIST_ID` in both shells | sessions with the task tools can share a list under the same name |
| keep working while tests run [1] | Ctrl+B during the bash command | the command continues and claude can answer your next prompt |
| find a running command [2] | `/tasks` at the claude code prompt | the list opens immediately, even while claude writes a reply |
| see jobs claude code started for itself [5] | `/tasks` → **system tasks** → Enter | v2.1.285 grouped these jobs under one row |
| reopen a question from an mcp server [5] | `/tasks` → the mcp task → Enter | since v2.1.325, Esc leaves the question there for you to answer later |
| message a subagent that finished [5] | `/tasks` → **earlier in this session** | choose the agent to reopen its conversation |
| get your terminal back [2] | `/background` inside claude code | the whole session keeps running. follow it with `claude agents` from your shell |

see also: [claude code ultrareview](https://dusk.bot/guides/claude-code-ultrareview), [background agent](https://dusk.bot/glossary/background-agent)

## how do i create and change a claude code task list?

**ask claude to make a list and say which steps depend on others.** claude has tools for creating items and changing their dependencies. [3]

for a bug in a csv export, try this at the claude code prompt.

```
make a task list for fixing names that contain a comma in the csv export. first write a failing test, then fix the exporter, then rerun the test. record those dependencies. show me the list before editing any files.
```

press Ctrl+T to follow along. each item shows as pending, in progress or complete. [1]

claude uses `TaskCreate` to add an item and `TaskUpdate` to change its details or status. `TaskGet` reads one item. `TaskList` returns the whole list with each item’s status. [3]

suppose you find a test that already covers the bug. give claude the correction at the same prompt.

```
the test already exists. change the first task to reproduce the failure with the existing test. show me what still depends on it.
```

## why does the task list stay empty?

**Ctrl+T has nothing to show until claude creates an item.** the shortcut can also appear to do nothing when your model lacks the task tools. [1]

first, ask at the claude code prompt for the full list. [1]

```
show me all tasks
```

if claude can’t use `TaskCreate`, look at your model. v2.1.268 set the default for ordinary terminal sessions to claude 3.x, opus 4.0 through 4.7, sonnet 4.0 through 4.6 and haiku 4.5. [5] background and cloud sessions get the tools on any model. [3]

for opus 4.8, sonnet 5 or a model claude code doesn’t recognize, start a session from bash or zsh with the tools on. this setting works from v2.1.233. [4]

```
CLAUDE_CODE_ENABLE_TODO_TOOLS=1 claude
```

if Ctrl+T changes the colors of code instead, you’re in the `/theme` menu. press Esc to close it and use the shortcut at the prompt. [1]

## how do i keep the same task list across sessions?

**start each session with the same `CLAUDE_CODE_TASK_LIST_ID`.** claude code uses that name for a folder under `~/.claude/tasks/`. [1]

for a new shared list, run this in each bash or zsh terminal on the same machine. use the same name when you come back to the project. claude code deletes saved lists after 30 days by default, so keep a longer plan in a file. [7]

```
CLAUDE_CODE_TASK_LIST_ID=csv-export claude
```

both sessions need the four task tools. if your model needs the setting above, put both variables on the same line when you start claude code. [4]

```
CLAUDE_CODE_ENABLE_TODO_TOOLS=1 CLAUDE_CODE_TASK_LIST_ID=csv-export claude
```

create the tasks in the first terminal. in the second, ask claude which step depends on the failing test. if the list is empty, compare the names you used and make sure both sessions have the task tools. [4]

the shared name covers the to-do list. `/tasks` still shows background work for the current session. [2] [4] to hand off a failure, ask claude in the first terminal to add the test name and error to the task details. [3]

## how do i move a running command into the background?

**press Ctrl+B while claude runs the bash command.** in [tmux](https://dusk.bot/guides/claude-code-tmux), press it twice because tmux uses the first press for its own shortcuts. [1]

claude code gives the job an id. you can send another prompt while the command runs. [1]

to start the job in the background from the outset, ask at the claude code prompt. [1]

```
run the csv export tests in the background and tell me the task id.
```

if the shortcut won’t work, look for `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` in your environment. starting claude code in bare mode also turns off background commands. either way, a command that reaches its timeout stops. [1] [4]

start a regular session without that setting if you want to move commands into the background again.

## how do i stop one background task in claude code?

**open `/tasks` in the session that started the job and select the command you want to stop.** [2] [3]

on macos and linux, stopping a background shell also stops processes that detached from it. leave the shell running if you still need a server it started. [1]

at the claude code prompt, type this even if claude is mid-reply. [2]

```
/tasks
```

1. find the command by name. from v2.1.326, the list also names the subagent that started it. [5]
2. open the task’s details. since v2.1.6, claude code goes straight there when a single background task is running. [5]
3. press x to stop that task. confirm if claude code asks. to close the dialog and leave the job running, press Esc instead. [5] [1]

if two commands look alike, give claude the id you saved. its `TaskStop` tool can stop a single running job by id. [3]

## where does the output go when a task finishes?

**claude code writes a background command’s output to a file.** claude can open it with `Read`. [1]

if a command reached its timeout and moved to the background, look for the message about the move. it includes the task id and the output file’s path. [3]

at the claude code prompt, ask for the part you need.

```
read the output file for the csv export tests. show me the first failing assertion and the expected and actual values. don’t rerun the tests.
```

older instructions may tell you to use `TaskOutput`. v2.1.277 removed that tool. the `TASK_MAX_OUTPUT_LENGTH` setting stopped working in the same release. [3] [4]

for a finished [subagent](https://dusk.bot/guides/claude-code-subagents), open `/tasks` → **earlier in this session** → the agent’s name. v2.1.319 added that row. you can reopen the conversation and send a follow-up even after a restart. [5]

## questions

### does claude code keep my task list after /compact?

yes. the list survives [context compaction](https://dusk.bot/guides/claude-code-compact). if you leave it expanded, claude code also restores that view when you resume a session that still has tasks. [1]

### can i still use the old claude code to-do list?

yes. in a session with task tracking, `CLAUDE_CODE_ENABLE_TASKS=0` selects `TodoWrite` in place of the four task tools. [4] if you want `TaskCreate` back, remove that setting. `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` controls which models get task tracking. [4]

### can i close the terminal and keep a background command running?

yes, if you detach the whole session first. exiting claude code stops background commands. resuming the conversation won’t restart them. [1] [6]

at the claude code prompt, move the session into the background. [2]

```
/background
```

from your shell, open [agent view](https://dusk.bot/guides/claude-code-agent-view) to follow the session. [2]

```
claude agents
```

### why did my dev server stop when a subagent finished?

a background command started by a foreground subagent ends when that subagent finishes, fails or stops. ask claude to start the server from the main conversation if you need it after the reply. a background subagent’s commands can also keep running after its final response. [3]

## sources

1. [claude code task lists and background commands](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026
2. [claude code commands and background sessions](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [task tools and when background commands stop](https://code.claude.com/docs/en/tools-reference), checked 29 december 2026
4. [environment variables for task tracking and sharing](https://code.claude.com/docs/en/env-vars), checked 29 december 2026
5. [claude code task list and shortcut changes by version](https://code.claude.com/docs/en/changelog), checked 29 december 2026
6. [what claude code restores when you resume a session](https://code.claude.com/docs/en/scheduled-tasks), checked 29 december 2026
7. [what claude code deletes and when](https://code.claude.com/docs/en/claude-directory), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
