---
title: "Best computer for running AI locally by model size"
description: "Match Qwen, Gemma, GPT-OSS and Llama downloads to Mac and PC memory, compare US prices and see if your current computer is fast enough."
url: https://dusk.bot/guides/best-computer-for-local-ai
---

# what's the best computer for running ai locally?

available unified memory or graphics memory decides which models fit, and memory bandwidth largely sets reply speed. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/best-computer-for-local-ai#how-made)

i'd pick a 16 gb mac mini for qwen3 8b or a 64 gb m5 pro mac mini for llama 3.3 70b at q4. [3] [35] for travel, i'd run qwen3 8b on a 16 gb macbook air. [4] try your current computer first.

## what does a computer for local ai cost?

the mac mini has the lowest listed price here. i chose complete laptops and desktops with published memory, bandwidth and us prices. no affiliate links. as of 29 december 2026, m5 laptop prices are consumer msrps from apple's september 2026 naspo list. store prices may differ. [33] other macs and the spark use announced starting prices.

| computer | chip or graphics card | memory | bandwidth | us price |
| --- | --- | --- | --- | --- |
| mac mini [3] | m6 | 16 gb unified | 153 gb/s | from $899 [36] |
| 13-inch macbook air [4] | m5 | 16 gb unified | 153 gb/s | $1,299 [33] |
| mac mini [3] [32] | m5 pro | 24 gb unified, 48 or 64 gb optional | 307 gb/s | from $1,699 for 24 gb [36] |
| mac studio [10] | m5 max, 32-core gpu | 36 gb unified | 460 gb/s | from $2,499 [36] |
| 16-inch macbook pro [5] | m5 pro, 20-core gpu | 24 gb unified, 48 or 64 gb optional | 307 gb/s | $2,999 for 24 gb [33] |
| minisforum ms-s1 max [9] [11] | ryzen ai max+ 395 | 128 gb unified | 256 gb/s | $3,959 on sale, $4,949 regular [11] |
| msi stealth a18 ai+ a3xwjg-006us [7] [34] | rtx 5090 laptop | 24 gb vram, 64 gb ram | 896 gb/s | $3,999 [34] |
| nvidia dgx spark [12] [13] | gb10 | 64 or 128 gb unified | 273 gb/s | from $4,999 for 64 gb [13] |
| maingear mg-1 amethyst [14] [15] | rtx 5090 desktop | 32 gb vram, 32 gb ram | 1,792 gb/s | $8,299 [14] |

## how much ram do i need to run ai locally?

**i'd buy 16 gb of unified memory for short chats with qwen3 8b, or 64 gb for llama 3.3 70b.**

on a mac, the processor and graphics chip share memory. a separate graphics card has its own video memory, or vram. [16] leave room for your operating system and the conversation. a longer conversation needs more memory. [17]

these are my buying targets for a single text chat with a 4,096-token context window. the download sizes come from ollama as of 29 december 2026. they're the compressed files you'd download. the memory targets include some breathing room and aren't guaranteed minimums.

ollama sets a larger context window by default as vram increases. even a short chat can then need more memory than the table assumes. look under `CONTEXT` in `ollama ps` to see how much space ollama reserved. [17]

| model in ollama | download | vram i'd choose | unified memory i'd choose | example machine |
| --- | --- | --- | --- | --- |
| `qwen3:4b` | 2.5 gb [23] | 6 gb | 8 gb | your current laptop |
| `qwen3:8b` | 5.2 gb [19] | 8 gb | 16 gb | macbook air |
| `gemma4:12b` | 7.7 to 8.0 gb [37] | 12 gb | 16 gb | mac mini |
| `gpt-oss:20b` | 14 gb [38] | 16 gb | 24 gb | upgraded macbook air |
| `qwen3.5:27b` | 17 to 20 gb [39] | 24 gb | 32 gb | mac studio |
| `llama3.3:70b` | 43 gb [35] | 48 gb | 64 gb | 64 gb m5 pro mac mini [32] |
| `gpt-oss:120b` | 65 gb [40] | 80 gb | 96 gb | 96 gb m5 ultra mac studio [10] |

read the model name right through to the end. the `b` stands for billion parameters. quantization stores those numbers in fewer bits. a different compression setting changes the file size, even when the model name stays the same. [1] [18]

