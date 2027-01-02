---
title: "How to run Claude Code in tmux and reconnect over SSH"
description: "Keep Claude Code running when SSH drops, fix Shift+Enter and missing alerts in tmux, and decide when Claude Code's background mode is enough."
url: https://dusk.bot/guides/claude-code-tmux
---

# how do i run claude code in tmux?

tmux is a terminal manager that keeps claude code running when ssh drops. [1] log in to the server first, start tmux there, then run `claude` inside it. [2] [10]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-tmux#how-made)

if you only need claude code to keep working, skip tmux. use `/bg` before disconnecting and `claude agents` when you return. [6]

## which tmux command or setting do i need for claude code?

put the tmux settings in `~/.tmux.conf` on the machine running tmux. [4] commands and settings from the docs, read 28 december 2026.

| what you want | what to use | what happens |
| --- | --- | --- |
| return to the same terminal [1] [3] | `tmux new -s mysession` on the server, then `claude` inside tmux | CtrlB then d detaches. reconnect over ssh and run `tmux attach -t mysession` |
| a new line with shift+enter [4] | `set -s extended-keys on` and `set -as terminal-features 'xterm*:extkeys'` | without both settings, shift+enter can send the prompt. CtrlJ works right away |
| desktop alerts [4] | `allow-passthrough` set to `on` | ghostty, kitty and iterm2 can receive alerts from visible panes. hidden windows stay quiet |
| keep typing while a command runs [5] | CtrlB twice with the default tmux keys | the command runs in the background. you stay in the chat |
| leave claude code working without tmux [6] | `/bg` in the conversation, then `claude agents` from the shell | agent view shows which chats need a reply. the machine must stay awake |
| get a chat back after claude code exited [7] | `claude --resume` in the project folder | choose a saved conversation. you'll need to rerun any interrupted tests |

## how do i keep claude code running if ssh drops?

start tmux **after you log in over ssh**. starting tmux only on your laptop leaves the remote shell vulnerable to a dropped connection. [1] [2]

open the project folder on the server. start a session named `mysession` or substitute your project name. [3]

```
tmux new -s mysession
```

when you see the tmux status bar, start claude code at the new prompt. [2] [10]

```
claude
```

to leave, press CtrlB, release both keys, then press d. once you see the detach message, you can log out. if ssh drops first, tmux keeps the session alive. [1] [2]

log back in to the same server with the same account. reattach by name. [1] [3]

```
tmux attach -t mysession
```

try this once with an idle shell before leaving a long job. if tmux disappears at logout, ask whether the linux server has `KillUserProcesses=yes` enabled for your account. that setting can stop tmux when your login ends. [8]

