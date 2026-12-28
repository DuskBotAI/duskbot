---
title: "Best model for OpenClaw by task, API cost and RAM"
description: "OpenClaw ranks Claude Opus 5.5 first. See when GPT-6.2 Sol costs half as much, which local models fit your RAM and how to switch models for one chat."
url: https://dusk.bot/guides/best-model-for-openclaw
---

# what is the best model for openclaw?

openclaw ranks claude opus 5.5 first. [1] if you pay per token, try gpt-6.2 sol. it costs half as much at standard rates up to 272,000 input tokens per request. [13] [14]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/best-model-for-openclaw#how-made)

with 32 gib of memory and a gpu, try qwen3.8 27b locally. [5] we make dusk bot for people who run several bots on their computer with a chatgpt or claude plan. [12] [15] choose openclaw if you need whatsapp. [16]

## when is claude cheaper than gpt for openclaw?

**claude sonnet 5.6 costs less than gpt-6.2 sol above 272,000 input tokens per request.** up to that threshold, their standard rates match. [13] [14] openclaw sets sol's default input budget at that exact cutoff. [3]

prices are in us dollars per million tokens as of 28 december 2026. input is what the model reads. output is what it writes.

| what you need | model | input / output |
| --- | --- | --- |
| openclaw's first pick [1] [2] | claude opus 5.5 | $4 / $20 |
| second on the list, half the price [1] [3] | gpt-6.2 sol | $2 / $10 up to 272,000 input tokens, then $4 / $15 |
| the default for new claude setups [2] | claude opus 5.6 | $4 / $20 |
| long documents [2] [14] | claude sonnet 5.6 or 5.5 | $2 / $10 |
| low-cost batch summaries [4] | deepseek v4.1 flash on openrouter | $0.05 / $0.15 or less, depending on the version |
| titles and recaps [2] [14] | claude haiku 5.5 | $0.10 / $0.50 up to 100,000 input tokens, then $0.50 / $2.50 |
| a local model [5] | qwen3.8 27b | no per-token fee on your own machine. you pay for power. |

