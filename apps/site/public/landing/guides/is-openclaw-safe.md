---
title: "Is OpenClaw safe? How to check your setup and spot risky skills"
description: "OpenClaw leaves sandboxing off by default. Check which version runs your chats, what it can reach and how to spot a malicious ClawHub skill."
url: https://dusk.bot/guides/is-openclaw-safe
---

# is openclaw safe to use?

yes, openclaw is safe enough to try on a spare computer with no private files or logins. sandboxing is off by default, so commands run directly on that machine. [8]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/is-openclaw-safe#how-made)

722 of the 723 advisories published by 28 december 2026 list a fixed version. run 2026.11.4 or later. [1] [2] even on the latest release, limit chat to your own account and read each skill before installing it.

## how do i check my openclaw setup?

**use `openclaw update status` to find the running gateway version.** the gateway handles your chats. it can still be running an older version even when `openclaw --version` shows a newer one. [4]

run these four commands on the computer that hosts openclaw.

```
openclaw --version
openclaw update status
openclaw sandbox explain --session main
openclaw security audit
```

| what to look for | what it means |
| --- | --- |
| different versions [2] [4] | if your terminal shows 2026.11.4 and the gateway shows 2026.11.1, the gateway still needs the november fix. |
| sandbox mode [11] [12] | by default, both `off` and `non-main` leave your main chat outside the sandbox. choose `all` to include it, then inspect that chat again. |
| open chats [6] [9] | anyone who can message the agent shares its tools. most channels send strangers a pairing code. approve only your own account. |
| a public gateway [5] [6] | keep the gateway port off the internet. it normally listens only on its own machine. containers are an exception and need authentication. |

see also: [openclaw hooks](https://dusk.bot/guides/openclaw-hooks), [openclaw mission control](https://dusk.bot/guides/openclaw-mission-control)

## which version of openclaw should i run?

**use the latest release on your update channel.** in its latest advisory on 19 november 2026, openclaw reported that a restricted agent could change settings without approval. the first patched releases were 2026.11.4 on stable and 2026.10.33 on extended-stable. [2]

openclaw published 723 advisories from january to 28 december 2026. all but one list a patched version. [1]

| severity | advisories |
| --- | --- |
| critical | 14, the latest on 16 april 2026 |
| high | 250 |
| medium | 390 |
| low | 69 |

use `openclaw update --dry-run` to preview the changes. make a backup, then run `openclaw update` and follow the instructions for your installation. use `openclaw update status` to confirm the new gateway version. [4]

see also: [openclaw, clawdbot and moltbot](https://dusk.bot/guides/openclaw-clawdbot-moltbot-explained)

## what does the openclaw security audit fix?

**`openclaw security audit` reports problems without changing your settings.** it looks for open chats, exposed ports, weak file permissions and risky tools. [5]

`openclaw security audit --fix` limits open groups to approved senders and tightens file permissions. [5]

sandboxing is a separate setting. set `agents.defaults.sandbox.mode` to `all` to include every session by default. [12] even then, `tools.elevated` can let commands run outside the sandbox. if the job needs no commands, deny `exec` in the tool policy. [15]

see also: [openclaw mcp](https://dusk.bot/guides/openclaw-mcp), [openclaw vs nemoclaw](https://dusk.bot/vs/openclaw-vs-nemoclaw)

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

**no, a new dusk bot starts on Full access.** through connected apps, emails wait for your yes by default. messages, comments and posts can go out without asking, up to 25 a day. purchases wait unless you told the bot to go ahead. [10]

we make dusk bot, one of the [alternatives to openclaw](https://dusk.bot/alternatives/openclaw). stick with openclaw if you want to manage the sandbox yourself.

for inbox summaries in dusk bot, choose **read only**. each connected app can also be **off** or **read and write** for that bot. [14] choose **Ask for approval** for commands and file changes. [10]

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. that rule doesn't stop a bot from [clicking send on a web page](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer). [10]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

dusk bot's permissions after you turn on both approval settings. the sending rule applies to connected apps only.

## questions

### is openclaw safe to use on my main computer?

i'd start on a spare computer or a fresh server. with sandboxing off, openclaw can run commands and read files your account can reach. a separate machine still exposes any inbox you sign in to there. [8] [9]

### is openclaw safe for beginners?

yes, for a small trial. start with a public web page to summarise, no personal accounts and no extra skills. if you can't tell who can message the agent or where its commands run, stop there.

### can i share openclaw with a team?

only share a gateway with people you trust with the same tools. for separate clients, openclaw recommends separate gateways, ideally on different machines or under different operating system accounts. [9]

### does a security advisory mean my openclaw install was hacked?

no. an advisory tells you which versions have a flaw and which fix it. the malicious skills koi found on clawhub are a separate issue. look at which skills you installed and which setup commands you ran. [1] [3]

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
11. [openclaw docs: inspecting a session's sandbox](https://docs.openclaw.ai/cli/sandbox), checked 28 december 2026
12. [openclaw docs: which sessions run in a sandbox](https://docs.openclaw.ai/gateway/sandboxing/modes-scope-and-backend), checked 28 december 2026
13. [openclaw docs: responding to a suspected compromise](https://docs.openclaw.ai/gateway/security/operator-incident-response), checked 28 december 2026
14. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
15. [openclaw docs: sandboxing and tool permissions](https://docs.openclaw.ai/gateway/sandboxing), checked 28 december 2026

## read next

- [**which self-hosted ai agent should i run?** can a $12 server run the model too?](https://dusk.bot/guides/self-hosted-ai-agent)
- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**claude code --dangerously-skip-permissions: what it does, and safer ways** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**what does the claude code sandbox block?** a read-only file can still give away a key.](https://dusk.bot/guides/claude-code-sandbox)
- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
