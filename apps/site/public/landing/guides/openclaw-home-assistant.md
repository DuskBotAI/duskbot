---
title: "How to connect OpenClaw to Home Assistant in read-only mode"
description: "Let OpenClaw tell you if the garage door is open without giving it the opener. Pick the right Home Assistant MCP URL and verify the sensor reading."
url: https://dusk.bot/guides/openclaw-home-assistant
---

# how do i connect openclaw to home assistant?

use home assistant as the mcp server and openclaw as the client. [1] [15] openclaw's plugin list shows no built-in home assistant connector. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-home-assistant#how-made)

for the first week, choose only **Device control** and turn on **Read-only** for the **Main URL**. [1] the separate **Device control** url ignores that switch. [1]

## do i need mcp, a webhook or a gateway hook?

**use mcp to ask if the garage door is open.** home assistant's mcp server doesn't send notifications. [1] to tell openclaw when the door moves, you need a separate sender. [7]

| connection | what starts it | where to limit access | what to verify |
| --- | --- | --- | --- |
| mcp tools [1] [4] | you ask openclaw for a reading | choose the tools on home assistant's **Main URL** | compare **Get live context** with the sensor in home assistant |
| http webhook [7] [8] | another service sends `POST /hooks/agent` | set a dedicated `hooks.token` and restrict `hooks.allowedAgentIds` | match the `runId` to `hook agent run completed` in the log |
| internal gateway hook [9] | an openclaw event such as `message:received` | review the code before enabling it in `hooks.internal`. it runs without a sandbox | look for the change the code should make. `ready` alone can't tell you if it ran |

