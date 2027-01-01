---
title: "How to run Hermes Agent on a VPS after you log out"
description: "Install Hermes Agent over SSH, choose a Linux service or Docker, and test a Telegram reply after logout without opening port 9120."
url: https://dusk.bot/guides/hermes-agent-vps
---

# how do i keep hermes agent running on a vps?

on a linux vps with systemd, install hermes agent over ssh as a non-root user. [3] [17] connect your model and chat app. [7]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-vps#how-made)

run `hermes gateway install` then `hermes gateway start` as that user. [1] confirm linger is on so the gateway survives logout and starts at boot. [18] keep port `9120` private. [19]

## should i use a user service or a system service?

**choose the user service with linger for restarts without sudo.** linger keeps your services running after your last login ends. choose the system service if you need the gateway to start at boot without linger. [1] [2]

pick one column. if you install both, it's easy to stop the wrong service. [1]

| linux with systemd | user service with linger | system service |
| --- | --- | --- |
| runs as [1] [16] | your linux account | the account that invoked `sudo` |
| install [1] [3] | `hermes gateway install` | `sudo ~/.local/bin/hermes gateway install --system` |
| sudo for the service [1] [2] | only if enabling linger fails | install, start and restart |
| after the last logout [1] [2] | keeps running with linger | keeps running |
| after a reboot [1] [2] | starts at boot with linger | starts at boot without linger |
| follow the log [1] | `journalctl --user -u hermes-gateway -f` | `journalctl -u hermes-gateway -f` |

## how small can my hermes server be?

**nous estimates $5 a month for a vps running the telegram gateway.** [20] the gateway handles messages and scheduled jobs. that budget assumes a remote provider runs the model and bills api calls separately. [1] [8]

for docker, nous recommends 2 cores, 2 to 4 gb of memory and at least 2 gb for the data volume. [5] the container can run in 1 gb without browser tools. with them, allow at least 2 gb. [17]

## which linux user should run hermes?

**install hermes under the non-root account that will run the gateway.** [4] by default, hermes can access the same files as that account. [21] in `smart` mode, the default, a model review can approve low-risk commands without asking you. [22] [4]

connect from your laptop. replace `user` with that account and `remote-host` with your server address. [6] a browser console can change punctuation in pasted commands or tokens. [17]

```
ssh user@remote-host
```

if you're using docker, skip the linux installer and systemd steps. use the docker commands below. [5]

