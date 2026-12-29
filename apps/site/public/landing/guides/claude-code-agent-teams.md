---
title: "Claude Code agent teams: setup, costs and a review prompt"
description: "Set up Claude Code agent teams for one project. Trace a duplicate order, spot a blocked task and see when a teammate can start editing without your approval."
url: https://dusk.bot/guides/claude-code-agent-teams
---

# when should i use claude code agent teams?

use claude code agent teams when reviewers need to compare evidence as they work.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-agent-teams#how-made)

a lead session coordinates teammates who each have their own context and can share a task list. [2] for a single question, use a subagent. for unrelated jobs, start background sessions. [1] compared with a standard claude code session, agent teams use about 7x more tokens when teammates run in plan mode. [3]

## should i use an agent team, subagents or background sessions?

suppose a customer gets two order confirmations after clicking retry. start with the smallest setup that can tell you why. comparison as of 30 december 2026.

| what you need | what to use in claude code | what to watch for |
| --- | --- | --- |
| trace the retry from the browser to the order database [2] [3] | an agent team. ask the client and server reviewers to compare the identifiers they find | anthropic estimates about 7x the tokens of a standard claude code session when teammates run in plan mode |
| find the first failed request in a long checkout log [1] [3] | a subagent. ask it to return the relevant lines | the log stays out of your main chat, but the subagent still uses tokens |
| review checkout and fix an unrelated typo on the jobs page [4] | background sessions. open each conversation in agent view | all sessions share one subscription quota. ten at once use it roughly ten times as fast as one |
| change the retry logic and its error text in the same file [1] [2] | one regular session | teammates can overwrite each other's edits because they share a working copy |

