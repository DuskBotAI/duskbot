---
title: "Claude API pricing by model, December 2026"
description: "Compare Claude API prices per million tokens and four example bills. See why the same 10,000 invoices can cost 50 cents or $5 on Haiku 5.5."
url: https://dusk.bot/guides/claude-api-pricing
---

# claude api pricing by model

claude api pricing starts at $0.10 per million input tokens and $0.50 per million output tokens on haiku 5.5. [11]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-api-pricing#how-made)

claude opus 5.6 costs $4 per million input tokens and $20 per million output tokens. [12] only haiku 5.5 charges more for long prompts. above 100,000 input tokens, haiku charges five times its base rates for the whole prompt and reply. [1]

## how much does each claude model cost per million tokens?

on every claude model, one output token costs as much as five ordinary input tokens. [1] the cache read rate covers the part of an earlier prompt claude reuses. the batch api takes 50% off both input and output. [1]

prices are in us dollars for the claude api with global routing on 28 december 2026. mythos requires verification from anthropic. [1] [2]

| claude model | uncached input | output | cache read |
| --- | --- | --- | --- |
| **haiku 5.5** up to 100,000 input tokens [1] | $0.10 | $0.50 | $0.01 |
| **haiku 5.5** over 100,000 input tokens [1] | $0.50 | $2.50 | $0.05 |
| **sonnet 5.6** and 5.5 [1] | $2 | $10 | $0.10 |
| **opus 5.6** and 5.5 [1] | $4 | $20 | $0.20 |
| **fable 5.2** and mythos 5.2 [1] | $8 | $40 | $0.20 |
| haiku 4.5 [1] | $1 | $5 | $0.10 |
| sonnet 5 [1] | $2 | $10 | $0.20 |
| sonnet 4.6 [1] | $3 | $15 | $0.30 |
| opus 5, 4.8, 4.7 and 4.6 [1] | $5 | $25 | $0.50 |
| opus 4.5 (deprecated, retires january 22, 2027) [1] [3] | $5 | $25 | $0.50 |
| fable 5.1 and mythos 5.1 [1] | $10 | $50 | $0.25 |
| fable 5 and mythos 5 [1] | $10 | $50 | $1 |

