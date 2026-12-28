---
title: "How Claude Code ultracode works and what it costs"
description: "Use ultracode for one task or a whole Claude Code session. See how to switch it off, track the extra tokens and choose between ultrathink and ultracode."
url: https://dusk.bot/guides/claude-code-ultracode
---

# what does claude code's ultracode switch do?

in claude code, ultracode is a setting that makes claude plan a workflow for each substantial task. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-ultracode#how-made)

claude can split the job among subagents without raising the model's effort level. [2] for one task, leave the switch off and type `ultracode` in your prompt. with the switch on, each request uses more tokens and takes longer. [1]

## which claude code keyword or command do i need?

use the keyword for one job if you want a warning when a workflow gets large. the session switch hides that warning, even if claude expects to use over 1.5 million tokens. [1]

the switch also lifts the limit on how many subagents the `Agent` tool can run at once. in auto mode, the first workflow can start without asking you. [1]

from the docs, read 28 december 2026.

| what you want | what to type | what changes |
| --- | --- | --- |
| one workflow [1] | `ultracode` in your prompt | subagents work on this task only. your effort level stays the same |
| automatic workflows for this session [1] [2] | `/effort ultracode` in claude code | claude splits up substantial tasks at your current effort level. expect more tokens and longer waits |
| automatic workflows at `xhigh` [2] [3] | `claude --effort ultracode` in your terminal | starts a new session and requests extra-high reasoning effort |
| turn ultracode off [1] [2] | `/effort ultracode off` in claude code | claude stops planning workflows automatically. your effort level stays the same |
| see the cost [1] [4] | `/usage` in claude code | shows session tokens and estimated cost. workflows count toward your plan limits |
| deeper reasoning [2] | `ultrathink` in your prompt | asks claude to think harder for this turn only |
| ultrareview [5] | `/code-review ultra` in claude code | cloud reviewers look for bugs. you need a claude.ai sign-in. after any free runs, a review typically costs $5 to $25 in usage credits. `/ultrareview` is an alias |
| a plan before edits [6] [3] | `claude --permission-mode plan` in your terminal | starts plan mode, the replacement for `/ultraplan` |

see also: [claude code ultraplan](https://dusk.bot/guides/claude-code-ultraplan), [claude code subagents](https://dusk.bot/guides/claude-code-subagents)

## when should i use ultrathink vs ultracode?

use `ultrathink` to reason through one problem and `ultracode` to divide a job into independent parts. [2] [1]

say a refund comes back a cent short. use `ultrathink` to figure out why the rounding formula loses that cent. use `ultracode` to find every other place in the codebase that rounds refunds the same way.

in the terminal, `ultrathink` lights up in rainbow colors when it can raise that turn to `xhigh`. your next prompt goes back to the session's effort level. [2]

with `ultracode`, claude writes a script that runs subagents in parallel. the script can ask another agent to double-check each finding. only the final answer goes into your conversation. [1]

## how do i turn ultracode on and off?

turn on automatic workflows for this session at the claude code prompt. [2]

```
/effort ultracode
```

when you're back to routine edits, switch them off at the same prompt. [1]

```
/effort ultracode off
```

to request `xhigh` effort as well, start a new session from your terminal. [1]

```
claude --effort ultracode
```

if you started at `xhigh`, switching ultracode off leaves you there. to lower effort too, open the slider in claude code and pick a level. press `s` to keep that choice for this session only. [2]

```
/effort
```

## is ultracode a higher effort level than max?

no. `max` is the deepest reasoning level. ultracode has its own switch in the same menu. the slider controls how hard claude thinks. press `tab` to flip the workflow switch and `enter` to apply it. [2]

before claude code `2.1.284`, turning on ultracode forced `xhigh`, and picking another level switched it off. now the switch stays on when you lower effort. if the off command returns `invalid argument`, [update claude code](https://dusk.bot/guides/update-claude-code). [2] [1]

## how much does ultracode cost?

anthropic lists no fixed price or token multiplier for ultracode. each agent sends its own requests, and one prompt can start several workflows. [1] [4]

on a subscription, the extra tokens bring you closer to your [session or weekly limit](https://dusk.bot/ai-plans/claude-limits). with an api key, you pay [the model's token rates](https://dusk.bot/guides/claude-api-pricing). [1] [4]

to estimate the cost before handing over a whole repository, start with one directory. open usage before you send the prompt and again when the workflow finishes. [1] [4]

```
/usage
```

compare token totals under **session**. the dollar figure is a local estimate, not your bill. if you subscribe, the plan bars show how much of your allowance you've used. the breakdown shows how much of your recent usage came from subagents. [4]

to ask claude to use fewer agents, choose **small** under **dynamic workflow size** in the configuration menu. treat that as a preference. claude can still use more agents if the task calls for them. [1]

```
/config
```

## how do i stop a workflow that's already running?

open the workflow list and stop the run itself. the ultracode switch controls what happens on later prompts. [1]

```
/workflows
```

select the run and press `x` to stop it or `p` to pause. if you're looking at a particular agent, press `esc` to back out first. otherwise `x` stops only that agent. [1]

## what happened to ultrareview and ultraplan?

`/ultrareview` still works as an alias on eligible accounts. anthropic removed `/ultraplan`. [5] [6]

ultrareview needs a claude.ai sign-in. for a branch review, claude code uploads a copy of your repository to a cloud sandbox. to review the branch locally, use the ordinary review command. [5]

```
/code-review
```

the cloud review isn't part of your plan's included usage. pro, max and ultra accounts get three free runs in total. after that, each review typically costs $5 to $25 in usage credits.

a review you stop early still uses up a free run. look at the scope and the estimated charge before you confirm. reviewers reproduce bugs before reporting them. [5]

```
/code-review ultra
```

for a proposal you can read before work starts, launch claude code in plan mode from your terminal. [6] [3]

```
claude --permission-mode plan
```

## questions

### why can't i see the ultracode switch?

you need dynamic workflows and a model that supports `xhigh`. on pro, turn on **dynamic workflows** in the configuration menu. you can leave your effort level below `xhigh` once the switch appears. [1] [2]

### why does ultracode come back in a new session?

the off command lasts for one session. look for the `ultracode` key in your claude code settings. if it's `true`, change it to `false` to start future sessions with the switch off. [7]

### can i type ultracode without starting a workflow?

yes. with the session switch off, put the word between backticks. to keep typing it as ordinary text, turn off **ultracode keyword trigger** in the configuration menu. the keyword also has no effect in prompts passed with `-p` or sent by a scheduled task. [1]

## sources

1. [claude code dynamic workflows and ultracode](https://code.claude.com/docs/en/workflows), checked 28 december 2026
2. [claude code effort levels, ultracode and ultrathink](https://code.claude.com/docs/en/model-config), checked 28 december 2026
3. [claude code command line flags](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
4. [claude code costs and session usage](https://code.claude.com/docs/en/costs), checked 28 december 2026
5. [claude code ultrareview requirements and billing](https://code.claude.com/docs/en/ultrareview), checked 28 december 2026
6. [claude code commands and the replacement for ultraplan](https://code.claude.com/docs/en/commands), checked 28 december 2026
7. [claude code settings for new sessions](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026

## read next

- [**when should i use claude code agent teams?** give each reviewer half the question.](https://dusk.bot/guides/claude-code-agent-teams)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**what are gemini's usage limits and when do they reset?** find your reset time before buying credits.](https://dusk.bot/ai-plans/gemini-limits)
- [**what are grok's usage limits?** your reset date is in the grok dashboard.](https://dusk.bot/ai-plans/grok-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
