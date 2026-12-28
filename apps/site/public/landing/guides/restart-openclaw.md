---
title: "How to restart OpenClaw safely or keep the gateway stopped"
description: "Restart the OpenClaw gateway now or let a reply finish first. Find out how to keep OpenClaw stopped and which log to read if the gateway won't come back."
url: https://dusk.bot/guides/restart-openclaw
---

# how do i restart openclaw?

to restart openclaw, run `openclaw gateway restart` on the computer running the gateway. [1] [8] if your agent is busy, use `openclaw gateway restart --safe` instead. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/restart-openclaw#how-made)

with `--safe`, your terminal prompt returns right away. openclaw waits up to 5 minutes for work to finish, then restarts anyway. [1]

## what does each openclaw gateway command do?

the gateway connects your openclaw ai assistant to your chat apps. [7] a restart brings the gateway back automatically. a stop takes every channel on that gateway offline. [1] [2]

if openclaw runs on a server, open a terminal there. [8] commands from the docs, read 28 december 2026. [1] [2]

| what you want | command | what happens next |
| --- | --- | --- |
| restart now [1] | `openclaw gateway restart` | interrupts active replies. waits for the new gateway to be ready |
| let a reply finish [1] | `openclaw gateway restart --safe` | restarts when work finishes or after 5 minutes, whichever comes first |
| stop for now [2] | `openclaw gateway stop` | leaves the service installed. openclaw can return at login on mac or linux, or at boot on linux |
| stay stopped on mac [2] [3] | `openclaw gateway stop --disable` | prevents automatic startup until you start the service again |
| stay stopped on linux or windows [2] [9] | `openclaw gateway uninstall` | after a stop, removes the service and keeps your settings, plugins, sessions and workspaces |
| start again after a stop [2] | `openclaw gateway start` | waits for the installed gateway to be ready |
| diagnose a failed restart [3] [4] | `openclaw gateway status --deep` | shows whether the gateway answers, along with recent crashes and any duplicate services |

