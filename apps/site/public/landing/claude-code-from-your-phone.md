---
title: "Claude Code remote control: use it from your phone"
description: "Turn on Claude Code Remote Control in one command, connect your phone, and fix it when it doesn't work. Plus cloud sessions, Telegram and a bot you text."
url: https://dusk.bot/claude-code-from-your-phone
---

# claude code remote control: how to use claude code from your phone

run `claude remote-control` in your project folder, press space for the qr code and scan it with your phone.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/claude-code-from-your-phone#how-made)

it opens in the claude app and drives the session on your computer. you need a paid claude plan, and the computer has to stay on. if you want the laptop shut, start a cloud session from the app's code tab instead.

## which way do you need?

| you want to | use | computer must stay on? |
| --- | --- | --- |
| carry on a session that's on your computer [1] | remote control | yes |
| start coding work with the laptop shut [2] | a cloud session, from the claude app's code tab | no |
| message claude code from telegram, discord or imessage [3] | channels, a research preview | yes, with the session open |
| text a bot that keeps a job and a memory [5] [6] | dusk bot, running claude code as one of its ais | yes, unless it lives on dusk cloud |

see also: [claude code in chat apps](https://dusk.bot/guides/claude-code-telegram-discord-slack)

## turn on remote control

1. update claude code, then run `claude` and sign in with `/login` if you haven't. it has to be your claude.ai account, not an api key. [1]
2. go to your project folder and run `claude remote-control`. the short form is `claude rc`.
3. answer `y` when it asks to enable remote control. it asks once.
4. press the spacebar to show the qr code, and scan it with your phone. [1]
5. no claude app yet? type `/mobile` in claude code for a code that opens the right app store. [4]

already in the middle of something? type `/remote-control` in that session and it carries on with its history. the same command works in vs code and in the desktop app's code tab, though vs code shows no qr code. [1]

to have it on every time, run `/config` and set **enable remote control for all sessions** to on. [1]

## what it is, and what it isn't

remote control is a window onto claude code on your own machine. your files, tools and mcp servers stay where they are, and the phone sends messages to them. your computer makes outbound connections only, so there are no ports to open. [1]

two things people miss:

- while it's connected, the transcript is stored on anthropic's servers so your devices stay in sync. [1]
- if the laptop sleeps, the work pauses. it reconnects by itself when the machine wakes. [1]

it's included in pro, max, ultra, team and enterprise. on team and enterprise an owner has to turn it on first. [1]

## approve things and get notified on your phone

install the claude app, sign in with the same account, and allow notifications. then run `/config` in the terminal and turn on **push when actions required** for permission prompts and questions. **push when claude decides** covers finished work. [1]

you can also just ask: "notify me when the tests finish".

from the app you can pick manual, accept edits, plan or auto. bypass permissions can't be chosen from the phone. [4]

## remote control not working? match the message

| what you see | what to do |
| --- | --- |
| requires a claude.ai subscription | run `claude auth login`. if the message names `ANTHROPIC_API_KEY`, remove that variable and restart |
| requires a full-scope login token | you're on a `setup-token` login. remove `CLAUDE_CODE_OAUTH_TOKEN`, then `claude auth login` |
| isn't enabled for this account | run `claude auth logout`, then `claude auth login`, and update. common after changing plan |
| only available via api.anthropic.com | you're on bedrock, google cloud, foundry or a proxy. unset what the message names |
| disabled by your organization's policy | an owner must switch it on. on a personal plan, you're still signed in to an old work account: log out and in |
| couldn't verify eligibility | you're offline, or a proxy or vpn is in the way |
| unexpected server response | run `claude update`, then `claude --continue` and `/remote-control` |
| remote control disconnected | look at the computer. asleep: wake it. closed: start it again |

all of these come from anthropic's own page, which has a longer list. [1] `claude doctor` tells you which test failed.

**phone says no mobile registered?** open the claude app once so it can refresh. on android, take the claude app off battery optimisation. on iphone, look at focus modes. [1]

**closed the terminal by accident?** run `claude remote-control` again in the same folder within about four hours and the sessions come back. [1]

see also: [claude scheduled tasks](https://dusk.bot/guides/claude-scheduled-tasks)

## laptop shut: use a cloud session

open the claude app, tap **code**, pick a github repository and a branch, and describe the task. it runs on anthropic's computers and keeps going when you close everything. [2] [4]

it counts toward your plan's limits, and the cloud machine itself costs nothing extra. the catch is that it works on a fresh copy from github. it can't see files that only exist on your laptop. [2]

## from telegram, discord or imessage

claude code has **channels**, still a research preview. for telegram: make a bot with botfather, install the official plugin, give it the token, and restart with the channel on. [3]

```
/plugin install telegram@claude-plugins-official
/telegram:configure <token>
claude --channels plugin:telegram@claude-plugins-official
```

message your bot, then type the pairing code it sends back. set the policy to allowlist so only you can use it. messages arrive only while that session is open. [3]

## where dusk bot fits

remote control is the better pick for one coding session you've already started. it's made by anthropic and there's nothing else to install.

dusk bot is for ongoing work. you text a named bot that keeps its job, its memory and its routines. it runs anthropic's own claude code app, unmodified, where the bot lives, and you sign in to it yourself. [5] anthropic's page sets conditions for that kind of setup, so read its current terms. [7]

there's an iphone app in the app store and an android .apk on [the download page](https://dusk.bot/download). paired with your computer, it needs that computer awake. on [dusk cloud](https://dusk.bot/run-claude-code-24-7), from $20 a month, it doesn't. [6] [8]

## questions

### can i use claude code on my phone?

yes. the claude app for iphone and android has a code tab. it can start cloud sessions, or control claude code on your computer through remote control. both need a paid claude plan. [1] [4]

### does remote control work with an api key?

no. it needs a claude.ai sign-in on pro, max, ultra, team or enterprise. [1]

### does remote control keep working when my laptop sleeps?

no. the session pauses and reconnects when the computer wakes. for work that carries on with the lid shut, use a cloud session. [1] [2]

### can i start a new session from my phone?

yes, if `claude remote-control` is running in a folder on your computer, or the desktop app allows it. open the code tab, tap your computer under devices and choose the folder. [1]

### is remote control safe?

your computer opens no ports, and traffic goes through anthropic over an encrypted connection. anyone who gets into your claude account could steer the session, so turn on **require trusted devices** in your claude settings. [1]

## sources

1. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
2. [claude code docs: cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
3. [claude code docs: channels](https://code.claude.com/docs/en/channels), checked 28 december 2026
4. [claude code docs: mobile](https://code.claude.com/docs/en/mobile), checked 28 december 2026
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
6. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
7. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
8. [dusk bot pricing](https://dusk.bot/pricing)

## read next

- [**where do ai agents run when your laptop is closed?** four places a bot can live, and what each costs.](https://dusk.bot/agents-when-laptop-closed)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**claude code for marketing that gets past the blank brief** catch the promise your brief never made.](https://dusk.bot/guides/claude-code-for-marketing)
- [**claude code for non-developers: start with one folder** start with a result you can inspect.](https://dusk.bot/guides/claude-code-for-non-developers)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**ai assistants you text: choose the channel and the computer** pick the channel, then the computer.](https://dusk.bot/alternatives/ai-assistant-you-text)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