see also: [opus 5 vs opus 4.8](https://dusk.bot/vs/claude-opus-5-vs-opus-4-8), [grok vs claude](https://dusk.bot/vs/grok-vs-claude), [claude api key](https://dusk.bot/guides/claude-api-key), [every anthropic model and its api price](https://dusk.bot/models/provider/anthropic)

## how many words are in 1,000 claude tokens?

about 555 words on the latest claude models. [2] a token can be a whole word, part of one or a single character. [4] the count varies by language and model. haiku 5.5 counts about 30% more tokens than haiku 4.5 for the same text. [11]

ask for a one-line summary of a report and you pay for the whole report as **input**. [5] **output** includes the reply and any tokens claude spends thinking. [6]

for a closer estimate, give anthropic's token counter your full prompt and model name. counting costs nothing. [5] after the call, look for `input_tokens` and `output_tokens` under `usage` in the response. [7]

## how much does a code review cost on claude opus?

one review on opus 5.6 costs **12 cents** at the token counts below. [1] we chose the counts for all four examples. each output total includes any thinking.

say the change and surrounding code take 20,000 tokens. the review takes 2,000. price the input and output separately, then add the charges. [12]

```
input    20,000 × $4 ÷ 1,000,000 = $0.08
output    2,000 × $20 ÷ 1,000,000 = $0.04
review   $0.08 + $0.04 = $0.12
1,000 reviews × $0.12 = $120
```

for a small bug fix, sonnet 5.6 costs half as much at those token counts. [13] save opus for a change that spans several parts of an app. [12] to estimate [the full cost of a coding agent](https://dusk.bot/guides/how-much-does-an-ai-agent-cost), count every call. each test failure you send back adds input tokens. [1]

## how much does the batch api save on 10,000 invoices?

the batch api cuts the cost from **$1 to 50 cents** on haiku 5.5 in our example. [1] each invoice gets its own request. assume 500 input tokens for the instructions and invoice text, then 100 output tokens for the vendor, dates and line items.

```
input    10,000 × 500 = 5,000,000 tokens
output   10,000 × 100 = 1,000,000 tokens
input    5,000,000 × $0.10 ÷ 1,000,000 = $0.50
output   1,000,000 × $0.50 ÷ 1,000,000 = $0.50
standard $0.50 + $0.50 = $1.00
batch    $1.00 × 50% = $0.50
```

a batch suits last month's invoices. it can take up to 24 hours, and unfinished requests expire. [8] use a regular request if someone's waiting for you to confirm a total.

## when does haiku 5.5 charge more for a long prompt?

at **100,001 input tokens**, haiku 5.5 raises the rate on every input and output token in that request. [1] both cache reads and writes count toward the threshold. the reply doesn't. [1]

sonnet 5.6, opus 5.6 and fable 5.2 keep their usual rates across the full million-token window. [1]

the batch api prices each request separately. [8] suppose you put 250 invoices in each prompt instead. keep the same total token counts as before. now every prompt crosses the threshold. [1]

```
prompts          10,000 ÷ 250 = 40
input per prompt    250 × 500 = 125,000 tokens
all input    5,000,000 × $0.50 ÷ 1,000,000 = $2.50
all output   1,000,000 × $2.50 ÷ 1,000,000 = $2.50
standard     $2.50 + $2.50 = $5.00
batch        $5.00 × 50% = $2.50
```

the same invoices cost **$5 in long, regular prompts** or **50 cents as separate requests in a batch**. keeping invoices separate saves more here than the batch discount does.

## when does prompt caching pay for itself on sonnet?

a five-minute cache pays for itself on the first read. an hour-long cache takes two reads. [1] each read restarts the clock. [9]

writing the prompt to the cache costs more up front. you pay 1.25 times the input rate for five minutes or twice the rate for an hour. [1]

suppose sonnet 5.6 answers ten separate questions about the same 20,000-token returns policy. cache the policy at the start of each prompt, before the customer's question. with one five-minute write and nine hits, the whole job costs **10 cents**. [9] [13]

```
policy without caching
10 × 20,000 × $2 ÷ 1,000,000 = $0.400

policy with caching
write   20,000 × $2 × 1.25 ÷ 1,000,000 = $0.050
reads   9 × 20,000 × $0.10 ÷ 1,000,000 = $0.018
policy  $0.050 + $0.018 = $0.068

questions and answers either way
10 × 100 input tokens × $2 ÷ 1,000,000 = $0.002
10 × 300 output tokens × $10 ÷ 1,000,000 = $0.030

without cache  $0.400 + $0.002 + $0.030 = $0.432
with cache     $0.068 + $0.002 + $0.030 = $0.10
```

even a different customer name before the policy can prevent a match. [9] you can combine caching with batches, but requests can run at the same time. don't budget for a hit on every repeat. [8]

## how much would fable 5.2 charge to compare three proposals?

the comparison costs **$1.24**, with $1.20 of that going to input. [14] say you want to find fees that one bidder includes and another lists as optional. the proposals and instructions take 150,000 input tokens. assume 1,000 output tokens for reasoning and a short list of differences.

```
input   150,000 × $8 ÷ 1,000,000 = $1.20
output    1,000 × $40 ÷ 1,000,000 = $0.04
total   $1.20 + $0.04 = $1.24
```

if all three bidders attached the same specifications, send one copy. shortening the reply can save at most four cents here. reserve fable for comparisons where opus still misses important differences at higher effort. [2]

## questions

### does claude pro include api credits?

no. only [claude max, ultra and team plans](https://dusk.bot/ai-plans/claude) include monthly api credits. new subscribers can claim them after seven days by linking a claude console organization. unused credits expire each cycle. [10] if you only want to chat, compare [a claude subscription with api billing](https://dusk.bot/guides/claude-subscription-vs-api) before buying credits.

### can i try the claude api for free?

anthropic offers no free tier or self-service trial. a new account comes without starter credits. you can buy credits in the claude console or claim them through an eligible plan. [1]

### why is my claude input token count so low?

with prompt caching, `input_tokens` only counts ordinary input. look in `usage` for `cache_creation_input_tokens` and `cache_read_input_tokens` too. all three count toward haiku 5.5's long-prompt threshold, but each has its own price. [9] [1]

### does claude charge extra for web searches?

yes. anthropic charges $10 per 1,000 searches on the claude api. a search that returns several results still counts once. the results also count as input tokens each time you send them back to claude. [1]

## sources

1. [anthropic's claude api prices, discounts and long prompt rates](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
2. [anthropic's model list and word counts](https://platform.claude.com/docs/en/models/overview), checked 28 december 2026
3. [anthropic's model status and retirement dates](https://platform.claude.com/docs/en/about-claude/model-deprecations), checked 28 december 2026
4. [how anthropic defines a token](https://platform.claude.com/docs/en/about-claude/glossary), checked 28 december 2026
5. [how to count input tokens before a request](https://platform.claude.com/docs/en/build-with-claude/token-counting), checked 28 december 2026
6. [how claude bills thinking tokens](https://platform.claude.com/docs/en/build-with-claude/context-windows), checked 28 december 2026
7. [claude messages api response and usage fields](https://platform.claude.com/docs/en/api/messages/create), checked 28 december 2026
8. [claude message batches, timing and cache hits](https://platform.claude.com/docs/en/build-with-claude/batch-processing), checked 28 december 2026
9. [how claude matches cached prompts and reports usage](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), checked 28 december 2026
10. [anthropic's eligibility rules for monthly api credits](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), checked 28 december 2026
11. [claude docs: claude haiku 5.5](https://platform.claude.com/docs/en/models/haiku-5-5/overview), checked 28 december 2026
12. [claude docs: claude opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/overview), checked 28 december 2026
13. [claude docs: claude sonnet 5.6](https://platform.claude.com/docs/en/models/sonnet-5-6/overview), checked 28 december 2026
14. [claude docs: claude fable 5.2](https://platform.claude.com/docs/en/models/fable-5-2/overview), checked 28 december 2026

## read next

- [**how many tokens do you get with claude pro?** a short reply can carry a long chat.](https://dusk.bot/guides/how-many-tokens-claude-pro)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how much do claude team and enterprise cost?** what a seat buys and when usage costs extra.](https://dusk.bot/ai-plans/claude-team-and-enterprise)
- [**how much does the deepseek api cost?** sunday evening can cost double in new york.](https://dusk.bot/ai-plans/deepseek)
- [**how much does kimi cost?** even on a yearly plan, credits reset monthly.](https://dusk.bot/ai-plans/kimi)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