## how can i try local ai on the computer i already own?

**run the model with a piece of work you know how to judge.** a greeting tells you very little about how long you'll wait for a document summary.

1. download ollama for your operating system and open it. on linux, start `ollama serve` if the server isn't running. [2]
2. open terminal or powershell. run the command below to download qwen3 8b and show response timings. [19] [20]

```
ollama run qwen3:8b --verbose
```

1. at the chat prompt, enter `/set parameter num_ctx 4096` for a short first run. [21] paste a page of notes. ask for the decisions, the person responsible and the exact words behind each decision.
2. read `eval rate` for reply speed in tokens per second. `prompt eval rate` tells you how quickly it read the input. [22]
3. leave the chat open. in another terminal, run the command below. [21]

```
ollama ps
```

look under `PROCESSOR`. `100% GPU` means the whole model fits on the graphics processor. a split between `CPU` and `GPU` means some of it sits in system memory. [21]

now repeat with your usual document length and enough context to hold it. if you're happy with the answer and the wait, keep your computer. if it's too slow, try `ollama run qwen3:4b` before shopping. [23]

## which computer would i buy at each budget?

**i'd spend the money on enough memory for the model i want to use every day.** once it fits, i'd compare bandwidth.

- **$899 for a desk.** pick the mac mini if you already have a monitor, keyboard and mouse. apple puts the computer and power cord in the box. [3] [36]
- **$1,299 for a laptop.** pick the macbook air for small models. the 14-inch m6 macbook pro starts at $1,999 with the same 16 gb and 153 gb/s. [5] [41] for gpt-oss 20b, apple's september list puts the 13-inch air with 24 gb and 1 tb at $1,799. [4] [33]
- **from $1,699 for the m5 pro mac mini.** that price buys 24 gb. [3] [36] for short chats with llama 3.3 70b, i'd choose the 64 gb configuration. price that upgrade separately. apple lists it with 1 tb of storage. [32]
- **$2,499 for faster reads on a mac.** the base studio gives you 460 gb/s. i'd choose it for qwen3.5 27b, provided 36 gb covers your other apps too. [10] [36]
- **$3,599 list price for the 16-inch m5 pro macbook pro with 48 gb and 1 tb.** i'd take that configuration for qwen3.5 27b alongside other apps. [33] the 14-inch m5 pro also offers 48 gb. for llama 70b, price the 64 gb upgrade separately. [5]
- **$3,959 on sale for gpt-oss 120b.** that's the minisforum christmas sale price as of 29 december 2026, regularly $4,949. [11] i'd choose the 128 gb ms-s1 max for this model. [11] ollama lists a 65 gb download, and the conversation needs memory too. [40] [17]

on a mac, the 96 gb m5 ultra mac studio meets my target for gpt-oss 120b. apple announced it from $5,499 with 1.2 tb/s of bandwidth. [10] [36] the m5 max also offers 128 gb with a 40-core gpu and 614 gb/s. its starting price covers 36 gb. [10]

for gpt-oss 120b, compare the minisforum with the 128 gb dgx spark. i'd pay extra for the spark if i needed nvidia's development software. [12] as of 29 december 2026, msi lists its 128 gb edgexpert-13sus with 4 tb of storage at $8,499.99. [42]

msi's $5,799.99 edgexpert-014us has 64 gb. [43] that falls short of my target for gpt-oss 120b.

dell lists its alienware 16x aurora at $2,079.99. [6] i left it out because its rtx 5060 has 8 gb of vram. i'd want 24 gb for qwen3.5 27b. [6]

the framework desktop diy edition offers the ryzen ai max+ 395 with 128 gb. you assemble it yourself. [8] framework also sells a ready-to-use ryzen ai max+ pro 495 with 192 gb from $7,449. [8] i'd save the money unless you need more than the minisforum's 128 gb.

## how fast will a local model answer?

**divide memory bandwidth by the size of a dense model for a rough upper estimate of reply speed.** each new token requires reading the active model weights from memory. [1]

qwen3 8b is a dense model. [24] use the macbook air's published bandwidth and the size of ollama's compressed download as an approximation. [4] [19]

