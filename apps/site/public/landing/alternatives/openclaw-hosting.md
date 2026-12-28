---
title: "VPS for OpenClaw or a Mac mini? Compare hosting costs"
description: "Compare a $12 OpenClaw VPS with a Mac mini and managed hosting. See how much RAM you need, what backups cost and how much you pay at renewal."
url: https://dusk.bot/alternatives/openclaw-hosting
---

# do i need a vps for openclaw?

you don’t need a vps for openclaw if you can leave a computer awake and online. [2] we make dusk bot for people who want separate bots in a desktop app. [15]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/alternatives/openclaw-hosting#how-made)

if your laptop sleeps, run openclaw on digitalocean’s 2 gb vps for $12 a month. [1] that’s enough for chat with a cloud model. [2] for managed hosting, elestio starts at $16 a month. [5] hostinger charges $119.76 up front for 24 months. [4]

## the short version

### pick a vps if

- you need openclaw to answer even during a power cut or internet outage at home. [2]
- you use a hosted model like claude or gpt. the vps only needs to run openclaw and its tools. [2]
- you want to try it for a month without buying hardware. [1]

### pick a computer at home if

- you already have a spare desktop you can leave on. [2]
- you want openclaw to work on local files or use a browser you can watch. [2]
- you plan to run the model at home too. size the computer for the model. a 1 gb vps won’t do. [8]

