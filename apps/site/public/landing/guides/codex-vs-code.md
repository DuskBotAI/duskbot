---
title: "How to install Codex in VS Code and find the sidebar"
description: "Find the official Codex extension, open a missing sidebar, sign in with the right account and review changes alongside your code."
url: https://dusk.bot/guides/codex-vs-code
---

# how to use codex in vs code

to get codex in vs code, install **Codex – OpenAI’s coding agent** by **OpenAI** and sign in with chatgpt plus, pro, business, edu or enterprise. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-vs-code#how-made)

a separately billed api key also works. [8] [9] some features may be unavailable with a key. [7] codex cloud requires a chatgpt sign-in. [8] missing the icon? run `Codex: Open Codex Sidebar` from the command palette. [1]

## why isn't codex working in vs code?

| problem | where to look | what to do |
| --- | --- | --- |
| no codex icon [1] [2] | the command palette | run `Codex: Open Codex Sidebar`. if the command is missing too, confirm you've installed and enabled the openai extension |
| wrong account [2] | the account with your chatgpt plan | sign in with the chatgpt account that has plus, pro, business, edu or enterprise |
| codex won't edit [3] [4] [5] | plan mode and the permissions in **codex settings** | if you're in plan mode, use `/plan` to leave it. for a read-only session, review the permission settings. ask your administrator about any locked choices |
| chat is stuck [5] | a pending approval or an unresponsive terminal | look for an approval request. run `git status` in the terminal, then start a new chat with a smaller task. if the terminal itself is stuck, close its panel. press `Ctrl` and the backtick key together to reopen it. run `pwd` or `git status` again |

## which codex extension should i install?

**look for the publisher OpenAI and the extension id `openai.chatgpt`.** [2] [1]

skip look-alikes from other publishers. in the visual studio marketplace, find **Codex – OpenAI’s coding agent** and click **install**. the word `chatgpt` in the extension id is correct. [2]

for the web listing, open this address in your browser. [1]

```
https://marketplace.visualstudio.com/items?itemName=openai.chatgpt
```

on openai's setup page, click **visual studio code** to open the extension inside vs code. the link uses this address. [1]

```
vscode:extension/openai.chatgpt
```