```
assume one chat and one token per pass
assume the weights occupy the download size
assume all bandwidth goes to reading weights

memory bandwidth in gb per second
153

approximate weight size
5.2 gb

upper estimate in tokens per second
153 / 5.2 = 29.4
```

that's an estimate, not a benchmark. the computer also has to do the maths and read the conversation. it tells you little about the wait before the first word. [1] [17]

skip this shortcut for gpt-oss. it uses a mixture of experts, so each token calls on only part of the model. you still need space to hold the weights. [18] [25]

## is a windows pc with an rtx 5090 better than a mac?

**i'd choose the desktop rtx 5090 for fast replies from a model that fits its 32 gb of vram.** its memory bandwidth reaches 1,792 gb/s. [15]

now take llama 3.3 70b. ollama's 43 gb download exceeds the card's memory. [35] ollama can split a model across the graphics card and system ram. that can slow replies. [2] [21]

the laptop rtx 5090 has 24 gb of vram and 896 gb/s of bandwidth. [7] msi's stealth a18 ai+ and raider 18 hx ai both have 64 gb of system ram. [34] [31] that extra ram doesn't give the graphics card more dedicated memory. [16]

for short chats with qwen3.5 27b, i'd choose the stealth at $3,999. the raider costs $4,699.99 for the same amount of graphics memory. [34] [31]

for an amd mini pc, look up the chip under your operating system first. ollama lists the ryzen ai max+ 395 under linux rocm support. its windows rocm list differs, and vulkan offers another route on windows. [26]

## does a copilot+ pc make local chat models faster?

**the copilot+ badge alone tells you very little about how fast your chosen model will run.**

a neural processing unit, or npu, handles ai tasks that software sends to it. microsoft's phi silica language model runs on the npu on a copilot+ pc. [27] [28] as of 29 december 2026, microsoft is replacing phi silica with aion instruct. [28]

your chat app has to support that hardware too. the npu's tops figure counts operations per second. it doesn't tell you how much memory your model gets or how quickly it can read it. [27] [1]

