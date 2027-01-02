---
title: "Claude Code token cost per day and how to cut it"
description: "See what Anthropic says Claude Code costs per day, how a short prompt adds thousands of tokens and which commands to use first."
url: https://dusk.bot/guides/reduce-claude-code-token-usage
---

# how can i cut my claude code token cost?

claude code, anthropic's coding agent, averages about $13 per developer per active day in enterprise deployments. [1] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/reduce-claude-code-token-usage#how-made)

to spend less, start fresh between unrelated tasks and use sonnet for small edits. [1] type `/usage` in claude code to see your session's token counts and estimated cost. [1] on pro, max and ultra, that estimate isn't a charge on your bill. [1]

## which changes cut claude code costs the most?

anthropic singles out long conversations and leaving opus on by default as common causes of high api bills. [1] we'd tackle those first. the remaining fixes are in the order we'd try them in a long chat.

clearing a chat cancels any active goal, so let it finish first. [5] type these commands at the claude code prompt. they're from the docs, read 28 december 2026. [2]

| claude code | cost or command | what it means for you |
| --- | --- | --- |
| average active day [1] | about $13 per developer per active day in enterprise deployments | 90% of users stay below $30 per active day in those deployments |
| average month [1] | $150 to $250 per developer per month in enterprise deployments | model choice and project size affect the total. use a small pilot to set your team's budget |
| your session [1] | `/usage` | see tokens and a local cost estimate by model. subscribers can also see plan limits |
| what claude sees now [2] [3] | `/context` | see how much space the chat, project instructions and tools take up |
| unrelated task [1] [2] | `/clear` | start a new chat so you stop sending files and logs from the last task |
| small edit on opus [1] | `/model` | pick sonnet to pay less per token |
| long chat, same task [1] [3] | `/compact` | a summary costs tokens now and shortens later requests |
| simple task, high effort [1] | `/effort` | lower effort for routine work. the api bills thinking as output |
| long project instructions [1] [2] | `/memory` | open `CLAUDE.md` and move rarely used instructions into a skill |
| unused connections [1] [6] | `/mcp` | turn off unused servers to skip their tool names and instructions |

