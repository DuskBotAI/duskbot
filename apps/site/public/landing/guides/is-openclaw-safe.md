---
title: "Is OpenClaw safe to use with your files and accounts?"
description: "Judge your OpenClaw setup by its version, installed skills and account access. See how to read a security advisory and choose a safer first task."
url: https://dusk.bot/guides/is-openclaw-safe
---

# is openclaw safe to use on your own computer?

**don't give an untested openclaw setup access to private files: it can read and write files and run shell commands.** [5] start with a separate workspace and a low-stakes reading job.

by [the dusk bot team](https://dusk.bot/about) · checked 20 november 2026 · [how we made this](https://dusk.bot/guides/is-openclaw-safe#how-made)

compare your installed version with the project's advisories, and inspect each skill before connecting an account. [1] [2]

## what the advisory numbers tell you

**your installed version matters more than the headline number.** as of 12 november 2026, github lists 722 published advisories. [1]

- critical: 14
- high: 249
- medium: 390
- low: 69
- first publication: 31 january 2026 [1]

the history includes one-click remote code execution through stolen sign-in access. february to april brought gateway privilege-escalation and sandbox-escape reports. [1]

find your version in each affected range, then apply its fix. the total alone tells you neither whether you are exposed nor whether your machine was compromised.

## the malicious skills audit is a separate problem

**read the skill before giving it your accounts.** koi audited 2,857 clawhub skills and found 341 malicious ones. the hacker news reported that audit on 2 february 2026. [2]

a skill can cause trouble even when the agent is patched. read its instructions and scripts. leave it out if you cannot explain why it needs a command or secret.

those figures describe one audit, rather than today's whole catalog.

## give the security work its due

**openclaw has added scanning and brought in outside auditors.** it says it added skill scanning with virustotal and nvidia and completed a trail of bits audit.

keep following current advisories and updating your own machine. scanning and audits help you assess the work; they cannot vouch for every skill you add.

if you want someone else to maintain it, compare the responsibilities in [openclaw alternatives](https://dusk.bot/alternatives/openclaw).

## a smaller first job for any agent

**make the first mistake cheap.** use a separate machine or a workspace without private files. connect one account, read only for a summary. leave payments, publishing and broad file access out.

compare the answer with the sources it names. add access when the next job needs it. connected accounts still reach beyond a separate computer.

the [computer-use safety guide](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) covers watching and stopping the work.

## how to set a boundary in dusk bot

**in dusk, a read-only bot can bring you the summary without changing the account.** app access is off, read only, or read and write per bot. dusk blocks read-only changes before they reach the app. [3]

sending uses its own setting. [4] ordinary edits, such as labels or page changes, can happen without asking. keep the first job read only; require confirmation if you later permit edits.

add trusted servers under plugins, mcp servers. the [mcp explainer](https://dusk.bot/guides/what-is-mcp) covers that connection.

if you cannot explain what a skill runs, leave it out of the first setup.

## try it in 2 minutes

1. find the version you run
2. open an advisory and compare its affected versions
3. remove one add-on you cannot explain
4. give the first reading task only read access

## before connecting an important account

- you know your installed version and its relevant fixes
- you can explain each skill you added
- the first job has only the access it needs
- you know how to stop it and revoke its app access

## mistakes people make

**reading the advisory total as current open flaws**

compare affected versions and fixes. the count alone cannot judge your installation.

**trusting a popular skill without reading it**

read its commands and access requests. skip anything you cannot explain.

**thinking a separate machine protects connected accounts**

it limits local files in reach. the account permissions still need their own limits.

## questions

### is openclaw safe for non-technical users?

**take on only the upkeep you understand.** start with a small reading job. get help before adding important accounts if versions, permissions or add-on code are unfamiliar.

### does 722 advisories mean 722 open bugs?

**no, it is a historical published count.** that total comes from 12 november 2026. check affected versions and fixes to judge your install. [1]

### are all clawhub skills malicious?

**koi found 341 malicious skills among 2,857 examined.** that was the audit reported on 2 february 2026, rather than a rate for today's whole catalog. [2]

### is openclaw safer on a separate computer?

**a separate machine helps keep your everyday files out of reach.** openclaw can still use accounts you connect there, including mail and calendar. for a first trial, leave those accounts disconnected and give it a folder of public documents. [5]

## sources

1. [openclaw repository security advisories](https://github.com/openclaw/openclaw/security/advisories), checked 12 november 2026
2. [the hacker news: koi clawhub audit](https://thehackernews.com/2026/02/researchers-find-341-malicious-clawhub.html), checked 12 november 2026
3. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
4. [dusk bot docs: sending and approval settings](https://dusk.bot/docs/computer)
5. [openclaw: files, commands and connected accounts](https://openclaw.ai/), checked 12 november 2026

## read next

- [**openclaw alternatives for people who'd rather not run a server** four alternatives, dated and sourced.](https://dusk.bot/alternatives/openclaw)
- [**is it safe to let ai control your computer?** what can go wrong, and the limits that help.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**what is mcp, and why would a bot need it?** connect the bot to where the work lives.](https://dusk.bot/guides/what-is-mcp)
- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**openclaw vs dusk bot: running it day to day** the setup is only the first decision.](https://dusk.bot/vs/openclaw)
- [**openclaw hosting or a different cloud bot app?** the host is only part of the bill.](https://dusk.bot/alternatives/openclaw-hosting)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
