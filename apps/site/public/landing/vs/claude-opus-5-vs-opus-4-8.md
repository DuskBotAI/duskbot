---
title: "Claude Opus 5 vs Opus 4.8 | When to switch and what it costs"
description: "Opus 5 and 4.8 cost the same per token. See what changes in your prompts and bill, how long both stay available and why Opus 5.6 can cost less."
url: https://dusk.bot/vs/claude-opus-5-vs-opus-4-8
---

# claude opus 5 vs opus 4.8

pick claude opus 5 for tricky fixes that span several files. [1] keep claude opus 4.8 if your prompt already pulls the right fields from each document. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/claude-opus-5-vs-opus-4-8#how-made)

the claude api charges the same per token for both. [12] opus 5 can spend more tokens checking its work. [1] neither has a scheduled retirement date. [13] for new projects, choose the cheaper opus 5.6 if you can meet its data retention rules. [9]

## the short version

### pick claude opus 5 if

- you want a code review that catches subtle bugs without a long list of false alarms. [1]
- you need to trace a formula through several sheets in a workbook. [1]

### pick claude opus 4.8 if

- you want short answers to simple lookups and more detail on open questions. [2]
- you want to turn thinking off in the claude app. [7]

see also: [claude fable vs opus](https://dusk.bot/vs/claude-fable-vs-opus), [grok vs claude](https://dusk.bot/vs/grok-vs-claude)

## what changes on the claude api?

opus 5 turns thinking on by default even though the effort setting stays at `high`. [3] [10] the standard rates below apply across the full context window as of 28 december 2026. [12]

|  | Claude Opus 5 | Claude Opus 4.8 | Claude Opus 5.6 |
| --- | --- | --- | --- |
| when to pick it [1] [2] [9] | hard bugs and changes across files | precise instructions and fixed fields | new projects and long coding jobs |
| what can go wrong [1] [2] [6] | can add work you didn't ask for | can skip a useful tool or miss an implied step | rejects requests that force a tool call |
| what to change in your prompt [1] [2] [6] | cut repeated requests to double-check | say which rules apply to every item | say when to call each tool |
| if you omit `thinking` [3] | adaptive thinking is on | thinking is off | adaptive thinking is always on |
| suggested coding effort [10] | `high`, the default | `xhigh`, above the default of `high` | `medium`, the default |
| input per million tokens [14] [15] [9] | $5 | $5 | $4 |
| output per million tokens [14] [15] [9] | $25 | $25 | $20 |
| cache reads per million tokens [14] [15] [9] | $0.50 | $0.50 | $0.20 |
| shortest prompt you can cache [4] | 512 tokens | 1,024 tokens | 512 tokens |
| context window [14] [15] [9] | 1 million tokens | 1 million tokens | 1 million tokens |
| maximum output per standard request [14] [15] [9] | 128,000 tokens | 128,000 tokens | 128,000 tokens |
| maximum output with the batch beta [6] | 300,000 tokens | 300,000 tokens | no extension beyond 128,000 tokens |
| reliable knowledge through [14] [15] [9] | may 2026 | january 2026 | october 2026 |
| claude api availability [13] | legacy, still active, no retirement before july 24, 2027 | legacy, still active, no retirement before may 28, 2027 | current, no retirement before december 21, 2027 |
| claude api model id [14] [15] [9] | claude-opus-5 | claude-opus-4-8 | claude-opus-5-6 |

## where is opus 5 better than opus 4.8?

opus 5 is better at finishing a feature when the work spreads across a codebase. for a single edit, anthropic says the gap is smaller. [1]

on small jobs, opus 5 can bring in extra agents or make changes you never asked for. tell opus 5 which files it can change and where to stop. [1]

opus 4.8 sticks closer to the wording of your request, especially at lower effort. it can also reason from what you gave it when you'd prefer it to look something up. if the answer depends on fresh information, tell 4.8 when to search. [2]

in code review, both models can leave smaller bugs out of the report if you ask for serious issues only. ask for all the findings first if you'd like to judge severity yourself. [1] [2]

## why can opus 5 cost more if the price is the same?

the api charges for thinking even when the answer you see is short. [5] leave `thinking` out of a request and opus 4.8 skips it. opus 5 decides how much to think. [3] those tokens count towards `max_tokens`, so the same limit can cut the answer short. [5]

the bill can go the other way if you reuse the same opening instructions. opus 5 can cache as few as 512 tokens. opus 4.8 silently skips the cache below 1,024 tokens. [4] the next response shows how many tokens you reused in `cache_read_input_tokens`. [4]

compare the cost of a finished fix. include follow-up requests and the work of any extra agents. a cheap first reply loses its advantage if you have to send the job back.

## what should i change when moving from opus 4.8 to opus 5?

switch the model to `claude-opus-5` and keep your existing prompt as a starting point. [14] [1]

- keep the tests that tell you whether the fix works. cut blanket requests to double-check everything. opus 5 already reviews its own work. [1]
- start at `high` even if you used `xhigh` for coding on opus 4.8. opus 5 returns a 400 error if you turn thinking off at `xhigh` or `max`. [10]
- a thinking block can now come first. have your app look for the `text` blocks by type. [11]
- if replies get too long, give opus 5 a word limit. lowering effort can cut thinking without shortening the text you read. [1]

see also: [best claude model](https://dusk.bot/guides/best-claude-model), [claude opus 4.8: price and limits](https://dusk.bot/models/claude-opus-4-8), [what claude opus 5 costs](https://dusk.bot/models/claude-opus-5)

## how much cheaper is opus 5.6?

a million tokens read from the cache cost $0.20 on opus 5.6 and $0.50 on either older model. [12]

our example starts with 100,000 tokens already in the cache. each model reads those tokens, takes 10,000 fresh ones and produces 4,000 including thinking. [5] the last line shows how much extra output would use up the saving. [9]

```
opus 5 or opus 4.8
input   10,000 × $5 ÷ 1,000,000 = $0.05
cache  100,000 × $0.50 ÷ 1,000,000 = $0.05
output   4,000 × $25 ÷ 1,000,000 = $0.10
total   $0.05 + $0.05 + $0.10 = $0.20

opus 5.6
input   10,000 × $4 ÷ 1,000,000 = $0.04
cache  100,000 × $0.20 ÷ 1,000,000 = $0.02
output   4,000 × $20 ÷ 1,000,000 = $0.08
total   $0.04 + $0.02 + $0.08 = $0.14

saving  $0.20 - $0.14 = $0.06
extra output on opus 5.6 to break even
$0.06 ÷ $20 × 1,000,000 = 3,000 tokens
```

if you're filling the cache for the first time, include the [cost of writing to it](https://dusk.bot/guides/claude-api-pricing) too. [4]

## can i go straight from opus 4.8 to opus 5.6?

yes, you can skip opus 5. opus 5.6 requires 30 days of data retention unless your organisation qualifies for zero retention on that model. [6]

set the model to `claude-opus-5-6` and remove any request to disable thinking. [6] if your app forces a particular tool call, switch `tool_choice` to `auto` and tell claude when to use the tool. handle the case where it replies without calling one. [6]

keep longer batch jobs on opus 4.8 or 5 if you need more than 128,000 tokens in one reply. opus 5.6 rejects a higher limit even with the batch beta. [6]

## how we checked

we read anthropic's model references, prompting advice and migration guide on 28 december 2026. the bill uses standard claude api rates and the same invented token counts for each model. it leaves out cache writes, tool fees and batch discounts.

## questions

### when will anthropic retire opus 4.8 and opus 5?

anthropic hasn't set a retirement date for either model. both still work on the claude api, though legacy models no longer get updates. anthropic promises at least 60 days' notice before retirement. [13] amazon bedrock and the google-managed version of claude have their own schedules. [13]

### can i turn off thinking in the claude app?

yes on opus 4.8. opus 5 and 5.6 keep thinking on in the app. choose a lower effort level in the model menu to stretch your [claude usage limits](https://dusk.bot/ai-plans/claude-limits). [7]

### does choosing opus in claude code give me opus 5?

usually no. as of claude code v2.1.354, `opus` points to opus 5.6 on the anthropic api. [8] fast mode and organisation settings can change that. use the full model id to stay on a particular version, especially after you [update claude code](https://dusk.bot/guides/update-claude-code). [8]

## sources

1. [anthropic on prompting claude opus 5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5), checked 28 december 2026
2. [anthropic on prompting claude opus 4.8](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-4-8), checked 28 december 2026
3. [claude api thinking defaults and supported settings](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration), checked 28 december 2026
4. [claude prompt caching, minimum lengths and usage fields](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), checked 28 december 2026
5. [how thinking tokens count towards context and cost](https://platform.claude.com/docs/en/build-with-claude/context-windows), checked 28 december 2026
6. [anthropic's migration guide for claude opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide), checked 28 december 2026
7. [claude help on model choice, effort and thinking in the app](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings), checked 28 december 2026
8. [claude code model aliases and version history](https://code.claude.com/docs/en/model-config), checked 28 december 2026
9. [claude opus 5.6 model reference](https://platform.claude.com/docs/en/models/opus-5-6/overview), checked 28 december 2026
10. [anthropic's recommended effort levels by model](https://platform.claude.com/docs/en/build-with-claude/effort), checked 28 december 2026
11. [how to read claude api responses with thinking on](https://platform.claude.com/docs/en/build-with-claude/thinking), checked 28 december 2026
12. [claude docs: pricing](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
13. [claude docs: model deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations), checked 28 december 2026
14. [claude docs: claude opus 5](https://platform.claude.com/docs/en/models/opus-5/overview), checked 28 december 2026
15. [claude docs: claude opus 4.8](https://platform.claude.com/docs/en/models/opus-4-8/overview), checked 28 december 2026

## read next

- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**claude sonnet vs opus** what would a wrong answer cost you?](https://dusk.bot/vs/claude-sonnet-vs-opus)
- [**claude vs claude code** one account, shared limits, different access.](https://dusk.bot/vs/claude-vs-claude-code)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)
- [**deepseek vs claude for coding and chat** one bug fix, down to the last cache read.](https://dusk.bot/vs/deepseek-vs-claude)
- [**gpt-5.6 sol vs claude fable 5** one code review, four api bills.](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
