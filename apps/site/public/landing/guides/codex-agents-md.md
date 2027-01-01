---
title: "Codex AGENTS.md example, location and load order"
description: "Paste a short AGENTS.md into your project, see which instructions Codex loaded and find out why a test command or an entire file went missing."
url: https://dusk.bot/guides/codex-agents-md
---

# how to set up agents.md and see what codex read

put your package manager and test command in `AGENTS.md` at the repository root. [1] keep personal defaults in `~/.codex/AGENTS.md` across projects. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-agents-md#how-made)

subfolders can have their own `AGENTS.md` or `AGENTS.override.md` files. codex reads from the root down to the folder you start in. [1] run `codex debug prompt-input` there to see the exact instructions the model gets. [2]

## does this belong in agents.md, a skill, a rule or a hook?

| what you need | where it belongs | example |
| --- | --- | --- |
| a standing instruction for the project [1] [5] | `AGENTS.md` at the repository root | use `pnpm` when installing dependencies |
| a repeatable job with its own steps [5] | a skill with instructions in `SKILL.md` | review a pull request against your team's checklist |
| approval for a command outside the sandbox [4] | an experimental command rule in a `.rules` file | ask each time a command starting with `gh pr view` needs to run outside the sandbox |
| a command that runs when an event occurs [3] | a hook in `hooks.json` or `config.toml` | run a command when a session starts using the `SessionStart` event |

## a short agents.md template you can paste

**start with the instructions you keep typing into chat.** save these four lines in `AGENTS.md` at the root of your project. [5]

```
- use `pnpm` when installing dependencies.
- after changing javascript files, run `npm test`.
- ask before adding a new production dependency.
- report the commands you ran and their results.
```

**why each line is there** [1] [6]

1. **the package manager** tells codex which tool to reach for when it needs to install something.
2. **the test command** tells codex what to run and when. replace `npm test` with your project's test command if it differs.
3. **the approval request** gives you a chance to decline a new production dependency before codex adds it.
4. **the report** lets you see which tests ran and what happened. you can spot a missing test run in the reply.

add another line when you find yourself correcting the same mistake twice. [5]

## where does codex look for agents.md?

**the folder where you start codex decides which project files it reads.** codex starts with your personal instructions, then walks from the project root, usually the git root, down to your current folder. [1]

say you start in `services/payments/` with these files in place. [1]

```
~/.codex/
└── AGENTS.md                   first, personal defaults

repository/
├── AGENTS.md                   second, project defaults
└── services/
    ├── payments/               start codex here
    │   ├── AGENTS.md           skipped
    │   └── AGENTS.override.md  last, payments wins
    └── search/
        └── AGENTS.md           outside the path
```

codex selects at most one instruction file per folder. [1] within a folder, `AGENTS.override.md` takes priority over `AGENTS.md` when both have content. [1]

across folders, codex joins the selected files in order. files closer to your folder override earlier ones. [1]

for example, put this line in the payments override. [1]

```
- use `make test-payments` instead of `npm test`.
```

the payments test command wins there. the root instruction to use `pnpm` still applies. start codex at the repository root instead and it stops before reaching either service folder. [1]

## how to see which instructions codex loaded

**look for a distinctive line from your file in the input codex sends to the model.** the codex command line interface, or cli, can print that input as json, a text format you can search. [2]

run this in your terminal from the folder you want to inspect.

```
codex debug prompt-input
```

in the payments example, you should see both test instructions. the root file's `npm test` line comes first. the payments override's `make test-payments` line comes later, so it wins in that folder. [1]

for a quick list of filenames, start an interactive session with `codex` and paste this into the chat. [2] [1]

```
List the instruction sources you loaded.
```

expect the personal file first, the root file second and the payments override last. for a separate record of what loaded, start codex with plaintext logging enabled. [1]

to avoid committing the log by accident, add `.codex-log/` to `.gitignore` first or delete the folder when you're done.

```
codex -c log_dir=./.codex-log
```

look in `./.codex-log/codex-tui.log` for the instruction files from that run. [1]

## why codex might read the wrong file

**find out which folder the session is using before you rewrite a single instruction.** type `/pwd` inside the codex terminal chat to see its current folder. [2]

- **the project file is missing.** codex skips empty instruction files. [1] if codex can't find a project root, it looks for project instructions only in the current folder. [1]
- **your personal preferences disappeared.** look for `~/.codex/AGENTS.override.md` first. renaming that file restores the regular defaults. [1] if you set `CODEX_HOME`, look in that location instead. [1]
- **the old wording still appears.** save your work and restart codex in the intended folder. codex reloads instructions at the start of each terminal session. there's no instruction cache to clear by hand. [1]

