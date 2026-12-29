---
title: "Claude Code themes and dark mode, with a custom theme to copy"
description: "Pick a built-in Claude Code theme, paste a custom JSON file for blue and amber code changes, and fix washed-out colors in your terminal."
url: https://dusk.bot/guides/claude-code-themes
---

# how do i change claude code themes?

claude code themes change the colors of prompts, replies and edits in your terminal. type `/theme` in claude code and choose `dark`, `light` or `auto`. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-themes#how-made)

auto follows your terminal's light or dark background. [1] if you pick `dark` and the window stays white, switch your terminal app to a dark profile too. [1]

## which claude code themes are built in?

claude code has six built-in presets plus `auto`. [3] the picker also lists your own themes and any that came with plugins. [2]

type this where you'd normally ask claude code a question. commands are from the docs, read 28 december 2026. [1] [2]

```
/theme
```

| what you want | what to choose | how it works |
| --- | --- | --- |
| switch with your terminal [1] | `auto` | claude code follows system dark mode only if your terminal switches too |
| a fixed light or dark theme [1] [3] | `dark` or `light` | pick `dark` for a dark background and `light` for a light one |
| help telling colors apart [2] [3] | `dark-daltonized` or `light-daltonized` | each preset uses a colorblind-friendly palette |
| your terminal's palette [2] [3] | `dark-ansi` or `light-ansi` | claude code uses your terminal's shades of red, blue and the other ansi colors |
| your own colors [1] | **new custom theme** | choose colors in the picker or save a json file in `~/.claude/themes/` and select it by name |
| a darker window [1] | a dark profile in your terminal app | claude code leaves the window background alone |

