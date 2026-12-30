---
title: "How to open the Hermes Agent dashboard now"
description: "Open the Hermes Webapp, find your chats and scheduled jobs, preview a dashboard migration and sign in from another computer over HTTPS."
url: https://dusk.bot/guides/hermes-agent-dashboard
---

# how do i open the hermes agent dashboard?

run `hermes webapp` on the computer running hermes agent to open the desktop workspace in your browser. [10] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-dashboard#how-made)

hermes is retiring the standalone `hermes dashboard` command. [10] new installs use port `9120` by default. [11] a migration keeps your old port, usually `9119`. [10] [4] from another computer, use tailscale serve with nous portal sign-in. [12]

## which hermes interface should i open?

you can use the webapp or desktop without moving an existing dashboard. if you still need its admin pages, leave the old server in place until you've reviewed the move. [1] [2]

| interface | how to open it | what happens to the old dashboard | from another computer |
| --- | --- | --- | --- |
| gateway webapp [1] [2] [5] | run `hermes webapp` for the desktop workspace in a browser | a fresh install needs no migration. moving an old server gives the webapp its address | register an https address and sign in |
| hermes desktop [2] [7] | open the native app or run `hermes desktop` from a source install | desktop connects to the gateway without needing the standalone dashboard | add a **Remote machine** and choose **Sign in** for nous portal |
| standalone dashboard, retiring [1] [4] | run `hermes dashboard` for a local link on port `9119` by default | the old admin pages stay until you confirm a move | a network address requires a sign-in provider. use the webapp for new setups |

## why does my local bookmark show sign-in instructions?

**run `hermes webapp` again to give a new browser tab its own sign-in link.** [13]

the webapp starts off by default. the command saves `webapp.enabled: true` in `config.yaml` and starts or restarts the gateway if needed. [3] [4]

if your old dashboard was running chats alone, opening the webapp also brings your configured messaging channels and scheduled jobs online. [10]

open a terminal on the computer running hermes and run this. [2]

```
hermes webapp
```

the default local address is `http://127.0.0.1:9120` and the link works once within 60 seconds. once you're in, you can reload that tab even after a gateway restart. [2] [13]

if no browser opens, run `hermes webapp --no-open` to print the link in your terminal. keep it private. it signs a browser in as you. [4]

## where did sessions, cron and logs go?

**open Chats for conversations and Routines for scheduled jobs.** the webapp uses the desktop layout. after a move, the old dashboard pages disappear from that address. [2] [1]

