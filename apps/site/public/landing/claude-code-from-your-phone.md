---
title: "Claude Code Remote Control: how to use it from your phone"
description: "Connect an iPhone or Android phone to Claude Code, approve commands and fix missed alerts. Use a cloud session for GitHub work with your laptop off."
url: https://dusk.bot/claude-code-from-your-phone
---

# claude code remote control: how to use it from your phone

type `/remote-control` in claude code on your computer, then tap **code** in the claude app on iphone or android. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/claude-code-from-your-phone#how-made)

open the session to approve commands from your phone while that computer stays awake. [1] if you plan to close your laptop, start a new cloud session on your github branch first. [2] both options need a paid claude plan. [1] [2]

## which setup do i need?

use remote control if you haven't pushed your new test. a cloud session could pass every test on github without ever running yours. [1] [2]

| use | when you want to | what to leave running |
| --- | --- | --- |
| remote control [1] | continue a session or approve a command | claude code on your computer |
| cloud session [2] [4] | work on a github branch with the laptop off | nothing on your end |
| channels [3] | send instructions by telegram, discord or imessage | claude code with the channel enabled |

see also: [claude code channels](https://dusk.bot/guides/claude-code-channels)

## how do i set up claude code remote control?

**sign in to the same claude account on your phone and computer.** if you have a work account, choose the same organisation on both devices. on team and enterprise, an owner must enable remote control first. [1]

1. update claude code. in your project folder, run `claude` and use `/login` if you need to sign in.
2. to get the phone app, type `/mobile` in claude code. scan the qr code to open your phone's app store. [4]
3. in the session you want to keep, type `/remote-control checkout` and accept the first prompt. this names the session **checkout** and keeps your conversation history. [1]
4. on your phone, tap **code** and choose **checkout**. the icon is a square with `< >` inside. [4]

**for a new session**, run `claude remote-control` or `claude rc` in your project folder. answer `y` when asked to enable remote control. press space to show the session qr code. scan it with your phone and leave the terminal running. [1]

in vs code or the desktop app's **code** tab, type `/remote-control` in the prompt box. vs code has no qr code, so use the session list. [1]

to connect future terminal sessions automatically, open `/config` and set **enable remote control for all sessions** to **on**. **default** follows your organisation's choice if it has one. [1]

## how do i approve claude code commands from my phone?

**open the session in the claude app, read the command and approve or deny it.** permission requests wait for your answer even if you miss the alert. [1]

- **to decide which actions need a yes**, tap **+** in the message box, then **permission**. if it's missing, tap **more** first. choose **manual** to review most commands and file edits yourself. [10]
- **to get an alert**, allow notifications on your phone. at the claude code prompt on your computer, open `/config` and enable **push when actions required**. this covers questions and permission requests. [1]
- **to hear when work finishes**, enable **push when claude decides**. you can also ask claude to notify you when the tests finish. [1]

both session types offer **accept edits**, **plan** and **auto** when available. only remote control offers **manual** on mobile. you can't select **bypass permissions** in the app. [4]

## why am i missing approval notifications?

**claude code skips phone alerts while you type in the connected terminal.** to test alerts, send the next request from your phone. [1]

- if `/config` says **no mobile registered**, open the claude app once. the warning should clear when remote control reconnects. [1]
- on **iphone**, look under **settings**, **notifications**, **claude**. focus modes and scheduled summaries can delay alerts.
- on **android**, exclude claude from battery optimisation. [1]

## can i run claude code from my phone with my laptop off?

**yes. start a cloud session in the claude app.** remote control pauses with your laptop. you can't move a running terminal conversation into the cloud. [1] [2]

say you wrote a test called `checkout-rounding`. you have ten minutes before your train leaves. if the test only exists on your laptop, a cloud run against github could come back green without ever seeing it. [2]

1. if you're allowed to share this code, commit the test and push the branch. make sure the test appears on github.
2. in a browser, connect github at [claude.ai/code](https://claude.ai/code). for a private repository, give the claude github app access to it. [11]
3. on your phone, tap **code**, pick that repository and branch and send the request below. [4]

find the test named checkout-rounding. stop if it's missing. run just that test and paste the failure here. show me the smallest change you'd make before editing anything.

once the cloud session starts, you can close the laptop. anthropic runs the job on its computers. the work counts towards your plan limits. there's no separate charge for the computer. [2]

see also: [claude code themes](https://dusk.bot/guides/claude-code-themes)

## how do i pick up the cloud session back at my desk?

**run `claude --teleport` from a clean checkout of the same repository.** choose your cloud session from the list. the session's branch must have reached the remote for claude code to check it out. [2]

if you have local changes, commit them first or stash them when prompted. if you see `was not checked out`, stop any commands claude is running in that folder. follow the git instructions in your terminal before editing. [2]

to steer the session from your phone again, type `/remote-control`. you're back to running on your own computer, so keep it awake. [1]

**how the checkout test gets home**

1. **before the train** push the new test to the github branch you'll pick on mobile.
2. **on the train** ask for the exact test failure. review the proposed fix.
3. **back at your desk** after the cloud branch is up, bring the session into your terminal.

you can bring a cloud conversation home. sending a task the other way starts a new cloud conversation. [2]

## why is claude code remote control not working?

**a disconnected phone doesn't tell you whether claude stopped working.** look at the computer running the session. [1]

- **laptop asleep?** wake it and let it reconnect.
- **network down?** an interactive session retries until it connects or reports a failure. the `claude remote-control` server exits after about 10 minutes offline on an awake computer. [1]
- **stopped the server with ctrl+c?** restart `claude remote-control` in the same folder within about 4 hours. recovery assumes you ran a single server there without `--no-create-session-in-dir`. [1]
- **closed an interactive session?** run `claude --continue` in that folder. use `/remote-control` if it doesn't reconnect. [1]

if you can't connect in the first place, run `claude doctor` to find the failed requirement. [1]

| message | what to do |
| --- | --- |
| requires a claude.ai subscription | run `claude auth login` in your shell. if the error names `ANTHROPIC_API_KEY` then unset it and restart claude code |
| requires a full-scope login token | tokens from `claude setup-token` won't work. unset `CLAUDE_CODE_OAUTH_TOKEN` and run `claude auth login` before restarting |
| isn't enabled for this account | after a plan change, run `claude auth logout` then `claude auth login` to refresh access. update claude code if needed |
| only available via api.anthropic.com | amazon bedrock, google cloud, microsoft foundry and proxies can route requests elsewhere. if you can connect directly, unset the variable named in the error and restart |
| disabled by your organization's policy | ask an owner to enable it. on a personal plan, use `/status` to spot an old work login, then sign out and back in |
| couldn't verify eligibility | get back online. see whether a proxy or vpn blocks the connection |
| unexpected server response | exit claude code. run `claude update` and then `claude --continue` in the terminal. type `/remote-control` in the session |

## how do i message claude code from telegram or discord?

**install bun first, then add a channel to claude code on your computer.** channels are in research preview. messages arrive only while that session is open. [3]

1. in telegram, send `/newbot` to botfather. choose a username ending in `bot` and copy the token. [3]
2. install the plugin inside claude code. if the installer asks, run `/reload-plugins` before continuing. [14] `/plugin install telegram@claude-plugins-official`
3. at the claude code prompt, replace `<token>` with the token from botfather. `/telegram:configure <token>`
4. exit claude code. restart it from your terminal with the channel enabled. `claude --channels plugin:telegram@claude-plugins-official`
5. message your bot in telegram. use the code it replies with in the first command. run both in claude code to pair your account and limit access to the allowlist. [3] `/telegram:access pair <code> /telegram:access policy allowlist`

**for discord**, create an application in the discord developer portal. under **bot**, select **reset token**, copy it and enable **message content intent**. use the **oauth2** url generator to invite the bot with the permissions in [anthropic's discord instructions](https://code.claude.com/docs/en/channels). [3]

repeat steps 2 to 5 with `discord` in place of `telegram` in every command. message your discord bot directly to get the code. [3]

the **imessage** plugin needs a mac and access to its messages database. [3]

## when would i use dusk bot instead?

**use dusk bot for a recurring job, like a weekday report on failing tests.** for a command already waiting in your terminal, use anthropic's remote control. [1]

we make dusk bot. you text a named bot that keeps its job, memory and [routines](https://dusk.bot/docs/routines) across chats. [5] choose claude code and sign in to anthropic's official app. anthropic's [terms](https://code.claude.com/docs/en/legal-and-compliance) decide how you can use that sign-in. [7]

get the iphone app from the app store or the android `.apk` from [downloads](https://dusk.bot/download). leave your computer awake with dusk bot running. [6]

[dusk cloud](https://dusk.bot/run-claude-code-24-7) works with your computer off. as of 30 december 2026, plus costs $20 a month for personal use. pro costs $50 a month with a work license. [6] [8] you pay for claude separately. [12]

a new bot starts on **Full access**. before you connect a repository, choose **Ask for approval** to review commands and file changes on your phone. [13] [6]

![The Permissions panel in dusk bot shows Ask for approval under Before it acts and Ask every time for emails, messages and posts.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

to review commands and file changes in dusk bot, choose **Ask for approval**. [13] sending rules don't cover clicks in a browser or actions through a pasted github token.

## questions

### can i start a new claude code session on my computer from my phone?

yes. leave `claude remote-control` running in the project folder or allow new sessions in the desktop app and leave it open. in the claude app, tap **code**, choose your computer under **devices** and pick the folder. [1]

### does claude code remote control work on free or with an api key?

no. you need a claude.ai account on pro, max, ultra, team or enterprise. [1] on 30 december 2026, pro costs $20 a month or $200 a year in the us. [9]

on team and enterprise, an owner has to enable remote control. if your enterprise uses custom roles, yours needs both cloud sessions and claude code remote control permissions. [1]

### can i use claude code on my phone without scanning a qr code?

yes. select the session by name in the claude app's **code** tab or at [claude.ai/code](https://claude.ai/code) in a browser. for a name you'll recognise, type `/remote-control checkout` in your terminal session. look for **checkout** on your phone. [1]

### what leaves my computer when i use remote control?

anthropic stores the session transcript, including messages and tool activity, to sync your devices. claude code still runs on your computer with your local files, tools and mcp servers. it makes encrypted outbound connections only. you don't need to open any ports. [1]

someone with your account could control the session. turn on **require trusted devices** in claude settings to limit access to enrolled devices. on team and enterprise, an owner controls this setting. [1]

## sources

1. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 30 december 2026
2. [claude code docs: cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 30 december 2026
3. [claude code docs: channels](https://code.claude.com/docs/en/channels), checked 30 december 2026
4. [claude code docs: mobile](https://code.claude.com/docs/en/mobile), checked 30 december 2026
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
6. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
7. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 30 december 2026
8. [dusk bot pricing](https://dusk.bot/pricing)
9. [anthropic's claude plans and pricing](https://claude.com/pricing), checked 30 december 2026
10. [claude code docs: permission modes](https://code.claude.com/docs/en/permission-modes), checked 30 december 2026
11. [claude code docs: connect github for cloud sessions](https://code.claude.com/docs/en/web-quickstart), checked 30 december 2026
12. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
13. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
14. [claude code docs on reloading plugins](https://code.claude.com/docs/en/commands), checked 30 december 2026

## read next

- [**which claude scheduled tasks run with your laptop closed?** a local folder can keep a report waiting.](https://dusk.bot/guides/claude-scheduled-tasks)
- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**which ai agent can i text by sms?** plain sms, even on a flip phone.](https://dusk.bot/guides/ai-agent-you-can-text)
- [**what's the best ai for real estate agents?** see who sends the first text.](https://dusk.bot/guides/ai-for-real-estate-agents)
- [**what's the best ai app for android?** what to keep gemini for and what to add.](https://dusk.bot/guides/best-ai-app-for-android)
- [**what's the best ai app for iphone?** which apps work on the iphone you have.](https://dusk.bot/guides/best-ai-app-for-iphone)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
