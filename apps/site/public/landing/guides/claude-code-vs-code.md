---
title: "Claude Code VS Code extension setup and common fixes"
description: "Install Anthropic’s Claude Code extension, open the sidebar without the icon, review a diff and resume the same chat in the VS Code terminal."
url: https://dusk.bot/guides/claude-code-vs-code
---

# how do i install and use claude code in vs code?

in vs code, open **extensions**, search for `@id:anthropic.claude-code` and install **claude code for vs code** by anthropic. [1] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-vs-code#how-made)

click **claude code** in the status bar and sign in through your browser. [2] [3] the chat panel works without the standalone cli. install the cli if you want to run `claude` in a terminal. [4]

## should i use the claude code extension or the terminal?

start with the chat panel if you want to approve individual changes. if you already use the command-line interface (cli), you can keep working there and see its diffs in the editor. [3] [4]

the terminal column assumes you installed both and opened the cli in vs code’s integrated terminal. they share your saved login and conversation history. [2] [4]

| what you want to do | extension chat panel | cli in the integrated terminal |
| --- | --- | --- |
| start a conversation [2] [4] | click the claude icon. the extension includes its own copy of claude code | install the standalone cli and run `claude`. it connects to the extension automatically |
| ask about selected lines [3] [4] | see the line count in the prompt box and remove the selection with the × button | the transcript shows which file and how many lines you sent |
| keep ignored text out of a prompt [4] | the panel omits selections in git-ignored files with both ignore settings on | the cli can receive those selections. add a `Read` deny rule for sensitive files |
| review a proposed edit [3] [4] | in manual mode, accept or reject individual changes in the editor | the connected cli also opens diffs in the editor |
| review work after an edit [4] [10] | `Claude Code: Review Session Changes` opens a read-only tab from v2.1.334 | that command is unavailable in terminal mode. use `/diff` to see working tree changes |
| run a shell command yourself inside the chat [4] [10] | ask claude to run it or attach output from a terminal | with sandboxing on, commands you type in shell mode run outside the sandbox in most sessions. the automatic reply costs a prompt. only the cli has the `!` shortcut |
| read editor errors and warnings [4] | claude can read them from v2.1.285 | the connected cli can read them from the problems panel too |
| choose the starting permission mode [4] [9] | set `claudeCode.initialPermissionMode` in vs code’s **user** settings. in a wsl, ssh or dev container window, use **remote** settings. from v2.1.225, vs code ignores workspace values | set `permissions.defaultMode` in `~/.claude/settings.json` or the project’s settings. choose manual to review edits. skipping permissions lets claude edit files and run commands without asking. only skip them in a sandbox with no internet access. the cli ignores `auto` and `bypassPermissions` in `.claude/settings.json` and `.claude/settings.local.json` |
| continue an earlier conversation [3] [4] | pick the conversation in **session history** | run `claude --resume` in the folder where you started it |

