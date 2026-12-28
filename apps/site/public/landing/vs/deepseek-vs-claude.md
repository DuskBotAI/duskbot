---
title: "DeepSeek vs Claude for coding, chat and the cost of one fix"
description: "An example fix costs 11¢ off-peak on DeepSeek V4 Pro and 44¢ on Claude Sonnet 5.6. See when Claude costs less and which model Claude Code calls."
url: https://dusk.bot/vs/deepseek-vs-claude
---

# deepseek vs claude for coding and chat

pick deepseek for coding jobs you pay for by the token. pick claude if your plan covers the job in claude code or you need files from google drive. [4] [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/deepseek-vs-claude#how-made)

with five cache hits, our example fix costs 11¢ off-peak or 22¢ at peak on deepseek v4 pro. [1] claude sonnet 5.6 costs 44¢. [2] at peak, claude costs less if deepseek misses two reads and claude misses none. [1] [2]

## the short version

### pick deepseek if

- you can leave a batch of fixes until off-peak hours and use tests to spot a bad patch. [1]
- you want to download the model and run it on hardware you control. deepseek publishes the v4 pro weights under the mit licence. [15]

### pick claude if

- you want to send sonnet a screenshot of the bug alongside the code. [2]
- you keep coming back to the same brief. a claude project keeps the files and instructions together, even on the free plan. [16]

## how do deepseek and claude compare?

|  | DeepSeek | Claude |
| --- | --- | --- |
| when to pick it [1] [4] [5] | coding by the token, especially outside peak hours | coding within your plan or work across drive and slack |
| can i chat without paying? [17] [18] | yes, free to chat | yes, there is a free plan |
| where to code [13] [10] [4] | deepseek harness is in preview. cline also takes a deepseek key | claude code shares your paid plan's allowance with chat |
| api model for the example [1] [2] | v4 pro | sonnet 5.6 |
| example bug fix with five cache hits [1] [2] | 11¢ off-peak or 22¢ at peak | 44¢ including the first cache write |
| same fix if deepseek misses two of the five reads [1] [2] | 47.52¢ at peak with three hits | 44¢ with all five hits |
| can the model read a screenshot? [1] [2] | v4 pro can't. switch to v4.1 flash for images | yes, sonnet takes text and images together |
| ordinary input per million tokens [1] [2] | $0.66 off-peak, $1.32 peak | $2 |
| first cache write [1] [3] | ordinary input rate on a miss | 1.25 times the input rate for a five-minute write |
| cache reads per million tokens [1] [2] | $0.022 off-peak, $0.044 peak | $0.10 |
| output per million tokens [1] [2] | $1.98 off-peak, $3.96 peak | $10 |

## why does the same bug fix cost less on deepseek?

in our example, sonnet charges 25¢ to save the code for reuse. [2] that alone costs more than the whole fix on v4 pro, even at peak rates. [1]

suppose a csv export drops the last row. the job is to fix the export and add a test that catches the missing row. each request starts with the same files, followed by the latest test results.

we assume these counts for the whole job.

- 100,000 tokens of code on the first request
- five more reads of that code, all from cache
- 20,000 other input tokens, including the test results
- 10,000 tokens of billable model output

deepseek bills the first read as ordinary input. [1] on the [claude api](https://dusk.bot/guides/claude-api-pricing), we use the five-minute cache and assume each follow-up arrives before it expires. [3]

```
amounts in millions of tokens
first read   100,000 ÷ 1,000,000 = 0.10
other input  20,000 ÷ 1,000,000 = 0.02
cache reads  5 × 0.10 = 0.50
output       10,000 ÷ 1,000,000 = 0.01

v4 pro
first read   0.10 × ($0.66 off-peak, $1.32 peak)
other input  0.02 × ($0.66 off-peak, $1.32 peak)
cache reads  0.50 × ($0.022 off-peak, $0.044 peak)
output       0.01 × ($1.98 off-peak, $3.96 peak)
off-peak     $0.0660 + $0.0132 + $0.0110 + $0.0198 = $0.11
peak         $0.1320 + $0.0264 + $0.0220 + $0.0396 = $0.22

sonnet 5.6
cache write  0.10 × $2 × 1.25 = $0.25
other input  0.02 × $2 = $0.04
cache reads  0.50 × $0.10 = $0.05
output       0.01 × $10 = $0.10
total        $0.25 + $0.04 + $0.05 + $0.10 = $0.44
```

[deepseek's peak hours](https://dusk.bot/ai-plans/deepseek) run from 01:00 to 04:00 and 06:00 to 10:00 utc, monday to friday. weekends and chinese public holidays get the lower rate all day. [1]

see also: [deepseek vs chatgpt](https://dusk.bot/vs/deepseek-vs-chatgpt)

## when does deepseek cost more than claude?

at peak, two missed cache reads take deepseek past claude's 44¢ even without a retry. [1] [2] each miss means paying full price for the same 100,000 tokens again. sonnet still gets all five hits in this comparison.

```
v4 pro at peak
one cached read $0.0220 ÷ 5 = $0.0044
extra per miss  $0.1320 - $0.0044 = $0.1276
two misses      $0.22 + 2 × $0.1276 = $0.4752
```

with all five hits, a full retry at peak brings deepseek level with sonnet. that assumes the retry uses the same number of tokens in each category. [1] [2]

```
two full attempts    2 × $0.22 = $0.44
three full attempts  3 × $0.22 = $0.66
```

if you already pay for claude, a fix within your [plan allowance](https://dusk.bot/guides/claude-subscription-vs-api) adds nothing to your bill. claude code and chat share that allowance, so a long coding session can leave you waiting to chat. [4]

see also: [claude code vs codex](https://dusk.bot/ai-plans/claude-code-vs-codex)

## how do i know if i got the cache discount?

look at the usage figures each api sends back. deepseek turns caching on automatically, but saving the first request can take a few seconds. [6]

- deepseek reports discounted input as `prompt_cache_hit_tokens` and full-price input as `prompt_cache_miss_tokens`. [6]
- claude reports reads as `cache_read_input_tokens` and writes as `cache_creation_input_tokens`. the `input_tokens` figure leaves both out. [7]

put the code that stays the same first. add fresh error messages at the end. both services look for a match from the start of the request. [6] [7]

## can i use deepseek inside claude code or another coding tool?

yes. with deepseek's setup, you keep the claude code interface and pay deepseek for the model calls. [8] [1] anthropic says it doesn't support routing claude code to other models through a gateway. [9]

deepseek's current setup points every claude code model setting at flash. [8] the name in the model menu can be misleading. if deepseek receives a name starting with `claude-sonnet`, you get flash. if the name starts with `claude-opus`, you get v4 pro and pay the pro rate. [8]

in cline, choose deepseek as the api provider in settings. enter your deepseek key and pick the model from the menu. [10]

openclaw starts you on `deepseek/deepseek-v4-pro` when you choose deepseek. openclaw estimates costs at peak rates, so off-peak work can look more expensive than it is. [11]

## how we checked

we used standard prices from both api providers on 28 december 2026. the sums cover model tokens alone. we kept the counts equal to compare rates, though each model can count the same files differently. [12] the retry counts illustrate where the cheaper option changes.

## questions

### which is better for everyday chat, deepseek or claude?

pick claude for work that carries over from one chat to the next. individual accounts start with memory on. [19] [claude connectors](https://dusk.bot/guides/claude-connectors) can pull files from google drive. [5] deepseek offers v4.1 flash in its chat app. [14] claude's free plan starts you on sonnet 5.6. [20]

### is deepseek as good as claude at fixing bugs?

the price per attempt can't tell you that. give each model the same failing test and keep it outside the files either can edit. count every attempt on the bill, including patches you reject. the figure to compare is what you spent per fix you kept.

### do deepseek and claude train on my chats?

deepseek says it uses personal data for training and gives you the right to opt out. it stores that data in china. [21] on personal plans, anthropic asks for permission to use chats for model improvement. exceptions include safety reviews and feedback you send. [22] these policies cover the chat apps. an outside coding tool can have its own rules.

### can i keep my code on my own machine?

skip both hosted apis if your code can't leave your machine. deepseek offers v4 pro for download. [15] anthropic doesn't release claude's weights. [23] even if the coding tool runs on your laptop, it sends requests to the provider you choose. [8]

## sources

1. [deepseek api pricing, peak hours and image support](https://api-docs.deepseek.com/quick_start/pricing), checked 28 december 2026
2. [anthropic's sonnet 5.6 prices and capabilities](https://platform.claude.com/docs/en/models/sonnet-5-6/overview), checked 28 december 2026
3. [anthropic's cache write and read rates](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
4. [claude plans and shared limits for chat and code](https://claude.com/pricing), checked 28 december 2026
5. [claude help on connecting drive and slack](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 28 december 2026
6. [deepseek cache hits, misses and usage fields](https://api-docs.deepseek.com/guides/kv_cache/), checked 28 december 2026
7. [anthropic's prompt caching guide and usage fields](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), checked 28 december 2026
8. [deepseek's claude code setup and model mapping](https://api-docs.deepseek.com/quick_start/agent_integrations/claude_code/), checked 28 december 2026
9. [anthropic's support limits for claude code gateways](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
10. [cline's deepseek provider settings](https://docs.cline.bot/provider-config/deepseek), checked 28 december 2026
11. [openclaw's deepseek models and cost estimates](https://docs.openclaw.ai/providers/deepseek), checked 28 december 2026
12. [deepseek on how token counts vary by model](https://api-docs.deepseek.com/quick_start/token_usage), checked 28 december 2026
13. [deepseek harness preview and coding tools](https://www.deepseek.com/en/harness/), checked 28 december 2026
14. [deepseek's v4.1 flash release for chat and the api](https://api-docs.deepseek.com/updates), checked 28 december 2026
15. [deepseek on hugging face: deepseek-v4-pro-0813](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro-0813), checked 28 december 2026
16. [claude help: projects](https://support.claude.com/en/articles/9517075-what-are-projects), checked 28 december 2026
17. [deepseek: download](https://www.deepseek.com/en/download/), checked 28 december 2026
18. [claude help: get started](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 28 december 2026
19. [claude help: chat search and memory](https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context), checked 28 december 2026
20. [anthropic: opus 5.6 and sonnet 5.6](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), checked 28 december 2026
21. [deepseek: privacy policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html), checked 28 december 2026
22. [anthropic privacy: model training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 28 december 2026
23. [anthropic: glm-5.3 research post](https://www.anthropic.com/research/glm-5-3-and-the-spread-of-advanced-cyber-capabilities), checked 28 december 2026

## read next

- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**claude fable vs opus: when is fable worth twice the price?** when to spend the extra fifty cents.](https://dusk.bot/vs/claude-fable-vs-opus)
- [**claude opus 5 vs opus 4.8** same rates, different ways to spend tokens.](https://dusk.bot/vs/claude-opus-5-vs-opus-4-8)
- [**claude sonnet vs opus** what would a wrong answer cost you?](https://dusk.bot/vs/claude-sonnet-vs-opus)
- [**claude vs claude code** one account, shared limits, different access.](https://dusk.bot/vs/claude-vs-claude-code)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
