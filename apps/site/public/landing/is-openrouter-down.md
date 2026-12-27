---
title: "Is OpenRouter down? Live OpenRouter status and incidents"
description: "Whether OpenRouter is down right now, or only one of the model providers behind it. Read from OpenRouter's own incident feed, with recent incidents."
url: https://dusk.bot/is-openrouter-down
---

# is openrouter down?

**we can't tell** yet.

openrouter's status page has not answered us yet. open it yourself with the link below.

[see openrouter's status page](https://status.openrouter.ai)

## part by part

- **openrouter itself**: sign-in, the api and routing. now: no word
- **one provider or model**: a company behind it is having trouble. now: no word
- **logs and usage**: late numbers, not failed requests. now: no word

## if it still doesn't work for you

1. open the page of the model and look at its providers. a model with one provider has nowhere to fall back to.
2. check your credits. an empty balance stops paid models at once.
3. make sure `allow_fallbacks` is not set to false in your request.

## work that is not tied to one ai

in dusk bot, every bot has its own model, and you can change it at any time. when openrouter stops, switch that bot to another ai you are signed in to. it keeps its chats, files and memory. you make the switch yourself: it does not happen on its own.

[how a bot changes its model](https://dusk.bot/docs/bots)

## no record yet

we have not read openrouter's status page yet, so there is nothing to count. come back in a minute.

## down at the router or behind it

**openrouter stands between your app and many model companies.** when google or azure has a bad hour, openrouter posts a notice too, though the router works. we keep those apart: only trouble with openrouter itself changes the answer to yes.

## how we read its notices

**the feed does not say how bad a notice is or which part it touches.** we sort by the title, and call any open notice about the router partly down. we have no level for fully down here.

## questions

### does openrouter switch provider by itself?

yes, by default. it turns to the next provider of the same model. switching to another model only happens if you list one.

### why does one model fail while others work?

its provider is in trouble, or it has only one. look at the second row and at the notices.

### is planned maintenance counted?

no. openrouter announces it ahead of time, and we leave it out of the numbers.

## the others right now

- [claude no word](https://dusk.bot/is-claude-down)
- [chatgpt no word](https://dusk.bot/is-chatgpt-down)
- [gemini no word](https://dusk.bot/is-gemini-down)
- [grok no word](https://dusk.bot/is-grok-down)
- [copilot no word](https://dusk.bot/is-copilot-down)
- [claude code no word](https://dusk.bot/is-claude-code-down)
- [codex no word](https://dusk.bot/is-codex-down)
- [cursor no word](https://dusk.bot/is-cursor-down)
- [perplexity no word](https://dusk.bot/is-perplexity-down)
- [openai api no word](https://dusk.bot/is-openai-down)
- [deepseek no word](https://dusk.bot/is-deepseek-down)
- [mistral no word](https://dusk.bot/is-mistral-down)
- [replit no word](https://dusk.bot/is-replit-down)
- [grok bot no word](https://dusk.bot/is-grok-bot-down)

## where this comes from

every line about openrouter is read from `status.openrouter.ai`, about once a minute. the data is openrouter's. dusk bot is not affiliated with openrouter. a status page is written by the company itself and can be late in the first minutes of trouble. we take no reports from visitors.

use it yourself: [json](https://dusk.bot/status/openrouter.json), [rss](https://dusk.bot/status/openrouter.xml) or [a badge for your page](https://dusk.bot/status#badge).
