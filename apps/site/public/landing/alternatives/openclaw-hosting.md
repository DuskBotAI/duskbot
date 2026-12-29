---
title: "VPS for OpenClaw or a Mac mini? Compare hosting costs"
description: "Find the right VPS for OpenClaw. Compare a $12 server, a Mac mini and managed hosting. See which tools stop when your laptop sleeps."
url: https://dusk.bot/alternatives/openclaw-hosting
---

# do i need a vps for openclaw?

you don’t need a vps for openclaw if you can leave a computer awake and online. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/alternatives/openclaw-hosting#how-made)

if your laptop sleeps, a $12 monthly digitalocean droplet with 2 gib of ram can run openclaw’s gateway for chat with a cloud model. [1] [2] the model costs extra if your plan doesn’t cover it. for managed hosting, elestio starts at $16 monthly. hostinger charges $119.76 up front for 24 months. [5] [4]

## the short version

### pick a vps if

- you want openclaw to answer during a power cut at home. the model and files it needs are online. [2] [12]
- you use a hosted model like claude or gpt. the vps only needs to run openclaw and its tools. [2]
- you want to try it for a month without buying hardware. [1]

### pick a computer at home if

- you already have a spare desktop you can leave on. [2]
- you want openclaw to work on local files or use a browser you can watch. [2]
- you plan to run the model at home too. size the computer for the model. a 1 gb vps won’t do. [8]