## what happens at the 32 kib size limit?

**all the instruction files share one size limit.** codex stops adding files when their combined size reaches 32 kibibytes by default. instructions can get cut off. openai gives a byte limit and no fixed line count. [1]

here's an example with no personal file and a root file that fills the allowance. [1]

```
default allowance          32 KiB
root AGENTS.md            -32 KiB
left for payments           0 KiB
```

the payments override can have the right name and location and still never reach the model. [1]

move service-specific details into the folders that need them. for a long review checklist, link to `code_review.md` from the main file. [5]

you can also raise the limit in your codex configuration. in the chatgpt desktop app, open **settings > configuration > open config.toml**. [5] openai gives this example for `~/.codex/config.toml` and recommends restarting codex after the edit. [1]

```
project_doc_max_bytes = 65536
```

see also: [claude code best practices](https://dusk.bot/guides/claude-code-best-practices), [claude.md vs agents.md](https://dusk.bot/guides/claude-md-vs-agents-md)

## four lines that leave codex guessing

**replace a vague instruction with an action you can verify.** these examples give codex a point at which to act and a result you can inspect. [5] [6]

- **“write good tests”** becomes “after a bug fix, repeat the steps that caused the failure and report what happens.” [6]
- **“keep the docs current”** becomes “when a public utility changes behavior, update its entry in `docs/` to match.” [1]
- **“make sure the code is clean”** becomes “run `npm run lint` before opening a pull request.” [1]
- **“don't break anything”** becomes “keep the public api unchanged during a refactor.” [6]

a useful test for a new line is to ask what you'd look for in the finished work. if you can't tell whether codex followed it, narrow the instruction. [5]

## when to move work out of agents.md

**keep the everyday test command in the file. give a longer review routine its own home.** a [codex skill](https://dusk.bot/guides/codex-skills) packages instructions for a particular job. type `/skills` in the terminal chat to pick one for your next request. [5] [2]

if you need to control command permissions, the sandbox is the boundary around local file and network access. [6] use a command rule to decide what codex can run outside that boundary. rules are experimental. [4]

use a [codex hook](https://dusk.bot/guides/codex-hooks) when an event should trigger a command. type `/hooks` and choose an event to inspect what will run. [2]

one detail matters if you're sharing that setup with a team. codex skips project-local configuration, hooks and rules under `.codex/` when it doesn't trust the project. [3]

## questions

### can codex generate an agents.md file for me?

yes. open the codex cli in the folder where you want the file and type `/init` to generate a starter `AGENTS.md`. [7] replace the suggested commands with the ones your project uses before committing it. [2]

### does agents.override.md replace every agents.md above it?

no. an override takes the place of the regular file in the same folder. codex still reads instructions from higher folders. when two instructions conflict, the one closer to your working folder wins. [1]

### can i use a different filename for codex instructions?

yes. add `project_doc_fallback_filenames = ["TEAM_GUIDE.md", ".agents.md"]` to `~/.codex/config.toml` and restart codex. it tries those names in the order shown after looking for `AGENTS.override.md` and `AGENTS.md` in each project folder. [1]

### where do i put instructions for codex github reviews?

first, turn on codex **code review** for the repository. [6] add a `## Code Review Rules` heading to the `AGENTS.md` closest to the code the review covers. keep project-wide review instructions at the root and service-specific ones in the service folder. describe what to flag and any exception the reviewer should allow. [1]

## sources

1. [openai on codex instruction files and load order](https://learn.chatgpt.com/docs/agent-configuration/agents-md), checked 28 december 2026
2. [openai codex developer commands](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
3. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
4. [openai on codex command rules](https://learn.chatgpt.com/docs/agent-configuration/rules), checked 29 december 2026
5. [openai best practices for codex](https://learn.chatgpt.com/guides/best-practices), checked 29 december 2026
6. [openai on prompting codex and verifying changes](https://learn.chatgpt.com/docs/prompting), checked 29 december 2026
7. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**how to skip permission prompts in codex** skip the prompts. keep the file limits.](https://dusk.bot/guides/codex-dangerously-skip-permissions)
- [**how to use codex in vs code** open the sidebar, even without the icon.](https://dusk.bot/guides/codex-vs-code)
- [**which open source ai coding agent should i use?** your model, your key, and who can edit.](https://dusk.bot/guides/open-source-ai-coding-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