see also: [best terminal for claude code](https://dusk.bot/guides/best-terminal-for-claude-code)

## how do i make a custom claude code theme?

paste this example into a text editor and save `~/.claude/themes/blue-amber.json` as plain text. if the `themes` folder is missing, create it inside the `.claude` folder in your home directory. [1] [10]

this dark theme gives added lines a blue background and removed lines an amber one. a brighter shade marks the words that changed within each line. [1]

```
{
  "name": "blue and amber",
  "base": "dark",
  "overrides": {
    "claude": "#7dd3fc",
    "claudeShimmer": "#c9efff",
    "promptBorder": "#7dd3fc",
    "inactive": "#a9bace",
    "diffAdded": "#102f4c",
    "diffAddedWord": "#18517a",
    "diffRemoved": "#432b0d",
    "diffRemovedWord": "#704414"
  }
}
```

open `/theme` and choose **blue and amber**. theme files reload while a session is running. [1] if your first file doesn't appear in the picker, restart claude code once. [1]

to change the label in the picker, edit `name`. keep the filename the same. claude code uses the filename to remember your choice as `custom:blue-amber`. [1]

## how do i change one color and keep the rest?

highlight a custom theme in the claude code picker and press CtrlE to preview each change. to start from a preset, choose **new custom theme** at the bottom of the list. [1]

- for faint hints and timestamps, change `inactive`. leave `text` alone if replies look fine. [1]
- for the outline around your input, change `promptBorder`. the border around a permission request uses `permission` instead. [1]
- if the spinner flashes the old color, change `claudeShimmer` alongside `claude`. [1]
- if the lines in an edit look right but individual words disappear, adjust `diffAddedWord` and `diffRemovedWord`. [1]

in the file, put only the colors you want to change under `overrides`. `base` fills in the rest. choose any of the six presets for `base`. [1] you can't use `auto` here. without a `base`, claude code uses `dark`. [1]

if one change doesn't show up, compare the spelling with the picker. claude code skips unknown names and invalid colors. [1]

## why do claude code colors look wrong in my terminal?

if the background looks wrong even at a regular shell prompt, change your terminal profile. if only the ansi colors clash, try `dark` in place of `dark-ansi` or `light` in place of `light-ansi`. that takes your terminal's palette out of the picture. [1] [3]

- in **terminal on mac**, open **settings**, then **profiles**. select your profile and open **text**. use **background** for the whole window or **ansi colors** for individual shades. [5]
- in **windows terminal**, change **color scheme** in your profile's **appearance** settings. for automatic switching, set a light and a dark scheme under `colorScheme` in that profile. [6]
- in **vs code**, the built-in terminal can wash out colors as it adjusts text for contrast. to see the original shades, set `terminal.integrated.minimumContrastRatio` to `1` in vs code settings. restore the default if the text gets harder to read. [7]

if only code blocks look wrong, press CtrlT inside the claude code theme picker to toggle syntax highlighting. [4] to turn off highlighting in file previews and edits too, set `syntaxHighlightingDisabled` to `true` in claude code settings. [3]

## why do the same colors look different inside tmux?

inside tmux, claude code uses at most 256 colors by default. [8] compare the same theme outside tmux before changing your hex colors.

if your terminal supports 24-bit color, add this line to your `~/.tmux.conf` file so tmux can pass those colors through. [8]

```
set -ga terminal-overrides ',*:Tc'
```

once tmux has loaded the setting, set `CLAUDE_CODE_TMUX_TRUECOLOR` to `1` in the shell that starts claude code. [8] unset the variable to restore the default. even `0` and `false` turn truecolor on. [8]

see also: [claude code in tmux](https://dusk.bot/guides/claude-code-tmux)

## questions

### how do i turn on claude code dark mode without opening the menu?

set the theme directly at the claude code prompt. the same command works in the claude mobile app when you use [remote control](https://dusk.bot/claude-code-from-your-phone). [2]

```
/config theme=dark
```

### why does my claude code theme change when i open another project?

a project can override your personal theme. look for `theme` in `.claude/settings.local.json` first, then in the project's `.claude/settings.json` file. both take priority over the choice in your `~/.claude/settings.json` file. [10] [3]

### why does claude code ignore my custom diff colors?

if the accent changes but the lines in an edit keep their old colors, look at your version. claude code 2.1.246 fixed a bug that ignored custom line backgrounds in edits and the theme preview. [9] on an older version, [update claude code](https://dusk.bot/guides/update-claude-code) before rewriting your theme.

### can i use an animated claude code theme in the terminal?

no. claude code can't draw animated backdrops in the terminal. those come from mods in the code tab of the claude desktop app. [11]

## sources

1. [claude code terminal themes and custom colors](https://code.claude.com/docs/en/terminal-config), checked 28 december 2026
2. [claude code commands for themes and settings](https://code.claude.com/docs/en/commands), checked 28 december 2026
3. [claude code theme values and syntax highlighting](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026
4. [claude code shortcuts in the theme picker](https://code.claude.com/docs/en/interactive-mode), checked 28 december 2026
5. [apple terminal profile colors](https://support.apple.com/guide/terminal/change-profiles-text-settings-trmltxt/mac), checked 28 december 2026
6. [microsoft on windows terminal profile colors](https://learn.microsoft.com/en-us/windows/terminal/customize-settings/profile-appearance), checked 28 december 2026
7. [microsoft on vs code terminal contrast](https://code.visualstudio.com/docs/terminal/appearance), checked 28 december 2026
8. [claude code on truecolor inside tmux](https://code.claude.com/docs/en/env-vars), checked 28 december 2026
9. [claude code release notes for custom diff colors](https://code.claude.com/docs/en/changelog), checked 28 december 2026
10. [claude code settings files and which one takes priority](https://code.claude.com/docs/en/settings), checked 28 december 2026
11. [claude code desktop mods and animated backgrounds](https://code.claude.com/docs/en/plugins/mods/interface), checked 28 december 2026

## read next

- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i install claude code on mac, windows or linux?** a version number tells you only part of the story.](https://dusk.bot/guides/install-claude-code)
- [**how do i uninstall claude code?** remove the command and keep your chats.](https://dusk.bot/guides/uninstall-claude-code)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
