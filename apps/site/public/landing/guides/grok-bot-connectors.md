---
title: "Grok Bot connectors for Slack, Drive and custom MCP servers"
description: "Connect Gmail, Drive or Slack, fix a stalled sign-in and add an MCP server. See who holds the token and what Grok Bot says about Discord."
url: https://dusk.bot/guides/grok-bot-connectors
---

# which apps can i connect to grok bot?

in grok bot, choose **Connect apps**, add gmail, google drive, slack, notion or microsoft teams, then sign in. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-bot-connectors#how-made)

grok build keeps your oauth token off the bot computer. [1] for mcp servers, choose **Add a custom connector** on desktop. [17] a team admin sets up slack chat. [3] grok bot lists no discord install steps. [4] [5]

## which grok bot connector do i need?

**if you see New Connector, switch from grok chat to grok bot.** [14] [18]

[Browse all apps](https://cursor.com/marketplace) for the full catalog. [19]

as of 29 december 2026, [the x subscription](https://dusk.bot/guides/grok-bot-pricing) includes grok bot on premium, super and ultra. plus doesn't include it. [4]

| what you want to do | who sets it up | what to expect |
| --- | --- | --- |
| manage email and meetings [1] | you connect gmail and google calendar | label mail, draft replies or find time for a meeting |
| find or edit drive files [1] | you connect google drive to find files, docs or sheets to edit them | a sheet shared with you as a viewer stays read-only |
| use notion or microsoft teams [1] [2] | you sign in to the workspace | notion takes multiple accounts. teams may need microsoft 365 admin approval |
| post to slack [1] | you connect your slack workspace | posts carry your name and go only to channels you can post in |
| chat in slack [3] | your team admin installs the app, then you link your account | your main bot takes requests by direct message or thread |
| chat in discord [4] [5] | no install steps in the chat guide | the enterprise logging reference mentions discord as a possible destination |
| connect a remote mcp server [1] [6] | you enter a server url and any required credentials | streamable http by default, with legacy http + sse as a fallback |
| run a local mcp server [1] [6] | you enter a command and its arguments | `stdio` runs on the shared cloud computer for every bot on your account |

see also: [grok bot vs grok](https://dusk.bot/vs/grok-bot-vs-grok)

## how do i connect an app and know it works?

**look for Connected, then try a read-only task.** [7]

1. choose **Connect apps** in the sidebar. on your phone, tap your avatar at the top left first. [1]
2. find the app and add it. choose **Authorize** or **Authenticate** when prompted. finish signing in through your browser. [1]
3. find the app under **Installed**. type `@` in chat to attach it to your task. [1]

for google drive, pick a document you can open. give the bot its title and ask for the first heading. compare the answer with the original before asking for edits. [1]

## why is an app still missing after i added it?

**Added confirms installation. you may still need to sign in.** [17]

in **Connect apps**, select the connected count beside the title and open the app. [7]

- **Needs auth** or **Disconnected**. choose **Authenticate** on desktop or **Authorize** on mobile. [7]
- **Finish setting up**. enter the missing details, such as the server url, before signing in. [7]
- **Connected**. ask again in a new message. the app's tools are ready on your next message. [1] [7]

lost the sign-in window? choose **Reopen** on the chat card or **Reconnect** on the app. after about 10 minutes, start again from the card. [17] [7]

if google says **Your admin needs to review Grok**, request access from your google workspace admin. wait for approval before choosing **Authorize** again. switching browsers won't clear that block. [1]

## how do i message grok bot in slack?

**a team admin installs the grok bot slack app once.** [20]

1. the admin goes to `https://cursor.com/v2/grok-bot?focus=grok-bot-slack` and chooses **Enable** on **Enable Slack for main Bots**. [3]
2. slack offers **Allow** or **Request to install**. if the row says **Waiting for a Slack admin**, choose **Finish install** after approval. [3]
3. message `@Bot` privately or tag it in a thread. your first message prompts you to link slack to your grok bot account. [20] [20]

when you ask grok bot to post through the slack connector, it posts as you. [17] outgoing messages start as drafts by default. on desktop, review the **Needs approval** card and choose **Send message** or **Discard**. [21] [8]

**Disable drafts for Bot** lets that bot send directly, subject to **Auto-review**. only the owner sees this option under **Needs approval** on a draft outside group chats. [21] [8]

## can i invite grok bot to a discord server?

**grok bot's chat guides give no discord invite or install steps.** [4] [2]

grok build's enterprise logging reference mentions discord channels, threads and direct messages reached through a connector. it doesn't say who can install one or where to get it. [5]

if you need a shared chat today, [team bots](https://dusk.bot/guides/grok-bot-for-teams) work in slack and microsoft teams. you need a team or enterprise plan and at least one teammate. [22] [22]

see also: [grok bot marketplace](https://dusk.bot/guides/grok-bot-marketplace)

## how do i add my own mcp server?

**choose Remote HTTPS for a server url. interactive cards in chat need a remote http server.** [1] [6]

you can ask a bot to add an [mcp server](https://dusk.bot/guides/what-is-mcp) by url. the bot asks for approval first if the server is on a private network or uses a private certificate authority. [1]

to enter the details yourself, use the desktop app. [1]

1. choose **Add a custom connector** at the bottom of **Connect apps**. enter a **Name**. [17]
2. set **Type** to **Remote HTTPS** and fill in **Server URL**. [17]
3. use **HTTP headers** for a static bearer token if required. entering an oauth **Client ID** reveals **Client secret**. [1] [6]
4. choose **Add plugin** to save. [1]

**got a command instead?** every bot on your account can use a local `stdio` server on the shared cloud computer. [23] review the program and its tools first. choose **Command** as the **Type**, fill in **Command** and **Arguments**, then choose **Add plugin**. [1] [12]

try a read-only lookup. if it fails, turn on **Developer mode** in desktop settings. **View logs** shows mcp calls, failure reasons and redacted connector logs. [23]

## why can't i save a custom connector?

**grok bot won't save a server that team policy blocks.** [1]

for **Disabled by team admin**, ask your admin to enable the connector on **Plugins & MCPs** at `grok.com/dashboard/plugins` and restart grok bot afterward. admins can allow all tools, read-only tools or individual tools. [10] [11]

on enterprise, if your team uses **MCP Configuration** > **Team MCP Allowlist**, grok bot follows the **Cloud list**. the admin can add the server url or command with **Cloud only** or **Local and Cloud**. [12]

| empty setting | what grok bot can use |
| --- | --- |
| **Cloud list** | no mcp servers. even group rules can't add any. [24] |
| **Tools** on an approved server | every tool on that server. list individual tools to narrow access. [24] |

blocking a connector leaves the service's website reachable. the cloud computer has internet access by default. restricting websites takes **Network Controls** on enterprise. [11]

## who holds the token and what runs without asking?

**grok build holds your oauth token on its connector backend. the bot can use the app without seeing the token.** [1] [25]

every bot on your account can use a connected app. [17] your primary bot can read it during check-ins without asking. muting notifications leaves those reads on. disconnecting the app removes access for every bot. [26] [26]

when a bot removes an app, everything the app added goes with it and you’re signed out. you can't remove apps your team requires. [17]

**Auto-review** starts on. it can let a connector call run, ask you or block it. [15] on desktop, go to **Settings → General → Bot** and choose **Custom rules** to add an **Ask first** rule. [7] [16]

the user guide says every match gets an approval card. [16] the admin guide says a model decides what matches and the rule isn't a hard block. [15] for a firm limit, ask your admin for read-only tools. [15] [11]

grok bot computers run in the us. with **Privacy Mode** on, grok bot data stays out of training. [13] grok build turns it on by default for teams and enterprise. [27] on an individual plan, your account and privacy settings control the training opt-out. [16]

connected services can run in other regions. review their terms before sending client files. those terms cover the data they receive. [25] [13]

## questions

### why can grok bot post in slack but miss a routine trigger?

[slack triggers](https://dusk.bot/guides/grok-tasks) use a separate grok build connection. invite the grok build app to the channel, or the bot itself if it has a slack app. triggers only hear new channel activity. for direct messages, the bot checks at intervals. [9] [28]

### why did grok bot save a second copy in google drive?

saving to drive creates a new file even if the name matches. [29] ask for an edit in place with google docs. if only drive is connected, grok bot adds docs and shows a **Connect** card if you need to sign in. [1]

### can i connect a second gmail account?

gmail takes one mailbox at a time. disconnect it before authorizing another. for apps that take multiple accounts, such as notion, select the app in **Connect apps**, then choose **Accounts** > **Add Another Account**. give it a label and choose **Authorize**. [1]

### does grok bot support mcp prompts or sampling?

no. grok bot supports `tools/list` and `tools/call`. it doesn't expose mcp prompts. use plugin skills for reusable instructions. [6] [23] grok bot doesn't support `sampling/createMessage` either. [23]

## sources

1. [grok bot app connections, account permissions and custom connector setup](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
2. [grok bot supported apps and chat options](https://docs.grok.com/grok-bot/overview), checked 29 december 2026
3. [grok bot slack installation and account linking](https://docs.grok.com/grok-bot/slack), checked 29 december 2026
4. [grok bot plans, devices and places to chat](https://docs.grok.com/grok-bot/faq), checked 29 december 2026
5. [grok build enterprise message delivery records for slack and discord](https://docs.grok.com/build/agents-window/enterprise/opentelemetry-export/wire), checked 29 december 2026
6. [grok bot mcp transports, authentication, tools and logs](https://docs.grok.com/grok-bot/mcp), checked 29 december 2026
7. [grok bot fixes for apps that won't install or sign in](https://docs.grok.com/grok-bot/troubleshooting), checked 29 december 2026
8. [grok bot message drafts and slack approval cards](https://docs.grok.com/grok-bot/chat-and-collaboration), checked 29 december 2026
9. [grok bot slack routine triggers and channel invitations](https://docs.grok.com/grok-bot/routine-triggers), checked 29 december 2026
10. [grok bot team connector policy and admin access](https://docs.grok.com/grok-bot/teams-and-enterprises), checked 29 december 2026
11. [grok bot network defaults and per-connector tool permissions](https://docs.grok.com/grok-bot/security/network-and-connectivity), checked 29 december 2026
12. [grok build enterprise mcp cloud list and tool restrictions](https://docs.grok.com/build/agents-window/enterprise/model-and-integration-management), checked 29 december 2026
13. [grok bot token storage, training and connected service terms](https://docs.grok.com/grok-bot/security/data-and-privacy), checked 29 december 2026
14. [connector setup in the separate grok chat app](https://docs.grok.com/grok/connectors), checked 29 december 2026
15. [grok bot automatic review and approval rules](https://docs.grok.com/grok-bot/security/approvals-and-auto-review), checked 29 december 2026
16. [grok bot use of grok build account data settings](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
17. [grok bot: custom connector setup](https://docs.grok.com/grok-bot/computer-and-apps.md), checked 29 december 2026
18. [grok docs: faq](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026
19. [grok bot: app catalog](https://docs.grok.com/grok-bot/overview.md), checked 29 december 2026
20. [grok docs: slack](https://docs.grok.com/grok-bot/slack.md), checked 28 december 2026
21. [grok bot: outgoing message drafts](https://docs.grok.com/grok-bot/chat-and-collaboration.md), checked 29 december 2026
22. [grok docs: team bots](https://docs.grok.com/grok-bot/team-bots.md), checked 28 december 2026
23. [grok docs: mcp](https://docs.grok.com/grok-bot/mcp.md), checked 28 december 2026
24. [grok build: empty cloud mcp allowlist](https://docs.grok.com/build/agents-window/enterprise/model-and-integration-management.md), checked 29 december 2026
25. [grok docs: data and privacy](https://docs.grok.com/grok-bot/security/data-and-privacy.md), checked 28 december 2026
26. [grok bot: initiative](https://docs.grok.com/grok-bot/initiative.md), checked 29 december 2026
27. [grok build: privacy mode default for teams](https://docs.grok.com/build/agents-window/help/security-and-privacy/privacy.md), checked 29 december 2026
28. [grok bot: slack channel invitation for triggers](https://docs.grok.com/grok-bot/routine-triggers.md), checked 29 december 2026
29. [grok bot: saving files to google drive](https://docs.grok.com/grok-bot/files-and-results.md), checked 29 december 2026

## read next

- [**let a bot acknowledge a slack message with a reaction** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)
- [**how do i create a to-do list in slack?** turn a slack message into a task.](https://dusk.bot/integrations/slack/create-slack-list-item)
- [**queue a slack message for later** choose the time before it is queued.](https://dusk.bot/integrations/slack/schedule-message)
- [**correct the slack message people already have** one existing message, corrected carefully.](https://dusk.bot/integrations/slack/update-a-slack-message)
- [**how do i get a daily slack channel digest with ai?** link each decision to the reply that settled it.](https://dusk.bot/routines/slack-channel-digest)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
