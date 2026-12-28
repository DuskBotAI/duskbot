---
title: "What is OpenClaw Mission Control? Find the built-in dashboard"
description: "OpenClaw calls its dashboard the Control UI. Open it locally or over SSH, find the task board and see what a third-party dashboard can read or change."
url: https://dusk.bot/guides/openclaw-mission-control
---

# what is openclaw mission control?

openclaw mission control is an unofficial name for dashboards that show what your agents are doing. [1] [2] the built-in web app is called the control ui. [14]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-mission-control#how-made)

by default, you can open `http://127.0.0.1:18789/` on the computer running the openclaw gateway. [14] for a task board, turn on openclaw's bundled workboard plugin. [8]

## which openclaw dashboard do i need?

openclaw has no official feature called mission control. [3] a screenshot with that title could still show the control ui. openclaw uses mission control as a custom display name in a sample theme. [6]

| what you want | where to look | what to know first |
| --- | --- | --- |
| chat or approve commands [4] | openclaw's control ui at `http://127.0.0.1:18789/` by default | open it on the gateway computer. keep the admin page private |
| reach a gateway on a server [4] [5] | control ui over an ssh tunnel or tailscale serve | keep the gateway port private. an ssh tunnel alone won't sign you in |
| track figures in one chat [7] | dashboard in the chat's side panel | ask the agent to build a report for that conversation |
| see which agents need you [8] | workboard in the control ui | the plugin starts out disabled. each board covers one gateway |
| find openclaw mission control on github [1] | `abhi1693/openclaw-mission-control` | skip a new install. the owner archived the project and ended security updates |
| see agents at virtual desks [2] | tenacitos, a third-party dashboard | it runs on the same computer as openclaw and can edit workspace files |

## how do i open the openclaw dashboard safely?

use a browser profile only you control. the dashboard command opens the control ui and gives that browser administrator access. closing the tab leaves the browser paired. [4] [9]

run this in a terminal on the computer running the gateway, the service that holds your openclaw sessions. [5]

```
openclaw dashboard
```

commands from the docs, read 28 december 2026. [15]

bookmark the plain address openclaw prints in the terminal. the link openclaw sends to your browser or clipboard is different. anyone who can reach your gateway and use that link first gets admin access. [4] [16]

if the plain address brings up **gateway secret**, confirm it's your gateway before entering your [openclaw gateway token](https://dusk.bot/guides/openclaw-gateway-token) or password. openclaw usually pairs a new browser automatically when you sign in directly on the gateway computer. [14] [9]

