---
title: "OpenClaw for iOS and Android, from download to first chat"
description: "Find the official OpenClaw iOS app, pair it with your gateway and fix a stalled connection. See what works when your laptop sleeps and how Android differs."
url: https://dusk.bot/guides/openclaw-ios
---

# how do i set up openclaw on my iphone?

get **OpenClaw** by **OpenClaw Foundation** from the app store for ios 26.2 or later. [1] [27] your iphone needs a gateway it can reach on another computer. [27]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-ios#how-made)

for chat without administrator rights, run `openclaw qr --limited` on that computer. [28] scan the code in **Settings → Gateway** on your iphone. [2]

## why is openclaw stuck during iphone setup?

**the phone can connect before the agent has permission to use its camera.** [9] [13] run these commands on the gateway computer as an administrator. replace each bracketed id with the one from that row. [10] [9]

| what you see | what it means | what to do next |
| --- | --- | --- |
| **Set up secure access** [6] [5] | only the gateway computer can reach the dashboard | set up tailscale serve below, then reopen **Connect a device** |
| **Gateway setup incomplete** [2] [8] | the phone needs credentials for both chat and device tools | scan a fresh mobile setup code. automatic reconnect stays paused until you try again |
| **Pending approval** [7] [9] | the device request expires 5 minutes after the last retry | run `openclaw devices list` and match your phone, role and requested access before running `openclaw devices approve <deviceRequestId>` |
| chat works, phone commands missing [11] [26] | command approval has a different id and no time limit | review the commands listed by `openclaw nodes pending`. approve the whole request with `openclaw nodes approve <nodeRequestId>` or reject it with `openclaw nodes reject <nodeRequestId>` |
| `NODE_BACKGROUND_UNAVAILABLE` [2] [12] | the app is in the background | bring openclaw back on screen and retry the camera or screen request |
| reconnect fails after reinstalling the iphone app [2] | the reinstall cleared the pairing token from keychain | pair your iphone again with a fresh setup code |

