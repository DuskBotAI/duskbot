---
title: "Claude Code modes and what runs without asking"
description: "Compare all six Claude Code permission modes, set Manual as your default and learn when Shift+Tab approves a plan instead of switching modes."
url: https://dusk.bot/guides/claude-code-modes
---

# which claude code mode should i use?

claude code’s six permission modes are **Manual**, **Accept edits**, **Plan**, **Auto**, **Don’t ask** and **Bypass permissions**.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-modes#how-made)

**a fresh interactive terminal session normally starts in Auto**, so claude can edit files and run commands without asking you. [1] press ShiftTab once at the chat prompt to switch from **Auto** to **Manual** and approve most edits yourself. [1]

## what are the six claude code permission modes?

**start with Manual if you want to read a change before claude makes it.**

say a receipt shows the shipping fee twice. you ask claude to fix `receipt.js` and run `npm test`.

here’s what each mode allows in a local terminal as of 30 december 2026. assume an ordinary project file, no extra permission rules or add-ons, and the bash sandbox off. [1] [2]

| mode and setting | edit `receipt.js` with the file editor | run `npm test` |
| --- | --- | --- |
| **Manual** `default` | asks you first | asks you first |
| **Accept edits** `acceptEdits` | edits without asking | asks you first |
| **Plan** `plan` | normally waits for approval | auto can review the command during planning |
| **Auto** `auto` | can edit without asking | a second model can approve or block it |
| **Don’t ask** `dontAsk` | denies the edit | denies the command |
| **Bypass permissions** `bypassPermissions` | edits without asking | runs without asking |

**Don’t ask** still permits ordinary project reads and tools you approved in advance. choose it for a script that should refuse unfamiliar actions when nobody’s there to answer. [1]