see also: [claude pro tokens](https://dusk.bot/guides/how-many-tokens-claude-pro), [claude code fast mode](https://dusk.bot/guides/claude-code-fast-mode), [claude code /insights](https://dusk.bot/guides/claude-code-insights)

## why does claude code use so many tokens?

claude code sends your conversation and earlier tool results with every request. one question can take several requests as claude opens files and runs tests. [1] [4]

in anthropic's example, a 45-token prompt leads to 8,100 tokens of file contents and test output alone. [3]

```
files      2,400 + 1,100 + 1,800 + 1,600 = 6,900 tokens
with tests 6,900 + 1,200 = 8,100 tokens
per prompt token  8,100 / 45 = 180 tokens
```

that ratio tells you how much text the tools added. the cost depends on how much of that text claude can reuse at the lower cache rate on later requests. [7]

if you know which test failed, give claude its name and file path. ask for the failed assertion and the lines around it. keeping a whole test log out of the chat can save more tokens than trimming your question. [1]

## how do i check my claude code token usage?

type `/usage` and look under **session** for the running total. [1] the number beside the spinner only estimates output for the current turn. it leaves out all the files and logs claude read. [1]

```
/usage
```

under **usage by model**, find the highest dollar estimate. a big **cache read** count can be a good sign. claude reused those tokens at a lower rate. **cache write** counts input saved for reuse. [1] [7]

on claude code v2.1.251 or later, **prompt cache (main)** shows how often the main chat missed the cache. a rebuild after a summary is normal. if you see repeated misses, look for model switches or long breaks between prompts. [1] [7]

on pro, max, ultra, team and enterprise, press `d` for the past day or `w` for the past week. the breakdown covers sessions on this computer. each recommendation shows the share of usage it applies to. several can cover the same request, so don't add the percentages to predict savings. [1]

```
/context
```

use this view to find out what claude can see right now. after a summary, the context window can shrink while the session total keeps climbing. [1] [3]

## should i clear the chat or keep a summary?

start fresh if you could explain the next job without referring to the last one. once your goal is done, clearing the chat resets the session counter at no token cost. [1] [5]

```
/clear
```

claude code keeps the old chat in a local transcript. to pick it up again, open the session list. [10]

```
/resume
```

claude code summarizes long chats automatically as the window fills. if you're still working on the same bug, say what to keep before that happens. [3]

```
/compact focus on the auth bug fix
```

claude code reads the conversation to write that summary. if you're about to take a long break, compact while the cache is warm. once the cache expires, the summary request has to process the old text at the uncached rate. [1] [7]

## when should i switch from opus to sonnet?

pick sonnet before starting a small edit you can describe precisely. sonnet costs less per token than opus. keep opus for complex changes that take several steps. [1]

```
/model
```

if you connect directly to the anthropic api, the picker shows [prices for each model](https://dusk.bot/guides/claude-api-pricing). [8] each model has a separate cache. switch late in a long chat and the next request reads the entire history at the uncached rate. [7]

```
/effort
```

a lower effort level can cut the tokens claude spends thinking through a routine edit. leave it higher if you're still tracking down the cause of a bug. [1]

on older models, set effort before a long chat. changing it midway makes the next request read the whole history at the uncached rate. [7] recent models usually keep the cache. [7]

in the terminal, press `s` to use a model or effort level for this session alone. the effort slider supports this shortcut from claude code v2.1.257. pressing enter on a model or a low effort level saves that choice for future sessions. [2] [8]

see also: [claude code ultrathink](https://dusk.bot/guides/claude-code-ultrathink)

## why does a new chat already have tokens in it?

claude code loads project instructions, memory and tool names before you type. in fullscreen mode, expand the context view to see individual files. [3]

```
/context all
```

under **memory files**, look for a long [project instruction file](https://dusk.bot/guides/claude-code-memory). [11] keep rules that apply to every change. move release steps into a skill so claude reads them only when you use that skill. [1] [2]

```
/memory
```

summarizing the chat won't shrink that file. claude code reads the root `CLAUDE.md` again after compaction. [11]

```
/mcp
```

[claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers) connect claude to other tools. with tool search on, claude loads names and server instructions up front. claude fetches full tool definitions as needed. that's why we'd trim a long instruction file first. switching a server off preserves its settings. [1] [6]

## questions

### is the dollar amount in claude code what i'll pay?

no. claude code estimates the session cost locally using list prices or rates your organization set. [1] for direct api billing, see **cost** in the claude console. on pro, max or ultra, look under **settings** then **usage** for any paid credits you spent beyond your [plan limits](https://dusk.bot/ai-plans/claude-limits). [1]

### does claude code still have a cost command?

yes. `/cost` opens the same screen as `/usage` in claude code. [2]

```
/cost
```

### why is claude code using tokens while i'm away?

a scheduled prompt can send the whole conversation again each time it runs. in the terminal, **loops** in the plan breakdown lists the schedules that used the most tokens. [1] for a loop on a fixed interval, ask claude to cancel it by name. pressing escape won't stop that kind of loop. [9]

### do agents save tokens in claude code?

a subagent can read a long log and return a short summary, but its requests still count toward your usage. [1] anthropic says claude code agent teams use about 7x more tokens when teammates run in plan mode compared with a standard session. [1] save [agent teams](https://dusk.bot/guides/claude-code-agent-teams) for work that needs separate investigations.

## sources

1. [anthropic on claude code costs, usage and plan limits](https://code.claude.com/docs/en/costs), checked 28 december 2026
2. [claude code commands](https://code.claude.com/docs/en/commands), checked 28 december 2026
3. [anthropic's example session and token counts](https://code.claude.com/docs/en/context-window), checked 28 december 2026
4. [how claude code reads files and runs tools](https://code.claude.com/docs/en/how-claude-code-works), checked 28 december 2026
5. [how clearing a conversation affects a claude code goal](https://code.claude.com/docs/en/goal), checked 28 december 2026
6. [claude code tool search and disabling mcp servers](https://code.claude.com/docs/en/mcp), checked 28 december 2026
7. [how claude code reuses cached input](https://code.claude.com/docs/en/prompt-caching), checked 28 december 2026
8. [choosing a claude model and effort level for one session](https://code.claude.com/docs/en/model-config), checked 28 december 2026
9. [anthropic on stopping scheduled prompts](https://code.claude.com/docs/en/scheduled-tasks), checked 28 december 2026
10. [claude code help: sessions](https://code.claude.com/docs/en/sessions), checked 28 december 2026
11. [claude code help: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much do claude team and enterprise cost?** what a seat buys and when usage costs extra.](https://dusk.bot/ai-plans/claude-team-and-enterprise)
- [**is claude max worth $100 a month?** daily coding can still fit on pro.](https://dusk.bot/ai-plans/is-claude-max-worth-it)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
