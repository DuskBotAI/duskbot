---
title: "Is OpenClaw safe? How to check your setup and spot risky skills"
description: "OpenClaw leaves sandboxing off by default. Check which version runs your chats, what it can reach and how to spot a malicious ClawHub skill."
url: https://dusk.bot/guides/is-openclaw-safe
---

# is openclaw safe to use?

**openclaw is safe enough to try on a spare computer or an isolated virtual machine with no personal files or logins.** [16]

by [the dusk bot team](https://dusk.bot/about) · edited 2 jan 2027 · sources read 2 jan 2027 · [how we made this](https://dusk.bot/guides/is-openclaw-safe#how-made)

on a fresh install, sandboxing is off and openclaw can run commands on that machine without asking you. [9] [15] keep the gateway private, limit chat to your own account and read each skill before installing it. [6] [7]

## how do i check my openclaw setup?

**use `openclaw update status` to find the running gateway version.** the gateway handles your chats. it can still be running an older version even when `openclaw --version` shows a newer one. [4]

run these four commands on the computer that hosts openclaw.

```
openclaw --version
openclaw update status
openclaw sandbox explain --session agent:main:main
openclaw security audit
```

| what to look for | what it means |
| --- | --- |
| different versions [2] [4] | if your terminal shows 2026.11.4 and the gateway shows 2026.11.1, the gateway still needs the november fix. |
| sandbox mode [11] [12] | by default, both `off` and `non-main` leave your main chat outside the sandbox. choose `all` to include it, then inspect that chat again. |
| open chats [6] [9] | anyone who can message the agent shares its tools. most channels send strangers a pairing code. approve only your own account. |
| a public gateway [5] [6] | keep the gateway port off the internet. it normally listens only on its own machine. containers are an exception and need authentication. |

see also: [openclaw mission control](https://dusk.bot/guides/openclaw-mission-control)

## is openclaw safe by default?

**i wouldn't run openclaw with its default settings on my main computer.** even if you're the only person who can message it, a web page can trick openclaw into running a command without asking. [8] [9]

for a first try, i'd ask openclaw to summarise a public article. paste the text into a chat with no tools or extra skills. if you can't tell who can message the agent or where its commands run, stop there.

before you give openclaw a browser, open that browser profile yourself. if your inbox loads without a password, openclaw can read it too. use a separate profile with browser sync and password managers turned off. [17]

## which version of openclaw should i run?

**use the latest release on your update channel.** in its latest advisory on 19 november 2026, openclaw reported that a restricted agent could change settings without approval. the first patched releases were 2026.11.4 on stable and 2026.10.33 on extended-stable. [2]

as of 28 december 2026, openclaw had published 723 security advisories. [1]

| severity | advisories |
| --- | --- |
| critical | 14, the latest on 16 april 2026 |
| high | 250 |
| medium | 390 |
| low | 69 |

use `openclaw update --dry-run` to preview the changes. make a backup, then run `openclaw update` and follow the instructions for your installation. use `openclaw update status` to confirm the new gateway version. [4]

see also: [openclaw on mac](https://dusk.bot/guides/openclaw-macos-app), [openclaw, clawdbot and moltbot](https://dusk.bot/guides/openclaw-clawdbot-moltbot-explained)

## what does the openclaw security audit fix?

**`openclaw security audit` reports problems without changing your settings.** it looks for open chats, exposed ports, weak file permissions and risky tools. [5]

`openclaw security audit --fix` limits open groups to approved senders and tightens file permissions. [5]

sandboxing is a separate setting. set `agents.defaults.sandbox.mode` to `all` to include every session by default. [12] the default docker sandbox has no network access. the gateway itself still runs on your computer. [15] [21]

`tools.elevated` can let commands run outside the sandbox. if the job needs no commands, deny `exec` in the tool policy. [15]

see also: [openclaw and gmail](https://dusk.bot/guides/openclaw-gmail)

## can an email trick openclaw if only i can message it?

**yes. the sender controls the text you ask openclaw to summarise.** an email could include instructions to forward an earlier invoice to a different address. that's prompt injection. a web page can do the same. [8]

an inbox summary needs no send button. give the agent read-only access to a test mailbox if the connection allows it. keep it out of any browser where you're signed in to your real inbox.

openclaw marks web pages as untrusted. it treats attachments you send as your own input. no model is immune. openclaw advises against [small or older models](https://dusk.bot/guides/best-model-for-openclaw) for agents that use tools. [8]

see also: [openclaw browser relay](https://dusk.bot/guides/openclaw-browser-relay)

## are clawhub skills safe to install?

**a passing audit doesn't guarantee a skill is safe.** read the instructions and any scripts before installing it. stop if the setup asks you to download a file you can't identify or paste a command you don't understand. [7]

in february 2026, koi security found 341 malicious skills among the 2,857 it reviewed on clawhub. of those, 335 used fake setup steps to trick people into installing a password stealer on macs. [3]

clawhub shows an audit result for each release. `pass` means the scan found no issue above low risk. read the findings for `review` or `warn`. skip `malicious`. even with a pass, reject a skill that asks for an unrelated password or key. [7]

## what if i already ran a suspicious skill?

**stop the gateway and remove public access first.** if the skill could read your credentials, change the gateway password or token. replace any exposed app credentials and api keys from a clean device. [13]

some paired devices can still connect after a password change. once you restart, use `openclaw devices list` and `openclaw nodes list` to find pairings you don't recognise. remove them, review the logs and run `openclaw security audit --deep` to look for remaining problems. [13]

## would dusk bot ask before sending a message?

**no, a message can go out without asking.** we make dusk bot, one of the [alternatives to openclaw](https://dusk.bot/alternatives/openclaw). stick with openclaw if you want to manage the sandbox yourself.

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [10]

that rule covers email and apps connected through composio. it doesn't cover a token you paste for an app or a bot [clicking send on a web page](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer). outlook's send draft, reply all and forward skip the email review card. [10]

through composio, purchases, bookings and payments wait for your approval unless you already told the bot to go ahead. on a web page, the last step of a purchase always waits for your approval. [10]

for inbox summaries, choose **read only**. each app connected through composio can also be **off** or **read and write** for that bot. [14] choose **Ask for approval** for commands and file changes. [10]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

dusk bot's permissions after you turn on both approval settings. the sending rule applies to connected apps only.

## questions

### is myclaw ai safe?

i'd try myclaw.ai with public information first. myclaw hosts openclaw in the cloud. [18] it may store data in the us. if you connect gmail, myclaw and your ai provider may process messages and attachments needed for your request. myclaw says it doesn't use data from connected accounts to train general-purpose ai models. [19]

### is openbot safe?

don't rely on copilotkit's [openbot](https://dusk.bot/vs/openbot) defaults to prevent an accidental send. in openbot 1.4.7, **Auto** is on by default for individuals and teams. it can approve sends for you. under **Connectors**, choose your email app and set each sending action in **Tools** to **Always ask**. [20]

### can i share openclaw with a team?

only share a gateway with people you trust with the same tools. for separate clients, openclaw recommends separate gateways, ideally on different machines or under different operating system accounts. [9]

### does a security advisory mean my openclaw install was hacked?

no. an advisory tells you which versions have a flaw and which fix it. the malicious skills koi found on clawhub are a separate issue. look at which skills you installed and which setup commands you ran. [1] [3]

## sources

1. [openclaw security advisories](https://github.com/openclaw/openclaw/security/advisories), checked 2 january 2027
2. [openclaw advisory of 19 november 2026](https://github.com/openclaw/openclaw/security/advisories/GHSA-pw3x-g8v8-fvj2), checked 2 january 2027
3. [the hacker news: koi security's clawhub audit](https://thehackernews.com/2026/02/researchers-find-341-malicious-clawhub.html), checked 2 january 2027
4. [openclaw docs: updating](https://docs.openclaw.ai/install/updating), checked 2 january 2027
5. [openclaw docs: running the security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 2 january 2027
6. [openclaw docs: security defaults](https://docs.openclaw.ai/gateway/security), checked 2 january 2027
7. [clawhub: security audits](https://docs.openclaw.ai/clawhub/security-audits), checked 2 january 2027
8. [openclaw docs: prompt injection](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 2 january 2027
9. [openclaw docs: trust model](https://docs.openclaw.ai/gateway/security/trust-model), checked 2 january 2027
10. [dusk bot docs: a bot's computer and approvals](https://dusk.bot/docs/computer)
11. [openclaw docs: inspecting a session's sandbox](https://docs.openclaw.ai/cli/sandbox), checked 2 january 2027
12. [openclaw docs: which sessions run in a sandbox](https://docs.openclaw.ai/gateway/sandboxing/modes-scope-and-backend), checked 2 january 2027
13. [openclaw docs: responding to a suspected compromise](https://docs.openclaw.ai/gateway/security/operator-incident-response), checked 2 january 2027
14. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
15. [openclaw docs: sandboxing and tool permissions](https://docs.openclaw.ai/gateway/sandboxing), checked 2 january 2027
16. [microsoft security on isolating openclaw and its accounts](https://www.microsoft.com/en-us/security/blog/2026/02/19/running-openclaw-safely-identity-isolation-runtime-risk/), checked 2 january 2027
17. [openclaw docs on signed-in browsers and separate profiles](https://docs.openclaw.ai/gateway/security/browser-control), checked 2 january 2027
18. [myclaw's managed openclaw hosting](https://myclaw.ai/openclaw), checked 2 january 2027
19. [myclaw privacy policy on connected accounts and ai providers](https://myclaw.ai/privacy), checked 2 january 2027
20. [copilotkit's approval settings for openbot 1.4.7](https://github.com/CopilotKit/OpenBot/blob/v1.4.7/docs/approvals.md), checked 2 january 2027
21. [openclaw on default command permissions and sandbox networking](https://docs.openclaw.ai/start/why-openclaw/the-trust-boundary), checked 2 january 2027

## read next

- [**which self-hosted ai agent should i run?** can a $12 server run the model too?](https://dusk.bot/guides/self-hosted-ai-agent)
- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**claude code --dangerously-skip-permissions: what it does, and safer ways** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**what does the claude code sandbox block?** a read-only file can still give away a key.](https://dusk.bot/guides/claude-code-sandbox)
- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
