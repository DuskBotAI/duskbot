---
title: "Is OpenClaw safe? The advisories, the bad skills, the fixes"
description: "OpenClaw is safe enough if you update it, keep it private and vet every skill. What 723 advisories mean, which version fixes them, and how to test yours."
url: https://dusk.bot/guides/is-openclaw-safe
---

# is openclaw safe to use?

yes, with four conditions: you run version 2026.11.4 or later, only you can message it, you read each skill before installing it, and it lives on a computer without your private files.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/is-openclaw-safe#how-made)

skip any of those and the answer is no. openclaw can run commands and read files on its machine, so a mistake or a bad skill can do real damage.

## where things stand

counted from openclaw's own advisory list on github on 28 december 2026.

| question | answer |
| --- | --- |
| published security advisories [1] | 723: 14 critical, 250 high, 390 medium, 69 low |
| any without a fix? [1] | none. every one names a fixed version |
| version that covers all of them [2] | **2026.11.4** or later. the newest advisory, from 19 november, is also fixed in 2026.10.33 |
| last critical one [1] | 16 april 2026 |
| known bad skills [3] | 341 found among 2,857 checked in february 2026 |

see also: [openclaw, clawdbot and moltbot](https://dusk.bot/guides/openclaw-clawdbot-moltbot-explained)

## is 723 a scary number?

less than it looks. it's every problem published since january 2026, all with a fix, not a list of open holes. a busy project that publishes its bugs has a long list.

what should worry you is an old install. each advisory tells an attacker exactly what to try on a version that hasn't been updated.

## make yours safe in ten minutes

1. **find your version.** run `openclaw --version`. older than 2026.11.4? make a backup, then run `openclaw update`. [4]
2. **run its own audit.** `openclaw security audit` looks for open chats, exposed ports, weak file permissions and risky tools. add `--fix` for the safe repairs. [5]
3. **close the door.** the gateway listens only on your own machine by default. leave it that way, and never open its port to the internet. [6]
4. **decide who can talk to it.** most channels send strangers a pairing code. don't change that to open. [6]
5. **remove skills you can't explain.**

```
openclaw --version
openclaw update --dry-run
openclaw security audit
openclaw security audit --fix
```

see also: [openclaw vs dusk bot](https://dusk.bot/vs/openclaw)

## the skills problem

a skill is instructions and sometimes scripts, written by a stranger, run by an agent with access to your computer. in february 2026 koi security went through 2,857 skills on clawhub and found 341 malicious ones. 335 of them used fake setup steps to install a password stealer on macs. [3]

clawhub now shows an audit result on each skill: pass, review, warn or malicious. its own docs say a pass is reassuring but no guarantee. [7]

before you install one:

- does it ask you to download or paste something into the terminal first? stop there. that was the february trick.
- does it need a password or key that has nothing to do with its job?
- could you say in one sentence what each script does?

## what no update can fix

**hidden instructions.** a web page or an email can contain text that tells the agent to do something else. openclaw marks outside text and still says no model is immune. it advises against small or old models for agents that run tools. [8]

**sharing one install.** everyone who can message an agent has its powers. openclaw says plainly that one gateway doesn't separate people who don't trust each other. [9]

**accounts you connect.** a separate computer protects your files. it doesn't protect the inbox you signed in to.

## a first week that can't hurt much

use a spare machine or a fresh server. connect no accounts on day one. give it a public web page to summarise. on day three, connect one mailbox you wouldn't mind losing, read only if the connection allows it. leave payments and social accounts out until it has been boring for a month.

## if that sounds like too much work

it's a fair reaction. openclaw suits people who like looking after a machine.

dusk bot is a different app with less to maintain. each app you connect can be off, read only or read and write per bot, and a purchase waits for your tap. it needs care too: a new bot starts on **Full access**, so put it on **Ask for approval** for the first few days. [10]

the general rules are in [is it safe to let ai control your computer](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer), and [other openclaw alternatives are here](https://dusk.bot/alternatives/openclaw).

## questions

### is openclaw safe to use on my main computer?

i wouldn't start there. it can run commands and read files, so a bad skill reaches everything you can. use a spare machine or a separate user account until you trust your setup.

### is openclaw safe for beginners?

only if someone helps with updates and access. if a phrase like "exposed port" means nothing to you, a hosted product is a better first agent.

### has openclaw been hacked?

researchers found 341 malicious skills on its public skill site in february 2026, and the project has published 723 advisories about its own code. all of those have fixes. [1] [3]

### which openclaw version is safe?

2026.11.4 or later has the fixes for every advisory published up to 28 december 2026. new ones will come, so update monthly. [1] [2]

## sources

1. [openclaw security advisories](https://github.com/openclaw/openclaw/security/advisories), checked 28 december 2026
2. [openclaw advisory of 19 november 2026](https://github.com/openclaw/openclaw/security/advisories/GHSA-pw3x-g8v8-fvj2), checked 28 december 2026
3. [the hacker news: koi security's clawhub audit](https://thehackernews.com/2026/02/researchers-find-341-malicious-clawhub.html), checked 28 december 2026
4. [openclaw docs: updating](https://docs.openclaw.ai/install/updating), checked 28 december 2026
5. [openclaw docs: running the security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 28 december 2026
6. [openclaw docs: security defaults](https://docs.openclaw.ai/gateway/security), checked 28 december 2026
7. [clawhub: security audits](https://docs.openclaw.ai/clawhub/security-audits), checked 28 december 2026
8. [openclaw docs: prompt injection](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 28 december 2026
9. [openclaw docs: trust model](https://docs.openclaw.ai/gateway/security/trust-model), checked 28 december 2026
10. [dusk bot docs: a bot's computer and approvals](https://dusk.bot/docs/computer)

## read next

- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**openclaw hosting or a different cloud bot app?** the host is only part of the bill.](https://dusk.bot/alternatives/openclaw-hosting)
- [**openclaw setup without the terminal** the installer is only the start.](https://dusk.bot/alternatives/openclaw-no-setup)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what does human in the loop mean?** decide while you can still change the result.](https://dusk.bot/glossary/human-in-the-loop)
- [**ai agent vs chatbot: answers, actions and responsibility** decide what you want to hand over.](https://dusk.bot/vs/ai-agent-vs-chatbot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
