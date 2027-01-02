---
title: "How to start, watch and limit Codex subagents"
description: "Start Codex subagents from chat, paste a custom reviewer into your project and see why a cap on open threads won't limit total token use."
url: https://dusk.bot/guides/codex-subagents
---

# how to use codex subagents

codex subagents are enabled by default in current releases. [1] ask codex to use parallel subagents to trace a bug and find missing tests. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-subagents#how-made)

save custom agents as standalone toml files in `~/.codex/agents/` or `.codex/agents/` with `name`, `description` and `developer_instructions`. [1] type `/subagents` in the terminal to watch each thread. [1] parallel runs use more tokens. [1] `agents.max_concurrent_threads_per_session` limits how many subagent threads can stay open at once. [3] don't treat it as a token budget.

## should i save a personal or project agent?

| what to choose | personal agent | project agent |
| --- | --- | --- |
| scope [1] | reuse the same reviewer across your projects | keep the review instructions specific to one repository |
| agent folder [1] | `~/.codex/agents/` | `.codex/agents/` |

## do i need to turn on subagents in codex?

**no. you can start with a built-in agent and a chat message.** [1]

a subagent takes a specific job and works in a separate conversation called a thread. codex brings the findings back to your main chat. the built-in `explorer` can trace code, while `worker` handles fixes. [1]

openai lists subagents and custom agents for plus, pro, business, enterprise and education accounts, and for api key sessions. [4]

on plus and pro, eligible requests can automatically spend existing credits if you keep using codex after your included allowance runs out. [4]