see also: [openclaw qmd](https://dusk.bot/guides/openclaw-qmd), [openclaw mission control](https://dusk.bot/guides/openclaw-mission-control)

## should i use --safe or --wait to restart openclaw?

use `--safe` to give openclaw time to finish a reply. the older `--wait` flag can still cut the reply short. [1]

```
openclaw gateway restart --safe
```

if the job needs more than 5 minutes and you can't interrupt it, wait for the result before restarting. [1]

a safe restart can keep old environment variables. if you changed one, let the current job finish and use a plain restart. [1] there's no need to stop and start the gateway separately. [2]

```
openclaw gateway restart
```

with `--safe`, exit code `0` means openclaw accepted the request. [1] after a plain restart, `0` means the new gateway is ready. [1]

## how can i tell if openclaw is back?

look for the latest restart in `~/.openclaw/logs/gateway-restart.log` on a default install. [2] [12] right after a safe restart request, the old gateway can still answer. [1]

once you see the restart, use `--require-rpc` to find out whether the new gateway can answer a request. [4]

```
openclaw gateway status --deep --require-rpc
```

look for `Runtime: running`, a successful connection and the access you expect under `Capability`. [3] without `--require-rpc`, exit code `0` tells you only that the status command finished. [4]

## what if openclaw gateway restart hangs?

open a second terminal on the same computer and see how far openclaw got. [1]

```
openclaw gateway status --deep
```

a plain openclaw restart can wait up to 5 minutes for the new gateway to start. [1] on windows, openclaw allows up to 90 minutes for a large database on a slow disk. [1]

- **`still-starting` or exit code `2`** means the gateway needs more time. leave it running and read the status again before retrying. [1] [2]
- **exit code `1`** means the restart failed, the gateway stopped or the health check failed. [1] on windows, look for `restart failed` in the restart log. if you find it, run the command it shows in a terminal outside openclaw. [1]
- **`Runtime: stopped`** means the service isn't running. read the exit reason. if `Config (cli)` and `Config (service)` differ, make sure you're using the service's profile and state folder. [4] [16]
- **`EADDRINUSE`** means the port is in use. look for a second gateway before stopping anything. on mac, duplicate gateway and node launchagents can cause a restart loop. [18] [16]

if the gateway crashed or failed to restart, read the last saved report. openclaw can show the error even while the gateway is down. [4]

```
openclaw gateway stability --bundle latest
```

if you see `Invalid config`, validate your last edit. a running gateway can ignore a bad edit, then refuse to start with that same file. [17]

```
openclaw config validate
```

fix the setting openclaw names, then start the service again. [1] [8]

## how do i stop openclaw for now?

a stop cuts off replies and background commands in progress, so let the current job finish first. [5] stop the gateway from a terminal outside openclaw. use the account and profile that own the service. [2] [1]

```
openclaw gateway stop
```

still getting replies? the stop command can succeed even when there's no service installed. [2] if you started the gateway by hand, press CtrlC in its terminal. [6] if an external process manager runs the gateway, stop it there. [1]

when you're ready for replies again, start the installed service. on windows, this also turns a disabled scheduled task back on. [2]

```
openclaw gateway start
```

## how do i keep openclaw from starting again at login?

on a mac, add `--disable` when you stop the gateway. openclaw stays off across logins and reboots until you start the service again. [2] [3]

```
openclaw gateway stop --disable
```

if macos says the gui domain is unavailable, sign in to the desktop with the account that owns the service. [8]

on linux or windows, stop the gateway first. to keep openclaw off, remove the background service. uninstalling the service keeps config, plugins, sessions and workspaces. [2] [9]

```
openclaw gateway uninstall
```

if you want your local data gone too, follow the [full openclaw uninstall steps](https://dusk.bot/guides/uninstall-openclaw) instead.

to restore automatic startup, reinstall the service. the second command waits until the gateway can answer. [2] [14]

```
openclaw gateway install
openclaw gateway start
```

## why does openclaw say running when i can't connect?

the service can be running even if your terminal is trying the wrong address. compare the connection address with `Listening:` in the status output. if nothing is listening, read `Last gateway error:` for the cause. [18]

if openclaw reports error `1008`, read the words beside the code. [17] [18]

- **`invalid handshake`** usually means the address or port is wrong, or a proxy changed the request. [18]
- **`pairing required`** means the gateway answered. your device still needs approval. from a device with pairing access, look for your pending request. [17] [15]

```
openclaw devices list
```

## why is openclaw running but still not replying?

openclaw can accept connections before your conversation resumes. look for `restart-resume` in the logs. [5] [6]

```
openclaw logs --follow
```

`waiting-for-access` means openclaw is still verifying the original sender's access. `resumed` means openclaw asked the agent to continue. the job may still be running. [5]

if only one chat app went quiet, use a new terminal to see which channels answer. when the gateway is unreachable, this command can only show saved settings. [3]

```
openclaw channels status --probe
```

if [telegram](https://dusk.bot/guides/openclaw-telegram) answers in private but ignores a group, look for a required mention or a group missing from the allowed list. [13]

see also: [openclaw architecture](https://dusk.bot/guides/openclaw-architecture)

## questions

### how do i restart openclaw if i never installed the service?

start the gateway in a terminal. if the old copy is still running there, press CtrlC first. on windows, use powershell for a native install or your linux shell for a wsl install. [6]

```
openclaw gateway run
```

### will restarting openclaw delete my chats?

no. openclaw keeps your chat history, but background commands end. scheduled jobs follow their own schedule and catch-up rules. an agent can repeat an action when a conversation resumes. [5]

say the gateway restarted while your agent was sending an email. look in your sent folder before asking the agent to send it again.

### can i stop one openclaw task without stopping the gateway?

yes. press **stop** in the chat or send the following as a message on its own. typing the word stop without the slash sends a normal message to the agent. [10]

```
/stop
```

### do i need to restart openclaw after changing models?

no. by default, openclaw uses your [new model](https://dusk.bot/guides/best-model-for-openclaw) on the next turn. a reply in progress finishes with the previous settings. if you turned off config reload, restart the gateway to apply the change. [11]

## sources

1. [openclaw restart options, wait times and exit codes](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 28 december 2026
2. [openclaw gateway service commands](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
3. [openclaw gateway runbook](https://docs.openclaw.ai/gateway.md), checked 28 december 2026
4. [openclaw gateway status and connection checks](https://docs.openclaw.ai/cli/gateway/query.md), checked 28 december 2026
5. [how openclaw resumes interrupted work](https://docs.openclaw.ai/gateway/restart-recovery.md), checked 28 december 2026
6. [openclaw logs and restarting from a terminal](https://docs.openclaw.ai/help/faq/logging-and-debugging.md), checked 28 december 2026
7. [what openclaw and the gateway do](https://docs.openclaw.ai/help/faq/what-is-openclaw.md), checked 28 december 2026
8. [openclaw service recovery on a local or remote computer](https://docs.openclaw.ai/cli/doctor/recovery.md), checked 28 december 2026
9. [openclaw service removal by operating system](https://docs.openclaw.ai/install/uninstall.md), checked 28 december 2026
10. [openclaw chat commands for stopping a task](https://docs.openclaw.ai/help/faq/chat-commands-and-stopping.md), checked 28 december 2026
11. [which openclaw settings take effect without a restart](https://docs.openclaw.ai/gateway/configuration/hot-reload.md), checked 28 december 2026
12. [where openclaw keeps its state and logs](https://docs.openclaw.ai/help/faq/where-things-live-on-disk.md), checked 28 december 2026
13. [openclaw troubleshooting for missing replies](https://docs.openclaw.ai/gateway/troubleshooting/agent-replies-and-control-ui.md), checked 28 december 2026
14. [openclaw setup and service startup](https://docs.openclaw.ai/start/getting-started.md), checked 28 december 2026
15. [openclaw device pairing requests and permissions](https://docs.openclaw.ai/cli/devices.md), checked 28 december 2026
16. [openclaw service errors and duplicate processes](https://docs.openclaw.ai/gateway/troubleshooting/gateway-service-and-process.md), checked 28 december 2026
17. [openclaw config errors and connection warnings](https://docs.openclaw.ai/gateway/troubleshooting/config-validation-and-probes.md), checked 28 december 2026
18. [openclaw: gateway faq](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode.md), checked 28 december 2026

## read next

- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)
- [**how do i set up an openclaw slack bot?** two tokens, no public address.](https://dusk.bot/guides/openclaw-slack)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
