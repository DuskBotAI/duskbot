---
title: "How Claude Code rules work and which ones block edits"
description: "Choose between CLAUDE.md, .claude/rules/ and permissions. Copy a rule that loads for generated files and a deny rule that blocks direct edits to them."
url: https://dusk.bot/guides/claude-code-rules
---

# which claude code rules can stop an edit?

claude code rules are markdown instructions in `.claude/rules/` for anthropic's coding agent. [1] to stop a specific edit, use a `deny` permission rule. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-rules#how-made)

neither the rules folder nor `CLAUDE.md` can block an edit. [1] [2] keep project basics in `CLAUDE.md`. add `paths` to a rule so claude loads it only for matching files. [1]

## where do i put a claude code rule?

| where the rule goes | when claude code uses it | can it stop an edit? |
| --- | --- | --- |
| `CLAUDE.md` or `.claude/CLAUDE.md` at the project root [1] | at startup for project basics, like how to run tests | no |
| a `.md` file in the project's `.claude/rules/` folder without `paths` [1] | at startup, one topic per file | no |
| a `.md` file in `.claude/rules/` with `paths` [1] | when a file tool reads, writes or edits a matching file | no |
| `permissions.ask` in `.claude/settings.json` [2] [3] | before a matching edit in an interactive session | yes, if you decline the edit |
| `permissions.deny` in `.claude/settings.json` [2] [3] | before a matching tool call | yes, automatically. an `Edit` rule blocks file tools but can miss writes by scripts |

see also: [claude code output styles](https://dusk.bot/guides/claude-code-output-styles)

## how do i make a rule load only for one folder?

put a `paths` list in the rule's frontmatter, the yaml header between `---` lines. [1]

for a generated api client, create `.claude/rules/generated-client.md` at the project root. here's the whole example file. [1]

```
---
paths:
  - "src/generated/**/*"
---

if a field is missing, fix `api/openapi.yaml` and regenerate the client.
the next build overwrites hand edits here.
```

reading `src/generated/billing/invoice.ts` loads the rule, while reading `src/billing/invoice.ts` alone doesn't. [1]

write the pattern relative to the folder that contains `.claude` in your project. here the pattern covers every file in `src/generated` and its subfolders. [1]

claude code looks for a match when it uses `Read`, `Write` or `Edit` on a file. some shell commands that display a single file also count as reads. a shell edit alone won't trigger the rule. [1]

if claude needs the advice before choosing how to edit, leave out `paths` so the rule loads at startup. [1]

see also: [cursor rules](https://dusk.bot/guides/cursor-rules)

## how do i stop claude code from editing those files?

put an `Edit` rule under `permissions.deny` in the project's `.claude/settings.json` file. [2] [3] if the file already has a deny list, append the new entry so you keep the existing rules.

```
{
  "permissions": {
    "deny": ["Edit(/src/generated/**)"]
  }
}
```

start claude code at the project root so the leading slash points there. [2] if you start in a subfolder, claude code can read instructions from a parent folder and still miss its settings file. [1] [3]

use `Edit` even for new files. claude code accepts a `Write` rule with a file path but never matches a write against it. [2]

the deny rule stops claude's built-in file tools from patching the generated client. a generator running in the shell can still replace those files. to limit where shell programs can write, see the [claude code sandbox](https://dusk.bot/guides/claude-code-sandbox). [2]

## can claude code ask me before an edit instead?

yes. put the same `Edit` entry under `permissions.ask` to review each matching edit. if you leave the entry under `permissions.deny` too, claude code will block the edit without asking. [2]

claude code checks `deny` first, then `ask`, then `allow`. a narrower allow rule can't make an exception to a broader deny rule. [2]

by default, new interactive terminal sessions start in auto mode when available. claude code can then edit ordinary project files without asking you. when auto mode is unavailable, claude code starts in manual mode. [4]

## how can i tell which rules claude code loaded?

look under **memory files** for startup instructions. claude code lists permission rules separately. [6] enter these commands in a fresh claude code terminal session. both are from the docs, read 28 december 2026. [6] [7]

```
/context all
```

the generated client rule should be missing at startup. ask claude to read a matching file and explain where to fix a missing field. leave the schema name out of your question. [1]

a correct answer alone can't tell you where claude found the advice. for that, log the `InstructionsLoaded` event with a hook. when `load_reason` is `path_glob_match`, `file_path` names the rule and `trigger_file_path` names the file that triggered it. [5]

to see which edits claude code will block, open the permissions list. [7]

```
/permissions
```

find the rule under **deny** and look at the settings file beside it. if the rule came from `~/.claude/settings.json` instead of the project file, the leading slash points into your personal `.claude` folder. put the entry in project settings to cover the generated client. [2]

## why does my rule load in every session?

moving a rule into a subfolder of `.claude/rules/` doesn't narrow its scope. claude code finds every `.md` file in that folder and its subfolders. [1]

if you already added a filter, check the spelling of `paths`. claude code silently skips any other field name. if the yaml won't parse, claude code ignores the entire header and loads the rule at startup. [1]

look for a second copy in [claude code memory](https://dusk.bot/guides/claude-code-memory) too. an `@path` import in the root `CLAUDE.md` brings the other file into every session, even if you never touch the code it describes. [1]

## questions

### where do i put personal claude code rules?

by default, ~/.claude/rules/ applies to every project on your machine. [1] if you set `CLAUDE_CONFIG_DIR` to another directory, use its `rules` folder. for private instructions in one project, add `CLAUDE.local.md` at the root and list that filename in your `.gitignore` file. [1]

### do project rules override my personal rules?

no. claude code reads personal rules first and project rules later. claude can follow either instruction if they disagree. keep the shared convention in the project and remove the conflicting line from your personal rules. [1]

### can i use the rules folder without a claude.md file?

yes. if claude code already reads your team's [AGENTS.md file](https://dusk.bot/guides/claude-md-vs-agents-md), adding `.claude/rules/` alone won't change that. adding a project `CLAUDE.md` or `CLAUDE.local.md` in your starting folder or above it can. by default, claude code then skips `AGENTS.md` unless you import it. [1]

### can several projects share a rules file?

yes. symlinks let projects share one set of rules. [1] if the link points outside your working folder, claude code needs your approval for external imports. even after approval, only linked rules without `paths` load from there. [1]

## sources

1. [anthropic on project instructions and path-specific rules](https://code.claude.com/docs/en/memory), checked 28 december 2026
2. [anthropic on permission rules and the limits of file permissions](https://code.claude.com/docs/en/permissions), checked 28 december 2026
3. [where claude code reads project settings](https://code.claude.com/docs/en/settings), checked 28 december 2026
4. [claude code permission modes and defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
5. [anthropic's hook reference for instruction files](https://code.claude.com/docs/en/hooks#instructionsloaded), checked 28 december 2026
6. [how to see what claude code loaded](https://code.claude.com/docs/en/debug-your-config), checked 28 december 2026
7. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026

## read next

- [**how does claude code turn a prompt into a file edit?** the model chooses. the tool edits.](https://dusk.bot/guides/claude-code-architecture)
- [**claude code --dangerously-skip-permissions: what it does, and safer ways** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**how do i stop claude code asking for permission every time?** run the tests. ask before a push.](https://dusk.bot/guides/claude-code-permissions)
- [**how do i use claude code plan mode?** leave without approving the plan.](https://dusk.bot/guides/claude-code-plan-mode)
- [**which claude code settings file should i edit?** trace a setting back to its file.](https://dusk.bot/guides/claude-code-settings)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