see also: [openclaw vs nemoclaw](https://dusk.bot/vs/openclaw-vs-nemoclaw)

## how much does openclaw hosting cost for a year?

a 2 gib digitalocean vps costs $144 for a year before backups, at prices on 30 december 2026. [1] openclaw uses the mit licence. the project sells no hosting. [24] [6]

you look after updates, security and backups unless you choose a managed plan. hostinger uses credits for ai requests. budget for top-ups. [4] at elestio your model provider bills you separately. [5]

|  | price | first 12 months | what to plan for |
| --- | --- | --- | --- |
| digitalocean, 2 gib [1] [8] | $12 a month | $144 | a starting point for chat with a hosted model |
| digitalocean, 1 gib [1] [8] | $6 a month | $72 | use swap space and a hosted model |
| hetzner, 8 gb [9] [10] | from €30.49 a month before vat (helsinki) | €365.88 | enough memory to build the docker image from source |
| oracle cloud always free [11] | $0 | $0 | limited availability of free arm servers |
| hostinger managed, 4 gb [4] | $4.99 a month for 24 months | $59.88 of the $119.76 due up front | renews at $9.99 a month for 24 months |
| elestio managed, 4 gb [5] | from $16 a month | from $192 | hourly billing with no long-term commitment |
| your current computer [2] | $0 in hosting fees | $0 | openclaw stops when the computer sleeps |
| raspberry pi [7] | $35 to $80 once | $35 to $80 | choose a 64-bit system and 2 gb of ram or more |
| mac mini, m6 with 16 gb [3] [21] | from $899 at launch | from $899 | keep macos up to date and the mac awake |

## how much ram do i need for an openclaw vps?

**openclaw recommends at least 2 gb of ram for a vps.** the vps runs openclaw’s gateway, which handles your messages. your ai provider runs the cloud model. allow more memory for browser automation, media tools or several busy chat channels. [2]

on digitalocean, pick a basic droplet with a regular cpu. [8] openclaw recommends 1 or 2 virtual cpus and ubuntu lts. [2]

the $6 plan has 1 gib of ram. that clears [openclaw’s minimum](https://dusk.bot/guides/openclaw-system-requirements) of 1 gb. [1] [2] add 2 gb of swap space so linux can use disk space when memory runs low. [8]

after an out-of-memory error on the $6 plan, run `free -h` on the server. a zero total on the `Swap` line means swap is off. if swap is already on, consider the $12 plan. [8] [1]

**why does openclaw’s hetzner guide say 6 gb?** that’s for building the docker image from source. on a smaller server, use openclaw’s prebuilt image. [10]

## what stops working when i close my laptop?

**a vps keeps openclaw’s gateway running, but a sleeping laptop can’t supply its screen, local tools or files.** the gateway owns the workspace on the server. you can pair the laptop as a node for jobs that need the computer itself. [2] [12]

before relying on a [telegram](https://dusk.bot/guides/openclaw-telegram) report, put two test notes in the server workspace. give each a different first line that you haven’t typed in chat.

1. with your laptop awake, ask openclaw for the first line of `morning.txt`.
2. put the laptop to sleep. on your phone, switch to mobile data and start a fresh chat.
3. ask openclaw to open `evening.txt` and return its first line and filename.

if the second reply matches, you’ve tested chat with the laptop asleep. try the scheduled version next. a reply to your message doesn’t tell you where a scheduled job will send its result. [30]

**can the vps use my chatgpt plan?** as of 30 december 2026, openai lists openclaw for eligible go, plus, pro and business accounts. [25] choose **Use your ChatGPT plan** when prompted. requests count against your existing allowance. under **Settings**, open **Usage** and set a weekly cap in **App limits**. [25]

**which computer needs to stay awake?**

- **the vps** keeps the gateway and its workspace available.
- **your laptop** must be awake for tools that use its screen.
- **your phone** can reach the server with the laptop off.

## how much more does managed openclaw cost?

**elestio’s entry plan costs 40 cents more per full month than a 2 gib digitalocean server with basic daily backups.** digitalocean charges 30% of the droplet price for those backups. [16] elestio includes backups and updates in its $16 starting price. [5]

```
daily backups    $12 × 30% =  $3.60
digitalocean   $12 + $3.60 = $15.60
difference    $16 − $15.60 =  $0.40
```

**how long will you keep it?** suppose you need openclaw for a project that could last four months or eight. elestio bills by the hour. hostinger’s lowest advertised monthly price requires paying for two years. [5] [4]

```
4 full months at elestio    4 × $16 =  $64
8 full months at elestio    8 × $16 = $128
hostinger up front      24 × $4.99 = $119.76
hostinger renewal       24 × $9.99 = $239.76
```

at four months, elestio keeps $55.76 in your pocket. at eight, hostinger’s whole first term costs $8.24 less. that compares hosting alone at the listed rates on 30 december 2026. it assumes no refund for unused time.

both hosts handle server security, updates and backups. [4] [5] you still decide which skills to install, which inbox to connect and who can message openclaw.

## do i need a mac mini for openclaw?

**no. a small vps, a home server or a [raspberry pi](https://dusk.bot/guides/openclaw-raspberry-pi) can run openclaw.** you need a mac for imessage and macos-only tools. even then, the gateway can stay on the vps. [2]

- **for imessage**, keep the mac signed in to messages. set `channels.imessage.cliPath` on the gateway to an ssh wrapper that runs `imsg` on the mac. [2]
- **for other mac tools**, pair the mac as a node. it has to be awake when you use those tools. [2]

the [m6 mac mini](https://dusk.bot/guides/openclaw-mac-mini) launched at $899 in the us. [3] [21] that covers almost 75 months of the $12 vps before backups. [1] use the [hosting cost calculator](https://dusk.bot/tools/always-on-cost) to include electricity and your time.

## how do i keep the openclaw dashboard off the public internet?

**keep the gateway on loopback and connect through tailscale serve or an ssh tunnel.** leave port 18789 closed to the public. [12] [10]

secure ssh before installing openclaw. if you use tailscale, test a second ssh session over tailscale before restricting public ssh. [12]

to open the dashboard through an ssh tunnel on the default port, run this on your laptop. replace `user` and `gateway-host` with your ssh username and server address. [22]

```
ssh -N -L 127.0.0.1:18789:127.0.0.1:18789 user@gateway-host
```

1. leave the tunnel open. in a separate session on the server, run `openclaw dashboard --json --browser-only`. [22]
2. open the `browserUrl` on your laptop within ten minutes. keep that link private. [22]

back up the gateway’s state and workspace regularly. on a droplet, run `openclaw backup create --verify` and copy the archive off the server. [8] [12] see [how to limit openclaw’s access](https://dusk.bot/guides/is-openclaw-safe) before connecting accounts.

## can i host openclaw on dusk cloud?

**no. dusk cloud hosts dusk bot, the desktop app we make for running ai bots.** to keep openclaw and let someone else manage the server, choose hostinger or elestio. [4] [5]

if you’re [switching apps](https://dusk.bot/alternatives/openclaw), decide who should pay for the model.

- **ai included.** nous portal plus costs $20 monthly for hosted hermes agent with an ai allowance. [13] hermes imports openclaw memory and skills, but you’ll need to rebuild the schedules. [18]
- **your existing ai plan.** you can sign in to chatgpt or claude in dusk bot, subject to your provider’s terms. ai usage stays on your provider’s bill. [15] [19] you can also start with the free models in the desktop app or dusk cloud. [15] [14]

for personal use, running the app on your computer costs $0. routines stop when it sleeps. [19] [20] you can also install it on your own ubuntu server and supply the ai yourself. [28]

dusk cloud plus costs $20 monthly for personal use as of 30 december 2026. [26] each bot gets its own desktop. the computer sleeps when idle and wakes in seconds. [27] [14] pair your phone to text your bots with your laptop off. [29]

the importer reads openclaw’s memory, skills and routine list on the same computer. it skips logins and keys. it can’t reach directly into a hosted openclaw installation. if you need whatsapp, keep openclaw or choose hermes. [24] [13]

see also: [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent)

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

in dusk bot, open settings and choose computer to see where your bots run.

## how we checked

we compared prices in us dollars and euros on 30 december 2026, before tax. the mac mini uses apple’s us launch price. [21] the first year covers 12 months at the listed rate or the cost of buying the hardware. for hostinger, we show how much of the two-year payment covers the first year.

the table excludes electricity, your time and optional backups. the hetzner row uses its regular performance line in helsinki. prices vary by location. [9] hetzner also lists an 8 gb server from €8.99 a month, but it was marked not available when we looked. [23] we haven’t run openclaw on every machine listed.

## questions

### what’s the cheapest way to run openclaw all day?

a computer you already leave on costs $0 in new hardware. [2] oracle cloud’s always free arm tier also costs $0. if oracle runs out of capacity, try another availability domain or try again later. [11]

digitalocean’s $6 plan is the cheapest paid vps here without a long commitment. [1]

### can i run openclaw on a raspberry pi?

yes. use a pi 4 or 5 with at least 2 gb of ram and a 64-bit operating system. the pi runs the gateway and a cloud provider runs the model. on a 2 gb pi, add swap space. [7]

### will openclaw still answer if i close my laptop?

yes, if the gateway runs on a vps or another computer that stays online. a laptop gateway stops when the laptop sleeps. [2] a vps can still answer chats through a cloud model, but it loses access to any tools on the sleeping laptop. [12] [2]

### does turning off a digitalocean droplet stop the bill?

no. digitalocean keeps charging for a powered-off droplet because it reserves the resources for you. [17] before you delete it, save a verified backup somewhere else. [8] deleting the droplet ends the server charge. [17]

## sources

1. [digitalocean droplet prices](https://www.digitalocean.com/pricing/droplets), checked 30 december 2026
2. [openclaw faq: hardware and hosting](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 30 december 2026
3. [apple mac mini](https://www.apple.com/shop/buy-mac/mac-mini), checked 30 december 2026
4. [hostinger managed openclaw](https://www.hostinger.com/managed-openclaw), checked 30 december 2026
5. [elestio openclaw](https://elest.io/open-source/openclaw), checked 30 december 2026
6. [openclaw faq: what it is and who funds it](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 30 december 2026
7. [openclaw on a raspberry pi](https://docs.openclaw.ai/install/raspberry-pi), checked 30 december 2026
8. [openclaw on digitalocean](https://docs.openclaw.ai/install/digitalocean), checked 30 december 2026
9. [hetzner cloud prices](https://www.hetzner.com/cloud/regular-performance/), checked 30 december 2026
10. [openclaw on hetzner](https://docs.openclaw.ai/install/hetzner), checked 30 december 2026
11. [openclaw on oracle cloud](https://docs.openclaw.ai/install/oracle), checked 30 december 2026
12. [openclaw on a linux server](https://docs.openclaw.ai/vps), checked 30 december 2026
13. [hermes agent and nous portal plans](https://hermesagent.com/), checked 30 december 2026
14. [dusk bot: dusk cloud](https://dusk.bot/docs/dusk-cloud)
15. [dusk bot on your computer and your choice of ai](https://dusk.bot/docs/getting-started)
16. [digitalocean backup prices](https://docs.digitalocean.com/products/backups/details/pricing/), checked 30 december 2026
17. [digitalocean droplet billing](https://docs.digitalocean.com/products/droplets/details/pricing/), checked 30 december 2026
18. [hermes agent’s openclaw import guide](https://hermesagent.com/docs/guides/migrate-from-openclaw), checked 30 december 2026
19. [dusk bot account and billing](https://dusk.bot/docs/account-and-billing)
20. [dusk bot routines](https://dusk.bot/docs/routines)
21. [apple’s us starting price for the m6 mac mini](https://www.apple.com/newsroom/2026/09/the-new-mac-mini-and-mac-studio-are-available-today/), checked 30 december 2026
22. [openclaw remote access and dashboard pairing](https://docs.openclaw.ai/gateway/remote), checked 30 december 2026
23. [hetzner cost-optimized cloud prices](https://www.hetzner.com/cloud/cost-optimized/), checked 30 december 2026
24. [openclaw license and supported channels](https://github.com/openclaw/openclaw), checked 30 december 2026
25. [openai on using a chatgpt plan with another app](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
26. [dusk bot pricing](https://dusk.bot/pricing)
27. [dusk bot computer access](https://dusk.bot/docs/computer)
28. [dusk bot on your own server](https://dusk.bot/docs/your-own-server)
29. [dusk bot on your phone](https://dusk.bot/docs/phone)
30. [openclaw automations and delivery](https://docs.openclaw.ai/automation/cron-jobs), checked 30 december 2026

## read next

- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
