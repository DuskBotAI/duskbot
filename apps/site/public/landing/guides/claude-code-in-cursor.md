---
title: "Claude Code in Cursor with the extension or CLI"
description: "Install Claude Code in Cursor or run it in the terminal. Fix a missing panel, see which plan pays and keep both agents from editing the same file."
url: https://dusk.bot/guides/claude-code-in-cursor
---

# how do i use claude code in cursor?

in cursor, now called grok build, [20] install anthropic’s `Claude Code` extension, open a file and click the orange starburst to sign in. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-in-cursor#how-made)

for the terminal, install the standalone cli and run `claude` in your project folder. [2] choose `Claude.ai subscription` to use your claude plan. for api billing, choose `Anthropic Console`. [1]

## should i use cursor’s agent, the claude code panel or the terminal?

cursor’s desktop app now goes by grok build. [5] its model picker sits at the top of the chat input. [9] claude models cost extra on premium and above. plus and free don’t offer them. [10]

grok build charges your prepaid credit at the model’s api list price from the first request. teams and enterprise pay a surcharge per token on top. [10]

open anthropic’s extension when you want claude code beside your files. [1]

| what you want to do | where to start | what to choose |
| --- | --- | --- |
| understand how a function works without changing files [7] | cursor’s agent | choose `Ask` in the mode menu for read-only questions |
| apply an existing cursor rule to matching files [7] [8] | cursor’s agent | use `Apply to Specific Files` on the rule in `.cursor/rules` |
| ask claude about a few selected lines [2] | claude code panel | select the lines and press Option+K on mac or Alt+K on windows and linux |
| approve each proposed edit [11] | claude code panel | choose `Manual` below the prompt box |
| review the files claude edited [2] | claude code panel | run `Claude Code: Review Session Changes` from v2.1.334 onward. the list can miss shell edits |
| work at a shell prompt and see changes in the editor [2] | claude code cli with the extension | start `claude` in the integrated terminal. the connection also gives claude access to editor errors and warnings |
| let both agents edit at once [17] | claude code cli | give claude a separate git worktree and leave cursor’s agent in the original folder |

