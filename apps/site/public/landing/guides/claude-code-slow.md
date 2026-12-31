---
title: "Claude Code slow? Fix long waits and terminal lag"
description: "Find out why Claude Code takes so long to reply, flickers as you type or stalls on a command. Try the fix for each before paying for fast mode."
url: https://dusk.bot/guides/claude-code-slow
---

# why is claude code so slow?

if claude code is slow to reply, check service status first, then try lower effort for a simple task. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-slow#how-made)

if only one long chat slows down, run `/context` there to see what’s filling it. [3] fast mode costs extra even when you have usage left on your plan. [2]

## where does claude code slow down?

start with the last thing you can see on screen. if typing feels normal until you send a message, skip the display fixes.

type slash commands inside claude code. run commands starting with `claude` in your shell.

| what you see | possible cause | what to try first |
| --- | --- | --- |
| slow replies only at certain hours [1] | a service incident | look for an incident at `status.claude.com` while the slowdown is happening |
| a long wait before the first word on a simple question [2] [5] | the model spends time thinking | run `/effort status` to see the current level |
| one long chat keeps stopping to summarize [3] [4] | a file or tool result keeps filling the context window | open `/context` and look at the `Messages` row |
| a slow start in one project [4] [6] | a plugin, hook or mcp server may be involved | compare startup in the same folder using safe mode |
| typing lags and cpu use climbs [4] | claude code may be processing a large project | restart between tasks and compare cpu use |
| the screen flickers as you type [3] | how the terminal draws the conversation | try `/tui fullscreen` |
| a critical memory warning [4] | the session’s heap has grown past 2.5 gb | restart with `claude --continue` |
| slow searches or missing matches in wsl [4] | wsl reads files across the windows and linux filesystems | narrow the search to one folder or file type |
| one command appears stuck [4] | the operation may have frozen | press Ctrl+C if you want to interrupt it |
| a countdown says `Waiting for API response` [1] | claude code has stopped receiving data | let the countdown run. inspect your connection if it keeps coming back |

## why is claude code slow at certain times of day?

**look for an active incident at `status.claude.com` before changing your settings.** [1]

the hour alone won’t tell you what went wrong. if there’s no matching incident, ask the same short question in a fresh chat. keep the model and effort level the same.

pick a question that needs no project files. for example, ask what a git branch does in one sentence.

if only the old chat drags, look at its context. if both chats show a retry countdown, go straight to the connection steps below. [3] [1]

## how do i get a quicker first reply?

**lower effort for routine work.** claude spends less time thinking, which can hurt the quality of an answer to a harder question. [2]

at the claude code prompt, find out which level you’re using. [5]

```
/effort status
```

open the effort slider in the same chat. [5]

```
/effort
```

choose `low` if your model offers it. on v2.1.257 or later, press s to try that level for this session alone. [5] pressing Enter saves the level as your default. typing `/effort low` does too. [5]

