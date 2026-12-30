---
title: "Groq vs Grok and how to tell them apart"
description: "Groq runs AI models in the cloud. Grok is the chatbot. Find the right website, match your API key to the service and see which models Groq hosts."
url: https://dusk.bot/vs/groq-vs-grok
---

# what's the difference between groq and grok?

groq and grok are unrelated. [9] groq with a q designed the lpu chip and runs open models like gpt-oss in the cloud. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/groq-vs-grok#how-made)

grok with a k is spacexsi's chatbot and model family. [2] [4] go to `grok.com` to chat. [2] for groq's model list and api keys, open `console.groq.com`. [3]

## the short version

### pick groq if

- you're building an app that sends requests to an open model like gpt-oss. [3]
- you want dedicated hardware to run ai models yourself. [5]

### pick grok if

- you want to find out what people are saying about a topic on x. [11]
- you want to upload a pdf and ask questions about it in a conversation. [2]

see also: [grok](https://dusk.bot/glossary/what-does-grok-mean), [grok bot vs grok](https://dusk.bot/vs/grok-bot-vs-grok)

## which service fits the job?

|  | Groq | Grok |
| --- | --- | --- |
| try a prompt [3] [2] | Playground in the groq console | chat on the web or phone |
| pick a model for an app [3] [4] | `openai/gpt-oss-120b`, for example | `grok-4.7` on the xai api |
| work with audio [3] [9] [2] | transcribe recordings with whisper | talk hands-free or upload audio |
| search for information [3] [2] | browser search with gpt-oss | search connected gmail and drive accounts |
| create media [3] [2] [10] | text to speech with orpheus in preview | images in chat, videos on premium, super and ultra |
| read the usage limits [3] [2] | developer plan limits by model, in requests, tokens or audio time | weekly allowance on paid plans |

## i typed groq and wanted grok. where are my chats?

**look at the last letter before `.com`.** if you see **Playground** and **API Keys** together, you're in the groq developer console. [3]

open [grok.com](https://grok.com) and sign in with the account you use on your phone. grok keeps your saved conversations, settings and subscription in sync across the web, iphone and android. [2] private chats don't appear in your history. [12]

already on x? select the **grok icon in the navigation bar**. [13] if you're looking for an alternative to another chat app, compare [grok with chatgpt](https://dusk.bot/vs/grok-vs-chatgpt).

went the other way? if a tutorial asks for `GROQ_API_KEY`, open **API Keys** in the groq console. [3] for the available models, follow **Docs → Getting Started → Models**. [3]

## can you run grok on groq?

**groqcloud lists no grok model as of 29 december 2026.** its production catalog includes gpt-oss and whisper. both listed llama models require enterprise access. [3]

xai has published the weights for grok-1 and grok-2. [14] that makes those older models available to download. calling a model through groqcloud still requires an id from groq's catalog. [3]

if your shell already has `GROQ_API_KEY` set, use groq's command to get the current list. it asks for model names without sending a prompt. [3]

```
curl -X GET "https://api.groq.com/openai/v1/models" \
  -H "Authorization: Bearer $GROQ_API_KEY" \
  -H "Content-Type: application/json"
```

search the result for `grok`. if you need grok 4.7 specifically, its public api id is `grok-4.7` on the xai api. [4]

## which api key goes where?

**keep the key with the provider that issued it.** the keys aren't interchangeable. [3] [15] use `GROQ_API_KEY` with `api.groq.com` and `XAI_API_KEY` with `api.grok.com`. [3] [15]

there's a third name in groq's example that can throw you off. the address contains `/openai/`, and the model name can start with `openai/` too. the request still goes to `api.groq.com` and uses your groq key. [3]

if a request fails after you switch providers, look at the server address and model together. changing the model to `grok-4.7` leaves a request pointed at groq if you kept the old address. [3] [4]

if someone else set up the app, ask them this. leave the key itself out of the message.

```
which provider should i select, what server address should i use, and what's the exact model id?
```

see also: [is groq down right now?](https://dusk.bot/status/groq)

## does a grok subscription pay for groqcloud?

**no. groqcloud has its own console, api keys and prices.** [3] the x subscription's weekly allowance covers eligible grok and grok build usage. [16] once you use it up, further paid usage comes out of additional usage credits. [17]

**for groq**, find the model on the bill. for `openai/gpt-oss-20b`, groq lists $0.17 input and $0.36 output per million tokens. [3] for whisper large v3 turbo, the unit changes to audio time at $0.04 per hour. [3]

**for grok**, open **Settings → Usage** on the web or your phone. [18] the breakdown separates api activity from chat and shows your weekly reset date and time. [18]

below 200k prompt tokens, grok 4.7 api rates per million tokens are $2 for input, $0.50 for cached input and $6 for output. [4]

if you see an extra charge, look under **Billing** for automatic credit purchases. [19] automatic top-ups start only after you turn them on and save the setting. [20] compare [grok plans](https://dusk.bot/ai-plans/grok) before changing yours.

## did nvidia buy groq?

**not the whole company. nvidia licensed its chip design and hired its leaders.** [7] nvidia told business insider that groq is still a separate, independent business. [7]

on 24 december 2025, groq announced a non-exclusive license for its inference technology. [6] business insider put the price at roughly $20 billion. [7] cnbc calls the same deal a purchase of groq's assets, so you may see it described as an acquisition. [8]

that explains why the name turns up on nvidia hardware. on 24 august 2026, cnbc reported that nvidia had started full production of its groq 3 lpx rack. [8] groq says each rack is designed to connect 256 lpu accelerators to nvidia's vera rubin systems. [5]

## how we checked

we read the makers' product guides and groq's hosted model list on 29 december 2026. we compared where requests go and what each service charges for. for the nvidia deal, we used groq's announcement and reporting from cnbc and business insider.

## questions

### did groq object to the name grok?

morph reports that groq founder jonathan ross asked elon musk to rename the chatbot in november 2023 because the names sound alike. [9] the original letter's address now opens groq's blog index. [6]

### is groq faster than grok?

groq lists 1,000 tokens per second for gpt-oss 20b and 500 for gpt-oss 120b. [3] neither figure tells you how long grok takes to answer. the makers don't give a speed comparison on the same model and prompt. [2] [3]

### can i start chatting with grok without paying for api access?

yes. you can start chatting on the free plan. [2] that plan leaves out grok api access. [10] the x subscription's plus plan costs $8 a month and includes api access. [21] [10]

### can i build my app around a groq preview model?

groq recommends preview models for evaluation only. it can withdraw them at short notice. [3] for an app that customers depend on, choose from **production models** instead. [3]

## sources

1. [groq, the inference cloud and the lpu chip](https://groq.com/), checked 29 december 2026
2. [spacexsi, grok chat, phone apps and account sync](https://docs.grok.com/grok/overview.md), checked 29 december 2026
3. [groqcloud, supported models, api requests and rates](https://console.groq.com/docs/models), checked 29 december 2026
4. [spacexsi, grok 4.7 on the xai api](https://docs.grok.com/developers/release-notes.md), checked 29 december 2026
5. [groq, dedicated infrastructure and nvidia groq 3 lpx racks](https://groq.com/platform), checked 29 december 2026
6. [groq blog index, including the december 2025 licensing announcement](https://groq.com/blog/hey-elon-its-time-to-cease-de-grok), checked 29 december 2026
7. [business insider, the licensing deal and groq's remaining cloud business](https://www.businessinsider.com/groq-navigates-ai-cloud-market-shift-after-nvidia-deal-2026-9), checked 29 december 2026
8. [cnbc, nvidia groq 3 lpx production announcement](https://www.cnbc.com/2026/08/24/nvidia-says-groq-racks-will-be-online-this-year-after-20-billion-deal.html), checked 29 december 2026
9. [morph, secondary account of groq's 2023 naming objection](https://www.morphllm.com/groq-vs-grok), checked 29 december 2026
10. [grok pricing, image and video generation by plan](https://grok.com/pricing), checked 29 december 2026
11. [spacexsi: consumer faq](https://spacexsi.com/legal/faq), checked 28 december 2026
12. [spacexsi, private chats and conversation history](https://spacexsi.com/legal/privacy-policy), checked 29 december 2026
13. [where to open grok on x](https://help.x.com/en/using-x/about-grok), checked 29 december 2026
14. [xai on hugging face](https://huggingface.co/xai-org), checked 28 december 2026
15. [grok api server and authentication example](https://docs.grok.com/developers/model-capabilities/text/multi-agent.md), checked 29 december 2026
16. [the x subscription: usage limits](https://docs.x.ai/x-subscription/usage-limits.md), checked 30 december 2026
17. [the x subscription, charges after the weekly allowance runs out](https://docs.grok.com/x-subscription/usage-limits.md), checked 29 december 2026
18. [where to see grok usage on web and mobile](https://docs.grok.com/grok/faq.md), checked 29 december 2026
19. [where grok lists automatic credit purchases](https://grok.com/product/grok/changelog), checked 29 december 2026
20. [the x subscription: prepaid balance](https://docs.x.ai/x-subscription/prepaid-balance.md), checked 30 december 2026
21. [the x subscription: pricing](https://docs.x.ai/x-subscription/pricing.md), checked 30 december 2026

## read next

- [**claude vs chatgpt vs gemini vs grok** one pick per job and a pair worth keeping.](https://dusk.bot/vs/claude-chatgpt-gemini-grok)
- [**grok vs claude** one coding hour, two api bills.](https://dusk.bot/vs/grok-vs-claude)
- [**is grok better than gemini?** pick the one closest to your information.](https://dusk.bot/vs/grok-vs-gemini)
- [**what are the best apps like grok?** where to get news and make a clip for free.](https://dusk.bot/alternatives/grok)
- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
