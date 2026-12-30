---
title: "CLAUDE.md vs AGENTS.md | Which file wins in 10 coding tools?"
description: "Claude Code now reads AGENTS.md without a symlink. See which file 10 coding tools pick when both exist and how to share instructions with one line."
url: https://dusk.bot/guides/claude-md-vs-agents-md
---

# claude.md vs agents.md

use `AGENTS.md` to share project instructions across coding tools, or `CLAUDE.md` if you only use claude code. claude code now reads `AGENTS.md` without a symlink. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-md-vs-agents-md#how-made)

when both files exist, claude code picks `CLAUDE.md` and codex picks `AGENTS.md` by default. [1] [2] even a private `CLAUDE.local.md` can make claude code skip the shared rules. [1]

## which tools read agents.md, claude.md or both?

github copilot cli and devin cli read both files automatically. [6] [9] each row shows what loads at the project root with default settings, no imports and no other instruction files.

| coding tool | AGENTS.md alone | CLAUDE.md alone | both files present |
| --- | --- | --- | --- |
| claude code [1] | yes, from v2.1.277. use v2.1.281 or later on bedrock or with telemetry off | yes | `CLAUDE.md` only. add `@AGENTS.md` inside it to load both |
| codex [2] | yes | no | `AGENTS.md` only |
| opencode [3] | yes | yes | `AGENTS.md` wins in each folder that has both |
| google antigravity [4] | yes | no | `AGENTS.md` only |
| hermes agent [5] | yes | yes | `AGENTS.md` wins. hermes looks for `.hermes.md` and `AGENTS.override.md` first |
| github copilot cli [6] | yes | yes | both. github sets no fixed order for resolving conflicts |
| grok build (formerly cursor) [7] [8] | yes | yes | both in the agents window. neither filename takes priority |
| devin cli [9] | yes | yes | both at the start of each session |
| lovable [10] | yes | yes | both with every message you send |
| gemini cli [11] | no | no | neither. gemini cli looks for `GEMINI.md` unless you change `context.fileName` in settings |

see also: [claude code best practices](https://dusk.bot/guides/claude-code-best-practices), [pi vs claude code](https://dusk.bot/vs/pi-vs-claude-code), [codex plan mode](https://dusk.bot/guides/codex-plan-mode)

## how do i get claude code to read both files?

put this line at the top of `CLAUDE.md` in the same folder as your shared `AGENTS.md` file. [1]

```
@AGENTS.md
```

the import and the commands below come from the docs, read 28 december 2026. [1]

both files use plain markdown. copy the line without backticks, since claude code skips imports inside code blocks. if you ask claude in plain english to read the file, claude decides whether to open it. the import loads the shared rules at the start of each session. [1]

put extra instructions for claude code below the import. github copilot cli can see those lines too. [6] if claude code already reads your shared file and you have no extra rules, skip the second file. [1]

## what if claude.md and agents.md disagree?

claude code and opencode can see different rules in the same folder. [1] [3] say `CLAUDE.md` names jest as the test runner and `AGENTS.md` names vitest. by default, claude code sees jest and opencode sees vitest. [1] [3] github copilot cli sees both. [6]

keep the test command in the shared file and take the old one out of `CLAUDE.md` before you add the import. once claude code sees conflicting instructions, claude can pick either one. [1]

## why did claude code stop reading agents.md?

a claude instruction file can take priority even outside the repository. look in the folder where you launched claude code, then work up through its parents. [1]

- by default, claude code skips `AGENTS.md` if it finds `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` on that path. [1]
- your personal `~/.claude/CLAUDE.md` file, your organization's managed instructions and rules in `.claude/rules/` can all load alongside `AGENTS.md` instructions. [1]

in claude code v2.1.280 or later, run this in your session. look for the path to your `AGENTS.md` file to confirm claude code read it directly. [1]

```
/memory
```

to keep your local notes and read both files without changing the repository, open settings in your terminal session. [1]

```
/config
```

under **project instructions**, switch from the default `claude-md-or-agents-md` to `claude-md-and-agents-md` for your next message. claude code reads each folder's claude files first, then its `AGENTS.md` file. claude code skips a file it already imported. [1]

if **project instructions** is missing, the session can't load `AGENTS.md` directly. make sure the built-in plugin for `AGENTS.md` is on. [1]

[update claude code](https://dusk.bot/guides/update-claude-code) if your version predates direct support. if you upgraded from v2.1.276 or earlier, you may need to start a second session before claude code picks up the file. [1]

see also: [claude code rules](https://dusk.bot/guides/claude-code-rules)

## can i put an agents.md in a subfolder?

yes. [claude code and codex](https://dusk.bot/ai-plans/claude-code-vs-codex) look for subfolder instructions at different times. [1] [2]

- **codex** reads from the project root down to your starting folder. closer instructions win. a nonempty `AGENTS.override.md` replaces `AGENTS.md` in that folder alone. start a new codex session in the subfolder to pick up its rules. [2]
- **claude code** can pick up a nested `AGENTS.md` when the read tool opens a file in that subfolder. this works when claude code reads `AGENTS.md` directly and the subfolder has no claude instruction files of its own. claude code ignores the `AGENTS.override.md` file. [1]

## questions

### does codex read claude.md?

no. codex skips `CLAUDE.md` by default. you can add the name to `project_doc_fallback_filenames` in your codex configuration. codex tries fallback names only when the same folder has no nonempty `AGENTS.override.md` or `AGENTS.md` file. restart codex after changing the list. [2]

### do i need to remove my old claude.md symlink?

no. if `CLAUDE.md` already points to `AGENTS.md` through a symlink, claude code reads the contents once. for a team on windows, prefer the import. unless git has `core.symlinks` enabled, a windows clone can get a plain text file containing only the target's name. [1]

### what should i put in an instruction file?

start with the correction you keep typing. include the exact test command and any setup the code doesn't make obvious. [12] for `CLAUDE.md`, aim for under 200 lines per file. [1] move a long procedure you need only occasionally into a [claude skill](https://dusk.bot/guides/claude-skills) so it stays out of unrelated sessions. [1]

## sources

1. [anthropic on when claude code reads agents.md and how to import it](https://code.claude.com/docs/en/memory), checked 28 december 2026
2. [openai on how codex finds project instructions and overrides](https://learn.chatgpt.com/docs/agent-configuration/agents-md), checked 28 december 2026
3. [opencode on the claude.md fallback in each folder](https://opencode.ai/docs/instructions), checked 28 december 2026
4. [google on which claude code files antigravity reads](https://antigravity.google/docs/migration/claude-code/), checked 28 december 2026
5. [hermes agent on the order of project files](https://hermesagent.com/docs/user-guide/features/context-files), checked 28 december 2026
6. [github on how copilot cli combines instruction files](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions), checked 28 december 2026
7. [grok build on project rules in the agents window](https://docs.grok.com/build/agents-window/help/customization/rules), checked 28 december 2026
8. [spacexsi on the change from cursor to grok build](https://grok.com/news/cursor-is-now-grok-build), checked 28 december 2026
9. [devin cli on file names and when rules load](https://docs.devin.ai/cli/extensibility/rules), checked 28 december 2026
10. [lovable on instructions in the project root](https://docs.lovable.dev/features/knowledge), checked 28 december 2026
11. [google on the default and custom file names in gemini cli](https://geminicli.com/docs/cli/gemini-md), checked 28 december 2026
12. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**devin vs claude code** count the time you spend reviewing the fix.](https://dusk.bot/vs/devin-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