to [change models](https://dusk.bot/guides/claude-code-change-model), open the model picker inside claude code. [5]

```
/model
```

highlight a model and use Left or Right to adjust its effort. the available levels depend on the model. [5]

if your choice seems to have no effect, look for `CLAUDE_CODE_EFFORT_LEVEL` in your environment. it takes priority over the slider and the launch flag. [5]

## why does claude code get slower in a long conversation?

**a large file or command result can fill the context window again right after a summary.** claude code calls this `Autocompact is thrashing` when it happens repeatedly. [4]

at the claude code prompt, expand the breakdown so you can see individual items even in fullscreen. [3]

```
/context all
```

- **`Messages` takes the most space.** ask claude to read the failing function or a range of lines. avoid bringing the entire build log back into the chat. [4]
- **the rows above `Messages` take more space even in a fresh chat.** look through the suggestions for tools and memory. trim what loads at startup. [3] [4]

if you still need the earlier discussion, [compact the conversation](https://dusk.bot/guides/claude-code-compact). save any exact wording you need before asking for a summary. tell claude what to keep at its prompt. [3]

```
/compact keep the failing test name and the last edit. leave out the build log.
```

if the next step needs the whole log, give that read to a subagent. it gets a separate context window. [4]

see also: [why chatgpt is slow](https://dusk.bot/guides/why-is-chatgpt-so-slow)

## why does claude code take so long to start?

**compare startup in the same project using safe mode.** this helps narrow the problem to a plugin, mcp server or hook. [4]

keep the comparison to opening the prompt. if you depend on hooks to guard project changes, return to your normal session before editing anything.

start claude code from your shell in the project folder.

```
claude --safe-mode
```

if startup improves, investigate those additions one at a time. back in your normal session, run the setup diagnostic. review the proposed fixes before confirming any changes. [3] [4]

```
/doctor
```

then look at your [mcp servers](https://dusk.bot/guides/claude-code-mcp-servers) from the claude code prompt. look for a failed connection or a server waiting for sign-in. [4] [6]

```
/mcp
```

if a server needs more than 30 seconds to start, you can give it 60 seconds. launch claude code from bash or zsh with the timeout in milliseconds. [6]

```
MCP_TIMEOUT=60000 claude
```

that gives the server longer to connect. it won’t make the server start sooner.

## what helps when typing, scrolling or searches feel slow?

**for flicker as you type, switch to fullscreen.** run this inside claude code. it relaunches the terminal interface with a different renderer. [3]

```
/tui fullscreen
```

if you prefer your terminal’s own scrollback, type `/tui default` to switch back. v2.1.327 added `/tui classic` as another way back. [3] [4]

**high cpu use.** on a large project, consider adding generated build folders to `.gitignore`. if cpu use stays high, compare it with the safe mode session above. [4]

**high memory use.** claude code warns when the session’s heap passes 2.5 gb. [4] [restart claude code](https://dusk.bot/guides/restart-claude-code) from your shell to pick up the conversation in a fresh process. [4]

```
claude --continue
```

**slow searches in wsl.** if your project lives under `/mnt/c/`, try keeping a working copy under `/home/` on the linux filesystem. [4] before moving anything, narrow the search. ask claude to find `refreshToken` in `src/auth/` instead of searching every file.

see also: [claude code tui](https://dusk.bot/guides/claude-code-tui)

## what should i do when claude code stops responding?

**let a retry countdown run. if a command freezes, press Ctrl+C to try to interrupt it.** [1] [4]

`Waiting for API response` usually appears after 20 seconds without data. the request can still succeed. [1] before v2.1.185, the banner appeared after 10 seconds. [1]

on v2.1.309 or later, claude code waits 45 seconds without data before showing the banner in three cases. [1]

- `ANTHROPIC_BASE_URL` points to a host other than the anthropic api.
- you’re in a claude apps gateway session.
- you use claude platform on aws with `ANTHROPIC_AWS_BASE_URL` set.

if the banner returns on every attempt, investigate your connection or proxy. if you also see `Retrying without streaming`, ask whoever runs the gateway to pass the response body and headers through unchanged. [1]

what you type next depends on how much of the reply arrived.

- **`No response from API`.** your original message is still in the conversation. once the turn ends, ask again at the claude code prompt. [1]

```
try again
```

- **`The response above may be incomplete`.** sending the original request again could run a tool twice. review what finished, then ask claude to carry on at its prompt. [1]

```
continue
```

if the terminal ignores Ctrl+C, close it and reopen it. from the same project folder, run this in your shell to pick up the session. [4]

```
claude --resume
```

## questions

### is claude code fast mode worth paying for?

consider it for live debugging when you’re waiting on the model’s replies. on pro, max, ultra, team and enterprise, [fast mode](https://dusk.bot/guides/claude-code-fast-mode) spends usage credits even with plan usage left. [2]

the first time you turn it on, anthropic bills the conversation so far as a cache write at the higher rate. [2] fast mode and standard speed keep separate caches. each later switch, including turning fast mode off, bills part or all of the conversation again. [2]

on pro, max and ultra, look under `Settings > Usage > Usage credits` on `claude.ai`. the total includes fast mode without a separate breakdown. team and enterprise need an owner to enable it under `Organization settings > Claude Code`. [2]

if you want to pay for the faster replies, open the switch inside claude code. press Space to toggle it and Enter to confirm. [2]

```
/fast
```

### why does fast mode say it’s on when replies are still slow?

on the anthropic api, including subscriptions, selecting opus 5.6 gives you standard speed even when `/fast` shows `ON`. [2] a gray `↯` means you’ve hit the fast mode rate limit. claude code uses standard speed and pricing until the cooldown ends. [2]

### why does claude code say there aren’t enough messages to compact?

one large paste can fill the context window before you have enough conversation to summarize. [4] start a fresh chat with the relevant lines. for a failing build, begin with the first error and the file it names.

### how do i find out why the same command keeps hanging?

turn on debug logging before the next attempt. by default, running `/debug` partway through a session starts recording from that point forward. [3]

at the claude code prompt, describe where the pause happens. [3]

```
/debug the session stops responding when the test command finishes
```

if the problem happens before you reach the prompt, start claude code with logging on from your shell. [3]

```
claude --debug
```

## sources

1. [claude code errors, retry messages and connection problems](https://code.claude.com/docs/en/errors), checked 29 december 2026
2. [fast mode costs, supported models and response speed](https://code.claude.com/docs/en/fast-mode), checked 29 december 2026
3. [claude code commands and terminal controls](https://code.claude.com/docs/en/commands), checked 29 december 2026
4. [claude code performance, freezes and slow searches](https://code.claude.com/docs/en/troubleshooting), checked 29 december 2026
5. [choosing a model and changing effort levels](https://code.claude.com/docs/en/model-config), checked 29 december 2026
6. [mcp server connections and startup timeouts](https://code.claude.com/docs/en/mcp), checked 29 december 2026

## read next

- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**what's the best terminal for claude code?** start a new line without sending the prompt.](https://dusk.bot/guides/best-terminal-for-claude-code)
- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**how do i get a claude code buddy?** one buddy per account. pick it in each app.](https://dusk.bot/guides/claude-code-buddy)
- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i start a new line in claude code without sending?** start a new line without sending the prompt.](https://dusk.bot/guides/claude-code-new-line)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
