---
title: "How to set up OpenClaw web search with or without an API key"
description: "Set up OpenClaw web search with DuckDuckGo or Brave, see which provider handles your queries and learn how a snippet can hide instructions."
url: https://dusk.bot/guides/openclaw-web-search
---

# how do i set up openclaw web search?

openclaw web search lets your ai assistant look up current information while you chat. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-web-search#how-made)

pick duckduckgo for occasional searches without an api key, or brave search if you need date filters. [1] [2] install the matching plugin and select it under **settings → search**. brave needs its own key. [2] if your model already searches the web, leave **automatic** on and skip the install. [3]

## which search provider should i choose in openclaw?

if openclaw shows **native search**, your model handles the lookup. otherwise, `web_search` can send your query to a provider you choose. [3]

open **settings → search** as a gateway administrator to see which service your agent and model use. once you've installed the plugin you want, select the provider there or in the terminal. [3]

setup command from the docs, read 28 december 2026. [3]

```
openclaw configure --section web
```

| what you need | what to choose in openclaw | what to watch for |
| --- | --- | --- |
| search through your model [3] | automatic, if you see native search | no separate search key. the model provider can still charge for searches |
| occasional lookups [1] | duckduckgo, no account or key | the unofficial plugin reads search pages. a layout change or a captcha can stop it |
| results from a date range [2] [12] | brave search, with a brave api key | you can narrow results by country and language too. searches use brave credits |
| passages from several sources [4] | `parallel-free`, no key | select it yourself. `parallel` needs a key and allows more requests |
| a search engine you host [5] | searxng, no key | enable json results on your server. the engines it queries still see your search terms |
| a site filter without a key [6] | `tinyfish-free` | tinyfish limits how often you can search. its page reader needs a key |
| the text at a known url [8] | `web_fetch`, no search provider needed | the built-in reader skips javascript and can't sign in for you |
| read-only research [3] [9] | a separate agent with only `web_search` | a snippet can hide instructions. keep the agent from sending messages or running commands |

