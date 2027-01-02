---
title: "Claude Code agent teams vs subagents and background sessions"
description: "Choose between Claude Code agent teams, subagents and background sessions. See Anthropic's token estimate for plan mode and copy a small first prompt."
url: https://dusk.bot/guides/claude-code-agent-teams
---

# when should i use claude code agent teams?

claude code agent teams let a lead session split a job among teammates who can compare notes. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-agent-teams#how-made)

use a team when one teammate's findings could change what another investigates next. use subagents for side questions and background sessions for independent jobs you manage yourself. [1] compared with a standard claude code session, agent teams use about 7x more tokens when teammates run in plan mode. [3]

## should i use an agent team, subagents or background sessions?

| what you need | what to use in claude code | what to watch for |
| --- | --- | --- |
| reviewers who challenge each other's findings [2] [3] | an agent team. give each reviewer a different question and ask for one joint answer | anthropic estimates about 7x the tokens of a standard claude code session when teammates run in plan mode |
| the cause of a failure buried in a long log [1] [3] | a subagent. ask it to return the relevant lines | the log stays out of your main chat, but the subagent still uses tokens |
| unrelated jobs you can return to separately [4] | background sessions. open each conversation in agent view | all sessions share one subscription quota. ten at once use it roughly ten times as fast as one |
| several edits to the same file [1] [2] | one regular session | teammates can overwrite each other's edits because they share a working copy |

see also: [claude code game studios](https://dusk.bot/guides/claude-code-game-studios), [oh my claude code](https://dusk.bot/guides/oh-my-claude-code)

## how do i enable claude code agent teams?

to enable teams for yourself in one project, add the setting below to `.claude/settings.local.json` at the repository root. [5] claude code agent teams are experimental and disabled by default. [2] once you turn them on, claude can start a team you didn't ask for when it names a subagent. [2]

if you already have an `env` block, add the key inside it without replacing your other settings. if you create the file by hand, add it to `.gitignore` to keep it out of commits. [5]

settings and commands from the docs, read 28 december 2026. [2] [6]

```
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  }
}
```

start an interactive claude code session in the project folder. use manual mode for the first review so claude asks before most edits. [6] every new teammate starts in the lead's permission mode. if the lead skips permission checks, its teammates skip them too. [2]

```
claude --permission-mode default
```

to turn teams off again, change the value to `"0"` and save. the next time claude names a subagent, the change applies without a restart. [2]

## what's a good first prompt for a small team?

give each reviewer a reason to talk to the other. a server can reject repeated order ids and still accept a duplicate order if the browser sends a fresh id. here's our example prompt for the lead.

```
create an agent team with only two sonnet teammates.
no edits or extra agents

- client traces which id, if any, survives a checkout retry
- server traces which id, if any, blocks a duplicate order

have them compare ids once and cite the file and line for each.
report whether a retry can create two orders or what evidence
is missing, then ask both teammates to shut down.
```

when you adapt the prompt, include the relevant file paths or error text in each assignment. teammates read the project's `CLAUDE.md` file and their own instructions. they don't see your earlier conversation with the lead. [2]

if you could remove the request to compare findings and get an equally useful answer, use subagents. [1]

## how much does each extra teammate cost?

anthropic gives no fixed token count per claude code teammate. its estimate compares a whole team in plan mode with a standard session. don't multiply that estimate by the number of reviewers. [3]

each active teammate has its own context and keeps using tokens as it works. a short final answer can still cost a lot if every reviewer reads the same files. anthropic recommends sonnet for teammates and small, specific assignments. [3]

to see how close you are to your [claude usage limits](https://dusk.bot/ai-plans/claude-limits), enter this at the claude code prompt. [3]

```
/usage
```

the bars show how much of your plan you've used. look under **session** for the current conversation's token counts. claude code calculates **estimated cost** locally. use your billing statement for the actual charge. [3]

see also: [codex subagents](https://dusk.bot/guides/codex-subagents)

## how can i tell if claude started a team or subagents?

look for your reviewers in the `members` list in `~/.claude/teams/{team-name}/config.json` while the lead is running. replace `{team-name}` with `session-` followed by the first eight characters of the session id. read the file without editing it. [2]

the panel below the prompt shows both teammates and subagents. even a message between reviewers doesn't prove you have a team. named subagents with the `SendMessage` tool can talk to each other too. [2] [7]

on a team, reviewers with the task tools can claim work from a shared list. without those tools, teammates coordinate by message. if claude started subagents instead, ask it to create an agent team. [2]

## what if i want claude code to keep working in the background?

you can free up your terminal without starting a team. after the first message, move the conversation to the background from the claude code prompt. [4]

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

1. [anthropic on choosing how to run agents in parallel](https://code.claude.com/docs/en/agents), checked 28 december 2026
2. [anthropic on setting up and managing claude code agent teams](https://code.claude.com/docs/en/agent-teams), checked 28 december 2026
3. [anthropic on agent team token costs and usage estimates](https://code.claude.com/docs/en/costs), checked 28 december 2026
4. [anthropic on agent view and background sessions](https://code.claude.com/docs/en/agent-view), checked 28 december 2026
5. [anthropic on project and personal settings](https://code.claude.com/docs/en/settings), checked 28 december 2026
6. [anthropic on manual mode and edit approval](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
7. [anthropic on how named subagents send messages](https://code.claude.com/docs/en/sub-agents), checked 28 december 2026

## read next

- [**how do i use claude code subagents?** a long search, a short answer.](https://dusk.bot/guides/claude-code-subagents)
- [**what does claude code's ultracode switch do?** one workflow or a whole session.](https://dusk.bot/guides/claude-code-ultracode)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**what are gemini's usage limits and when do they reset?** find your reset time before buying credits.](https://dusk.bot/ai-plans/gemini-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
