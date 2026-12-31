---
title: "The Claude Code harness explained with one real edit"
description: "Follow a real README edit to see what Claude decides, what Claude Code controls and why the same model can act differently in OpenCode."
url: https://dusk.bot/guides/claude-code-harness
---

# what is the claude code harness?

the claude code harness is the software that connects the claude model to your files and terminal.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-harness#how-made)

claude chooses the next action, and claude code checks whether to allow it. [1] the harness loads project instructions, runs permitted tools and sends each result back to claude. the same model can make different choices when another app changes what it sees in that loop. [2] [8]

## what happens in one claude code turn?

a claude code turn starts with your message and ends with claude's final reply. [1] in his public transcript, developer simon willison asks for an edit without naming the file.

“Last line should be based on MicroQuickJS by Fabrice Bellard” [3]

| part | what each part does | willison's readme edit |
| --- | --- | --- |
| context and memory [2] [4] | claude code gives claude recent messages, tool replies and any project notes it loads | an earlier `Read` reply contains `README.md` with microquickjs at the top and quickjs at the bottom |
| model [2] [3] | claude chooses a tool and tells it what to change | claude requests an edit to the quickjs credit in `README.md` |
| permissions [3] [5] | claude code decides whether to allow the edit, ask you or block it | the edit goes through. the transcript doesn't name the permission mode |
| tools [3] [6] | the `Edit` tool looks for the exact text claude wants to replace | line 82 in the tool reply now credits fabrice bellard for microquickjs |
| loop [2] [3] | claude code returns the result to the model for its next decision | claude then asks the `Bash` tool to update the local git commit |
| stop hook [3] [7] | claude code can send feedback when the model tries to finish | a hook flags the unpublished commit. claude asks for approval to push it |
| different harness [3] [8] | opencode, another coding agent, can use the same claude model with its own tools | opencode's claude agent connection leaves out the claude code hook that sent the reminder |

