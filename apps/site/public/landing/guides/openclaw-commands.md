---
title: "OpenClaw commands cheat sheet for the terminal and chat"
description: "Find OpenClaw CLI and slash commands by task. Stop a reply, see your remaining quota and spot which reset and uninstall options delete local data."
url: https://dusk.bot/guides/openclaw-commands
---

# openclaw commands for the terminal and chat

run `openclaw --help` in your terminal to list cli commands. [1] [2] use `openclaw status` to inspect the gateway and channels. [37]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-commands#how-made)

in chat, send `/commands` to browse slash commands or `/status` to see which model answered. [38] [39] send `/stop` on its own to end a run without resetting the conversation. [38] [28]

## which openclaw commands do i run in the terminal?

**use the terminal to set up openclaw, find faults and manage the gateway.** the gateway connects your chat apps. [40] run service commands on the computer that hosts it, from a terminal outside the agent. [11]

if you're investigating a problem, start with `openclaw doctor --lint` for a read-only report. plain `openclaw doctor` can update old settings and state on its own. [41]

| what you want to do | terminal command | what happens |
| --- | --- | --- |
| see what's running [3] | `openclaw status` | shows the gateway, channels, sessions and updates without changing anything |
| set up openclaw [4] [36] | `openclaw onboard` | tests your model with a real request. quick start offers to install the background service by default |
| change an existing setup [1] | `openclaw configure` | lets you choose which parts to change |
| connect a chat account [1] [5] | `openclaw channels add` | opens guided setup in an interactive terminal |
| open the dashboard [6] | `openclaw dashboard` | pairs the browser as an administrator. use a browser you trust because it stays paired |
| find the default model [7] | `openclaw models status` | shows the default, fallback models and sign-in status. a model picked for one chat won't appear here |
| see the last health report [8] | `openclaw health` | shows the last completed result for the default agent's accounts. use `openclaw health --verbose` for a fresh result across all accounts |
| inspect the background service [9] [10] | `openclaw gateway status` | look for `Runtime: running` and a successful connection |
| start the installed service [9] | `openclaw gateway start` | waits for the gateway to become ready. `still-starting` means the service is still running |
| give active work time to finish [11] | `openclaw gateway restart --safe` | requests a restart. the gateway waits up to 5 minutes |
| stop the background service [9] | `openclaw gateway stop` | stops the gateway. on macos it returns at the next login |
| test chat connections now [5] | `openclaw channels status --probe` | tests each account. if the gateway is unreachable, you see saved settings only |
| watch for errors [12] | `openclaw logs --follow` | prints new gateway log lines as they arrive |
| diagnose without repairs [13] | `openclaw doctor --lint` | reports problems with settings, models, plugins and local data |
| review security [14] | `openclaw security audit` | inspects settings and files without changing them |
| preview an update [15] | `openclaw update --dry-run` | shows the target version and restart plan. run `openclaw update` to apply the update |
| make a backup [16] | `openclaw backup create --verify` | writes an archive and verifies it. keep it private because it contains credentials |
| remove the background service [9] | `openclaw gateway uninstall` | **removes the service.** keeps settings, plugins, sessions and workspaces |
| reset the local installation [17] | `openclaw reset` | **deletes data.** asks which scope to remove. `full` includes every workspace |
| choose what to uninstall [18] [19] | `openclaw uninstall` | **can delete local data.** only the gateway service starts selected. the cli stays installed |

## which openclaw slash commands work in chat?

**put the slash at the start of your message.** send `/commands` alone for the list available in your chat. add a search word after it to narrow the list. that word never reaches the model. [20] [38]

replace anything in angle brackets with your own words, including the brackets.

| what you want to do | send in chat | what happens |
| --- | --- | --- |
| get short help | `/help` | shows the command summary. [20] |
| find your sender id | `/whoami` | shows the id openclaw sees for you. [20] |
| inspect the current run | `/status` | shows runtime details and provider usage when available. [38] |
| browse models | `/model list` | opens the provider list. [20] |
| return to the default model | `/model default -s` | clears the model choice for this chat only. [20] |
| see available tools | `/tools` | lists what the agent can use in this conversation. [38] |
| see what's filling the prompt | `/context list` | shows workspace files and their approximate sizes. [35] |
| ask a side question | `/btw <question>` | leaves the question and answer out of the conversation history. [20] |
| correct work in progress | `/steer <message>` | gives the agent guidance at its next opportunity. needs a gateway. [21] |
| give it the next job | `/followup <message>` | waits behind current and queued work. [21] |
| stop a reply | `/stop` | ends the run. **can cancel queued messages** in a channel. [24] |
| shorten a long conversation | `/compact` | summarizes older messages and keeps the full transcript. [23] |
| change topics | `/new` | archives the current session and starts fresh. **clears its goal.** [20] [22] |
| start over in this chat | `/reset` | resets the session in place. **clears its goal.** [20] [22] |
| pause an ongoing goal | `/goal pause` | stops automatic turns until you resume the goal. [22] |
| remove the goal | `/goal clear` | **removes the objective** from this session. use pause if you want to resume it. [22] |