see also: [claude code with ollama](https://dusk.bot/guides/claude-code-ollama), [openclaw on slack](https://dusk.bot/guides/openclaw-slack)

## how much would openclaw cost per month?

**in this example, 600 jobs cost $270 on gpt-6.2 sol or $540 on claude opus.** each job uses 200,000 input tokens and 5,000 output tokens. these are standard api rates without caching. [13] [14]

```
one job
sol        0.2 × $2 + 0.005 × $10 = $0.45
opus 5.6   0.2 × $4 + 0.005 × $20 = $0.90

20 jobs a day for 30 days = 600 jobs
sol        600 × $0.45 = $270
opus 5.6   600 × $0.90 = $540
```

**above 272,000 input tokens, sol's higher rates apply to the whole request.** suppose you raise the input budget and send 300,000 tokens in one request. [3] [13] for a 10,000-token reply, sonnet costs $0.65 less. [13] [14]

```
sol          0.3 × $4 + 0.01 × $15 = $1.35
sonnet 5.6   0.3 × $2 + 0.01 × $10 = $0.70
```

both providers charge less to read cached text. [13] [14] to price your own job, start a fresh chat and run it once. type `/status` to see session tokens and, with an api key, the estimated cost. [17]

## how do i try a model without changing every chat?

**add `-s` to your `/model` command to change only the current chat.** that choice sticks even if you change the default. [8]

1. run `openclaw models list` in a terminal to see your options. in chat, use `/model` to see the current model. [8]
2. try `/model openai/gpt-6.2-sol -s` if your account has access. [3] [8]
3. give it sample receipts, including a refund and a duplicate. ask for monthly totals with a filename beside each amount.
4. try the same files in another chat with `/model anthropic/claude-opus-5-5 -s` or `/model anthropic/claude-opus-5-6 -s` to compare results. [2] [8]

did each model subtract the refund and count the purchase only once? if both models get the totals right, keep the cheaper one. in the $0.45 example, one full-price retry costs you the entire saving.

use `/model default -s` to clear the chat's model choice. [8]

## how do i change the default model in openclaw?

**use `openclaw models set` in your terminal.** this command selects opus 5.6, the default for new claude setups. [2] [8]

```
openclaw models set anthropic/claude-opus-5-6
```

if you see “model is not allowed”, use `/model list` to pick an allowed model. to allow a specific model, add its full name to `agents.defaults.modelPolicy.allow` in your config. clearing that list allows every model. [8]

for outages, list backup models in `agents.defaults.model.fallbacks` in the order openclaw should try them. if your work needs to stay local, keep cloud models off that list. [8] [9]

## what's the best local model for openclaw?

**qwen3.8 27b is openclaw's first choice when it fits.** it needs at least 32 gib of memory and gpu acceleration. without a gpu, openclaw's recommendations stop at qwen3.5 9b. use the memory figures for the machine running the openclaw gateway. [5]

| minimum memory | model | approximate download |
| --- | --- | --- |
| 8 gib | qwen3.5 4b | 2.7 gb |
| 16 gib | qwen3.5 9b | 5.7 gb |
| 24 gib with a gpu | gemma 4 12b | 7.1 gb |
| 32 gib with a gpu | qwen3.8 27b | 16.5 gb |
| 32 gib with a gpu | muse glimmer 30b | 16.8 gb |

install the llama.cpp plugin, run `openclaw onboard` and choose **managed local server**. setup suggests a model based on your hardware and free disk space. it tests a reply and a tool call before changing your default. [5] [9]

on a cpu alone, the first reply can take minutes. leave some disk space beyond the download for the local server. [5]

see also: [openclaw and obsidian](https://dusk.bot/guides/openclaw-obsidian)

## can i use a small model for my inbox?

**use a stronger model for your inbox.** an email or a web page can hide instructions for the agent. openclaw warns that small or older models are easier to trick this way. [7]

the same advice goes for browsing, running commands or sending messages. save small models for jobs like summarising your own notes with tools off.

if you have to use a small model with tools, sandbox every session. limit it to read-only tools and disable `web_search`, `web_fetch` and `browser` for that agent. [sandboxing is off by default](https://dusk.bot/guides/is-openclaw-safe). [7]

see also: [openclaw vs nemoclaw](https://dusk.bot/vs/openclaw-vs-nemoclaw), [openclaw architecture](https://dusk.bot/guides/openclaw-architecture)

## can i use my chatgpt, claude or google plan with openclaw?

**yes, with different limits.** as of 28 december 2026, chatgpt shares your regular allowance with openclaw. google gives eligible subscribers a separate one. [10] [11]

- **chatgpt.** eligible go, plus, pro and business plans work. to cap its weekly share, open **Settings**, then **Usage** in chatgpt. under **App limits**, choose a percentage for openclaw and save. [10]
- **claude.** openclaw can use claude code on the same machine. anthropic may charge usage credits for third-party requests. set a spending limit first. openclaw recommends an api key for shared or production work. [2] [18]
- **google.** the pilot runs through 9 january 2027 for personal ai ultra subscribers. pro and plus don't qualify. you get a monthly allowance and need to reconnect every 7 days. [11] google may log prompts and responses from the pilot and use them to improve its products. keep private work out. [11]

read your provider's current terms before [using your subscription in another app](https://dusk.bot/guides/apps-that-use-your-ai-subscription).

## why does openrouter put deepseek ahead of claude?

**openrouter ranks models by the tokens openclaw users sent through it in the last 30 days.** that tells you nothing about error rates. [4]

deepseek v4.1 flash 1017 led in december 2026. two more versions of deepseek v4.1 flash made the top five, alongside minimax m3.1 flash and glm 5.3 flash. [4]

openclaw starts with arena's agent scores. reviewers use traffic figures to break ties and fill gaps. they have the final say. [6] we haven't benchmarked these models ourselves.

openclaw listed these models first on 28 december 2026. [1]

1. claude opus 5.5
2. gpt-6.2 sol
3. gemini 4 carbon
4. gemini 4 neon
5. gpt-6.3 astra
6. claude fable 5.2
7. claude sonnet 5.5
8. muse wonder 1
9. muse wonder
10. grok 4.7

muse wonder 1 and muse wonder are two names for the same model. openclaw revises the list as models change. [6]

## questions

### what's the best free model for openclaw?

try a local model if you have the hardware. there's no charge per message. [5] for a hosted option, openrouter lists nvidia nemotron 3 ultra at $0 per token. [4] with no credits purchased, the usual limit for `:free` models is 50 requests a day. [19] read the provider's terms before sharing private mail.

### why did openclaw pick opus 5.6 if opus 5.5 ranks first?

new claude setups default to opus 5.6. it costs the same as opus 5.5, which leads openclaw's list. [1] [2] to keep 5.5, use `anthropic/claude-opus-5-5` instead of the `opus` shortcut. [2]

### can different openclaw agents use different models?

yes. each agent can have its own model. `agents.defaults.utilityModel` controls jobs such as titles and recaps. claude setups use haiku 5.5 for those by default. if you choose a different provider for recaps, it can receive parts of your conversation. [2] [8]

### can i switch models in dusk bot without losing my chats?

yes. you choose a model for each bot. when you switch, that bot keeps its chats, files and memory. if you hit your plan limit, switch to another ai or wait for the reset. [12]

## sources

1. [openclaw: the recommended model list](https://github.com/openclaw/openclaw/blob/main/scripts/lib/recommended-models.json), checked 28 december 2026
2. [openclaw docs: anthropic, models and billing](https://docs.openclaw.ai/providers/anthropic), checked 28 december 2026
3. [openclaw docs: openai models](https://docs.openclaw.ai/providers/openai/models), checked 28 december 2026
4. [openrouter: models used by openclaw](https://openrouter.ai/collections/openclaw), checked 28 december 2026
5. [openclaw docs: local model recommendations](https://docs.openclaw.ai/plugins/llama-cpp), checked 28 december 2026
6. [openclaw docs: how the list is ordered](https://docs.openclaw.ai/concepts/recommended-models), checked 28 december 2026
7. [openclaw docs: prompt injection](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 28 december 2026
8. [openclaw docs: choosing and switching models](https://docs.openclaw.ai/concepts/models), checked 28 december 2026
9. [openclaw docs: local models](https://docs.openclaw.ai/gateway/local-models), checked 28 december 2026
10. [openai: apps that can use a chatgpt plan](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
11. [google: using an ai ultra plan in other apps](https://aistudio.google.com/docs/google-ai-plan-in-other-apps), checked 28 december 2026
12. [dusk bot docs: bots and chats](https://dusk.bot/docs/bots)
13. [openai: gpt-6.2 sol pricing and long requests](https://developers.openai.com/api/docs/models/gpt-6.2-sol), checked 28 december 2026
14. [anthropic: claude api prices by prompt length](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
15. [dusk bot docs: connecting your ai](https://dusk.bot/docs/getting-started)
16. [openclaw: supported chat channels](https://openclaw.ai/), checked 28 december 2026
17. [openclaw docs: tracking tokens and costs](https://docs.openclaw.ai/concepts/usage-tracking), checked 28 december 2026
18. [anthropic: billing for third-party tools](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 28 december 2026
19. [openrouter: request limits](https://openrouter.ai/docs/api/reference/limits), checked 28 december 2026

## read next

- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**claude plan vs api: compare the bill you will pay** compare usage before comparing prices.](https://dusk.bot/guides/claude-subscription-vs-api)
- [**which self-hosted ai agent should i run?** can a $12 server run the model too?](https://dusk.bot/guides/self-hosted-ai-agent)
- [**do you need a mac mini for openclaw?** a sleeping mac can miss a job.](https://dusk.bot/guides/openclaw-mac-mini)
- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