for ollama, start with its hardware support list. [26] if you also want an app that works across your desktop, compare [ai assistants for windows](https://dusk.bot/guides/ai-assistant-for-windows) separately.

## when is a cloud subscription cheaper?

**keep your computer if you want occasional chat and have no reason to run the model offline.** at apple's announced starting price, a mac mini solely for chat costs more than three years of chatgpt plus.

as of 29 december 2026, chatgpt's free plan covers text chats at $0 a month in the us. [44] go gives you more uploads for $8 a month. [44]

even chatgpt plus costs $20 a month. [44] apple announced the m6 mac mini at $899. [36]

```
assume prices stay the same for three years
assume you already own the screen and accessories
exclude tax, electricity and resale value

months of chatgpt plus
3 × 12 = 36

subscription price per month
$20

subscription cost over three years
36 × $20 = $720

mac mini purchase price
$899

extra cost of buying the computer
$899 - $720 = $179
```

the sums compare cost alone. plus offers advanced reasoning. [29] before replacing it, see whether qwen3 8b on a 16 gb mac mini can handle your hardest task.

plus has usage limits. openai bills api calls separately. [29] if you're replacing a laptop anyway, compare the price of the extra memory against the subscription.

if documents must stay on your computer, that changes the decision. ollama says it doesn't see prompts from local models. [21] the [private ai guide](https://dusk.bot/guides/best-private-ai) covers what the different apps send out.

see also: [qwen vs deepseek](https://dusk.bot/vs/qwen-vs-deepseek), [ai assistant for mac](https://dusk.bot/guides/ai-assistant-for-mac)

## questions

### can i run a local llm without a dedicated graphics card?

yes. ollama can load a model entirely into system ram and run it on the cpu. [21] apple silicon also gives its built-in graphics processor access to unified memory. [16] start with a small model and see if you like the speed.

### how much memory should i get for local ai coding?

size the model with your project files in the conversation. ollama recommends at least 64,000 tokens for coding tools. [17] that takes more memory than a short chat. [17] try your usual repository with [claude code and ollama](https://dusk.bot/guides/claude-code-ollama) before picking a memory upgrade.

### can i estimate memory use without loading the model?

yes. for a model you've downloaded in lm studio, run `lms ls` to find its key. then run `lms load --estimate-only <model_key>` with that key. add `--context-length 4096` for a short chat, then repeat with the context you plan to use. [30]

### which macbook pro is worth buying for local ai?

i'd pick the m5 pro if the air's memory bandwidth holds you back. you get 307 gb/s versus 153 gb/s on the 16 gb m6 macbook pro. [5] apple's september 2026 naspo contract lists a consumer msrp of $2,499 for the 14-inch m5 pro with 24 gb and 1 tb. [33]

for llama 3.3 70b, i'd choose the m5 pro with a 20-core gpu and 64 gb. apple offers that configuration in both sizes. [5] for gpt-oss 120b, i'd look at the m5 max with a 40-core gpu, 128 gb and 614 gb/s. [5] [40]

## sources

1. [hugging face on memory bandwidth, quantization and active weights per token](https://huggingface.co/docs/transformers/v4.48.2/conversations), checked 29 december 2026
2. [ollama on installing the app, available graphics memory and using system ram](https://docs.ollama.com/quickstart), checked 29 december 2026
3. [apple mac mini specifications and contents of the box](https://www.apple.com/mac-mini/specs/), checked 29 december 2026
4. [apple macbook air memory options and m5 bandwidth](https://www.apple.com/macbook-air/specs/), checked 29 december 2026
5. [apple macbook pro memory and bandwidth by chip configuration](https://www.apple.com/macbook-pro/liquid-retina-xdr-display/specs/), checked 29 december 2026
6. [dell alienware 16x aurora rtx 5060 configuration and graphics memory](https://www.dell.com/en-us/shop/laptop-computers/spd/alienware16xauroraac16251/ac16251_so_4), checked 29 december 2026
7. [nvidia geforce rtx 50 series laptop memory and bandwidth](https://www.nvidia.com/en-us/geforce/laptops/50-series/), checked 29 december 2026
8. [framework desktop diy and ready-to-use editions, processors and memory](https://frame.work/desktop?tab=specs), checked 29 december 2026
9. [amd ryzen ai max+ 395 unified memory and bandwidth](https://www.amd.com/en/products/processors/consumer/agent-computers.html), checked 29 december 2026
10. [apple mac studio memory configurations and m5 max and m5 ultra bandwidth](https://www.apple.com/mac-studio/specs/), checked 29 december 2026
11. [minisforum ms-s1 max with ryzen ai max+ 395 and 128 gb](https://store.minisforum.com/products/minisforum-ms-s1-max-mini-pc), checked 29 december 2026
12. [nvidia dgx spark specifications, system memory and development software](https://www.nvidia.com/en-us/products/workstations/dgx-spark/), checked 29 december 2026
13. [nvidia on the 64 gb dgx spark partner configurations](https://blogs.nvidia.com/blog/local-ai-dgx-spark-64GB-sync/), checked 29 december 2026
14. [maingear mg-1 amethyst desktop configuration](https://maingear.com/products/new-mg-1-amethyst), checked 29 december 2026
15. [nvidia desktop geforce rtx 5090 graphics memory and bandwidth](https://www.nvidia.com/en-us/geforce/graphics-cards/compare/), checked 29 december 2026
16. [apple on unified memory and separate graphics memory](https://developer.apple.com/videos/play/wwdc2025/315/), checked 29 december 2026
17. [ollama on context length, memory use and processor allocation](https://docs.ollama.com/context-length), checked 29 december 2026
18. [ollama on gpt-oss model sizes, quantization and memory requirements](https://ollama.com/library/gpt-oss), checked 29 december 2026
19. [ollama command and compressed weights for qwen3 8b](https://ollama.com/library/qwen3:8b), checked 29 december 2026
20. [ollama command source for the verbose response timing flag](https://raw.githubusercontent.com/ollama/ollama/main/cmd/cmd.go), checked 29 december 2026
21. [ollama local faq on changing context, reading ollama ps and local prompts](https://docs.ollama.com/faq), checked 29 december 2026
22. [ollama source for prompt evaluation and output token rates](https://raw.githubusercontent.com/ollama/ollama/main/api/types.go), checked 29 december 2026
23. [ollama command and download for the smaller qwen3 4b model](https://ollama.com/library/qwen3:4b), checked 29 december 2026
24. [qwen team on the dense and mixture-of-experts models in qwen3](https://qwenlm.github.io/blog/qwen3/), checked 29 december 2026
25. [nvidia on memory requirements and active parameters in mixture-of-experts models](https://developer.nvidia.com/blog/dense-vs-moe-models-active-parameters-throughput-and-when-to-choose-each/), checked 29 december 2026
26. [ollama hardware support for nvidia, amd, apple and vulkan](https://docs.ollama.com/gpu), checked 29 december 2026
27. [microsoft on copilot+ pc neural processing units and software support](https://learn.microsoft.com/en-us/windows/ai/npu-devices/), checked 29 december 2026
28. [microsoft on phi silica, copilot+ pc npu support and the transition to aion instruct](https://learn.microsoft.com/en-us/windows/ai/apis/phi-silica), checked 29 december 2026
29. [openai on chatgpt plus pricing, advanced reasoning, usage limits and separate api billing](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 29 december 2026
30. [lm studio on estimating memory before loading a model](https://lmstudio.ai/docs/cli/local-models/load), checked 29 december 2026
31. [msi us store on the raider 18 hx ai a2xwjg-452us windows laptop, memory and availability](https://us-store.msi.com/Raider-18-HX-AI-A2XWJG-452US), checked 29 december 2026
32. [apple us store listing for the m5 pro mac mini with 64 gb of unified memory and 1 tb storage](https://www.apple.com/shop/buy-mac/mac-mini/m5-pro-chip-18-core-cpu-20-core-gpu-64gb-memory-1tb-storage), checked 29 december 2026
33. [apple's september 2026 naspo contract price list, consumer msrp column](https://www.apple.com/education/purchase/contracts/docs/NASPO_PSS_Apple_Branded.pdf), checked 29 december 2026
34. [msi us store on the stealth a18 ai+ a3xwjg-006us with 24 gb of graphics memory and 64 gb of system ram](https://us-store.msi.com/Stealth-A18-AI-A3XWJG-006US), checked 29 december 2026
35. [ollama: llama 3.3 70b q4_k_m download](https://ollama.com/library/llama3.3:70b), checked 29 december 2026
36. [apple us: announced starting price for the m6 mac mini](https://www.apple.com/newsroom/2026/09/the-new-mac-mini-and-mac-studio-are-available-today/), checked 29 december 2026
37. [ollama: gemma 4 12b download sizes](https://ollama.com/library/gemma4), checked 29 december 2026
38. [ollama: gpt-oss 20b mxfp4 download](https://ollama.com/library/gpt-oss:20b), checked 29 december 2026
39. [ollama: qwen3.5 27b download sizes](https://ollama.com/library/qwen3.5), checked 29 december 2026
40. [ollama: gpt-oss 120b mxfp4 download](https://ollama.com/library/gpt-oss:120b), checked 29 december 2026
41. [apple us: announced starting price for the 14-inch m6 macbook pro](https://www.apple.com/newsroom/2026/10/apple-introduces-the-new-14-inch-macbook-pro-with-m6/), checked 29 december 2026
42. [msi us: edgexpert-13sus with 128 gb and 4 tb storage](https://us-store.msi.com/EdgeXpert-13SUS), checked 29 december 2026
43. [msi us: edgexpert-014us with 64 gb and 2 tb storage](https://us-store.msi.com/EdgeXpert-014US), checked 29 december 2026
44. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026

## read next

- [**what’s the best model for hermes agent?** side jobs go on the bill too.](https://dusk.bot/guides/best-model-for-hermes-agent)
- [**what is claude code router and do i need it?** see which provider got your request.](https://dusk.bot/guides/claude-code-router)
- [**does claude cowork work on windows and linux?** try the computer you already have.](https://dusk.bot/guides/claude-cowork-windows)
- [**how to run codex on windows with or without wsl** install codex on windows and fix sandbox errors.](https://dusk.bot/guides/codex-windows)
- [**can i use grok bot on windows?** each command on your pc needs a yes by default.](https://dusk.bot/guides/grok-bot-for-windows)
- [**how to install claude code on windows** look for the ps before you paste.](https://dusk.bot/guides/install-claude-code-windows)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
