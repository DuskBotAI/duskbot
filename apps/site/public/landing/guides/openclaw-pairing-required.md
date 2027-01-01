---
title: "How to fix OpenClaw “pairing required” (1008)"
description: "Match an OpenClaw device request or chat code to the right approval command. See when to refuse access and what to do if the pending list is empty."
url: https://dusk.bot/guides/openclaw-pairing-required
---

# why does openclaw say “pairing required”?

`disconnected (1008): pairing required` means openclaw’s gateway answered and is waiting for device approval. [1] [18] leave the tab open.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-pairing-required#how-made)

run `openclaw devices list` on the gateway computer. [1] if you recognize the device and expect those permissions, run `openclaw devices approve <requestId>` with the pending request id. [2] a pairing code from your first private message is for sender approval. [3]

## do i approve a device, a person or neither?

for `1008`, read the words after the number. [1] [5] for a code, start with where you saw it. [3] [4]

| what you see | what it means | what to verify | next step |
| --- | --- | --- | --- |
| `disconnected (1008): pairing required` [1] [2] | a device wants to connect | its request id, role and permissions | review the pending device on the gateway computer |
| a code under **Pair this browser** [1] [4] | approval gives that browser administrator access | you requested the code yourself | use only the command in your own tab |
| a pairing code in a direct message [3] [8] | a sender wants chat access | channel, account and sender id | open **Settings → Channels → DM access requests** |
| `1008` with `invalid handshake` [5] | the gateway received an invalid first message | websocket address, port and proxy | correct the connection and retry |
| `1008` with `unauthorized` [5] [6] | the dashboard couldn’t sign in | the gateway’s sign-in method | for a token or password, use **Gateway secret** |

## how do i approve the right openclaw device?

**use the pending request id, even if the device already appears as paired.** a device can ask for a new role or extra permissions, called scopes. it keeps its existing access while you decide. [2]

leave the disconnected tab open. on the computer running the gateway, open a terminal and list the requests. [1]

```
openclaw devices list
```

1. find the device you tried to connect. if the error shows a `requestId`, match it to the pending entry. [7]
2. compare the requested role and scopes with the access you intended. if the request changes, list it again for the new id. [2]
3. to grant that access, replace `<requestId>` including the brackets with the matching request id. [19]

```
openclaw devices approve <requestId>
```

the tab should connect on its own. if it says **Access request expired**, choose **Request again** and get the new id. [1]

if the gateway refuses to list or approve devices, pass `--token <token>` or `--password <password>`. [2]

stopping the gateway means your agent stops answering on every channel. [20] if it runs as a service, run `openclaw gateway stop` on the gateway host. rerun the approval command without credentials. [19] then run `openclaw gateway start` so the tab can reconnect. [20] [1]

if the terminal itself needs pairing, run your `openclaw tui` or `openclaw attach` command with `--token` or `--password` once for that gateway address. [21] open **Settings > Devices** in an administrator browser that’s already connected. approve the matching terminal request there, then retry your command. [11]

