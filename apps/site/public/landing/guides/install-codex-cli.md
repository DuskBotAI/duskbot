---
title: "Install Codex CLI on Mac, Linux or Windows and sign in"
description: "Get the Codex CLI install command for your OS, sign in with ChatGPT, find a conflicting npm copy and diagnose startup problems with codex doctor."
url: https://dusk.bot/guides/install-codex-cli
---

# how to install codex cli on mac, linux or windows

to install openai's codex cli, run `npm install -g @openai/codex` if you have npm, or use openai's standalone installer for macos, linux or windows. [18] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/install-codex-cli#how-made)

in your project folder, run `codex` and choose **sign in with chatgpt** to use your plan. [18] [19] openai bills api key usage separately. [19]

## which codex cli install command do i need?

**pick one installer.** if you don't have npm, use the standalone version. both commands below run a downloaded script immediately. to read the script first, open its address in your browser.

install commands from the docs, read 30 december 2026. [18]

on **linux or wsl2**, openai recommends installing the `bubblewrap` package first for the sandbox. [16]

on **macos or linux**, run this in your terminal. on **wsl2**, run it inside the linux shell. [20]

```
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

on **windows**, open a new powershell window. this command bypasses powershell's execution policy for this run, so the script can run without warning. [1] if you already have npm, you can use the npm command below instead. [18]

```
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

after installation, open a new terminal to see which copy of codex starts. [3] [4]

| where or when | what to use | how to tell |
| --- | --- | --- |
| macos, linux or wsl2 [2] [3] | run the `install.sh` command above in the project’s shell. [20] | `command -v codex` should point into `~/.local/bin` by default |
| windows [2] [4] | run the `install.ps1` command above in powershell. [18] | `Get-Command codex` shows the path under **source**. the default folder is `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin` |
| npm on any system [9] [10] | `npm install -g @openai/codex` [18] | `npm prefix -g` gives the command folder on windows. add `/bin` on macos or linux |
| homebrew on mac [6] [3] | `brew install --cask codex` [18] | use `command -v codex` to see the path |
| old npm copy [5] | `npm outdated --global` | look for `@openai/codex` and compare **current** with **latest** |
| active version [3] [5] | `codex --version` | an npm path and a match with **current** point to the npm copy. update it if **latest** is newer |
| first sign-in [6] | `codex` in your project folder | choose **sign in with chatgpt** for plus, pro, business, edu or enterprise. [18] |
| billing [7] | `codex login status` in your terminal | chatgpt uses your plan. an api key means a separate api bill. [19] |

