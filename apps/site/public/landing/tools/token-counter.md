---
title: "Token counter for GPT, Claude and Gemini, in your browser"
description: "Paste text and see about how many tokens it is for GPT, Claude and Gemini. An honest estimate with a range, worked out in your browser. Nothing is sent."
url: https://dusk.bot/tools/token-counter
---

# how many tokens is this?

paste your text. you get about how many tokens it makes for each family of models, with the range it should fall in.

## how it gets its number

it starts from the rule each company gives for english, then corrects it for what you pasted. code, symbols and scripts such as chinese make more tokens for the same length, and long plain words make fewer.

| family | the company's own rule | where it says so |
| --- | --- | --- |
| gpt | 1 token is about 4 characters, or three quarters of a word | [openai help](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens) |
| claude 4.7 and later | about 30 percent more tokens than the older ones, so about 2.7 characters each | [claude docs](https://platform.claude.com/docs/en/about-claude/glossary) |
| claude before 4.7 | 1 token is about 3.5 english characters | [claude docs](https://platform.claude.com/docs/en/about-claude/glossary) |
| gemini | 1 token is about 4 characters, and 100 tokens are 60 to 80 english words | [gemini docs](https://aistudio.google.com/docs/tokens) |

all three read on 28 december 2026. the 2.7 is our arithmetic from anthropic's two figures.

### how far off it can be

we held the gpt row against openai's open tokenizer (o200k) on 180 files from our own project, 80 of prose and 100 of code. the true count was inside the range for 174 of them. the usual miss was 4 percent on prose and 13 percent on code. the claude and gemini rows follow the companies' rules and were not checked this way.

### when you need the exact number

for a bill or a hard limit, ask the company. openai has an open tokenizer called tiktoken. anthropic and google each have a free counting call in their api. pictures, files and tools add tokens that no text counter can see.

## questions

### why is this an estimate and not an exact count?

every company cuts text its own way, and only openai publishes the cutter. anthropic and google count for you through their api, which needs a key and sends them your text. this page does neither.

### why does claude show more tokens than gpt?

anthropic says claude 4.7 and later cut the same text into about 30 percent more tokens than its older models did.

### how many words is 1,000 tokens?

about 750 english words by openai's rule. google gives 600 to 800. code, lists and other languages fit fewer.

### is my text sent anywhere?

no. the page has no upload in it. you can turn your connection off and it still counts.

## more small tools

- [**when does my limit reset?** claude, codex and chatgpt, from when you started.](https://dusk.bot/tools/usage-reset)
- [**which ai is down right now?** fifteen tools on one page, from their own feeds.](https://dusk.bot/status)
- [**what does an always-on bot cost?** a laptop, a spare computer, a server or the cloud.](https://dusk.bot/tools/always-on-cost)