see also: [oh my claude code](https://dusk.bot/guides/oh-my-claude-code)

## how do i enable claude code agent teams?

**to try teams in one project, use `.claude/settings.local.json` at the repository root.** [5] claude code agent teams are experimental and disabled by default. [2] once you turn them on, claude can start a team you didn't ask for when it names a subagent. [2]

if you already have an `env` block, add the key inside it without replacing your other settings. if you create the file by hand, add it to `.gitignore` to keep it out of commits. [5]

settings and commands from the docs, read 30 december 2026. [2] [6]

```
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  }
}
```

open your terminal in the project folder. start the lead in manual mode for the first review so claude asks before most edits. [6]

```
claude --permission-mode default
```

to turn teams off again, change the value to `"0"` and save. the next named subagent follows that setting without a restart, unless a higher priority rule overrides it. [2]

## what's a good first prompt for a small team?

**give the reviewers one point of disagreement to settle.** two confirmations could mean two orders, or one order and two emails. trace the order first.

```
create an agent team with two sonnet teammates, client and server.
review only. do not edit files, send requests or start more agents.

client, follow checkout from the first click through a timeout
and retry. tell server which identifier stays the same, if any.

server, trace the identifier used to prevent a second order.
show client where the server compares or saves it.

compare the two identifiers. cite a file and line for each step.
lead, report what could create a second order, what only repeats
the email, and what the code alone cannot prove.
```

point each reviewer to its starting file. if the timeout appears in a log, include the relevant lines in the assignment. teammates load the project's `CLAUDE.md` and their own instructions. they don't see your earlier conversation with the lead. [2]

**what would count as evidence?** suppose the server rejects a second request with the same order key. the client reviewer needs to show what happens to that key on a retry.

| what the client sends | what the server compares | what to ask next |
| --- | --- | --- |
| the original order key | the same key | do the two emails point to the same saved order? |
| a fresh order key | only the order key | could a second order pass this particular check? |
| no visible key | a key from another service | where does that service get the key? |

a code review can show a possible path to a duplicate. to find out what happened to a particular customer, compare the saved order records.

**what if the order key changes on retry?**

1. **first click** the browser sends key a. the order is saved.
2. **timeout** the receipt never reaches the browser. the buyer retries.
3. **second request** key b looks new to a server that only remembers key a.

example only. look for another duplicate check before concluding that a second order went through.

## why did a teammate edit files in manual mode?

**look at the lead's mode first.** in an interactive terminal, claude code 2.1.283 and later starts in auto mode when eligible. that lets claude run commands and edit files without stopping for you. [6]

in the default layout, a teammate can display manual and still follow a lead in auto mode. select the `main` row, press Enter and use ShiftTab to switch the lead to manual too. this also matters when the lead accepts edits automatically or skips permission checks. [2] [6]

new teammates normally inherit the lead's mode. if the lead skips permission checks, so do they. a lead in `dontAsk` starts teammates in manual instead. for split panes, the manual and `dontAsk` rules require version 2.1.317 or later. [2]

for a review, work in a copy you can discard. the words “no edits” in a prompt leave the session's permissions unchanged.

**who decides when a teammate can start?**

**claude code**

- teammate starts in plan mode
- mode stays unchanged
- plan passes automatically

**the lead**

- you switch a running teammate into plan mode in the same terminal
- the lead reviews that plan

**you**

- a tool needs your permission
- answer the prompt in the lead session

a plan can pass without anyone asking you. a message from another teammate cannot approve a tool for you. [2]

## how much does each extra teammate cost?

**anthropic's estimate of about 7x applies to the whole team when teammates run in plan mode.** the comparison is with one standard session. don't multiply it by the number of reviewers. [3]

each active teammate has its own context and keeps using tokens as it works. a short final answer can still cost a lot if every reviewer reads the same files. anthropic recommends sonnet for teammates and small, specific assignments. [3]

for the checkout review, give the browser logs to client and the database writes to server. they can exchange a field name and a file location. if the task ends at finding one line in a log, [use a subagent](https://dusk.bot/guides/claude-code-subagents). [1]

to see how close you are to your [claude usage limits](https://dusk.bot/ai-plans/claude-limits), enter this at the claude code prompt. [3]

```
/usage
```

the bars show how much of your plan you've used. look under **session** for the current conversation's token counts. claude code calculates **estimated cost** locally. use your billing statement for the actual charge. [3]

see also: [claude code token cost](https://dusk.bot/guides/reduce-claude-code-token-usage)

## how can i tell if claude started a team or subagents?

**look for both reviewer names in the team configuration.** read the `members` list in `~/.claude/teams/{team-name}/config.json` while the lead is running. replace `{team-name}` with `session-` followed by the first eight characters of the session id. read the file without editing it. [2]

the panel below the prompt shows both teammates and subagents. even a message between reviewers doesn't prove you have a team. named subagents with the `SendMessage` tool can talk to each other too. [2] [7]

on a team, reviewers with the task tools can claim work from a shared list. without those tools, teammates coordinate by message. if claude started subagents instead, ask it to create an agent team. [2]

## how do i finish a review if a teammate is stuck?

**press CtrlT in the default layout to see which task is blocking the next one.** a finished investigation can still show as incomplete. [2]

for example, server might be waiting on client even after client has found the retry key. select client with the arrow keys and press Enter to read the evidence. [2] if the assignment is complete, ask the lead to have client mark it done. otherwise send client the missing file path.

once you have the answer, send the lead a final request. [2]

```
save no files. put the two source locations and the open question
in your reply here. ask client and server to shut down.
```

a teammate can decline a shutdown request and explain why. it can also take time to finish a tool call. to stop a teammate directly in the default layout, select its row and press x. [2]

when the lead exits normally, claude code removes the team's configuration directory. the task list stays in `~/.claude/tasks/{team-name}/` after the session ends. [2]

## what if i want claude code to keep working in the background?

**use a background session to free up your terminal.** after the first message, move the conversation to the background from the claude code prompt. [4]

```
/bg
```

to see your background sessions or start an independent job, open agent view from your shell. [4]

```
claude agents
```

each new prompt in agent view starts another session. to reply to an existing one, select its row and press Space first. [4]

a conversation you move to the background keeps editing the same files. if you want a separate working copy, start a new session from agent view. in a regular git checkout, claude code normally gives that session its own worktree before it edits. [4]

## questions

### do i need tmux to run a claude code swarm?

no. claude code agent teams run in your current terminal by default. select a teammate with the arrow keys below the prompt and press Enter to read its conversation or send a message. [2] separate panes need tmux or iterm2 with the `it2` command line tool and the python api enabled.

you also need to set `teammateMode` to `"auto"` in `~/.claude/settings.json`. on windows, run claude code and tmux inside wsl. [2]

### can i use claude code agent teams with the agent sdk?

no. claude code needs an interactive session to start teammates. in the agent sdk or a noninteractive run with the `-p` flag, a named subagent stays a subagent even with teams enabled. [2]

### does plan mode make teammates wait for my approval?

no. when the lead starts a teammate in plan mode and you leave that teammate's mode unchanged, claude code automatically approves the plan. the teammate can then start work. separate requests for tool permissions go to the lead's session for you to answer. [2]

### will my teammates come back when i resume claude code?

no. if you exit and [resume the lead's conversation](https://dusk.bot/guides/restart-claude-code), teammates that ran inside the same terminal stay stopped. ask the lead to start replacements for any unfinished work. [2]

## sources

1. [anthropic on choosing how to run agents in parallel](https://code.claude.com/docs/en/agents), checked 30 december 2026
2. [anthropic on setting up and managing claude code agent teams](https://code.claude.com/docs/en/agent-teams), checked 28 december 2026
3. [anthropic on agent team token costs and usage estimates](https://code.claude.com/docs/en/costs), checked 28 december 2026
4. [anthropic on agent view and background sessions](https://code.claude.com/docs/en/agent-view), checked 28 december 2026
5. [anthropic on project and personal settings](https://code.claude.com/docs/en/settings), checked 30 december 2026
6. [anthropic on manual mode and edit approval](https://code.claude.com/docs/en/permission-modes), checked 30 december 2026
7. [anthropic on how named subagents send messages](https://code.claude.com/docs/en/sub-agents), checked 30 december 2026

## read next

- [**what does claude code's ultracode switch do?** one workflow or a whole session.](https://dusk.bot/guides/claude-code-ultracode)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**what are gemini's usage limits and when do they reset?** find your reset time before buying credits.](https://dusk.bot/ai-plans/gemini-limits)
- [**what are grok's usage limits?** your reset date is in the grok dashboard.](https://dusk.bot/ai-plans/grok-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
