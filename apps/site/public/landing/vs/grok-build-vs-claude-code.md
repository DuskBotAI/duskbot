---
title: "Grok Build vs Claude Code in the terminal"
description: "Compare Grok Build and Claude Code on plans, permissions and undo. See which project files carry over and when choosing Claude costs extra."
url: https://dusk.bot/vs/grok-build-vs-claude-code
---

# grok build cli vs claude code

pick grok build if you want grok in your terminal or limited agent use without a paid plan. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/vs/grok-build-vs-claude-code#how-made)

pick claude code if you already pay for claude pro or want to undo tracked edits without losing the conversation. [2] [25] choosing claude in grok build costs extra from the first request. [1]

## the short version

### pick grok build if

- you want to use grok 4.7 and composer 2.5 on the same subscription. [1]
- you have unfinished cursor cli conversations you want to resume in your terminal. [5]
- you want a linux code review session that can read files but can't write to your project. [9]

### pick claude code if

- you want your claude subscription to cover both chat and terminal work. [2] [4]
- you want to restore an earlier version of a file and keep discussing the failed edit. [25]
- your development environment runs alpine linux 3.19 or later. [3] [4]

## what changes when you switch terminal agents?

|  | Grok Build | Claude Code |
| --- | --- | --- |
| personal plans [1] [2] [4] | limited agent requests without a paid plan. plus, premium, super and ultra share usage with grok | only pro, max and ultra include claude code. pro and max have five-hour and weekly limits. verified ultra accounts have only a weekly limit |
| how you sign in [3] [4] | a spacexsi account in your browser, a device code or an api key | a paid claude account, console account or supported cloud provider |
| models on personal subscriptions [1] [6] [30] | grok 4.7, 4.6, 4.5 and composer 2.5. premium and above add third-party models at extra cost | claude models. opus 5.6 is the usual default on pro, max and ultra from v2.1.354 |
| where the terminal runs [3] [4] | macos, linux with glibc 2.28 or later, windows powershell or wsl | macos 13 or later, linux, windows 10 1809 or later, or wsl |
| who approves a new interactive session's actions [7] [8] | auto reviews tool calls. ask takes over when auto is unavailable | auto reviews actions on eligible sessions. manual takes over when auto is unavailable |
| sandbox at first launch [9] [10] | off. profiles can limit the agent and programs it starts on linux and macos | off. the shell sandbox runs on macos, linux and wsl2 |
| project instructions [11] [12] | reads both `AGENTS.md` and `CLAUDE.md` unless git ignores them | prefers project `CLAUDE.md` files by default. can read `AGENTS.md` instead |
| skills and plugins [13] [14] [22] | also discovers claude code skills, plugins, agents and hooks | uses claude code skills, plugins and hooks. a skill can pre-approve tools |
| mcp connections [13] [14] | reads claude code mcp connections alongside grok's own settings | connects external tools and data sources through mcp |
| parallel work [5] [13] [31] | subagents run separate sessions and can message each other | subagents get separate context windows and draw from your session's usage limits |
| one prompt in a script [15] [16] | `-p` or `--single` with `--output-format json` for a single result | `-p` or `--print` with `--output-format json` for the result and session details |
| what rewind restores [24] [25] | the conversation. files keep their latest changes | the conversation, tracked file edits or both |

