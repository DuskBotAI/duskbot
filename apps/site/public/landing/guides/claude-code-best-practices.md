---
title: "Claude Code best practices from prompt to commit"
description: "Turn a bug report into a test Claude Code can run. See when to plan, how to undo a bad edit and what to look for in the diff before you commit."
url: https://dusk.bot/guides/claude-code-best-practices
---

# how do i use claude code effectively?

give claude code the expected result and a test command, then ask for the output before and after the fix. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-best-practices#how-made)

plan big changes first, keep `CLAUDE.md` short and review the diff before you commit. [1] [2] for a bug, make sure the first run fails for the reason you reported.

## what should i type when claude code goes off track?

anthropic recommends giving claude a way to verify its work and asking for evidence. [1] the prompts below are ours. type them inside claude code unless the row says shell.

save edits you want to keep before restoring files. rewind can’t undo a deployment or recover changes made solely through shell commands. [1] [3] subagents and independent reviews use extra tokens. [1]

| symptom | habit | what to type |
| --- | --- | --- |
| claude says it’s fixed but the bug remains [1] [2] | reproduce the bug before editing | `write a failing test and show me the failure before changing the code` |
| the change affects several parts of the app [2] | agree on the approach first | `claude --permission-mode plan` in your shell |
| every session needs the same correction [1] [3] | start a short `CLAUDE.md` if you don’t have one | `/init` |
| you’re moving to an unrelated job [1] [4] | name the old session and start fresh | `/clear csv-export` |
| claude starts editing the wrong file [1] [3] | interrupt and narrow the task | Esc then `leave the reader alone. change only the exporter` |
| the unwanted edit is already on disk [1] [3] | choose an earlier prompt in the local terminal | `/rewind` |
| you need to know who calls a function [1] [2] | delegate the search and ask for a short answer | `use a subagent to list callers of exportRow and their file paths` |
| the tests pass and you’re ready to commit [1] | get a fresh review of the changes | `/code-review` in the terminal session |

## what should i put in a claude code prompt?

**name the symptom, give an example and say how to tell when the fix works.** anthropic recommends including the relevant file and a test claude can run. [1]

suppose a shop exports its products to a csv file. a comma in a product name shifts the stock value into the wrong column. the example project uses pnpm and vitest.

**before.** at the claude code prompt, you might type this.

```
fix the csv export
```

**after.** paste this instead, replacing the paths and test command with yours. the `@` reference includes the source file if it fits. [2]

```
@src/export.ts splits product names at commas.
add a test in tests/export.test.ts that exports this row:
["tea, loose", "in stock"]
read it back with our existing csv reader.
expect the same two fields, comma included.
run pnpm vitest run tests/export.test.ts before editing the exporter.
if the name splits, fix the exporter and rerun the same command.
show both outputs. leave the reader alone.
```

our advice is to read the first failure. if the test can’t load the csv reader, fix the setup first. a test that counts columns alone would also pass if the exporter threw away the comma.

## when should i use plan mode?

**use plan mode when you want to choose an approach before claude edits files.** claude reads the project and proposes a plan. [2]

we’d skip it for the comma bug. changing the export format across the whole app deserves a plan. decide how the importer should handle files customers saved last year.

