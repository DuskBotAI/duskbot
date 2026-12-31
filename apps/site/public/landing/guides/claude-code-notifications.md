---
title: "Claude Code notifications when it’s done or needs you"
description: "Get a sound when Claude Code finishes or an alert when it needs permission. Copy a hook for Mac, Linux or Windows, or send alerts to your phone."
url: https://dusk.bot/guides/claude-code-notifications
---

# how do i get notified when claude code finishes?

in claude code, open `/config` → `Config` → `Local notifications` for alerts when work finishes or needs approval. [7] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-notifications#how-made)

use `auto` for desktop alerts in ghostty, kitty or iterm2, or `terminal_bell` to send a bell signal in any terminal. [2] for phone alerts, connect remote control and turn on push in `/config`. [5]

## where will you be when claude finishes?

claude code sends its built-in local alerts when you appear to be away from the terminal. [1] switch to another app while you wait. if you’re choosing a [terminal for claude code](https://dusk.bot/guides/best-terminal-for-claude-code), the difference is what happens without a hook.

settings from the makers’ docs, read 29 december 2026.

| where you are | what to use | what to expect |
| --- | --- | --- |
| in another app, with ghostty or kitty open [1] [2] | `auto` | a desktop alert when claude code detects the terminal |
| in another window on a mac with iterm2 [1] | `auto` and iterm2’s alert settings | a desktop alert once you allow alerts from terminal escape sequences |
| within earshot of apple terminal [1] | `terminal_bell` and `Audible bell` | a sound. the default setting stays silent |
| working in warp or the vs code integrated terminal [1] | `terminal_bell` or a `Notification` hook | the default sends no desktop alert in these terminals |
| away from the vs code extension’s chat window [6] | `claudeCode.systemNotifications` | the extension’s new look can send system alerts when claude needs you from v2.1.354 |
| connected to a server over ssh without tmux [1] [6] | `auto` from v2.1.326 | ghostty, kitty or iterm2 can show the alert on the computer in front of you |
| working in a visible tmux pane [1] | `allow-passthrough` on | the alert reaches a supported outer terminal. switching to another tmux window stops it |
| away from your computer with your phone [5] | remote control and mobile push | get questions and permission requests, or let claude decide when to send an update |

## how do i make claude code play a sound when it finishes?

**choose `terminal_bell` and make sure your terminal plays the bell aloud.** claude code sends the signal. your terminal decides what you hear. [2] [1]

at the claude code prompt, open settings and find `Local notifications` on the `Config` tab. [7] [2]

```
/config
```

you can also put this in `~/.claude/settings.json`. if you already have [claude code settings](https://dusk.bot/guides/claude-code-settings), add the key alongside the others. [1]

```
{
  "preferredNotifChannel": "terminal_bell"
}
```

- **apple terminal.** open `Settings` → `Profiles` → `Advanced` and turn on `Audible bell`. on `auto`, claude code sends a bell character only when the audible bell is off. the window flashes if the profile’s `Visual bell` is on. with dock bounce on in that profile, the icon bounces while terminal is in the background. [1]
- **iterm2.** for sound and a desktop alert together, choose `iterm2_with_bell`. [2] open `Settings` → `Profiles` → `Terminal`. turn on `Notification Center Alerts`, then open `Filter Alerts` and enable `Send escape sequence-generated alerts`. [1]
- **ghostty.** if desktop alerts disappeared, look for `desktop-notifications = false` in your ghostty configuration. change it to `true`, the default. [8] also allow your terminal to send notifications in your operating system’s settings. [1]

## why does claude code wait a minute to notify me?

**the idle alert gives you about 60 seconds to reply. use a `Stop` hook if you want a sound as soon as claude finishes responding.** [3]

- `idle_prompt` fires if you haven’t typed since the reply and no background agent is still working. [4]
- `permission_prompt` waits about six seconds in the terminal. each keystroke postpones the alert. [4]
- `Stop` runs after each completed reply, even a short answer. interrupting claude or hitting an api error triggers a different event. [4]

for a sound after each reply on macos, put this hook in `~/.claude/settings.json`. it plays the system’s glass sound. [1] [3]

```
{
  "hooks": {
    "Stop": [{
      "hooks": [{
        "type": "command",
        "command": "afplay /System/Library/Sounds/Glass.aiff"
      }]
    }]
  }
}
```

if claude finishes a reply explaining why a test failed, you’ll hear the same sound as when it passes. `Stop` tells you the reply ended. [4]

see also: [openclaw hooks](https://dusk.bot/guides/openclaw-hooks)

## how do i get a desktop alert only when claude needs permission?

**use a `Notification` hook with `permission_prompt` as its matcher.** claude code added notification matchers in v2.0.37. [3] [6]

pick the example for your computer and put it in `~/.claude/settings.json`. hooks run shell commands automatically. read the command before saving it. if you already have a `hooks` object, add the event inside it and keep your existing hooks. [3]

**macos** uses script editor to display the alert. [3]

```
{
  "hooks": {
    "Notification": [{
      "matcher": "permission_prompt",
      "hooks": [{
        "type": "command",
        "command": "osascript -e 'display notification \"Claude Code needs your attention\" with title \"Claude Code\"'"
      }]
    }]
  }
}
```

**linux** uses your desktop’s notification service. [3]

```
{
  "hooks": {
    "Notification": [{
      "matcher": "permission_prompt",
      "hooks": [{
        "type": "command",
        "command": "notify-send 'Claude Code' 'Claude Code needs your attention'"
      }]
    }]
  }
}
```

**windows** opens a dialog box. it can appear behind the terminal window. [3]

```
{
  "hooks": {
    "Notification": [{
      "matcher": "permission_prompt",
      "hooks": [{
        "type": "command",
        "command": "powershell.exe -Command \"[System.Reflection.Assembly]::LoadWithPartialName('System.Windows.Forms'); [System.Windows.Forms.MessageBox]::Show('Claude Code needs your attention', 'Claude Code')\""
      }]
    }]
  }
}
```

to include the idle reminder, change the matcher to `permission_prompt|idle_prompt`. an empty matcher also catches unrelated events such as a successful sign-in. [3] [4]

for an alert after every reply on linux or windows, change `Notification` to `Stop` and remove the `matcher` line. keep the command for your system. [3]

see also: [codex hooks](https://dusk.bot/guides/codex-hooks)

## why isn’t my notification hook working?

**first find out whether claude code loaded the hook.** at the claude code prompt, open the hooks browser. [3]

```
/hooks
```

look under `Notification` or `Stop`. select the hook to see its command and the file it came from. [4] if it’s missing, look for a second `hooks` key or a spelling error. matchers care about capital letters. [3]

for the permission example, press Esc to return to the prompt. press Shift+Tab until the status bar shows `manual mode on`. ask claude to make an edit that needs permission, then switch windows and leave the prompt unanswered. [3]

**macos shows nothing.** run this once in your mac’s terminal. [3]

```
osascript -e 'display notification "test"'
```

open `System Settings` → `Notifications` → `Script Editor` → `Allow Notifications`. run the command again. macos can silently block the first alert without asking you for permission. [3]

**linux shows nothing.** run this in a shell on the same machine as claude code. [3]

```
notify-send 'Claude Code' 'test'
```

if the shell can’t find the command, debian and ubuntu provide it in `libnotify-bin`. a headless server usually lacks the desktop service that displays the alert. use terminal forwarding over ssh instead. [3] [1]

**windows shows nothing.** look behind the terminal for the dialog. inside wsl, windows interop needs to make `powershell.exe` available on your `PATH`. [3]

## how do i get notifications over ssh or inside tmux?

**over ssh, leave `auto` on for ghostty, kitty or iterm2 from claude code v2.1.326. inside tmux, also turn on passthrough.** [1] [6]

run this in the shell on the machine where claude code runs to find its version. [1]

```
claude --version
```

with tmux 3.3 or later, passthrough lets programs in a visible pane send escape sequences directly to your terminal. [1] [9] use it with programs you trust. add this line to `~/.tmux.conf` on the machine running tmux. [1]

```
set -g allow-passthrough on
```

reload the file from your shell, then restart claude code. [1]

```
tmux source-file ~/.tmux.conf
```

leave the pane visible. a pane in another tmux window sends no alert with this setting. [1] you can switch to another desktop app while keeping that window selected.

before claude code v2.1.326, or with tmux older than 3.3, set `preferredNotifChannel` to `"ghostty"`, `"kitty"` or `"iterm2"` on the machine running claude code. [1] the [tmux and ssh guide](https://dusk.bot/guides/claude-code-tmux) covers reconnecting to the session.

## how do i get claude code notifications on my phone?

**connect remote control and choose which alerts should reach the claude app.** your computer must stay on with claude code running. [5]

remote control supports pro, max, ultra, team and enterprise. an api key won’t work. [5] on team and enterprise, an owner must enable remote control first. [5]

1. install the claude app on ios or android. sign in with the same account and organization as your terminal. allow notifications when your phone asks. [5]
2. connect your current conversation. connected devices can see its history and send messages to the local session. [5] type this at the claude code prompt and select `Enable Remote Control` if asked. [5]

```
/remote-control
```

open `/config` in the terminal and turn on either switch or both. [5]

- `Push when actions required` covers permission requests and questions.
- `Push when Claude decides` lets claude send an update when it judges one useful, such as after a long task. claude code added this push tool in v2.1.110. [6]

you can also ask for an alert in your prompt. claude code offers no separate switch for each event. [5]

```
notify me when the tests finish
```

if `/config` says `No mobile registered`, open the app on your phone. the warning clears the next time remote control connects. [5] see [using claude code from your phone](https://dusk.bot/claude-code-from-your-phone) to continue the conversation there.

## questions

### why do i get two notifications from claude code?

a hook runs alongside the built-in alert. [1] if you prefer the hook, set `preferredNotifChannel` to `"notifications_disabled"` to silence the built-in local alert. [2] if you prefer the terminal’s alert, use `/hooks` to find the file containing the extra command. [4]

### can i hide claude’s reply from desktop notifications?

yes. open `/config` and turn off `Show previews in local notifications`. you’ll get a generic message instead of the session name and opening words of the reply. [2] the setting requires v2.1.348 or later and rolls out gradually. v2.1.353 turned previews on for most claude.ai accounts. [2] [6]

### why is my phone quiet when push is on?

claude code skips pushes while you type in the connected terminal. on ios, look under `Settings` → `Notifications` → `Claude` and review focus modes and notification summaries. on android, battery optimization can delay alerts. [5]

if you set `inputNeededNotifEnabled` in your settings file, change `Push when actions required` in `/config` and change it back. that saves the choice to your account, which controls delivery. [2] v2.1.354 also fixed the two push switches overwriting each other across devices. [6]

### can i get an alert the instant claude asks for permission?

yes. use a `PermissionRequest` hook for a tool approval. the `permission_prompt` notification waits about six seconds. [4] in the hook examples, change the event name to `PermissionRequest` and remove the `matcher` line. that event filters by tool name, so `permission_prompt` won’t match it. [3] [4]

## sources

1. [claude code terminal alerts, bells and tmux](https://code.claude.com/docs/en/terminal-config), checked 29 december 2026
2. [local notification channels, previews and push settings](https://code.claude.com/docs/en/settings-reference), checked 29 december 2026
3. [claude code notification hooks for mac, linux and windows](https://code.claude.com/docs/en/hooks-guide), checked 29 december 2026
4. [hook timing, matchers and permission requests](https://code.claude.com/docs/en/hooks), checked 29 december 2026
5. [remote control requirements and mobile push notifications](https://code.claude.com/docs/en/remote-control), checked 29 december 2026
6. [claude code notification changes by version](https://code.claude.com/docs/en/changelog), checked 29 december 2026
7. [opening claude code settings in the terminal](https://code.claude.com/docs/en/settings), checked 29 december 2026
8. [ghostty desktop notification setting](https://ghostty.org/docs/config/reference), checked 29 december 2026
9. [tmux passthrough and pane visibility](https://github.com/tmux/tmux/blob/master/tmux.1), checked 29 december 2026

## read next

- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**how do i get a claude code buddy?** one buddy per account. pick it in each app.](https://dusk.bot/guides/claude-code-buddy)
- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i start a new line in claude code without sending?** start a new line without sending the prompt.](https://dusk.bot/guides/claude-code-new-line)
- [**why is claude code so slow?** find out where the wait starts.](https://dusk.bot/guides/claude-code-slow)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
