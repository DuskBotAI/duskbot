---
title: "How to find your OpenClaw gateway token and fix sign-in"
description: "Find your OpenClaw gateway token and open the dashboard. Fix a missing token, spot a link that grants admin access and replace a leaked token."
url: https://dusk.bot/guides/openclaw-gateway-token
---

# where do i find my openclaw gateway token?

the openclaw gateway token is the shared secret apps use to sign in to your openclaw server. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-gateway-token#how-made)

on that server, look for `gateway.auth.token` in `~/.openclaw/openclaw.json` or check the `OPENCLAW_GATEWAY_TOKEN` environment variable. [3] [4] if the dashboard says the token is missing, enter the current token in **gateway secret** and select **connect**. [1] [2] never put the token in a link you share. [3]

## how do i open the dashboard or see my token?

openclaw can sign you in without showing you the token. open a terminal on the gateway computer. the dashboard command gives your browser administrator access, so use a browser you control. [18] [7]

```
openclaw dashboard
```

if you need the token itself, stop screen sharing first. run this in an interactive terminal on the same computer. openclaw prints the full token and refuses to send it to a file or another command. [5]

```
openclaw gateway auth-token --show
```

commands from the docs, read 28 december 2026.

| what you see | what it means | what to do |
| --- | --- | --- |
| a local dashboard address [1] | the address alone doesn't sign you in | with the default settings, open `http://127.0.0.1:18789/` on the gateway computer |
| a token prompt [1] [3] | the token comes from `gateway.auth.token` in `~/.openclaw/openclaw.json` by default, or from `OPENCLAW_GATEWAY_TOKEN` | paste the token into **gateway secret** and select **connect** |
| gateway token missing [1] [2] | the browser sent no token, even if the server has one | get the current token from the gateway computer and sign in |
| token mismatch [1] [2] | your browser sent a token the gateway rejected | confirm the gateway address and enter its current token |
| no token configured [1] [3] | a temporary startup token can't be recovered | in token mode, use doctor to save a token, then restart the gateway |
| `1008` pairing required [7] | the browser needs approval | pair your browser from the gateway computer |
| a link you want to share [7] [9] | a one-time pairing link can give someone lasting admin access | use **copy link** in the chat's session menu to share without credentials |
| a leaked gateway token [6] [10] | a recipient who can reach your gateway can read chat history | close remote access, replace the shared token and review paired devices |

