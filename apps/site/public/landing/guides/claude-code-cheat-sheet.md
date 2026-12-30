---
title: "Claude Code cheat sheet for commands, shortcuts and flags"
description: "Claude Code launch flags, slash commands and keyboard shortcuts by task. Find a pasted error, bring back a draft or undo an edit in version 2.1.314."
url: https://dusk.bot/guides/claude-code-cheat-sheet
---

# claude code cheat sheet

claude code is anthropic's coding assistant for the terminal. [8] run `claude` in your project folder to start a chat or `claude -c` to pick up the last one. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-cheat-sheet#how-made)

at an empty claude code prompt, type `/` for commands or press ? for shortcuts. [3] press Esc to stop a reply without undoing edits. [3]

## which claude code command or shortcut do i need?

type lines that start with `claude` in your shell. inside claude code, put the slash command first in your message. [1] [2]

launch flags from `claude --help` on macos, version 2.1.314. [7] slash commands and keys from the docs, read 28 december 2026. [2] [3]

| i want to | type or press | what to know |
| --- | --- | --- |
| start a chat [1] [3] | `claude` | start in your project folder. at the empty prompt, `/` lists commands and ? shows shortcuts |
| list launch flags [1] [2] | `claude --help` | `/help` lists commands inside a chat |
| find my version [1] [2] | `claude --version` | `/status` also shows your model, account and connection |
| resume the last chat here [1] [4] | `claude --continue` | `claude -c` does the same. both skip chats started with `/loop` |
| choose an older chat [1] [4] | `claude --resume` | `claude -r` for short. use `/resume` inside a chat |
| reuse an old prompt [3] [7] | CtrlR | search typed and pasted text |
| plan a change [2] [6] | `claude --permission-mode plan` | use `/plan` mid-chat. shell commands can still change files |
| switch models [11] | `/model` | s for this chat, Enter to save a default. at launch, use `--model` with a name |
| change reasoning effort [1] [2] | `claude --effort high` | `/effort` mid-chat. levels depend on the model |
| ask a side question [3] | `/btw` then your question | keeps the exchange out of the main conversation |
| stop a reply or tool call [3] | Esc | queued messages go next. CtrlC also interrupts |
| see what ran [3] | CtrlO | opens or closes the detailed transcript |
| try a different approach [4] [9] | `/branch` | copies the conversation. `claude --worktree` gives you separate files |
| see file changes [3] | `/diff` | includes your own uncommitted edits |
| find background work [2] [3] | `/tasks` | lists jobs in this chat. CtrlT shows the checklist |
| see what's using context [2] | `/context` | shows usage in a colored grid |
| make room in this chat [2] | `/compact` | summarizes the chat. add instructions about what to keep |
| start a different task [2] [4] | `/clear` | starts an empty chat. a name after `/clear` labels the old one |
| see how much i've used [2] | `/usage` | shows session cost, [plan limits](https://dusk.bot/ai-plans/claude-limits) and activity |
| exit a session [3] [13] | CtrlD twice | within 800 milliseconds at an empty prompt. a background session keeps running |

