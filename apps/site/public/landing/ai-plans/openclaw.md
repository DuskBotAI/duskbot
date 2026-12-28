---
title: "OpenClaw pricing for self-hosting, ChatGPT and API use"
description: "OpenClaw is free. Hostinger's VM 1 renews at $9.99 a month. Compare the total with ChatGPT Plus and the API cost of a daily or hourly briefing."
url: https://dusk.bot/ai-plans/openclaw
---

# how much does openclaw cost per month?

openclaw has no subscription fee. running it on your own laptop with chatgpt plus costs $20 a month in total. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/openclaw#how-made)

with hostinger's managed vm 1, the total averages $24.99 a month for the prepaid term and $29.99 at renewal. [3] these totals assume you stay within your plus allowance and skip paid tools. if you use an api key instead, your model provider bills by usage. [4]

## what does hostinger charge up front for openclaw?

| plan | first 24 months | after that | usage | last read |
| --- | --- | --- | --- | --- |
| on your own computer [1] [4] | - | - | no fee for the app; the model bills you | 28 dec 2026 |
| hostinger managed, vm 1 [3] | $4.99 a month, $119.76 up front | $9.99 a month | 1 vcpu, 4 gb ram, 40 gb disk | 28 dec 2026 |
| hostinger managed, vm 2 [3] | $6.99 a month, $167.76 up front | $12.99 a month | 2 vcpu, 6 gb ram, 80 gb disk | 28 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**hostinger charges $119.76 up front for vm 1.** that's 24 months of hosting at $4.99 a month. at $9.99 a month, the next full term costs $239.76 up front. [3]

if you also sign up for chatgpt plus today, budget $139.76 for both payments. only the first month of plus is in that total. [2]

see also: [openclaw, clawdbot and moltbot](https://dusk.bot/guides/openclaw-clawdbot-moltbot-explained), [openclaw vs manus](https://dusk.bot/vs/openclaw-vs-manus), [openclaw vs n8n](https://dusk.bot/vs/openclaw-vs-n8n)

## what if i already pay for chatgpt plus?

**you can use your existing chatgpt plus allowance in openclaw.** [1] [5] the totals below include your subscription. if you stay on plus, only the hosting cost is new. openai bills api usage separately. [6]

| hosting at renewal | chatgpt plan | monthly total |
| --- | --- | --- |
| your laptop ($0) | plus ($20) | $20 |
| vm 1 ($9.99) | plus ($20) | $29.99 |
| vm 2 ($12.99) | plus ($20) | $32.99 |
| vm 2 ($12.99) | pro 100 ($100) [7] | $112.99 |

if openclaw uses up your weekly allowance by thursday, a bigger server won't help. to set a cap, open **settings** in chatgpt and choose **usage**. under **app limits**, select a percentage for openclaw and save. [5]

leave credit use off if you want apps to stop when your plan allowance runs out. [8]

## how much does openclaw cost with an api key?

**one morning briefing in our example costs $0.10 on claude sonnet 5.6 and under a cent on gpt-6 luna.** [9] [10]

we assume 150,000 input tokens per run, with 80% cached, and 3,000 output tokens. we round the monthly cost after adding up the runs.

| how often you run the briefing | runs in 30 days | claude sonnet 5.6 | gpt-6 luna |
| --- | --- | --- | --- |
| once a day | 30 | $3.06 | $0.17 |
| every hour | 720 | $73.44 | $4.10 |
| every 10 minutes | 4,320 | $440.64 | $24.62 |

in this example, 98 briefings on sonnet cost more than a month of vm 1 at renewal. if you only read the briefing over breakfast, run it once each morning.

see also: [hermes agent pricing](https://dusk.bot/ai-plans/hermes-agent)

## do i need a vps to run openclaw?

| the rule | in their words | last read |
| --- | --- | --- |
| the least [1] | "Absolute minimum: 1 vCPU, 1 GB RAM, ~500 MB disk." | 28 dec 2026 |
| what to rent [1] | "Recommended: 1-2 vCPU, 2 GB or more RAM." | 28 dec 2026 |
| on a laptop [1] | "A laptop Gateway stops when the machine sleeps, reboots, or loses its network." | 28 dec 2026 |

**no. your laptop is enough if you only use openclaw at your desk.** for a briefing that arrives before you open your laptop, use a computer that stays awake and online. [1]

hostinger's vm 1 meets openclaw's recommendations. consider vm 2 if browser tasks or several chat channels leave you short of memory. [1] [3]

## how can i see what openclaw is spending?

**send `/usage cost` in an openclaw chat for a quick estimate.** for a weekly breakdown, open **usage** in openclaw's control panel. select the dates and compare totals by agent and model. if openclaw flags missing prices, use your provider's bill. [4]

"Every reply or tool call runs on the current model provider. This is the main source of cost." [4]

for a news briefing, your search provider can charge for finding the articles even if chatgpt covers the summary. [4]

## when is managed openclaw hosting worth it?

**choose [managed openclaw hosting](https://dusk.bot/alternatives/openclaw-hosting) if you need whatsapp and want someone else to run the server.** if you host it yourself, allow time for updates and restarting a stalled gateway. [3]

we make dusk bot, a desktop app for running ai bots. it can import openclaw bots from the same computer and keep their telegram or discord connections. dusk bot supports fewer chat channels than openclaw and has no whatsapp. [1]

dusk bot is free for personal use on your computer. work requires a license. [11] [dusk cloud plus](https://dusk.bot/pricing) costs extra and covers hosting, maintenance and daily backups. [12]

## questions

### is openclaw free?

yes. the openclaw software is free. your bill depends on where you host it and which models and tools you use. [4]

### what's the cheapest way to run openclaw?

run openclaw on your own computer. use a local model if the machine can handle it, or stay within an existing subscription. openclaw stops when the computer sleeps. [1]

### can i use chatgpt with openclaw without an api key?

yes. to connect your subscription from the terminal, run `openclaw models auth login --provider openai` and sign in with chatgpt. [1]

### does hostinger include ai credits for openclaw?

yes. hostinger includes credits with managed openclaw. when they run out, you can buy more in the dashboard. [3]

## sources

1. [openclaw docs: providers and hosting](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
2. [chatgpt pricing](https://chatgpt.com/pricing/), checked 28 december 2026
3. [hostinger: managed openclaw](https://www.hostinger.com/managed-openclaw), checked 28 december 2026
4. [openclaw docs: api usage and costs](https://docs.openclaw.ai/reference/api-usage-costs), checked 28 december 2026
5. [openai docs: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
6. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
7. [openai help: about chatgpt pro tiers](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers), checked 28 december 2026
8. [openai help: your chatgpt plan in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites), checked 28 december 2026
9. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 28 december 2026
10. [openai api pricing](https://developers.openai.com/api/docs/pricing.md), checked 28 december 2026
11. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
12. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)

## read next

- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**what is the best model for openclaw?** compare the cost of the same job on each model.](https://dusk.bot/guides/best-model-for-openclaw)
- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what are the best free and paid grok bot alternatives?** what it costs and which chats come with you.](https://dusk.bot/alternatives/grok-bot)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