if a direct request goes nowhere, look for `agents.enabled` in your [codex configuration](https://dusk.bot/guides/codex-config-toml). it defaults to `true`. setting it to `false` switches off the multi-agent tools. [1]

## how do i cap open threads per session?

**in `config.toml` set `max_concurrent_threads_per_session` under `[agents]`.** [1]

the cap counts subagent threads open at the same time. the main chat doesn't count. [3]

put this example in `.codex/config.toml` for a trusted project. [1] [3] to set your default across projects, use `~/.codex/config.toml` instead. [2] if you already have an `[agents]` section, add the setting there. [1]

```
[agents]
max_concurrent_threads_per_session = 6
```

say you already have a thread tracing the save button and another reading the tests. here's how much room remains.

```
6 allowed subagent threads
- 2 open subagent threads
= 4 slots left
```

six is an example. if you leave the cap unset, codex chooses the default. openai doesn't publish the number. [1] only open subagent threads count. [3] closing a completed thread leaves room for another, so the cap doesn't limit total token use across the session.

## how do i request subagents in chat, agents.md or a skill?

**give each subagent a question it can answer independently.** [1]

parallel edits can conflict. start with an investigation where everyone can read the same code without changing it. [1]

**“do not edit files” is only an instruction.** subagents inherit the main session's sandbox and approval settings. [1] for a read-only investigation, open `/permissions` in the main terminal session and select **read only** before delegating. [2] in the desktop app or editor extension, choose the permission mode below the message box first. [1]

if you disable approvals and the sandbox in the main session, subagents also run commands without either safeguard. [1] [8]

for example, paste this into a local codex chat when a settings dialog won't save.

```
use parallel subagents to investigate why settings won't save.
have one trace the save button through to the code that writes the settings.
have another find tests that cover a failed save.
do not edit files. wait for both reports.
summarize the likely failure points and missing tests, with file references.
```

for recurring reviews, add the instruction below to the project's [AGENTS.md file](https://dusk.bot/guides/codex-agents-md) or to a [codex skill](https://dusk.bot/guides/codex-skills), a reusable set of instructions for a task. [1]

```
when reviewing changes to settings, use parallel subagents to trace the save path and look for missing tests. wait for the findings and cite the relevant files before suggesting edits.
```

in the terminal, use `/init` to create a starting project instructions file. use `/skills` to select an existing skill for your next request. [2]

## when can ultra delegate without asking me?

**on chatgpt web, ultra can start subagents without a separate request.** [1]

you need an eligible account and a supported model. [1] chatgpt can split independent work when that would meaningfully improve speed or quality. at other intelligence levels, ask directly. [1]

in local codex, ultra is for complex work you can split across subagents. [5] local codex still starts them when you ask directly or when applicable `AGENTS.md` or skill instructions request them. [1] higher reasoning effort also takes longer and uses more tokens. [5]

- **terminal:** type `/model` and choose a model. open **more reasoning…** to see its supported options. [5]
- **desktop:** if your model supports ultra but the slider doesn't show it, open **settings > configuration** and turn on **ultra in model picker slider**. [5]

if you're using gpt-6 luna, its highest reasoning level is max. switching the slider setting won't add ultra. [5]

## what goes in a custom codex agent file?

**save a recurring review job as a standalone toml file.** [1]

codex skips project-local configuration in untrusted projects. [3] if you don't trust the repository, save a personal reviewer under `~/.codex/agents/` instead. [1]

for a project reviewer, paste this into `.codex/agents/reviewer.toml` in a trusted repository. the example contains all the required fields. [1]

```
name = "reviewer"
description = "find missing tests for changes to settings."
developer_instructions = """
trace what happens when a save fails.
compare what the user sees with what the tests cover.
for each gap, cite the file and function involved.
describe a test that would catch the failure.
do not edit files.
"""
```

codex uses the `name` field to identify the agent, even if the filename differs. [1] ask for it by name in chat.

```
use the reviewer subagent on the settings changes in this branch. return the most important missing test first.
```

a custom agent file can't override the main session's sandbox or approval settings. [1]

## how do i watch a subagent or switch to its thread?

**in the codex terminal, type `/subagents` and press enter.** select a thread from the picker to inspect its progress or continue its work. [2]

if an approval request appears while you're reading another thread, look at the thread label. press `o` to open the requesting thread before deciding. [1]

elsewhere, the controls depend on where you started the job.

- **desktop app:** open the subagent's activity in the main chat to read its thread. [1]
- **editor extension:** expand the background-agent panel above the message box when available. you can inspect a thread or stop all active subagents. [1]
- **chatgpt web:** open **subagents > active** or **subagents > done**. both lists are read-only. select a completed job to inspect its result. [1]

in local codex, ask directly to redirect a running subagent, stop it or close completed threads. [1]

```
stop the test review. let the save investigation finish, then close the completed threads.
```

## why do subagents use more of my codex limit?

**a short final answer can hide a lot of reading.** each subagent does its own model and tool work. [1]

tokens are the small units of information a model reads and writes. files, chat history and tool results count alongside the reply. [4] a reviewer can read the code behind the save button and its tests, then return a single sentence.

subagent workflows use more tokens than comparable single-agent runs. openai doesn't publish a per-subagent figure. [1] the model, reasoning effort, tools and amount of material all affect how much allowance a job uses. [4]

to stretch your allowance, skip a subagent if its work overlaps with another's. if the save investigation already covers the tests, you can drop the separate review.

openai recommends giving the agent only relevant files and asking for the output length you need. [4] for the reviewer, ask for the three most important gaps in test coverage, one line each. returning a summary keeps the main chat focused. the tokens the subagent spent reading the code and tests still count. [1] [4]

use `/status` during a terminal session to see your remaining limits. [9] for a wider view of [codex usage](https://dusk.bot/guides/codex-usage), enter `/usage weekly` while signed in with chatgpt. [2] **settings > usage** shows your [next reset time](https://dusk.bot/guides/codex-usage-reset). [9]

see also: [claude code subagents](https://dusk.bot/guides/claude-code-subagents), [claude code agent teams](https://dusk.bot/guides/claude-code-agent-teams)

## questions

### does agents.max_threads still work in codex?

yes. codex still accepts `agents.max_threads` as the older name for `agents.max_concurrent_threads_per_session` in existing configurations. use the longer name for a new setup. [1]

### can a codex subagent use a different model?

yes. if luna is available in your client, add `model = "gpt-6-luna"` and `model_reasoning_effort = "high"` on separate lines in the agent file. [1] setting `model` alone preserves the previously chosen effort. set both if the new model doesn't support that effort. [1]

codex resolves each setting from your request, then from `agents.default_subagent_model` and `agents.default_subagent_reasoning_effort`, then from the main agent. [1] if the request or defaults select a model and neither sets effort, that model's default effort applies. the custom file overrides each field it sets. [1]

to put claude or another maker's model beside codex, we make dusk bot, a desktop app where each bot keeps its own ai and permissions. in a [group chat](https://dusk.bot/docs/group-chats) bots hand work to each other. [7]

they're separate from codex subagents, and work done through codex still uses your plan. set each one to **Ask for approval** before it touches your code. [6]

### why does my custom explorer run instead of the built-in one?

a custom agent with the same name takes precedence over the built-in agent. change the `name` field to something distinct if you want to keep using the original `explorer` too. [1]

### does a local review with subagents count as github code review usage?

no. local reviews count toward your general codex usage limits. the separate code review category applies when codex runs the review through github, including automatic pull request reviews. [4]

## sources

1. [openai on codex subagents and custom agent files](https://learn.chatgpt.com/docs/agent-configuration/subagents.md), checked 28 december 2026
2. [openai on codex terminal commands and thread controls](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
3. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
4. [openai on codex usage and feature availability](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
5. [openai on codex models and ultra reasoning](https://learn.chatgpt.com/docs/models), checked 29 december 2026
6. [dusk bot docs: what a bot may do on your computer](https://dusk.bot/docs/computer)
7. [dusk bot docs: group chats](https://dusk.bot/docs/group-chats)
8. [codex help: agent approvals security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
9. [openai help: 11369540 using codex with your chatgpt plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 28 december 2026

## read next

- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**what does claude code's ultracode switch do?** one workflow or a whole session.](https://dusk.bot/guides/claude-code-ultracode)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
