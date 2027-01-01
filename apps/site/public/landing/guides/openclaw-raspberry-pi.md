---
title: "How to run OpenClaw on a Raspberry Pi 4 or 5"
description: "Pick a Raspberry Pi for OpenClaw, check space for swap, avoid SD card wear and get a reply on your laptop through a private SSH tunnel."
url: https://dusk.bot/guides/openclaw-raspberry-pi
---

# how do i run openclaw on a raspberry pi?

for openclaw, keep your 4 gb raspberry pi 4 or buy a 4 gb pi 5. [1] install 64-bit raspberry pi os lite on a usb ssd to avoid sd card wear. [23]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-raspberry-pi#how-made)

run the gateway on the pi and use a cloud model. [23] add 2 gb of swap on boards with 1 or 2 gb of ram. [23] [24]

## which raspberry pi should i buy for openclaw?

**buy the 4 gb pi 5 for chat.** [23] i'd buy a usb ssd before paying for more ram. [2] consider the 8 gb pi 5 if you plan to run browser or media tools. [1] [3]

openclaw's minimum is 1 gb ram, 1 core, 500 mb free disk and a 64-bit os. [23] it recommends at least 2 gb of ram and ethernet. [23]

| board and ram | storage i'd use | add swap? | what to expect |
| --- | --- | --- | --- |
| pi zero 2 w, 512 mb [1] [2] | skip | skip | too little ram for openclaw |
| pi 3b+, 1 gb [1] [2] | 16 gb or larger sd card | yes | runs slowly |
| pi 4, 1 gb [1] [2] | usb ssd | yes | keep it to basic chat |
| pi 4, 2 gb [1] [2] | usb ssd | yes | works with swap |
| pi 4, 4 gb [1] [2] | 16 gb or larger sd card, or usb ssd | skip for now | good for an always-on gateway |
| pi 5, 4 gb [1] [2] | usb ssd | skip for now | recommended for a new build |
| pi 5, 8 gb [1] [3] | usb ssd | skip for now | extra room for browser or media tools |

## why run the gateway on the pi and the model in the cloud?

**openclaw recommends a cloud model because even small models run slowly on a pi.** [1] the smallest local chat model it recommends needs 8 gib of memory. [25]

