---
title: "Best terminal for Claude Code on Mac, Linux and Windows"
description: "Compare Ghostty, iTerm2, Kitty, Windows Terminal and more for Shift+Enter, alerts, copying over SSH and image paste. See what works before you switch."
url: https://dusk.bot/guides/best-terminal-for-claude-code
---

# what's the best terminal for claude code?

for claude code, pick ghostty on mac or kitty on linux if you want shift+enter and desktop alerts without setup. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/best-terminal-for-claude-code#how-made)

on windows, use windows terminal 1.25 or later for shift+enter. [1] already using iterm2? keep it and enable alerts in your profile. for a new line in any terminal, press CtrlJ. [1]

## what works out of the box in each claude code terminal?

in a local fullscreen session, drag across text and release to copy it. [3] over ssh, your terminal decides whether to accept text from the server. [4]

image shortcuts are for local sessions. [2] where listed, previews need fullscreen and don't work through third-party providers. [13] the table covers sessions outside tmux. shortcuts and commands from the docs, read 28 december 2026.

| terminal | shift+enter for a new line | claude code alerts | copy over ssh | image paste and previews |
| --- | --- | --- | --- | --- |
| ghostty [1] [5] | yes | desktop if claude code detects ghostty | allowed | CtrlV. previews from claude code 2.1.353 [13] |
| kitty [1] [6] | yes | desktop if claude code detects kitty | allowed | CtrlV. previews from claude code 2.1.353 [13] |
| iterm2 [1] [4] | yes | enable profile alerts | off by default. hold Option and drag | CmdV or CtrlV. [2] previews need iterm2 3.7.9+ and claude code 2.1.354+ [13] |
| apple terminal [1] [4] | anthropic suggests it on macos 27. [13] use CtrlJ on older versions | silent. optional flash or dock bounce | no automatic copy. hold Fn and drag | CtrlV |
| windows terminal [1] [9] | yes from 1.25. use CtrlJ on older versions | none | supported | AltV including wsl |
| wezterm [1] [10] | yes | none | allowed | CtrlV. on windows or wsl, AltV |
| warp [1] [11] | yes | none | blocked by default | CtrlV. on windows or wsl, AltV |
| vs code terminal [1] [12] | needs terminal setup | none | supported since 1.91 | CtrlV. on windows or wsl, AltV |

## should i switch from iterm2 or kitty to ghostty for claude code?

keep iterm2 if missed alerts are the only reason you're thinking of switching. open **settings**, then **profiles**, then **terminal**. turn on **notification center alerts**. under **filter alerts**, enable **send escape sequence-generated alerts**. [1] [7]

ghostty makes copying from a trusted server easier. programs on that server can replace your clipboard without asking. [5] iterm2 blocks those requests by default. [4] i'd keep that protection if i worked on servers other people control.

kitty already gives you shift+enter and desktop alerts. [1] ghostty distributes its own mac build and relies on others for linux packages. [15] kitty publishes builds for both systems. [16]

## how do i stop shift+enter from sending half a prompt?

press CtrlJ or type a backslash followed by Enter. both add a line in gnome terminal and jetbrains editors, where shift+enter can't do that. [1]

in vs code, cursor (now grok build) [21] and devin desktop, claude code's setup command adds shift+enter. it also turns off graphics acceleration in the terminal and changes mouse wheel sensitivity. [1] stick with CtrlJ to leave your editor settings alone.

skip this command in iterm2. shift+enter already works there, and the command grants programs clipboard access after a restart. [1]

for vs code, cursor, devin desktop, zed or alacritty before 0.16, run this once at the claude code prompt. [1] use the terminal itself, outside tmux or screen.

```
/terminal-setup
```

foot and alacritty 0.16 or later handle shift+enter without setup on claude code 2.1.269 or later. [1]

