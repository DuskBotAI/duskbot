---
title: "How to fix the OpenClaw gui/501 error on a Mac"
description: "Fix OpenClaw’s gui/501 error over SSH or on a headless Mac. Find the right desktop account and tell a missing LaunchAgent from a stopped one."
url: https://dusk.bot/guides/openclaw-gui-501-gateway-error
---

# how do i fix the openclaw gui/501 error on my mac?

on a mac, `gui/501` is the desktop `launchd` domain for user id `501`. [18] [1] if openclaw can’t find it, sign in to the desktop as the gateway service owner.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-gui-501-gateway-error#how-made)

ssh alone may leave it unavailable. [19] [2] run `openclaw gateway status --deep` first. if the service is installed but stopped, run `openclaw gateway start` next. [1]

## what should i look for if bootstrap failed?

**look for what macos couldn’t find.** if it can’t inspect the desktop session, it’s too early to conclude the service is missing. [1] run the commands on the mac that hosts the gateway. the examples use the default profile. [1] [5]

| symptom | run first | look for | next step |
| --- | --- | --- | --- |
| `gui/501` over ssh [1] [2] | `openclaw gateway status --deep` | macos can’t inspect the gui domain | sign in to the owner’s desktop and retry |
| macos can’t find the service [1] [5] | `openclaw gateway status --deep` | no service for your profile | see if the mac app runs the gateway itself |
| gateway went quiet [3] [1] | `launchctl print gui/$UID/ai.openclaw.gateway` | `state = not running` | fix any reported startup error, then start the service |
| gateway keeps restarting [3] [5] | `tail -n 80 ~/Library/Logs/openclaw/gateway.log` | `EADDRINUSE` or `another gateway instance is already listening` | look for both gateway and node launchagents before changing ports |
| running but unreachable [6] | `openclaw gateway status` | compare the connection address with `Listening:` | if there’s no listener, read `Last gateway error:` |

