---
title: "Hermes Agent mobile app setup for iPhone and Android"
description: "Get the official Hermes Agent app for iPhone and Android. Connect over HTTPS, fix missing notifications and see what works when your laptop sleeps."
url: https://dusk.bot/guides/hermes-agent-mobile
---

# how do i use the hermes agent mobile app on iphone or android?

install **Hermes Agent by Nous Research** for iphone, ipad or android from [the official download page](https://hermesagent.com/mobile). [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-mobile#how-made)

connect to an awake computer, a server or hermes cloud. [1] to use your own gateway, tap **Connect to a Self-Hosted Server** and enter the https address without a port. [13]

## do i need hermes mobile or will a chat app do?

**choose hermes mobile to pick up a desktop chat with the same memory, skills and routines.** [13] telegram handles messages, voice notes and files without setting up web access on your phone. [4]

| what you use | where hermes runs | how you connect |
| --- | --- | --- |
| hermes mobile, self-hosted [1] [2] | your computer or [server](https://dusk.bot/guides/hermes-agent-vps) stays awake | reach your gateway over tailscale serve or cloudflare tunnel |
| hermes mobile with hermes cloud [1] [3] | nous hosts it. your computer can stay off | choose **Deploy Your Cloud** at `hermesagent.com/cloud`. pick a name, region and model, then sign in on your phone |
| telegram [4] [5] | your own gateway must stay online for immediate replies | scan a code in telegram. the gateway fetches messages by default |
| termux on android [6] | on the phone itself | standard termux on 64-bit arm android. the package is currently unreliable |

see also: [codex mobile](https://dusk.bot/guides/codex-mobile)

## how can i tell which hermes app is official?

**verify the store id and publisher before you pair.** [13]

as of 30 december 2026, look for **Hermes Agent by Nous Research**. a fake site can copy the branding and collect your sign-in details. [7] [1] if you entered keys in an unofficial app, revoke them at `portal.nousresearch.com` and change reused passwords. [1]

- **iphone and ipad.** the app store link contains `id6807440627` for both. iphone requires ios 26.0 or later. [1] [13]
- **android.** look for `id=ai.nousresearch.hermes.mobile` in the google play link. you need android 9 or later. [1] [13]

on older phones, use `portal.nousresearch.com` in a browser. store availability excludes restricted jurisdictions and, on ios, mainland china. [1]

the minimum age is 13 or the local age of digital consent, whichever is higher. ages 13 to 17 need a parent or guardian's permission, supervision and payment details. [1]

see also: [hermes on discord](https://dusk.bot/guides/hermes-agent-discord)

## does hermes mobile work with my laptop closed?

**yes, if the gateway runs somewhere else.** on the laptop itself, even **Always** under **Settings → Advanced → Keep computer awake** won't override lid sleep. the default **While working** lets the computer sleep between tasks. [8]

for a laptop you take on the road, use a [server you maintain](https://dusk.bot/guides/hermes-agent-vps) or [hermes cloud](https://dusk.bot/ai-plans/hermes-agent). as of 30 december 2026, deployment needs an active subscription or at least $2 in credits. [3] that's the minimum to start. nous bills compute and storage separately from model and tool use. stopping the instance still costs storage. [3]

keep hermes if you need your old conversations. dusk bot, a desktop app we make for running ai bots, can import local hermes skills and memory. transcripts stay behind. the [phone app](https://dusk.bot/docs/phone) has the same catch when paired to a sleeping laptop. pairing it to [our cloud](https://dusk.bot/docs/dusk-cloud) works with the laptop off. [12]

**a telegram request sent while you sleep**

**gateway on your laptop**

1. **evening** laptop goes to sleep
2. **midnight** telegram queues the request
3. **morning** gateway reconnects and picks it up

**gateway on hermes cloud**

1. **evening** laptop goes to sleep
2. **midnight** gateway can take the request
3. **morning** no need to wake your laptop

example with telegram connected, default queue settings and an overnight gap under 24 hours. [3] [4]

## can i run hermes directly on android with termux?

**skip termux for now. as of 30 december 2026, nous research says the package is broken.** [14]

the `stable` address returns `404` because only the `canary` prerelease exists. even if it starts, android can stop the gateway with the screen off. don't use the desktop installer on android. [6]

## how do i text hermes on telegram?

**for a self-hosted gateway, scan a code from hermes desktop to skip the tunnel.** [4]

**see Via Team Gateway instead?** hermes cloud uses a shared telegram bot in that mode. if the portal manages access, choose **Link accounts in Nous Portal**, then **Message platforms** on the agent for your code. otherwise, choose **Link Telegram**. skip the botfather steps below. [4]

choose **Messaging → Telegram → Create with QR**. scan it in telegram with the account you want to use. hermes creates the bot, saves its token and your user id, then restarts the gateway. [15] [4]

**terminal setup.** send `/newbot` to `@BotFather` in telegram. choose a name and a username ending in `bot`. keep the token private. message `@userinfobot` for your numeric id. [4]

run `hermes gateway setup` and choose **Telegram**. enter the token and your id for `TELEGRAM_ALLOWED_USERS`. if the gateway isn't running, start it with `hermes gateway`. [16] [4]

message the bot privately. if **Restart now** stays on screen, click it and try again. [8] for `unauthorized`, confirm `TELEGRAM_ALLOWED_USERS` includes your id. by default, empty access lists admit nobody except senders you've already paired. [4] [5]

**avoid repeating a request when the gateway goes offline.** as of 30 december 2026, telegram can queue a message for up to 24 hours. hermes answers the backlog by default. [16] sending the same words twice creates separate messages. if you asked for an invitation, you could send two. [4]

## what needs to stay running at home?

**you can quit hermes desktop. keep the computer awake with the gateway and tunnel running.** [17] [1]

the mac bundle needs apple silicon and macos 13 or later. the windows bundle needs windows 11 22h2 or later. [18] when setup offers to share metrics with nous, **No thanks** keeps collection and sending off. [9]

update in desktop, through the microsoft store for store installs, or with `hermes update` for source installs. [10] get a reply locally first. use `hermes model` to choose your [model provider](https://dusk.bot/guides/best-model-for-hermes-agent) if needed. [19]

starting the full gateway reconnects your channels and lets scheduled jobs run automatically. [20] choose **Settings → System → Startup** and turn on **Run Hermes in the background at login**. sign in after a mac or windows reboot. [1]

for terminal setup, start with `hermes gateway status` on the computer. on linux with systemd, look for `enabled` and `active (running)` together. [13]

if the service is missing, run both lines. if it's installed but stopped, run the second. [1] [5]

```
hermes gateway install
hermes gateway start
```

on linux with systemd, `hermes gateway install` tries `loginctl enable-linger <user>` so the gateway starts at boot without a login. [13] only if that fails, run `sudo loginctl enable-linger $USER`. [21] [1]

## how do i reach my gateway away from home?

**use tailscale serve for private access or cloudflare tunnel to skip the vpn app on your phone.** [2]

run the tunnel on the hermes computer. keep `webapp.host` at `127.0.0.1` with the default port `9120` for these steps. [13] [2] don't forward that port directly from your router. plain http exposes session tokens. [22]

**tailscale serve.** install tailscale and sign in to the same network on both devices. run `tailscale serve status` on the computer first. stop if another app uses port 443 or you could overwrite its route. [22] [1]

serve limits access to your tailscale network, though certificate logs publish the hostname. avoid funnel, which makes the gateway public. [2]

```
tailscale serve --bg 9120
tailscale serve status
```

if prompted, open the approval link and rerun the command after approval. copy the `https://<machine>.<tailnet>.ts.net` address from the output. [1]

**cloudflare tunnel.** you need a cloudflare account and a domain on cloudflare dns. [2]

1. choose **Networking → Tunnels → Create a tunnel** in the cloudflare dashboard. name it and select **Create Tunnel**. [2]
2. in **Setup Environment**, select your system and architecture. run the **Install and Run** commands on the hermes computer. once connected, choose **Continue**. [2]
3. choose **Routes → Add route → Published application**. pick a subdomain, enter `http://127.0.0.1:9120` as **Service URL** and choose **Add route**. [2]

save your subdomain's https address. quick tunnel addresses change on restart and break sign-in. cloudflare access blocks the app's login, so leave it off this route. [2]

see also: [hermes agent dashboard](https://dusk.bot/guides/hermes-agent-dashboard)

## how do i connect the app to my own gateway?

**register the tunnel's https address on your computer, then enter it on your phone without a port number.** [1]

nous portal admits the account that registered this address. keep it private. anyone who signs in can use your terminal and read your chats. [2] by default, file tools can write without asking. [23] in the default `smart` mode, a model approves low-risk shell commands on its own. [24]

**desktop setup.** choose **Settings → Providers → Accounts**. sign in to **Nous Portal** and look for **Connected**. choose **Settings → Machines → Web access → My own URL**, paste the https address and click **Start**. look for **Running**. [1]

**terminal option.** run these on the host instead. replace `https://hermes.example.com` with your full https address. let active chats finish before restarting. [2] [8]

```
hermes auth add nous
hermes webapp register --public-url https://hermes.example.com
hermes webapp --host 127.0.0.1 --port 9120 --no-open
hermes gateway restart --detach
hermes webapp --status
```

look for `Serving at http://127.0.0.1:9120` on the computer. [1]

**on your phone.** tap **Connect to a Self-Hosted Server**. paste the https address under **Direct**. on tailscale, **Method** should switch to **Browser**. tap **Connect**, use the nous account that registered the address and select your agent. [1] [2]

| what you see | what to do |
| --- | --- |
| **Restart needed** in desktop | let the chat finish, then click **Restart Hermes**. [8] |
| gateway running but web access `Unavailable` | read the reason in `hermes webapp --status` on the host. fix it, then run `hermes gateway restart` there. [2] |
| phone rejects the address | remove `:9120` from the https address. in tailscale, confirm **Connected** and look for your computer online. [1] |
| plan or credits missing after sign-in | **Hide My Email** or a different login provider can put you in a second nous account. find your email at the bottom left of `portal.nousresearch.com`. sign out of hermes mobile, tap **Switch account** and use that exact email. [13] |

**before leaving home**, switch your phone to mobile data and keep tailscale connected if you use it. send a harmless question in an existing chat. a reply proves the route works while your computer is awake. test notifications separately. [1]

**where does the port number go?**

1. **phone** use the https name alone under **Direct**
2. **tailscale serve** forwards https from port 443 on your private network
3. **hermes host** runs the web app at `127.0.0.1:9120`

example with the default local port. keep it off the public internet. [1]

## why do chats work but notifications don't?

**pair your phone for push notifications after signing in.** [13]

in **Settings → Notifications**, find **Instances** and tap your server. allow notifications if asked. tap **Set up notifications** and look for **Paired on this device.** under **Notify Me About**, choose **Agent Replies** and **Approvals & Questions**. [1]

under **Message Sources → Desktop Messages**, **Only when I’m away** skips routine alerts while you're active at your computer. approvals and questions still come through. [13] choose **Always** for alerts at your desk, then tap **Send Test**. [1]

since version 0.23.6, hermes installs the official connector by default. [25] updates normally enable it too, unless you disabled or removed it, the download failed or you set `security.allow_lazy_installs: false` on the host. [1]

if pairing fails, run `hermes plugins list` on the computer. match the name exactly because plugins run code inside hermes. [1] [26] for a missing connector, run all three lines. for a disabled one, start at line two. [13] [1]

```
hermes plugins install hermes-mobile-app-connector
hermes plugins enable hermes-mobile-app-connector
hermes gateway restart --detach
```

tap **Set up notifications** again on your phone. [1]

see also: [hermes plugins](https://dusk.bot/guides/hermes-agent-plugins)

## questions

### do i need a subscription to connect my own server?

no. the recommended setup uses a nous account for sign-in. you don't need a nous cloud subscription to connect to your own gateway. [13] [22] for [hermes cloud](https://dusk.bot/ai-plans/hermes-agent), deployment needs an active subscription or at least $2 in credits. [3]

### can hermes read my calendar or health data once i pair?

pairing alone grants no device access. the mobile guide says those features aren't enabled. [1] the tools guide describes per-agent permissions where available. results go to your model provider. [25] [11] for nous, enable **Privacy Mode** in portal account settings to opt out of storage and training on model requests. [1]

### can someone read a reply on my lock screen?

a locked phone shows a generic alert. hermes encrypts previews on the agent and decrypts them on your phone. if encryption fails, the alert carries no message text. [1]

### does deleting the app stop cloud charges?

no. cancel a store subscription through the apple app store or google play. cancelling leaves the cloud agent running. after the paid period ends, continued hosting draws from your account credits. [1]

## sources

1. [hermes mobile downloads, phone requirements, sign-in and notifications](https://hermesagent.com/docs/user-guide/mobile), checked 30 december 2026
2. [hermes web access, private tunnels and who can sign in](https://hermesagent.com/docs/user-guide/features/webapp-auth), checked 30 december 2026
3. [hermes cloud deployment and credit requirements](https://portal.nousresearch.com/cloud), checked 29 december 2026
4. [hermes telegram setup, message delivery and troubleshooting](https://hermesagent.com/docs/user-guide/messaging/telegram), checked 30 december 2026
5. [hermes messaging gateway and sender access](https://hermesagent.com/docs/user-guide/messaging), checked 29 december 2026
6. [hermes on android with termux, release status and limits](https://hermesagent.com/docs/getting-started/termux), checked 30 december 2026
7. [nous research on official hermes addresses and impersonation](https://hermesagent.com/docs/getting-started/official-domains), checked 29 december 2026
8. [hermes desktop, telegram setup and web access status](https://hermesagent.com/docs/user-guide/desktop), checked 30 december 2026
9. [hermes shared metrics and consent during setup](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
10. [how to update a packaged or source install of hermes](https://hermesagent.com/docs/getting-started/updating), checked 29 december 2026
11. [hermes mobile connector, phone permissions and data sharing](https://hermesagent.com/docs/user-guide/features/tools), checked 29 december 2026
12. [dusk bot phone pairing and remote access](https://dusk.bot/docs/phone)
13. [hermes: mobile](https://hermesagent.com/docs/user-guide/mobile.md), checked 28 december 2026
14. [hermes: android with termux](https://hermesagent.com/docs/getting-started/termux.md), checked 29 december 2026
15. [hermes: desktop](https://hermesagent.com/docs/user-guide/desktop.md), checked 29 december 2026
16. [hermes: telegram setup](https://hermesagent.com/docs/user-guide/messaging/telegram.md), checked 29 december 2026
17. [hermes: local agents and the gateway](https://hermesagent.com/docs/user-guide/bot-mode.md), checked 29 december 2026
18. [hermes: installation](https://hermesagent.com/docs/getting-started/installation.md), checked 28 december 2026
19. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
20. [hermes: starting the full gateway](https://hermesagent.com/docs/user-guide/features/web-dashboard.md), checked 29 december 2026
21. [hermes: gateway docs](https://hermesagent.com/docs/guides/team-telegram-assistant.md), checked 28 december 2026
22. [hermes: webapp authentication](https://hermesagent.com/docs/user-guide/features/webapp-auth.md), checked 28 december 2026
23. [hermes: security](https://hermesagent.com/docs/user-guide/security.md), checked 28 december 2026
24. [hermes: configuration](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026
25. [hermes: phone access through hermes mobile](https://hermesagent.com/docs/user-guide/features/tools.md), checked 29 december 2026
26. [hermes: plugins](https://hermesagent.com/docs/user-guide/features/plugins.md), checked 28 december 2026

## read next

- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)
- [**how do i use kanban in hermes agent?** give the reviewer the brief and the draft.](https://dusk.bot/guides/hermes-agent-kanban)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
