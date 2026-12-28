---
title: "How to turn on the OpenClaw sandbox and verify each chat"
description: "OpenClaw sandboxing is off by default, even with Docker. Compare modes, copy settings for separate sessions and see which tools still run on the host."
url: https://dusk.bot/guides/openclaw-sandbox
---

# is openclaw sandboxed by default?

the openclaw sandbox is off by default, even with a docker install. [26]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-sandbox#how-made)

to isolate command and file tools in every session, build the docker sandbox image and set `agents.defaults.sandbox.mode` to `"all"`. [27] [28] the gateway, plugins and mcp tools stay on the host. [5] send `/status` in the chat and look for `sandbox` beside `Execution`. [29]

## which openclaw sandbox mode should i use?

**choose `all` to cover your main chat too.** [28]

on a fresh install, shell commands can change or delete files outside the agent's working folder without asking. [30] [31]

in the web app, **Home** is the main session. [3] `non-main` still covers direct messages from other people, even when they share that conversation. [32]

these are the defaults before agent or chat overrides. [4] [1] a role with `sandbox: "required"` covers new sessions that person creates, even in `off` mode. if the sandbox can't start, commands fail. [33] [1]

| mode | main chat tools | tools in other sessions and groups | gateway |
| --- | --- | --- | --- |
| `off` (default) [1] [2] | host | host | host |
| `non-main` [1] [2] | host | sandbox | host |
| `all` [1] [2] | sandbox | sandbox | host |

## how do i build the openclaw sandbox image?

**build `openclaw-sandbox:trixie-slim` on the machine that runs the gateway.** [27] docker is the default backend. make sure the `docker` command works there. [6] if the gateway itself runs in docker, use the compose instructions below. [8]

**npm shortcut.** doctor can rewrite your config without asking. [34] it restarts the managed gateway once even if nothing changed, or starts it if stopped. [35] to build only the image, use the matching script below. [7]

if you want the repairs too, set `agents.defaults.sandbox.mode` to `"non-main"` or `"all"`, then run `openclaw doctor --fix` to build the default image. [27]

**global npm install.** run the builder in your terminal. [27]

```
bash "$(npm root -g)/openclaw/scripts/sandbox-image-build.sh"
```

**local npm install.** run the project's copy instead. [7]

```
node_modules/openclaw/scripts/sandbox-image-build.sh
```

**source checkout.** run this from the openclaw repository root. [27]

```
scripts/sandbox-setup.sh
```

**skills that need node fail in the default image.** it doesn't include node. [27] from a source checkout, run `scripts/sandbox-common-setup.sh` and set `agents.defaults.sandbox.docker.image` to `"openclaw-sandbox-common:trixie-slim"`. [27] [27] or install node with `docker.setupCommand` if your sandbox allows package installs. [7] [21]

