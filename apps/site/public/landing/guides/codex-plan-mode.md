---
title: "How to use Codex plan mode before editing code"
description: "Start with /plan, get a migration plan with risks and a rollback step, and decide when to let Codex implement it in a fresh chat."
url: https://dusk.bot/guides/codex-plan-mode
---

# how to use plan mode in codex

open codex in your terminal, type `/plan` in the chat and press enter. [7] add your request on the same line to start planning right away. [7]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-plan-mode#how-made)

codex can investigate, ask questions and propose an approach before editing. [3] `/plan` is unavailable while codex is working. [7] wait for it to finish or type a message and press **enter** to steer it. [1]

## which plan mode action do i need in the terminal?

| action | when it's available | example input | next step |
| --- | --- | --- | --- |
| enter plan mode [1] | when the chat is idle | `/plan` | press enter, then describe the change you want |
| start planning immediately [1] [2] | when the chat is idle and you know the task | `/plan Propose a migration plan for this service` | review the approach and ask about any missing risks |
| implement with fresh context [1] | when codex offers to implement the finished plan | **yes, clear context and implement** | codex starts a fresh chat with the complete plan |

see also: [claude code plan mode](https://dusk.bot/guides/claude-code-plan-mode)

## where do i type /plan?

**start codex first. the slash command goes in its chat.** [1]

if you need the terminal version, [install the codex cli](https://dusk.bot/guides/install-codex-cli) first. open your project's top folder in the terminal and start an interactive session. [2]

```
codex
```

at the chat prompt, type the following and press enter. [7]

```
/plan
```

you can also press **shift + tab** to toggle plan mode. [3]

in [vs code](https://dusk.bot/guides/codex-vs-code), select the codex icon. if it's missing, open the command palette and run **Codex: Open Codex Sidebar**. [5] type `/plan` in the extension chat and press enter. [1]

the chatgpt desktop app also accepts `/plan` in the message box. [2]

see also: [claude code ultraplan](https://dusk.bot/guides/claude-code-ultraplan)

## what does plan mode put on hold?

**codex proposes the work before it starts implementing it.** [7]

it can still gather context and ask questions. [3] for a migration, that might mean tracing how a request moves through the service or asking which behavior needs to stay the same.

openai's instructions for `/plan` don't promise that it blocks every command. [1] the sandbox controls which files codex can access. the approval policy controls when it asks before running a command. [3]

the default **auto** preset lets codex edit files and run commands inside your workspace without asking. it asks before going beyond that boundary. [8]

if you want to review edits first, open `/permissions` and choose **read only**. [1] use `/status` to see your approval policy and which folders codex can write to. [7]

## what if codex is already working?

**`/plan` can't pause a run. the command becomes available again when the current run finishes.** [7]

if codex is heading in the wrong direction, send a plain message and press **enter**. that adds instructions to the work already underway. [1]

```
hold off on further edits. tell me what you've changed so far and which files you'd touch next.
```

press **tab** to queue a follow-up message for the next turn, the next round of work in the chat. [1]

once codex finishes, use `/diff` to inspect the changes so far. it includes new files that git hasn't started tracking yet. [7] then type `/plan` for the remaining work. [7]

## how do i ask for a migration plan with risks and a rollback?

**give codex one behavior that must survive the migration.**

in openai's bug example, a settings screen shows **saved**, but the **enable alerts** switch resets after a refresh. [2]

for this migration example, imagine moving that screen from javascript to typescript. the saved preference must survive a refresh.

paste this request into an idle terminal chat. you can include pasted material or attach an image alongside the inline prompt. [1]

```
/plan propose a migration of the settings screen from javascript to typescript.

keep the public api unchanged. don't edit files yet.
trace how the screen saves and loads the enable alerts setting.

for each migration step, list the files you'd change and why.
name the main risk and a test that would catch it.
show how to verify that a saved preference survives a refresh.
include a rollback step if the saved value is wrong.
flag anything you can't verify and ask me about missing decisions.
```

a rollback is how you'd undo a change if it fails. ask for it alongside the files involved in each stage. [2]

if you know where the settings screen lives, type `@` to find the file and insert its path. the editor extension already includes your open files as context. [2]

## what should i look for before codex implements the plan?

**read the rollback step as if the test had already failed.**

imagine the screen says **saved**, but the alerts switch flips back after a refresh. [2] read the proposal with that failure in mind.

- **scope.** can you tell which files change in each step? ask why any unrelated files need edits.
- **compatibility.** does the plan explain how the existing public api will keep working?
- **verification.** does the proposed test save a preference and reload the screen? ask it to cover switching alerts both on and off.
- **rollback.** can you tell which change to undo and how to confirm the old behavior is back?

if the plan leaves a gap, ask for a revision before accepting it. [2]

```
revise the plan for the case where save succeeds but the preference disappears after a refresh. identify the test that catches it, the change to undo and how to verify recovery.
```

for another look at the risks, open a separate side chat with this request. [1]

```
/side Check whether this plan has an obvious risk
```

## when should i clear context and implement?

**start fresh when the plan makes sense without the conversation above it.**

context is the information codex has from the conversation. keep working in the same chat if you're still settling decisions or need the reasoning behind them. [3]

if you agreed halfway through the chat to preserve the public api, look for that constraint in the finished plan. ask codex to add it before you switch chats. openai says the complete plan transfers. it doesn't say which other messages carry over. [1]

before implementation, commit your current work or stash it, which temporarily puts unfinished changes aside. that gives you a clean comparison when you review the edits. [2]

choose **yes, clear context and implement** to begin in a fresh chat with the plan. [7] if codex can't transfer it, the current chat stays open. [1]

if you only need more room in the existing conversation, use `/compact` to summarize earlier messages while keeping key details. [1]

## how do i compare the edits with the plan?

**ask for the test results and read the changed files yourself.** [3]

after implementation, ask codex to repeat the save and refresh steps. have it report which tests it ran and what happened. [2]

run `/review` to look for behavior changes and missing tests. follow with `/diff` to compare the actual edits with the file list in your plan. [1]

if every migration in the project needs the same compatibility tests, put those instructions in [your project's agents.md file](https://dusk.bot/guides/codex-agents-md). codex reads it automatically, so you can leave those recurring rules out of the next prompt. [3]

## questions

### does codex /plan work in chatgpt on the web?

no. chatgpt on the web has its own `/` menu. codex slash commands, cli commands and flags don't apply there. [1] use `/plan` in the codex terminal chat, the editor extension or the chatgpt desktop app. [1] [2]

### can codex help me plan if i don't know the requirements yet?

yes. enter `/plan` and ask codex to interview you about the outcome, constraints and how you'll know the work is done. [4]

in the codex cli and the editor extension, `/goal` starts goal mode. the goal you worked out with codex becomes the first prompt and defines when the work is done. [4]

on supported models in the chatgpt desktop app, `/goal` turns on persistent mode, which can use substantially more tokens on some tasks. [4]

### can i change the reasoning effort for plan mode?

yes. the [codex configuration file](https://dusk.bot/guides/codex-config-toml) accepts `plan_mode_reasoning_effort` for a reasoning level your model supports. [6] leave it unset to use the built-in plan mode preset. openai's configuration reference doesn't name the exact default level. [6]

### how do i save a copy of the plan before implementation?

in the cli, press **ctrl + o** while the plan is still the latest completed response to copy it to your clipboard. [1] in scrollback mode, `/copy` lets you choose the whole response, a code block or a quote from that latest response. [1] in fullscreen mode, select a block in the transcript. [1]

to save the entire conversation, enter `/export` and choose **save to file**. codex exports the chat as markdown. [1]

## sources

1. [openai developer commands for codex](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
2. [openai on prompting codex and planning migrations](https://learn.chatgpt.com/docs/prompting), checked 29 december 2026
3. [openai best practices for planning and reviewing code](https://learn.chatgpt.com/guides/best-practices), checked 29 december 2026
4. [openai on planning and defining a goal](https://learn.chatgpt.com/docs/long-running-work), checked 29 december 2026
5. [openai codex editor extension guide](https://learn.chatgpt.com/docs/codex/ide), checked 29 december 2026
6. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
7. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
8. [codex help: agent approvals security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026

## read next

- [**claude.md vs agents.md** one set of rules, no symlink needed.](https://dusk.bot/guides/claude-md-vs-agents-md)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)
- [**should i use codex or opencode with chatgpt plus?** switching tools won't reset your limit.](https://dusk.bot/ai-plans/codex-vs-opencode)
- [**codex vs chatgpt** codex keeps its own chat history.](https://dusk.bot/vs/codex-vs-chatgpt)
- [**how to run codex cloud with your laptop closed** let the tests run while your laptop sleeps.](https://dusk.bot/guides/codex-cloud)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