see also: [openclaw on whatsapp](https://dusk.bot/guides/openclaw-whatsapp)

## when should i refuse a pairing request?

**say no if you can’t identify the device or sender, or the permissions surprise you.** display names can change. use the sender id to verify a person. [2] [3]

for a device, decline the pending request by id. the device can ask again. [19]

```
openclaw devices reject <requestId>
```

for an unexpected chat code, choose **Dismiss** under **DM access requests**. this removes the request without permanently blocking the sender. [22]

direct messages share the agent’s main conversation by default. another sender could see details from your chat. [12]

before inviting someone, run `openclaw config file` to find your settings. set `session.dmScope` to `"per-channel-peer"` to separate conversations by channel and sender. [17] [12]

the agent keeps its [tool permissions](https://dusk.bot/guides/is-openclaw-safe). by default, it can run shell commands on the gateway computer without asking. [12] [23]

## why is my pending device list empty?

**try connecting from the browser or app first.** running `openclaw gateway status` never creates a pairing. [24]

- **wrong profile.** compare `Config (cli)` and `Config (service)` in the status output. different paths point to different profiles or state directories. [9] [5] use the gateway’s profile on every command, such as `--profile work` for a profile named `work`. [1]
- **limited access.** device commands need `operator.pairing`. without `operator.admin`, a paired device sees only its own entry. use an administrator session for another device or a node. [2] [10]
- **automatic approval.** by default, a browser on `localhost` can pair automatically with a gateway token or password and no proxy headers. browsers connecting over the local network need approval. [1] to require approval on `localhost` too, set `gateway.nodes.pairing.autoApproveLocal: false`. [25]
- **tailscale serve.** a verified tailscale identity gets automatic approval with `gateway.auth.allowTailscale: true`. [25]
- **expired node request.** a node’s device request expires 5 minutes after its last retry. [26] if retries paused, run `openclaw node restart` on the node and list devices again. [15]

see also: [openclaw on iphone](https://dusk.bot/guides/openclaw-ios)

## can i use a browser code someone sent me?

**no. approving it gives their browser administrator control of your gateway.** never forward your browser code or command either. [27] [1]

codes from **Pair this browser** don’t appear in the pending device list. [1] if you requested one yourself, copy the `openclaw pair` command from your tab, including any profile prefix. run it on the gateway computer with `operator.admin` while the gateway is running. [4]

over ssh, use `ssh -t host openclaw pair ABCD-EFGH` with your host and code. without `-t`, there’s no confirmation prompt and nothing gets approved. [27]

match **Code** to your tab and verify **Address** before confirming. the browser can fake fields marked `(reported)`. [4] leave the tab open without pressing **Connect**. it should connect within seconds. [1] the code works once and expires after 10 minutes. [27]

without terminal access, choose **Cancel**, then **Back to sign-in**. use normal sign-in if the gateway has `gateway.roles` configured or you connect through openclaw id. [1]

## how do i approve someone who messaged my bot?

**match their sender id in the dashboard or approve their chat code in the terminal.** on most channels, unknown senders get a code by default. openclaw waits for approval before processing their messages. [16]

if you received the code in a private chat, share it privately with the bot owner. [13]

as the owner, open **Settings → Channels → DM access requests**. filter by channel and account, verify the sender id and choose **Approve**. **DM access approved** confirms access even if the notification failed. [3]

in the terminal, both commands need `operator.admin` while the gateway runs. [28] replace `<channel>` with the channel name, such as `telegram`. for several accounts, add `--account <id>` to both commands to select one. [16] [8]

```
openclaw pairing list --channel <channel>
```

match the listed sender id and code. replace `<code>` with that chat code. [8] [16]

```
openclaw pairing approve --channel <channel> <code>
```

ask the sender to send a fresh question. approval covers private messages only. group access and command ownership are separate. [3] [8]

## what if 1008 says “invalid handshake” or “unauthorized”?

**neither message calls for device approval.** start with the connection for `invalid handshake` and your sign-in for `unauthorized`. [5] [6]

**invalid handshake.** the gateway didn’t get a valid `connect` message first. compare the connection address with `Listening:` in the output of `openclaw gateway status` on the host. the default profile falls back to `18789`. named profiles have their own default ports. [5] use `wss://` behind https and make sure a proxy isn’t changing the request. [29] [5]

**unauthorized.** enter the current [gateway token](https://dusk.bot/guides/openclaw-gateway-token) or password in **Gateway secret** and reconnect. if your gateway uses a trusted proxy, sign in through its address. [6]

**`AUTH_SCOPE_MISMATCH`** means the token is valid. review the requested permissions and leave the shared token alone. [7]

## how do i get back into my own dashboard?

**if you own the gateway, you can pair a trusted browser directly from the gateway computer.** the browser gets lasting administrator access, so use a profile only you control. [1] [30]

```
openclaw dashboard
```

keep dashboard output private. the json can contain your gateway token or password. [30]

on a server without a browser, this command leaves those secrets out. the one-time link still grants administrator access. [30] [6]

```
openclaw dashboard --json --browser-only
```

open `browserUrl` in your own browser within 10 minutes. keep the link out of logs and support requests. [14]

if the link points to the server’s loopback address, replace its base address with your current dashboard address. set `gatewayUrl` in the link to that same gateway’s websocket address. leave everything else unchanged. [1]

## questions

### why does openclaw devices approve --latest exit with 1?

`openclaw devices approve --latest` previews the newest request and exits with `1` without approving it. leaving out the request id does the same. verify the device, then use the exact request id to approve it. [19]

### why does the same laptop need pairing again?

openclaw treats each browser profile as a separate device. switching browsers, using a private window or clearing site data means pairing again. the browser also needs a new pairing after the gateway token or password changes. [1]

### why won’t my bot send a new pairing code?

the bot sends one code per request and ignores repeat messages while you wait. the code expires after 1 hour. [3] each channel account holds up to 3 pending requests. for `queue-full`, dismiss an unwanted request and try again. [22] [3]

on [telegram](https://dusk.bot/guides/openclaw-telegram), `dmPolicy: "allowlist"` sends no code. an empty `allowFrom` in that mode blocks every private message. [31] [3]

### how do i undo a browser approval?

**Cancel** only withdraws a pending code. find the approved browser in `openclaw devices list` and copy its device id. [2] [4] run `openclaw devices remove <deviceId>` with that id to end its access. you can pair it again later. manage browsers marked `(OpenClaw ID)` on the **Access** page instead. [2] [4]

## sources

1. [openclaw browser pairing, automatic approvals and connection messages](https://docs.openclaw.ai/web/control-ui/connect-and-pair), checked 29 december 2026
2. [openclaw device requests, permissions, approval and removal](https://docs.openclaw.ai/cli/devices), checked 29 december 2026
3. [openclaw sender pairing, chat policies and pending requests](https://docs.openclaw.ai/channels/pairing), checked 29 december 2026
4. [openclaw browser codes and administrator access](https://docs.openclaw.ai/cli/pair), checked 29 december 2026
5. [openclaw gateway ports, sign-in problems and invalid handshake errors](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode), checked 29 december 2026
6. [openclaw dashboard sign-in methods and error 1008](https://docs.openclaw.ai/web/dashboard), checked 29 december 2026
7. [openclaw connection errors and requested permissions](https://docs.openclaw.ai/gateway/troubleshooting/agent-replies-and-control-ui), checked 29 december 2026
8. [openclaw commands for listing and approving chat senders](https://docs.openclaw.ai/cli/pairing), checked 29 december 2026
9. [openclaw gateway status and configuration paths](https://docs.openclaw.ai/cli/gateway/query), checked 29 december 2026
10. [openclaw permissions for reviewing another device](https://docs.openclaw.ai/gateway/operator-scopes), checked 29 december 2026
11. [openclaw terminal connections and first-time device approval](https://docs.openclaw.ai/concepts/session-attachment), checked 29 december 2026
12. [openclaw shared chat history and direct message isolation](https://docs.openclaw.ai/gateway/security/access-control), checked 29 december 2026
13. [openclaw guidance on sharing a chat code with the bot owner](https://docs.openclaw.ai/releases/2026.12.18), checked 29 december 2026
14. [openclaw dashboard links and private terminal output](https://docs.openclaw.ai/cli/dashboard), checked 29 december 2026
15. [openclaw node request expiry and reconnecting a paused node](https://docs.openclaw.ai/nodes/pairing-and-status), checked 29 december 2026
16. [openclaw default chat access and channel-specific approval commands](https://docs.openclaw.ai/help/faq/security-and-access-control), checked 29 december 2026
17. [openclaw configuration file and how to find it](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
18. [openclaw: troubleshooting](https://docs.openclaw.ai/gateway/troubleshooting/config-validation-and-probes.md), checked 28 december 2026
19. [openclaw: device approval](https://docs.openclaw.ai/cli/devices.md), checked 29 december 2026
20. [openclaw: gateway service](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
21. [openclaw: first terminal connection](https://docs.openclaw.ai/concepts/session-attachment.md), checked 29 december 2026
22. [openclaw: dismiss a chat request](https://docs.openclaw.ai/channels/pairing.md), checked 29 december 2026
23. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
24. [openclaw: gateway status behavior](https://docs.openclaw.ai/cli/gateway/query.md), checked 29 december 2026
25. [openclaw: local browser approval](https://docs.openclaw.ai/web/control-ui/connect-and-pair.md), checked 29 december 2026
26. [openclaw: node device request expiry](https://docs.openclaw.ai/nodes/pairing-and-status.md), checked 29 december 2026
27. [openclaw: browser pairing code permissions](https://docs.openclaw.ai/cli/pair.md), checked 29 december 2026
28. [openclaw: sender approval permissions](https://docs.openclaw.ai/cli/pairing.md), checked 29 december 2026
29. [openclaw: gateway faq](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode.md), checked 28 december 2026
30. [openclaw: cli reference](https://docs.openclaw.ai/cli/dashboard.md), checked 28 december 2026
31. [openclaw: empty telegram sender list](https://docs.openclaw.ai/channels/telegram/access-control.md), checked 29 december 2026

## read next

- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i restart openclaw?** let the reply finish first.](https://dusk.bot/guides/restart-openclaw)
- [**how do i open the hermes agent dashboard?** your old port can open the new webapp.](https://dusk.bot/guides/hermes-agent-dashboard)
- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
