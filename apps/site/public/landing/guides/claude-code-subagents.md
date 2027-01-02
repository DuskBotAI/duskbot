---
title: "How to use, watch and stop Claude Code subagents"
description: "Find a running Claude Code subagent after the /agents wizard disappeared. See how to stop one, reopen a transcript and decide when to skip a subagent."
url: https://dusk.bot/guides/claude-code-subagents
---

# how do i use claude code subagents?

claude code subagents are helpers that work in their own context and report back to your chat. [1] use one when you need a short answer from a long search.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-subagents#how-made)

in the terminal, highlight a subagent below the prompt with the arrow keys. press Enter to read along or x to stop that subagent. [2]

## what replaced the /agents wizard in claude code?

look below the prompt for running subagents. only claude code v2.1.197 and earlier show the **running** and **library** tabs. [1] on newer versions, `/agents` tells you to ask claude to manage saved subagents or edit their files yourself. [3]

commands and shortcuts from the docs, read 28 december 2026. [2] [3]

| what you want | where to go | what to do |
| --- | --- | --- |
| watch a subagent [1] [2] | panel below the terminal prompt | select its row with ↑ or ↓ and press Enter to read the transcript |
| stop one subagent [1] [3] | `/tasks` in the same chat | highlight the running subagent and press x |
| reopen a finished subagent [1] | **done** rows in `/tasks` | press Enter on the subagent. its row stays for 30 seconds after it finishes, longer if you messaged it |
| edit a saved subagent [1] | its markdown file | look in `.claude/agents/` for this project or `~/.claude/agents/` for a personal one |
| see separate conversations [4] | `claude agents` in your shell | select a background session and press Space to see its latest reply or question |
| trace code across files [1] | the built-in `Explore` subagent | ask for a file and line number so the rest of the search stays out of your chat |
| make a small edit [1] | your main chat | skip the handoff when claude has already found the line to change |

