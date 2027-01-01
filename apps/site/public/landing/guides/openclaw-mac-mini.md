---
title: "Do you need a Mac mini for OpenClaw? Hardware and costs"
description: "OpenClaw needs a Mac for iMessage and Mac-only tools. Compare a mini with a small server and see which sleep and login settings keep the gateway running."
url: https://dusk.bot/guides/openclaw-mac-mini
---

# do you need a mac mini for openclaw?

no, you don't need a mac mini for openclaw, an ai assistant you can run yourself.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-mac-mini#how-made)

openclaw only needs a mac for imessage or a tool that runs on macos alone, like its apple notes skill. [1] [2] start with your laptop. for telegram replies while your laptop sleeps, a small server or a raspberry pi will do. [1] [4]

## where should i run openclaw?

use a computer that stays awake when you need openclaw. openclaw's gateway keeps your chats connected and runs your scheduled jobs. [4] [5]

| what you need | where to run openclaw | what to know |
| --- | --- | --- |
| help while you work [1] | your laptop running macos, linux or windows | the gateway goes offline when the laptop sleeps |
| overnight chats and scheduled jobs [1] [5] | a home server or a rented linux server | openclaw recommends 1 to 2 vcpu and 2 gb ram or more for a rented virtual server |
| imessage [1] [3] | the mac you use for messages, or a server | the server still needs a connection to a mac signed in to messages |
| apple notes or reminders [2] [16] | a mac, or a linux server with a paired mac | the mac needs the tool installed and permission to run it |
| a mini that works overnight [6] [7] | the mini, with automatic sleep off and the gateway running in the background | the screen can go dark. after a restart, sign in again to start the gateway |
| the lower two-year cost | rent if the server bill is less than the mini's drop in value plus power | in our example, the mini costs $275.04 over two years |