from your shell in the project folder, start claude code in [plan mode](https://dusk.bot/guides/claude-code-plan-mode).

```
claude --permission-mode plan
```

look for `plan mode on` in the status bar. [2] then type this at the claude code prompt.

```
find every place that reads our csv exports. propose a change that keeps old files readable. which tests would catch a break?
```

## which project instructions should i save?

**keep the exact test command and decisions claude can’t infer from the code in `CLAUDE.md`.** anthropic suggests staying under 200 lines. [1] [4]

if you have no project instructions yet, type this in claude code to get a starting file. [3]

```
/init
```

cut the folder tour and anything obvious from the source. for the example project, these lines earn their place in `CLAUDE.md`.

```
- run one test file with pnpm vitest run path/to/file.test.ts
- customers still import last year’s exports. keep the old column order.
```

open a fresh session with remote control off. type the following command, then look under **memory files** for `CLAUDE.md`. [1]

```
/context all
```

if the file loads but claude keeps missing a rule, try an audit. it flags outdated or conflicting instructions and waits for your approval before changing anything. [5] [1]

the command requires claude code v2.1.283 or later. it’s unavailable if `skillOverrides` or `disableBundledSkills` turns off the bundled `/claude-api` skill that runs the audit. [6]

```
/doctor prompt-audit
```

the [claude code memory guide](https://dusk.bot/guides/claude-code-memory) covers where to put instructions that apply to one folder.

see also: [claude.md vs agents.md](https://dusk.bot/guides/claude-md-vs-agents-md)

## should i correct claude, rewind or clear the chat?

**interrupt a wrong turn, rewind an unwanted edit and clear the chat between unrelated jobs.** [1]

- **still working.** press Esc once to stop the current turn. tell claude which file to leave alone. if the same correction fails twice, anthropic recommends starting fresh with a prompt that includes what you learned. [1]
- **already edited.** save any work you want to keep. in a local terminal session, press Esc twice at an empty prompt. pick the earlier prompt, then choose whether to restore the code, the conversation or both. [1]

rewind covers edits claude made with its file tools in the main conversation. shell changes can remain. restoring files also skips symbolic links and hard links. [1] [3]

**switching jobs.** type this in the terminal session when you finish the export fix. it names the conversation you’re leaving so you can find it later in `/resume`. [1]

```
/clear csv-export
```

if you still need the discussion, [compact the conversation](https://dusk.bot/guides/claude-code-compact) instead. writing the summary uses tokens. give it a focus at the claude code prompt. [3] [4]

```
/compact keep the csv compatibility decision and the failing test command
```

## when should i give a subagent the reading?

**delegate a broad search when you only need the findings.** a [subagent](https://dusk.bot/guides/claude-code-subagents) keeps its tool calls in a separate context and sends back a summary. [3]

our rule is to read a known file in the current chat. bring in another reader when you need to trace a change across the project. each subagent makes its own requests against the same usage allowance. [1]

at the claude code prompt, give the reader a question it can answer without editing.

```
use a subagent to find every caller of exportRow.
return the file path and the column order each caller expects.
flag any caller that relies on a fixed position. make no edits.
```

if the reader must have no editing tools, give a custom subagent only `tools: Read, Grep, Glob` in its definition under `.claude/agents/`. [1]

see also: [codex agents.md](https://dusk.bot/guides/codex-agents-md)

## what should i review before i commit?

**read the test changes first. make sure the fix still has to meet the original requirement.** claude can edit the tests as well as the code. [5]

for the export bug, we’d look for three things in the diff.

1. the test still expects `tea, loose` with its comma.
2. the stock value still has its own column.
3. the csv reader hasn’t changed to accept a broken export.

to rerun the example test yourself, type this in your shell from the project folder.

```
pnpm vitest run tests/export.test.ts
```

for a bigger change, an independent review costs extra tokens. [1] type this inside the claude code terminal session. a fresh subagent reviews the diff without seeing your conversation. [1]

```
/code-review
```

if compatibility depends on a decision you made in chat, give the reviewer that requirement. anthropic also recommends asking for a review against a written spec. [1]

## questions

### which claude code tips are out of date?

anthropic now advises against adding capital letters for emphasis or writing a tour of the project in `CLAUDE.md`. phrases like `think harder` don’t raise the effort setting either. [1] [5]

higher effort can take more time and tokens. for a tricky bug, change it at the claude code prompt. [1]

```
/effort high
```

### why does claude code edit files without asking?

from v2.1.283, interactive terminal and vs code sessions start in auto mode by default. from v2.1.228, or v2.1.233 on native windows, some pro, max, ultra and team sessions already did. a classifier reviews most actions and can let edits through without asking you. [3]

press Shift+Tab until you reach **manual** to approve edits yourself. for an action auto mode stopped, open `/permissions` and look under **recently blocked**. [1]

### can i make claude code run tests before it stops?

yes. put a `Stop` command hook in `.claude/settings.json`. have the script send failures to standard error and exit with code `2` to send claude back to work. [1]

after eight consecutive blocks without a tool call, claude code lets the next stop through by default. [1] if passing tests must be a condition of merging, require the test job in your branch rules too. [5]

### why does a short question use so many tokens?

claude code sends the conversation history with each request. a short question can carry hours of earlier work. [4] type this at the claude code prompt to see where the usage went.

```
/usage
```

pro, max, ultra, team and enterprise subscribers get a breakdown with recommendations. [4] press d for the last day or w for the last week. the figures cover this machine. a recommendation’s percentage tells you how much usage it concerns, not how much you’ll save. [4] see [how to cut token usage](https://dusk.bot/guides/reduce-claude-code-token-usage).

## sources

1. [anthropic’s best practices for claude code](https://code.claude.com/docs/en/best-practices), checked 29 december 2026
2. [claude code workflows for bugs, tests and planning](https://code.claude.com/docs/en/common-workflows), checked 29 december 2026
3. [how claude code handles sessions, permissions and checkpoints](https://code.claude.com/docs/en/how-claude-code-works), checked 29 december 2026
4. [claude code token costs and usage breakdown](https://code.claude.com/docs/en/costs), checked 29 december 2026
5. [anthropic on outdated instructions and protecting tests](https://claude.dev/blog/rethinking-claude-code-best-practices/), checked 29 december 2026
6. [claude code version and settings required for a prompt audit](https://code.claude.com/docs/en/memory#audit-your-instruction-files), checked 29 december 2026

## read next

- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)
- [**how much does google antigravity cost?** what happens when your quota runs out.](https://dusk.bot/ai-plans/antigravity)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
