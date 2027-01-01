---
title: "Qwen vs DeepSeek on your laptop and by the token"
description: "Compare Qwen and DeepSeek by download size, licence, context and API price. See which model to run at home, when off-peak matters and who runs each chat app."
url: https://dusk.bot/vs/qwen-vs-deepseek
---

# qwen vs deepseek

pick qwen for a small model that can read screenshots on your laptop. [1] pick deepseek if you need longer answers in a single api call. [3] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/qwen-vs-deepseek#how-made)

qwen3.8-flash costs less per output token than deepseek v4.1 flash, even off-peak. [16] [15] deepseek v4.1 flash charges less for text it can reuse from earlier requests. [16] [15]

## the short version

### pick qwen if

- you want to make images or videos from a prompt in the chat app. [25]
- you have little disk space. ollama's smallest qwen3.5 download takes 1.2 to 1.3 gb and accepts photos. [1]
- your app reads a different file each time. qwen3.8-flash costs less for new input during deepseek's peak hours. [16] [15]

### pick deepseek if

- you ask lots of short questions about the same long document and can wait for off-peak rates. [15]
- you want to download the exact flash model behind the api. deepseek publishes v4.1 flash under the mit licence. [15] [8]
- you need more room for a reply than qwen4-max allows, even with thinking on. [3] [4]