see also: [grok cli](https://dusk.bot/guides/grok-cli), [the ai you already sign in to](https://dusk.bot/use-your-ai-subscription)

## how do i install codex cli with npm or homebrew?

**if you use npm, keep the `@openai/` prefix. if you use homebrew, keep the `--cask` flag.** [6] installing both can leave you updating one copy while you keep running the other. [4]

for **npm**, openai lists node.js 16 or newer for this package. [8] the `-g` flag lets you run codex across projects. [9]

```
npm install -g @openai/codex
```

for **homebrew on mac**, run this instead. [18]

```
brew install --cask codex
```

## how do i know if i'm still running an old npm copy of codex?

**compare the path your terminal uses with npm's command folder.** the version number alone can't tell you which copy started. [4] [9]

on macos, linux or wsl2, get the path and version in the shell where you use codex. [3] [20]

```
command -v codex
codex --version
```

in powershell, look for the path under **source** in the first command's output. [4]

```
Get-Command codex
codex --version
```

if you have npm, run both lines in that same terminal. the first finds npm's global folder. the second lists packages with updates. [10] [5]

```
npm prefix -g
npm outdated --global
```

on macos and linux, look in the `bin` folder under the path npm printed. on windows, use the printed folder itself. [9] compare that location with the folder containing the codex command.

- **the folders match.** find `@openai/codex` in the outdated list. if **current** matches your version and **latest** is newer, repeat the npm install command. [5] [18]
- **the path leads to the standalone folder.** even if npm lists an older copy, updating it won't change the one you opened. [2] [5]
- **you installed the standalone copy but still get the npm version.** put the standalone folder ahead of npm's in `PATH` so your shell searches it first. [11] [12] reopen your terminal and compare the paths again.

if npm lists no updates, you still need the path to tell which copy started. [5]

**why an npm update can leave codex unchanged**

1. **the shell** on a mac, say the shell finds codex under ~/.local/bin.
2. **npm's copy** if npm’s prefix is /usr/local, look under /usr/local/bin.
3. **next launch** the shell still runs the standalone copy if it finds that one first.

example with separate installs. your npm prefix can differ. [2] [9]

## codex installed but won't start. what should i try?

**if `codex --version` works, run diagnostics before reinstalling.** openai's `doctor` command looks at the installation, sign-in, configuration and runtime. start with the short report. [15]

```
codex doctor --summary
```

- **sign-in problem?** run `codex login status` to see which method is active. [19]
- **connection problem?** `codex doctor --network-only` focuses on network settings and connections to the provider. [15]
- **a warning about `bwrap` on linux or wsl2?** install your distribution's `bubblewrap` package. if apparmor still blocks it, use the package's apparmor profile where available. leave the system-wide restriction in place. [16]

if the shell can't find `codex` at all, it can't run `doctor` either. reopen the terminal and look for the install directory in `PATH`. [9] [11]

## how do i sign in with my chatgpt plan?

**start codex inside your project folder.** the first time it opens, choose **sign in with chatgpt**. [18]

```
codex
```

when the browser opens, use the account that has your plan. on a work account, your workspace admin controls access. [19]

as of 30 december 2026, openai lists [codex cli access](https://dusk.bot/ai-plans/codex) for chatgpt plus, pro, business, edu and enterprise. [6] openai's pages differ on free and go. its help page says codex is included and names the cli as one way to sign in. [14] its pricing page lists only the desktop app for both, subject to rollout. [7]

inside codex, use this to see how much of your [chatgpt allowance](https://dusk.bot/ai-plans/chatgpt-limits) remains and [when it resets](https://dusk.bot/guides/codex-usage-reset). [7] [14]

```
/status
```

on plus and pro, eligible requests can automatically spend credits you already have once you reach the included limit. [7]

## why didn't codex ask me to sign in?

**codex cli and the editor extension share a saved login.** if you signed in through your editor, the terminal can pick up that account. [19]

in a separate terminal window, see which [billing method](https://dusk.bot/ai-plans/api-or-plan) is active. [19]

```
codex login status
```

if the result says api key, openai charges standard api rates even if you have chatgpt plus. [19]

to switch to chatgpt, sign out first. that clears the saved login for both the cli and the editor extension. [19] the second command opens your browser for sign-in. [19]

```
codex logout
codex login
```

codex saves credentials in your operating system's credential store or in a local file. if you see `~/.codex/auth.json` on your machine, keep it out of support messages. the file holds tokens in plain text. [19]

## can codex change files on the first run?

**yes. in a git project, codex recommends auto.** once you trust the folder, auto lets codex edit files and run commands there without asking each time. outside version control, codex recommends **read-only**. [21]

for a first look, open the permissions menu inside codex and select **read-only**. [21]

```
/permissions
```

try a question you can verify in your editor. ask codex to trace the checkout button to its click handler and show the file and function names. ask it to stop there. in a git project, type `/diff` to inspect staged, unstaged and untracked files after the task. [17]

the default sandbox blocks network access for commands. [21] codex itself sends anonymous usage and health data to openai by default. to turn off built-in analytics, add this section to your `~/.codex/config.toml` file. if the section exists, edit the setting there. [13]

```
[analytics]
enabled = false
```

## questions

### do i need wsl to install codex cli on windows?

no. codex cli runs in powershell on windows. [18] use wsl2 if your project and tools already live in linux. wsl1 stopped being supported after codex 0.114. [20]

### why does my terminal say codex is not found after installation?

your terminal may still have the old list of command folders. open a new terminal under the same account that installed codex. if the command is still missing, make sure the install folder appears in your `PATH` variable. [2] [4] if vs code is connected to wsl2, install codex in that linux terminal. [20]

### how do i update codex cli without installing another copy?

use the same method you used to install codex cli. for npm or a standalone install, repeat the original install command. [18] on mac, homebrew has a separate upgrade command. [18]

```
brew upgrade --cask codex
```

### how do i sign in to codex cli on a server without a browser?

choose **sign in with device code** in codex cli. this beta option needs device code login enabled in your chatgpt security settings or by a workspace admin. open the link on a computer with a browser, sign in and enter the one-time code from your terminal. [19]

## sources

1. [microsoft on powershell execution policies and bypass](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies?view=powershell-7.5), checked 30 december 2026
2. [openai's default codex command folders](https://learn.chatgpt.com/docs/config-file/environment-variables), checked 30 december 2026
3. [openai's shell commands to verify the codex install](https://learn.chatgpt.com/docs/environments/dev-box), checked 30 december 2026
4. [openai on finding competing windows installs](https://learn.chatgpt.com/docs/enterprise/windows-deployment), checked 30 december 2026
5. [npm on current, wanted and latest versions](https://docs.npmjs.com/cli/v11/commands/npm-outdated/), checked 30 december 2026
6. [openai's codex cli readme and eligible chatgpt plans](https://github.com/openai/codex/blob/main/README.md), checked 30 december 2026
7. [openai on codex access by plan, credits and api billing](https://learn.chatgpt.com/docs/pricing), checked 30 december 2026
8. [openai's npm package name and node.js requirement](https://raw.githubusercontent.com/openai/codex/main/codex-cli/package.json), checked 30 december 2026
9. [where npm links global commands on unix and windows](https://docs.npmjs.com/cli/v11/configuring-npm/folders/), checked 30 december 2026
10. [npm on finding the global prefix](https://docs.npmjs.com/cli/v11/commands/npm-prefix/), checked 30 december 2026
11. [how zsh searches for commands](https://zsh.sourceforge.io/Doc/Release/Command-Execution.html), checked 30 december 2026
12. [microsoft on the windows command search path](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/path), checked 30 december 2026
13. [openai on codex usage data and turning off analytics](https://learn.chatgpt.com/docs/config-file/config-advanced), checked 30 december 2026
14. [openai help on codex across chatgpt plans](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 30 december 2026
15. [openai on codex doctor and diagnostic options](https://learn.chatgpt.com/docs/cli/reference), checked 30 december 2026
16. [openai's linux and wsl2 sandbox prerequisites](https://learn.chatgpt.com/docs/sandboxing), checked 30 december 2026
17. [openai on inspecting permissions and file changes in the cli](https://learn.chatgpt.com/docs/cli/slash-commands), checked 30 december 2026
18. [codex help: cli](https://learn.chatgpt.com/docs/codex/cli), checked 28 december 2026
19. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
20. [codex help: wsl](https://learn.chatgpt.com/docs/windows/wsl), checked 28 december 2026
21. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**does chatgpt have a student discount?** the plus offer closed. codex credits remain.](https://dusk.bot/guides/chatgpt-student-discount)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
