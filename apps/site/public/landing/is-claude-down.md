---
title: "Is Claude down? Live Claude status, checked every minute"
description: "Whether Claude is down right now, part by part: claude.ai, the API, Claude Code and Cowork. Read from Anthropic's own status page, with 90 days of outages."
url: https://dusk.bot/is-claude-down
---

# is claude down?

**we can't tell** yet.

anthropic's status page has not answered us yet. open it yourself with the link below.

[see anthropic's status page](https://status.claude.com)

## part by part

- **claude.ai**: the website and the desktop and phone apps. now: no word
- **claude api**: what other apps and api keys use. now: no word
- **claude code**: the coding tool, in the terminal and on the web. now: no word
- **claude cowork**: the agent that works in your files. now: no word
- **claude console**: keys, billing and logs for developers. now: no word

## if it still doesn't work for you

1. look for a usage message before you blame the servers. a full five-hour limit also stops replies, and [this tool works out when it ends](https://dusk.bot/tools/usage-reset).
2. open claude.ai in a private window. if it works there, an extension or an old cookie is the problem.
3. try your phone on mobile data. if that works, the trouble is your network or vpn.

## work that is not tied to one ai

in dusk bot, every bot has its own model, and you can change it at any time. when claude stops, switch that bot to another ai you are signed in to. it keeps its chats, files and memory. you make the switch yourself: it does not happen on its own.

[how a bot changes its model](https://dusk.bot/docs/bots)

## no record yet

we have not read anthropic's status page yet, so there is nothing to count. come back in a minute.

## why claude can be up and still fail for you

**many claude notices are about a model, not the whole service.** a typical title reads "elevated errors for" and then a model's name. anthropic marks claude.ai, the api, claude code and cowork together when that happens, because all of them call the same models.

so a red row does not always mean a blank page. it can mean one model in the picker fails while the next one answers.

## app trouble and api trouble

**sign-in and billing notices are usually about claude.ai alone.** notices about connectors, such as gmail or google calendar, can also name claude code and cowork. api errors have their own codes. 500 and 529 are on anthropic's side: an error in its systems, or too many people at once. 429 is a rate limit on your key.

## questions

### what does error 529 from claude mean?

it is anthropic's code for overloaded: too many people at once. wait a few minutes, or pick another model, since each one has its own room. it is not your usage limit. a 500 is also on their side.

### is claude down or did i hit my limit?

a limit shows a message with the time it ends, and settings, usage shows the same. an outage shows a plain error or no reply at all, and usually several rows above turn at once.

### does a claude outage stop claude code too?

often, yes. claude code calls the same models. it has its own row and [its own page](https://dusk.bot/is-claude-code-down), because its cloud sessions can fail while the chat works.

## the others right now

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
- [openrouter no word](https://dusk.bot/is-openrouter-down)
- [mistral no word](https://dusk.bot/is-mistral-down)
- [replit no word](https://dusk.bot/is-replit-down)
- [grok bot no word](https://dusk.bot/is-grok-bot-down)

## where this comes from

every line about claude is read from `status.claude.com`, about once a minute. the data is anthropic's. dusk bot is not affiliated with anthropic. a status page is written by the company itself and can be late in the first minutes of trouble. we take no reports from visitors.

use it yourself: [json](https://dusk.bot/status/claude.json), [rss](https://dusk.bot/status/claude.xml) or [a badge for your page](https://dusk.bot/status#badge).
