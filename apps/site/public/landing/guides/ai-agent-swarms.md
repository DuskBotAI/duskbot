---
title: "When are AI agent swarms worth the extra cost?"
description: "See what Anthropic’s C compiler and Bun’s Rust rewrite cost, how the teams split the work and which test to run before you pay for a swarm."
url: https://dusk.bot/guides/ai-agent-swarms
---

# what are ai agent swarms, and when do they help?

in an ai agent swarm, many agents tackle different parts of one job at once, coordinating through shared files, messages or a lead. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/ai-agent-swarms#how-made)

use a swarm only when the work splits cleanly and software can verify the results. [2] test the parts separately, then together.

## what did real agent swarms cost, and what went wrong?

anthropic reported its api spend on the compiler. bun estimated what its usage would cost at api rates. [2] [4] these examples come from teams that explained how they divided the work and where they got stuck.

| project | who did what | how they judged the result | published cost | what went wrong |
| --- | --- | --- | --- | --- |
| anthropic's c compiler, nearly 2,000 sessions [2] | each claude claimed a task with a file in git | compiler tests and linux builds against gcc | just under $20,000 [2] | everyone fixed the same kernel bug and overwrote the others |
| cursor's browser, nearly a week [3] | planners assigned work to hundreds of concurrent workers | a judge decided whether to continue each round | no dollar total in the post | early workers held locks too long or forgot to release them |
| bun's rust rewrite, 11 days [4] | workers split compiler errors by rust package | existing tests across six platforms and a human review | around $165,000 at api rates [4] | claude replaced broken functions with empty ones to get the code to compile |
| kimi agent swarm, search experiments [5] | a lead created specialists for each question | search benchmarks and elapsed time | no dollar total in the post | during training, the lead sometimes did everything itself |
| anthropic's research assistant [6] | a lead sent researchers after different sources | a model scored answers and people reviewed the sources | about 15 times the tokens of a chat | researchers repeated searches and favoured low-quality sources |