see also: [claude code over ssh](https://dusk.bot/guides/claude-code-ssh)

## why does shift+enter send my prompt in tmux?

without extended key support, tmux makes ShiftEnter look like Enter to claude code. press CtrlJ for a new line without sending the prompt. [4]

anthropic's full setup goes in `~/.tmux.conf` on the machine running tmux. the first line lets programs in any visible pane send control codes directly to your terminal. if you only want shift+enter, copy **the last two lines**. [1] [4]

```
set -g allow-passthrough on
set -g focus-events on
set -s extended-keys on
set -as terminal-features 'xterm*:extkeys'
```

`extended-keys` lets tmux pass along the shift key. `terminal-features` marks terminals matching `xterm*` as supporting extended keys. `focus-events` tells programs when the terminal gains or loses focus. [1] [4]

tmux reads the file at startup. if tmux is already running, reload the file from a shell prompt. [1] [4]

```
tmux source-file ~/.tmux.conf
```

let the current task finish. detach, attach again, then [restart claude code](https://dusk.bot/guides/restart-claude-code) for the new keys to take effect. [4]

in vs code, cursor (now grok build) [12] or zed, shift+enter may fail outside tmux too. run this once in claude code **outside tmux** to add the shortcut to your editor's settings. [4]

```
/terminal-setup
```

## why do i miss claude code notifications in tmux?

tmux blocks desktop alerts by default. the `allow-passthrough` line lets alerts through from a visible pane after you restart claude code. switch to another tmux window and the hidden pane can't notify you. [4]

if a visible pane stays quiet, check your terminal's notification permissions. in iterm2, open **settings › profiles › terminal**. turn on **notification center alerts**, then enable escape sequence alerts under **filter alerts**. [4]

tmux before 3.3 doesn't recognize `allow-passthrough` so omit that line. [4] on those versions or with claude code before v2.1.326, set `preferredNotifChannel` manually. [4] choose `ghostty`, `kitty` or `iterm2` under **local notifications** in claude code's `/config` menu. [9]

see also: [claude code notifications](https://dusk.bot/guides/claude-code-notifications), [claude code tui](https://dusk.bot/guides/claude-code-tui)

## do i still need tmux if claude code can run in the background?

no. claude code can keep working after you close the terminal. use tmux if you also want to see the test output in the next pane when you return. [2] [6]

after your first message, send the conversation to the background from the claude code prompt. a shell command claude is running in the foreground stops when the chat moves. press CtrlB first to keep it running, or twice inside tmux. if a warning names a monitor you need, choose **stay**. [6]

```
/bg
```

back on the same machine, open agent view from the shell. [6]

```
claude agents
```

look under **needs input** for questions or permission requests. select a conversation and press Enter to join it. agent view is a research preview, so its shortcuts can change. [6]

moving an open chat with `/bg` keeps edits in the folder you were using. [6] to start a separate task from the shell, use the background flag. [10]

```
claude --bg "investigate the flaky test"
```

in a regular git checkout, a new background session normally creates a separate working copy before editing. if you can't see the changes in your folder, look for that worktree under `.claude/worktrees/` in your project. [6]

commit what you want to keep before deleting a session. deleting it in agent view removes the worktree claude created, including **uncommitted changes**. [6]

claude code v2.1.283 and later starts interactive terminal sessions in auto mode by default when available. [13] a model can approve edits and shell commands without asking you. moving a chat to the background keeps its permission mode. [13] [6]

see also: [claude code and conductor](https://dusk.bot/guides/claude-code-conductor)

## what if i reconnect and can't find my tmux session?

list the sessions on the server before starting another copy of claude code. [3]

```
tmux ls
```

if you see the name, reattach. if tmux and claude code both exited, open the project folder on the server. that's where claude code can find your saved chat. [3] [7]

reopen the latest chat in that folder. [7]

```
claude --continue
```

if you had several chats open, choose one from the list instead. [7]

```
claude --resume
```

if a background command died with the old process, look for a note about unfinished work in the transcript. [7]

## do i need the --tmux flag to run claude code in tmux?

no. start claude code normally inside a pane. the `--tmux` flag opens a session for a separate git worktree. pair it with `--worktree` or its short form `-w` as shown here. [10]

```
claude -w feature-auth --tmux
```

claude code uses native iterm2 panes when available. use `--tmux=classic` for traditional tmux panes. [10]

a new worktree doesn't include ignored files such as `.env` unless you list them in `.worktreeinclude`. claude code doesn't count ignored files as work when you exit, so you can lose them. copy out any you need first. [11]

## questions

### why do i have to press ctrl+b twice in claude code?

tmux uses the first CtrlB to start a shortcut. the second sends CtrlB to claude code to move a running bash command into the background. [5] [1] use `/tasks` to find the command again. [14] the [claude code cheat sheet](https://dusk.bot/guides/claude-code-cheat-sheet) covers the other shortcuts.

### how do i put a shell next to claude code in tmux?

press CtrlB then % to open a shell beside claude code. press CtrlB then a left or right arrow to switch panes. [2] for [claude code agent teams](https://dusk.bot/guides/claude-code-agent-teams), teammates share one terminal by default. with teams enabled, set `teammateMode` to `auto` before starting claude code inside tmux for a pane per teammate. [15]

### will claude code keep working if i close my laptop?

yes, if claude code runs in tmux on a server that keeps your session alive. [1] a local background session pauses when your laptop sleeps and resumes on wake. shutdown stops it. [6] for uninterrupted work, [choose a machine that stays awake](https://dusk.bot/agents-when-laptop-closed).

## sources

1. [tmux manual on ssh disconnects, configuration and key bindings](https://man.openbsd.org/tmux.1), checked 28 december 2026
2. [tmux getting started guide to sessions, windows and panes](https://github.com/tmux/tmux/wiki/Getting-Started), checked 28 december 2026
3. [university of maryland on naming and reattaching tmux sessions](https://wiki.umiacs.umd.edu/umiacs/index.php/Tmux), checked 28 december 2026
4. [anthropic on terminal shortcuts, tmux settings and notifications](https://code.claude.com/docs/en/terminal-config), checked 28 december 2026
5. [claude code keyboard shortcuts in interactive mode](https://code.claude.com/docs/en/interactive-mode), checked 28 december 2026
6. [claude code agent view, background sessions and worktrees](https://code.claude.com/docs/en/agent-view), checked 28 december 2026
7. [anthropic on what a resumed claude code session restores](https://code.claude.com/docs/en/sessions), checked 28 december 2026
8. [systemd on what happens to tmux at logout](https://www.freedesktop.org/software/systemd/man/latest/logind.conf.html), checked 28 december 2026
9. [claude code settings for local notifications](https://code.claude.com/docs/en/settings-reference#preferrednotifchannel), checked 28 december 2026
10. [anthropic's claude code commands and launch flags](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
11. [anthropic: worktrees](https://code.claude.com/docs/en/worktrees), checked 28 december 2026
12. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
13. [claude code docs: permission modes](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
14. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026
15. [claude code help: agent teams](https://code.claude.com/docs/en/agent-teams), checked 28 december 2026

## read next

- [**what's the best terminal for claude code?** start a new line without sending the prompt.](https://dusk.bot/guides/best-terminal-for-claude-code)
- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**how do i get a claude code buddy?** one buddy per account. pick it in each app.](https://dusk.bot/guides/claude-code-buddy)
- [**how do i start a new line in claude code without sending?** start a new line without sending the prompt.](https://dusk.bot/guides/claude-code-new-line)
- [**why is claude code so slow?** find out where the wait starts.](https://dusk.bot/guides/claude-code-slow)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