see also: [hermes agent review](https://dusk.bot/guides/hermes-agent-review)

## how do i install hermes agent on linux?

**use the command-line installer on a server with systemd.** have git, curl, tar and sha-256 tools ready. [3] this line runs downloaded code immediately. verify that the host is exactly `hermesagent.com` before you run it. [23] [24]

```
curl -fsSL https://hermesagent.com/install.sh | bash
```

if `libatomic` is missing and you lack sudo, have an administrator run the package command the installer prints. [3]

in setup, choose **Use my own API key or a subscription** to select your [provider and model](https://dusk.bot/guides/best-model-for-hermes-agent). choose a model with at least 64,000 tokens of context. [7] [25]

in bash, reload your shell, run diagnostics and start a chat. [3] [26]

```
source ~/.bashrc
hermes doctor
hermes
```

if bash says `hermes: command not found`, run `export PATH="$HOME/.local/bin:$PATH"` and retry. [3]

look for your model in the banner. ask a short question, then type `/quit` to return to the shell. if the reply was empty, use `hermes model` to confirm the provider and login. [7] [12]

see also: [hermes on discord](https://dusk.bot/guides/hermes-agent-discord)

## how do i connect telegram without a public address?

**keep telegram's default polling mode.** the gateway contacts telegram to fetch new messages. [9]

1. send `/newbot` to `@BotFather` in telegram. choose a display name and a unique username ending in `bot`. keep the token private. anyone with it can control the bot. [9]
2. send a greeting to `@userinfobot` to get your numeric id. [8]
3. on the vps, run `hermes gateway setup` and choose **Telegram**. enter the token and your numeric id when asked. [9]

an empty `TELEGRAM_ALLOWED_USERS` grants nobody access by itself. with both the telegram and global lists empty, only paired users can chat by default. strangers who message privately get a pairing code. [4] [1]

if you don't know the sender, let the code expire after an hour. [4] approval grants lasting access on that platform. for someone you trust, run `hermes pairing approve <platform> <code>` with `telegram` and their code. [27]

## how do i keep the gateway running after logout?

**first see if setup already installed the service.** run `hermes gateway status` and look for `enabled` and `active (running)` on linux. [18] [2]

**user service.** if none is installed, run all three lines. for an installed but stopped user service, start with the second. [1] [2]

```
hermes gateway install
hermes gateway start
hermes gateway status
```

hermes tries to enable linger without sudo. confirm it's active in the status output. if that step failed and the gateway user has sudo access, run this once from that account. [2] [20]

```
sudo loginctl enable-linger $USER
```

using a separate admin login? replace `SERVICE_USER` with the gateway account in `sudo loginctl enable-linger SERVICE_USER` before running it. [3]

to update the user service, run `hermes update` then `hermes gateway restart` once so the gateway picks up the new systemd unit. [28] [29]

**system service.** use this alternative for boot without linger. every restart needs root, even after an update. [29] [29]

give `sudo` the full path to the wrapper the linux installer created. [24] [1]

```
sudo ~/.local/bin/hermes gateway install --system
sudo ~/.local/bin/hermes gateway start --system
sudo ~/.local/bin/hermes gateway status --system
```

**test before reconnecting.** get a telegram reply, close all ssh sessions for that account, then send a different question. wait for the answer while logged out. [8] [2]

if the reply arrives only when you sign back in, check linger again. telegram can hold messages for up to 24 hours and hermes answers that backlog on startup by default. [30]

if neither message gets a reply, follow the log in your column above and verify the token. for `unauthorized`, correct your numeric id in `hermes gateway setup` on the server. [9] [14]

## how do i open the web app without exposing port 9120?

**keep port `9120` private and use an ssh tunnel.** the web app speaks plain http. forwarding it to the internet without tls can leak session tokens and hand someone control of your agent. [19]

hermes leaves the web app off by default. for a direct linux install, leave `webapp.host` at `127.0.0.1` and `webapp.public_url` empty. [10] [11]

reconnect over ssh. in another terminal on your laptop, replace both `<port>` entries, brackets included, with `9120`. use the same ssh login and leave that terminal open. [6] [11]

```
ssh -N -L <port>:127.0.0.1:<port> user@remote-host
```

on the vps, the next command enables the web app and can restart the gateway. keep the link private. it works once and expires after 60 seconds. [12] [26]

```
hermes webapp --no-open
```

open the link on your laptop. if it expires, request another. if the app stays off, fix the problem `hermes webapp --status` reports. then run `hermes gateway restart` on the vps. [11] [12]

**without an ssh session**, use tailscale serve for devices on your private network or a named cloudflare tunnel for your own domain. pair either with nous portal oauth to reach the web app or [hermes mobile](https://dusk.bot/guides/hermes-agent-mobile). [2] [19]

see also: [hermes agent dashboard](https://dusk.bot/guides/hermes-agent-dashboard)

## how do i run hermes in docker instead?

**use the official image for setup, then run the gateway in the background.** hermes won't install a systemd user service inside a container. [1] [5]

use a fresh, private directory. the image can change its ownership before switching to the `hermes` user. `--rm` removes the setup container on exit. the mounted folder keeps your keys, memory and chats. [5] [17]

```
mkdir -p ~/.hermes
docker run -it --rm \
  -v ~/.hermes:/opt/data \
  nousresearch/hermes-agent setup
```

choose **Full Setup** to configure your model and messaging. for telegram, use the token and numeric id described above. [7] [8]

for telegram alone, run the command as written. for the web app, add `-p 127.0.0.1:9120:9120` before the image name **before you start the container**. only the vps can reach that port directly. [17]

the gateway still needs outbound access to telegram and your model provider. [17] [9]

```
docker run -d \
  --name hermes \
  --restart unless-stopped \
  -v ~/.hermes:/opt/data \
  nousresearch/hermes-agent gateway run
```

**for the web app**, use tailscale serve on the vps for private https. install and sign in to tailscale on both the vps and the device you'll use to open the web app. [2]

on the vps, run `tailscale serve status` first. if there's no existing route on port 443, run `tailscale serve --bg 9120`. [19] if you get an approval link, open it, approve and run the command again. [2]

inside docker, the web app needs `0.0.0.0` and a sign-in provider. [17] [5] replace `https://hermes.example.com` below with the https address tailscale printed. registering it with nous portal sets `webapp.enabled` to `true` and saves `webapp.public_url`. [19] [5]

```
docker exec hermes hermes config set webapp.host 0.0.0.0
docker exec -it hermes hermes auth add nous && docker exec hermes hermes webapp register --public-url https://hermes.example.com
docker restart hermes
```

open the https address on a device on your tailscale network and sign in with nous portal. [11] if the app stays off, run `docker exec hermes hermes webapp --status` to see why. [5] [11]

watch `docker logs -f hermes` as you send a message. if the container exits immediately, look for a missing or invalid `.env` and finish setup. [5]

## questions

### why did my model login work over ssh but fail in the gateway?

hermes saves tokens under the linux user who signed in. sign in again as the gateway user so its `~/.hermes/auth.json` gets the tokens. [6]

### why are scheduled jobs missing when the gateway is running?

run `hermes cron status` to see the last successful tick. if you see `Cron store is NOT writable`, hermes skips jobs it can't record. free up disk space or restore write access to `~/.hermes/cron/` for the gateway account. the scheduler retries without a restart. [13]

### does self-hosting keep my chats on the server?

hermes stores conversations under `~/.hermes/` by default. your remote model provider still receives requests. [14] usage metrics are separate. the terminal defaults to **No thanks**. **Share with Nous** enables collection and sending. change that choice with `hermes setup telemetry` in the terminal. [15]

### when is hermes cloud worth it?

choose hermes cloud in nous portal if you'd rather skip server upkeep and tunnel setup. [18] deployment needs an active subscription or at least $2 in credits. [31] compare [hermes hosting costs](https://dusk.bot/ai-plans/hermes-agent) before renting a vps.

## sources

1. [managing the hermes gateway with systemd](https://hermesagent.com/docs/user-guide/messaging), checked 29 december 2026
2. [hermes service status, linger and remote access](https://hermesagent.com/docs/user-guide/mobile), checked 29 december 2026
3. [hermes installation for linux service accounts](https://hermesagent.com/docs/getting-started/installation), checked 29 december 2026
4. [hermes command approvals and who can message the gateway](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
5. [hermes docker setup, resource limits and logs](https://hermesagent.com/docs/user-guide/docker), checked 29 december 2026
6. [hermes sign-in and port forwarding over ssh](https://hermesagent.com/docs/guides/oauth-over-ssh), checked 29 december 2026
7. [hermes model setup and first chat](https://hermesagent.com/docs/getting-started/quickstart), checked 29 december 2026
8. [nous research on running a telegram gateway on a vps](https://hermesagent.com/docs/guides/team-telegram-assistant), checked 29 december 2026
9. [hermes telegram setup, polling and queued messages](https://hermesagent.com/docs/user-guide/messaging/telegram), checked 29 december 2026
10. [hermes web app defaults and network settings](https://hermesagent.com/docs/user-guide/configuration), checked 29 december 2026
11. [hermes web app authentication and ssh tunnels](https://hermesagent.com/docs/user-guide/features/webapp-auth), checked 29 december 2026
12. [hermes terminal commands and one-use web links](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
13. [hermes scheduled jobs under systemd](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
14. [hermes chat storage and model requests](https://hermesagent.com/docs/reference/faq), checked 29 december 2026
15. [hermes shared metrics and consent in setup](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
16. [which account runs the hermes system service](https://hermesagent.com/docs/user-guide/multi-profile-gateways), checked 29 december 2026
17. [hermes: docker](https://hermesagent.com/docs/user-guide/docker.md), checked 28 december 2026
18. [hermes: background gateway on linux](https://hermesagent.com/docs/user-guide/mobile.md), checked 28 december 2026
19. [hermes: webapp authentication](https://hermesagent.com/docs/user-guide/features/webapp-auth.md), checked 28 december 2026
20. [hermes: telegram gateway prerequisites](https://hermesagent.com/docs/guides/team-telegram-assistant.md), checked 28 december 2026
21. [hermes: file access on the local backend](https://hermesagent.com/docs/user-guide/profiles.md), checked 29 december 2026
22. [hermes: configuration](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026
23. [hermes: official domains](https://hermesagent.com/docs/getting-started/official-domains.md), checked 28 december 2026
24. [hermes: installation](https://hermesagent.com/docs/getting-started/installation.md), checked 28 december 2026
25. [hermes: model requirements](https://hermesagent.com/docs/getting-started/quickstart.md), checked 29 december 2026
26. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
27. [hermes: direct message pairing](https://hermesagent.com/docs/user-guide/security.md), checked 29 december 2026
28. [hermes: updating and uninstalling](https://hermesagent.com/docs/getting-started/updating.md), checked 28 december 2026
29. [hermes: gateway restart after updates](https://hermesagent.com/docs/user-guide/messaging.md), checked 28 december 2026
30. [hermes: telegram messages after a restart](https://hermesagent.com/docs/user-guide/messaging/telegram.md), checked 29 december 2026
31. [nous portal: hermes cloud deployment](https://portal.nousresearch.com/cloud), checked 29 december 2026

## read next

- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