see also: [openclaw browser relay](https://dusk.bot/guides/openclaw-browser-relay)

## how do i open the dashboard if openclaw runs on a server?

use an ssh tunnel from your laptop. opening the gateway port to the internet exposes a page where an administrator can approve commands. the tunnel lets you keep that port private. [4] [5]

if your gateway uses the default port, replace `user@gateway-host` with your ssh login and server name. run this on your laptop and leave the terminal open. [5]

```
ssh -N -L 18789:127.0.0.1:18789 user@gateway-host
```

open `http://127.0.0.1:18789/` on your laptop. while the tunnel is open, that address leads to the server's control ui. [15] if you can sign in, you're done.

if you own the gateway and need a pairing link, open a separate ssh session. dashboard json output can contain the token or password. the browser-only option leaves both out, but the link still grants admin access. keep the output out of logs and support tickets. [16] [4]

run this on the server. [5]

```
openclaw dashboard --json --browser-only
```

open the `browserUrl` value on your laptop within ten minutes. the link works once. [16] the browser keeps its access after the link expires. [9]

## how do i see which agents are stuck?

choose a **sessions** board in openclaw's workboard plugin to see which conversations need attention. if the workboard tab is missing, open **plugins**, select **workboard** and turn it on under **lifecycle**. [8]

choose **new board**. you can't change the board type later. [8]

- **sessions** groups existing conversations. **needs input** shows who's waiting for you. **stuck** includes failed runs. by default, the board leaves out scheduled jobs and sessions with no activity for 72 hours. [8]
- **done** can hide an unwatched session that needs you. health labels exist only for sessions someone watched in the control ui. [8]
- **cards** lets you assign tasks. to track work already underway, choose **add to workboard** in the session header. when the linked session finishes successfully, the card moves to **review**. a failed run moves it to **blocked**. you decide when to mark the work **done**. [8]

if you only want a chart beside a conversation, skip the plugin. ask the agent for a native report and open **dashboard** in the side panel. ask the agent to refresh the figures when you need an update. [7]

## should i install a third-party mission control dashboard?

skip the extra app if you only need a task board on one gateway. before you connect another dashboard, find out who maintains it and how it gets your data. [8]

**who will fix a security problem?** the owner of `abhi1693/openclaw-mission-control` archived the project on 6 august 2026. development moved to wardn ai. the archived project won't get security fixes. [1]

**which files can it change?** tenacitos describes its terminal as read-only. the same dashboard lets you edit agent memory and workspace files. tenacitos reads sessions and logs directly from the openclaw computer. its systemd example runs the app as root. [2]

the latest commit is from 21 february 2026, so find out if anyone still fixes bugs. [13] include [access to local files](https://dusk.bot/guides/is-openclaw-safe) in your review, even if the app never asks for a gateway token.

**what does the gateway request allow?** if a dashboard asks to pair, list pending requests on the gateway computer before you approve anything. [10]

```
openclaw devices list
```

match the device to the request you started. compare the permissions, called scopes, with the job you want the dashboard to do. [10]

- `operator.sessions.read` lets a dashboard read visible conversations and their history. `operator.read` also covers logs and gateway status. [11]
- `operator.write` can send messages and call tools. `operator.admin` can change gateway settings and approve high-risk actions. [11]

if you only want to display workboard cards, decline requests for write or admin access. `operator.read` covers the list. the `operator.write` permission a dashboard needs to move cards also lets it delete them. [8]

ask whether a hosted dashboard keeps copies of your chats. if so, find out where and how to delete them. if the maker doesn't say, keep your chats in the control ui.

see also: [is it safe to let ai use your computer](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)

## questions

### why won't the openclaw dashboard load?

the control ui needs a running gateway. if you changed the port or use a named profile, the default address may point to the wrong place. use the address the dashboard command prints for your profile. if the gateway stopped, [restart openclaw](https://dusk.bot/guides/restart-openclaw) on the computer that hosts it. [15] [14]

### why does openclaw say pairing required on the same computer?

openclaw treats each browser profile as a separate device. you need to pair again after switching browsers, opening a private window or clearing site data. changing the gateway token or password also requires a new pairing. [9]

### what if i pasted my gateway token into a dashboard i don't trust?

stop the gateway and replace the exposed token. when you bring the gateway back up, review paired devices and nodes. remove any you don't recognize. paired command-line clients and nodes can keep their access after a token change. stop any unfamiliar work still running. [12]

## sources

1. [openclaw mission control archive notice from abhi1693](https://github.com/abhi1693/openclaw-mission-control), checked 28 december 2026
2. [tenacitos mission control features and file access](https://github.com/carlosazaustre/tenacitOS), checked 28 december 2026
3. [openclaw documentation index](https://docs.openclaw.ai/llms.txt), checked 28 december 2026
4. [openclaw dashboard access and sign-in](https://docs.openclaw.ai/web/dashboard), checked 28 december 2026
5. [openclaw remote access over ssh](https://docs.openclaw.ai/gateway/remote), checked 28 december 2026
6. [openclaw theme example with a custom display name](https://docs.openclaw.ai/tools/theme), checked 28 december 2026
7. [openclaw session dashboards and reports](https://docs.openclaw.ai/web/dashboards), checked 28 december 2026
8. [openclaw workboard setup, card states and permissions](https://docs.openclaw.ai/plugins/workboard), checked 28 december 2026
9. [openclaw browser pairing and approvals](https://docs.openclaw.ai/web/control-ui/connect-and-pair), checked 28 december 2026
10. [openclaw device requests and access changes](https://docs.openclaw.ai/cli/devices), checked 28 december 2026
11. [openclaw operator permissions](https://docs.openclaw.ai/gateway/operator-scopes), checked 28 december 2026
12. [openclaw incident response for exposed credentials](https://docs.openclaw.ai/gateway/security/operator-incident-response), checked 28 december 2026
13. [tenacitos commit history](https://github.com/carlosazaustre/tenacitOS/commits/main), checked 28 december 2026
14. [openclaw: control ui](https://docs.openclaw.ai/web/control-ui.md), checked 28 december 2026
15. [openclaw: gateway faq](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode.md), checked 28 december 2026
16. [openclaw: dashboard cli](https://docs.openclaw.ai/cli/dashboard.md), checked 28 december 2026

## read next

- [**what are openclaw hooks and who can trigger them?** an email sender needs no webhook token.](https://dusk.bot/guides/openclaw-hooks)
- [**how do i install openclaw plugins safely?** see what runs before you install.](https://dusk.bot/guides/openclaw-plugins)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