see also: [claude code architecture](https://dusk.bot/guides/claude-code-architecture), [openclaw vs opencode](https://dusk.bot/vs/openclaw-vs-opencode)

## how did claude know which file to change?

claude already had the filename and the exact line in the conversation. in the previous turn, willison asked claude to read the whole file. claude pointed out the mismatch between the introduction and the credit at the end. [4]

that earlier tool reply is part of claude's **context**, the information the model can see right now. a fresh claude code session starts without that history. resume the earlier session to pick up where you left off. [2]

two kinds of notes can reach claude even in a fresh session. [14]

- **project instructions** come from files you write. put team conventions in the project's `CLAUDE.md` and share it with the code. [14]
- **auto memory** holds notes claude writes for itself. local sessions have it on by default. claude code loads the start of the `MEMORY.md` index and opens individual notes as needed. [14]

## why did claude reply again before willison typed anything?

a `Stop` hook sent claude a reminder as the model tried to finish. a hook is an action claude code takes automatically at a set point in a turn. [3] [7]

the transcript labels the reminder **user**. the giveaway is the text `Stop hook feedback`. the hook asks claude to send the local commit to the shared repository. claude asks willison for approval again. [3]

willison's approval comes in the next message. the chat shows claude chose to wait. it can't tell you whether a permission rule would have blocked the push. [3] [5]

## can claude code edit a file without asking me?

yes. in auto mode, claude code can edit an ordinary file in your working folder without asking you. a safety model reviews actions such as shell commands and can block them. [5]

on a fresh install of claude code v2.1.283 or later, interactive terminal sessions start in auto mode when available. [5] if your organization disables auto mode or your model doesn't support it, claude code falls back to manual. [5]

choose manual mode to review most edits and shell commands first. claude treats a reminder in `CLAUDE.md` as guidance. to require a prompt for a particular tool call, use an **ask** permission rule. [14] [5]

## why does the same claude model act differently in opencode?

opencode, an open source coding agent, can give claude different instructions before you type a word. [15] [8]

consider a project with both [`CLAUDE.md` and `AGENTS.md`](https://dusk.bot/guides/claude-md-vs-agents-md) at the root. with default settings and no imports, claude code reads `CLAUDE.md` there. opencode picks `AGENTS.md` from that same folder. [14] [16]

with opencode's **claude agent** connection, claude code still contacts the model. opencode handles tool calls and permissions. your claude code hooks and auto memory stay behind. [8]

if you [switch from claude code to opencode](https://dusk.bot/ai-plans/claude-code-vs-opencode), review opencode's permissions before relying on an approval prompt. by default, opencode's build agent can run shell commands and edit files outside the project without asking. [17] outside a git repository, opencode can't restore files from snapshots. [13]

## how can i see what the harness did in my own session?

press CtrlO in the claude code terminal to open the transcript. the viewer shows the model behind each assistant message and expands the tool calls. [9]

find the edit you care about and read the tool's reply. a single extra space can keep `Edit` from matching the old text. [6] if you see a mismatch, look for a later successful edit before you trust the final summary.

to see which instruction files claude code loaded at startup, use this [claude code command](https://dusk.bot/guides/claude-code-cheat-sheet) in fullscreen mode. from the docs, read 28 december 2026. [10]

```
/context all
```

look for the project's `CLAUDE.md` under **memory files**. a subfolder's `CLAUDE.md` won't appear there. watch for a `Loaded` line when claude opens a file in that folder. [14]

## questions

### do i need to install an agent harness for claude code?

no. claude code itself is the agent harness. the built-in tools already let claude read files and make edits. [claude code plugins](https://dusk.bot/guides/claude-code-plugins) can add skills and hooks to that setup. [1] [2]

### is an ai agent harness the same as a system prompt?

no. the system prompt is a set of instructions the harness sends to the model. the harness also controls access to tools. even your `CLAUDE.md` instructions arrive separately, as reminders in the conversation. [1]

### why does the claude agent sdk count more turns than i typed?

the claude agent sdk, anthropic's toolkit for building agents, counts each pass through the loop. a request for a tool and the final text reply count separately. [11] the claude code glossary counts the whole exchange as one turn. [1]

### can claude code undo every change in a turn?

no. a claude code checkpoint can restore a file the built-in editor changed. a file changed only through shell commands falls outside that protection. restoring a checkpoint also can't pull a change back from a remote service. [12] [2]

## sources

1. [anthropic's glossary of claude code terms, including harness and turn](https://code.claude.com/docs/en/glossary), checked 28 december 2026
2. [anthropic on how claude code uses tools and context](https://code.claude.com/docs/en/how-claude-code-works), checked 28 december 2026
3. [simon willison's claude code transcript, the readme correction and stop hook](https://static.simonwillison.net/static/2025/claude-code-microjs/page-012.html), checked 28 december 2026
4. [simon willison's preceding turn, the full readme and the conflicting credits](https://static.simonwillison.net/static/2025/claude-code-microjs/page-011.html), checked 28 december 2026
5. [anthropic on permission modes and defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
6. [anthropic on how the edit tool matches text](https://code.claude.com/docs/en/tools-reference), checked 28 december 2026
7. [anthropic on stop hooks and feedback](https://code.claude.com/docs/en/hooks), checked 28 december 2026
8. [opencode on which parts of claude code its claude agent connection uses](https://opencode.ai/docs/claude-agent), checked 28 december 2026
9. [claude code terminal shortcuts and transcript viewer](https://code.claude.com/docs/en/interactive-mode), checked 28 december 2026
10. [anthropic on inspecting the context window](https://code.claude.com/docs/en/context-window), checked 28 december 2026
11. [how the claude agent sdk counts turns](https://code.claude.com/docs/en/agent-sdk/agent-loop), checked 28 december 2026
12. [claude code checkpoints and their limits](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
13. [opencode on when snapshots can restore files](https://opencode.ai/docs/snapshots), checked 28 december 2026
14. [claude code docs: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026
15. [opencode docs: intro](https://opencode.ai/docs), checked 28 december 2026
16. [opencode docs: instructions](https://opencode.ai/docs/instructions), checked 28 december 2026
17. [opencode docs: permissions](https://opencode.ai/docs/permissions), checked 28 december 2026

## read next

- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**devin vs claude code** count the time you spend reviewing the fix.](https://dusk.bot/vs/devin-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
