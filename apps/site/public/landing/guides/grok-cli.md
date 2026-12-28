---
title: "Grok CLI setup for macOS, Linux and Windows"
description: "Install the official Grok Build CLI, sign in and run your first prompt. See how to spot the community package and what Grok can edit before approval."
url: https://dusk.bot/guides/grok-cli
---

# which grok cli is official and how do i install it?

grok build is the official grok cli from spacexsi. [1] the free plan includes limited grok build requests. [14]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-cli#how-made)

run the installer for your system, then type `grok` in your project folder. [1] sign in through your browser. [1] the similarly named `superagent-ai/grok-cli` is a community project that needs an api key. [2]

## how do i tell the two grok tools apart?

both tools respond to `grok --version`. [3] [2] match the installation source to the project before you enter credentials.

on free, sign in with your account. the plan includes limited grok build requests and excludes grok api access. [14] [14] superagent's tool needs a key and sends requests to the grok api. [2]

| what to compare | official grok build | community grok-cli |
| --- | --- | --- |
| github repository [4] [2] | `xai-org/grok-build` | `superagent-ai/grok-cli` |
| installer [1] [2] | `x.ai/cli/unified/` | github script or `grok-dev` via bun |
| sign-in [1] [2] | browser, device code or api key | grok api key |
| api key variable [1] [2] | `XAI_API_KEY` | `GROK_API_KEY` |
| personal settings [5] [2] | `~/.grok/config.toml` | `~/.grok/user-settings.json` |