see also: [openclaw on imessage](https://dusk.bot/guides/openclaw-imessage)

## why does ssh work if macos can’t find domain gui/501?

**ssh can give you a shell while the gateway’s owner is still signed out of the desktop.** [2] [8] openclaw installs its mac background service as a `LaunchAgent`. that’s a job `launchd` runs for one signed-in account. [7] [8]

if your headless [mac mini](https://dusk.bot/guides/openclaw-mac-mini) has rebooted, sign in locally or through **Screen Sharing** if you’ve set it up. choose the mac account that owns the service. another account’s desktop won’t do. [9] [19]

if the gateway has to run before anyone signs in, openclaw suggests a custom system `LaunchDaemon`. you’d have to provide and manage it yourself. [20] [7]

a system job with the same label blocks openclaw’s own service. inspect it with `sudo launchctl print system/<label>` using your gateway label in place of `<label>`. the default is `ai.openclaw.gateway`. [19] [7]

- **keep the system job:** remove the user launchagent and set `OPENCLAW_SERVICE_REPAIR_POLICY=external` when running doctor. [7]
- **keep the launchagent:** unload the system job with `sudo launchctl bootout system/<label>` and move its plist out of `/Library/LaunchDaemons`. sign in to the owner’s desktop and run `openclaw gateway install` next. [21]

see also: [openclaw on iphone](https://dusk.bot/guides/openclaw-ios)

## which commands show the gateway and its launchagent?

**start with gateway status, then ask macos for the job’s state.** open a terminal on the owner’s desktop. use the same openclaw profile that runs the gateway. [1] [12]

for the default profile, run `export OPENCLAW_PROFILE=default` first in every terminal you use. [22] otherwise, `openclaw` may inspect a different profile. [17] leave `$UID` as written so the command uses your account’s id. [23] [18]

```
openclaw gateway status --deep
launchctl print gui/$UID/ai.openclaw.gateway | grep -E 'state|last exit|runs'
```

- **gateway status** looks for extra services without changing the gateway. [4] compare `Config (cli)` with `Config (service)` in the output. if the paths differ, review your profile and `OPENCLAW_STATE_DIR` setting before installing anything. [6]
- **launchctl** shows the state, last exit and run count. if you see `state = not running`, macos found the job. read the exit details before starting it. [3]

**named profile?** replace `<name>` and its brackets with the profile name and run `export OPENCLAW_PROFILE=<name>` first. [17] in the second command, change the label to `ai.openclaw.<profile>` using that same name in place of `<profile>` and its brackets. [5] [21]

## do i need to install the gateway service again?

**only install a missing service if you want the gateway to run in the background.** [1] if the mac app manages your gateway, use its settings below instead. [5]

if you see `SERVICE_DEFINITION_UNKNOWN`, restore access to the service files or `launchd` first. a forced install won’t help. [11]

- **old or duplicate services:** run `openclaw doctor` in a terminal. review which services it offers to remove. press **Enter** to keep them. [24]
- **outdated service:** let active work finish first. the repair restarts the managed gateway once, even if nothing changes. run `openclaw doctor --fix` to apply repairs without prompts. it skips duplicate cleanup. [1] [24]

if you manage the gateway from a terminal, skip the install command for an existing service. before installing a missing one, press **Ctrl+C** in any terminal running that gateway in the foreground. [15]

```
openclaw gateway install
```

installation starts the service without waiting for it to be ready. [25] run the next command after installation or on its own for a stopped service. it waits for a healthy gateway. [26]

```
openclaw gateway start
```

`already-running` means it’s ready. `still-starting` with exit code `2` means startup is taking longer. give it time and run `openclaw gateway status --deep` again. [11]

## what keeps openclaw running after i quit the mac app?

**turn on background hosting in the mac app.** by default, quitting a freshly installed app also stops its gateway. [27] mac app releases from `2026.10.10` onward require macos 26.2 or later. [10]

open **Dashboard → Settings → This Mac** and enable **Keep OpenClaw running when the app is closed**. it’s off by default and unavailable for gateways you manage yourself. **OpenClaw Active** switches the launchagent on or off. [10] [5]

after a normal stop, macos starts the service again at the next login. if you previously used `openclaw gateway stop --disable` it stays off until you run `openclaw gateway start` yourself. [26]

before leaving the mac unattended, [review who can use the gateway](https://dusk.bot/guides/is-openclaw-safe). by default, a trusted owner’s commands can run directly on the mac without a prompt. [28] [29]

## when should i use a safe restart or kickstart?

**if the gateway still answers, use a [safe restart](https://dusk.bot/guides/restart-openclaw) to give replies time to finish.** an immediate restart cuts off replies in progress. the safe option waits up to five minutes for active work, then restarts anyway. [23] [12]

```
openclaw gateway restart --safe
```

exit code `0` here means the gateway received the request. run `openclaw gateway status` afterward to see whether it came back. [12]

**if macos stopped the job**, try the normal start first. the `-k` option can kill a running gateway and interrupt work. use it only if the default launchagent still shows `state = not running` after you’ve fixed any startup error. [3] [18]

```
launchctl kickstart -k gui/$UID/ai.openclaw.gateway
```

## what if another program has the gateway port?

**if the gateway keeps restarting with `EADDRINUSE`, look for duplicate launchagents first.** both `ai.openclaw.gateway.plist` and `ai.openclaw.node.plist` in `~/Library/LaunchAgents/` can point to a restart loop. [18] [5]

if you don’t use node features on this mac, remove the node service with `openclaw node uninstall` first. skip that step if you need those features. [18]

install this wrapper to clear the `launchd` variables. the reinstall can restart a running gateway, so let active work finish first. [3] [11]

```
mkdir -p ~/.local/bin
cat >~/.local/bin/openclaw-launchd-workaround <<'EOF'
#!/bin/sh
set -eu
unset OPENCLAW_LAUNCHD_LABEL LAUNCH_JOB_LABEL LAUNCH_JOB_NAME XPC_SERVICE_NAME || true
exec openclaw "$@"
EOF
chmod 700 ~/.local/bin/openclaw-launchd-workaround

openclaw gateway install \
  --wrapper ~/.local/bin/openclaw-launchd-workaround \
  --force
```

**for a busy port without the restart loop, find out which program is listening before you change ports.** the default port is `18789`. replace `<port>` including the brackets with the port from your status output. [6] [30]

```
lsof -nP -iTCP:<port> -sTCP:LISTEN
```

if you recognize an unwanted process, stop it normally. if the program needs to stay, choose an unused port for openclaw. [31]

an installed service can keep its old port after you edit `gateway.port`. [7] reinstalling replaces the launcher and managed environment. it can restart a live gateway, so let active work finish first. [13] [11]

for a service you manage from the terminal, use its usual profile and environment. replace `<port>` with the new number in both lines. [6] [21]

```
openclaw config set gateway.port <port>
openclaw gateway install --force --port <port>
```

if the old port still shows up, look for a saved `--port` argument or `OPENCLAW_GATEWAY_PORT` in the environment. both take priority over the `gateway.port` setting. [7]

## how can i tell the fix worked?

**look for `Runtime: running`, a successful connection and the `Capability` you expect.** [7] add `--require-rpc` to make sure the gateway can answer a read request. [32]

```
openclaw gateway status --deep --require-rpc
```

ordinary status can exit with code `0` even when the gateway is unhealthy. this version waits during startup and returns a nonzero code if the read fails. [4]

if the gateway answers but messages still don’t arrive, run `openclaw channels status --probe` to test each account. when the gateway is unreachable, that command can only show saved settings. [7]

## questions

### can i run openclaw from ssh until i can sign in to the desktop?

yes, if `gateway.mode` is `local` and the gateway port is free. run `openclaw gateway run` in the foreground and leave that terminal open. closing it stops the gateway. [16] [6] before you sign in to the desktop, press **Ctrl+C** in that terminal to free the port for the launchagent at login. [15] [11]

### why does my gateway profile named mac fail at login?

the app reserves `ai.openclaw.mac.plist` for **Launch at Login**. turning it on can replace that profile’s service file. turning it off removes the file. avoid `mac` as a profile name in any capitalization. [5]

### where can i find the startup error if the dashboard won’t open?

in the mac menu bar, choose **Connection… → Connection**. under **Local Gateway** select **Open logs**. [14] for the default profile, look in `~/Library/Logs/openclaw/gateway.log` for early failures. named profiles use `gateway-<profile>.log` instead. [5]

### why does the gateway come back when i open the dashboard?

a network drop during sleep can crash an older gateway. if `openclaw gateway stability --bundle latest` shows a network error at sleep time, upgrade any version older than `2026.5.26`. [3]

on a dedicated mac, open **Dashboard → Settings → This Mac** and enable **Keep computer awake**. it’s off by default and works only while the mac is connected and hosting. [9]

## sources

1. [openclaw gateway recovery by service state and mac account](https://docs.openclaw.ai/cli/doctor/recovery), checked 29 december 2026
2. [openclaw on inspecting launchd over ssh](https://docs.openclaw.ai/releases/2026.11.10), checked 29 december 2026
3. [openclaw on stopped mac services, sleep and port conflicts](https://docs.openclaw.ai/gateway/troubleshooting/gateway-service-and-process), checked 29 december 2026
4. [openclaw gateway status, connection tests and exit codes](https://docs.openclaw.ai/cli/gateway/query), checked 29 december 2026
5. [openclaw mac app defaults, service labels and startup logs](https://docs.openclaw.ai/platforms/mac/bundled-gateway), checked 29 december 2026
6. [openclaw on busy ports and mismatched settings](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode), checked 29 december 2026
7. [openclaw gateway health, service ports and system launchdaemons](https://docs.openclaw.ai/gateway), checked 29 december 2026
8. [openclaw mac login requirements for background services](https://docs.openclaw.ai/start/wizard-cli-reference), checked 29 december 2026
9. [openclaw on signing in through screen sharing and keeping a mac awake](https://docs.openclaw.ai/platforms/mac/permissions), checked 29 december 2026
10. [openclaw mac app requirements and settings](https://docs.openclaw.ai/platforms/macos), checked 29 december 2026
11. [openclaw gateway installation, startup and login behavior](https://docs.openclaw.ai/cli/gateway/service), checked 29 december 2026
12. [openclaw restart timing and service ownership](https://docs.openclaw.ai/cli/gateway/restart-and-supervision), checked 29 december 2026
13. [openclaw on what a service reinstall replaces](https://docs.openclaw.ai/gateway/doctor/gateway-and-services), checked 29 december 2026
14. [openclaw mac menu bar health and logs](https://docs.openclaw.ai/platforms/mac/health), checked 29 december 2026
15. [openclaw on switching from a terminal to a background service](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
16. [openclaw foreground gateway and terminal shutdown](https://docs.openclaw.ai/cli/gateway/running), checked 29 december 2026
17. [openclaw on selecting the mac profile in a terminal](https://docs.openclaw.ai/platforms/mac/switch-to-npm), checked 29 december 2026
18. [openclaw: service troubleshooting](https://docs.openclaw.ai/gateway/troubleshooting/gateway-service-and-process.md), checked 28 december 2026
19. [openclaw: doctor recovery](https://docs.openclaw.ai/cli/doctor/recovery.md), checked 28 december 2026
20. [openclaw: mac service requirements](https://docs.openclaw.ai/start/wizard-cli-reference.md), checked 29 december 2026
21. [openclaw: switch from a system launchdaemon to a launchagent](https://docs.openclaw.ai/gateway.md), checked 29 december 2026
22. [openclaw: selecting the default mac profile](https://docs.openclaw.ai/platforms/mac/switch-to-npm.md), checked 29 december 2026
23. [openclaw: restart and supervision](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 28 december 2026
24. [openclaw: review old and duplicate gateway services](https://docs.openclaw.ai/gateway/doctor/gateway-and-services.md), checked 29 december 2026
25. [openclaw: install the gateway service](https://docs.openclaw.ai/cli/gateway.md), checked 29 december 2026
26. [openclaw: gateway service](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
27. [openclaw: mac app defaults](https://docs.openclaw.ai/platforms/mac/bundled-gateway.md), checked 29 december 2026
28. [openclaw docs: security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 28 december 2026
29. [openclaw: sandboxing](https://docs.openclaw.ai/gateway/sandboxing.md), checked 28 december 2026
30. [openclaw: gateway port listener](https://docs.openclaw.ai/gateway/stable-https-url.md), checked 29 december 2026
31. [openclaw: gateway faq](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode.md), checked 28 december 2026
32. [openclaw: verify a gateway repair](https://docs.openclaw.ai/cli/gateway/query.md), checked 29 december 2026

## read next

- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)
- [**should i install the openclaw macos app or use terminal?** your mac can run it without the app.](https://dusk.bot/guides/openclaw-macos-app)
- [**why does openclaw say “pairing required”?** read the words after 1008.](https://dusk.bot/guides/openclaw-pairing-required)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