## how do i stop a run without losing my next message?

**where you send the stop command decides what happens to waiting messages.** typing `stop` without the slash sends an ordinary message. [28]

- **in a chat channel**, sending `/stop` cancels the waiting turns you control and stops the run. send your next request after the stop. [42] [24]
- **in the browser**, the **Stop** button and `/stop` keep your draft and queued messages. openclaw fixed the queue behavior in version 2026.12.7. [43] [27]
- **in terminal chat**, press `Esc` to stop the current reply and let the next item start. a session-wide `/stop` clears the whole queue. [44] in gateway mode, version 2026.12.20 keeps the queue when it recognizes the active reply. after restoring history, `Esc` can still clear it. [25] [26]

if the agent started a service with `background: true`, it keeps running after `/stop` ends the reply. ask the agent to stop that specific process using its session id. [34] [28]

stopping a reply leaves the goal active. it continues after the next turn that ends normally. send `/goal pause` to stop automatic turns. [22]

see also: [claude code /buddy](https://dusk.bot/guides/claude-code-buddy)

## what's the difference between /new, /reset and /compact?

**use `/compact` to keep working on the same job and `/new` to change topics.** use `/reset` when you want a fresh start in the current session. [23] [38]

**keeping the job.** compaction happens automatically by default. you can guide a manual summary with up to 800 characters after the command. [23]

```
/compact Focus on the API design decisions
```

wait for the current reply to finish first. `/compact` can stop an active run but keeps queued messages and pending command results. [24]

**starting over.** both `/new` and `/reset` clear the session goal. [45] they cancel queued messages and discard pending command results. [46] openclaw keeps the earlier transcript. automatic disk cleanup can remove old reset archives later. the default disk budget is `10gb` per agent. [47] [32]

in the browser, `/new` normally opens a separate chat. if you see **Reset conversation?**, confirming resets the current conversation and keeps its dashboard. [20] to bring an archived chat back, open its session menu and choose **Restore**. [33]

## how do i see which model answered and how much quota is left?

**send `/status` in the conversation you're asking about.** if a fallback model answered, you'll see both the model you chose and the one that replied. [39]

look under **Auth** for the account whose quota you're seeing. another account may have handled the last reply. `/model status` shows sign-in and endpoint details, without usage figures. [29] [20]

for a breakdown across providers, run this in your terminal. [48] [29]

```
openclaw status --usage
```

- **`X% left`** shows the remaining allowance. some providers return a balance instead. [29]
- **`Timeout`** means the provider didn't answer in time. [3]
- **no quota in chat?** the provider has to report usage and tracking must be on. `/usage cost` gives a separate estimate from local records. [20] [29]

if several agents share the installation and there's no default, add `--agent <id>` with the agent's id. [3]

## how do i restart the gateway without cutting off a reply?

**let important work finish first.** a plain restart interrupts replies. the safe restart gives active work up to 5 minutes, then restarts anyway. [11] [49]

```
openclaw gateway restart --safe
```

exit code `0` here means the gateway received the request. you still need to confirm it came back. [49]

`--safe` can keep the gateway's old environment variables. if you changed them, run `openclaw gateway restart` once replies finish. [49]

```
openclaw gateway status
```

look for `Runtime: running` and a successful connection. if startup is taking a while, run `openclaw gateway status --deep` before trying another [gateway restart](https://dusk.bot/guides/restart-openclaw). [10] [9]

**running, but no reply?** run `openclaw channels status --probe` and look for `works` or `audit ok` where supported. [10] then watch `openclaw logs --follow` while you send a message. `mention required` means you need to mention the bot. `pairing` can mean your account still needs approval. [30]

## which reset and uninstall commands delete local data?

**to remove the background service and keep your chats, run `openclaw gateway uninstall` in your terminal.** your settings, plugins and workspaces stay too. [50]

before removing data, make a verified backup. it includes credentials, so keep the archive private. [51] [16]

copy work in managed chat worktrees separately. [16] **the archive also skips completed transcripts and logs.** copy any `.jsonl` and `.log` files you need from `sessions/`, `agents/<agentId>/sessions/`, `cron/runs/` and `logs/` separately. [51] [16]

```
openclaw backup create --verify
```

**reset the installation.** preview the databases, sessions and archives at risk before choosing a scope. [52]

```
openclaw reset --dry-run
```

`openclaw reset` asks what to remove. `config` removes the settings file. `config+creds+sessions` also removes credentials and every agent's session history, keeping workspaces and memory. `full` deletes the entire state directory and all workspaces. there's no sessions-only option. [17]

**uninstall local data.** deleted state and workspaces cannot be recovered without a backup. preview all four removal options first. [18] [19]

```
openclaw uninstall --dry-run --all
```

run `openclaw uninstall` to choose. the prompt preselects only the service. removing state keeps workspaces unless you select those too. removing a workspace alone keeps credentials and sessions. [18] [19]

in the default layout, `openclaw reset --scope full` and `openclaw uninstall` leave update recovery copies in `<stateDir>.update-captures/`. [17] [18] they can contain secrets. delete them yourself only when you no longer need them for recovery. [17]

the cli stays installed. [removing openclaw completely](https://dusk.bot/guides/uninstall-openclaw) takes a separate step for your installation method. [19]

see also: [openclaw memory](https://dusk.bot/guides/openclaw-memory)

## questions

### why does openclaw answer my messages but ignore slash commands?

a channel can let you chat while denying command access. openclaw silently ignores a denied text command. a denied native command gets a refusal. ask the owner to review command access for your account. some channel plugins reserve commands for owners. [20]

### why can't i register /status in slack?

slack reserves that name. register `/agentstatus` for the native command. you can still type `/status` in a slack message. [20]

### can i chat with openclaw from the terminal while the gateway is down?

yes. run `openclaw chat` for local mode. most local tools work there. features that need the gateway stay unavailable. run `openclaw tui` to connect through the gateway when it's back. [25]

### does openclaw ask before running shell commands?

by default, the agent can run shell commands on the gateway computer without approval. those commands can create, change or delete files. [53] in the browser's **Permissions** menu, choose **Read only** to deny openclaw's command tool for that session. plugin tools that run commands have separate rules. [31] the chat command `/bash` is off by default. [20]

## sources

1. [openclaw cli commands, setup and help flags](https://docs.openclaw.ai/cli), checked 29 december 2026
2. [openclaw commands listed in terminal help](https://docs.openclaw.ai/plugins/manifest), checked 29 december 2026
3. [openclaw status output and provider quota](https://docs.openclaw.ai/cli/status), checked 29 december 2026
4. [openclaw guided setup and model verification](https://docs.openclaw.ai/cli/onboard), checked 29 december 2026
5. [openclaw channel accounts and live connection tests](https://docs.openclaw.ai/cli/channels), checked 29 december 2026
6. [openclaw dashboard and browser administrator access](https://docs.openclaw.ai/cli/dashboard), checked 29 december 2026
7. [openclaw default models and provider sign-in](https://docs.openclaw.ai/cli/models), checked 29 december 2026
8. [openclaw health reports and fresh account tests](https://docs.openclaw.ai/cli/health), checked 29 december 2026
9. [openclaw gateway service commands and removal](https://docs.openclaw.ai/cli/gateway/service), checked 29 december 2026
10. [openclaw gateway and channel troubleshooting](https://docs.openclaw.ai/gateway/troubleshooting), checked 29 december 2026
11. [openclaw restart timing and exit codes](https://docs.openclaw.ai/cli/gateway/restart-and-supervision), checked 29 december 2026
12. [openclaw gateway logs](https://docs.openclaw.ai/cli/logs), checked 29 december 2026
13. [openclaw doctor and read-only diagnostics](https://docs.openclaw.ai/cli/doctor), checked 29 december 2026
14. [openclaw security audit modes](https://docs.openclaw.ai/cli/security), checked 29 december 2026
15. [openclaw updates and previews](https://docs.openclaw.ai/cli/update), checked 29 december 2026
16. [openclaw backup verification and excluded files](https://docs.openclaw.ai/cli/backup), checked 29 december 2026
17. [openclaw reset scopes and deletion previews](https://docs.openclaw.ai/cli/reset), checked 29 december 2026
18. [openclaw uninstall options and recovery limits](https://docs.openclaw.ai/cli/uninstall), checked 29 december 2026
19. [openclaw uninstall defaults and cli removal](https://docs.openclaw.ai/install/uninstall), checked 29 december 2026
20. [openclaw slash commands and channel differences](https://docs.openclaw.ai/tools/slash-commands), checked 29 december 2026
21. [openclaw steering and follow-up messages](https://docs.openclaw.ai/tools/steer), checked 29 december 2026
22. [openclaw goal controls and resets](https://docs.openclaw.ai/tools/goal), checked 29 december 2026
23. [openclaw conversation summaries and saved history](https://docs.openclaw.ai/concepts/compaction), checked 29 december 2026
24. [openclaw session controls and waiting messages](https://docs.openclaw.ai/concepts/session-controller), checked 29 december 2026
25. [openclaw terminal chat and keyboard shortcuts](https://docs.openclaw.ai/web/tui), checked 29 december 2026
26. [openclaw 2026.12.20 terminal queue behavior](https://docs.openclaw.ai/releases/2026.12.20), checked 29 december 2026
27. [openclaw 2026.12.7 browser stop fix](https://docs.openclaw.ai/releases/2026.12.7), checked 29 december 2026
28. [openclaw on stopping active tasks and background processes](https://docs.openclaw.ai/help/faq/chat-commands-and-stopping), checked 29 december 2026
29. [openclaw provider quotas, accounts and local cost estimates](https://docs.openclaw.ai/concepts/usage-tracking), checked 29 december 2026
30. [openclaw fixes for connected channels that stay quiet](https://docs.openclaw.ai/gateway/troubleshooting/channel-delivery-and-tools), checked 29 december 2026
31. [openclaw permissions for commands in a session](https://docs.openclaw.ai/gateway/permission-modes), checked 29 december 2026
32. [openclaw session cleanup and default disk limits](https://docs.openclaw.ai/gateway/config-agents/sessions), checked 29 december 2026
33. [openclaw session menu and archive controls](https://docs.openclaw.ai/web/control-ui/sessions-and-sidebar), checked 29 december 2026
34. [openclaw background commands and independent services](https://docs.openclaw.ai/gateway/background-process), checked 29 december 2026
35. [openclaw context reports and workspace file sizes](https://docs.openclaw.ai/concepts/context), checked 29 december 2026
36. [openclaw quick start and background service defaults](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
37. [openclaw: cli reference](https://docs.openclaw.ai/cli/status.md), checked 28 december 2026
38. [openclaw: chat command search](https://docs.openclaw.ai/tools/slash-commands.md), checked 28 december 2026
39. [openclaw: model failover](https://docs.openclaw.ai/concepts/model-failover.md), checked 29 december 2026
40. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
41. [openclaw: read-only diagnosis](https://docs.openclaw.ai/cli/doctor.md), checked 29 december 2026
42. [openclaw: canceling queued channel messages](https://docs.openclaw.ai/concepts/queue.md), checked 29 december 2026
43. [openclaw: browser stop behavior](https://docs.openclaw.ai/web/control-ui/chat.md), checked 29 december 2026
44. [openclaw: terminal chat queue](https://docs.openclaw.ai/web/tui.md), checked 29 december 2026
45. [openclaw: goals after a reset](https://docs.openclaw.ai/tools/goal.md), checked 29 december 2026
46. [openclaw: session reset and waiting work](https://docs.openclaw.ai/concepts/session-controller.md), checked 29 december 2026
47. [openclaw: transcript retention after a reset](https://docs.openclaw.ai/reference/session-management-compaction/maintenance.md), checked 29 december 2026
48. [openclaw: remaining provider quota](https://docs.openclaw.ai/cli.md), checked 29 december 2026
49. [openclaw: restart and supervision](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 28 december 2026
50. [openclaw: gateway service](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
51. [openclaw: verified backup](https://docs.openclaw.ai/cli/backup.md), checked 29 december 2026
52. [openclaw: local reset preview](https://docs.openclaw.ai/cli/reset.md), checked 29 december 2026
53. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**how do i change the model in openclaw?** try it in one chat before you set the default.](https://dusk.bot/guides/openclaw-change-model)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
