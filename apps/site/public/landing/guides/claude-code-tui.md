---
title: "Claude Code TUI: fullscreen vs classic and how to switch"
description: "Use /tui to stop Claude Code flickering or switch back to classic. Get terminal search and copying back, adjust scrolling and save a transcript."
url: https://dusk.bot/guides/claude-code-tui
---

# how do i switch the claude code tui to fullscreen?

the claude code tui is the text interface you already use in your terminal. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-tui#how-made)

at the claude code prompt, type `/tui fullscreen` to reduce flicker or `/tui default` to return to classic. [5] [1] type `/tui` alone to see which one you’re using. [1] classic keeps your terminal’s usual search and copy controls. [1]

## should i use classic or fullscreen in claude code?

pick fullscreen if the screen flashes or jumps while claude works. pick classic if you regularly search old output with your terminal. [5] fullscreen uses a separate screen inside the same terminal window. anthropic still calls it a research preview. [1]

the differences below apply to interactive terminal sessions, as of 29 december 2026.

| what you need | classic | fullscreen |
| --- | --- | --- |
| switch to it [1] [2] | `/tui default` | `/tui fullscreen` |
| keep the prompt in place [1] | the prompt moves as output arrives | the prompt stays at the bottom |
| read earlier messages [1] [5] | scroll through your terminal’s history | use the wheel or PgUp and PgDn inside claude code |
| find an error message [1] | use terminal search, such as Cmd+F on mac | press Ctrl+O then / |
| copy a line [1] | select it with your terminal’s usual controls | drag to select it. claude code copies on release by default |
| use tmux copy mode [1] | the conversation already sits in terminal history | press Ctrl+O then LeftBracket to put it there temporarily |
| show only the latest request and result [2] [3] | the terminal’s `/focus` command needs fullscreen | run `/focus` for the prompt, a line about tool calls and the reply |
| use iterm2’s tmux integration [1] | use this mode with `tmux -CC` | avoid it here. double-clicking can corrupt the terminal display |

## how do i switch back and forth without losing the conversation?

**run `/tui` inside claude code to see which renderer draws your screen.** anthropic added the command and the `tui` setting in v2.1.110. [6]

```
/tui
```