see also: [claude code /fork](https://dusk.bot/guides/claude-code-fork)

## where can i see what a subagent is doing right now?

in the terminal, you can open a live transcript even while claude is answering. enter this at the claude code prompt to see the current session's background work. [3] [1]

```
/tasks
```

select the subagent and press Enter. while its transcript is open, your messages go to that subagent. to return to your original chat, select `main` and press Enter. [1] [2]

if CtrlT showed you a checklist, that's claude's to-do list. the `/tasks` view shows what's running. [7]

in the **vs code extension**, `/tasks` opens the agent map. click the subagent's row to read its activity. choose **stop agent** on the card to end that run. [5] [6]

## how do i stop one subagent without stopping the others?

highlight the running subagent below the terminal prompt and press x without opening it first. [2]

if you're reading that agent's transcript, x types a letter in the prompt. switch to `main` and highlight the subagent again. you can also stop it with x in the `/tasks` list. [9] [1]

at a permission prompt, Esc declines that action. the subagent can keep working. [1]

stopped the wrong one? claude code keeps the stopped row below the prompt for 30 seconds. [1] open the transcript while the row is there and send a message to resume the subagent. [1]

## why did my subagent disappear?

a successful subagent leaves the panel immediately. open the `/tasks` list and look below the running jobs for its **done** row. if you open the transcript before the job finishes, it stays open. [1]

already gone from the list? claude code v2.1.319 and later can reopen some older transcripts under **earlier in this session**. [1] if you land in a task's details, use the key marked **go back** to find that row. open it, select the subagent and press Enter. [1]

see also: [claude code game studios](https://dusk.bot/guides/claude-code-game-studios)

## how do i start a subagent without setting one up?

ask claude to use the built-in `Explore` subagent for a code search. [1] here's an example prompt.

```
use the Explore subagent to trace the csv export.
does it include all matching rows or only the current page?
show me the file and line that decide which rows go in.
```

when you ask in plain words, claude decides whether to hand off the job. look for the subagent's name beside a short description of the task in your chat. to pick one directly, type `@` at the terminal prompt and choose the subagent from the suggestions. [1]

see also: [claude code /advisor](https://dusk.bot/guides/claude-code-advisor)

## when is a subagent a waste?

if claude already has the right line in front of it, ask for the edit in the main chat. a fresh subagent may have to read the same files all over again. [1]

also ask how much of the search you'll need to see. if you ask for every match back, the results still fill your main chat. [1]

each subagent's requests count toward your [claude usage limits](https://dusk.bot/ai-plans/claude-limits). on pro, max, ultra, team and enterprise, enter this at the claude code prompt to see the subagents' share. [8]

```
/usage
```

look under **attribution**. claude code estimates the percentage from recent activity on this computer. the figure leaves out your other devices and the web chat. [8]

see also: [codex subagents](https://dusk.bot/guides/codex-subagents)

## how do i create a custom subagent now?

ask claude code to save the instructions you keep repeating as a custom subagent. choose `.claude/agents/` for this project or `~/.claude/agents/` for all your projects. [1]

to write the file yourself, put a yaml header at the top of a markdown file. between the two `---` lines, give the subagent a `name` and a `description` that tells claude when to call it. [1] write the instructions for doing the job below the header.

for a reviewer that should only read and search files, put `tools: Read, Grep, Glob` in the header. leaving out the `tools` field can give the reviewer shell access through bash, which can change files. [1]

## what does claude agents show?

each row in agent view represents a whole background session. open it from your shell when you want to see which conversation needs a reply. [4]

```
claude agents
```

to see a session's subagents, press Enter on its row. look below the prompt in that conversation for the agent panel. [4] [10]

deleting a session in agent view can discard uncommitted edits in the working copy claude created. [4] to stop the session and keep the work, select its row and press CtrlX once. press Esc to dismiss the prompt. a second CtrlX within two seconds requests deletion. [4]

agent view is a research preview. the shortcuts can change. [4]

## questions

### can a claude code subagent see my conversation?

a regular subagent gets a task description from claude and starts without your chat history. a forked subagent gets the conversation so far. choose a fork when the job depends on earlier decisions. [1]

### why does claude agents print a list and quit?

a count followed by saved subagent names means agent view is unavailable. [update claude code](https://dusk.bot/guides/update-claude-code) first. if the list still appears, look for the `disableAgentView` setting or the `CLAUDE_CODE_DISABLE_AGENT_VIEW` environment variable. [4]

### do i need agent teams to run subagents?

no. claude code includes subagents by default. [1] [claude code agent teams](https://dusk.bot/guides/claude-code-agent-teams) are experimental and disabled by default. [10] choose a team when you want teammates to coordinate the work themselves. teammates and subagents can appear in the same panel. [10]

## sources

1. [claude code subagents, transcripts and custom files](https://code.claude.com/docs/en/sub-agents.md), checked 28 december 2026
2. [claude code keyboard shortcuts for the agent panel](https://code.claude.com/docs/en/keybindings), checked 28 december 2026
3. [claude code commands and background tasks](https://code.claude.com/docs/en/commands), checked 28 december 2026
4. [claude code agent view and what deleting a session removes](https://code.claude.com/docs/en/agent-view), checked 28 december 2026
5. [claude code agent map in vs code](https://code.claude.com/docs/en/vs-code-guide), checked 28 december 2026
6. [claude code controls for stopping a subagent in vs code](https://code.claude.com/docs/en/vs-code-troubleshooting), checked 28 december 2026
7. [claude code task checklist and background work](https://code.claude.com/docs/en/interactive-mode), checked 28 december 2026
8. [anthropic on subagent usage and plan breakdowns](https://code.claude.com/docs/en/costs), checked 28 december 2026
9. [claude code release notes on typing in the active agent's prompt](https://code.claude.com/docs/en/changelog), checked 28 december 2026
10. [claude code help: agent teams](https://code.claude.com/docs/en/agent-teams), checked 28 december 2026

## read next

- [**what does claude code's ultracode switch do?** one workflow or a whole session.](https://dusk.bot/guides/claude-code-ultracode)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**what are gemini's usage limits and when do they reset?** find your reset time before buying credits.](https://dusk.bot/ai-plans/gemini-limits)
- [**what are grok's usage limits?** your reset date is in the grok dashboard.](https://dusk.bot/ai-plans/grok-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