see also: [claude code in zed](https://dusk.bot/guides/claude-code-zed), [claude code new line](https://dusk.bot/guides/claude-code-new-line)

## how do i install the right claude code extension?

**look for anthropic as the publisher and `anthropic.claude-code` as the extension id.** similar names can appear in search. the full id picks out the official listing. [2] [6]

you need vs code 1.94.0 or later on macos, windows or linux. open a project folder you trust. [2] [1]

1. press Cmd+Shift+X on mac or Ctrl+Shift+X on windows and linux to open **extensions**. [5]
2. paste `@id:anthropic.claude-code` into the search box. [6]
3. select **claude code for vs code** by anthropic and click **install**. [1]

if your shell already recognizes `code`, you can install or update the same extension from a terminal. [7] [1]

```
code --install-extension anthropic.claude-code
```

if you work in cursor (now grok build), [13] follow the [claude code setup for cursor](https://dusk.bot/guides/claude-code-in-cursor).

## how do i open claude code if the icon is missing?

**click claude code in the status bar, even with no file open.** the orange icon at the top right of the editor appears when you open a file. [3]

to put the chat beside your code, open the command palette with Cmd+Shift+P on mac or Ctrl+Shift+P on windows and linux. run `Claude Code: Open in Side Bar`. for an editor tab, run `Claude Code: Open in New Tab`. claude remembers your choice. [4]

when the sign-in screen opens, choose how you want to pay. [2]

- **claude.ai subscription.** choose this for pro, max, ultra, team or enterprise. finish signing in through your browser. [2]
- **anthropic console.** you pay for api usage. the standard console sign-in creates an api key in your organization. choose **anthropic console (no api key)** if you see it and want to avoid creating one. [2]

if your browser stays closed, open the address in the chat panel yourself. paste the authorization code back into vs code and click **continue**. [2]

to confirm which account you’re using, type `/` in the prompt box and choose **status**. [2]

## how do i ask claude about a few lines of code?

**select the lines in the editor and look for the line count in the prompt box.** claude receives your selection and the open file’s path by default. it can still search the rest of the project. [2] [3]

to put an explicit reference like `@search.ts#12-24` in the prompt, keep the editor focused. press Option+K on mac or Alt+K on windows and linux. [3]

suppose the search box sends a request when someone enters only spaces. choose **plan** at the bottom of the prompt box to review an approach before any edits. [3] then type this in the chat panel.

```
why does this search send a request for three spaces? trace the selected code and point out where to stop it.
```

for a second file, type `@` followed by part of its name. you can also right-click it in the explorer and choose `Claude Code: Add to Chat`. [3]

to drop one selection, click the × beside the line count. to stop attaching selections automatically, turn off `claudeCode.attachSelection` from v2.1.300. the separate `claudeCode.attachOpenFile` setting controls the file path from v2.1.271. [4]

## how do i review a diff before claude changes my files?

**choose manual at the bottom of the prompt box before asking for an edit.** from v2.1.283, auto is the built-in default. claude can edit files without asking in that mode. [9]

for new conversations, the extension uses `claudeCode.initialPermissionMode` first. next comes the last mode you picked in the prompt box, if it was **manual**, **accept edits** or **auto**. [9] otherwise, the extension looks for `permissions.defaultMode` in managed settings or `~/.claude/settings.json` before using the built-in default. [9]

in manual mode, claude asks before file edits and most shell commands. [3] for the search example, type this in the chat panel.

```
skip the request when the search contains only whitespace. leave the text in the search box alone.
```

**keep the proposed diff open and unsaved.** saving it can approve the edit by accident. closing it can reject the edit or lose your adjustments. [3]

1. read the proposed changes in the editor. if claude also rewrites the input, choose **reject this change** under that part. [3]
2. choose **accept this change** under the part you want. these buttons work in diffs with up to 100 changes. [3]
3. click **yes** in the chat panel to apply your choices, or **no** to reject the edit. [3]

afterward, open the command palette and run `Claude Code: Review Session Changes` on v2.1.334 or later. it can miss files that only shell commands changed. [4]

for those files, use the **current** working tree view in the cli. type this at the claude code prompt in your terminal. [10]

```
/diff
```

## how do i move the same conversation to the terminal?

**close the chat in the editor and resume it from the same project folder.** keeping one conversation open in two places can mix up its messages. [5] [4]

if you haven’t already, [install the standalone claude code cli](https://dusk.bot/guides/install-claude-code). in vs code, choose **terminal > new terminal**. [8] from the project folder, run this in the shell and select the conversation. [4]

```
claude --resume
```

for a fresh conversation, run this in the integrated terminal. the cli connects to the extension automatically. [4]

```
claude
```

**coming back to the panel?** exit the cli session first. open the same folder in vs code, click **session history** at the top of the chat and choose the conversation. if the button is missing, click the claude icon in the activity bar. [3] [5]

if you use a separate terminal app, start claude in the folder open in vs code. then type this at the claude code prompt and select vs code. [4]

```
/ide
```

if you see `No available IDEs detected`, confirm the extension is installed and both windows point to the same folder. [4]

## why isn’t the claude code extension working?

**update the extension in the extensions view, then run `Developer: Reload Window` from the command palette.** if the problem remains, use the symptom to narrow it down. [5]

- **no icon or commands.** look for restricted mode. the extension stays off there. only if you trust the folder, run `Workspaces: Manage Workspace Trust` from the command palette. [5]
- **empty chat panel.** update to at least v2.1.309 and reload. if it stays blank, run `Claude Code: Show Logs`. remove private information before sharing a log. [5]
- **`Not logged in · Please run /login`.** finish signing in on the screen that opens. reload the window if no screen appears. [5]
- **the icon opens a terminal.** turn off `claudeCode.useTerminal` in vs code settings to get the chat panel back. [4]
- **the panel works but the shell can’t find `claude`.** the extension doesn’t add it to your `PATH`. after a standalone install, quit and reopen vs code so its terminal picks up the new path. [4] [11]
- **`Claude Code process exited with code 1`.** click **show logs** beside the error in vs code to find the cause. for a more specific error, run `claude` in a terminal in the same project. [12] follow the [exit code 1 fixes](https://dusk.bot/guides/claude-code-exited-with-code-1) for that message.

## questions

### how do i make manual mode the default in vs code?

open settings with Cmd+, on mac or Ctrl+, on windows and linux. search for `claudeCode.initialPermissionMode` and set it to `manual` under **user**. [4] [9]

from v2.1.225, vs code ignores workspace values for this setting. in a wsl, ssh or dev container window, use remote settings. the [claude code settings guide](https://dusk.bot/guides/claude-code-settings) covers the files the extension shares with the cli. [4]

### can claude read my terminal output without me pasting it?

yes, from extension v2.1.339, the chat panel can look up recent commands and output in open terminals with shell integration. [5] it can’t on amazon bedrock, with telemetry off or with a process wrapper set. [5] manual mode asks first by default. [3]

terminal output can contain secrets that the extension misses. file read rules don’t filter that text. to require approval, type `/` in the prompt box, choose **permissions** and add an `ask` rule for `mcp__claude-vscode__getTerminalCommands`. [3]

### where did my previous claude code conversations go?

open the folder where you started the chat. turn off the session filters and expand **archived sessions**. by default, claude code archives eligible conversations after 14 days without activity and deletes sessions after 30 days, including archived ones. [3]

if you see `This session is still open somewhere else`, close the other conversation first. if nothing else is open, wait about 10 minutes for the old process to end. [5]

### can i open claude code in a separate window?

yes. run `Claude Code: Open in New Window` from the command palette to start a separate conversation in vs code. [4] to work outside the editor, see [claude code for desktop](https://dusk.bot/guides/claude-code-gui).

## sources

1. [anthropic’s claude code extension on the visual studio marketplace](https://marketplace.visualstudio.com/items?itemName=anthropic.claude-code), checked 29 december 2026
2. [installing claude code in vs code and signing in](https://code.claude.com/docs/en/vs-code), checked 29 december 2026
3. [selecting code, reviewing edits and managing conversations](https://code.claude.com/docs/en/vs-code-guide), checked 29 december 2026
4. [vs code extension settings, shortcuts and cli connections](https://code.claude.com/docs/en/vs-code-settings), checked 29 december 2026
5. [fixing missing icons, blank panels and sign-in errors](https://code.claude.com/docs/en/vs-code-troubleshooting), checked 29 december 2026
6. [microsoft’s guide to finding an extension by its exact id](https://code.visualstudio.com/docs/configure/extensions/extension-marketplace), checked 29 december 2026
7. [installing vs code extensions from the command line](https://code.visualstudio.com/docs/configure/command-line), checked 29 december 2026
8. [opening the integrated terminal in vs code](https://code.visualstudio.com/docs/terminal/basics), checked 29 december 2026
9. [how claude code chooses its starting permission mode](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
10. [claude code shell mode and reviewing changes with /diff](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026
11. [fixing the claude command when the shell cannot find it](https://code.claude.com/docs/en/troubleshoot-install), checked 29 december 2026
12. [finding the cause when the claude code process exits](https://code.claude.com/docs/en/errors#claude-code-process-exited-with-code-n), checked 29 december 2026
13. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**what's the best terminal for claude code?** start a new line without sending the prompt.](https://dusk.bot/guides/best-terminal-for-claude-code)
- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**how do i get a claude code buddy?** one buddy per account. pick it in each app.](https://dusk.bot/guides/claude-code-buddy)
- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i get notified when claude code finishes?** hear when claude needs an answer.](https://dusk.bot/guides/claude-code-notifications)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
