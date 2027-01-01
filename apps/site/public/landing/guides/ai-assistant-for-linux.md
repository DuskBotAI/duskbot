---
title: "Choosing an AI assistant for Linux by package and session"
description: "Compare Linux AI assistants by package and processor. See which have a .deb, .rpm or Flatpak, which can control a Wayland desktop and when you need root."
url: https://dusk.bot/guides/ai-assistant-for-linux
---

# what's the best ai assistant for linux?

try goose first. it costs $0, comes as a .deb, .rpm or flatpak, and runs local models on x86_64 and arm64. set it to ask before it changes files.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/ai-assistant-for-linux#how-made)

claude code and codex cli suit the terminal, from $20 a month. chatgpt and claude both have early desktop apps, but neither can control your linux screen yet. hermes agent can, on x11 and wayland. openclaw is the one to message from a chat app.

## which linux ai assistants come as a .deb, .rpm or flatpak?

goose offers all three packages for x86_64 and arm64. [1] “unconfirmed” means the linked sources don't say.

we compared the sources below on 28 december 2026. we chose by published prices, features and limits, and did not run them side by side. we make dusk bot.

| assistant | linux install | arm64? | desktop session | root and other requirements |
| --- | --- | --- | --- | --- |
| goose [1] [2] [3] | desktop via .deb, .rpm or flatpak. terminal via install script | yes | wayland unconfirmed | sudo for .deb and .rpm |
| claude code [6] | apt, dnf or apk (admin rights), or shell installer | yes | terminal | 4 gb ram minimum, internet and an eligible account or api provider |
| codex cli [7] [8] | .tar.gz | yes | terminal | bubblewrap recommended. the fallback needs unprivileged user namespaces |
| chatgpt desktop (preview) [9] | ubuntu or debian .deb, fedora .rpm, arch script | yes | uses xwayland when available. native wayland is experimental | sudo to install |
| claude desktop (beta) [10] | .deb via apt on ubuntu 22.04+ or debian 12+ | yes | quick entry needs the GlobalShortcuts portal on native wayland | sudo to install. launch as a regular user |
| hermes agent [11] [12] [13] | install.sh | yes | x11 or wayland. opt in for native wayland | enable computer use and at-spi. wayland capture needs xwayland |
| newelle [16] [17] [33] [34] | flatpak from flathub | yes | wayland with x11 fallback | needs permission outside its own folder |
| openclaw desktop companion [18] | .deb, AppImage | no, amd64 only | global shortcuts on x11. tray on wayland. gnome needs an appindicator extension | sudo for .deb. AppImage won't run on rhel 9 or rocky 9 |
| red hat command line assistant [22] [35] [36] [37] | .rpm via dnf | yes | terminal | registered rhel 9.6+ or 10 with a subscription. sudo to install |
| warp [23] [24] | .deb, .rpm or arch .pkg.tar.zst with sudo. AppImage without sudo | yes | no global hotkey on native wayland | glibc 2.31+ and either OpenGL ES 3.0+ or Vulkan |
| dusk bot [26] [27] [28] | .deb or AppImage for ubuntu 24.04 on x64 (beta) | server install only. the desktop app is x64 | control of your own screen needs xorg (beta) | root or sudo for server setup |

## how do i check my processor and desktop session?

run these commands on your linux desktop. [9] [29]

```
uname -m
echo $XDG_SESSION_TYPE
```

for `x86_64`, choose x64 or amd64. for `aarch64` or `arm64`, choose arm64. [9]

the second line shows `x11` (xorg) or `wayland`. xwayland lets x11 apps run on wayland. [29]

on ubuntu 24.04 with `aarch64` and `wayland`, choose chatgpt's arm64 .deb. it uses xwayland when available. native wayland support is experimental. [9]

## how do i make goose ask before changing files?

goose can edit or delete files without asking by default. in goose desktop, open **Settings**, then **Chat**. set **Default Mode** to **Manual Approval** and start a new session. [4]

goose only asks when the model thinks a tool can write. it can miss an edit. [4] start with a copy of the folder.

## is there a chatgpt or claude app for linux?

both offer desktop chat. neither can control your linux screen. [9] [10]

choose **claude desktop** (beta) on debian 12+ or ubuntu 22.04+. [10] the $0 plan limits how much you can chat. [40]

claude desktop requires you to be at least 18 and in a supported country or region. [44]

**chatgpt** (preview) supports debian 13, ubuntu 24.04 and 26.04, fedora 43 and 44, and fully updated arch. the arch installer asks you to approve a full system upgrade. [9]

openai is rolling out limited codex access on the $0 plan in the desktop app. [30]

## which ai agent can control my desktop on wayland?

