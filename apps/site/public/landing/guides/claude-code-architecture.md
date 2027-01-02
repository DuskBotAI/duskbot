---
title: "Claude Code architecture and where your code runs"
description: "Follow a request through Claude Code. See what leaves your computer, where edits happen and which files control what Claude can do."
url: https://dusk.bot/guides/claude-code-architecture
---

# how does claude code turn a prompt into a file edit?

in a local session, claude code runs on your computer and sends your prompt to a model in the cloud. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-architecture#how-made)

the model chooses an action, and claude code applies your permissions before running the tool that carries it out. [1] [3] claude code also manages what the model sees and saves a transcript on disk. [1]

## where does each part of claude code live?

anthropic calls the software that gives the model tools and manages its context the [claude code harness](https://dusk.bot/guides/claude-code-harness). [1] context means the material the model can use for its next decision.

here’s what you can change in a local terminal session, using the default locations for your files. [3]

| part | where it lives | what you can change |
| --- | --- | --- |
| terminal program [1] | on your computer, working from the directory where you start it | start claude code in the copy of the project you want to edit |
| claude model [1] [2] [3] | on your model provider’s servers | set `model` in `~/.claude/settings.json` to choose your usual model |
| built-in tools [1] [4] | file tools and shell commands run on your computer | add a code intelligence plugin for your language to let claude jump to a definition |
| context window [1] [4] | in the request to the model, alongside your prompt | put project conventions in `CLAUDE.md` and move occasional reference material into skills |
| permissions [1] [3] | the session’s permission mode and rules in `settings.json` | choose manual mode to review edits and shell commands, or set rules for individual tools |
| session transcript [2] [3] | `~/.claude/projects/<project>/<session>.jsonl` | set `cleanupPeriodDays` to change how long claude code keeps local terminal chats |
| auto memory [3] | `~/.claude/projects/<project>/memory/` | correct a saved preference in its topic file or edit the index in `MEMORY.md` |
| skills [3] [4] | `.claude/skills/<name>/SKILL.md` for a project skill | save your review checklist here so claude can load it when needed |
| hooks [3] [4] | the `hooks` setting in `.claude/settings.json` for this project | use `PostToolUse` to run your linter after each file edit |
| external tools over mcp [3] [4] | `.mcp.json` at the project root for shared servers | connect your team’s external tools here. keep personal servers in `~/.claude.json` |
| subagents [3] [4] | each has its own context window. project definitions live in `.claude/agents/` | give a reviewer its own instructions and choose which tools it can use |

see also: [claude code /compact](https://dusk.bot/guides/claude-code-compact)

## what happens when i ask claude code to edit a file?

**the model decides what to change. a file tool writes the change to your working copy.** [1]

suppose your invite form and contact form both have a `Send` button. choose **manual** mode first if you want to approve the edit. [1] at the claude code prompt in your project, type

```
change the invite form’s button from "Send" to "Send invite". leave the contact form alone.
```

1. **you press Enter.** claude code sends your request to the model with the context it has, including any project instructions it loaded from `CLAUDE.md`. [1] [2]
2. **the model looks for the button.** it can ask a search tool to find `Send`, then ask a file tool to read `InviteForm.tsx`. the results help it choose where to edit. [1]
3. **you review the proposed edit.** in manual mode, claude asks before writing the file. [1] if both forms use `Button.tsx`, look closely at a change to its default label. it could change both buttons.

if claude heads for the wrong file, press Esc to stop the running action. tell it to change the label where `InviteForm.tsx` calls the shared button. [1]

## where do commands run if i use claude code in a browser?

**remote control runs commands on your computer. a cloud session runs them on a separate machine.** [1]

with [remote control](https://dusk.bot/claude-code-from-your-phone), you can send the request from your phone and open the edited file on your laptop. while you’re connected, anthropic also keeps a copy of the transcript on its servers to sync your devices. [2]

by default, a cloud session runs on an anthropic virtual machine. [2] anthropic copies the repository into that machine. your organization can also route cloud sessions to machines it operates. [2]

if the button still says `Send` on your laptop, find out which session made the edit before asking again. a hosted cloud session has its own copy of the file. [2]

**which copy of the file should i open?**

- **local terminal** open the project where you started claude code.
- **remote control** open the project on the computer running your session.
- **hosted cloud session** look in the session’s copy of the repository.
- **desktop over ssh** open the file on the remote machine you signed in to.

the machine running the file tool determines which copy changes. [1] [2]

## what leaves my computer in a local session?

**your prompts travel over the network. the model’s context can also contain source code and command output.** [1] [2]

in the button example, the model can receive the contents of `InviteForm.tsx` even though you typed only the labels. claude code encrypts traffic to and from the model in transit. [2]

**usage metrics travel separately.** anthropic says they exclude code, prompts and file paths. it sends metrics such as response times to anthropic and third-party services. error reports cover failures inside claude code. [2]

set `DISABLE_ERROR_REPORTING` to `1` to stop error reports. setting `DISABLE_TELEMETRY` to `1` stops usage metrics and can also make remote control unavailable. [2]

on free, pro, max and ultra, anthropic uses your data to train models when you allow model improvement. change that choice at `claude.ai/settings/data-privacy-controls`. under commercial terms, anthropic excludes your prompts and code from generative model training unless your organization chooses to contribute data. [2]

## where does claude code keep my settings and chats?

**look in `.claude/` for project settings and `~/.claude/` for your personal settings and local chats.** on windows, the personal folder is `%USERPROFILE%\.claude`. [3]

- **shared instructions.** the project’s `CLAUDE.md` can sit beside `.claude/` at the repository root. claude also reads `~/.claude/CLAUDE.md`. if the files disagree, it can follow either instruction. [3]
- **personal settings for one project.** `.claude/settings.local.json` outranks `.claude/settings.json` for a setting like `model`. lists such as `permissions.allow` usually merge across files. [3]
- **conversation history.** claude code keeps local terminal transcripts for 30 days by default. [2] they’re plain text. if a tool reads a credential from `.env`, the transcript can contain it too. [3]

inside claude code, open the session picker to find an earlier chat. [1]

```
/resume
```

choose the conversation from the current worktree. if it’s missing, use the picker’s shortcuts to include other worktrees or projects. [1]

## how do i see what’s taking up the context window?

**at the claude code prompt, type `/context` to see where the space went.** [1]

```
/context
```

an earlier instruction can disappear when claude code summarizes a long conversation. put a lasting convention in `CLAUDE.md`. for a long reference you need occasionally, use a skill. by default, claude sees its description at startup and gets the full text when it uses the skill. [1] [4]

[auto memory](https://dusk.bot/guides/claude-code-memory) has a separate limit. with it on, claude code loads the first 200 lines or 25 kilobytes of `MEMORY.md` at startup, whichever comes first. [1] keep the index short and put the details in topic files. [3]

if a search needs to read dozens of files, give it to a [subagent](https://dusk.bot/guides/claude-code-subagents). its tool results stay in its own window. your conversation gets a summary. [1]

see also: [claude code prompt is too long](https://dusk.bot/guides/claude-code-prompt-is-too-long)

## why did claude code edit a file without asking?

**auto mode can let an edit go ahead without asking you.** a classifier reviews most actions in the background and blocks those it considers risky. [1]

in current versions, interactive terminal and vs code sessions start in auto on every plan unless your settings say otherwise. [1] the change arrived across v2.1.283 and v2.1.284.

vila-lab’s **dive into claude code** is an independent analysis of v2.1.88. [5] it predates that change to the starting mode. [1]

for a file claude must leave alone, use [permission rules](https://dusk.bot/guides/claude-code-permissions) or a `PreToolUse` hook that blocks the edit. a sentence in `CLAUDE.md` gives the model guidance. claude code enforces the restriction you put in settings. [3] [4]

## questions

### does switching git branches start a new claude code session?

no. claude sees the files on the new branch, but the conversation still contains your discussion of the old one. use separate git worktrees if you want to work on both branches in separate directories. [1]

### can a subagent read my whole conversation?

a fork starts with a copy of your conversation so far. a regular subagent starts with fresh context. it gets its own system prompt and whatever details the main agent passes along. it loads each skill in its `skills:` field in full. [4]

by default, a regular subagent also gets your `CLAUDE.md` files and git status. the built-in explore and plan agents start with neither. a subagent with `omitClaudeMd: true` skips user, project and local `CLAUDE.md` files. [4]

### why can’t i find a connected mcp tool in the context window?

claude code loads tool names and server instructions first. by default, it waits until it needs a tool to load the full description of its inputs. [4]

at the claude code prompt, see which servers have connected. [4]

```
/mcp
```

then see how many tokens each loaded tool takes up. [4]

```
/context all
```

### can claude code undo everything a tool does?

no. a checkpoint can restore files claude edited. it can’t reverse a deployment or a change to a remote database. restoring also skips files with symbolic links or hard links. [1]

for a file edit, press Esc twice at an empty terminal prompt to open rewind. choose a point before the edit. checkpoints remain available when you resume the conversation. [1]

## sources

1. [how claude code works](https://code.claude.com/docs/en/how-claude-code-works), checked 29 december 2026
2. [claude code data usage and local and cloud execution](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
3. [claude code configuration files and local storage](https://code.claude.com/docs/en/claude-directory), checked 29 december 2026
4. [how claude code extensions load and use context](https://code.claude.com/docs/en/features-overview), checked 29 december 2026
5. [vila-lab’s independent analysis of claude code v2.1.88](https://github.com/VILA-Lab/Dive-into-Claude-Code), checked 29 december 2026

## read next

- [**what does /btw do in claude code?** ask a question while claude keeps working.](https://dusk.bot/guides/claude-code-btw)
- [**claude code --dangerously-skip-permissions: what it does, and safer ways** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**how do i use claude code plan mode?** leave without approving the plan.](https://dusk.bot/guides/claude-code-plan-mode)
- [**which claude code rules can stop an edit?** a deny rule can stop a direct edit.](https://dusk.bot/guides/claude-code-rules)
- [**what does the claude code sandbox block?** a read-only file can still give away a key.](https://dusk.bot/guides/claude-code-sandbox)
- [**which claude code settings file should i edit?** trace a setting back to its file.](https://dusk.bot/guides/claude-code-settings)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