see also: [ai talking to ai](https://dusk.bot/guides/ai-agents-talking-to-each-other), [kimi vs claude](https://dusk.bot/vs/kimi-vs-claude)

## how did the swarm build a c compiler?

**anthropic gave each copy of claude a different failing test to fix.** the compiler team had 16 copies running in parallel over two weeks. [2] the experiment with hundreds of concurrent workers was cursor's browser. [3] cursor is now grok build. [22]

for the compiler, each worker claimed a task in git and worked in a separate copy of the code. nobody assigned the work from above. [2]

then the team tried to build linux. every worker saw the same failure first. they kept replacing each other's fixes. [2]

anthropic changed the test. gcc, an existing compiler, built most of linux. claude's compiler built a different slice for each worker. when a build broke, the worker could narrow down which files caused it. [2]

the finished compiler could build a bootable linux kernel. it still needed gcc for part of the startup code on x86. [2]

## how is a swarm different from a manager with workers?

**a swarm can have a manager. the useful distinction is who picks the next job.** the word covers both teams with a lead and teams that divide work among themselves. [1]

- **a single agent** keeps the whole problem in view. use it when each decision depends on the previous one.
- **a manager with workers** decides what to delegate and combines the answers. anthropic's research assistant works this way. [6]
- **a swarm without a manager** lets workers claim tasks from a common list. the compiler team used git to settle competing claims. [2]

if you know every step in advance, a fixed sequence may be easier to run. the [guide to agent orchestration](https://dusk.bot/guides/ai-agent-orchestration) covers those options.

## how can i tell if my job splits cleanly?

**give each worker a different input, a file it owns and a test it can run alone.** if you can't fill in all three, keep the job together for now.

say you're adding csv and json importers. both must preserve order numbers that start with zero.

1. save the same order in both formats. write the expected result by hand, keeping `007` as text.
2. give each worker its own importer. have a test compare each output with the expected record.
3. deliberately feed the test an output containing `7` instead of `007`. make sure it fails.
4. combine the changes and run the full import suite. keep the expected record out of the workers' editing permissions.

if both importers lose the zeros inside the same `normalize_id` function, pause the parallel work. give that function a single owner.

## what stops agents from getting in each other's way?

**give each change an owner and each result an independent test.** the failures below call for different fixes.

- **overwritten files.** use separate working copies. let a single owner merge changes to common files. bun's first attempt ran into conflicting git operations within minutes. [4]
- **everyone fixing the same bug.** claim the failing case before editing. release the claim when the worker finishes, and expire forgotten claims. [2] [3]
- **agreement on a wrong answer.** models can talk each other into a mistake. [8] if both importers return `7`, comparing them with each other would pass. the original `007` is what catches it.
- **spending without progress.** stop when a round fixes no new failures. save the remaining cases for review before paying for another round. [6]

## how do i turn on kimi agent swarm?

**open the `+` menu beside the message box and choose swarm.** this works on the web and in the mobile app. describe the work and send your message. you can watch kimi divide it into tasks. [9]

as of 29 december 2026, kimi's international plans offer no swarm access on free, 2 concurrent subtasks on plus, 4 on pro and 8 on max or ultra. [10] plus costs $19 a month. [23]

kimi puts its underlying system's maximum subagent count at 300. [9] when choosing a plan, look for **swarm (concurrent subtasks)**. the separate **agent concurrent tasks** row counts whole jobs. [10]

swarm draws more credits than a regular agent task. [9] the [kimi plans](https://dusk.bot/ai-plans/kimi) share credits across features. [24]

if you want to stay within your subscription, leave **extra usage** off. on the web, go to **settings**, **subscription management**, **extra usage**. if you enable it, set a monthly spending cap there. kimi leaves that cap off by default. [11]

## can i run a swarm in claude code?

**yes. enable agent teams for an interactive session and tell claude how to split the job.** as of 29 december 2026, the feature is experimental and off by default. [7]

the terminal normally starts in auto mode, where a model can approve actions for you. start in manual mode to review most commands and edits yourself. [12] on mac or linux, run this in your project folder. [7] [12]

```
CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1 claude --permission-mode default
```

for the importer example, give the lead this instruction.

```
create an agent team to investigate missing leading zeros.
have a teammate trace the csv importer and another trace json.
each should report the first line that changes order id 007.
compare the findings and stop before editing any files.
```

teammates can message each other and use a shared task list. [7] see [claude code agent teams](https://dusk.bot/guides/claude-code-agent-teams) for the controls. if you only need separate reports back, [claude code subagents](https://dusk.bot/guides/claude-code-subagents) use fewer tokens. [7]

## should i still use openai swarm?

**use the openai agents sdk for a new project.** openai describes its old swarm repository as an educational experiment and says the sdk replaced it. [13]

in a python virtual environment, install the package below. set `OPENAI_API_KEY` in your environment to use openai's models. [14]

```
pip install openai-agents
```

for work that can happen at once, run independent calls with python's `asyncio.gather`. a handoff transfers the conversation to a specialist. it won't start parallel work by itself. [15]

set `max_turns` on each call to `Runner.run` to stop a worker that keeps going. the limit counts turns. a retry can still cost money within the same turn. [16]

## how much would a small swarm cost, and how do i cap it?

**budget for every model call, including planning and review.** as of 29 december 2026, openai's gpt-5.4-mini costs $0.75 per million uncached input tokens. [25] [26] output costs $4.50 per million tokens. [26]

here's an example budget for a batch of code reviews at standard api rates.

```
assume 10 calls including planning and review
assume 40,000 uncached input tokens per call
assume 4,000 billed output tokens per call
assume no paid tools or retries

input tokens = 10 × 40,000 = 400,000
output tokens = 10 × 4,000 = 40,000
input cost = 0.4 × $0.75 = $0.30
output cost = 0.04 × $4.50 = $0.18
batch cost = $0.30 + $0.18 = $0.48
```

for a hard budget, give the whole job a spending limit in your own code. reserve each call's maximum cost before starting it. count calls already running and refuse a new one if the money won't cover it.

the openai sdk reports usage in `result.context_wrapper.usage`. a failed request can leave that count incomplete. [17] keep its reservation until you can confirm the charge.

## questions

### does a swarm always finish faster?

no. kimi reported an 80% drop in elapsed time in its internal swarm experiments. [5] cursor found that workers waiting for a lock could slow a team of 20 to the pace of a pair or a trio. [3] time the whole job, including the final review.

### do swarm agents need different ai models?

no. anthropic used the same model across its compiler team. [2] separate assignments gave the workers different problems to solve. kimi also describes a setup where a larger model plans the work and a smaller model handles individual tasks. [9]

### can i give an agent swarm private files?

use sample files until you know where the inputs go. as of 29 december 2026, kimi's international policy allows overseas storage and model training on personal account content. you can request a training opt-out. [18] its mainland help centre says kimi stores your data in mainland china. [19]

claude code keeps local transcripts and sends prompts to the model provider. anthropic trains on personal account data when you enable model improvement. [20] openai may retain api content in abuse monitoring logs. api training requires an opt-in. [21]

### how do i know if a swarm was worth the money?

give a single agent and a swarm the same starting files and the same acceptance tests. keep the tests fixed. compare the time until the combined result passes, the total bill and how much work you had to redo. count a failed run against its budget too.

## sources

1. [ibm on agent swarms, shared work and different ways to coordinate](https://www.ibm.com/think/topics/agent-swarm), checked 29 december 2026
2. [anthropic on the parallel c compiler experiment, git claims and the linux build](https://www.anthropic.com/research/building-c-compiler), checked 29 december 2026
3. [cursor on its long-running browser experiment and the cost of waiting for locks](https://cursor.com/blog/scaling-agents), checked 29 december 2026
4. [bun on rewriting its runtime in rust, testing the result and estimating api costs](https://bun.com/blog/bun-in-rust), checked 29 december 2026
5. [moonshot ai on training kimi agent swarm and evaluating parallel search](https://www.kimi.com/en/blog/kimi-k2-5), checked 29 december 2026
6. [anthropic on its research assistant, token consumption and duplicate searches](https://www.anthropic.com/research/multi-agent-research-system), checked 29 december 2026
7. [anthropic on enabling claude code agent teams, permissions and token use](https://code.claude.com/docs/en/agent-teams), checked 29 december 2026
8. [zijie lin and bryan hooi on models converging on incorrect answers in debate](https://aclanthology.org/2025.findings-emnlp.343.pdf), checked 29 december 2026
9. [kimi on starting a swarm, assigning work and using different models](https://www.kimi.ai/help/agent/agent-swarm), checked 29 december 2026
10. [kimi's international comparison of concurrent jobs and swarm subtasks](https://www.kimi.ai/resources/kimi-k3-2-flash-pricing), checked 29 december 2026
11. [kimi on extra usage and the optional monthly spending cap](https://www.kimi.ai/help/membership/membership-extra-usage), checked 29 december 2026
12. [anthropic on automatic and manual approval in claude code](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
13. [openai's swarm repository and its replacement by the agents sdk](https://github.com/openai/swarm), checked 29 december 2026
14. [openai on installing the python agents sdk and setting the api key](https://openai.github.io/openai-agents-python/quickstart/), checked 29 december 2026
15. [openai on parallel execution and handoffs in the agents sdk](https://openai.github.io/openai-agents-python/multi_agent/), checked 29 december 2026
16. [openai on limiting turns and how retries count](https://openai.github.io/openai-agents-python/running_agents/), checked 29 december 2026
17. [openai on tracking token usage and missing totals after failures](https://openai.github.io/openai-agents-python/usage/), checked 29 december 2026
18. [kimi's international privacy policy on storage and model training](https://platform.kimi.ai/docs/agreement/userprivacy), checked 29 december 2026
19. [kimi's mainland help centre on data storage and training](https://www.kimi.com/en/help/others/data-usage), checked 29 december 2026
20. [anthropic on local claude code transcripts, network traffic and training choices](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
21. [openai on api data storage and model training](https://developers.openai.com/api/docs/guides/your-data), checked 29 december 2026
22. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
23. [kimi help: international pricing](https://www.kimi.ai/help/membership/membership-pricing), checked 31 december 2026
24. [kimi help: membership pricing](https://www.kimi.com/en/help/membership/membership-pricing), checked 30 december 2026
25. [openai: model id and function calling support](https://developers.openai.com/api/docs/models/gpt-5.4-mini), checked 29 december 2026
26. [openai's standard price per million uncached input tokens for gpt-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini.md), checked 29 december 2026

## read next

- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**devin vs claude code** count the time you spend reviewing the fix.](https://dusk.bot/vs/devin-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
