---
title: "How to set up the Claude Code status line"
description: "Copy a /statusline command or a short script to show your Git branch, model and context. Find out why a limit is missing or the whole bar is blank."
url: https://dusk.bot/guides/claude-code-status
---

# how to set up the claude code status line

**at the claude code prompt, enter `/statusline show the current folder, git branch, model and percentage of context used`.**

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-status#how-made)

claude creates a script in `~/.claude/` and updates your settings to show the line below the prompt. [1] [2] you can change the layout with another `/statusline` request. [1]

## where do i type /statusline?

**open your project folder in a terminal, run `claude`, then enter the command where you normally ask claude a question.** [3]

if you like the way your shell prompt looks, type `/statusline` on its own. claude uses your shell prompt as a starting point. `/status` opens a different screen with your version, model and account details. [4]

i’d keep the folder and branch together. if both your projects are on `main`, the branch alone won’t tell you which one you’re about to edit.

review the script and settings changes if claude asks for approval. the new line should appear as soon as the settings take effect. [1]

## how do i show my five-hour and weekly limits?

**ask claude to label each limit and leave out any figure it hasn’t received yet.** try this in the same session. [1]

`/statusline keep my current line. add 5h and 7d with the percentage used and the next reset time in my local time zone. hide each limit until its data arrives.`

as of 30 december 2026, claude code can pass these figures to the script for pro, max and ultra subscribers. they arrive after the first api response. either one can be missing. verified ultra accounts have no five-hour limit. [1] [6]

if a figure disappears at reset time, wait for the next reply. claude code drops an expired figure rather than leaving the old percentage on screen. [1]

## what does the context percentage mean?

**context tells you how much room this conversation has used. you can start a fresh chat and still be near your weekly limit.** [6]

| label | what it measures | where to look next |
| --- | --- | --- |
| `ctx` | how full the current conversation is | `/context` shows what’s taking up space |
| `5h` | how much of your five-hour allowance you’ve used | `/usage` shows your plan limits |
| `7d` | how much of your weekly allowance you’ve used | **Settings > Usage** in claude shows your reset time |
| `cost` | estimated cost of the session in dollars | `/usage` shows the session details |

as of 30 december 2026, local sessions on claude code v2.1.336 and later measure `context_window.used_percentage` against the point where claude automatically summarises the conversation. turn automatic compaction off and the percentage uses the model’s full context window. [1]

