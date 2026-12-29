---
title: "Hermes Agent vs Claude Code and what Claude Pro covers"
description: "Compare daily briefs, bug fixes and default approvals. See when Hermes spends extra Claude credits and how to tell which account each tool uses."
url: https://dusk.bot/vs/hermes-agent-vs-claude-code
---

# hermes agent vs claude code

pick hermes agent for an assistant that sends daily briefs to telegram while its gateway runs. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/hermes-agent-vs-claude-code#how-made)

pick claude code to fix bugs and open pull requests on claude pro. [20] [21] hermes says its built-in claude sign-in requires max and spends purchased usage credits from the first request. [22]

## the short version

### pick hermes agent if

- you want to sort incoming mail and draft replies for review. [4]
- you want to run your scheduled reports on a local model. [2] [23]

### pick claude code if

- you want to run parallel coding sessions in anthropic's cloud. [20]
- you already pay for claude pro and want the fix to count toward your plan. [21] [24]

see also: [hermes use cases](https://dusk.bot/guides/hermes-agent-use-cases), [grok bot vs chatgpt](https://dusk.bot/vs/grok-bot-vs-chatgpt)

## how do hermes agent and claude code compare?

|  | Hermes Agent | Claude Code |
| --- | --- | --- |
| recurring work [1] [2] | the gateway runs jobs and delivers results to chat or a local file | schedule work in anthropic's cloud, in the desktop app or in a session [25] |
| coding [5] | split a change into kanban tasks and pass the results to a reviewer | read code, edit files and run commands in your project [26] |
| parallel changes [5] | give each task a git worktree | use local git worktrees [27] or separate cloud sessions [20] |
| default approval [6] | `smart` has a separate model call assess flagged commands | in the terminal, a model reviews actions in auto mode [28] |
| model choice [3] | claude, other hosted models or a local model | claude models [29] |
| sign-in [3] | a provider account or api key, or run a model locally | a paid claude plan, claude console, bedrock, google cloud or foundry [30] |
| using a personal claude plan [3] | max at $100 a month [21] plus purchased usage credits for claude sign-in [3] | pro includes claude code for $20 a month [21] |
| editors and phone [19] | vs code, zed and jetbrains through `hermes acp` with the acp extra. hermes mobile connects to your gateway [31] | vs code and jetbrains. control a session from the claude phone app [26] [32] |

## can hermes hand a bug to claude code?

**yes. the bundled `claude-code` skill lets hermes delegate work to the claude code command-line app.** [33]

say password reset links expire the instant customers open them. ask hermes to group the reports in your connected inbox. pass along the steps to reproduce the bug. leave out customer names and live links. [4]

ask claude code for a test that fails before the fix and passes afterward. review the change before asking it to open a pull request. [26] [20]

in hermes, use `/help skills` to find the skill command. [11] the similar-looking `--provider claude-code` flag is shorthand for `--provider anthropic` and selects a model provider. [22]

## what does it cost to sign in to hermes with claude?

**with claude sign-in, hermes spends extra credits even if you haven't touched your included max allowance.** [22]

| what you have | what it covers |
| --- | --- |
| claude pro | use claude code directly. pro can't sign in to hermes through anthropic oauth. [21] [22] |
| claude max | the plan includes claude code. hermes needs purchased usage credits on top. [21] [3] |
| $100 in monthly api credits with max | these can't cover claude code or count as purchased usage credits. [21] [34] |
| an anthropic api key | anthropic bills the key's organization per token at standard api rates, separately from your subscription. [22] |

before buying max for hermes, check anthropic's current rules. as of 29 december 2026, “Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users.” [35]

anthropic may enforce this rule “without prior notice.” [35]

claude lists **Usage credits** under **Settings → Usage** for paid top-ups. [10]

for hermes, run `hermes model` outside a chat. enter an api key, then start a new session. [3] if you choose **Anthropic OAuth**, hermes prefers claude code's own credential store. [22] the in-chat `/model` command only switches between providers you've set up. [3]

## how do i tell which account i'm using?

**run `hermes auth list` and look for the `←` beside the active credential.** [36]

under `anthropic` the labels tell you where each login came from. [7]

- `hermes_pkce` means you signed in through hermes.
- `claude_code` means hermes borrowed your claude code login.
- `ANTHROPIC_API_KEY` means the key came from your environment.

by default, hermes can borrow claude code's login if it lacks a usable one. when either app refreshes it, the other copy can stop working. [37] [6]

for separate logins, run `hermes auth add anthropic` and choose **API key**. hermes stores manual entries in `~/.hermes/auth.json` so keep that file private. [6] [7] in `~/.hermes/config.yaml` add this setting to the `auth` section. [6]

```
auth:
  adopt_external_logins: false
```

run `hermes auth list` again. the `claude_code` row should disappear. this also stops automatic borrowing from codex. [6]

for claude code, run `claude auth status` in your terminal. [10] if you expected plan usage and see api billing, look for an api key taking priority over your subscription. [34]

## which one runs while my laptop sleeps?

**both can. [schedule claude code](https://dusk.bot/guides/claude-code-routines) in anthropic's cloud or keep the hermes gateway on a machine that stays awake.** [25] [1]

for a morning brief, run the gateway on a server or use hermes web. [1] [8] nous portal plus includes cloud hosting for $20 a month. [8] [8]

on your own hermes desktop setup, open **Messaging → Telegram** and select **Create with QR**. scan the code in telegram. hermes links your account and restarts the gateway. [9]

with inbox access set up, send this request in your private chat. each run starts fresh, so name the inbox and the task. [38] [4]

```
every morning at 9am, review new mail in my support inbox.
group password reset reports by error and send the brief here.
leave out names and reset links. don't reply to customers.
```

review the approval card for access to your apps before saving the job. [2]

## why didn't the hermes brief arrive?

**look at the schedule and the delivery separately. a job can finish and still fail to send.** [2]

| what you see | what to do |
| --- | --- |
| `hermes cron status` shows the scheduler stopped ticking | use `hermes gateway restart` for the installed service. look for the last successful tick and the next run. [38] [2] |
| `hermes cron list` shows `delivery_failed` | read the reason beside it. look for the finished brief under `~/.hermes/cron/output/` before running the job again. [2] |
| you created the job in your terminal | the default is a local file. ask hermes to change delivery. jobs created in chat reply there by default. [2] |

a manual retry before the due time can send a real message. the scheduled run still happens. [38]

## how do i keep parallel fixes from overwriting each other?

**give each fix a git worktree so it has its own folder and branch.** [18] [27]

run `claude --worktree feature-auth` in your git repository to start claude code in a new worktree. use a different name for each fix. [27] an untracked `.env` stays behind unless you list it in `.worktreeinclude`. [27]

when you exit, claude code doesn't count gitignored files like `.env` as work to keep. [27] copy any you need outside the worktree first. removing the worktree deletes its folder, branch and everything in them. [27]

you can also use separate cloud sessions. [20] for the reset bug, have one session trace link expiry while another works on the error message.

open **Settings** on a hermes kanban board and set the project directory to your git repository. new tasks inherit a worktree that survives completion. [5] [39]

without a project or workspace setting, the default is `scratch` and hermes deletes that folder when the task finishes. it saves declared deliverables as attachments. don't count on getting other scratch files back. [5]

## will either tool ask me before it pushes code?

**don't rely on a confirmation prompt. both tools use a model to review actions by default.** [28] [40]

claude code starts in auto mode in the terminal. choose manual mode if you want it to ask first. [28]

hermes can approve low-risk commands and reject dangerous ones. it asks about risks like losing uncommitted edits. a task you requested can push or merge without a second prompt. [6] [37]

by default, a local hermes cron job blocks pushes to `main` or `master` and blocks `gh pr merge` too. it can still push a feature branch. [6] [37]

for a say on every hermes shell command, set `terminal: ask` under `approvals.tools` in your configuration. unattended jobs block those calls because nobody can answer. [6]

## how we checked

we compared hermes setup and security guides with anthropic's published plan and claude code details on 29 december 2026. the requirements for claude sign-in through hermes come from nous research. we didn't run either tool or measure coding performance.

## questions

### can i continue a claude code conversation in hermes?

yes. run `hermes --resume @claude` to choose a local conversation. hermes opens a copy and leaves the original alone. tool calls become short notes, so bring along any test output you still need. [12]

### will hermes read my project's claude instructions?

yes, if `CLAUDE.md` is the first matching type of project file. hermes gives `AGENTS.md` priority when both exist. [13] scheduled jobs start outside the project by default. use `--workdir` with an existing absolute directory to load project instructions. [2]

### does running hermes locally keep my code private?

hermes keeps chats and memory under `~/.hermes/` on the host. a hosted model still receives requests. [14] some providers may train on your prompts and replies. hermes blocks models ending in `-contributor` for unattended jobs by default. [16]

sharing usage metrics with nous is separate and off by default. choose **No thanks** during setup. [15] claude code keeps local session logs under `~/.claude/projects/` by default. [12] confirm your claude plan's storage and training terms before sending private code.

### can i move my claude code permissions into hermes?

partly. with the official `agent-importers` plugin installed, use `hermes import-agent claude-code --dry-run` for a preview. hermes maps shell rules from `Bash(...)` and reports rules such as `Read(...)` and `WebFetch` as unmapped. review the gaps before importing. [17]

## sources

1. [hermes messaging gateway and background services](https://hermesagent.com/docs/user-guide/messaging), checked 29 december 2026
2. [hermes scheduled tasks, approvals and delivery failures](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
3. [hermes model providers and claude subscription billing](https://hermesagent.com/docs/integrations/providers), checked 29 december 2026
4. [hermes bundled skills for claude code and inbox triage](https://hermesagent.com/docs/reference/skills-catalog), checked 29 december 2026
5. [hermes kanban tasks, workspaces and review](https://hermesagent.com/docs/user-guide/features/kanban), checked 29 december 2026
6. [hermes command approvals, repository writes and borrowed logins](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
7. [how hermes selects and stores credentials](https://hermesagent.com/docs/user-guide/features/credential-pools), checked 29 december 2026
8. [hermes web hosting and nous portal plans](https://hermesagent.com/), checked 29 december 2026
9. [hermes telegram setup and cloud account linking](https://hermesagent.com/docs/user-guide/messaging/telegram), checked 29 december 2026
10. [openclaw's guide to claude account status and usage credits](https://docs.openclaw.ai/providers/anthropic), checked 29 december 2026
11. [hermes slash commands and installed skills](https://hermesagent.com/docs/reference/slash-commands), checked 29 december 2026
12. [importing local claude code sessions into hermes](https://hermesagent.com/docs/user-guide/sessions), checked 29 december 2026
13. [how hermes chooses project instruction files](https://hermesagent.com/docs/user-guide/features/context-files), checked 29 december 2026
14. [hermes local data storage and model providers](https://hermesagent.com/docs/reference/faq), checked 29 december 2026
15. [hermes shared metrics and consent settings](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
16. [hermes model selection and data training warnings](https://hermesagent.com/docs/user-guide/configuring-models), checked 29 december 2026
17. [importing claude code instructions, skills and permissions](https://hermesagent.com/docs/user-guide/import-from-other-agents), checked 29 december 2026
18. [hermes git worktrees and parallel coding sessions](https://hermesagent.com/docs/user-guide/git-worktrees), checked 29 december 2026
19. [hermes acp setup for vs code, zed and jetbrains](https://hermesagent.com/docs/user-guide/features/acp), checked 29 december 2026
20. [claude code docs: cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
21. [claude pricing](https://claude.com/pricing), checked 29 december 2026
22. [hermes: claude max billing](https://hermesagent.com/docs/integrations/providers.md), checked 29 december 2026
23. [hermes: local models](https://hermesagent.com/docs/user-guide/local-models.md), checked 28 december 2026
24. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 29 december 2026
25. [claude code docs: scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
26. [claude code docs: overview](https://code.claude.com/docs/en/overview), checked 28 december 2026
27. [claude code docs: worktrees](https://code.claude.com/docs/en/worktrees), checked 28 december 2026
28. [claude code docs: permission modes](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
29. [claude code docs: llm gateway](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
30. [claude code docs: authentication](https://code.claude.com/docs/en/authentication), checked 28 december 2026
31. [hermes: mobile](https://hermesagent.com/docs/user-guide/mobile.md), checked 28 december 2026
32. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
33. [hermes: bundled claude code skill](https://hermesagent.com/docs/reference/skills-catalog.md), checked 29 december 2026
34. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 29 december 2026
35. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 29 december 2026
36. [hermes: selected credential](https://hermesagent.com/docs/user-guide/features/credential-pools.md), checked 29 december 2026
37. [hermes: borrowed command-line logins](https://hermesagent.com/docs/user-guide/security.md), checked 29 december 2026
38. [hermes: scheduled task context](https://hermesagent.com/docs/user-guide/features/cron.md), checked 29 december 2026
39. [hermes: kanban worktree retention](https://hermesagent.com/docs/user-guide/features/kanban.md), checked 29 december 2026
40. [hermes: configuration](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how much does hermes agent cost per month?** what the server price leaves out.](https://dusk.bot/ai-plans/hermes-agent)
- [**what's the difference between grok bot and grok?** grok bot can sign in and fetch the invoice.](https://dusk.bot/vs/grok-bot-vs-grok)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