**Bypass permissions** skips most safety checks. keep it to an isolated container or virtual machine without internet access. [1] use [the claude code sandbox](https://dusk.bot/guides/claude-code-sandbox) to limit what commands can reach.

see also: [skip permissions in claude code](https://dusk.bot/guides/claude-code-dangerously-skip-permissions), [claude code cheat sheet](https://dusk.bot/guides/claude-code-cheat-sheet)

## how do i switch modes in claude code?

**press ShiftTab at the chat prompt, with no approval question open.** from **Auto**, the first press takes you to **Manual**. the next takes you to **Accept edits**. [1]

keep going for **Plan** where available, then **Auto**. **Don’t ask** stays out of the cycle. you’ll see **Bypass permissions** only if you enabled it at launch. [1]

if you know which mode you want, start there from your terminal.

- `claude --permission-mode default` starts in **Manual**.
- `claude --permission-mode plan` starts in **Plan**.
- `claude --permission-mode dontAsk` refuses actions that would normally need your approval. [2]

in vs code, click the mode name at the bottom of the prompt box. in the desktop app’s **Code** tab, look below the prompt box or open the **+** menu. [1]

## why does claude code start in auto if manual is called default?

**`default` is the settings name for Manual. a fresh interactive terminal session normally starts in Auto.** that’s the built-in choice from version 2.1.283 onwards. if your model doesn’t support auto or your organisation disables it, claude falls back to manual. [1]

in **Auto**, claude can change project files and run commands before you see them. a separate model looks for actions that go beyond your request. [1] it won’t tell you if the receipt still charges for shipping twice.

for a non-interactive `claude -p` run, the built-in starting mode is **Manual** from version 2.1.302. without a way to get approval, claude denies commands that need it. [1]

## how do i make claude code start in manual or plan mode?

**set `permissions.defaultMode` in `~/.claude/settings.json` for your terminal sessions.** if the file is empty, this starts you in **Manual**. [1]

```
{
  "permissions": {
    "defaultMode": "default"
  }
}
```

for **Plan**, replace `"default"` with `"plan"`. if you already have a `permissions` section, add the setting there and keep your other rules.

want the change for one project only? use `.claude/settings.local.json` in that project. the [settings file you choose](https://dusk.bot/guides/claude-code-settings) matters. project settings take priority over your personal settings. [3]

in vs code, set `claudeCode.initialPermissionMode` to `default` or `plan` in your editor’s user settings. the extension ignores the project’s starting mode. [1]

## how do i leave plan mode without approving the plan?

**press Esc first if claude is asking you to approve the plan.** at that question, ShiftTab approves it. once you’re back at the chat prompt, use ShiftTab to leave plan mode. [1]

if the proposed fix changes how much the customer pays, choose **No, keep planning**. tell claude to leave the order total alone and fix the duplicate line on the receipt.

when the plan looks right, choose **Yes, manually approve edits** to review each change before it lands. [1]

one catch with `/plan` is that it can open a sidebar and leave your current permissions in place. [1] look for `plan mode on` in the status bar. even in plan mode, a shell command that runs during research can change files. [1]

## can claude delete files in accept edits mode?

**yes. Accept edits can approve `rm` and `rmdir` inside your working folders.** protected locations and recognised attempts to remove critical directories still prompt you. [1]

before a cleanup, save a copy of anything you can’t replace, including files you haven’t committed.

if an edit goes wrong, run `/rewind`, select the prompt before the change and choose **Restore code**. you keep the conversation. [4]

there’s a limit. if a shell command deleted a file that claude’s editor never touched in that conversation, `/rewind` has no copy to restore. [4]

## will auto mode ask before a git push?

**claude can push to the current repository’s default branch without asking you.** if you want to approve ordinary pushes, add an `ask` rule to your `permissions` settings. [5]

```
{
  "permissions": {
    "ask": ["Bash(git push *)"]
  }
}
```

that catches commands beginning with `git push`. a command written as `git -C project push` falls outside the pattern. anthropic recommends a `PreToolUse` hook if you need to inspect the full command. [5]

run `/permissions` to see your [permission rules](https://dusk.bot/guides/claude-code-rules) and which file each came from. claude applies matching rules in this order: deny, ask, allow. [2]

## questions

### what’s the difference between auto and accept edits in claude code?

both can edit project files without asking. in a local terminal, **Accept edits** normally asks before running `npm test`. **Auto** can let a second model approve that command for you. in most cloud sessions, **Accept edits** also allows most shell commands without asking. [1]

### why can’t i find plan mode with shift+tab?

claude code skips **Plan** in sessions where `/plan` opens a sidebar. the sidebar keeps your current permissions. start a new session with `claude --permission-mode plan` to enter plan mode directly. [1]

### does don’t ask mean claude can do everything?

no. **Don’t ask** usually refuses actions that need your approval. project reads and pre-approved tools can still run. **Bypass permissions** skips most approval checks, which is why it belongs on an isolated machine. [1]

### is code mode another claude code permission mode?

no. **Code Mode** is an experimental feature that lets claude write javascript to make several tool calls together. it’s off by default. if you turn it on alongside **Auto**, the safety model reviews the javascript as a whole instead of reviewing each call inside it. [6]

## sources

1. [anthropic’s guide to choosing and switching claude code permission modes](https://code.claude.com/docs/en/permission-modes), checked 30 december 2026
2. [anthropic on permission prompts, tools and rule priority](https://code.claude.com/docs/en/permissions), checked 30 december 2026
3. [anthropic on personal and project settings files](https://code.claude.com/docs/en/settings), checked 30 december 2026
4. [anthropic on checkpoints and which files /rewind can restore](https://code.claude.com/docs/en/checkpointing), checked 30 december 2026
5. [anthropic on requiring approval for git pushes in auto mode](https://code.claude.com/docs/en/auto-mode-config), checked 30 december 2026
6. [anthropic on code mode and permission checks in javascript](https://code.claude.com/docs/en/code-mode), checked 30 december 2026

## read next

- [**how do i set up the claude chrome extension safely?** give claude its own chrome profile.](https://dusk.bot/guides/claude-chrome-extension)
- [**how to set up the claude code status line** see your branch and context below the prompt.](https://dusk.bot/guides/claude-code-status)
- [**is it safe to let ai control your computer?** a signed-in browser can still send mail.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**how to restart claude code without losing your conversation** keep the chat, undo the edit.](https://dusk.bot/guides/restart-claude-code)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