- find a conversation under its agent in **Chats**. pinned conversations appear only under **Pinned**. [2]
- open **Capabilities** for **Skills** and **Plugins**. use **Agent settings** to choose what that agent can use. [2]
- choose the [default model](https://dusk.bot/guides/best-model-for-hermes-agent) in **Settings → Model → Main model** and click **Apply**. [2]

if you used **Logs** to see why a message didn't arrive, read the last 100 lines of gateway activity in a terminal. [4]

```
hermes logs gateway -n 100
```

for the token use and activity you looked up in **Analytics**, run `hermes insights` in the terminal. it covers the last 30 days by default. [4]

see also: [hermes on mobile](https://dusk.bot/guides/hermes-agent-mobile), [uninstall hermes](https://dusk.bot/guides/uninstall-hermes-agent)

## how do i preview the move without stopping my dashboard?

**run the migration command without adding `--apply` to it.** if `hermes update` mentions an old dashboard or `hermes serve` process, that's a notice. the update doesn't move it. [1]

on the host, preview the move for the current hermes profile. [10]

```
hermes gateway migrate --backends
```

the preview leaves your services and their settings alone. compare the current and proposed addresses, the sign-in requirement and any replies still running. the old dashboard also shows the plan under **System → Move to a single Hermes** when that card appears. [1]

| what the preview reports | what to do next |
| --- | --- |
| exit `0` | read the plan. this can also mean there's no old server to move. [1] |
| exit `3` | fix the blocker it names. if a reply is running, let it finish and preview again. [1] |
| exit `6` on windows, nix, containers or a system-wide systemd service | follow the printed steps in order. hermes can't automate the move on these setups. [1] |
| missing `/api/health` on a backend older than `v2026.7.30` | restart that backend with the updated hermes and preview again. [1] |

hermes cloud keeps its dashboard because the portal uses it. the preview exits with `6` there and leaves the agent in place. [1]

## what changes when i confirm the move?

**the gateway takes over the old address.** if the dashboard used `9119` and the webapp already used `9120`, the webapp moves to `9119`. a custom port carries over too. [10]

wait for active work to finish. an automatic move backs up `config.yaml` and `.env` before stopping the old backend. hermes disables the old service if you had one, starts the gateway and verifies the webapp. [1]

review the plan before confirming the first command. the second shows the current or last run. [10] [1]

```
hermes gateway migrate --backends --apply
hermes gateway migrate --backends --status
```

reload any dashboard tab left open during the move. each browser needs to sign in again at the same remote address. for a private local address, run `hermes webapp` to get back in. [1]

still need **Config**, **Keys** or **Logs**? run `hermes dashboard --port 8080` if that port is free. the dashboard runs its own chats separately from the gateway. [10] [1]

to undo a finished automatic move, run `hermes gateway migrate --backends --restore` on the host. it restores the old server and settings. if you edited either backed-up file since the move, hermes refuses to overwrite it and prints manual steps. a move by hand has no automatic undo. [10] [1]

## how do i open the hermes webapp safely from another computer?

**use tailscale serve for private https access and nous portal for sign-in.** anyone who signs in can read your chats and run commands as your computer account. never forward the plain http port directly to the internet. that can expose your session tokens. [5] [12]

on the host, run `hermes gateway status`. if the service is missing, run `hermes gateway install` then `hermes gateway start`. [13] [6] in desktop, you can turn on **Settings → System → Startup → Run Hermes in the background at login**. [2]

on linux with systemd, the installer tries to enable lingering so the gateway survives logout and starts at boot. on macos and windows, sign in after a reboot to start it. [6]

install tailscale and sign in to the same private network on both computers. these steps assume tailscale and hermes run on the same host, outside docker. [5] [6]

on the hermes host, find the active webapp address and any existing tailscale routes. [13] [6]

```
hermes webapp --status
tailscale serve status
```

stop if another app already uses tailscale's port `443` route. if your webapp uses a different port, replace `9120` in both commands below with the port hermes reported. the `--port` option saves your choice. [5] [4]

```
tailscale serve --bg 9120
```

if tailscale prints an approval link, open it, approve and rerun the command. copy the https address it prints. the certificate puts your hostname in public logs, though only your private network can reach the site. [6] [5]

if you're signed out of nous portal on the host, run `hermes auth add nous` first. replace the entire example url below with your tailscale address. save any work in webapp terminals before restarting the gateway. a restart ends those shells. [5] [2]

```
hermes webapp register --public-url https://<machine>.<tailnet>.ts.net
hermes webapp --host 127.0.0.1 --port 9120 --no-open
hermes gateway restart --detach
hermes webapp --status
```

the registration sets `webapp.public_url` and the restart loads it if the gateway was already running. [12] [5]

look for `Serving at http://127.0.0.1:9120` with your chosen port. on the other computer, open the tailscale https address without adding the port. click **Continue with Nous Research** and use the account that registered the webapp. [6] [5]

**without tailscale**, use a named cloudflare tunnel on a domain that uses cloudflare dns. on the hermes host, point the tunnel's **Service URL** at `http://127.0.0.1:9120` using your webapp port. register the tunnel's https address with nous portal in place of the tailscale address above. [5] [12]

**plain http is a fallback for trusted private networks only.** traffic is unencrypted. browsers disable **Agent Screen**, the microphone, clipboard reads and system notifications. [2] [5] lan registration clears `webapp.public_url`. sign in to nous portal, then run `hermes webapp register --lan` followed by `hermes webapp --host 0.0.0.0`. [12] [5]

see also: [hermes plugins](https://dusk.bot/guides/hermes-agent-plugins)

## why does desktop work when the webapp won't open?

**the gateway can keep desktop connected while refusing browser access.** a network address or an external `webapp.public_url` requires a sign-in provider, even when the tunnel connects locally. [3] [12]

the old dashboard ignores its `--insecure` flag. the webapp has no equivalent for opening a public address without authentication. [10] [5]

run `hermes webapp --status` on the host. if it reports a missing provider or an invalid address, fix the registration and run `hermes gateway restart` when idle. if the port is taken, free it and open the webapp again for a fresh link. [2] [3]

to verify sign-in with `curl` and `jq` on the host, replace `<host>` with `127.0.0.1` and use your webapp port. [12]

```
curl -s http://<host>:9120/api/status | jq '.auth_required, .auth_providers'
```

look for `true` and a list containing `"nous"`. if you see `false`, the gateway is serving a local address without a public url. register your https address and restart. the gateway reads `webapp.public_url` and ignores the old `dashboard.public_url` setting. [5]

## can i use hermes desktop instead?

**yes. the native app uses the same agent, chats and settings.** the mac package needs apple silicon and macos 13 or later. the windows package needs windows 11 22h2 or later. [14] on linux, run `hermes desktop` after a source install. [2] [8]

to connect to your [hermes server](https://dusk.bot/guides/hermes-agent-vps), open **Settings → Machines → Saved connections → Add connection → Remote machine**. enter a unique **Name** and paste the https address into **Machine URL**. change **Authentication** from **Session token** to **Sign in**. [7]

finish signing in, click **Save connection**, then **Test**. look for **Reachable**. if http passes but the websocket fails, look for a proxy or firewall blocking `/api/ws` on the way to the gateway. [2] [7]

## questions

### why can i read an old chat but can't reply to it?

some chats predate the gateway taking over conversations. open the chat once in native desktop or run `hermes sessions adopt` on the host to bring that agent's older chats under the gateway. old cron and subagent runs stay read-only, as do chats a separate webui wrote with its own agent. [13] [2]

### where is web access in hermes settings?

in the native app on its local connection, open **Settings → Providers → Accounts**. sign in to **Nous Portal** and look for **Connected**. [6]

open **Settings → Machines → Web access** (**Settings → Web access** in the classic layout). choose **My own URL**, paste your https tunnel address and click **Start**. look for **Running**. remote browsers can't change this. [2] [6]

### can i sign out a browser i left open on another computer?

yes. run `hermes webapp --sign-out` on the host. it closes active webapp connections, revokes unused launch links and signs out every browser. native desktop and mobile apps that signed in separately stay signed in. [12] [2]

### does hermes send usage data to nous?

shared usage metrics are opt-in. choose **No thanks** to leave collection and sending off. closing the dashboard banner leaves the question open. to change your choice later, run `hermes setup telemetry` or open **Settings → Safety → Privacy & network** in desktop. [9]

## sources

1. [hermes web dashboard retirement, migration and recovery](https://hermesagent.com/docs/user-guide/features/web-dashboard), checked 29 december 2026
2. [hermes desktop and the browser workspace](https://hermesagent.com/docs/user-guide/desktop), checked 29 december 2026
3. [hermes webapp defaults, addresses and port conflicts](https://hermesagent.com/docs/user-guide/configuration), checked 29 december 2026
4. [hermes commands for the webapp, gateway, logs and analytics](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
5. [hermes webapp authentication and tailscale serve setup](https://hermesagent.com/docs/user-guide/features/webapp-auth), checked 29 december 2026
6. [hermes remote access setup and expected connection status](https://hermesagent.com/docs/user-guide/mobile), checked 29 december 2026
7. [hermes desktop saved connections and connection tests](https://hermesagent.com/docs/user-guide/multi-connection-desktop), checked 29 december 2026
8. [hermes desktop package requirements and source installs](https://hermesagent.com/docs/getting-started/installation), checked 29 december 2026
9. [hermes shared usage metrics and consent settings](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
10. [hermes: web dashboard](https://hermesagent.com/docs/user-guide/features/web-dashboard.md), checked 28 december 2026
11. [hermes: mobile](https://hermesagent.com/docs/user-guide/mobile.md), checked 28 december 2026
12. [hermes: webapp authentication](https://hermesagent.com/docs/user-guide/features/webapp-auth.md), checked 28 december 2026
13. [hermes: local webapp sign-in](https://hermesagent.com/docs/user-guide/desktop.md), checked 29 december 2026
14. [hermes: installation](https://hermesagent.com/docs/getting-started/installation.md), checked 28 december 2026

## read next

- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)
- [**how do i use kanban in hermes agent?** give the reviewer the brief and the draft.](https://dusk.bot/guides/hermes-agent-kanban)
- [**why does openclaw say “pairing required”?** read the words after 1008.](https://dusk.bot/guides/openclaw-pairing-required)
- [**how do i restart openclaw?** let the reply finish first.](https://dusk.bot/guides/restart-openclaw)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