need more room? ctrl+g edits your prompt in your text editor. [2] the [claude code cheat sheet](https://dusk.bot/guides/claude-code-cheat-sheet) covers editing and recovering drafts.

see also: [claude code themes](https://dusk.bot/guides/claude-code-themes)

## why didn't claude code tell me it was done?

claude code waits about 60 seconds after a reply before sending an idle alert. [14] claude code skips that alert if you've typed since the reply or a background agent is still running. a permission prompt needs about 6 seconds without a keystroke before claude code alerts you. [14]

if ghostty or kitty stays quiet, make sure your operating system allows notifications from that terminal. [1] for a bell in any terminal, add this field to `~/.claude/settings.json` alongside your existing settings. [1]

```
{
  "preferredNotifChannel": "terminal_bell"
}
```

your terminal decides whether the bell makes a sound. in apple terminal, turn on **audible bell** under **settings**, **profiles**, **advanced** to hear it. [1]

## why is my clipboard still empty after copying over ssh?

your terminal can refuse a copy request. over ssh, claude code can confirm it sent the request, called `OSC 52`, even if your clipboard never changed. [4]

for a single selection in iterm2, hold Option while you drag, then press CmdC. in apple terminal, hold Fn while you drag, then copy the same way. [4] both leave clipboard permissions alone.

allowing clipboard writes lets any program running in iterm2 replace what you copied. find the switch under **settings**, **general**, **selection**, **applications in terminal may access clipboard**. [8] restart iterm2 after enabling it. [1]

to copy just the code from the latest reply, enter this at the claude code prompt. [17]

```
/copy
```

when the reply contains code blocks, pick the one you want. if your terminal blocks clipboard writes, press w in the picker to save the selection to a file on the server. [17]

copying locally on linux? fullscreen selection uses `wl-copy` on wayland or `xclip` or `xsel` on x11. without one of those tools, switching terminal apps won't fix the missing copy. [3]

see also: [claude code on ubuntu](https://dusk.bot/guides/install-claude-code-ubuntu)

## can i paste a screenshot if my terminal can't show pictures?

yes. a numbered image tag at the cursor means claude code attached your screenshot. [2] when claude links to the image in a reply, hold Cmd on mac or Ctrl on windows or linux. click the link to open the picture in your usual viewer. [20]

if no tag appears, drag the image file into the prompt. [20] wsl accepts both CtrlV and AltV, so use AltV if the terminal intercepts CtrlV. [18] on linux, claude code can tell you which clipboard package is missing, `wl-clipboard` or `xclip`. [13]

if your version predates previews in the table, [update claude code](https://dusk.bot/guides/update-claude-code). in iterm2, open a tab outside tmux to see previews. [13]

## questions

### why does shift+enter work in ghostty until i open tmux?

tmux sends plain enter by default. tmux also blocks desktop alerts on the way back to ghostty. the [claude code tmux settings](https://dusk.bot/guides/claude-code-tmux) cover extended keys for new lines and notification forwarding for visible panes. [1]

### why does option+p type a symbol on my mac?

your terminal may be using option to type special characters. claude code needs option as meta to switch models with OptionP. [2]

ghostty already treats option as alt on u.s. layouts. on other layouts, set `macos-option-as-alt` to `left` and keep the right option key for accents. [5] in iterm2, choose **esc+** for the option keys under **settings**, **profiles**, **keys**, **general**. [1]

### does a new terminal make claude code ask before every edit?

no. from version 2.1.283, claude code starts interactive terminal sessions in auto mode by default when available. [22] background checks can let edits and commands run without asking. at an empty prompt, press ShiftTab until you see manual mode to approve most edits yourself. [22]

### does switching terminals turn off claude code diagnostics?

no. on a direct connection, claude code sends usage metrics to anthropic and third-party logging services by default. setting `DISABLE_TELEMETRY=1` stops those metrics and can disable remote control. [19] where error reporting is on, `DISABLE_ERROR_REPORTING=1` stops reports to the third-party error tracker. [19]

## sources

1. [anthropic on terminal setup, shift+enter, alerts and tmux](https://code.claude.com/docs/en/terminal-config), checked 28 december 2026
2. [claude code keyboard shortcuts and image paste](https://code.claude.com/docs/en/interactive-mode), checked 28 december 2026
3. [claude code fullscreen selection and local clipboards](https://code.claude.com/docs/en/fullscreen), checked 28 december 2026
4. [anthropic on getting copied text back over ssh](https://code.claude.com/docs/en/troubleshooting), checked 28 december 2026
5. [ghostty defaults for clipboard access, notifications and option](https://ghostty.org/docs/config/reference), checked 28 december 2026
6. [kitty clipboard permissions](https://sw.kovidgoyal.net/kitty/conf/), checked 28 december 2026
7. [iterm2 profile alerts and filters](https://iterm2.com/documentation-preferences-profiles-terminal.html), checked 28 december 2026
8. [iterm2 clipboard permissions for terminal programs](https://iterm2.com/documentation-preferences-general.html), checked 28 december 2026
9. [microsoft on windows terminal clipboard support over ssh](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/set-clipboard), checked 28 december 2026
10. [wezterm clipboard escape sequences](https://wezterm.org/escape-sequences.html), checked 28 december 2026
11. [warp default clipboard access](https://docs.warp.dev/terminal/settings/all-settings/), checked 28 december 2026
12. [microsoft on clipboard support in the vs code terminal](https://code.visualstudio.com/updates/v1_91), checked 28 december 2026
13. [claude code release notes on apple terminal and image previews](https://code.claude.com/docs/en/changelog), checked 28 december 2026
14. [anthropic on when permission and idle alerts fire](https://code.claude.com/docs/en/hooks), checked 28 december 2026
15. [ghostty downloads for mac and linux](https://ghostty.org/docs/install/binary), checked 28 december 2026
16. [kitty builds for mac and linux](https://sw.kovidgoyal.net/kitty/binary/), checked 28 december 2026
17. [claude code commands and the copy picker](https://code.claude.com/docs/en/commands), checked 28 december 2026
18. [claude code keybindings for image paste on wsl](https://code.claude.com/docs/en/keybindings), checked 28 december 2026
19. [anthropic on claude code usage metrics and error reports](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
20. [anthropic on dragging images into claude code and opening them in a viewer](https://code.claude.com/docs/en/common-workflows), checked 28 december 2026
21. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
22. [claude code help: permission modes](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