hermes agent needs xwayland for screenshots even in native wayland mode. for [clicks and typing](https://dusk.bot/guides/best-computer-use-agent) on x11 or wayland, enable **Computer Use**. turn on at-spi, your desktop's accessibility service, and give hermes access to the display. [13]

blank screenshot? run this in the same session. [13]

```
hermes computer-use doctor
```

nous portal's $0 plan covers only its no-cost models and excludes cloud hosting. you can buy credits without subscribing. [15] leave command approvals on. yolo skips them. [14]

## what's the best ai assistant for the linux terminal?

choose claude code if you prefer apt, dnf or apk. on alpine, use 3.19 or later. the $0 claude plan excludes claude code. [6]

if you enable paid credits, claude code can keep running after you reach your pro plan limits and cost extra. [45]

for an [open source](https://dusk.bot/guides/open-source-ai-assistant) terminal tool, pick **codex cli**. sign in with an eligible chatgpt plan or use an api key. [7] [30]

after you reach the included codex limit on plus, eligible requests can automatically spend credits you bought separately. [30]

install bubblewrap for reliable sandboxing. without it, codex can use a bundled helper if linux allows unprivileged user namespaces. ubuntu 24.04 may need an extra apparmor profile. [8]

for troubleshooting **rhel 9.6+ or 10**, use red hat's command line assistant. register your system with a subscription first. [22] [35] [36] [37]

want ai built into the terminal? **warp** charges as you go on its $0 plan. check your account for included usage. [25] individuals and organisations with up to 10 employees can use personal api keys for local runs. [38]

see also: [best free ai agent](https://dusk.bot/guides/best-free-ai-agent), [best private ai](https://dusk.bot/guides/best-private-ai)

## can i run an ai agent on an ubuntu server?

openclaw runs on a server you manage. [20] for a private desktop, dusk bot needs ubuntu 22.04 or 24.04, root or sudo and at least 2 gb of memory. [27] [28]

with dusk bot, chats and files live on your server. prompts go straight to your ai provider, under its training policy. [42]

dusk bot costs $0 for personal use. work requires a [$12 monthly licence](https://dusk.bot/pricing). you [maintain the server](https://dusk.bot/guides/self-hosted-ai-agent) and bring your own ai. [31] [32]

both the ubuntu 24.04 app and screen control are in beta. controlling your screen requires xorg. [26] [27]

new bots and chats start on **Full access**. through connected apps, emails wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. a bot can still click send on screen, or act through an app token you pasted, without asking. choose **Ask for approval** for commands and file changes. [27]

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

computer settings show the current machine and the option to add a cloud or server.

## which linux ai assistant works offline?

goose loads supported local models without ollama. the app costs $0 under apache 2.0. hosted models can cost extra. [2] [3] [5]

for a gnome flatpak, pick **newelle**. it downloads models and runs them with llama.cpp or ollama. [16] [17] the flathub version starts with access to its own folder. wider permissions can expose your files and terminal. [17]

## questions

### can i run an ai assistant on a raspberry pi?

yes. openclaw recommends a raspberry pi 5 for its gateway. install raspberry pi os lite (64-bit). [39] the desktop companion needs amd64. [18]

### should i run a linux ai agent as root?

no. goose uses sudo to install a .deb or .rpm. [2] run apps as yourself. if claude desktop won't launch as root, switch accounts and keep the sandbox on. [10]

### why did my ai assistant's keyboard shortcut stop working on wayland?

warp disables its global hotkey on native wayland. [24] openclaw's global shortcuts need x11. on wayland, open quick chat from the tray. gnome's tray needs an appindicator extension. [18]

### can i message a linux ai agent from whatsapp?

yes. openclaw works with whatsapp, slack and telegram. [19] run it for $0 on your computer with a local model. rented servers and paid models cost extra. [20]

for desktop control, enable openclaw's experimental plugin in the session you want to control. it needs glibc on x64 or arm64. [21]

with nobody on openclaw's whatsapp list, the linked number and anyone already paired can use the bot. new senders need your approval. [43]

once you approve desktop control, openclaw can click buttons like send or delete without asking again. [41]

## sources

1. [goose release files for linux](https://api.github.com/repos/aaif-goose/goose/releases/latest), checked 28 december 2026
2. [goose desktop and command-line installation](https://raw.githubusercontent.com/aaif-goose/goose/main/documentation/docs/getting-started/installation.md), checked 28 december 2026
3. [running local models inside goose](https://raw.githubusercontent.com/aaif-goose/goose/main/README.md), checked 28 december 2026
4. [goose permission modes and session defaults](https://goose-docs.ai/docs/guides/managing-tools/goose-permissions), checked 28 december 2026
5. [goose licence](https://raw.githubusercontent.com/aaif-goose/goose/main/LICENSE), checked 28 december 2026
6. [claude code installation, memory and account requirements](https://code.claude.com/docs/en/setup), checked 28 december 2026
7. [codex cli downloads and licence](https://raw.githubusercontent.com/openai/codex/main/README.md), checked 28 december 2026
8. [openai on the codex sandbox in linux](https://learn.chatgpt.com/docs/sandboxing), checked 28 december 2026
9. [chatgpt for linux, processor names and wayland support](https://learn.chatgpt.com/codex/linux/linux-app), checked 28 december 2026
10. [claude desktop on linux and its current limits](https://code.claude.com/docs/en/desktop-linux), checked 28 december 2026
11. [hermes agent installation on linux](https://hermes-agent.nousresearch.com/docs/getting-started/installation), checked 28 december 2026
12. [hermes agent supported platforms](https://hermes-agent.nousresearch.com/docs/getting-started/platform-support), checked 28 december 2026
13. [hermes agent desktop control and screen capture](https://hermes-agent.nousresearch.com/docs/user-guide/features/computer-use), checked 28 december 2026
14. [hermes agent command approvals](https://hermes-agent.nousresearch.com/docs/user-guide/security), checked 28 december 2026
15. [hermes agent and nous portal prices](https://hermesagent.com/), checked 28 december 2026
16. [newelle flatpak installation](https://newelle.qsk.me/), checked 28 december 2026
17. [newelle local models and flatpak permissions](https://raw.githubusercontent.com/qwersyk/Newelle/master/README.md), checked 28 december 2026
18. [openclaw linux companion packages and shortcuts](https://docs.openclaw.ai/platforms/linux), checked 28 december 2026
19. [chat apps that work with openclaw](https://raw.githubusercontent.com/openclaw/openclaw/main/README.md), checked 28 december 2026
20. [openclaw model and server costs](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
21. [openclaw's experimental desktop control plugin](https://docs.openclaw.ai/nodes/computer-use), checked 28 december 2026
22. [red hat command line assistant for registered rhel systems](https://raw.githubusercontent.com/rhel-lightspeed/command-line-assistant/main/README.md), checked 28 december 2026
23. [warp packages and linux system requirements](https://docs.warp.dev/getting-started/quickstart/installation-and-setup), checked 28 december 2026
24. [warp on native wayland](https://docs.warp.dev/terminal/more-features/linux/), checked 28 december 2026
25. [warp plans and model usage](https://docs.warp.dev/support-and-community/plans-and-billing/plans-pricing-refunds), checked 28 december 2026
26. [dusk bot desktop requirements and packages](https://dusk.bot/docs/getting-started)
27. [dusk bot on your screen or a separate desktop](https://dusk.bot/docs/computer)
28. [dusk bot server setup and requirements](https://dusk.bot/docs/your-own-server)
29. [red hat on identifying an xorg or wayland session](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/8/html/using_the_desktop_environment_in_rhel_8/transitioning-from-xorg-to-wayland-in-rhel_using-the-desktop-environment-in-rhel-8), checked 28 december 2026
30. [openai on codex access by chatgpt plan](https://developers.openai.com/codex/pricing), checked 28 december 2026
31. [dusk bot licence and model options on your own server](https://dusk.bot/docs/faq)
32. [who looks after the computer running dusk bot](https://dusk.bot/docs/dusk-cloud)
33. [newelle on flathub](https://flathub.org/en/apps/io.github.qwersyk.Newelle), checked 28 december 2026
34. [newelle's flatpak manifest](https://raw.githubusercontent.com/flathub/io.github.qwersyk.Newelle/master/io.github.qwersyk.Newelle.json), checked 28 december 2026
35. [rhel 9 package history](https://docs.redhat.com/de/documentation/red_hat_enterprise_linux/9/epub/considerations_in_adopting_rhel_9/assembly_command-line-assistant_considerations-in-adopting-rhel-9), checked 28 december 2026
36. [rhel 9 assistant requirements](https://docs.redhat.com/fr/documentation/red_hat_enterprise_linux/9/html/interacting_with_the_command-line_assistant_powered_by_rhel_lightspeed/installing-and-configuring-the-command-line-assistant-powered-by-rhel-lightspeed_using-command-line-assistant-to-manage-rhel-systems), checked 28 december 2026
37. [rhel 10 assistant requirements](https://docs.redhat.com/de/documentation/red_hat_enterprise_linux/10/html/interacting_with_the_command-line_assistant/installing-command-line-assistant-powered-by-rhel-lightspeed), checked 28 december 2026
38. [warp personal api keys](https://docs.warp.dev/agents/inference/bring-your-own-api-key/), checked 28 december 2026
39. [openclaw on raspberry pi](https://docs.openclaw.ai/install/raspberry-pi#hardware-compatibility), checked 28 december 2026
40. [claude plans and prices](https://claude.com/pricing), checked 28 december 2026
41. [openclaw: what it can do without asking](https://docs.openclaw.ai/nodes/computer-use#authorization), checked 28 december 2026
42. [dusk bot: data and privacy](https://dusk.bot/docs/privacy-and-data)
43. [openclaw: who can message it](https://docs.openclaw.ai/channels/whatsapp#access-control-and-activation), checked 28 december 2026
44. [claude desktop: who can use it](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 28 december 2026
45. [claude code: charges and limits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 28 december 2026

## read next

- [**is it safe to let ai control your computer?** a signed-in browser can still send mail.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**what's the best ai assistant for my mac?** match your chip and macos version first.](https://dusk.bot/guides/ai-assistant-for-mac)
- [**what's the best ai assistant for windows?** which apps do the clicking for you.](https://dusk.bot/guides/ai-assistant-for-windows)
- [**which telegram ai bot should i use?** who reads the message and who pays for the ai.](https://dusk.bot/guides/telegram-ai-agent)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**what is a personal ai agent, and which app should i use?** what runs before you open your laptop.](https://dusk.bot/personal-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
