---
title: "Hermes Agent review for anyone thinking of hosting it"
description: "See what Hermes Agent can do without asking, how to keep scheduled drafts out of group chats and when to pay for Hermes Cloud."
url: https://dusk.bot/guides/hermes-agent-review
---

# is hermes agent worth hosting yourself?

hermes agent is worth hosting for repeat work like turning weekly notes into reports. [5] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-review#how-made)

tools default to `allow`, and smart mode can approve flagged commands without asking you. [1] choose hermes cloud if you want overnight runs without maintaining a server. [10] we reviewed nous research's docs. we didn't run hermes agent.

## when does hermes ask before running a command?

for work files, i'd choose `manual`. skipping review can let destructive commands run without warning. these modes cover flagged shell commands in an interactive chat with the default local terminal. [1] [17]

| approval mode | who decides? | when do you get a prompt? |
| --- | --- | --- |
| `smart` (default) [1] [2] | a separate call to your main chat model by default | when the reviewer is unsure or sees a risk like stopping a service. it can approve low-risk commands once or block dangerous ones |
| `manual` [1] | you | every time hermes flags a command for review, unless you already approved the pattern |
| `off` [1] | nobody reviews flagged commands | no dangerous-command prompt. hard blocks and separate tool rules still apply |

see also: [openclaw review](https://dusk.bot/guides/openclaw-review)

## what is hermes agent good at?

**hermes earns its keep when the facts change every friday and the instructions stay the same.** [5] [6]

hermes is an open-source ai agent from nous research. [4] it saves preferences like putting decisions first in `USER.md`. a skill holds the steps for turning project notes into a weekly update. [7] [5]

before connecting a team chat, give hermes last week's notes with a deadline left out. ask for a draft that flags missing dates. see if it spots the gap or invents a date.

once the draft looks right, type `/learn` followed by a description of the process in that chat. hermes can turn it into a skill. [5] try the skill with another week's notes. if you still have to explain the format, hold off on scheduling it.

see also: [hermes vs opencode](https://dusk.bot/vs/hermes-agent-vs-opencode)

## what can hermes change without asking me?

**by default, the local terminal has your account's file access.** [17]

each enabled tool starts at `allow`. [18] ask hermes to merge a pull request and it can do so without another prompt. [18]

even in `manual`, a python script can edit files without asking. that applies when you request work in a local desktop chat, stay connected and hermes uses `execute_code`. [1] i'd use a separate computer account with access only to the files the job needs.

another option is the docker terminal backend. it isolates commands but skips dangerous-command checks. [18] network access is on by default. set `terminal.docker_network: false` to turn it off. changing this replaces an existing networked container and stops its background processes. [19] [2]

hermes can save preferences and update skills in the background without asking. [7] to review saves first, use `/memory approval on` and `/skills approval on` in a terminal chat. [20] [21] these rules cover those tools. direct file edits remain possible. [5] [7]

## how do i make hermes ask before risky commands and messages?

**use `manual` for flagged commands and a separate rule for the `send_message` tool.** [18] [18]

on a standard mac or linux install, edit `~/.hermes/config.yaml` as shown below. if you already have an `approvals` section, merge the settings into it. [1]

```
approvals:
  mode: manual
  tools:
    send_message: ask
```

preview the rule in your terminal. this sends nothing to discord and saves no decision. [18] [1]

```
hermes approvals test --tool send_message --args '{"target": "discord:123"}'
```

expect `ask` with exit code `2` and the matching rule. if you see `allow`, check the indentation under `tools` and try again. a matching `deny` takes priority. [1]

to review even ordinary shell commands, add `terminal: ask` at the same level as `send_message: ask`. choose **once** for a single run. **always** can carry over to future chats. an unanswered command prompt expires after 300 seconds by default and hermes blocks the command. [1]

on telegram and discord, hermes accepts requests from people on an allowlist or paired by direct message. with all allowlists empty, only paired users have access by default. [22] a stranger who messages privately gets a pairing code. approving it grants access on that platform until you revoke it. [1] [18]

## can a scheduled report still go out on its own?

**yes. the scheduler delivers the final report itself, without calling `send_message`.** [23]

by default, `cron_mode: deny` blocks a scheduled command that needs approval. a tool marked `ask` also stops when nobody can answer. [1] [18] a scheduled job can still push code to branches other than `main` or `master` without asking. [18]

- **desktop.** in the redesigned interface, choose **Routines** from the left navigation rail. by default, drafts stay in **Runs**. leave all destinations under **Send results to** unchecked. [11]
- **messaging app.** by default, the result goes back to the chat where you created the job. that could be the whole team. [6]
- **command line.** the default is `local`, which saves the report to a file. [6]

each run starts fresh. attach the skill and say where to find this week's notes. [23]

if `hermes cron list` shows `delivery_failed`, the job finished. read the error before trying again. a manual rerun can send a real message. [6] [23]

## do i need a second model or an api key?

**no. smart review defaults to your chat model. a local model needs no api key.** [19] [24]

the same model can propose a command and judge it in a separate call. side jobs like this and summarizing long chats can add to your bill. [2] [3]

- **change the reviewer.** run `hermes model` and choose **Configure auxiliary models**. find `approval` showing `auto / main model`. pick a provider and model, then start a new chat. [2] [3]
- **[run a local model](https://dusk.bot/guides/best-model-for-hermes-agent).** in hermes desktop, choose **Settings → Providers → Local Models**. click **Install runtime**. look for **Fits your GPU**. if you see **Too big for this machine**, choose a smaller model. click **Download**, then **Use** and start a new chat. [8]

the mac desktop bundle needs apple silicon and macos 13 or later. the windows bundle needs windows 11 22h2 or later. [25] [25]

## will hermes keep working after i log out?

**on linux with systemd, the gateway can keep running after logout. the computer still needs to stay awake.** [9]

the gateway runs scheduled jobs. [6] in desktop, **Settings → Advanced → Keep computer awake** defaults to **While working**. your laptop can sleep between jobs. closing the lid can put it to sleep even on **Always**. [12] [26]

on a [linux server](https://dusk.bot/guides/hermes-agent-vps) run `hermes gateway status` first. look for `enabled` and `active (running)`. if there's no service yet, run these commands. if it's installed but stopped, skip the first line. [9]

```
hermes gateway install
hermes gateway start
hermes gateway status
```

the installer tries to enable lingering so the service survives logout and starts at boot. if that fails, run `sudo loginctl enable-linger $USER` and confirm lingering in the status report. [9]

on macos and windows the service starts at sign-in. [9] run `hermes cron status` to see the last successful scheduler tick and the next job due. [23]

## who should choose hermes cloud?

**choose cloud if the report is due before you open your laptop and you don't want to maintain a server.** [4] [10]

if you only need drafts while you work, start on your computer. hermes has no software license fee. you still pay for metered model calls. [14]

in nous portal, choose **Deploy Hermes** and pick a name, region and model. cloud memory stays with the hosted agent. [10] deployment needs an active subscription or at least $2 in credits. [10]

as of 29 december 2026, [nous portal plus](https://dusk.bot/ai-plans/hermes-agent) includes hosting and model usage for $20 a month. [4] [4] usage limits reset daily, weekly and monthly. [4]

each paid plan includes one cloud machine, up to these limits. [4]

| plan | ram | disk |
| --- | --- | --- |
| plus | 4 gb | 25 gb |
| super | 4 gb | 100 gb |
| ultra | 8 gb | 100 gb |

you can also pay as you go. model use, api calls and extra cloud machines draw from your credit balance. [4] cloud scales to zero when idle, so you only pay for the time it works. [10]

nous sets a minimum age of 13 or the higher local age of digital consent. ages 13 to 17 need a parent or guardian's permission, supervision and payment details. [9]

## questions

### can i recover a file hermes changed?

in v2, checkpoints are off by default. turn them on before editing in **Settings → Safety → Checkpoints**. for an existing file, choose **Version history** in desktop and compare a saved copy before restoring. this view excludes deleted files. enabling it later won't recover earlier changes. [27] [13]

### who can approve a command in a group chat?

by default `approvers: ["*"]` lets any admitted member answer, subject to platform and admin restrictions. with `approvers: []` under `approvals`, the person who asked and the chat admins can still answer. [1]

### does my data stay on my computer?

self-hosted hermes stores chats, memory and skills in `~/.hermes/` by default. remote models still receive requests. [14] portal requests include your hermes version. [15] enable **Privacy Mode** in **Portal Account Settings** to opt out of prompt and reply storage and training. [28] for sharing metrics with nous, the terminal defaults to **No thanks**. [29] [16]

### does cancelling my mobile subscription stop cloud charges?

no. cancelling through apple or google leaves your cloud agent running. after the paid period ends, ongoing hosting draws on your account credits. [28]

## sources

1. [hermes command approvals, tool rules and unattended work](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
2. [hermes model defaults and the approval reviewer](https://hermesagent.com/docs/user-guide/configuration), checked 29 december 2026
3. [hermes model selection, session changes and costs](https://hermesagent.com/docs/user-guide/configuring-models), checked 29 december 2026
4. [nous research on hermes agent, hosting and plan inclusions](https://hermesagent.com/), checked 28 december 2026
5. [how hermes learns a procedure and stages skill changes](https://hermesagent.com/docs/user-guide/features/skills), checked 29 december 2026
6. [hermes scheduled jobs, delivery targets and failure messages](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
7. [hermes memory files, background reviews and approvals](https://hermesagent.com/docs/user-guide/features/memory), checked 29 december 2026
8. [hermes local model setup and hardware fit](https://hermesagent.com/docs/user-guide/local-models), checked 29 december 2026
9. [hermes gateway startup, portal privacy, age and mobile billing](https://hermesagent.com/docs/user-guide/mobile), checked 29 december 2026
10. [hermes cloud deployment and hosting requirements](https://portal.nousresearch.com/cloud), checked 29 december 2026
11. [hermes desktop routines and where results go](https://hermesagent.com/docs/user-guide/bot-mode), checked 29 december 2026
12. [hermes desktop sleep settings and their limits](https://hermesagent.com/docs/user-guide/desktop), checked 29 december 2026
13. [hermes file history, exclusions and recovery](https://hermesagent.com/docs/user-guide/checkpoints-and-rollback), checked 29 december 2026
14. [hermes on local storage and model costs](https://hermesagent.com/docs/reference/faq), checked 29 december 2026
15. [hermes provider accounts and portal request tags](https://hermesagent.com/docs/integrations/providers), checked 29 december 2026
16. [hermes setup choices for sharing usage metrics with nous](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
17. [hermes: file access on the local backend](https://hermesagent.com/docs/user-guide/profiles.md), checked 29 december 2026
18. [hermes: security](https://hermesagent.com/docs/user-guide/security.md), checked 28 december 2026
19. [hermes: docker network settings](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026
20. [hermes: memory write approval](https://hermesagent.com/docs/getting-started/memory-explained.md), checked 29 december 2026
21. [hermes skill write approvals](https://hermesagent.com/docs/user-guide/features/skills.md), checked 29 december 2026
22. [hermes: messaging access and pairing](https://hermesagent.com/docs/user-guide/messaging.md), checked 29 december 2026
23. [hermes automatic delivery of scheduled results](https://hermesagent.com/docs/user-guide/features/cron.md), checked 29 december 2026
24. [hermes: local models](https://hermesagent.com/docs/user-guide/local-models.md), checked 28 december 2026
25. [hermes: installation](https://hermesagent.com/docs/getting-started/installation.md), checked 28 december 2026
26. [hermes desktop sleep settings](https://hermesagent.com/docs/user-guide/desktop.md), checked 29 december 2026
27. [hermes file recovery defaults](https://hermesagent.com/docs/user-guide/checkpoints-and-rollback.md), checked 29 december 2026
28. [nous portal privacy mode](https://hermesagent.com/docs/user-guide/mobile.md), checked 29 december 2026
29. [hermes setup consent for usage metrics](https://hermesagent.com/docs/developer-guide/relay-shared-metrics.md), checked 29 december 2026

## read next

- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)
- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)
- [**how do i install and enable hermes agent plugins?** see which plugins can run and when.](https://dusk.bot/guides/hermes-agent-plugins)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what does human in the loop mean?** decide while you can still change the result.](https://dusk.bot/glossary/human-in-the-loop)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
