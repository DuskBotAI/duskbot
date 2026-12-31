---
title: "Home Assistant MCP server setup with read-only tools"
description: "Connect Home Assistant MCP to Claude or Codex. Limit tools to exposed devices and see what the app’s sign-in token can still control."
url: https://dusk.bot/mcp/home-assistant
---

# how to limit home assistant mcp tools to exposed devices

home assistant runs its official mcp server at `https://YOUR_HOME_ASSISTANT_HOST/api/mcp` on your own instance. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/home-assistant#how-made)

sign in with your home assistant account through browser oauth. [1] new setups require an admin and enable every tool set. [24] admin tools can control unexposed devices and delete areas without asking first. your ai app may ask separately. [2] [1]

## at a glance

| home assistant | official |
| --- | --- |
| who makes it [25] | home assistant |
| address [1] | `https://YOUR_HOME_ASSISTANT_HOST/api/mcp` |
| where it runs [1] | on your own home assistant instance |
| sign-in [1] | oauth 2.0 with pkce |
| what you need [24] | new setups require an administrator and enable every tool set by default |
| read-only switch [1] | turn on read-only in the main url settings to limit mcp tools |

## connect home assistant

read-only tools need home assistant 2026.11 or later. [15] even one lighting question can send your ai provider every exposed device’s state. [1] [2]

**Read-only** limits the mcp tools. the app keeps a token that also works with home assistant’s api. [1] [18] a regular non-admin account still lets that token read and control every entity, including an unexposed garage door. it blocks admin settings. [20]

treat the app’s sign-in like a home assistant login. delete its refresh token when you stop using it. [11]

1. as an admin, open **Settings** → **Voice assistants**. on **Assist**, turn off **Expose new entities**. select the exposed entity count to open **Expose**. garage doors can already appear here. [3]
2. keep one light for your first question. to remove others, choose **Enter selection mode**, select them and confirm **Unexpose** twice. this also changes voice access. [3]
3. open **Settings** → **System** → **AI**. select **Enable** on **Model Context Protocol** if shown. beside **Main URL**, select **Configure**. [1]
4. turn off **Expose all AI tools**. select only **Device control** under **AI tools**. turn on **Read-only**. turn off **Require an administrator account** to allow non-admin sign-in. [1]
5. select **Copy URL** beside **Main URL**. replace the entire example address below with yours. avoid `/api/mcp/assist` because it ignores **Read-only**. [1]
6. under **Settings** → **People** → **Add person**, enable **Allow login** and leave **Administrator** off. [21] when your app opens the home assistant login, sign in with this new non-admin account to keep admin settings out of reach. [20]