see also: [cursor mcp](https://dusk.bot/guides/cursor-mcp)

## which plan pays for the code you write?

**use your claude plan for claude. use grok build's included allowance for grok and composer.** [1] [2]

grok build now covers the former cursor desktop app and its companion terminal agent. grok build 2.0.5 brought cursor's agent software and third-party model choices into the grok terminal. [21] [5] for the chat apps, see [grok vs claude](https://dusk.bot/vs/grok-vs-claude).

the x subscription's plus plan includes grok 4.7 at medium effort with fast mode off. premium, super and ultra let you choose claude or gemini. those requests spend prepaid credit at api rates, even if you have [grok usage left for the week](https://dusk.bot/ai-plans/grok-limits). [1]

to cap that spending, open `grok.com/dashboard/billing` → `Additional usage credits` → `Monthly additional usage limit` → `Edit`. enter an amount and save. leaving it blank sets no cap. [20]

[claude code](https://dusk.bot/ai-plans/claude-code) comes with pro at $20 a month. [2] pro and max have five-hour and weekly usage limits. [2] verified ultra accounts have a weekly limit but no five-hour limit. [2] on `claude.ai`, open `Settings` → `Usage` → `Usage credits` to turn credits on or off. [35]

see also: [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex), [opencode vs cursor](https://dusk.bot/vs/opencode-vs-cursor)

## how do i install grok build or claude code?

**install the terminal agent you want, then start it in your project folder.** [3] [14]

both commands below download and immediately run an installer. use the maker's address and read the script first if you need to review what it changes.

for grok build, run this in a macos, linux or wsl terminal. grok doesn't support alpine or other musl-based distributions. [3]

```
curl -fsSL https://x.ai/cli/unified/install.sh | bash
```

for claude code, run this in the same kind of terminal. [14] on alpine and other musl-based distributions, install `bash` and `curl` first. alpine includes neither by default, so the command fails with `not found` if you skip this step. [4]

```
curl -fsSL https://claude.ai/install.sh | bash
```

open a new terminal in your project. run `grok` or `claude` and follow the browser sign-in. if your shell can't find claude, add its install directory to `PATH`. on native windows, use the makers' powershell installers instead. [3] [14]

working over ssh without a browser? run this in the remote shell. grok gives you an address and a code to enter on another device. [17]

```
grok login --device-auth
```

see also: [grok cli](https://dusk.bot/guides/grok-cli)

## will grok build use my claude code setup?

**yes, including your skills and hooks. some of the rules change meaning.** [13]

before you send a prompt, run this in your project's shell. look for the rules, plugins and mcp servers you expect. [36]

```
grok inspect
```

from grok build 2.0.13, type this inside grok to see which project rules the session loaded. [5]

```
/context
```

say `AGENTS.md` tells the agent to use `pnpm` and `CLAUDE.md` says `npm`. grok reads both. claude code gained direct `AGENTS.md` support in v2.1.277, but a project `CLAUDE.md` or `CLAUDE.local.md` takes priority by default. [11] [12]

keep the shared instruction in one file. to have claude read [both instruction files](https://dusk.bot/guides/claude-md-vs-agents-md), type the following inside claude code. select `Project instructions` → `claude-md-and-agents-md`. [12]

```
/config
```

one more difference matters for scripts. a claude skill's `allowed-tools` can let a command run without a prompt. grok ignores that field for permissions. set grok's permission rules separately. [22] [13]

## which one asks before editing my files?

**both can change files without asking you in a fresh interactive session.** both also start with their sandbox off. [7] [8]

in grok, set `permission_mode` to `"ask"` under `[ui]` in `~/.grok/config.toml`. the `Ask` option you reach with Shift+Tab controls a different setting. [7] even in `Plan`, grok can edit markdown and a shell command can still write files. [23]

claude code already started most pro, max and ultra sessions in auto. v2.1.283 extended that to other plans. to approve most edits and shell commands yourself, start claude from your project's shell like this. [8]

```
claude --permission-mode default
```

for a code review, grok's `read-only` sandbox still lets it read outside your project. it blocks network access for programs it starts on linux. macos doesn't enforce that restriction. grok's model connection and web tools still work. [9]

inside claude code, type the following to choose a [shell sandbox](https://dusk.bot/guides/claude-code-sandbox). its limits don't cover the built-in file editor or local mcp servers. auto mode can approve another attempt outside the sandbox. [10]

```
/sandbox
```

## can i undo a bad edit without losing the chat?

**claude code can restore tracked files and keep the conversation. grok's rewind leaves your files alone.** [25] [24]

copy any work you want to keep first. claude can overwrite your later changes to a file it tracked. grok drops the later conversation turns when you rewind. [25] [24]

when the agent finishes, type this inside either terminal session.

```
/rewind
```

in claude code, select the prompt before the bad edit, then `Restore code`. if a shell command alone changed a file, claude has no snapshot for it. use git or your backup for that file. [25]

in grok, use git or your backup for the edits themselves. rewinding the conversation won't recover a deleted file. [24]

## where does my code go and who can train on it?

**both agents run tools locally and send information over the network to get a model response.** [17] [18]

grok sends prompts and file content through its inference proxy. it keeps local history in `~/.grok/`. [17] its consumer terms allow processing in the us. grok offers a training opt-out at `Settings` → `Data` → `Improve the Model` on its website. [19] [26]

grok's terminal guide doesn't state a separate personal training default. it lists team-level zero data retention for the terminal and `Privacy Mode` for the desktop app. confirm which protection your team has before opening a private repository. [17] [27]

anthropic stores data in the us and can process it elsewhere. [28] it lists training as opt-out on personal plans. in claude, turn off `Settings` → `Privacy` → `Help Improve our AI models` to exclude new coding sessions from future training. [2] [29]

anthropic keeps consumer data for 30 days with model improvement off and five years with it on. commercial accounts exclude code and prompts from training by default. [18]

## how we checked

we compared the makers' terminal guides, plan tables and release notes on 29 december 2026. the comparison assumes personal accounts, new local sessions and unchanged settings. older cursor subscriptions have different allowances. the guides tell you what a request can cost and what the agent can change. they don't tell you which model will fix your bug faster.

## questions

### can i use grok inside claude code?

anthropic doesn't support routing claude code to non-claude models through a gateway. [30] the other direction works on eligible grok build plans. grok build 2.0.5 added third-party choices to its model picker. [5] if claude is missing, look at your plan and region. grok hides models whose providers restrict access where you live. [1] [32]

### why did my claude code script use api credit when i have pro?

a non-interactive run uses `ANTHROPIC_API_KEY` when present, even if you declined the key in an interactive session. [33] remove that variable from the script's environment before the next run. in an interactive claude code session, open `/status` to see which credential it uses. [33]

### do i have to move my old cursor subscription to grok?

no. you can keep your existing plan until you change or cancel it. combining accounts under the x subscription is permanent. support can't reverse it. [34] legacy grok build plans use monthly allowances, while the new paid plans share a weekly allowance with grok. [1]

### how can i compare both agents on my own project?

give each the same bug report and the same starting files. say a search box loses its filters when you go back a page. ask each agent to name the file responsible and propose a test before editing. compare the proposed tests, then let one agent make the change. keep a copy of your starting files for the second attempt.

## sources

1. [grok build models, personal plans and prepaid credit](https://docs.grok.com/build/agents-window/models-and-pricing), checked 29 december 2026
2. [claude plans, usage limits and training preferences](https://claude.com/pricing), checked 29 december 2026
3. [grok build terminal installation and system requirements](https://docs.x.ai/build/overview), checked 29 december 2026
4. [claude code systems and account requirements](https://code.claude.com/docs/en/setup), checked 29 december 2026
5. [grok build terminal release notes](https://grok.com/product/build/changelog), checked 29 december 2026
6. [claude code model defaults and version history](https://code.claude.com/docs/en/model-config), checked 29 december 2026
7. [grok terminal permission modes and rules](https://docs.grok.com/build/features/permissions), checked 29 december 2026
8. [claude code starting modes and manual approval](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
9. [grok terminal sandbox profiles and network limits](https://docs.grok.com/build/features/sandbox), checked 29 december 2026
10. [claude code shell sandbox and exceptions](https://code.claude.com/docs/en/sandboxing), checked 29 december 2026
11. [grok project instructions and rule discovery](https://docs.grok.com/build/features/project-rules), checked 29 december 2026
12. [claude code project instruction precedence](https://code.claude.com/docs/en/memory), checked 29 december 2026
13. [grok skills, plugins and claude code compatibility](https://docs.x.ai/build/features/skills-plugins-marketplaces), checked 29 december 2026
14. [claude code installation, tools and extensions](https://code.claude.com/docs/en/overview), checked 29 december 2026
15. [grok headless commands and output formats](https://docs.grok.com/build/cli/headless-scripting), checked 29 december 2026
16. [claude code non-interactive commands](https://code.claude.com/docs/en/headless), checked 29 december 2026
17. [grok terminal authentication and data handling](https://docs.x.ai/build/enterprise), checked 29 december 2026
18. [claude code training, retention and local data flow](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
19. [spacexsi consumer terms and us processing](https://spacexsi.com/legal/terms-of-service), checked 29 december 2026
20. [grok monthly additional usage limits](https://grok.com/help/account-and-billing/spend-limits), checked 29 december 2026
21. [the move from cursor to grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
22. [claude code skill permissions](https://code.claude.com/docs/en/skills), checked 29 december 2026
23. [grok terminal plan mode and shell writes](https://docs.grok.com/build/features/plan-mode), checked 29 december 2026
24. [grok terminal sessions and rewind](https://docs.grok.com/build/features/sessions), checked 29 december 2026
25. [claude code checkpoints and restore limits](https://code.claude.com/docs/en/checkpointing), checked 29 december 2026
26. [grok consumer training controls](https://spacexsi.com/legal/faq), checked 29 december 2026
27. [grok build privacy controls by app](https://docs.grok.com/build/agents-window/enterprise/controls-by-surface), checked 29 december 2026
28. [anthropic storage and processing locations](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
29. [claude model improvement settings](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
30. [anthropic's supported models through gateways](https://code.claude.com/docs/en/llm-gateway), checked 29 december 2026
31. [claude code subagents and usage limits](https://code.claude.com/docs/en/sub-agents), checked 29 december 2026
32. [grok build regional model availability](https://grok.com/help/security-and-privacy/regions), checked 29 december 2026
33. [claude code credentials and sign-in priority](https://code.claude.com/docs/en/authentication), checked 29 december 2026
34. [the x subscription and permanent account changes](https://docs.grok.com/x-subscription/overview), checked 29 december 2026
35. [claude code usage settings and credit controls](https://code.claude.com/docs/en/costs), checked 29 december 2026
36. [grok cli reference](https://docs.x.ai/build/cli/reference), checked 29 december 2026

## read next

- [**is cursor now grok build?** same editor. the plan switch is optional.](https://dusk.bot/vs/cursor-vs-grok-build)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**cursor rules for grok build, with a .mdc example** find out when your rule reaches the agent.](https://dusk.bot/guides/cursor-rules)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