openai's setup guide gives an install link for each supported editor. it doesn't give a terminal command for installing the extension. the [codex cli installer](https://dusk.bot/guides/install-codex-cli) sets up the terminal version of codex. [1] [10]

see also: [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex), [claude code vs cursor](https://dusk.bot/ai-plans/claude-code-vs-cursor)

## where is the codex sidebar?

**if you can't see the codex icon, run `Codex: Open Codex Sidebar` from the command palette.** [1]

open the command palette with `Cmd+Shift+P` on macos or `Ctrl+Shift+P` on windows or linux. [3]

you can also give the sidebar a keyboard shortcut of its own. [3]

1. open the command palette and run **Preferences: Open Keyboard Shortcuts**. [3]
2. search for `chatgpt.openSidebar` in the shortcuts editor. [3]
3. select the pencil beside the command and enter the shortcut you want. [3]

if you'd like to keep the left side clear, move the codex panel to the right side of the editor. openai suggests that position without giving a menu path for the move. [2]

want codex visible every time you start? open editor settings, search for `chatgpt.openOnStartup` and turn it on. it starts off disabled. [4]

## which chatgpt plan pays for the extension?

**chatgpt plus, pro, business, edu and enterprise include codex in vs code.** [2]

openai bills api key use separately at standard api rates. [8]

if you want to use your subscription, choose **sign in with chatgpt** in codex. [2]

openai lists chatgpt plus at $20 a month. [11] confirm your local price before subscribing. plus includes codex in the editor and the terminal. [9]

on plus or pro, eligible requests can automatically spend your existing credits once your included allowance runs out. [9] type `/status` in the sidebar to see your rate limits, or look up your [codex usage](https://dusk.bot/guides/codex-usage) before starting a longer job. [3]

## how do i give codex a file or a few lines?

**highlight the part you want explained before you write the prompt.** codex can use open files and selected code as context, the material it reads alongside your question. [1]

for more control, open **Preferences: Open Keyboard Shortcuts** and look up these two commands. neither has a default shortcut. [3]

- `chatgpt.addToThread` adds the highlighted lines to the current chat. [3]
- `chatgpt.addFileToThread` adds the whole file. [3]

say a form accepts a blank name. select the function that validates the name and add it to the chat. try this prompt.

```
trace what happens when the name contains only spaces.
show me which condition lets it through. leave the file unchanged.
```

if you want to choose the files yourself, type `/ide-context` in the codex message box to turn automatic editor context off. use it again to turn it back on. [3]

## how do i review what codex changed?

**save a git checkpoint before you ask for edits.** the default auto preset lets codex edit files and run commands inside your project without asking first. [12] a checkpoint gives you a version to return to. [1]

for the blank name example, ask codex to fix the condition and add a test for spaces. read the summary, then open the diff, the view that shows which lines changed. [1]

look at both the validation code and the test. if codex changed unrelated form behaviour, ask it to leave that part alone in the same chat. keep the edits you want and save another git checkpoint. [1]

for a separate code review, type `/review` in the sidebar. choose uncommitted changes to inspect work you haven't saved to git yet, or compare against a base branch to review the whole branch. [3]

## how do i send a task to codex cloud?

**cloud work can continue while your laptop sleeps.** [13] local messages and cloud chats draw from the same plan allowance. [9]

you need a chatgpt sign-in. [8] cloud access covers eligible plus accounts, all pro tiers and supported workspaces. free and go don't include it. [14]

1. in the codex sidebar, type `/` in the message box to see the available commands. [3]
2. enter `/cloud-environment` to choose where the task will run. [3]
3. if cloud execution is available, enter `/cloud` to run the chat there, then describe the work. [3]

return to the chat to review the result. use `/local` when you want codex working in your local project again. [1] [3] if the task needs particular tools or setup, see [how codex cloud environments work](https://dusk.bot/guides/codex-cloud).

## which settings does codex share with the cli?

**the extension and the cli, the terminal version of codex, share the same agent settings.** that includes the model, reasoning effort, permissions and sandbox, which limits what codex can access. [4]

in the sidebar, select **gear > codex settings > open config.toml** to edit the active configuration layer. [4] your personal defaults live in `~/.codex/config.toml` and a trusted project can override them in `.codex/config.toml` for that project. [4]

use the [codex config.toml guide](https://dusk.bot/guides/codex-config-toml) for settings you want in both places. cloud tasks run in a managed environment and don't read your local configuration files. [4]

for sidebar behaviour, open vs code settings and search for `@ext:openai.chatgpt` instead. the `chatgpt.*` settings belong to the editor. putting them in the shared file won't configure the extension. [4]

## do i need wsl on windows?

**you can run codex directly on windows.** use windows subsystem for linux version 2 (wsl2) if your project already lives in linux or needs linux tools. [15] [6] codex supported wsl1 through `0.114` and dropped support in `0.115`. [6]

with wsl2 available, open editor settings and enable `chatgpt.runCodexInWindowsSubsystemForLinux` to run codex there. changing this setting reloads vs code. [4]

if you have the vs code wsl extension installed, you can also open the project from your wsl2 terminal. substitute your project's folder in the first line. [6]

```
cd ~/code/your-project
code .
```

look for `WSL: <distro>` in the status bar. if it's missing, press `Ctrl+Shift+P` and choose **WSL: Reopen Folder in WSL**. keep the project under your linux home directory for better file performance. [6]

if vs code can't find codex, run this inside your wsl2 terminal. [6]

```
which codex || echo "codex not found"
```

if you see `codex not found`, [install the codex cli](https://dusk.bot/guides/install-codex-cli) inside wsl2. [6]

## questions

### do i need to install the codex cli before the vs code extension?

usually, no. the extension bundles its own executable. leave `chatgpt.cliExecutable` unset unless you're developing the cli itself. openai warns that pointing it at another executable can break parts of the extension. [4] if vs code can't find codex in wsl2, run `which codex` inside wsl2. if it returns no path, install the codex cli there. [6]

### can i use codex in cursor or windsurf?

yes. cursor is now grok build and windsurf is now devin desktop. [16] [17] both use the codex extension. choose the codex icon or run `Codex: Open Codex Sidebar` from the command palette. [1] if you're deciding which subscription to keep, [compare codex and cursor](https://dusk.bot/ai-plans/codex-vs-cursor).

### where do i find codex in jetbrains?

open **ai chat** and select **codex** as the agent. jetbrains provides its own integration, so you can skip the vs code extension installation. [1]

### does chatgpt free include codex in vs code?

no. on chatgpt free, codex access is limited to the desktop app. [11] openai's marketplace listing names plus, pro, business, edu and enterprise for the extension. [2] see [where you can use codex on a free account](https://dusk.bot/guides/is-codex-free).

## sources

1. [openai on installing and opening codex in your editor](https://learn.chatgpt.com/docs/codex/ide), checked 29 december 2026
2. [openai codex extension in the visual studio marketplace](https://marketplace.visualstudio.com/items?itemName=OpenAI.chatgpt), checked 29 december 2026
3. [openai on codex editor commands and keyboard shortcuts](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
4. [openai on codex extension and terminal settings](https://learn.chatgpt.com/docs/developer-settings), checked 29 december 2026
5. [openai on stuck chats and permission problems](https://learn.chatgpt.com/docs/reference/troubleshooting), checked 29 december 2026
6. [openai on running vs code and codex inside wsl](https://learn.chatgpt.com/docs/windows/wsl), checked 29 december 2026
7. [openai on api key sign-in and feature availability](https://learn.chatgpt.com/docs/quickstart), checked 29 december 2026
8. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
9. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
10. [codex help: cli](https://learn.chatgpt.com/docs/codex/cli), checked 28 december 2026
11. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026
12. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
13. [codex cloud](https://learn.chatgpt.com/docs/cloud), checked 29 december 2026
14. [openai help on codex plans](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 29 december 2026
15. [codex docs: windows sandbox](https://learn.chatgpt.com/docs/windows/windows-sandbox), checked 28 december 2026
16. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
17. [devin desktop transition questions](https://docs.devin.ai/desktop/devin-desktop-faq), checked 29 december 2026

## read next

- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**is cursor now grok build?** same editor. the plan switch is optional.](https://dusk.bot/vs/cursor-vs-grok-build)
- [**grok build cli vs claude code** which edits you can undo and who pays.](https://dusk.bot/vs/grok-build-vs-claude-code)
- [**opencode vs cursor (now grok build)** what you keep when the owner changes.](https://dusk.bot/vs/opencode-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