see also: [deepseek vs claude](https://dusk.bot/vs/deepseek-vs-claude)

## how do qwen and deepseek compare?

qwen and deepseek both offer a chat app and models you can download. ollama is an app for running those models on your computer. api prices are in us dollars per million tokens as of 28 december 2026.

|  | Qwen | DeepSeek |
| --- | --- | --- |
| which to run at home [1] [2] | qwen3.5-4b for text and screenshots | deepseek r1 8b for text-only reasoning |
| ollama download and maximum context [1] [2] | `qwen3.5:4b` is 3.3 to 4.0 gb, up to 256k tokens | `deepseek-r1:8b` is 5.2 gb, up to 128k tokens |
| licence for that model [5] [6] | apache 2.0 for qwen3.5-4b | mit for deepseek r1-0528-qwen3-8b |
| larger open weights [7] [8] [9] | qwen4-35b-a3b under apache 2.0 | v4.1 flash and v4 pro under mit |
| full repositories on hugging face [10] [11] [12] | qwen4-35b-a3b, 114 gb | v4.1 flash (1214), 510 gb. v4 pro (0813), 893 gb |
| who runs the chat app [13] [14] | nth power global tech singapore pte. ltd. | hangzhou deepseek artificial intelligence co., ltd. |
| what can i do in chat? [25] [26] | search the web and make images or videos from a prompt | search the web and ask questions about a link or a file |
| api context window [4] [15] | 1 million tokens on qwen3.8-flash and qwen4-max | 1 million tokens on v4.1 flash and v4 pro |
| maximum output per api call [3] [4] [16] | qwen3.8-flash allows 131,072 tokens. qwen4-max allows 131,072 tokens, or 262,144 with thinking. thinking uses part of that allowance | up to 393,216 tokens on chat completions for either model, provided the prompt leaves enough room |
| api pricing per million tokens [16] [17] [15] | alibaba cloud international (singapore). same rates at all hours | deepseek's own api. peak hours run from 01:00 to 04:00 and 06:00 to 10:00 utc, monday to friday except chinese public holidays. all other hours are off-peak |
| flash input, uncached [16] [15] | $0.15 | $0.15 off-peak, $0.30 peak |
| flash input, cache hit [16] [15] | $0.016 | $0.003 off-peak, $0.006 peak |
| flash output [16] [15] | $0.47 | $0.60 off-peak, $1.20 peak |
| max vs pro input, uncached [17] [15] | $1.50 | $0.66 off-peak, $1.32 peak |
| max vs pro input, cache hit [18] [15] | see the alibaba cloud console for qwen4-max | $0.022 off-peak, $0.044 peak |
| max vs pro output [17] [15] | $4.50 | $1.98 off-peak, $3.96 peak |

see also: [deepseek vs chatgpt](https://dusk.bot/vs/deepseek-vs-chatgpt)

## which model should i run on my laptop?

start with qwen3.5-4b for everyday use. the download is smaller than deepseek r1 8b and you can show qwen a screenshot of an error. [1] [2] deepseek r1 8b needs the error as text. [2]

choose `deepseek-r1:8b` in ollama if you want a small model trained on deepseek's reasoning. [2] the full name includes qwen because deepseek trained qwen3 8b on examples of how deepseek r1 worked through problems. [6]

the download size tells you how much disk space to set aside. you also need memory for the conversation. with less than 24 gib of video memory, ollama defaults to 4k tokens of context. [19] if qwen3.5-4b runs out of memory on a long document, qwen suggests reducing the context window. [5]

## why is the qwen4 download so large?

the 3b in qwen4-35b-a3b means about 3 billion parameters are active at each step. the download includes the parts the model needs for other steps too. [7] even the compressed `Q4_K_M` version in ollama takes 37 gb. [21]

qwen counts 35 billion parameters in the main model. hugging face counts 57 billion across the whole release, including extra weights for recognising word patterns and predicting several tokens ahead. [7] [24]

deepseek v4.1 flash uses 8 billion parameters per token to read and 16 billion to write. the main model holds 552 billion. [20] using deepseek v4.1 flash through the api saves you the 510 gb download from hugging face. [11] [15]

## which api costs less at peak and off-peak?

qwen3.8-flash costs less than deepseek v4.1 flash for an uncached question and answer with equal token counts. [16] [15] even at peak, deepseek v4 pro charges less than qwen4-max for both uncached input and output. [17] [15]

deepseek v4.1 flash can cost less when you keep asking about the same file. both apis give a discount when they can reuse the start of a prompt. put the document first and the changing question last. neither api guarantees a cache hit. [18] [22]

our example covers questions about one handbook, with qwen's automatic cache and deepseek's standard cache. [18] [22] we assume the same totals for each api and compare the bill inside and outside [deepseek's peak hours](https://dusk.bot/ai-plans/deepseek). [16] [15]

```
example totals across all requests, in millions of tokens
cached input  100
new input       2
output          2

qwen3.8-flash, international
cached   100 × $0.016 = $1.60
fresh      2 × $0.15 = $0.30
output     2 × $0.47 = $0.94
all day  $1.60 + $0.30 + $0.94 = $2.84

deepseek v4.1 flash, off-peak / peak
cached  100 × ($0.003 off-peak, $0.006 peak) = $0.30 / $0.60
fresh     2 × ($0.15 off-peak, $0.30 peak) = $0.30 / $0.60
output    2 × ($0.60 off-peak, $1.20 peak) = $1.20 / $2.40
off-peak  $0.30 + $0.30 + $1.20 = $1.80
peak      $0.60 + $0.60 + $2.40 = $3.60
```

for the handbook, deepseek wins off-peak and qwen wins at peak. to [estimate your deepseek bill](https://dusk.bot/ai-plans/api-or-plan), use the cache hits the api reports. the second question can still cost the full input rate even if the document hasn't changed. [22]

## where do my chats go?

qwen says it collects, processes and stores personal data in singapore. alibaba cloud processes your prompts there. [13] qwen's terms set a minimum age of 18. [27] deepseek says it collects, processes and stores personal data in china. [14]

qwen may train on content after removing identifying details. [13] email `privacy@qwen.com` to opt out. qwen still trains on feedback you send after opting out. [27]

deepseek uses personal data for training. the right to opt out depends on where you live. deepseek takes requests at `privacy@deepseek.com`. [14]

if a file must stay on your computer, neither hosted chat fits. a [self-hosted ai agent](https://dusk.bot/guides/self-hosted-ai-agent) can still send prompts to a remote api. use a local model and keep the file out of web searches and remote tools.

## how we checked

we read the makers' model cards, api rates and app policies on 28 december 2026. the laptop downloads come from ollama. the larger file sizes cover each maker's whole repository on hugging face. the example holds token counts constant to isolate the price difference.

## questions

### can i use qwen and deepseek without paying?

yes. both offer chat without a subscription. [25] [28] the token prices apply when software calls the api. [16] [15]

### is qwen or deepseek better for coding from a screenshot?

qwen4-max and deepseek v4.1 flash can both read a screenshot through the api. [17] [15] deepseek v4 pro can't. for a bug report with an image, use `deepseek-flash` on deepseek. [15]

### does qwen publish qwen4-max on hugging face?

no. qwen's public qwen4 collection lists qwen4-35b-a3b and its fp8 version. [24] alibaba cloud offers qwen4-max through model studio. [17]

### can i download the same flash model i use on the api?

yes for deepseek. the `deepseek-flash` api serves the v4.1 flash release of 14 december 2026. [26] [15] deepseek publishes those weights under the mit licence. [8] qwen's download is qwen3.8-flash-next. the hosted qwen3.8-flash builds on that model and adds built-in tools. [23]

## sources

1. [ollama's qwen3.5 downloads, inputs and context sizes](https://ollama.com/library/qwen3.5), checked 28 december 2026
2. [ollama's deepseek r1 downloads and the models behind them](https://ollama.com/library/deepseek-r1), checked 28 december 2026
3. [deepseek chat completions and the exact output limit](https://api-docs.deepseek.com/api/create-chat-completion), checked 28 december 2026
4. [alibaba cloud's context and output limits for qwen](https://www.alibabacloud.com/help/en/model-studio/text-generation-model), checked 28 december 2026
5. [qwen3.5-4b model card and licence](https://huggingface.co/Qwen/Qwen3.5-4B), checked 28 december 2026
6. [deepseek r1-0528-qwen3-8b model card and licence](https://huggingface.co/deepseek-ai/DeepSeek-R1-0528-Qwen3-8B), checked 28 december 2026
7. [qwen4-35b-a3b architecture and licence](https://huggingface.co/Qwen/Qwen4-35B-A3B), checked 28 december 2026
8. [deepseek v4.1 flash december release and licence](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214), checked 28 december 2026
9. [deepseek v4 pro august release and licence](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro-0813), checked 28 december 2026
10. [qwen4-35b-a3b files](https://huggingface.co/Qwen/Qwen4-35B-A3B/tree/main), checked 28 december 2026
11. [deepseek v4.1 flash 1214 files](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/tree/main), checked 28 december 2026
12. [deepseek v4 pro 0813 files](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro-0813/tree/main), checked 28 december 2026
13. [qwen privacy policy and the role of alibaba cloud](https://qwen.ai/privacypolicy), checked 28 december 2026
14. [deepseek privacy policy, data controller and training choices](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html), checked 28 december 2026
15. [deepseek api model versions, features and peak rates](https://api-docs.deepseek.com/quick_start/pricing), checked 28 december 2026
16. [alibaba cloud's qwen3.8-flash rates and limits](https://www.alibabacloud.com/help/en/model-studio/qwen3-8-flash), checked 28 december 2026
17. [alibaba cloud's qwen4-max rates and inputs](https://www.alibabacloud.com/help/en/model-studio/qwen4-max), checked 28 december 2026
18. [alibaba cloud's cache rules and pricing exceptions](https://www.alibabacloud.com/help/en/model-studio/context-cache), checked 28 december 2026
19. [how ollama picks a context length from available memory](https://docs.ollama.com/context-length), checked 28 december 2026
20. [deepseek v4.1 flash architecture and active parameters](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash), checked 28 december 2026
21. [ollama's qwen4 download formats and sizes](https://ollama.com/library/qwen4), checked 28 december 2026
22. [how deepseek counts cache hits and misses](https://api-docs.deepseek.com/guides/kv_cache), checked 28 december 2026
23. [qwen on the difference between flash-next and the hosted flash model](https://huggingface.co/Qwen/Qwen3.8-Flash-Next), checked 28 december 2026
24. [qwen's public qwen4 releases on hugging face](https://huggingface.co/Qwen/models?search=Qwen4), checked 28 december 2026
25. [qwen chat features](https://qwen.ai/qwenchat), checked 28 december 2026
26. [deepseek's app features and model updates](https://api-docs.deepseek.com/updates), checked 28 december 2026
27. [qwen: terms of service](https://qwen.ai/termsservice), checked 28 december 2026
28. [deepseek: download](https://www.deepseek.com/en/download/), checked 28 december 2026

## read next

- [**grok vs claude** one coding hour, two api bills.](https://dusk.bot/vs/grok-vs-claude)
- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