see also: [claude code vs codex](https://dusk.bot/ai-plans/claude-code-vs-codex)

## which install command works on my system?

**use the unified installer for grok build.** it downloads the latest stable release and adds `grok` to your path. [1]

both commands run a script as soon as it downloads. compare the address with [spacexsi's install instructions](https://docs.grok.com/build/overview) before you paste it. [1]

the product site also shows `https://grok.com/product/build/install.sh`. [9] the official github repository lists `https://x.ai/cli/install.sh`. [4] spacexsi uses that address in its rollback instructions. [3] for the unified cli, use the commands below with `/unified/` in the address. [1]

**macos, linux or wsl**. run this in bash. [1]

```
curl -fsSL https://x.ai/cli/unified/install.sh | bash
```

**windows**. open powershell and run this instead. [1]

```
irm https://x.ai/cli/unified/install.ps1 | iex
```

both intel and apple silicon macs work. [1] linux needs `x86_64` or `arm64` with glibc 2.28 or later. [1] spacexsi doesn't support alpine or other distributions that use musl. [1]

if you installed both tools, check which `grok` executable your shell finds first. match it to your installer before signing in. [1] [2]

now run `grok --version`. [3] if your shell can't find `grok`, open a new terminal and try again. [1] on an official install, a version starting with `2.` means you have the unified cli. [3]

see also: [install codex cli](https://dusk.bot/guides/install-codex-cli)

## how do i sign in and run my first prompt?

**start in the folder you want grok to read.** grok uses the files there to answer your question. [1]

1. open a terminal in your project folder and run `grok`. [1]
2. finish signing in through the browser that opens. grok remembers your sign-in for later sessions. [1] the current sign-in address is `accounts.spacexsi.com`. `accounts.x.ai` also works during the transition. [15]
3. back in the terminal, paste a question with an answer you can verify against a file.

```
find the command for running a single test in this project. show me the file and line that define it. if you can't find one, say so. don't run tests or edit files.
```

grok shows each step as it reads the project. [1] to ask about a particular file, type `@` and choose it from the file picker. [6]

**working over ssh?** run `grok login --device-auth` first to sign in with a device code. [1] then start `grok` in your project folder. [1]

**where your login is kept.** grok saves sign-in tokens in `~/.grok/auth.json`, readable only by your user account. anyone who gets that file can use them, so never share or commit it. [10] an api key goes in the `XAI_API_KEY` variable. [1]

**where your code goes.** grok build sends prompts and code to model providers. **privacy mode** keeps code out of training. grok's help shows the switch in the desktop app under **settings → general**, and doesn't say if it's on for individuals. [12]

**seeing `Missing GROK_API_KEY`?** superagent lists that error for its community tool. [2] before entering a key, look back at which installer you ran.

## what can grok change without asking?

**on a fresh install, grok can edit files and run commands without asking each time.** [16]

the unified terminal starts in auto mode. a classifier approves actions it judges safe. dangerous ones may still prompt you. [16] the terminal sandbox is off by default. [17] start in a project you trust and commit or copy unfinished work first.

**to rein it in**, start with `grok --sandbox workspace`. it can then write only to the current folder, `~/.grok` and temp files. it can still read everything and reach the internet. grok's docs describe the sandbox for macos and linux only, so don't count on it in windows. [17]

**to be asked first**, set `permission_mode = "ask"` under `[ui]` in `~/.grok/config.toml`. [16]

press `shift+tab` until you reach **plan**. [1] until you approve, its edit tools touch markdown files only. [1] plan mode doesn't stop the shell, so a command can still write to a file. [11]

**typing `&` on an empty prompt and pressing enter sends the session to the cloud.** [3] grok can push uncommitted and untracked files to a temporary branch on `origin`. it skips ignored files, and key files such as `.env` unless you already committed them. any other file with a secret goes up. [13]

if grok behaves differently in another repository, run `grok inspect --json` there. it lists the rules, hooks and plugins grok found. [7] look in the project's `.grok/config.toml` for permission rules. [5]

automatic approval lets grok run shell commands and change files without asking. [6] [7] use a disposable project and review any permission requests yourself. leave `--always-approve` and its alias `--yolo` out of your launch command. [7]

## when does grok cli cost money?

**on paid tiers of the x subscription, eligible grok chat and grok build requests share your seat's weekly allowance.** [8] [18]

once you use it up, further requests draw from additional usage credits. [8] check your balance and auto top-up settings before continuing. [19]

the x subscription's plus plan includes grok build. [14] it costs $8 monthly or $80 annually. [20] [20] [compare the grok plans](https://dusk.bot/ai-plans/grok) if you need more usage.

watch which model you pick in `/model`. [3] third-party models are available on premium, super and ultra. [21] they draw from prepaid credits at api list prices from the first request. [22] [8]

on a unified self-serve team plan, auto in balance or intelligence mode can choose a paid third-party model. [21] choose auto in cost mode to use first-party models covered by your remaining weekly allowance. [21]

type `/usage` during a session to see your credit usage. [1] on the x subscription, open [your dashboard](https://grok.com/dashboard) and look under **cursor** in the usage breakdown. that's where the unified terminal and desktop app both appear. [18]

## which grok commands are useful after setup?

**run these from your shell.** inside a grok session, type `/` to see the separate menu of slash commands. [7] [6]

- `grok models` lists the models available to you. [7]
- `grok -c` continues the latest conversation for the current folder. [7]
- `grok sessions` lets you find an older conversation. use `grok --resume` with its id to reopen it. [7]
- `grok -w` starts a session in a new git worktree. [7]
- `grok -p "Explain this codebase"` asks a question without opening the interactive interface. [1]

if you want to explore a different approach to an earlier conversation, add `--fork-session` when you resume it. grok gives the new conversation its own id. [7]

## how do i update or uninstall grok cli?

**the update command depends on how you got grok.** [3] [6]

if your organization manages your team, ask your admin to unify the plans before upgrading either older cli. [3]

- **current installer.** run `grok update` for both interactive and scripted use. [1]
- **older official grok cli.** run `grok update --channel unified` to switch to the unified cli. [3]
- **older cursor agent cli.** run `cursor-agent update --channel grok`. [3]
- **winget.** quit grok, then run `winget upgrade --id xAI.GrokBuild -e`. on this install, `grok update` prints the winget command and changes nothing. [6]

**to sign out of official grok build**, run `grok logout`. it clears cached credentials. [7] the official reference gives no instructions for removing the unified installer's files. [7] run `grok --help` to see the full command list for your version before removing anything. [7]

**removing the community tool?** the following commands apply only to superagent's script install. [2] use `grok uninstall --dry-run` to preview removal or `grok uninstall --keep-config` to keep settings. [2]

avoid deleting the whole `~/.grok` folder. the official terminal guide puts saved conversations in `~/.grok/sessions/`. [6] the community tool can also store your api key in `~/.grok/user-settings.json`. [2]

## questions

### how do i stop grok while it's working?

press `ctrl+c` with an empty prompt. if you've started typing another message, the first press clears your draft. press it again to cancel the running turn. `esc` won't cancel it. [6]

### why can't i find a file when i type @?

the file picker hides dotfiles and respects `.gitignore` by default. [6] to find a hidden directory such as `.github`, type `@!.github` in the prompt. [6]

### can i follow a grok terminal session from my phone?

yes. a paired device can steer the session, including file edits on your computer. [3] only pair a device you trust. type `/remote`, select **remote control** and press enter. approve the device you want to pair. [3] commands, edits and tests still run on the original computer, so leave it running. [3]

### can i go back to the older official grok cli?

if you upgraded from the legacy grok cli, run `grok update --legacy-stable`. [3] if it returns `unexpected argument`, use `grok update --stable`. [3] your settings, sessions and sign-ins stay on disk. on a managed team, ask your admin instead. [3]

## sources

1. [spacexsi on installing and starting grok build in the terminal](https://docs.grok.com/build/overview), checked 29 december 2026
2. [superagent's community grok-cli repository and installation instructions](https://github.com/superagent-ai/grok-cli), checked 29 december 2026
3. [spacexsi on the unified cli, upgrades and earlier versions](https://docs.grok.com/build/whats-new), checked 29 december 2026
4. [the official grok build terminal repository](https://github.com/xai-org/grok-build), checked 29 december 2026
5. [grok build terminal settings and project permissions](https://docs.x.ai/build/settings), checked 29 december 2026
6. [grok build's terminal user guide on github](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/01-getting-started.md), checked 29 december 2026
7. [spacexsi grok build cli command and flag reference](https://docs.grok.com/build/cli/reference), checked 29 december 2026
8. [the x subscription pricing and additional usage credits](https://docs.grok.com/x-subscription/pricing.md), checked 29 december 2026
9. [grok build product site and installer address](https://x.ai/build), checked 29 december 2026
10. [grok build on where it stores sign-in tokens and api keys](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/02-authentication.md), checked 29 december 2026
11. [grok build docs: plan mode](https://docs.grok.com/build/features/plan-mode), checked 29 december 2026
12. [grok build help on privacy mode and training](https://docs.grok.com/build/agents-window/help/security-and-privacy/privacy.md), checked 29 december 2026
13. [grok build docs: cloud send](https://docs.grok.com/build/features/cloud-send), checked 29 december 2026
14. [grok plans and pricing](https://grok.com/pricing), checked 28 december 2026
15. [current grok build sign-in address](https://docs.grok.com/x-subscription/sign-in-domains.md), checked 29 december 2026
16. [grok build docs: permissions](https://docs.grok.com/build/features/permissions), checked 28 december 2026
17. [grok build docs: sandbox](https://docs.grok.com/build/features/sandbox), checked 28 december 2026
18. [the x subscription: usage limits](https://docs.x.ai/x-subscription/usage-limits.md), checked 28 december 2026
19. [the x subscription: prepaid balance](https://docs.x.ai/x-subscription/prepaid-balance.md), checked 28 december 2026
20. [the x subscription: pricing](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
21. [grok build plans with paid third-party models](https://docs.grok.com/x-subscription/usage-limits.md), checked 29 december 2026
22. [grok build charges for third-party models](https://docs.grok.com/x-subscription/overview), checked 29 december 2026

## read next

- [**how much does cursor cost now?** what you give up when you leave cursor pro.](https://dusk.bot/ai-plans/cursor)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does google antigravity cost?** what happens when your quota runs out.](https://dusk.bot/ai-plans/antigravity)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