see also: [openclaw pairing required](https://dusk.bot/guides/openclaw-pairing-required), [openclaw mission control](https://dusk.bot/guides/openclaw-mission-control), [openclaw openrouter](https://dusk.bot/guides/openclaw-openrouter)

## where does openclaw store the gateway token?

openclaw setup saves a generated token in the secret store unless you set `OPENCLAW_GATEWAY_TOKEN` first. in that case, setup points to the environment variable. [4]

if you use a different profile or set `OPENCLAW_CONFIG_PATH`, your settings can live elsewhere. this command shows the path to the active file on the gateway computer. [11] [18]

```
openclaw config file
```

in that file, find `gateway`, then `auth`, then `token`. if the token has a `source`, a `provider` and an `id`, openclaw calls that a `SecretRef`. [6] [12]

- `store` means the `id` names an entry in openclaw's secret store. [4] [12]
- `env` means the `id` names the environment variable the gateway reads. [4] [12]

the dashboard needs the secret behind that name. openclaw always hides the token in `config get` output. [5]

## why does openclaw say unauthorized or gateway token missing?

openclaw says **unauthorized** when the dashboard can't provide the credentials the gateway expects. [18] `AUTH_TOKEN_MISSING` means the browser sent no token. `AUTH_TOKEN_MISMATCH` means the gateway rejected the token it received. [2]

closing the tab clears a token you typed. if you pair the browser, openclaw remembers it the next time you visit. [1] [7]

if the current token still fails, find out which settings the running gateway uses. [18]

```
openclaw gateway status
```

compare `Config (cli)` with `Config (service)`. if the paths differ, your terminal may be reading another profile's token. use the service's profile and state folder to look up the token again. [18]

if openclaw can't read a `SecretRef`, restore access to the secret provider first. if openclaw created a temporary token at startup, you can't recover it. [1]

doctor can generate a token when none exists. [18] use the first command only if you need a saved token. the second command restarts an installed service and interrupts replies. let any active reply finish first. [13]

```
openclaw doctor --generate-gateway-token
openclaw gateway restart
```

once the gateway restarts, show the saved token and paste it into **gateway secret**. [1]

## can i share a dashboard link that includes my token?

no. anyone who gets the token and can reach your gateway can read session history and call tools through the api. [6]

both `?token=` and `#token=` put the secret in the link. the part after `#` stays out of ordinary http request logs. it still goes into the message when you paste the link. [9]

keep `browserUrl` private too. openclaw's one-time pairing link expires after ten minutes, but the browser that opens it can keep administrator access. [19] [7] if you sent that link to someone else, look for unfamiliar browsers in **devices** and remove them. [7] [10]

to share a private chat, choose **copy link** in the session menu. openclaw leaves credentials out of that link. the recipient still needs access to the chat. [9]

## how do i change my openclaw gateway token after a leak?

replace the shared token where openclaw reads it. rotating a device token alone leaves the leaked gateway token usable. [10] [14]

first, stop the gateway. your agent will be offline during the change. for an installed service, run this in an interactive terminal. [10] [15]

```
openclaw gateway stop
```

turn off remote access while you investigate. set `gateway.bind` to `loopback` and disable any public forwarding. [6] [10]

if you have openssl, generate a fresh token in a private terminal. anyone watching can see the result. [6]

```
openssl rand -hex 32
```

if `gateway.auth.token` points to the openclaw store, replace `<NAME>` with the entry's `id`. [12] the store command works while the gateway is stopped. enter the token at the hidden prompt to keep it out of shell history. [16] [17]

```
openclaw secrets store set <NAME>
```

if the service reads an environment variable or uses another secret provider, replace the value there. if the config contains the token itself, edit `gateway.auth.token` in that file. [4] [6]

start the service with remote access still closed. review the devices and nodes that have access. [10] [15]

```
openclaw gateway start
openclaw devices list
openclaw nodes list
```

openclaw revokes browser tokens tied to the old secret. paired command-line clients and nodes can keep working. remove devices you don't recognize. pair your own browser again. [6] [7]

update `gateway.remote.token` on remote clients that use the shared token. confirm the old token fails and the new one works before restoring remote access. [6]

changing the token won't stop work someone already started. open **panels**, then **processes**, and stop unfamiliar commands. disable unfamiliar automations. replace any exposed app keys and review [openclaw's security settings](https://dusk.bot/guides/is-openclaw-safe) before reconnecting. [6] [10]

## how do i open the dashboard from another computer?

use an ssh tunnel to reach openclaw without putting the dashboard on the public internet. don't sign in over a plain `http://` address on your network. anyone on the network path can read your gateway secret. [6] if [openclaw runs on a mac mini](https://dusk.bot/guides/openclaw-mac-mini), the mini is the gateway host. [8]

on your laptop, replace `user@gateway-host` with your ssh login and the host name. leave this terminal open. the command assumes the gateway uses its default port of `18789`. [8]

```
ssh -N -L 18789:127.0.0.1:18789 user@gateway-host
```

open `http://127.0.0.1:18789/` on the laptop. you still need to enter your gateway secret or pair the browser. [1]

dashboard json output can contain the token or password. [19] for pairing, use the browser-only option on the gateway host. it leaves both secrets out but still prints a private sign-in link. [8] [19]

```
openclaw dashboard --json --browser-only
```

open the `browserUrl` value on your laptop within ten minutes. keep the whole output out of logs and support requests. [19]

## questions

### why does openclaw ask for a token on localhost?

openclaw requires sign-in by default so other programs on the same computer can't use your gateway without permission. pairing your own browser lets you return without typing the token each time. [3] [7]

### can i use a gateway token if openclaw asks for a password?

no. in password mode, enter the value of `gateway.auth.password` or `OPENCLAW_GATEWAY_PASSWORD` in **gateway secret**. if both a token and a password exist, `gateway.auth.mode` decides which one openclaw accepts. [1] [18]

### does error 1008 mean my openclaw gateway token is wrong?

no. read the words after the code. **pairing required** means the browser still needs approval. [20] for **invalid handshake**, look at the address, port and proxy settings first. [18]

### why does openclaw reject the token on only one device?

if you see `AUTH_DEVICE_TOKEN_MISMATCH`, openclaw rejected that device's saved token. approve the device again or rotate its token for the affected role. you can leave the shared gateway token alone. [2] [14]

## sources

1. [openclaw dashboard sign-in and token recovery](https://docs.openclaw.ai/web/dashboard.md), checked 28 december 2026
2. [openclaw dashboard error codes](https://docs.openclaw.ai/gateway/troubleshooting/agent-replies-and-control-ui.md), checked 28 december 2026
3. [openclaw config location and localhost sign-in](https://docs.openclaw.ai/help/faq/config-basics.md), checked 28 december 2026
4. [where openclaw saves generated tokens and how it reads them](https://docs.openclaw.ai/gateway/secrets/runtime-model.md), checked 28 december 2026
5. [openclaw command to show the configured token](https://docs.openclaw.ai/cli/gateway/running.md), checked 28 december 2026
6. [openclaw gateway access, token rotation and running work](https://docs.openclaw.ai/gateway/security/network-exposure.md), checked 28 december 2026
7. [openclaw browser pairing and approvals](https://docs.openclaw.ai/web/control-ui/connect-and-pair.md), checked 28 december 2026
8. [openclaw remote access over ssh](https://docs.openclaw.ai/gateway/remote.md), checked 28 december 2026
9. [openclaw session links and url fragments](https://docs.openclaw.ai/web/urls.md), checked 28 december 2026
10. [openclaw incident response after a credential leak](https://docs.openclaw.ai/gateway/security/operator-incident-response.md), checked 28 december 2026
11. [openclaw command to locate the active config file](https://docs.openclaw.ai/cli/config.md), checked 28 december 2026
12. [openclaw secret references and entry names](https://docs.openclaw.ai/gateway/secrets/secretref-contract.md), checked 28 december 2026
13. [how an openclaw gateway restart affects replies](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 28 december 2026
14. [openclaw device approval and device tokens](https://docs.openclaw.ai/cli/devices.md), checked 28 december 2026
15. [openclaw gateway service commands](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
16. [openclaw secret store commands and hidden prompts](https://docs.openclaw.ai/cli/secrets.md), checked 28 december 2026
17. [managing the openclaw secret store while the gateway is stopped](https://docs.openclaw.ai/gateway/secrets/secret-store-and-egress.md), checked 28 december 2026
18. [openclaw gateway profiles, config paths and sign-in errors](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode.md), checked 28 december 2026
19. [openclaw: dashboard cli](https://docs.openclaw.ai/cli/dashboard.md), checked 28 december 2026
20. [openclaw: troubleshooting](https://docs.openclaw.ai/gateway/troubleshooting/config-validation-and-probes.md), checked 28 december 2026

## read next

- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**how do i set up the openclaw browser relay?** see which tabs your agent can use.](https://dusk.bot/guides/openclaw-browser-relay)
- [**how do i fix the openclaw gui/501 error on my mac?** find the account that owns the gateway.](https://dusk.bot/guides/openclaw-gui-501-gateway-error)
- [**what are openclaw hooks and who can trigger them?** an email sender needs no webhook token.](https://dusk.bot/guides/openclaw-hooks)
- [**how do i install openclaw plugins safely?** see what runs before you install.](https://dusk.bot/guides/openclaw-plugins)
- [**how do i restart openclaw?** let the reply finish first.](https://dusk.bot/guides/restart-openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
