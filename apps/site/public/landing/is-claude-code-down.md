---
title: "Is Claude Code down? Live Claude Code status by part"
description: "Whether Claude Code is down right now, and if the cause is the tool, the Claude API or sign-in. Read from Anthropic's status page, with what to try."
url: https://dusk.bot/is-claude-code-down
---

# is claude code down?

**we can't tell** yet.

anthropic's status page has not answered us yet. open it yourself with the link below.

[see anthropic's status page](https://status.claude.com)

## part by part

- **claude code**: the terminal tool, the editor add-ons and cloud sessions. now: no word
- **claude api**: the models it calls, and all of it if you use a key. now: no word
- **claude.ai**: where a subscription signs in. now: no word

## if it still doesn't work for you

1. run `/doctor` inside claude code. it checks the install, settings and extensions and offers fixes.
2. if it will not start at all, run `claude doctor` from your shell.
3. "you've hit your session limit" is your plan, and it [ends at a set time](https://dusk.bot/tools/usage-reset). a 500 or 529 is their side. "request rejected (429)" can be a temporary capacity issue, or a stray api key: `/status` shows which login is in use.

## work that is not tied to one ai

in dusk bot, every bot has its own model, and you can change it at any time. when claude code stops, switch that bot to another ai you are signed in to. it keeps its chats, files and memory. you make the switch yourself: it does not happen on its own.

[how a bot changes its model](https://dusk.bot/docs/bots)

## no record yet

we have not read anthropic's status page yet, so there is nothing to count. come back in a minute.

## three things have to be up

**claude code leans on the claude api for every answer, and on claude.ai to sign in with a plan.** so it can fail while its own row is fine. read the rows in order: the tool, then the models, then the sign-in.

## terminal and cloud fail differently

**the terminal tool runs on your computer and only the answers come from anthropic.** cloud sessions run on anthropic's machines, so files and long jobs can be affected too. notices about "claude code on the web" are about the second kind.

## questions

### claude works but claude code does not. why?

cloud sessions, the login and the tool itself have trouble of their own. look at the first row, then run /doctor.

### do i lose my session when claude code goes down?

a terminal session is kept on your computer. run claude --resume in the same folder to pick it up.

### can i keep working during an outage?

with another model from another company, yes. a bot or tool that is tied to claude alone has to wait.

## the others right now

- [claude no word](https://dusk.bot/is-claude-down)
- [chatgpt no word](https://dusk.bot/is-chatgpt-down)
- [gemini no word](https://dusk.bot/is-gemini-down)
- [grok no word](https://dusk.bot/is-grok-down)
- [copilot no word](https://dusk.bot/is-copilot-down)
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

every line about claude code is read from `status.claude.com`, about once a minute. the data is anthropic's. dusk bot is not affiliated with anthropic. a status page is written by the company itself and can be late in the first minutes of trouble. we take no reports from visitors.

use it yourself: [json](https://dusk.bot/status/claude-code.json), [rss](https://dusk.bot/status/claude-code.xml) or [a badge for your page](https://dusk.bot/status#badge).
