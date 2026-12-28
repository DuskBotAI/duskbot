---
title: "Grok Bot vs Hermes Agent for overnight work"
description: "Compare hosting costs, model choice and overnight routines. See what happens when your laptop sleeps or a model provider fails before your morning report."
url: https://dusk.bot/vs/grok-bot-vs-hermes-agent
---

# grok bot vs hermes agent

choose grok bot to run routines with your laptop closed and let the service pick each task's model. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/grok-bot-vs-hermes-agent#how-made)

choose hermes agent to pick a provider or run a local model. [8] [7] keep the hermes gateway running on a computer that stays awake, or let nous host it with hermes cloud. [3] [4]

## the short version

### pick grok bot if

- you want to sign in to a website once and let your bots work from the same files. [15]
- you're already on the x subscription's premium plan and want to use that allowance for [scheduled reports](https://dusk.bot/guides/grok-tasks). [13] [12]

### pick hermes agent if

- you want to run an open model without an account or api key. [25]
- you need to decide which provider gets a report if the first one fails. [10] [9]

## what changes when you run hermes yourself?

|  | Grok Bot | Self-hosted Hermes Agent |
| --- | --- | --- |
| who runs the computer [5] [2] | spacexsi runs a cloud computer for your account | you run hermes on your computer or a server |
| what stays on overnight [1] [3] [6] | cloud routines continue with the app closed | the host computer and the gateway that starts scheduled jobs |
| who picks the model [1] [8] [7] | grok bot chooses for each task | you choose a provider or run a model locally |
| backup provider [1] [9] [10] | you can't direct requests to a particular provider | you can choose backups for unpinned jobs |
| what you maintain [11] [9] [3] | renew expired logins and reinstall packages removed by a full computer update | keep the gateway running and fix problems with disk space or model credentials |
| when a step needs approval [11] [20] | a routine's approval expires after about 30 minutes | a scheduled command that needs human approval is blocked by default |

## can i close my laptop before the morning brief runs?

**yes, if the whole job runs on grok bot's cloud computer or in hermes cloud.** [1] [4]

if you host hermes, its gateway starts the scheduled work. quitting hermes desktop leaves the gateway running. [3] [26] the default, **While working**, keeps the laptop awake during a job. it can fall asleep before the job starts. [27]

in hermes desktop, choose **Settings → Advanced → Keep computer awake** and select **Always**. leave the app open and the lid up. closing the lid still puts the computer to sleep. windows may also sleep on battery. [6]

in hermes desktop, choose **Settings → System → Startup** and turn on **Run Hermes in the background at login**. after a windows reboot, the gateway waits for you to sign in. [28] [14]

on linux with systemd, `hermes gateway install` tries to enable lingering so the gateway survives logout and starts at boot. [28]

some sites block grok bot's cloud connection. [11] if you rely on **Route traffic through this computer** in **Settings → Computer → Your computer**, leave the desktop app open. that route uses your desktop's internet connection. [29]

see also: [grok bot fixes](https://dusk.bot/guides/grok-bot-not-working)

## what does hosting cost?

**monthly plans with hosting start at $30 for grok bot and $20 for hermes cloud.** [13] [4]

new customers get [grok bot](https://dusk.bot/guides/grok-bot-pricing) on the x subscription's premium, super or ultra plan. free and plus leave it out. [1] grok bot shares a weekly allowance with grok and grok build. extra usage draws on prepaid credits. [30] [13]

[nous portal](https://dusk.bot/ai-plans/hermes-agent) includes hosting on plus, super and ultra. deployment needs an active subscription or at least $2 in credits. [4] in hermes cloud, choose **Deploy Hermes** and pick a name, region and model. [4]

nous sets the minimum age at 13 or the higher local age of digital consent. ages 13 to 17 need a parent or guardian's permission, supervision and payment details. [14]

## which model will write tomorrow's report?

**hermes lets you pick a model for scheduled jobs separately from chat.** [9]

grok bot can use a spacexsi model or a third party's. you can't pick the model or see its name in the usage report. [31] [31]

- **new hermes chats.** run `hermes model` outside chat to set the default provider and model. [32] [18] choose **Local models** to download one that fits your computer. after the download the model runs offline. [7]
- **open chats.** type `/model` to see the current model and switch among providers you've set up. by default the change lasts for that chat. [8]
- **scheduled jobs.** run `hermes cron list` and look for `pinned`. a pin locks the job to its model. [9] unpinned jobs use `cron.model` if set. otherwise they use the main model at run time. [33]

to change the default for unpinned jobs, replace `<model>` with your model name in `hermes config set cron.model <model>` and run it in your terminal. [9]

## can hermes switch providers if the first one fails?

**yes, if you add a backup and leave the job unpinned.** [33] [10]

a backup provider can receive the conversation so far and charge for reading it again. [10] a job pinned to a provider, model or endpoint skips that backup. hermes can still try another key for the same provider. [9]

1. run `hermes fallback add` and choose a provider and model. an empty backup list gives the job no other provider to try. [32] [10]
2. run `hermes fallback check` to inspect settings and credentials without sending a prompt. exit status `1` means an entry isn't ready. [34] [10]
3. to release an existing pin, replace `<job_id>` in `hermes cron edit <job_id> --unpin` with the id from `hermes cron list` and run the command. [33]

a rate limit can trigger a switch after retries. [10] exhausting both your nous allowance and credits normally ends the turn. `fallback.on_usage_window` defaults to `false`. [34]

## what can another bot see?

**giving each client a different bot won't keep their files apart by default.** [15] [16]

your personal grok bots share files, browser sessions and command-line credentials. sign in to a client dashboard and the other bots can use that login too. [15] sign out on the cloud computer when you're done. [19]

grok bot keeps the computer's disk in the us and stores chats separately on spacexsi servers. **Privacy Mode** opts you out of training. cloud storage is still required. [17] [31]

hermes stores each agent's chats, memory and keys in a separate folder on its host. the default local terminal still has your account's file access. [2] [16]

prompts go to the provider you choose. [24] if you want to keep them local, review **Settings → Model → Auxiliary models** too. hermes can use a different provider for summaries. [6]

in nous portal, enable **Privacy Mode** in **Portal Account Settings** to opt out of storing model requests and responses and using them for training. [14]

see also: [hermes models](https://dusk.bot/guides/best-model-for-hermes-agent)

## what can run without waiting for my approval?

**both can act without asking, so give the overnight job a clear stopping point.** [19] [20]

grok bot's **Auto-review** is on by default and can allow actions without asking. commands on your desktop default to **Ask every time**. [19]

mail a routine prepares from the built-in address stays in drafts until you press **Send**. a direct request in chat can go through without another prompt. [35] [19]

hermes defaults to `smart` and can approve low-risk commands automatically. [36] when a scheduled job reaches a dangerous command that needs a person, hermes blocks the command. the default for `approvals.cron_mode` is `deny`. [37]

## who fixes it if the report never arrives?

**spacexsi runs the grok bot computer. if you [host hermes yourself](https://dusk.bot/guides/hermes-agent-vps), you look after the scheduler too.** [5] [3]

look for a finished report before running the job again. a second run can repeat changes. [38] [33]

| what you see | what to do |
| --- | --- |
| no grok bot report | on desktop, click the bot's name, choose **Details** and open the routine. look for **Paused** and read **When to run**. [12] after a long absence, grok bot may ask whether to keep routines running and pause them if you don't answer. [38] |
| an overnight routine can't find a package | reinstall it. idle grok bot computers can update automatically. [39] a full computer update removes installed apps and packages. [11] |
| grok bot shows **Expired** | the approval timed out and the action didn't run. ask the bot to retry that step. [11] turn on **Notifications** for bots that run routines to catch approvals before they expire in about 30 minutes. [29] [11] |
| **Model provider is overloaded** | look for **Grok Bot** at `status.cursor.com` and wait out any incident. otherwise wait a moment and resend the message. [11] |
| hermes saved the report in **Runs**, but chat is empty | the redesigned **Routines** view saves results there by default. under **Send results to**, check **Chat with `<agent>`**. [26] [2] |
| `hermes cron list` shows `delivery_failed` | the job succeeded. read the reason beside the error and confirm the destination channel is connected. [9] [3] |
| no hermes run appears | use `hermes cron status` to see when the scheduler last ran. if the installed gateway service is down, run `hermes gateway start` to bring it back. [33] [3] |

## how we checked

we compared the makers' instructions for hosting a scheduled report, choosing its model and recovering from a missed run. the table covers self-hosted hermes. we checked hermes cloud separately against nous portal's deployment and billing rules. prices and sources read on 29 december 2026. we didn't run either product.

## questions

### can i use grok inside hermes agent?

yes. run `hermes model` and choose **xAI Grok OAuth (SuperGrok / X Premium+)** if you have either legacy subscription. sign-in can succeed and model requests still return `HTTP 403` because of your tier. [22] using `XAI_API_KEY` instead incurs separate per-token charges. [21]

### does hermes make up runs it missed while the gateway was down?

by default, a local recurring job catches up once when the scheduler returns, even after several missed runs. [33] a one-time reminder more than 120 seconds late gets dropped by default. choose **Run once when back** under **Missed runs** in the desktop job editor to keep it. [9]

### does cancelling a nous subscription stop hermes cloud?

no. the cloud agent keeps running. after the paid period ends, hosting draws on your account credits. [28]

### does hermes send usage statistics to nous?

sharing is off by default. choose **No thanks** during setup to keep it off. to change your answer later, run `hermes setup telemetry` and choose the setting for that agent. [23]

## sources

1. [grok bot on background work and model choice](https://docs.grok.com/grok-bot/faq), checked 29 december 2026
2. [hermes agents, host machines and routine delivery](https://hermesagent.com/docs/user-guide/bot-mode), checked 29 december 2026
3. [how to start the hermes scheduler and diagnose a missed run](https://hermesagent.com/docs/guides/cron-troubleshooting), checked 29 december 2026
4. [hermes cloud deployment and nous portal plans](https://portal.nousresearch.com/cloud), checked 29 december 2026
5. [who runs and updates the grok bot computer](https://docs.grok.com/grok-bot/security/bot-computers), checked 29 december 2026
6. [hermes desktop sleep settings and auxiliary models](https://hermesagent.com/docs/user-guide/desktop), checked 29 december 2026
7. [running a model locally with hermes](https://hermesagent.com/docs/user-guide/local-models), checked 29 december 2026
8. [hermes model selection and backup provider commands](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
9. [hermes scheduled jobs, missed runs and delivery errors](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
10. [how hermes switches providers and what a backup can cost](https://hermesagent.com/docs/user-guide/features/fallback-providers), checked 29 december 2026
11. [grok bot outages, desktop routing and expired approvals](https://docs.grok.com/grok-bot/troubleshooting), checked 29 december 2026
12. [scheduling and testing grok bot routines](https://docs.grok.com/grok-bot/skills-routines-and-automations), checked 29 december 2026
13. [the x subscription prices and included usage](https://docs.grok.com/x-subscription/pricing), checked 29 december 2026
14. [nous portal privacy, age requirements and cloud billing](https://hermesagent.com/docs/user-guide/mobile), checked 29 december 2026
15. [what grok bots share on the cloud computer](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
16. [hermes agent folders and file permissions](https://hermesagent.com/docs/user-guide/profiles), checked 29 december 2026
17. [grok bot storage and training controls](https://docs.grok.com/grok-bot/security/data-and-privacy), checked 29 december 2026
18. [hermes model changes and new chats](https://hermesagent.com/docs/user-guide/configuring-models), checked 29 december 2026
19. [grok bot approvals and signing out of shared accounts](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
20. [hermes command approvals for scheduled work](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
21. [using xai as a hermes model provider](https://hermesagent.com/docs/integrations/providers), checked 29 december 2026
22. [grok sign-in and subscription restrictions in hermes](https://hermesagent.com/docs/guides/xai-grok-oauth), checked 29 december 2026
23. [hermes usage metrics and consent](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
24. [where hermes stores chats and sends model requests](https://hermesagent.com/docs/reference/faq), checked 29 december 2026
25. [hermes: local models](https://hermesagent.com/docs/user-guide/local-models.md), checked 28 december 2026
26. [hermes: local agents and the gateway](https://hermesagent.com/docs/user-guide/bot-mode.md), checked 29 december 2026
27. [hermes: desktop sleep settings](https://hermesagent.com/docs/user-guide/desktop.md), checked 29 december 2026
28. [hermes: gateway startup on windows](https://hermesagent.com/docs/user-guide/mobile.md), checked 29 december 2026
29. [grok bot: desktop traffic routing](https://docs.grok.com/grok-bot/troubleshooting.md), checked 29 december 2026
30. [grok docs: grok bot on the x subscription](https://docs.grok.com/x-subscription/grok-bot.md), checked 28 december 2026
31. [grok docs: faq](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026
32. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
33. [hermes: model selection for scheduled jobs](https://hermesagent.com/docs/user-guide/features/cron.md), checked 29 december 2026
34. [hermes: checking backup models](https://hermesagent.com/docs/user-guide/features/fallback-providers.md), checked 29 december 2026
35. [grok bot: email from background work](https://docs.grok.com/grok-bot/approvals-security-and-privacy.md), checked 29 december 2026
36. [hermes: configuration](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026
37. [hermes: scheduled command approvals](https://hermesagent.com/docs/user-guide/security.md), checked 29 december 2026
38. [grok bot: testing routines](https://docs.grok.com/grok-bot/skills-routines-and-automations.md), checked 29 december 2026
39. [grok bot: automatic computer updates](https://docs.grok.com/grok-bot/security/bot-computers.md), checked 29 december 2026

## read next

- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**grok bot vs chatgpt** both can work with your laptop shut.](https://dusk.bot/vs/grok-bot-vs-chatgpt)
- [**what's the difference between grok bot and grok?** grok bot can sign in and fetch the invoice.](https://dusk.bot/vs/grok-bot-vs-grok)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