see also: [cursor alternatives](https://dusk.bot/alternatives/cursor), [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

## how do i install the claude code extension in cursor?

**open the editor window first.** if grok build opens in the `Agents Window`, press Cmd+Shift+P on mac or Ctrl+Shift+P on windows and linux. run `Open IDE` to open the same project in the editor. [6]

1. open `Extensions` with Cmd+Shift+X on mac or Ctrl+Shift+X on windows and linux. [19]
2. search for `Claude Code`. choose anthropic’s extension, `anthropic.claude-code`, and click `Install`. you can also choose `Install for Cursor` on [anthropic’s install page](https://code.claude.com/docs/en/vs-code#install-the-extension). [1]
3. open a project file. click the orange starburst at the top right of the editor. finish signing in through your browser. [1]
4. to keep the conversation beside your files, open the command palette and run `Claude Code: Open in Side Bar`. the extension remembers that choice. [2]

this is the same extension you use for [claude code in vs code](https://dusk.bot/guides/claude-code-vs-code). it includes the program that runs the chat panel. you can stop here if you don’t need a terminal command. [1] [2]

## does claude code use my cursor subscription?

**claude code uses the account you sign in with through anthropic.** the extension and the terminal share that login. [1]

- `Claude.ai subscription` uses your pro, max, ultra, team or enterprise plan. [1]
- `Anthropic Console` bills api usage separately. this sign-in creates an api key in your console organization. if you see `Anthropic Console (no API key)`, that option also bills api usage. [1]
- if work provides claude through bedrock, google cloud, microsoft foundry or a company gateway, use your organization’s setup. [1]

before sending a request, type `/` in the claude code panel and choose `Status` to see the account. to see what counts against it, type this in the same prompt box. the extension added the command in v2.1.14. [1] [4]

```
/usage
```

a subscription shows plan limits. an api key shows the session’s cost and token usage. [1] if you’re deciding which subscription to keep, see [claude code vs cursor pricing](https://dusk.bot/ai-plans/claude-code-vs-cursor).

## how do i run claude code in cursor’s terminal?

**the extension alone won’t give your shell a `claude` command.** open `Terminal > New Terminal` in the editor. use the folder that contains your project. [2] [15]

if you already installed the standalone cli, skip to the version command. otherwise, the following installers download and run a script from anthropic. use the one for your shell. [13]

on mac, linux or windows subsystem for linux, run this in the terminal. [13]

```
curl -fsSL https://claude.ai/install.sh | bash
```

on windows, run this in powershell. [13]

```
irm https://claude.ai/install.ps1 | iex
```

open a fresh terminal and look for a version number. [13]

```
claude --version
```

if the shell still can’t find it, add the installation folder to `PATH`. the native installer uses `~/.local/bin` on mac and linux and `%USERPROFILE%\.local\bin` on windows. [16] the [claude code installation guide](https://dusk.bot/guides/install-claude-code) walks through each shell.

from v2.1.283, interactive sessions start in auto mode by default when available. claude can edit files without asking you first. [12]

for a first look around the project, start in plan mode. shell commands can still change your files. when auto mode is available and `useAutoModeDuringPlan` is on (the default), a classifier reviews most shell commands instead of asking you to approve them. [12]

```
claude --permission-mode plan
```

to start with your usual permission settings, run this in the project folder. follow the browser sign-in prompt if it appears. [14]

```
claude
```

## why isn’t claude code showing up in cursor?

**start with what’s missing.** a missing extension, a missing icon and a blank conversation have different fixes. [3]

- **no search result.** download the `.vsix` for your system from [anthropic’s open vsx listing](https://open-vsx.org/extension/Anthropic/claude-code). open the command palette and run `Extensions: Install from VSIX`. choose the downloaded file. [3]
- **no orange icon.** open a file. if the folder is in `Restricted Mode`, the extension can’t run. only if you trust the project, open `Workspaces: Manage Workspace Trust`. [3]
- **cursor says the extension has been modified.** update the extension to v2.1.346 or later. anthropic fixed the signature verification problem in that release. [4]
- **no session history or new session button.** if you use `New Look`, update to v2.1.347 or later. that release restored both controls in cursor’s sidebar. [4]
- **an empty panel.** update the extension to at least v2.1.309. run `Developer: Reload Window` from the command palette. if it stays blank, run `Claude Code: Show Logs`. remove private details before sharing a log. [3]

## how do i stop cursor and claude code editing the same file?

**give one agent the edit and the other the question.** if cursor’s agent has already started editing, click `Stop` and review its changes before handing the file to claude. [7]

suppose you’re fixing a discount in `checkout.ts`. in cursor’s agent panel, choose `Ask` from the mode menu. ask how the discount calculation works. `Ask` answers questions without editing files. [7]

then click the mode name below claude code’s prompt box and choose `Manual`. ask claude to change the calculation. review the proposed edit before accepting it. [11]

if both agents need to write, give claude a separate copy of the tracked files. claude code added `--worktree` in v2.1.49. [4] a new worktree starts from the repository’s default branch by default. it won’t include the edits you just made in cursor. [17]

when you exit, keep the worktree if you still need its changes. removing it can lose uncommitted work and ignored files such as `.env`. git can’t restore files it never tracked. [17]

in cursor’s terminal, run this from a git project you’ve already opened and trusted in claude code. [17]

```
claude --worktree checkout-fix
```

leave cursor’s agent in the original folder. claude now works in `.claude/worktrees/checkout-fix/`. [17]

## can claude code use cursor’s rules?

**yes, you can share instructions through `AGENTS.md` at the project root.** cursor’s own project rules use `.mdc` files in `.cursor/rules`. claude code looks for its own markdown rules in `.claude/rules`. [8] [18]

put a project-wide instruction such as `use pnpm for package installs` in `AGENTS.md`. keep a cursor rule that applies only to certain files in its `.mdc` file. [8]

claude code can read `AGENTS.md` directly from v2.1.277. [18] by default, a project `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` in your working folder or above it takes precedence. adding a local instruction file can make the shared rules disappear for you alone. [18]

if you already have a root `CLAUDE.md`, add this line to that file. keep your claude-specific instructions below it. [18]

```
@AGENTS.md
```

claude expands the import when it reads the file. leave the line outside any markdown code block. [18] see [how `CLAUDE.md` and `AGENTS.md` work together](https://dusk.bot/guides/claude-md-vs-agents-md) for projects with instructions in several folders.

## questions

### why does /ide say it can’t find cursor?

if you see `No available IDEs detected`, make sure cursor has the claude code extension and the same folder open where you started `claude`. [2] the integrated terminal connects automatically with the extension installed. from an external terminal, start claude code in that folder, then type this at the claude code prompt and select your editor. [2]

```
/ide
```

### can i continue a claude code panel chat in the terminal?

yes. close the conversation in the panel first. using the same conversation in two places can mix up its messages. [3] run this in the shell from the folder where you started the chat, then select the conversation. [2]

```
claude --resume
```

### does .gitignore keep selected code out of claude’s messages?

the chat panel normally leaves out selected text from ignored files when `search.useIgnoreFiles` and `claudeCode.respectGitIgnore` are both on. the connected cli can still receive that selection. [2] for a sensitive file, add a `Read` deny rule for its path in your [claude code settings](https://dusk.bot/guides/claude-code-settings). that also keeps its open-file notice out of cli prompts. [2]

### can i make the claude icon open the terminal?

yes. install the standalone cli, open editor settings with Cmd+, on mac or Ctrl+, on windows and linux, then search for `claudeCode.useTerminal`. tick the box to open claude in terminal mode from the icon. [2]

## sources

1. [anthropic’s cursor extension and sign-in options](https://code.claude.com/docs/en/vs-code), checked 29 december 2026
2. [claude code extension settings, shortcuts and terminal connections](https://code.claude.com/docs/en/vs-code-settings), checked 29 december 2026
3. [fixing a missing extension, icon or conversation](https://code.claude.com/docs/en/vs-code-troubleshooting), checked 29 december 2026
4. [claude code releases and cursor fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
5. [cursor’s new name and desktop app](https://grok.com/product/build), checked 29 december 2026
6. [opening the editor from the agents window](https://docs.grok.com/build/agents-window/agent/agents-window), checked 29 december 2026
7. [cursor agent modes and read-only questions](https://docs.grok.com/build/agents-window/help/ai-features/agent), checked 29 december 2026
8. [cursor project rules and shared instruction files](https://docs.grok.com/build/agents-window/rules), checked 29 december 2026
9. [choosing a model in the built-in agent](https://docs.grok.com/build/agents-window/agent/prompting), checked 29 december 2026
10. [grok build plans and third-party model billing](https://docs.grok.com/build/agents-window/models-and-pricing), checked 29 december 2026
11. [choosing a permission mode and reviewing proposed edits](https://code.claude.com/docs/en/vs-code-guide), checked 29 december 2026
12. [claude code starting permissions and plan mode limits](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
13. [claude code standalone installers](https://code.claude.com/docs/en/setup), checked 29 december 2026
14. [starting claude code in a project folder](https://code.claude.com/docs/en/quickstart), checked 29 december 2026
15. [opening the integrated terminal in the editor](https://code.visualstudio.com/docs/terminal/basics), checked 29 december 2026
16. [fixing a missing claude command on each system](https://code.claude.com/docs/en/troubleshoot-install), checked 29 december 2026
17. [claude code worktree branches and cleanup](https://code.claude.com/docs/en/worktrees), checked 29 december 2026
18. [how claude code chooses project instructions and imports](https://code.claude.com/docs/en/memory), checked 29 december 2026
19. [installing extensions in grok build](https://docs.grok.com/build/agents-window/help/customization/extensions), checked 29 december 2026
20. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**does claude code have a gui?** open a folder or bring your terminal chat.](https://dusk.bot/guides/claude-code-gui)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