see also: [openclaw safety](https://dusk.bot/guides/is-openclaw-safe)

## what if the gateway already runs in docker?

**the [gateway](https://dusk.bot/guides/openclaw-architecture) stays in its own container and creates separate containers for tools.** it needs the host's docker socket. never mount that socket in an agent sandbox. that gives the agent control of the host. [6]

[compose setup](https://dusk.bot/guides/openclaw-docker) needs git, docker desktop or engine and compose v2. [26] the script rewrites `.env` from your shell and the defaults. for an existing install, stop the stack and load your saved values into the shell from the repository root first. [9] [36]

```
set -a
. ./.env
set +a
```

run both lines from the repository root. [37] [8]

```
export OPENCLAW_SANDBOX=1
./scripts/docker/setup.sh
```

if sandbox setup fails, the script switches sandbox mode back to `off`. [37] the gateway needs bind mounts for its state and workspace. named volumes won't work here. [6]

once the gateway starts, use `docker compose exec openclaw-gateway bash` to run the next openclaw commands inside it. keep the same compose files in the same order. [8]

## what setting gives every session its own sandbox?

**set `mode` to `"all"` and `scope` to `"session"`.** with the default `agent` scope, an agent's chats share a container. `shared` puts all agents together. [32] [1]

run `openclaw config file` to find the active file. open the path it prints, usually `~/.openclaw/openclaw.json` on the gateway machine. merge these fields into the existing settings. [10]

```
{
  "agents": {
    "defaults": {
      "sandbox": {
        "mode": "all",
        "backend": "docker",
        "scope": "session",
        "workspaceAccess": "none",
        "docker": { "network": "none" }
      }
    }
  },
  "tools": { "elevated": { "enabled": false } }
}
```

this keeps the tool container offline and hides the agent's usual workspace. [21] it also turns off elevated commands for everyone. [11]

if a task needs outbound access, change `docker.network` from `"none"` to `"bridge"`. openclaw blocks `"host"`. [38]

save the file and run this in the terminal. [39]

```
openclaw config validate
```

if it exits with code `1`, fix the reported setting and try again. [12] by default the gateway uses valid changes on the next turn. an invalid edit leaves the old settings in place. [13]

## how do i know if this chat is sandboxed?

**send `/status` on its own and read the `Execution` field.** it shows `host` or `sandbox`. `Runtime` tells you which software is answering. [29]

in your terminal, find the chat's full `key` with the first command. replace `agent:main:main` in the second command if you're checking a different session. [15] [40]

```
openclaw sessions --all-agents --json
openclaw sandbox explain --session agent:main:main
```

look for mode `all`, scope `session` and workspace access `none`. review the mounted folders too. [14] if chat still shows `host`, look for a different `agents.entries.*.sandbox.mode` or a chat exception. [4] [1]

ask the agent to list its working folder with the `ls` tool. a text reply can arrive even if the image is missing. if the tool returns build instructions, run the builder for your install. [5] [7]

then look for your session, the docker backend and a matching config in this list. [40]

```
openclaw sandbox list
```

if the status is unknown, make sure openclaw can reach docker. [14]

see also: [openclaw with gemini](https://dusk.bot/guides/openclaw-gemini)

## which files can the sandbox change?

**`workspaceAccess` defaults to `"none"`, so the sandbox has its own writable folder.** you'll find it under `~/.openclaw/sandboxes` on the host. [41]

- `"ro"` shows the agent workspace at `/agent` and disables `write`, `edit` and `apply_patch`. [16]
- `"rw"` allows edits at `/workspace` unless a required sandbox reduces access to `"ro"`. [16]

extra folders in `docker.binds` stay visible even with `"none"`. they allow writes by default. add `:ro` for read-only access. blocking the `write` tool alone still lets shell commands edit files. [17]

managed projects work differently. with `worktree: true`, openclaw gives the session a private project copy and saves changes back to the host after each command. [16]

## what still runs on the host with all sessions sandboxed?

**the gateway still runs plugins and [mcp tools](https://dusk.bot/guides/openclaw-mcp) on the host.** the regular tool rules and `tools.sandbox.tools` must both allow a call. [20]

**coding agents.** local claude code runs on the host. the sandbox limits openclaw's own file and command tools. [42] acp agents also run outside the openclaw sandbox. [32]

**native agents.** approve native permissions in **Models → Installed agents** and openclaw remembers your choice for the selected agent. every new chat that agent starts on that runtime gets **Full access** with optional sandboxing off. [43]

for a runtime configured manually without consent, an admin can choose **Continue for this session**. only that chat uses native permissions until a reset or runtime change. [28] [43]

**shell commands.** `tools.exec.host` defaults to `auto`, which uses an active sandbox. a different target in your settings or the chat's `/exec` directive can send commands elsewhere. [18]

**elevated access.** by default, `tools.elevated.enabled` lets approved senders run `exec` on the gateway or a paired node. an empty channel list under `tools.elevated.allowFrom` allows nobody. omit the channel and its plugin may supply a fallback. [11]

**code mode.** the default `node` executor runs javascript in the gateway process. for isolation, go to **Settings → Agents & Tools → Labs** and choose **QuickJS** for **Code Mode executor**. the code can still call any tools you allow. [19]

**telemetry.** the gateway sends daily update requests, installation counts and update results to openclaw by default. feature statistics start off. setting `update.checkOnStart` to `false` stops these reports and automatic updates. [23]

## why is my container still using the old settings?

**existing containers can keep old settings until you recreate them.** even `/new` and `/reset` normally keep the container. managed project sessions get a new sandbox on reset. [14] [1]

copy out anything you need first. docker keeps workspace files on the host, but everything else inside the container is lost. [6] on ssh or openshell in `remote` mode, recreation deletes the remote workspace. changes you haven't copied back are lost. [14] crabbox releases the machine and its files. [24]

stop the gateway first. for an installed background service, run these one at a time in an interactive terminal. use the exact key from `openclaw sandbox list` in place of `agent:main:main` and confirm only that sandbox. [25] [14]

```
openclaw gateway stop
openclaw sandbox recreate --session "agent:main:main"
openclaw gateway start
```

openclaw builds the replacement on the next run. [40]

## questions

### can an admin turn off the sandbox for one chat?

yes, unless the creator's role requires it. tools can then reach the host. the exception survives restarts and resets. for a blocked tool, review its policy first. [1] [17] with `operator.admin`, stop the active run and call `sessions.patch` with `sandboxMode: "off"` for that chat. send `sandboxMode: null` to restore the configured mode. [28] [1]

### can i run the openclaw sandbox without docker?

yes. `agents.defaults.sandbox.backend` also accepts `podman` for local containers, `ssh` for another machine and `openshell` for a managed sandbox. [28] [1] `crabbox` uses a temporary cloud machine and needs crabbox 0.85.1 or later with daytona access. [24] the sandboxed browser requires docker. [21]

### how can a sandbox with no network still search the web?

docker tool containers have no network by default. [44] openai and anthropic can run [web search](https://dusk.bot/guides/openclaw-web-search) on their own servers when the tool is allowed. set `tools.web.search.enabled` to `false` to disable hosted and managed search. [22]

### when does openclaw remove an idle sandbox?

openclaw normally stops the docker container after 15 idle minutes. temporary files disappear, but workspace files stay. a running turn or tracked background command keeps it awake. [6] by default, openclaw removes unused containers after 24 idle hours or 7 days of age. it skips sandboxes still in use. [21]

## sources

1. [openclaw sandbox modes, scope and chat exceptions](https://docs.openclaw.ai/gateway/sandboxing/modes-scope-and-backend), checked 29 december 2026
2. [openclaw sandbox defaults and gateway location](https://docs.openclaw.ai/gateway/sandboxing), checked 29 december 2026
3. [openclaw main session and home chat](https://docs.openclaw.ai/concepts/main-session), checked 29 december 2026
4. [openclaw sandbox settings for individual agents](https://docs.openclaw.ai/tools/multi-agent-sandbox-tools), checked 29 december 2026
5. [which openclaw tools run on the host](https://docs.openclaw.ai/gateway/sandboxing/what-gets-sandboxed), checked 29 december 2026
6. [openclaw docker containers, mounts and idle stops](https://docs.openclaw.ai/gateway/sandboxing/docker-backend), checked 29 december 2026
7. [building the openclaw sandbox images](https://docs.openclaw.ai/gateway/sandboxing/images-and-setup), checked 29 december 2026
8. [openclaw docker compose setup and gateway shell](https://docs.openclaw.ai/install/docker/compose-operations), checked 29 december 2026
9. [keeping openclaw compose settings when rerunning setup](https://docs.openclaw.ai/install/docker/networking-and-storage), checked 29 december 2026
10. [finding and editing the openclaw configuration](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
11. [openclaw elevated commands and sender lists](https://docs.openclaw.ai/tools/elevated), checked 29 december 2026
12. [openclaw configuration validation and errors](https://docs.openclaw.ai/cli/config), checked 29 december 2026
13. [when openclaw gateway changes take effect](https://docs.openclaw.ai/gateway/configuration/hot-reload), checked 29 december 2026
14. [inspecting and recreating openclaw sandboxes](https://docs.openclaw.ai/cli/sandbox), checked 29 december 2026
15. [finding complete openclaw session keys](https://docs.openclaw.ai/cli/sessions), checked 29 december 2026
16. [openclaw workspace access and managed project copies](https://docs.openclaw.ai/gateway/sandboxing/workspace-access), checked 29 december 2026
17. [openclaw tool policy and writable host folders](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated), checked 29 december 2026
18. [openclaw shell commands and host selection](https://docs.openclaw.ai/tools/exec), checked 29 december 2026
19. [openclaw code mode executors and isolation](https://docs.openclaw.ai/tools/code-mode/executors), checked 29 december 2026
20. [openclaw plugin and mcp tools in sandboxed sessions](https://docs.openclaw.ai/gateway/sandboxing/supported-capability-matrix), checked 29 december 2026
21. [openclaw sandbox network, browser and cleanup defaults](https://docs.openclaw.ai/gateway/config-agents/sandbox), checked 29 december 2026
22. [openclaw provider-hosted web search](https://docs.openclaw.ai/tools/web), checked 29 december 2026
23. [openclaw gateway telemetry and update controls](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
24. [openclaw crabbox requirements and file lifetime](https://docs.openclaw.ai/gateway/sandboxing/crabbox-backend), checked 29 december 2026
25. [stopping and starting the openclaw gateway service](https://docs.openclaw.ai/cli/gateway/service), checked 29 december 2026
26. [openclaw: docker](https://docs.openclaw.ai/install/docker.md), checked 28 december 2026
27. [openclaw: sandbox images and setup](https://docs.openclaw.ai/gateway/sandboxing/images-and-setup.md), checked 29 december 2026
28. [openclaw: sandbox modes](https://docs.openclaw.ai/gateway/sandboxing/modes-scope-and-backend.md), checked 28 december 2026
29. [openclaw: chat commands](https://docs.openclaw.ai/tools/slash-commands.md), checked 29 december 2026
30. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
31. [openclaw: agent workspace](https://docs.openclaw.ai/concepts/agent-workspace.md), checked 28 december 2026
32. [openclaw: sandbox settings per agent](https://docs.openclaw.ai/tools/multi-agent-sandbox-tools.md), checked 29 december 2026
33. [openclaw: operator roles](https://docs.openclaw.ai/gateway/operator-scopes.md), checked 29 december 2026
34. [openclaw: cli reference](https://docs.openclaw.ai/cli/doctor.md), checked 28 december 2026
35. [openclaw: automatic gateway service repairs](https://docs.openclaw.ai/gateway/doctor/gateway-and-services.md), checked 29 december 2026
36. [openclaw: keeping docker environment values](https://docs.openclaw.ai/install/docker/networking-and-storage.md), checked 29 december 2026
37. [openclaw: docker sandbox setup](https://docs.openclaw.ai/install/docker/compose-operations.md), checked 29 december 2026
38. [openclaw: outbound sandbox network access](https://docs.openclaw.ai/gateway/config-agents/sandbox.md), checked 29 december 2026
39. [openclaw: validate settings](https://docs.openclaw.ai/cli/config.md), checked 29 december 2026
40. [openclaw: sandbox commands](https://docs.openclaw.ai/cli/sandbox.md), checked 29 december 2026
41. [openclaw: workspace access](https://docs.openclaw.ai/gateway/sandboxing/workspace-access.md), checked 29 december 2026
42. [openclaw: sandbox and local claude code](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated.md), checked 29 december 2026
43. [openclaw: native runtime permissions](https://docs.openclaw.ai/tools/acp-agents-setup.md), checked 29 december 2026
44. [openclaw: docker sandbox defaults](https://docs.openclaw.ai/gateway/sandboxing/docker-backend.md), checked 29 december 2026

## read next

- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