see also: [openclaw heartbeat](https://dusk.bot/guides/openclaw-heartbeat)

## which home assistant url should i copy?

**use the main address ending in `/api/mcp` for read-only access.** home assistant added mcp in 2025.2. these steps follow its 2026.12.3 menus. [1]

1. go to **Settings** > **System** > **AI**. on the **Model Context Protocol** card, select **Enable** if offered. **Model Context Protocol Client** works in the opposite direction. [1]
2. beside **Main URL**, choose **Configure**. new setups expose every tool set and require an administrator account. on older setups those options may be off. [1]
3. turn off **Expose all AI tools**. under **AI tools**, choose only **Device control**. turn on **Read-only**, which is off by default. [1]
4. choose **Copy URL** beside **Main URL**. skip `/api/mcp/assist` under **Individual URLs**. it offers only **Device control** but can still operate devices. [1]

**Read-only** keeps only tools marked as making no changes. the broader **Home Assistant** tool set can still read every entity, even those you never exposed to voice assistants. [1] [2]

see also: [google assistant vs gemini](https://dusk.bot/vs/google-assistant-vs-gemini)

## which devices should i keep out of reach?

**keep locks, alarm panels, garage door openers and gates out of reach even after the first week.** share the garage door's binary sensor if you have one. it reports whether the door is open. the cover is the part that can move it. [2]

by default, assist skips locks, alarm control panels and scripts. it automatically adds covers, including garage doors and gates. review scenes too, especially any that operate the door. [2]

- as an administrator, go to **Settings** > **Voice assistants**. on the **Assist** card, turn off **Expose new entities**. it's on by default. turning it off leaves existing entries alone. [2]
- select the exposed entity count to see the **Expose** tab. choose **Enter selection mode**, select everything you want to hide and choose **Unexpose** twice. this also removes voice access through assist. [2]
- missing the sensor? choose **Expose entities**, select the sensor and choose **Expose** followed by the count. [2]

## how do i add home assistant to openclaw?

**add the main url from a terminal on the computer running openclaw.** start with a gateway only you use. by default, everyone using it shares the mcp sign-in. [4] [16]

use openclaw 2026.12.1 or later to add a server while the gateway runs. `--no-probe` saves the connection for testing later. [10] [5]

replace `<your_mcp_server_url>` inside the quotes with the address you copied. the command names the server `home` and selects streamable http. openclaw defaults to `sse` for urls. [5] [16]

the second command limits `home` to **Get live context**. even if someone turns off **Read-only** later, openclaw still hides the device controls on this connection. [1] [17]

```
openclaw mcp add home --url '<your_mcp_server_url>' --transport streamable-http --auth oauth --no-probe
openclaw mcp tools home --include 'homeassistant__GetLiveContext'
openclaw mcp login home
```

follow the link in your terminal and sign in to home assistant. use an administrator account if **Require an administrator account** is on. [1] [4] approve the request and look for **You're connected.** [6]

the read-only setting covers only that url. keep other home assistant credentials away from the agent. openclaw can run shell commands on its host without asking by default. [1] [18]

see also: [home assistant](https://dusk.bot/mcp/home-assistant)

## how do i know openclaw is reading the right door?

**ask for the sensor by name, then compare the reply with home assistant.** run `openclaw dashboard` to open chat. ask openclaw to use **Get live context** and report the garage door sensor's current state. [1] [13]

when you next use the door yourself, wait until home assistant shows the change. ask again without telling openclaw what changed. repeat this over the first week. if you only want readings, leave **Read-only** on. [1]

to deny individual tools for this chat, choose **+ → Plugins → Tool access**. the limits apply from the next turn. [15]

**sensor missing?** the tool reads the entities you expose to voice assistants. look for the sensor's name on the **Expose** tab. if you expose nothing, **Device control** has no entities to read. [1] [2]

## how do i tell if openclaw can reach the mcp server?

**a live probe lists the tools home assistant offers.** [15] first run `openclaw mcp status --verbose` to see the saved sign-in without connecting. if it says `authorization-required`, repeat the login step. [5] [6]

the probe needs the [gateway](https://dusk.bot/guides/openclaw-architecture) stopped. [17] stopping it pauses replies across all its channels. [19] [20]

for a background service, run these lines in an interactive terminal. a non-interactive shell needs `openclaw gateway stop --force`. on macos, the service starts again at the next login. [21] start it again after the probe, even if the probe fails. [21]

```
openclaw gateway stop
openclaw mcp doctor home --probe
openclaw gateway start
```

for a foreground gateway, press **Ctrl-C** instead, run only the middle line, then use `openclaw gateway run` to resume. [11]

look for `homeassistant__GetLiveContext` in the tool list. openclaw can add the server name in front. [1] [5] if you see device controls, run `openclaw mcp configure home --disable` and review **Main URL**. once it's read-only, use `openclaw mcp configure home --enable` to reconnect. [1] [5]

if the probe lists the tool but your chat can't use it, review the [mcp tool settings](https://dusk.bot/guides/openclaw-mcp). the `minimal` profile leaves mcp out. a sandboxed chat also needs the tool allowed in `tools.sandbox.tools`. [5] [12]

see also: [openclaw on imessage](https://dusk.bot/guides/openclaw-imessage), [home assistant outages, day by day](https://dusk.bot/status/home-assistant)

## how can a door event start an openclaw run?

**use a webhook if you have a service that can send the event.** openclaw's http webhooks are off by default. [7]

[internal hooks](https://dusk.bot/guides/openclaw-hooks) run without a sandbox and get the gateway's file, network and environment access. review their code before enabling them. you don't need one here. [22]

anyone with the hook token can start runs. keep the endpoint private and use https for remote calls. [7] [8] limit `hooks.allowedAgentIds` to an agent with restricted tools. omitting the list allows all agents. `[]` allows none. [23]

merge this into `~/.openclaw/openclaw.json` on the gateway computer. replace `main` with your agent id and the token with a long random value you use nowhere else. [7] [14]

```
{
  "hooks": {
    "enabled": true,
    "token": "<long-random-hook-token>",
    "path": "/hooks",
    "allowedAgentIds": ["main"],
    "allowRequestSessionKey": false
  }
}
```

a restart interrupts replies. let them finish and run each line separately. restart the service only if validation passes. [7] [24]

```
openclaw config validate
openclaw gateway restart
openclaw logs --follow
```

in another terminal on the gateway computer, send this test. replace the hook token, agent id and port to match your setup. without `agentId`, openclaw targets the default agent. [7] [8]

```
curl --include http://127.0.0.1:18789/hooks/agent \
  -H 'Authorization: Bearer <long-random-hook-token>' \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: webhook-smoke-001' \
  --data '{"message":"Summarize this test event: the sample import completed.","name":"Webhook smoke test","agentId":"main","deliver":false}'
```

with `"deliver":false`, look for `status=ok` in the log without a chat announcement. [25] reuse the same key and body for a retry. use a new key for a new test. [7]

by default, `200` means openclaw accepted the run. add `"waitForCompletion": true` and look for `ok` in `completion.status`. for a chat alert, set both `channel` and `to`. without a destination, the default completion event goes to the agent's main session. [7] [8]

## questions

### why does home assistant keep rejecting my sign-in?

in **Settings** > **System** > **Network**, compare **Internal URL** or **External URL** with the address openclaw uses. the hostname and scheme must match. if there's a **Client ID** field, use the ai app's base url. entering home assistant's address there breaks sign-in. [1]

### does home assistant need a public address if openclaw runs in the cloud?

a cloud client needs to reach home assistant over the internet. home assistant suggests **Home Assistant Link** or another remote access method. [1]

### will openclaw ask before switching a light if i allow control later?

with codex, the default full access setting skips prompts. to have codex ask for every call on this server, run `openclaw mcp configure home --approval prompt` in your terminal. that setting applies only to codex. [4] [5]

### if the connection drops, should i ask it to switch the light again?

look at the light first. openclaw reports the failed call and doesn't repeat it because the device may already have changed state. [6]

## sources

1. [home assistant mcp server, tools and sign-in](https://www.home-assistant.io/integrations/mcp_server/), checked 29 december 2026
2. [home assistant on exposed sensors, covers and voice controls](https://www.home-assistant.io/voice_control/voice_remote_expose_devices/), checked 29 december 2026
3. [openclaw's inventory of bundled and official plugins](https://docs.openclaw.ai/plugins/plugin-inventory), checked 29 december 2026
4. [openclaw on connecting mcp servers](https://docs.openclaw.ai/tools/mcp), checked 29 december 2026
5. [openclaw mcp commands, gateway limits and approvals](https://docs.openclaw.ai/cli/mcp/registry), checked 29 december 2026
6. [openclaw mcp transports and oauth accounts](https://docs.openclaw.ai/cli/mcp/transports), checked 29 december 2026
7. [openclaw on receiving and verifying webhooks](https://docs.openclaw.ai/automation/cron-jobs/webhooks), checked 29 december 2026
8. [openclaw webhook defaults and agent selection](https://docs.openclaw.ai/gateway/config-hooks), checked 29 december 2026
9. [openclaw on internal hooks and gateway access](https://docs.openclaw.ai/automation/hooks), checked 29 december 2026
10. [openclaw 2026.12.1 changes to mcp setup](https://docs.openclaw.ai/releases/2026.12.1), checked 29 december 2026
11. [openclaw on stopping and starting a foreground gateway](https://docs.openclaw.ai/help/faq/logging-and-debugging), checked 29 december 2026
12. [openclaw tool profiles and sandbox permissions](https://docs.openclaw.ai/gateway/config-tools/tool-policy), checked 29 december 2026
13. [openclaw dashboard chat](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
14. [openclaw configuration and file location](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
15. [openclaw: connect mcp servers](https://docs.openclaw.ai/tools/mcp.md), checked 28 december 2026
16. [openclaw: mcp transports and oauth](https://docs.openclaw.ai/cli/mcp/transports.md), checked 29 december 2026
17. [openclaw: mcp tool filters](https://docs.openclaw.ai/cli/mcp/registry.md), checked 29 december 2026
18. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
19. [openclaw: memory commands while the gateway runs](https://docs.openclaw.ai/cli/memory.md), checked 29 december 2026
20. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
21. [openclaw: gateway service stop behavior](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
22. [openclaw: hooks](https://docs.openclaw.ai/automation/hooks.md), checked 28 december 2026
23. [openclaw: webhook settings](https://docs.openclaw.ai/gateway/config-hooks.md), checked 29 december 2026
24. [openclaw: restart and supervision](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 29 december 2026
25. [openclaw: webhook test without an announcement](https://docs.openclaw.ai/automation/cron-jobs/webhooks.md), checked 29 december 2026

## read next

- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**how to connect azure devops mcp and limit write access** read a work item without editing it.](https://dusk.bot/mcp/azure-devops)
- [**how to connect blender mcp to your ai app** read the scene before editing it.](https://dusk.bot/mcp/blender)
- [**how to set up chrome devtools mcp with a temporary profile** inspect a page in a fresh chrome profile.](https://dusk.bot/mcp/chrome-devtools)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