see also: [openclaw on mac](https://dusk.bot/guides/openclaw-macos-app)

## when is a mac mini worth buying for openclaw?

a mini makes sense if openclaw needs to send imessages while your only mac is asleep or in your bag. if you already have a mac that stays online, even a gateway on another computer can use it. [1]

- **imessage.** openclaw's official plugin runs on the gateway. the `imsg` tool runs on the mac where you signed in to messages. if those are different computers, a script on the server calls `imsg` over ssh, a secure remote connection. [3]
- **mac-only tools.** for apple notes or reminders, you can pair a mac with a linux gateway. openclaw calls the paired mac a node. pairing can let the assistant run commands on that mac. set **node run commands** to **always ask** to review each request. [2] [16]

## is a mac mini cheaper than a small server?

a spare mac mini can be cheaper if you'd keep it anyway. count only the extra electricity openclaw uses. if you're buying a mini for openclaw, include the difference between what you pay and what you expect to get back at resale.

apple lists 4 watts at idle for the current m6 mac mini with 16 gb of memory and a 256 gb drive. [8] that's with only finder open. for a working mini, use your own average power draw.

our two-year example uses these assumptions.

- a $240 drop in the mini's value, which is our guess. new minis start at $899 in the us, so put in your own figure [19]
- an average draw of 10 watts over 730 days
- electricity at 20 cents per kilowatt-hour

```
730 days × 24 hours = 17,520 hours
10 watts ÷ 1,000 = 0.01 kilowatts
0.01 kilowatts × 17,520 hours = 175.2 kwh
175.2 kwh × $0.20 = $35.04 for power
$240 + $35.04 = $275.04 to own and run the mini
monthly cost of the mini = $275.04 ÷ 24 = $11.46
```

renting costs less if the small server's full bill for those two years falls below $275.04. include any renewal when you [compare hosting offers](https://dusk.bot/alternatives/openclaw-hosting). leave out model charges if your usage and provider stay the same. [15]

to count the time you spend on upkeep, put your numbers in the [always-on cost calculator](https://dusk.bot/tools/always-on-cost).

see also: [openclaw review](https://dusk.bot/guides/openclaw-review)

## how much memory does openclaw need?

a virtual private server (vps) running the openclaw gateway with a hosted model needs 1 vcpu, 1 gb ram and about 500 mb disk at minimum. [1] give the server more room for browser automation, media tools or several chat apps. [1]

on a small server, use openclaw's prebuilt package. building from source needs more than 4 gb of memory. [20]

if you want the mac mini to run the ai too, [choose the model](https://dusk.bot/guides/best-model-for-openclaw) before buying memory. a model can fit on disk and still be too big to run. openclaw lists about 5.7 gb for the `Qwen3.5 9B Q4_K_M` download and a minimum of 16 gib of memory to run it. [14]

## how do i keep openclaw running overnight on a mac mini?

keep the mini awake and stay signed in. you can still let the display turn off. [6] [7]

- **sleep.** in **system settings → energy**, turn on “prevent automatic sleeping when the display is off”. **wake for network access** helps other devices reach shared resources. a scheduled job needs the gateway running when the job is due. [6] [5]
- **quitting the app.** on a fresh install, quitting the openclaw mac app stops its gateway. in the dashboard's device settings, turn on the option to keep openclaw running after you quit. this option appears for gateways the app manages. [9]
- **login.** lock the screen when you leave. logging out ends the session that runs openclaw's background service, called a launchagent. if openclaw stops after a period of inactivity, look for automatic logout under **system settings → privacy & security → advanced**. [7] [10]

the gateway needs you signed in. [7] a locked screen interrupts tasks that need the mouse or keyboard. sign back in and restart any interrupted desktop task. openclaw's **keep computer awake** setting works only while the mac is connected and hosting the gateway. your screen lock settings still apply. [12]

## will openclaw come back after a power cut?

the standard openclaw service starts again once you log in to the mac account that runs it. [7] in **system settings → energy**, choose **after power failure** under the startup options if available. that gets the mini as far as the login screen. [6]

anyone who restarts a mac with automatic login can get into that account. leave automatic login off under **system settings → users & groups**. if you use filevault, keep it on. macos then requires a manual login. [11]

if nobody will be there to sign in, a linux server is a better home for scheduled jobs. openclaw's linux setup can keep the gateway running after you log out. [7]

after signing in on the mini, open a new terminal to see whether the gateway came back. this command is from the docs, read 28 december 2026. [13]

```
openclaw gateway status
```

look for `Runtime: running` and a successful connection. [13] then let the display go dark and send a message from your phone through a chat app you've connected.

## questions

### can i run openclaw on an older mac mini?

yes. the openclaw mac app requires macos 26.2 or later as of release 2026.10.10. [17] the 2020 m1 mac mini meets that requirement, while the 2018 intel mini stops at macos sequoia. [18] on the intel mini, use the command-line gateway with a supported version of node on macos 13.5 or later. [17]

### does openclaw need a dedicated computer?

no. openclaw recommends a separate machine to keep personal files and accounts out of reach. [1] a spare mini offers little separation if you sync all your personal files to it. decide [what openclaw can access](https://dusk.bot/guides/is-openclaw-safe) before connecting your accounts.

### do i still need bluebubbles for imessage?

no. openclaw removed bluebubbles support. the official imessage plugin handles ordinary texts with the required mac permissions. keep system integrity protection on. features such as tapbacks and editing a sent message require turning off that macos safeguard. [3]

## sources

1. [openclaw on mac minis, hosting and server requirements](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting.md), checked 28 december 2026
2. [openclaw on using mac-only skills from linux](https://docs.openclaw.ai/help/faq/skills-and-automation), checked 28 december 2026
3. [openclaw on imessage and the removal of bluebubbles](https://docs.openclaw.ai/announcements/bluebubbles-imessage.md), checked 28 december 2026
4. [how the openclaw gateway connects chat apps](https://docs.openclaw.ai/concepts/architecture), checked 28 december 2026
5. [how openclaw runs scheduled jobs](https://docs.openclaw.ai/automation/cron-jobs/how-it-works), checked 28 december 2026
6. [apple on sleep, network wake and restarting after a power failure](https://support.apple.com/guide/mac-help/change-energy-settings-mchlp1168/mac), checked 28 december 2026
7. [openclaw on background services and login requirements](https://docs.openclaw.ai/start/wizard-cli-reference), checked 28 december 2026
8. [apple's power figures for each mac mini](https://support.apple.com/en-us/103253), checked 28 december 2026
9. [openclaw's built-in mac gateway and background setting](https://docs.openclaw.ai/platforms/mac/bundled-gateway), checked 28 december 2026
10. [apple on logging out after inactivity](https://support.apple.com/guide/mac-help/set-your-mac-to-log-out-when-not-in-use-mchlp2443/mac), checked 28 december 2026
11. [apple on automatic login and filevault](https://support.apple.com/en-us/102316), checked 28 december 2026
12. [openclaw on locked desktops and keeping a mac awake](https://docs.openclaw.ai/platforms/mac/permissions), checked 28 december 2026
13. [openclaw gateway status and connection checks](https://docs.openclaw.ai/gateway), checked 28 december 2026
14. [openclaw's local model downloads and memory requirements](https://docs.openclaw.ai/plugins/llama-cpp), checked 28 december 2026
15. [openclaw on model usage charges](https://docs.openclaw.ai/reference/api-usage-costs), checked 28 december 2026
16. [openclaw on running skills on a connected mac](https://docs.openclaw.ai/tools/skills), checked 28 december 2026
17. [openclaw mac app and command-line requirements](https://docs.openclaw.ai/platforms/macos), checked 28 december 2026
18. [apple's list of mac mini models and compatible systems](https://support.apple.com/en-us/102852), checked 28 december 2026
19. [apple's us store page for the mac mini](https://www.apple.com/shop/buy-mac/mac-mini), checked 28 december 2026
20. [openclaw: install](https://docs.openclaw.ai/install.md), checked 28 december 2026

## read next

- [**how much ram and disk space does openclaw need?** with a cloud model, 1 gb of ram can work.](https://dusk.bot/guides/openclaw-system-requirements)
- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