see also: [claude code /buddy](https://dusk.bot/guides/claude-code-buddy)

## how do i find a prompt if i only remember the error?

press CtrlR at the claude code prompt and type a word from the error. claude code 2.1.314 searches pasted logs even when the prompt hides the text. [3] [7] press Tab to edit the match. in classic view, Enter sends it immediately. [3]

for the whole conversation, open the picker from your shell. [4]

```
claude --resume
```

in the picker, CtrlR renames a chat. use / to search, Space to preview and CtrlA to include other projects. [4]

to find chats linked to a pull request, put its number after `--from-pr` at launch. [4] when you [resume from a saved transcript](https://dusk.bot/guides/restart-claude-code), repeat `--add-dir` for extra folders. [4]

## how do i edit a prompt before sending it?

press CtrlJ for a new line in any terminal. CtrlG opens your draft in your text editor. [3]

| task | default shortcut |
| --- | --- |
| set a draft aside | CtrlS to save it, CtrlS at an empty prompt to restore it |
| take back queued text | Up from the first line |
| undo a typing mistake | Ctrl_ |
| complete a file path | type `@` and part of the name, then press Tab |
| paste a screenshot | CtrlV on mac or linux, AltV on windows or wsl. wsl accepts both |
| switch models mid-draft | AltP on windows or linux. OptionP on mac with option set to meta |

use `/keybindings` to edit `~/.claude/keybindings.json` without restarting. you can't reassign CtrlC or CtrlD here. [16]

## how do i undo an edit without losing the conversation?

choose **restore code** to keep the conversation. restoring files can overwrite your own later edits. save a copy first. [5]

open the claude code checkpoint menu. [5]

```
/rewind
```

pick the prompt that started the change. **no code restore** can mean you sent a message while claude was working. select the start of that turn to undo all its tracked edits. files changed only by shell commands or most subagents stay as they are. [5]

pressing Esc twice opens the menu at an empty prompt. with a draft, the same keys clear it. press Up to get it back. in vim mode, start from normal mode. [3]

## does branching a chat give me separate files?

no. `/branch` copies the conversation and keeps your session permissions. both chats share the same files. [4] [9]

for a separate folder and branch, start claude code in a git worktree. use a repository you've already trusted in claude code. the new folder starts from the default branch, so uncommitted edits stay behind. on exit, you can lose ignored files such as `.env`. copy out what you need first. [9]

```
claude --worktree
```

to copy the last chat in the same folder without carrying over session approvals, launch a new session. [4]

```
claude --continue --fork-session
```

## how do i get claude code to ask before editing?

launch claude code in manual mode. claude asks before most edits, shell commands and network requests. [6]

```
claude --permission-mode manual
```

where available, auto mode is the built-in default for new terminal chats. a model screens actions, so claude code can edit files without asking you. [6]

if claude is asking you to approve a plan, press Esc first. the mode shortcut would approve it. at the regular prompt, press ShiftTab until the status bar shows manual. [3] [6]

use `/permissions` to manage allow, ask and deny rules. [2]

shell mode usually runs outside the sandbox and shares output with claude. keep sensitive commands in a separate terminal. to run a command yourself inside claude code, start the line with `!` followed by the command. [3]

see also: [best terminal for claude code](https://dusk.bot/guides/best-terminal-for-claude-code)

## which slash commands review code and which change it?

use `/code-review` to find bugs and `/simplify` to apply cleanups. [12] [2] a local review counts toward your plan usage or api bill. [12]

```
/code-review
```

- add a pull request number to review that request. `--fix` asks claude to apply the findings. [12]
- `/security-review` looks for security issues by comparing your branch with the default branch on `origin`. it needs that remote. [2]

use `/copy` for the last reply or a single code block. use `/export` for the whole chat as plain text. [2]

## how do i keep a command running and get my terminal back?

press CtrlB while claude code waits for the shell command. press twice in tmux. moving the whole chat first can stop the foreground command. [3] [13]

to free the terminal, send the whole session to the background. [2]

```
/background
```

from your shell, list background sessions. highlight one and press Enter to rejoin. [13]

```
claude agents
```

to stop every background subagent in the current chat, press CtrlX then CtrlK. repeat the whole sequence within 3 seconds to confirm. it also turns off artifact auto-replies for the rest of the session. [3]

see also: [claude code in tmux](https://dusk.bot/guides/claude-code-tmux)

## how do i get one answer and exit?

print mode gives you one answer and exits. it skips the folder trust prompt, so project hooks and mcp servers can run without asking. in an unfamiliar folder, start with plain `claude` and review the trust prompt first. [10] [14]

in a folder you trust, this command returns a project summary as json. [10]

```
claude -p "Summarize this project" --output-format json
```

omit `--output-format json` for plain text. in a script, read `is_error` first. a failed request can put an error message in `result`. [10]

## questions

### does /clear delete my claude code history?

no. claude code saves chats locally for 30 days by default. use `/resume` to reopen one. [4] to shorten only the earlier messages, choose **summarize up to here** in the checkpoint menu. later messages stay in full. [5]

### can i ask claude code a question while it works?

yes. `/btw` answers from existing context without calling tools. in claude code 2.1.314 or later, open a subagent's transcript before asking to get an answer from that agent's conversation. [3] [7]

### where do i put project instructions for claude code?

use `/init` to draft `CLAUDE.md` at the project root. [2] if you already have `AGENTS.md`, look for its path in `/memory` before creating another file. [15]

### why is a slash command missing from claude code?

commands vary by platform and plan. type the full name to reveal hidden commands. look in `/skills` for [installed skills](https://dusk.bot/guides/claude-skills) and `/plugin` for [claude code plugins](https://dusk.bot/guides/claude-code-plugins). [2] [3]

## sources

1. [claude code command line and launch flags](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
2. [claude code slash commands](https://code.claude.com/docs/en/commands), checked 28 december 2026
3. [claude code keyboard shortcuts and prompt history](https://code.claude.com/docs/en/interactive-mode), checked 28 december 2026
4. [finding, resuming and branching claude code sessions](https://code.claude.com/docs/en/sessions), checked 28 december 2026
5. [what claude code checkpoints can restore](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
6. [claude code permission modes and their limits](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
7. [claude code release notes for version 2.1.314](https://code.claude.com/docs/en/changelog), checked 28 december 2026
8. [anthropic's overview of claude code](https://code.claude.com/docs/en/overview), checked 28 december 2026
9. [separate working folders with git worktrees](https://code.claude.com/docs/en/worktrees), checked 28 december 2026
10. [claude code print mode and workspace trust](https://code.claude.com/docs/en/headless), checked 28 december 2026
11. [claude code model choices and effort settings](https://code.claude.com/docs/en/model-config), checked 28 december 2026
12. [local code reviews and usage](https://code.claude.com/docs/en/code-review-local), checked 28 december 2026
13. [claude code background sessions and agent view](https://code.claude.com/docs/en/agent-view), checked 28 december 2026
14. [claude code workspace trust prompts](https://code.claude.com/docs/en/security), checked 28 december 2026
15. [claude code project instructions and memory](https://code.claude.com/docs/en/memory), checked 28 december 2026
16. [claude code help: keybindings](https://code.claude.com/docs/en/keybindings), checked 28 december 2026

## read next

- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**how does the claude code /goal command work?** what counts as done, and when to stop.](https://dusk.bot/guides/claude-code-goal)
- [**how do i change claude code themes?** pick a theme you can read.](https://dusk.bot/guides/claude-code-themes)
- [**how do i install and use claude code in vs code?** one chat, from the sidebar to the terminal.](https://dusk.bot/guides/claude-code-vs-code)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