[claude connectors](https://dusk.bot/guides/claude-connectors) require https on port 443. claude rejects addresses with another port, including `:8123`. [6] opening a router port alone leaves your connection at risk. [7] home assistant link avoids opening ports. it’s a paid nabu casa subscription with a free trial. [7] [11]

**claude code**

run this in a terminal

```
claude mcp add --transport http home-assistant https://YOUR_HOME_ASSISTANT_HOST/api/mcp
```

then open claude code, type `/mcp`, pick **home-assistant** and sign in.

use your https address. for terminal sign-in, run `claude mcp login home-assistant` after adding the server. [1] [16]

**claude, on the web and in the desktop app**

open the connectors page, press **+ add**, then **add custom connector**, and paste this address.

server address

```
https://YOUR_HOME_ASSISTANT_HOST/api/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

on team or enterprise, open **Organization settings** → **Connectors**. [6] choose **OAuth** → **Claude's OAuth client (CIMD)**. home assistant calls this **Use Claude’s published identity** and doesn't support **Automatic registration (DCR)**. [6] [1]

**codex**

run this in a terminal

```
codex mcp add home-assistant --url https://YOUR_HOME_ASSISTANT_HOST/api/mcp
```

codex opens the sign-in by itself. if it doesn't, or to sign in again, run `codex mcp login home-assistant`.

on your home network, codex can use `http://homeassistant.local:8123/api/mcp` (or your own local address). [1]

**cursor (now grok build)**

home assistant uses client id metadata instead of dynamic registration. grok build’s docs show dynamic registration or a fixed `CLIENT_ID`, but no confirmed sign-in route for this server. [1] [13]

use codex or claude code for the built-in server. [1]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://YOUR_HOME_ASSISTANT_HOST/api/mcp
```

press **sign in** when it asks.

dusk bot, which we make, uses its published client id metadata document when the server offers no registration endpoint. [22] [23] use https when home assistant runs on another machine. browser sign-in accepts plain http only on loopback addresses. [14]

look for `homeassistant__GetLiveContext` among your tools. if `intent__HassTurnOn` appears, review your address and read-only setting before continuing. [1] [4]

see also: [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## what it can read and change

the device rows cover entities you expose to assist. admin rows require the **Home Assistant** tool set. the setup above excludes admin tools and write tools from the main mcp url. [1]

|  | read | change |
| --- | --- | --- |
| lights [4] | on or off | switch lights, adjust brightness or change color |
| garage door sensor [3] | open or closed | no |
| garage door cover [3] [4] | open or closed | open or close the garage |
| areas (admin) [4] | names, floors and aliases | create, rename or delete areas |
| automations (admin) [4] [2] [19] | triggers, conditions and run traces | can’t edit rules, but **Call action** can run or disable automations |

back up before allowing changes. deleting an area leaves its devices unassigned and can break automations that target it. [2] [4]

## a safe first question

paste this into your ai app

```
in home assistant, pick one light you can see. return only its name and current state. if none appear, say so. change nothing.
```

as an admin, open **Settings** → **Tools** → **States**. enter the name in **Filter entities** and compare its state. [5]

if no light appears, review the **Expose** tab for **Assist**. [3]

## when would i use ha-mcp?

with the admin **Home Assistant** tool set, the built-in server can read traces to explain why an automation ran. [4]

to write automations or build dashboards, homeassistant-ai publishes ha-mcp, a free open-source community server. its integration requires an admin and home assistant 2026.12.1 or later. [9] [17]

ha-mcp sends device states and automation details to your ai app. the server acts for every client with one admin token stored in its configuration entry. keep it out of chat and git. [9] [10]

if you pasted your own token, revoke it under **User profile** → **Security** → **Long-lived access tokens**. if ha-mcp created **HA-MCP Server** from a separate account’s login, removing the integration entry revokes that token. [10]

with **Home Assistant sign-in**, each app also keeps the signing admin’s token, usually a refresh token. it grants access to home assistant’s api. delete it from that admin’s **User profile** → **Security** → **Refresh tokens**. [10] [11]

with **Secret URL**, the connect url itself grants admin access. paste it only into your ai app’s server settings. keep it out of chat and git. [9] [10]

## can i keep home assistant off the internet?

yes, with codex on your home network. [1] even claude desktop runs its custom connector from anthropic’s cloud. claude enterprise customers can ask their anthropic account team for an mcp tunnel. hipaa-ready organizations can’t use tunnels. [6]

already have home assistant link? enable **Remote access** under **Settings** → **Home Assistant Link**. append `/api/mcp` to the https address shown there. [8] [1]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| write tools still appear after enabling read-only [1] | individual tool urls ignore the main settings. | copy **Main URL** again. it should end in `/api/mcp` |
| claude desktop can’t reach your local address or a url with `:8123` [1] [6] | claude connects from the cloud and accepts only https on port 443. | use your external https address on port 443 or connect locally with codex. |
| oauth discovery fails behind a reverse proxy [1] [7] | home assistant may see a different hostname or protocol, or block an untrusted proxy. | under **Settings** → **System** → **Network**, match **Internet** to your external address. under **HTTP server**, turn on **Trust X-Forwarded-For** and add your proxy to **Trusted proxies**. verify the proxy forwards `X-Forwarded-Host` and `X-Forwarded-Proto` correctly. |
| a non-admin gets `403` [1] [15] | the main url requires an admin by default. | select only **Device control**. disable **Require an administrator account** if you want other users to connect. |

see also: [claude desktop mcp](https://dusk.bot/guides/claude-desktop-mcp-servers), [when home assistant last had trouble](https://dusk.bot/status/home-assistant)

## when a plain integration is simpler

left the kitchen lights on? select **Assist** at the top right of your home assistant dashboard and ask there. [12]

## questions

### do i need model context protocol client?

no. **Model Context Protocol Client** lets home assistant use another server’s tools. choose **Model Context Protocol** to let your app reach home assistant. [1]

### how do i disconnect one app?

sign in with the account you used for that app. open **User profile** → **Security** → **Refresh tokens**. delete the entry for that app to sign it out. [11]

### what switched my light off?

open **Settings** → **Tools** → **Action history**. find the light and read **Cause** to identify the user, script or automation behind the action. [5]

## sources

1. [home assistant: model context protocol server](https://www.home-assistant.io/integrations/mcp_server/), checked 29 december 2026
2. [home assistant: configuring your home with ai](https://www.home-assistant.io/common-tasks/general/configuring-with-ai/), checked 29 december 2026
3. [home assistant: exposing entities to voice assistants](https://www.home-assistant.io/voice_control/voice_remote_expose_devices/), checked 29 december 2026
4. [home assistant: device control and administrator tools](https://www.home-assistant.io/integrations/llm/), checked 29 december 2026
5. [home assistant: states and action history](https://www.home-assistant.io/docs/tools/dev-tools/), checked 29 december 2026
6. [anthropic: custom connectors using remote mcp](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
7. [home assistant: remote access and port forwarding](https://www.home-assistant.io/docs/configuration/remote/), checked 29 december 2026
8. [nabu casa: enabling remote access to home assistant](https://support.nabucasa.com/hc/en-us/articles/26474279202973-Enabling-remote-access-to-Home-Assistant), checked 29 december 2026
9. [homeassistant-ai: ha-mcp features and setup](https://github.com/homeassistant-ai/ha-mcp), checked 29 december 2026
10. [homeassistant-ai: integration credentials and security](https://github.com/homeassistant-ai/ha-mcp/blob/master/docs/in-process-server.md), checked 29 december 2026
11. [home assistant: authentication and refresh tokens](https://www.home-assistant.io/docs/authentication/), checked 29 december 2026
12. [home assistant: using assist from your dashboard](https://www.home-assistant.io/voice_control/), checked 29 december 2026
13. [grok build: mcp configuration and oauth registration](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
14. [dusk: mcp oauth discovery and allowed addresses](https://raw.githubusercontent.com/DuskBotAI/duskbot/main/server/mcp-oauth-discovery.ts), checked 29 december 2026
15. [home assistant: 2026.11 read-only option and mcp permission failures](https://www.home-assistant.io/changelogs/core-2026.11/), checked 29 december 2026
16. [anthropic: claude code mcp sign-in](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
17. [homeassistant-ai: ha-mcp features, license and requirements](https://homeassistant-ai.github.io/ha-mcp/), checked 29 december 2026
18. [home assistant: authentication api and token lifecycle](https://contributors.home-assistant.io/core/internals/auth-api/), checked 29 december 2026
19. [home assistant: actions to trigger and disable automations](https://www.home-assistant.io/actions/), checked 29 december 2026
20. [home assistant: user groups and entity permissions](https://contributors.home-assistant.io/core/internals/permissions/), checked 29 december 2026
21. [home assistant: adding a person and choosing administrator rights](https://www.home-assistant.io/integrations/person/), checked 29 december 2026
22. [dusk: oauth sign-in without a registration endpoint](https://raw.githubusercontent.com/DuskBotAI/duskbot/main/server/mcp-oauth.ts), checked 29 december 2026
23. [dusk: oauth client id metadata document and callback](https://raw.githubusercontent.com/DuskBotAI/duskbot/main/shared/mcp-client-metadata.ts), checked 29 december 2026
24. [home assistant: new mcp server defaults](https://www.home-assistant.io/blog/2026/10/07/release-202610/), checked 29 december 2026
25. [home assistant: mcp server announcement](https://www.home-assistant.io/blog/2025/02/05/release-20252/), checked 29 december 2026

## read next

- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)
- [**how do i add an mcp server to claude?** a server address or a desktop extension.](https://dusk.bot/guides/claude-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