see also: [openclaw with gemini](https://dusk.bot/guides/openclaw-gemini)

## how do i set up duckduckgo or brave search in openclaw?

install the plugin you want on the computer running the openclaw gateway. that's the service that connects your chats to providers. [14] plugins run with the gateway's permissions, so match the full package name to avoid look-alikes. [10]

for **duckduckgo**, install openclaw's unofficial plugin. [1]

```
openclaw plugins install @openclaw/duckduckgo-plugin
```

choose `duckduckgo` under **settings → search**. **automatic** never picks duckduckgo. [3] [1]

installing a ready search plugin while the gateway runs can replace your current search provider. read the install result to see what changed and how to switch back. [15]

for **brave search**, install openclaw's brave plugin. [2]

```
openclaw plugins install @openclaw/brave-plugin
```

choose **search** in the brave search api dashboard and generate a key. in openclaw, select `brave` under **settings → search** and enter the key. [2] [3]

if you use environment variables, set `BRAVE_API_KEY` where the gateway runs. for a gateway service, you can put it in `~/.openclaw/.env` on that computer. [3]

## how can i tell if openclaw is searching the web?

in **settings → search**, use **test search** to send a real query to your provider at its usual rate. **configured** only means openclaw has the settings. even a bad key can look configured. [3]

for a model with native search, choose **test in chat**. openclaw opens a draft and waits for you to send it. [3]

from a terminal on the gateway computer, you can see which providers are available and which one openclaw selected. [13]

```
openclaw infer web providers --json
```

to see what the provider returns without asking the assistant to write an answer, send a query directly. normal charges apply. [13] [3]

```
openclaw infer web search --query "OpenClaw docs" --json
```

## why is web search missing or using the wrong provider?

openclaw leaves `web_search` out of the agent's tools if you haven't set up a provider and the model has no search of its own. [3]

- **search is unavailable.** look for a missing plugin or key. if you recently [switched models](https://dusk.bot/guides/best-model-for-openclaw), see whether the new model has native search. [3]
- **search is disabled.** setting `tools.web.search.enabled` to `false` turns off both kinds of search. denying `web_search` in the agent's tool policy can also block native search. [3]
- **openclaw ignores my brave key.** on automatic, native search takes priority. that includes claude through anthropic's direct messages api, where anthropic bills per search. select `brave` to use your brave key instead. [3]
- **the provider changes after an error.** if openclaw picks a provider automatically, it can try the next one. if you pick a provider by name, a failure stops the search. that matters when you want to control who receives your query. [3]

## how can a search result hide instructions if i never open the link?

openclaw can show your assistant the title and snippet before anyone opens the link. [3] if your assistant only chats with you and searches the web, results are the main way a stranger can reach it. [9]

say you ask for a shop's return address. a search result lists the warehouse, then asks your assistant to email your receipt to confirm the purchase. you never asked anyone to send a receipt.

that's indirect prompt injection. openclaw marks results as untrusted, but the model can still mistake a request in a snippet for yours. [9]

the risk depends on what else the agent can do. by default, an openclaw agent with `exec` can run commands on the gateway computer without asking. those commands can change or delete files. [11]

give a separate research agent only `web_search`. [limit its permissions](https://dusk.bot/guides/is-openclaw-safe) so it can't read private files, send messages or run commands. even a summary can carry the hidden request. review the source yourself before asking another agent to act. [9] [10]

see also: [prompt injection](https://dusk.bot/glossary/prompt-injection)

## questions

### do i need a separate openclaw search api key?

no. if a search provider needs a key, you get it from that provider. [3] even within one plugin, the choice matters. select `firecrawl-free` to search without a key. the `firecrawl` provider and the separate `firecrawl_search` tool both need a firecrawl key. [7]

### does brave search cost extra in openclaw?

you pay only if you buy extra credits. brave asks for a credit card to prevent abuse. [12] brave's monthly credit covers 1,000 requests if you spend it all on the search plan. [2]

### why does openclaw keep returning the same search results?

openclaw caches web search results locally for 15 minutes by default. if you need a fresh lookup sooner, set `tools.web.search.cacheTtlMinutes` to `0`. repeated searches can then use more of your provider's credits. [3] [2]

### can openclaw read a page that needs a login?

yes, with a browser signed in to the site. [8] new automatic pairings with [openclaw's browser relay](https://dusk.bot/guides/openclaw-browser-relay) expose every eligible tab in that chrome profile. switch to **selected tabs** in the extension settings and move only the tab you need into the openclaw group. [16]

## sources

1. [openclaw on duckduckgo setup and limits](https://docs.openclaw.ai/tools/duckduckgo-search), checked 28 december 2026
2. [openclaw on the brave search plugin, keys and filters](https://docs.openclaw.ai/tools/brave-search), checked 28 december 2026
3. [openclaw web search settings and provider selection](https://docs.openclaw.ai/tools/web.md), checked 28 december 2026
4. [openclaw on parallel search with and without a key](https://docs.openclaw.ai/tools/parallel-search), checked 28 december 2026
5. [openclaw on running searxng](https://docs.openclaw.ai/tools/searxng-search), checked 28 december 2026
6. [openclaw on tinyfish search and page fetching](https://docs.openclaw.ai/tools/tinyfish), checked 28 december 2026
7. [openclaw on firecrawl tools and key requirements](https://docs.openclaw.ai/tools/firecrawl), checked 28 december 2026
8. [openclaw on reading a url with web fetch](https://docs.openclaw.ai/tools/web-fetch), checked 28 december 2026
9. [openclaw on prompt injection and separate reader agents](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 28 december 2026
10. [openclaw on plugin access and tool permissions](https://docs.openclaw.ai/gateway/security/tool-permissions), checked 28 december 2026
11. [openclaw on command execution and default approvals](https://docs.openclaw.ai/tools/exec), checked 28 december 2026
12. [brave search api credits and payment terms](https://brave.com/search/api/), checked 28 december 2026
13. [openclaw commands for listing and querying search providers](https://docs.openclaw.ai/cli/infer), checked 28 december 2026
14. [how the openclaw gateway connects chats and providers](https://docs.openclaw.ai/concepts/architecture), checked 28 december 2026
15. [openclaw: manage plugins](https://docs.openclaw.ai/plugins/manage-plugins), checked 28 december 2026
16. [openclaw: chrome extension](https://docs.openclaw.ai/tools/chrome-extension.md), checked 28 december 2026

## read next

- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**google ai vs chatgpt** when to search and when to stay in chat.](https://dusk.bot/vs/google-ai-vs-chatgpt)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
