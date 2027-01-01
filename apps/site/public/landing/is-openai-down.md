---
title: "OpenAI status: is the OpenAI API down right now?"
description: "Live OpenAI API status: responses, chat completions, realtime, images, files and batch. Read from OpenAI's status page, with 90 days of incidents."
url: https://dusk.bot/is-openai-down
---

# is the openai api down?

**we can't tell** yet.

openai's status page has not answered us yet. open it yourself with the link below.

[see openai's status page](https://status.openai.com)

## part by part

- **responses**: the main way apps call the models. now: no word
- **chat completions**: the older call many apps still use. now: no word
- **realtime and audio**: voice in and out. now: no word
- **images**: making pictures from code. now: no word
- **embeddings, files and batch**: the background jobs. now: no word
- **agents**: hosted agents and tools. now: no word
- **platform sign-in**: the dashboard, not your running keys. now: no word

## if it still doesn't work for you

1. read the code. 401 is your key, 429 is your limit or an empty balance, and 500 or 503 is their side.
2. send one tiny request with curl from another network. it tells you in seconds whose problem it is.
3. look at your usage page. a monthly budget you set yourself also stops calls.

## work that is not tied to one ai

in dusk bot, every bot has its own model, and you can change it at any time. when the openai api stops, switch that bot to another ai you are signed in to. it keeps its chats, files and memory. you make the switch yourself: it does not happen on its own.

[how a bot changes its model](https://dusk.bot/docs/bots)

## no record yet

we have not read openai's status page yet, so there is nothing to count. come back in a minute.

## the api is not chatgpt

**openai reports the api and chatgpt as two groups, and one can fail without the other.** if a person cannot open chatgpt, look at [the chatgpt page](https://dusk.bot/is-chatgpt-down). if an app you use says its ai is unavailable, this is the right one.

## what the percentages leave out

**openai's page gives an uptime figure averaged over every plan and model.** it says so itself, in small print. a bad hour for one model barely moves it. the days and lengths here are counted from the notices instead.

## questions

### what is the difference between a 429 and a 503?

a 429 is about you: too many requests, or no credit left. a 503 is about them: the servers are too busy. only the second one counts as trouble here.

### do my api keys work when sign-in is down?

as a rule, yes. platform sign-in is the dashboard. a running key does not go through it.

### can i get this as data?

yes. add .json to the short address: /status/openai.json. it needs no key.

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
- [deepseek no word](https://dusk.bot/is-deepseek-down)
- [openrouter no word](https://dusk.bot/is-openrouter-down)
- [mistral no word](https://dusk.bot/is-mistral-down)
- [replit no word](https://dusk.bot/is-replit-down)
- [grok bot no word](https://dusk.bot/is-grok-bot-down)

## where this comes from

every line about the openai api is read from `status.openai.com`, about once a minute. the data is openai's. dusk bot is not affiliated with openai. a status page is written by the company itself and can be late in the first minutes of trouble. we take no reports from visitors.

use it yourself: [json](https://dusk.bot/status/openai.json), [rss](https://dusk.bot/status/openai.xml) or [a badge for your page](https://dusk.bot/status#badge).