- **on the pi**, the [gateway](https://dusk.bot/guides/openclaw-architecture) keeps your chat apps connected. [26] your workspace and saved sessions survive reboots. [1]
- **in the cloud**, the model receives your message and can see earlier replies, file contents and tool results. [4] your provider can [charge for replies and tool calls](https://dusk.bot/ai-plans/openclaw) when you use an api key. [5]

## will a 16 gb sd card wear out?

**a 16 gb card meets the storage recommendation, but it can still wear out.** [1] for a new setup, put the operating system and openclaw on a usb ssd. [2]

by default, openclaw keeps sessions and credentials under `~/.openclaw/` on the pi. [1] if the pi won't boot from the ssd, see **Pi USB boot guide** under **Performance tips** in openclaw's pi guide. [1]

**keeping the operating system on the card?** use the ssd for `OPENCLAW_STATE_DIR` once it mounts at the same path on every boot. openclaw's pi guide skips the mounting steps. [23]

**moving existing chats?** wait for replies to finish, then run `openclaw gateway stop` and `openclaw backup create --verify` on the pi. [6] [27] keep the archive encrypted on another drive because it contains credentials. with the gateway stopped, copy the whole `~/.openclaw/` folder to the ssd as the gateway user. [6]

**for a separate ssd**, replace `$HOME/openclaw-state-copy` below with the full path to your state folder on the ssd. run the edited line now and in each new ssh session on the pi before using openclaw. [20] [6] otherwise, openclaw defaults to `~/.openclaw/` on the card. [1]

```
export OPENCLAW_STATE_DIR="$HOME/openclaw-state-copy"
```

**already installed the service?** the next command reinstalls it and can restart it. [21] run `openclaw gateway install --force` in that terminal so the service uses the new folder. [22]

run `openclaw gateway restart`, then `openclaw doctor` to confirm the terminal and service use the same folder. a mismatch can make your saved chats look empty. [6]

see also: [openclaw home assistant](https://dusk.bot/guides/openclaw-home-assistant)

## how do i set up a raspberry pi without a screen?

**choose Raspberry Pi OS Lite (64-bit) in raspberry pi imager and enable ssh before the first boot.** [1] on a pi 5, use trixie or bookworm. older releases don't work. [7]

1. set the hostname to `gateway-host` and create an account for openclaw with a username and password. set up wi-fi if you're skipping ethernet. [1]
2. select a blank card or usb drive. write the image, connect the drive to the pi and power it on. [1] for the pi 5, raspberry pi recommends a 5 v, 5 a usb-c supply. [7]
3. connect from a terminal on your laptop. replace `user` with your pi username in every ssh command. [1]

```
ssh user@gateway-host
```

on the pi, run `uname -m` and look for `aarch64` in the result. [23] if you're using a 32-bit image, go back to imager and select the 64-bit one. [2]

on a fresh image, update the pi and install the tools below. review both lines first because `-y` accepts package changes without asking. [1]

```
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl build-essential
```

set the pi's time zone for scheduled jobs and reminders. run `timedatectl list-timezones` and replace `America/Chicago` below with your zone. [23]

```
sudo timedatectl set-timezone America/Chicago
```

## when should i add a 2 gb swap file?

**add swap on boards with 2 gb of ram or less.** [24] swap gives linux disk space to use when ram runs short. [1] on the pi, look at the available space on `/` and list active swap devices. [8] [9]

```
df -h /
swapon --show
```

- **already using `/swapfile`?** skip creation. if the list shows only `zram`, that's compressed swap using physical memory. [9]
- **short on space?** leave at least 500 mb free for openclaw after setting aside `2G` for swap. [1] if both won't fit, switch to a larger drive first.
- **planning for updates?** leave more room after installation. openclaw can refuse an update with less than about 1.5 gb free on the installation drive. [28]

skip these commands if `/swapfile` already exists or `/etc/fstab` already lists it. the commands prepare the file for swap and append settings to system files. [1] run them once, one line at a time. stop if any line fails.

```
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf
sudo sysctl -p
```

run `free -h` to see the swap total and `swapon --show` to confirm that `/swapfile` appears. [1] [9] if it's missing, review the first error before repeating any steps.

**still short on memory?** on a headless pi that uses `/boot/config.txt`, set `gpu_mem=16` there to free up memory. [1] if you use none of these services, disable them with `sudo systemctl disable cups bluetooth avahi-daemon`. [1]

**pi running slowly?** run `vcgencmd get_throttled` to look for cpu throttling. expect `0x0`. [23]

see also: [openclaw requirements](https://dusk.bot/guides/openclaw-system-requirements)

## how do i install openclaw and keep it running after logout?

**use the default npm package and install the gateway as a background service.** [10] building from source needs more than 4 gb of memory. [29]

the first command downloads and runs `https://openclaw.ai/install.sh` and skips onboarding. [29]

```
curl -fsSL https://openclaw.ai/install.sh | bash -s -- --no-onboard
node --version
openclaw --version
```

the linux installer adds node 24 lts if needed. [11] for security fixes, look for `v24.24.0` or newer on 24.x, or `v26.15.1` or newer on 26.x. [30] if the last line can't find openclaw, add the line the installer prints to your [shell profile](https://dusk.bot/guides/openclaw-command-not-found). [11]

by default, the agent can run commands on the pi and change or delete files without asking. [31] keep personal files out of the pi account. [3]

keeping the system on the card and state on a separate ssd? set `OPENCLAW_STATE_DIR` as shown above before continuing. [23] run this in the same terminal to start the classic wizard and install the service. [12] [29]

```
openclaw onboard --install-daemon
```

choose **QuickStart (recommended)**, the default on a fresh install. it keeps the gateway on loopback at port `18789` and generates an access token. [12] choose a cloud provider and enter its api key. [1] skip channels and skills until chat works. [2]

the wizard tries to enable lingering so the service survives logout. [13] if closing ssh stops the gateway, reconnect as the same user and enable it once. [23]

```
sudo loginctl enable-linger "$(whoami)"
```

see also: [pi vs claude code](https://dusk.bot/vs/pi-vs-claude-code)

## how do i get a first reply on my laptop?

**use an ssh tunnel to reach the pi, then pair your browser with a one-time link.** [1] on the pi, run `openclaw gateway status` and look for a listener on port `18789` in the output. [14] if the installed service is stopped, run `openclaw gateway start` and wait for it to be ready. [32]

if it still won't start, read the last 100 service log lines and look for setup errors without changing any settings. [1] [33]

```
journalctl --user -u openclaw-gateway.service --no-pager -n 100
openclaw doctor --lint
```

**gateway times out during startup?** run `systemctl --user edit openclaw-gateway.service` on the pi and save these lines to give it 90 seconds. [23]

```
[Service]
TimeoutStartSec=90
```

reload the settings and restart the service. [1]

```
systemctl --user daemon-reload && systemctl --user restart openclaw-gateway.service
```

**on your laptop**, open a fresh terminal and leave this tunnel running. [1]

```
ssh -N -L 127.0.0.1:18789:127.0.0.1:18789 user@gateway-host
```

**back in your ssh session on the pi**, get a one-time link. [15] for a separate ssd, use the session where you set `OPENCLAW_STATE_DIR`. [6] it gives your browser administrator access, so keep the output private. [1] [34]

open the full `browserUrl` from this command in your browser within ten minutes. [1]

```
openclaw dashboard --json --browser-only
```

the plain dashboard address can't pair a new browser. [1] if the link expires, repeat the last command. [15]

choose **Permissions** > **Read only** to block openclaw's shell commands in this chat. [16] ask which month comes after june. a reply of july confirms chat works. [14]

if the message times out, read the chat history before resending. if there's no reply, run `openclaw models status` on the pi and look for a provider error in chat. [14] [35]

## questions

### why is the model picker slow the first time i open it?

run `openclaw status` on the pi to see its memory profile. [17] by default, `auto` selects `lean` below 8 gib of memory and `standard` otherwise. [36] in `lean` mode, the model picker and session history can take longer to open the first time. [17]

### why does a skill report `exec format error`?

the tool that comes with the skill may lack an arm64 build. if `uname -m` returns `aarch64` on the pi, look for a `linux-arm64` or `aarch64` release of that tool. [1] [2]

### how do i tell if openclaw's data drive is filling up?

run `openclaw doctor --lint --all` on the pi. the regular lint run skips the disk test. [37] look for `core/doctor/disk-space` in the findings. it warns below 500 mib free on the state drive and reports an error below 100 mib. [37]

### does the pi send usage data to openclaw?

by default, the openclaw foundation receives daily update requests and can receive installation counts and update results. feature statistics are off. [18] the service keeps approximate location from update requests for three months. [38] set `update.checkOnStart: false` to stop gateway telemetry. this also stops automatic update checks and installs. [19]

## sources

1. [openclaw on raspberry pi hardware, swap and setup](https://docs.openclaw.ai/install/raspberry-pi), checked 29 december 2026
2. [openclaw on starting small and choosing storage for a pi](https://docs.openclaw.ai/help/faq-first-run/quick-start), checked 29 december 2026
3. [openclaw on dedicated hosts and memory for browser and media tools](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 29 december 2026
4. [what openclaw sends to the model](https://docs.openclaw.ai/concepts/context), checked 29 december 2026
5. [openclaw on api charges for chat and tools](https://docs.openclaw.ai/reference/api-usage-costs), checked 29 december 2026
6. [openclaw on moving state and finding missing sessions](https://docs.openclaw.ai/install/migrating), checked 29 december 2026
7. [raspberry pi 5 operating systems, memory and power supplies](https://www.raspberrypi.com/products/raspberry-pi-5/), checked 29 december 2026
8. [linux disk space command in the hermes quick commands example](https://hermesagent.com/docs/user-guide/configuration), checked 29 december 2026
9. [openclaw on linux swap devices and compressed memory](https://docs.openclaw.ai/install/jetson), checked 29 december 2026
10. [openclaw package installation and background services](https://docs.openclaw.ai/install), checked 29 december 2026
11. [openclaw installer on linux and node.js selection](https://docs.openclaw.ai/install/installer), checked 29 december 2026
12. [openclaw classic setup and gateway defaults](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
13. [openclaw on linux services and staying online after logout](https://docs.openclaw.ai/start/wizard-cli-reference), checked 29 december 2026
14. [openclaw on gateway status and testing a first reply](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
15. [openclaw on browser pairing from a computer without a screen](https://docs.openclaw.ai/cli/dashboard), checked 29 december 2026
16. [openclaw chat permissions and their limits](https://docs.openclaw.ai/gateway/permission-modes), checked 29 december 2026
17. [openclaw gateway memory profiles and first use delays](https://docs.openclaw.ai/gateway/config-gateway), checked 29 december 2026
18. [what the openclaw foundation receives by default](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 29 december 2026
19. [openclaw update reports, location records and how to opt out](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
20. [openclaw on setting the state directory in a shell](https://docs.openclaw.ai/cli/sessions), checked 29 december 2026
21. [openclaw on reinstalling a gateway service and changing its environment](https://docs.openclaw.ai/cli/gateway/service), checked 29 december 2026
22. [openclaw on matching the terminal and gateway service settings](https://docs.openclaw.ai/help/faq/gateway-ports-and-remote-mode), checked 29 december 2026
23. [openclaw: raspberry pi](https://docs.openclaw.ai/install/raspberry-pi.md), checked 28 december 2026
24. [openclaw: raspberry pi setup tips](https://docs.openclaw.ai/help/faq-first-run/quick-start.md), checked 29 december 2026
25. [openclaw: local models](https://docs.openclaw.ai/gateway/local-models.md), checked 29 december 2026
26. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
27. [openclaw: verified backup](https://docs.openclaw.ai/cli/backup.md), checked 29 december 2026
28. [openclaw: updating](https://docs.openclaw.ai/install/updating.md), checked 29 december 2026
29. [openclaw: install](https://docs.openclaw.ai/install.md), checked 28 december 2026
30. [openclaw: recommended node security updates](https://docs.openclaw.ai/install/node-compatibility.md), checked 29 december 2026
31. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
32. [openclaw: cli reference](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
33. [openclaw: read-only diagnosis](https://docs.openclaw.ai/cli/doctor.md), checked 29 december 2026
34. [openclaw: browser pairing from a server](https://docs.openclaw.ai/cli/dashboard.md), checked 29 december 2026
35. [openclaw: cli reference](https://docs.openclaw.ai/cli/models.md), checked 28 december 2026
36. [openclaw: gateway resource profiles](https://docs.openclaw.ai/gateway/config-gateway.md), checked 29 december 2026
37. [openclaw: doctor lint checks](https://docs.openclaw.ai/cli/doctor/lint.md), checked 29 december 2026
38. [openclaw: update check location and retention](https://docs.openclaw.ai/gateway/telemetry.md), checked 29 december 2026

## read next

- [**how do i restart openclaw?** let the reply finish first.](https://dusk.bot/guides/restart-openclaw)
- [**do you need a mac mini for openclaw?** a sleeping mac can miss a job.](https://dusk.bot/guides/openclaw-mac-mini)
- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