see also: [openclaw vs nemoclaw](https://dusk.bot/vs/openclaw-vs-nemoclaw)

## how much does openclaw hosting cost for a year?

a 2 gb digitalocean vps costs $144 a year before backups. [1] openclaw is free under the mit licence. the project sells no hosting. [6]

you handle updates, security and backups unless you choose a managed plan. budget separately for the model. hostinger includes some ai credits. [4]

|  | price | first 12 months | what to plan for |
| --- | --- | --- | --- |
| digitalocean, 2 gb [1] [8] | $12 a month | $144 | a starting point for chat with a hosted model |
| digitalocean, 1 gb [1] [8] | $6 a month | $72 | use swap space and a hosted model |
| hetzner, 8 gb [9] [10] | from €30.49 a month before vat (helsinki) | €365.88 | enough memory to build the docker image from source |
| oracle cloud always free [11] | $0 | $0 | limited availability of free arm servers |
| hostinger managed, 4 gb [4] | $4.99 a month for 24 months | $59.88 of the $119.76 due up front | renews at $9.99 a month for 24 months |
| elestio managed, 4 gb [5] | from $16 a month | from $192 | hourly billing with no long-term commitment |
| your current computer [2] | $0 in hosting fees | $0 | openclaw stops when the computer sleeps |
| raspberry pi [7] | $35 to $80 once | $35 to $80 | choose a 64-bit system and 2 gb of ram or more |
| mac mini, m6 with 16 gb [3] [21] | from $899 | from $899 | keep macos up to date and the mac awake |

see also: [openclaw on a mac mini](https://dusk.bot/guides/openclaw-mac-mini)

## how much ram do i need for an openclaw vps?

**openclaw recommends at least 2 gb of ram for a vps.** the vps runs openclaw’s gateway, which handles your messages. your ai provider runs the cloud model. allow more memory for browser automation, media tools or several busy chat channels. [2]

on digitalocean, pick a basic droplet with a regular cpu. [8] openclaw recommends 1 or 2 virtual cpus and ubuntu lts. [2]

the $6 plan has 1 gb of ram, openclaw’s minimum. [1] [2] add 2 gb of swap space so linux can use disk space when memory runs low. [8]

after an out-of-memory error on the $6 plan, run `free -h` on the server. a zero total on the `Swap` line means swap is off. if swap is already on, consider the $12 plan. [8] [1]

**why does openclaw’s hetzner guide say 6 gb?** that’s for building the docker image from source. on a smaller server, use openclaw’s prebuilt image. [10]

## how much more does managed openclaw cost?

**elestio’s entry plan costs 40 cents more a month than a 2 gb digitalocean vps with daily backups.** digitalocean’s basic daily backup plan adds 30% to the server price. [16] elestio includes backups and updates in its $16 starting price. [5]

```
daily backups    $12 × 30% =  $3.60
digitalocean   $12 + $3.60 = $15.60
difference    $16 − $15.60 =  $0.40
```

for a short trial, choose elestio. it bills by the hour. [5] if you expect to stay for two years, hostinger costs less than either option. [4]

```
first term   24 × $4.99 = $119.76 up front
renewal      24 × $9.99 = $239.76
```

hostinger and elestio handle server security, updates and backups. [4] [5] you still decide which skills to install, which inbox to connect and who can message openclaw.

## what else can i use instead of managed openclaw hosting?

**dusk cloud runs your dusk bots on a computer we look after, from $20 a month.** pick it if you want a hosted agent and don't need it to be openclaw. it sleeps when idle, wakes up in seconds and includes daily backups. [14] your ai provider bills you separately. [19]

if openclaw runs on the same computer as dusk bot, the app can bring its bots in, with their memory, skills and routine list. it can't read an openclaw that lives on a host's server.

if you want ai usage in the price, hermes agent's $20 plan includes it. [13] if you rely on whatsapp, stay with openclaw or pick hermes. dusk bot doesn't support it.

## do i need a mac mini for openclaw?

**no. a small vps, a home server or a raspberry pi can run openclaw.** you need a mac for imessage and macos-only tools. even then, the gateway can stay on the vps. [2]

- **for imessage**, keep the mac signed in to messages. set `channels.imessage.cliPath` on the gateway to an ssh wrapper that runs `imsg` on the mac. [2]
- **for other mac tools**, pair the mac as a node. it has to be awake when you use those tools. [2]

the m6 mac mini starts at $899. [3] [21] that pays for a little over six years of the $12 vps. [1] use the [hosting cost calculator](https://dusk.bot/tools/always-on-cost) to include electricity and your time.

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

**no. dusk cloud runs dusk bot.** [14] to keep your openclaw setup and have someone else maintain the server, choose hostinger or elestio. [4] [5]

if you’re open to [switching apps](https://dusk.bot/alternatives/openclaw), hermes agent includes hosting and ai usage on nous portal plus for $20 a month. [13] it can import openclaw’s memory and skills. you’ll need to recreate scheduled jobs. [18]

dusk bot can use your existing chatgpt or claude plan. [15] the desktop app costs $0 for personal use. routines stop when your computer sleeps. [19] [20]

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

in dusk bot, open settings and choose computer to see where your bots run.

## how we checked

we compared prices in us dollars and euros on 28 december 2026, before tax. the first year covers 12 months at the listed rate or the cost of buying the hardware. for hostinger, we show how much of the two-year payment covers the first year.

the table excludes electricity, your time and optional backups. the hetzner row uses its regular performance line in helsinki. other locations cost more. [9] hetzner also lists an 8 gb server from €8.99 a month, but it was marked not available when we looked. [23] we haven’t run openclaw on every machine listed.

## questions

### what’s the cheapest way to run openclaw all day?

a computer you already leave on costs $0 in new hardware. [2] oracle cloud’s always free arm tier also costs $0. if oracle runs out of capacity, try another availability domain or try again later. [11]

digitalocean’s $6 plan is the cheapest paid vps here without a long commitment. [1]

### can i run openclaw on a raspberry pi?

yes. use a pi 4 or 5 with at least 2 gb of ram and a 64-bit operating system. the pi runs the gateway and a cloud provider runs the model. on a 2 gb pi, add swap space. [7]

### will openclaw still answer if i close my laptop?

yes, if the gateway runs on a vps, a raspberry pi or another computer that stays online. a gateway on the laptop stops when it sleeps, restarts or loses its connection. [2]

### does turning off a digitalocean droplet stop the bill?

no. digitalocean keeps charging for a powered-off droplet because it reserves the resources for you. [17] before you delete it, save a verified backup somewhere else. [8] deleting the droplet ends the server charge. [17]

## sources

1. [digitalocean droplet prices](https://www.digitalocean.com/pricing/droplets), checked 28 december 2026
2. [openclaw faq: hardware and hosting](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
3. [apple mac mini](https://www.apple.com/shop/buy-mac/mac-mini), checked 28 december 2026
4. [hostinger managed openclaw](https://www.hostinger.com/managed-openclaw), checked 28 december 2026
5. [elestio openclaw](https://elest.io/open-source/openclaw), checked 28 december 2026
6. [openclaw faq: what it is and who funds it](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
7. [openclaw on a raspberry pi](https://docs.openclaw.ai/install/raspberry-pi), checked 28 december 2026
8. [openclaw on digitalocean](https://docs.openclaw.ai/install/digitalocean), checked 28 december 2026
9. [hetzner cloud prices](https://www.hetzner.com/cloud/regular-performance/), checked 28 december 2026
10. [openclaw on hetzner](https://docs.openclaw.ai/install/hetzner), checked 28 december 2026
11. [openclaw on oracle cloud](https://docs.openclaw.ai/install/oracle), checked 28 december 2026
12. [openclaw on a linux server](https://docs.openclaw.ai/vps), checked 28 december 2026
13. [hermes agent and nous portal plans](https://hermesagent.com/), checked 28 december 2026
14. [dusk bot: dusk cloud](https://dusk.bot/docs/dusk-cloud)
15. [dusk bot on your computer and your choice of ai](https://dusk.bot/docs/getting-started)
16. [digitalocean backup prices](https://docs.digitalocean.com/products/backups/details/pricing/), checked 28 december 2026
17. [digitalocean droplet billing](https://docs.digitalocean.com/products/droplets/details/pricing/), checked 28 december 2026
18. [hermes agent’s openclaw import guide](https://hermesagent.com/docs/guides/migrate-from-openclaw), checked 28 december 2026
19. [dusk bot account and billing](https://dusk.bot/docs/account-and-billing)
20. [dusk bot routines](https://dusk.bot/docs/routines)
21. [apple’s us starting price for the m6 mac mini](https://www.apple.com/newsroom/2026/09/the-new-mac-mini-and-mac-studio-are-available-today/), checked 28 december 2026
22. [openclaw remote access and dashboard pairing](https://docs.openclaw.ai/gateway/remote), checked 28 december 2026
23. [hetzner cost-optimized cloud prices](https://www.hetzner.com/cloud/cost-optimized/), checked 28 december 2026

## read next

- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