see also: [codex mobile](https://dusk.bot/guides/codex-mobile), [openclaw pairing required](https://dusk.bot/guides/openclaw-pairing-required)

## what do i set up on the computer first?

**start the gateway and get a reply in the dashboard.** the gateway runs your agent. the iphone handles chat, voice and approvals. [3] [2]

apple lists **OpenClaw Foundation** under **Seller** and `6780396132` in the app store address. the ipad app needs ipados 26.2 or later. [1]

on macos, linux or windows through wsl2, this installer runs a downloaded script. it installs node.js if needed and starts [openclaw setup](https://dusk.bot/guides/openclaw-tutorial). [29] [27]

```
curl -fsSL https://openclaw.ai/install.sh | bash
```

**Quick start** gives the agent full access. by default, shell commands can change or delete files without asking. [30] [31] choose **Custom setup** to pick your [access settings](https://dusk.bot/guides/is-openclaw-safe). [25]

connect a chat model. accept **Yes**, the default for **Keep OpenClaw running in the background?** so you can close the terminal. [4] [30] if you skipped model setup, run `openclaw onboard` to choose a provider. [32]

already set up? `openclaw dashboard` opens the dashboard and gives that browser administrator access, so use a trusted computer. [33] send a short question. if it goes unanswered, run `openclaw models status` and look for a provider error in chat. [4]

## how do i connect from home or over mobile data?

**tailscale serve gives your phone a private route to the gateway on either network.** by default, even on the same wi-fi, only the computer running the gateway can reach it. [5] [4]

connect both devices to the same tailscale network. enable `MagicDNS` and **DNS > HTTPS Certificates** in the tailscale admin console. keep gateway token or password authentication on. [5]

with token authentication, other members of that network can open the dashboard without the token by default. set `gateway.auth.allowTailscale` to `false` to require it. phone pairing still applies. [5]

let any replies finish first. these commands restart the gateway and can interrupt them. [5] [34]

```
openclaw config set gateway.bind loopback
openclaw config set gateway.tailscale.mode serve
openclaw gateway restart
tailscale serve status
```

if serve reports `non-interactive sudo failed`, grant tailscale operator access to the account running the gateway. in an interactive terminal on that computer, replace `$USER` with that account if it differs from yours. [35]

```
sudo tailscale set --operator=$USER
openclaw gateway restart
tailscale serve status
```

open the resulting `https://` address ending in `.ts.net` in your iphone browser. if the name fails, enable **Use Tailscale DNS** on the phone. if only the computer can load it, allow the phone through on tcp port `443` in tailscale. [5]

**home wi-fi only?** a local connection exposes the port to your network. use authentication and restrict the port to your phone with a firewall. [23] on a trusted network, you can replace the tailscale steps with `openclaw config set gateway.bind lan` and restart the gateway service. [20] [34]

## how do i pair my iphone with the gateway?

**create a mobile setup code on the gateway computer.** anyone who sees it can connect while it's valid. it works once and expires after 10 minutes. [8] [36]

secure `wss://` connections default to **Full access (recommended)** with administrator rights. unencrypted `ws://` on home wi-fi always gives limited access. [7] [8]

1. in the dashboard as an administrator, open **Settings → Devices** and click **Connect a device**. [7]
2. choose **Limited access** and click **Create setup code**. you can still chat and review approval requests sent to your phone. [7] [2]
3. on your iphone, open **Settings → Gateway** and scan the qr code or paste the setup code. the official app connects automatically when the details match. [2] [36]

with **Limited access**, the **OpenClaw Share** extension needs separate approval. [27] the embedded dashboard under **Settings → Advanced** needs `operator.admin`. [27] to upgrade, choose **Upgrade access** and pair again with a full-access code over `wss://`. [2]

the terminal shortcut for steps 1 and 2 is `openclaw qr --limited` on the gateway computer. a link from `openclaw devices join-code` won't work here. [28] [2]

openclaw calls your phone a node. run this on the computer and look for your iphone as paired and connected. [2] [12]

```
openclaw nodes status
```

ask a question in a chat on the iphone. look for a fresh reply, since old chats stay visible offline. [2]

## what can my agent do on my iphone?

**your agent can read tomorrow's calendar without permission to add a meeting.** the gateway allows calendar reads, contact searches, reminder lists and recent photos by default. each still needs command approval and ios permission. [13] [1]

- **calendar.** adding a meeting needs `calendar.add` in `gateway.nodes.commands.allow`. a matching entry in `gateway.nodes.commands.deny` wins. [13]
- **camera.** the iphone app starts with **Settings → Camera → Allow Camera** on. the gateway allows listing cameras by default. [14] [13] taking a photo needs `camera.snap` in the allow list and ios camera permission. [37] [12]
- **screen.** the app can share a screen snapshot. camera and screen commands need openclaw on screen. [2]
- **location.** sharing starts off. `LOCATION_DISABLED` means the switch is off. `LOCATION_PERMISSION_REQUIRED` means ios hasn't granted the requested access. [15]
- **health.** summaries start off and need separate approval on the phone and gateway. when the agent asks for today's summary, your ai provider gets it. raw samples stay on the phone. [16]

new phone commands need approval under a different id from the device request. [38] repeat the request after approving it. the gateway drops commands sent before approval. [11]

## what still works when my computer at home is off?

**if that computer runs the gateway, you can read recent chats and queue messages.** new replies wait until the gateway returns. putting the laptop to sleep also stops the gateway. [2] [17]

unsent messages wait above the typing area. they expire after 48 hours. on reconnect, the app automatically sends up to 50 per gateway in order. [27] if you see **May not have sent**, look in the chat before retrying. a second copy could go through. [2]

scheduled jobs need the gateway running. it reschedules overdue agent jobs when it starts again. [18] if the gateway runs on an [always-on server](https://dusk.bot/alternatives/openclaw-hosting), chat and schedules can carry on while the laptop sleeps. [17] [18] commands aimed at the offline laptop still fail. [24]

## is there an official openclaw android app?

**google play lists OpenClaw by OpenClaw Foundation.** the package is `ai.openclaw.app` and the app needs a running gateway too. [19] [20]

outside google play, selected github releases include a signed `OpenClaw-Android.apk`. [39] verify the checksum and attestation for that release before installing. [20] switching between google play and the apk can require uninstalling the app, which deletes its local data. [39]

create a fresh setup code. tap **Scan QR or setup code** on android, then choose your phone permissions. tap **Approve access and continue** or use **Continue to chat** to leave optional device access pending. [20]

the google play version can't search your text messages. [40] the separate `thirdParty` build can request permission to read them. [21]

see also: [openclaw with gemini](https://dusk.bot/guides/openclaw-gemini)

## questions

### can i use openclaw on an older iphone?

the native app requires ios 26.2 or later. [1] if your phone runs telegram, you can [connect telegram to openclaw](https://dusk.bot/guides/openclaw-telegram) for chat. your gateway still needs to be online. [4] [3]

### why don't i get an alert when a reply is ready?

**Agent finished** starts off. in **Settings → Notifications** turn on **Allow Notifications**, then **Agent finished** for chats you started on that iphone. [27] reconnect the app after a gateway restart to register again. [2]

### can siri start a voice chat?

yes. after pairing, say **Start live voice with OpenClaw** or choose **Start Live Voice** under **Shortcuts → Apps → OpenClaw** on your iphone. allow microphone access and leave the app on screen while talk starts. [2]

### does openclaw include my chats in usage reports?

no. the gateway sends daily update checks, installation counts and update results to openclaw by default. these exclude prompts and messages. feature statistics start off. [22] setting `update.checkOnStart: false` stops those reports and automatic updates. it doesn't stop requests to your model provider. [22]

## sources

1. [apple app store listing, seller and compatibility](https://apps.apple.com/us/app/openclaw-ai-that-does-things/id6780396132), checked 29 december 2026
2. [openclaw iphone setup, chat and offline messages](https://docs.openclaw.ai/platforms/ios), checked 29 december 2026
3. [where openclaw runs the agent](https://docs.openclaw.ai/help/faq/remote-gateways-and-nodes), checked 29 december 2026
4. [openclaw setup and first reply](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
5. [tailscale serve setup and phone connection tests](https://docs.openclaw.ai/gateway/stable-https-url), checked 29 december 2026
6. [openclaw dashboard prompts for mobile pairing](https://docs.openclaw.ai/web/control-ui/connect-and-pair), checked 29 december 2026
7. [openclaw setup codes and access levels](https://docs.openclaw.ai/channels/pairing), checked 29 december 2026
8. [openclaw qr codes and administrator rights](https://docs.openclaw.ai/cli/qr), checked 29 december 2026
9. [device and command approvals, request ids and expiry](https://docs.openclaw.ai/nodes/pairing-and-status), checked 29 december 2026
10. [openclaw device approvals and required permissions](https://docs.openclaw.ai/cli/devices), checked 29 december 2026
11. [what happens to commands sent before approval](https://docs.openclaw.ai/gateway/pairing), checked 29 december 2026
12. [openclaw node status, permissions and errors](https://docs.openclaw.ai/nodes/troubleshooting), checked 29 december 2026
13. [default iphone commands and gateway rules](https://docs.openclaw.ai/nodes/command-policy), checked 29 december 2026
14. [openclaw camera settings and capture limits](https://docs.openclaw.ai/nodes/camera), checked 29 december 2026
15. [openclaw location settings and errors](https://docs.openclaw.ai/nodes/location-command), checked 29 december 2026
16. [apple health summaries and who receives them](https://docs.openclaw.ai/platforms/ios-healthkit), checked 29 december 2026
17. [openclaw on a laptop or server](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
18. [how openclaw schedules jobs after a restart](https://docs.openclaw.ai/automation/cron-jobs/how-it-works), checked 29 december 2026
19. [google play listing for openclaw](https://play.google.com/store/apps/details?id=ai.openclaw.app), checked 29 december 2026
20. [openclaw android installation and pairing](https://docs.openclaw.ai/platforms/android), checked 29 december 2026
21. [openclaw mobile privacy and android sms access](https://docs.openclaw.ai/platforms/mobile-privacy-disclosures), checked 29 december 2026
22. [openclaw gateway reporting and how to turn it off](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
23. [who can reach an openclaw gateway](https://docs.openclaw.ai/gateway/security/network-exposure), checked 29 december 2026
24. [commands sent to offline computers](https://docs.openclaw.ai/nodes/node-exec), checked 29 december 2026
25. [openclaw setup choices and access defaults](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
26. [openclaw node commands and approval requests](https://docs.openclaw.ai/cli/nodes), checked 29 december 2026
27. [openclaw: iphone and ipad requirements](https://docs.openclaw.ai/platforms/ios.md), checked 29 december 2026
28. [openclaw: limited mobile pairing](https://docs.openclaw.ai/cli/qr.md), checked 29 december 2026
29. [openclaw: install](https://docs.openclaw.ai/install.md), checked 28 december 2026
30. [openclaw: quick start access](https://docs.openclaw.ai/start/onboarding.md), checked 29 december 2026
31. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
32. [openclaw: cli reference](https://docs.openclaw.ai/cli/onboard.md), checked 28 december 2026
33. [openclaw: cli reference](https://docs.openclaw.ai/cli/dashboard.md), checked 28 december 2026
34. [openclaw: restart and supervision](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 28 december 2026
35. [openclaw: tailscale serve startup](https://docs.openclaw.ai/gateway/stable-https-url.md), checked 29 december 2026
36. [openclaw: mobile setup code expiry](https://docs.openclaw.ai/channels/pairing.md), checked 29 december 2026
37. [openclaw: camera capture permissions](https://docs.openclaw.ai/nodes/camera.md), checked 29 december 2026
38. [openclaw: phone command approval](https://docs.openclaw.ai/nodes/command-policy.md), checked 29 december 2026
39. [openclaw: signed android downloads](https://docs.openclaw.ai/platforms/android.md), checked 29 december 2026
40. [openclaw: google play sms restrictions](https://docs.openclaw.ai/platforms/mobile-privacy-disclosures.md), checked 29 december 2026

## read next

- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i connect openclaw to imessage?** keep system integrity protection on.](https://dusk.bot/guides/openclaw-imessage)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)
- [**what happened to openclaw qmd memory search?** your notes stay put. search changes.](https://dusk.bot/guides/openclaw-qmd)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