if you’re on a version older than v2.1.234, [update claude code](https://dusk.bot/guides/update-claude-code) before switching. those versions could restart without restrictions from `--system-prompt`, a `--tools` allowlist, `--setting-sources` or `--permission-prompt-tool`. they could also drop session-only deny or ask rules. [7]

to switch to fullscreen, enter this at the same prompt. [5]

```
/tui fullscreen
```

claude code saves your choice and reopens the conversation where you left it. it keeps your model, effort level and permission mode. if you rewound the conversation, it opens at the point you rewound to. [1]

to get the old screen back, type this inside claude code. [1]

```
/tui default
```

press Esc to skip the optional feedback question. [1] from v2.1.327, `/tui classic` works too. [2]

## how do i search or save the conversation in fullscreen?

**press Ctrl+O then / to search the conversation.** your terminal’s search misses it because fullscreen keeps the text outside the terminal’s usual history, called scrollback. [1]

suppose you want the first mention of `ECONNREFUSED`. type that into the search bar and press Enter. use n for the next match or Shift+N for the previous one. press Ctrl+O to return to your prompt. [1]

for a copy outside claude code, choose how long you need it.

- **until you finish reading.** press Ctrl+O then the left bracket key LeftBracket. claude code puts the conversation into terminal scrollback and expands all tool output. use Cmd+F or tmux copy mode. Esc or q returns you to fullscreen. [1]
- **in your editor.** press Ctrl+O then v. claude code opens a temporary file in `$VISUAL` or `$EDITOR`. [1]
- **as a file to keep.** use a new filename. before v2.1.327, an export could overwrite an existing file without asking. [6]

at the claude code prompt, save a plain-text copy with a name of your choice. [8]

```
/export login-debug.txt
```

from v2.1.327, claude code refuses an existing filename. leave the name out to choose between the clipboard and a file. [8]

## how do i scroll up while claude keeps working?

**scroll up once and fullscreen pauses automatic scrolling.** new output won’t pull you away from the line you’re reading. [1]

PgUp and PgDn move half a screen. Ctrl+Home takes you to the beginning. press Ctrl+End or click `Jump to bottom` to follow new replies again. [1]

on a macbook, use Fn+↑ and Fn+↓ to page through the conversation. the shortcut for jumping to the bottom doesn’t reach claude code on a mac keyboard. click the button instead. [1]

to keep your place even after sending a prompt, open `/config` → `Auto-scroll` → `Off` inside claude code. [1]

if the wheel moves too little or too far, type this at the claude code prompt. the command arrived in v2.1.139. [6]

```
/scroll-speed
```

scroll with the dialog open. use ← and → to adjust the distance, r to reset it and Enter to save. the jetbrains terminal handles scrolling separately and doesn’t offer this command. [1] [2]

see also: [claude code /buddy](https://dusk.bot/guides/claude-code-buddy)

## how do i get normal text selection back?

**for one selection, hold your terminal’s selection key while you drag.** you can keep fullscreen and still use the mouse wheel afterward. [1]

- **mac terminal.** hold Fn.
- **iterm2.** hold Option.
- **vs code and cursor (now grok build).** [9] hold Shift. on mac, use Option if you enabled `terminal.integrated.macOptionClickForcesSelection`. [1]

if dragging replaces something you wanted to keep on the clipboard, open `/config` → `Copy on select` → `Off`. press Ctrl+Shift+C when you want to copy. Ctrl+C also copies while a selection is active. [1]

for native selection every time, launch claude code from bash or zsh with mouse tracking off. [1]

```
CLAUDE_CODE_NO_FLICKER=1 CLAUDE_CODE_DISABLE_MOUSE=1 claude
```

you keep keyboard scrolling. you lose wheel scrolling and clicks inside claude code, including clicks to expand tool output. [1]

want the wheel but no accidental clicks? from v2.1.195, use this in bash or zsh instead. [4]

```
CLAUDE_CODE_NO_FLICKER=1 CLAUDE_CODE_DISABLE_MOUSE_CLICKS=1 claude
```

you still need the selection key when dragging. if you set both mouse variables, `CLAUDE_CODE_DISABLE_MOUSE` wins. [4]

## why does claude code keep starting in the wrong mode?

**look for an environment variable that overrides your saved `tui` setting.** the slash commands write `"tui": "fullscreen"` or `"tui": "default"` for you. [3] the [claude code settings guide](https://dusk.bot/guides/claude-code-settings) explains which settings file to open.

to use fullscreen for one launch, run this in bash or zsh. claude code added the variable in v2.1.89. [6]

```
CLAUDE_CODE_NO_FLICKER=1 claude
```

to force classic for one launch, use this in the same shell. it works from v2.1.132. [6]

```
CLAUDE_CODE_DISABLE_ALTERNATE_SCREEN=1 claude
```

`CLAUDE_CODE_NO_FLICKER=0` also selects classic. [1] if you set both variables, disabling the alternate screen takes priority. [4]

there are two exceptions worth knowing. screen reader mode keeps ordinary sessions in classic. background sessions you open through agent view or `claude attach` always use fullscreen, even in screen reader mode. [1]

## what if claude code still flickers or leaves old text on screen?

**if fragments of old replies stay on screen, press Ctrl+L on v2.1.280 or later.** claude code redraws the screen and keeps your unfinished prompt. versions v2.1.260 through v2.1.279 cleared the fullscreen display instead. [1]

- **windows terminal.** if old text keeps coming back, make claude code redraw every cell. run the two lines below in powershell before starting an interactive session. [4] [1]

```
$env:CLAUDE_CODE_ALT_SCREEN_FULL_REPAINT = "1"
claude
```

- **iterm2.** if PgUp works but the wheel does nothing, open `Settings` → `Profiles` → `Terminal` → `Enable mouse reporting`. turn it on for the profile you use. [1]
- **tmux.** versions through 3.6 lack synchronized output. if redraws still flash, open claude code in a tab outside tmux. regular tmux works in iterm2, while `tmux -CC` needs classic. [1] see [claude code in tmux](https://dusk.bot/guides/claude-code-tmux) for reconnecting over ssh.

if you’re choosing a [terminal for claude code](https://dusk.bot/guides/best-terminal-for-claude-code), pay attention to how you search and copy. if the screen stays steady but replies take a long time, see [why claude code is slow](https://dusk.bot/guides/claude-code-slow).

see also: [claude code over ssh](https://dusk.bot/guides/claude-code-ssh)

## questions

### why does claude code say it cannot switch renderers in this session?

claude code refuses to restart if it can’t carry over a restriction, such as a `--tools` allowlist or a session-only deny or ask rule. it saves nothing. keep that session open and set your preference in a separate session without those restrictions. [7]

session-only allow rules don’t block a restart. claude code drops them and asks again. [7]

if the message mentions work running in the background, wait for that work to finish before switching. [7]

### why did fullscreen turn itself off after a crash?

from v2.1.236, claude code starts in classic after a failed fullscreen launch. after one failure, it tries fullscreen again on the following launch. after two, it stays in classic until you update or run `/tui fullscreen`. [1]

type `/tui` inside claude code. the `Current renderer` line tells you if a failed start explains the switch. [1]

### can i hide tool output without switching back to classic?

yes. type `/focus` at the fullscreen prompt. claude code shows your last request, a line summarizing tool calls and edit counts, and the final reply. it remembers the choice across terminal sessions. type `/focus` again to turn it off. [2]

### why does copying work locally but fail over ssh?

over ssh, claude code uses a terminal feature called `OSC 52` to reach your clipboard. iterm2 blocks it by default. [1]

for a single copy, hold Option while dragging in iterm2. if you want terminal applications to access your clipboard, turn on `Settings` → `General` → `Selection` → `Applications in terminal may access clipboard`. [1]

## sources

1. [claude code fullscreen rendering, scrolling and copying](https://code.claude.com/docs/en/fullscreen), checked 29 december 2026
2. [claude code commands and aliases](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [claude code terminal renderer settings](https://code.claude.com/docs/en/settings-reference), checked 29 december 2026
4. [claude code environment variables for display and mouse controls](https://code.claude.com/docs/en/env-vars), checked 29 december 2026
5. [claude code terminal configuration and flicker fixes](https://code.claude.com/docs/en/terminal-config), checked 29 december 2026
6. [claude code changelog and command versions](https://code.claude.com/docs/en/changelog), checked 29 december 2026
7. [why claude code refuses to switch renderers](https://code.claude.com/docs/en/errors), checked 29 december 2026
8. [saving a claude code conversation as plain text](https://code.claude.com/docs/en/sessions), checked 29 december 2026
9. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i start a new line in claude code without sending?** start a new line without sending the prompt.](https://dusk.bot/guides/claude-code-new-line)
- [**how do i get notified when claude code finishes?** hear when claude needs an answer.](https://dusk.bot/guides/claude-code-notifications)
- [**how do i change claude code themes?** pick a theme you can read.](https://dusk.bot/guides/claude-code-themes)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