if context is filling up, [use /compact](https://dusk.bot/guides/claude-code-compact) to summarise the conversation. if your plan is running low, look at [when your allowance resets](https://dusk.bot/ai-plans/claude-limits). compacting a chat won’t bring that reset forward. [4] [6]

on pro, max and ultra, the dollar figure is an estimate based on token prices. it can differ from what you pay. [9]

## can i write my own status line without a plugin?

**yes. claude code sends your script the session details as json and displays the text it prints.** the script runs locally. drawing the line uses no api tokens. [1]

if you have node.js and git installed, save this as `~/.claude/statusline.cjs`. it asks git for the branch in claude’s current folder and skips missing percentages. a genuine zero still shows up. [5] [8]

```
const { readFileSync } = require('node:fs')
const { spawnSync } = require('node:child_process')
const { basename } = require('node:path')
const data = JSON.parse(readFileSync(0, 'utf8'))
const cwd = data.workspace.current_dir
const git = spawnSync('git', ['branch', '--show-current'], {
  cwd, encoding: 'utf8', windowsHide: true
})
const parts = [basename(cwd), git.stdout?.trim(), data.model.display_name]

function meter(label, field) {
  const used = field?.used_percentage
  if (used != null) parts.push(label + ' ' + used + '%')
}

meter('ctx', data.context_window)
meter('5h', data.rate_limits?.five_hour)
meter('7d', data.rate_limits?.seven_day)
console.log(parts.filter(Boolean).join(' | '))
```

want a shorter line? remove either of the last two `meter` calls. to put the model first, move `data.model.display_name` to the front of `parts`.

## where does the status line go in settings.json?

**put `statusLine` in `~/.claude/settings.json` to use it across your projects on this computer.** for a personal setting in one project, use `.claude/settings.local.json` inside that project. [7]

on mac or linux, use this configuration for the script above. if the file already has settings, add the `statusLine` property inside the existing braces. keep your other settings. [1]

```
{
  "statusLine": {
    "type": "command",
    "command": "node ~/.claude/statusline.cjs"
  }
}
```

on windows, use forward slashes in the command path. for example, change the command to `node C:/Users/yourname/.claude/statusline.cjs`, replacing `yourname` with your windows folder name. git bash can strip unquoted backslashes. [1]

if you already have a custom line, save its command before replacing it. see [which claude code settings file wins](https://dusk.bot/guides/claude-code-settings) if the line changes between projects.

## why is my claude code status line blank?

**first see if claude code can display a single word.** close the help menu or finish answering a permission prompt. both can temporarily hide the line. [1]

1. save a copy of your current `statusLine` command.
2. temporarily change its `command` value to `"echo ready"` and save the file.
3. look below the prompt for `ready`, then restore your original command.

| what happened | what to do next |
| --- | --- |
| `ready` appeared | the display works. run `claude --debug` from your terminal to find script errors and the first exit code. [1] [3] |
| the line stayed blank | run `/status` to see which settings files loaded. look for a higher-priority setting. [7] |
| it works in another folder | review the workspace trust prompt. claude won’t run the command in an untrusted folder. only accept if you trust the project. [1] |
| the model appears but the branch is missing | run `git branch --show-current` in that folder. git prints no branch name when you’ve checked out a commit directly and have a detached `HEAD`. [5] |
| only the percentages are missing | send a message and wait for the reply. some fields start out empty. [1] |

on a work computer, ask your administrator whether `allowManagedHooksOnly` or `disableAllHooks` applies. either setting can prevent your personal status line from running. [2]

see also: [claude code themes](https://dusk.bot/guides/claude-code-themes), [claude code cheat sheet](https://dusk.bot/guides/claude-code-cheat-sheet)

## questions

### why does /context show a different percentage from my status line?

the status line uses the last api response. `/context` also estimates the space taken by messages added since then. it can show a higher figure until the next reply arrives. [1]

### do i need to restart claude code after changing the status line?

no. saving a new `statusLine` command triggers a refresh. if you edit only the script, the change appears the next time claude runs it, such as when a reply arrives. [1]

### why doesn’t my git branch update when i switch it in another terminal?

an idle claude code session can go a while without running your script. add `refreshInterval` inside `statusLine` and set it to the number of seconds between runs. a slow git command will also run that often, so keep the script short. [1] [2]

### how do i remove the claude code status line?

type `/statusline clear` inside claude code. if you prefer to edit the file yourself, remove the `statusLine` property from the settings file where you added it. leave the other settings in place. [1]

## sources

1. [anthropic’s guide to custom status lines, session fields and troubleshooting](https://code.claude.com/docs/en/statusline), checked 30 december 2026
2. [claude code settings reference for statusLine and managed restrictions](https://code.claude.com/docs/en/settings-reference), checked 30 december 2026
3. [claude code terminal commands and debug logging](https://code.claude.com/docs/en/cli-reference), checked 30 december 2026
4. [claude code commands including /statusline, /status, /context and /usage](https://code.claude.com/docs/en/commands), checked 30 december 2026
5. [git on showing the current branch and detached HEAD](https://git-scm.com/docs/git-branch), checked 30 december 2026
6. [anthropic on context, five-hour limits and weekly resets](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 30 december 2026
7. [anthropic on settings files, project overrides and precedence](https://code.claude.com/docs/en/settings), checked 30 december 2026
8. [node.js on running a command in a chosen working directory](https://nodejs.org/api/child_process.html), checked 30 december 2026
9. [anthropic on estimated session costs and subscription billing](https://code.claude.com/docs/en/costs), checked 30 december 2026

## read next

- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**what are the best claude skills to install?** four of these are already in claude.](https://dusk.bot/guides/best-claude-skills)
- [**what's the best terminal for claude code?** start a new line without sending the prompt.](https://dusk.bot/guides/best-terminal-for-claude-code)
- [**how do i find archived chats in chatgpt?** your archived chats still show up in search.](https://dusk.bot/guides/chatgpt-archived-chats)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
