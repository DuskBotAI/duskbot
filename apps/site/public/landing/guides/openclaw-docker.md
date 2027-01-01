---
title: "How to run OpenClaw with Docker Compose"
description: "Start OpenClaw with the official Docker image, sign in with the gateway token and verify that your main chat runs commands in a separate sandbox."
url: https://dusk.bot/guides/openclaw-docker
---

# how do i run openclaw with docker compose?

to run openclaw with docker compose, clone `openclaw/openclaw` and enter its folder. [25]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-docker#how-made)

run `export OPENCLAW_IMAGE="ghcr.io/openclaw/openclaw:latest"` before `./scripts/docker/setup.sh` to use the official image. [25] finish setup, then use the gateway token from `.env` to sign in at `http://127.0.0.1:18789/` on that computer. [1] agent sandboxing stays off by default. [25]

## do i need docker to run openclaw?

**the regular install is simpler on your own computer.** [25] use compose to keep the [gateway](https://dusk.bot/guides/openclaw-architecture) in a container. you can sandbox the agent's tools with either install. [1]

| setup | what you need | how to start | which sessions get a sandbox? |
| --- | --- | --- | --- |
| regular install [1] [2] | macos, linux or windows | use the regular installer. it adds node if needed | none by default |
| docker compose [1] | git and docker desktop or docker engine with compose v2 | run the repository's docker setup script | none by default |
| docker tool sandbox [6] [14] | either install, docker and a sandbox image | choose `agents.defaults.sandbox.mode` after preparing the image | `non-main` skips the main session. `all` includes it |

## how do i start the official openclaw image?

**set `OPENCLAW_IMAGE` before running setup to skip the local build.** [25] building from source needs at least 6 gb of ram. if your build ran out of memory with exit code `137`, switch to the prebuilt image below. [26] [20]

with git installed, confirm you have docker and compose v2. [25] [4] get the setup files from `main` and stay in the repository root. [1]

```
docker --version
docker compose version
git clone --depth 1 --branch main https://github.com/openclaw/openclaw.git
cd openclaw
```

on linux with rootful docker, docker creates missing bind-mount folders as `root`. openclaw runs as `node` (uid 1000) and can't write to them. [25] create all three folders first. if you set custom paths only in `.env`, use those paths below. [1]

```
config_dir="${OPENCLAW_CONFIG_DIR:-$HOME/.openclaw}"
workspace_dir="${OPENCLAW_WORKSPACE_DIR:-$HOME/.openclaw/workspace}"
secrets_dir="${OPENCLAW_AUTH_PROFILE_SECRET_DIR:-$HOME/.openclaw-auth-profile-secrets}"
mkdir -p -- "$config_dir" "$workspace_dir" "$secrets_dir"
```

on linux with rootful docker, run this if docker created the folders as `root` or your host uid differs from 1000. use it only for fresh, dedicated folders. for an existing project, give uid 1000 write access without changing ownership of its files. [1] [3]

```
sudo chown 1000:1000 -- "$config_dir" "$workspace_dir" "$secrets_dir"
```

on a public server, block public access to port `18789` at the provider firewall before starting. [4] published docker ports bypass ordinary ufw rules. put those rules in the `DOCKER-USER` chain instead. [18]

**want the tool sandbox too?** the gateway uses the host's docker socket to create sandboxes. never mount that socket inside a sandbox. it would give the agent control of the host. [7] to opt in, run this line in the same terminal before the next block. [27]

```
export OPENCLAW_SANDBOX=1
```

the `latest` tag follows stable releases and gets rebuilt weekly. [1] [27] to choose when you upgrade, replace `latest` below with a version tag or a dated `-rYYYYMMDD` tag. neither changes. [27]

without the image setting, the script builds `openclaw:local` on your machine. [1] on an existing install, export your original settings first. setup rewrites `.env` from your shell and the defaults. [4] [28]

```
export OPENCLAW_IMAGE="ghcr.io/openclaw/openclaw:latest"
./scripts/docker/setup.sh
```

enter your [model provider](https://dusk.bot/guides/best-model-for-openclaw) key when prompted. setup generates a private gateway token and starts the gateway through compose. [1]

see also: [openclaw home assistant](https://dusk.bot/guides/openclaw-home-assistant)

## why does docker say healthy when chat won't work?

**docker checks whether the gateway is listening. a channel can still be down.** [1] [8]

run these on the docker host. keep the same compose files in the same order every time. if you use the base and sandbox files, insert `-f docker-compose.yml` then `-f docker-compose.sandbox.yml` after `docker compose` each time. [3]

```
docker compose ps
curl -fsS http://127.0.0.1:18789/healthz
curl -fsS http://127.0.0.1:18789/startupz
curl -fsS http://127.0.0.1:18789/readyz
```

**connection refused.** the port closes during startup. if it stays closed, run `docker compose logs -f openclaw-gateway` to see where startup stopped. [8] [3]

**only `/healthz` passes.** wait for `/startupz` to return `status: "started"` before trying chat. [8]

**only `/readyz` fails.** look for `failing` at `http://127.0.0.1:18789/readyz` in a browser on the host. if it names a channel, inspect that account's connection. a database or plugin error can also fail this last step. [8]

see also: [docker outages, day by day](https://dusk.bot/status/docker)

## where do i paste the gateway token?

**paste the token into the Gateway secret field in the control ui.** [29] open `http://127.0.0.1:18789/` on the docker host. [1] copy the value of `OPENCLAW_GATEWAY_TOKEN` from the compose project's `.env` file. `config get` hides it. [27] [3] keep your [gateway token](https://dusk.bot/guides/openclaw-gateway-token) private. [25]

if docker runs on a server, start a tunnel from your laptop first. replace `user@host` with your ssh login and server. then open the same address on your laptop. [21]

```
ssh -N -L 18789:127.0.0.1:18789 user@host
```

a direct local connection with the token and no proxy headers normally pairs automatically. [9] if you see `pairing required`, leave the tab open. with the gateway running, list pending requests on the docker host. [3] [9]

```
docker compose run --rm openclaw-cli devices list
```

approval requires `operator.pairing` access. match your browser, role and requested permissions. [10] replace `<requestId>` with that request's current id. the tab connects once you approve it. [20] [9]

```
docker compose run --rm openclaw-cli devices approve <requestId>
```

on a fresh compose install, shell commands run in the gateway container without asking. they can change or delete files in writable host folders you mount. [30] [5] back up anything you need to recover. [19]

send a short question. if it times out, look in chat history before sending it again. if there's no reply, look for a provider error in chat. [11]

## how do i sandbox every session, including my main chat?

**after sandbox setup succeeds, set `agents.defaults.sandbox.mode` to `all` to include your main chat.** [31] [6]

if sandbox setup fails, the script sets `agents.defaults.sandbox.mode` back to `off`. [27] the gateway needs the same docker daemon and bind mounts for its state and workspace. named volumes won't work for those folders. [7]

after opting in during setup, merge this into `~/.openclaw/openclaw.json` on the host before you use tools. keep the other settings. the gateway picks up valid edits automatically. [12] [13]

```
{
  "agents": {
    "defaults": {
      "sandbox": {
        "mode": "all"
      }
    }
  }
}
```

by default, sessions for the same agent share a [sandbox](https://dusk.bot/guides/openclaw-sandbox). [6] the tool container starts with no network access. the gateway can still contact your model provider. [32] [22] plugins and mcp tools run outside the sandbox. [24]

## how can i tell the sandbox is working?

**a chat reply can arrive even when the sandbox image is missing.** [14] run the first line on the host. in the gateway shell, run the second to inspect the main session for an agent named `main`. [3] [12]

```
docker compose exec openclaw-gateway bash
openclaw sandbox explain --session agent:main:main
```

look for mode `all` in the result. if it differs, look for a per-agent setting under `agents.entries.*.sandbox.mode` that overrides the default. [12] [15]

ask the agent in that chat to use its shell to show its working directory. in another terminal on the docker host, look for a running sandbox. [14] [33]

```
docker ps --filter "name=openclaw-sbx-"
```

an empty list before the first tool call can be normal. openclaw creates containers on demand. [20] if the tool reports a missing image, run `scripts/sandbox-setup.sh` from the repository root on the host. retry the tool request. [34]

## what survives a gateway update?

**with the default mounts, your chats, settings and workspace survive container replacement.** [5] [23] programs you install inside a running container disappear when you replace it. add those to the image instead. [4]

before changing images, back up all three folders. include `OPENCLAW_CONFIG_DIR`, `OPENCLAW_WORKSPACE_DIR` and `OPENCLAW_AUTH_PROFILE_SECRET_DIR`. [35] [5] a new gateway can migrate the databases on startup. to go back, you'll need both the old image and the matching backup. [1] protect that backup like a password. the config directory stores oauth tokens in plain text. [5]

the gateway can take up to 325 seconds to save its state and stop. to keep docker from cutting cleanup short, set `stop_grace_period: 340s` under `openclaw-gateway` in your compose file. [27] [3]

if you pinned a prebuilt image, first set `OPENCLAW_IMAGE` in `.env` to the new tag or digest. [1] [4] use the same compose files as before. stop the old gateway before starting the new one. then run doctor to inspect the result. [1]

```
docker compose pull openclaw-gateway openclaw-cli
docker compose stop openclaw-gateway
docker compose up -d openclaw-gateway
docker compose run --rm openclaw-cli doctor --json
```

exit code `78` after an upgrade can mean the gateway couldn't migrate its state safely. [25]

if you enabled the sandbox through setup, keep `.env` and `docker-compose.sandbox.yml` when updating. leave `OPENCLAW_SANDBOX` unset. setting it to `0` turns sandboxing off. [4]

see also: [openclaw vs nemoclaw](https://dusk.bot/vs/openclaw-vs-nemoclaw)

## questions

### why did my changes to `.env` do nothing?

a restart keeps the old environment. run `docker compose up -d openclaw-gateway` to recreate the gateway with the new values. [36]

### why does the dashboard disappear when i set the gateway to loopback?

inside docker, loopback restricts direct access to processes sharing the container's network. keep the script's default `OPENCLAW_GATEWAY_BIND=lan` inside the container. [28] [5] on linux docker engine's default compose bridge, put `OPENCLAW_GATEWAY_PORT=127.0.0.1:18789` in the project's `.env` file and recreate the gateway. [1] [17]

### why can't openclaw reach ollama on the same computer?

inside the container, `127.0.0.1` points back to the container. use `http://host.docker.internal:11434` for [ollama](https://dusk.bot/guides/openclaw-ollama) on the host. ollama must listen on an address docker can reach. [5]

### does openclaw send telemetry from docker?

yes. openclaw receives daily update requests, installation counts and update results by default. feature statistics start off. [16] add `OPENCLAW_NO_AUTO_UPDATE=1` and `CLAWHUB_DISABLE_TELEMETRY=1` to the compose project's `.env` file to stop gateway and clawhub reporting. [17] this also stops automatic update checks and installs. run `docker compose up -d openclaw-gateway` to apply the changes. [16] [17]

## sources

1. [openclaw docker setup, official images and gateway upgrades](https://docs.openclaw.ai/install/docker), checked 29 december 2026
2. [openclaw regular installation and node requirements](https://docs.openclaw.ai/install), checked 29 december 2026
3. [openclaw compose commands, files and sandbox setup](https://docs.openclaw.ai/install/docker/compose-operations), checked 29 december 2026
4. [openclaw docker setup on a server and persistent folders](https://docs.openclaw.ai/install/docker-vm-runtime), checked 29 december 2026
5. [openclaw docker networking and mounted storage](https://docs.openclaw.ai/install/docker/networking-and-storage), checked 29 december 2026
6. [openclaw sandbox modes and which sessions share a container](https://docs.openclaw.ai/gateway/sandboxing/modes-scope-and-backend), checked 29 december 2026
7. [openclaw docker socket, sandbox mounts and network defaults](https://docs.openclaw.ai/gateway/sandboxing/docker-backend), checked 29 december 2026
8. [openclaw gateway health, startup and readiness responses](https://docs.openclaw.ai/gateway/health), checked 29 december 2026
9. [openclaw local sign-in and browser pairing](https://docs.openclaw.ai/web/control-ui/connect-and-pair), checked 29 december 2026
10. [openclaw device approvals and required permissions](https://docs.openclaw.ai/cli/devices), checked 29 december 2026
11. [openclaw first chat and model errors](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
12. [openclaw commands for inspecting a session's sandbox](https://docs.openclaw.ai/cli/sandbox), checked 29 december 2026
13. [openclaw configuration file and how to edit it](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
14. [openclaw sandbox images and missing tools](https://docs.openclaw.ai/gateway/sandboxing/images-and-setup), checked 29 december 2026
15. [openclaw sandbox verification and per-agent overrides](https://docs.openclaw.ai/tools/multi-agent-sandbox-tools), checked 29 december 2026
16. [openclaw gateway telemetry and update requests](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
17. [openclaw compose environment variables and telemetry controls](https://docs.openclaw.ai/install/docker/environment-variables), checked 29 december 2026
18. [openclaw on published docker ports and firewall rules](https://docs.openclaw.ai/gateway/security/network-exposure), checked 29 december 2026
19. [what an openclaw backup protects](https://docs.openclaw.ai/install/backups), checked 29 december 2026
20. [openclaw docker build errors and device pairing fixes](https://docs.openclaw.ai/install/docker/sandbox-and-troubleshooting), checked 29 december 2026
21. [openclaw remote dashboard access over an ssh tunnel](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode), checked 29 december 2026
22. [how the openclaw gateway connects to model providers](https://docs.openclaw.ai/concepts/architecture), checked 29 december 2026
23. [where openclaw keeps conversations and transcripts](https://docs.openclaw.ai/reference/database-schemas/layout), checked 29 december 2026
24. [which openclaw tools run outside the sandbox](https://docs.openclaw.ai/gateway/sandboxing/what-gets-sandboxed), checked 29 december 2026
25. [openclaw: docker](https://docs.openclaw.ai/install/docker.md), checked 28 december 2026
26. [openclaw: docker image builds](https://docs.openclaw.ai/install/docker/sandbox-and-troubleshooting.md), checked 29 december 2026
27. [openclaw: docker sandbox setup](https://docs.openclaw.ai/install/docker/compose-operations.md), checked 29 december 2026
28. [openclaw: rerunning docker setup](https://docs.openclaw.ai/install/docker/networking-and-storage.md), checked 29 december 2026
29. [openclaw: control ui](https://docs.openclaw.ai/web/control-ui.md), checked 28 december 2026
30. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
31. [openclaw: sandbox modes](https://docs.openclaw.ai/gateway/sandboxing/modes-scope-and-backend.md), checked 28 december 2026
32. [openclaw: docker sandbox defaults](https://docs.openclaw.ai/gateway/sandboxing/docker-backend.md), checked 29 december 2026
33. [openclaw: verifying sandbox containers](https://docs.openclaw.ai/tools/multi-agent-sandbox-tools.md), checked 29 december 2026
34. [openclaw: default docker sandbox image](https://docs.openclaw.ai/gateway/sandboxing/images-and-setup.md), checked 29 december 2026
35. [openclaw: persistent host state and backups](https://docs.openclaw.ai/install/docker-vm-runtime.md), checked 29 december 2026
36. [openclaw: applying compose environment changes](https://docs.openclaw.ai/install/docker/environment-variables.md), checked 29 december 2026

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)
- [**how do i connect openclaw to imessage?** keep system integrity protection on.](https://dusk.bot/guides/openclaw-imessage)
- [**how do i set up openclaw on my iphone?** your phone still needs a running gateway.](https://dusk.bot/guides/openclaw-ios)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
