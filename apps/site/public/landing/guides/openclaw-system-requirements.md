---
title: "OpenClaw system requirements for a VPS, Pi or local model"
description: "Compare OpenClaw’s minimum and recommended specs for a server, Raspberry Pi, source build or local model. See which memory limit you’re hitting."
url: https://dusk.bot/guides/openclaw-system-requirements
---

# how much ram and disk space does openclaw need?

with a cloud model, openclaw's gateway needs at least 1 vcpu, 1 gb of ram and about 500 mb of disk on a vps. [24] [2] aim for 1 to 2 vcpus and at least 2 gb of ram. [24]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-system-requirements#how-made)

the smallest recommended local chat model needs 8 gib of host memory. [25] use node 24.24.0+ (24.x) or 26.15.1+ on linux, macos or windows. [26] [5]

## what specs do i need for my setup?

the [gateway](https://dusk.bot/guides/openclaw-architecture) keeps your chat apps connected. [27] with a cloud model, the provider generates the reply. [28] the local examples show the minimum host memory and approximate chat model download in openclaw's llama.cpp setup. [7]

| workload | processor | memory | storage | what that covers |
| --- | --- | --- | --- | --- |
| smallest vps [1] [2] | 1 vcpu | 1 gb | about 500 mb | gateway with a cloud model. add swap at this size |
| recommended vps [1] [3] | 1 to 2 vcpus | 2 gb or more | ssd for saved data | allow more memory for browser automation, media tools or several chat channels |
| raspberry pi [4] | 1 core minimum | 1 gb minimum, 2 gb or more recommended | 500 mb free. aim for a 16 gb or larger sd card or a usb ssd | 64-bit system with a cloud model |
| build from source [5] [6] | unspecified | more than 4 gb for git, at least 6 gb for docker | unspecified | the build itself. npm and prebuilt images skip it |
| local chat with qwen [7] | cpu alone works | 8 gib | about 2.7 gb | `Qwen3.5 4B Q4_K_M` |
| local chat with gemma [7] | gpu acceleration required | 24 gib | about 7.1 gb | `Gemma 4 12B IT Q4_K_M` |

## how can i tell if my server needs more ram?

**look at memory use while the slow job runs.** start with these commands on the gateway computer. [9] [11]

```
openclaw status
openclaw gateway status
openclaw logs --follow
```

`openclaw status` shows memory use, the active profile and why openclaw picked it. [9] the `Gateway heap:` line in `openclaw gateway status` shows the configured and recommended limits for javascript. neither number measures current ram use. [29]

on a 2 gb server, `lean` is normal. `gateway.resources.profile` defaults to `auto`, which picks `lean` below 8 gib and `standard` otherwise. [30] openclaw uses the lower of host ram and the cgroup v2 limit. it can't detect cgroup v1 limits. in `lean` mode, a long job can delay others. [9]

the last command follows the log. [31] openclaw warns at 80% of a memory limit and reports critical pressure at 90%. [32] if you see `memory pressure: level=critical`, find the `reason` field. [11]

| reason | what to do first |
| --- | --- |
| `heap_threshold` | javascript memory is nearly full. shorten the session or run fewer tasks at once. [11] |
| `rss_growth` | look for a large import, unusually long tool output or a job that keeps retrying. [11] |
| `rss_threshold` | the whole process is near its limit. look for a container limit below the machine's ram before adding memory. [11] [12] |

if the gateway already crashed, read its last saved report with this command. [10]

```
openclaw gateway stability --bundle latest
```

see also: [openclaw openrouter](https://dusk.bot/guides/openclaw-openrouter)

## does openclaw need a gpu for a local model?

**the smallest chat models in openclaw's llama.cpp setup can run on a cpu.** the cpu recommendations go up to `Qwen3.5 9B Q4_K_M` at 16 gib of host memory. the first reply can take several minutes. [7]

on linux, managed llama.cpp needs glibc 2.34 or later on x64, or 2.38 or later on arm64. before setup, install openmp (`libgomp1` on debian or ubuntu) and openssl 3 (`libssl3t64` or `libssl3`). [33]

run `openclaw onboard` and choose llama.cpp, then **Managed local server**. [8] [7]

if the gateway runs on a vps, the model runs there too, even when you open the dashboard on your laptop. for a separate llama.cpp server, choose **Existing llama-server** and enter its address. [7]

review the suggested model and download size before confirming. here's the smallest chat download with the default model for memory search. leave extra space for the software that runs them. [33] [7]

```
2.7 gb   Qwen3.5 4B Q4_K_M
+ 0.3 gb   EmbeddingGemma 2
= 3.0 gb   approximate download before the runtime
```

setup tests a reply and a tool call. if either fails, you keep your previous default and the completed downloads. [7] if setup skips a model, look at its context window. automatic setup skips models below 16,384 tokens. [8]

use [small models](https://dusk.bot/guides/best-model-for-openclaw) for trusted chat with tools off. hidden instructions in a web page can trick them. [34] by default, openclaw can run shell commands on the gateway computer without asking. [35]

## which operating systems and node versions work?

**the standard command-line install runs on macos, linux and windows.** node is the default. [36] [1] run this in the terminal where you'll start openclaw. [37]

```
node -v
```

- **node 26** is openclaw's recommendation. the minimum is `v26.1.0`. use `v26.15.1` or newer for security. [15]
- **node 24** works from `v24.16.0` on the 24.x line. use `v24.24.0` or newer for security. [15]
- **node 22, 23 and 25** are unsupported. so are prerelease builds of 24 and 26. [37] [15]

if node is missing, the standard installer gets node 26 on macos and node 24 lts on linux. for a linux server, openclaw recommends ubuntu lts or a current debian release. [5] [1]

on a mac, official node 24 and 26 builds support the command line and gateway on macos 13.5 or later. the menu bar app needs macos 26.2 from release `2026.10.10` onward. [38] [16]

**Windows Hub** needs windows 10 20h2 or later, or windows 11. you can also use powershell or run a linux gateway in wsl2. [39] [17]

## which raspberry pi can run openclaw?

**a pi 4 with 2 gb and swap works with a cloud model.** openclaw recommends a pi 5 with 4 or 8 gb. even small local models run too slowly on a pi. [40] [4]

a 1 gb pi 4 can work with swap and a minimal setup. skip the 512 mb pi zero 2 w. [4] choose **Raspberry Pi OS Lite (64-bit)** in raspberry pi imager. after booting, run these on the pi. [4]

```
uname -m
free -h
```

look for `aarch64` from the first command. if you installed a 32-bit system, switch to the 64-bit image. the second command shows whether swap is active. on boards with 2 gb or less, follow the [pi setup](https://dusk.bot/guides/openclaw-raspberry-pi) to add swap if it's missing. [4] [40]

## can i install openclaw with 4 gb of ram?

**yes, the default npm install skips the build.** [5]

a git install needs more than 4 gb of memory and `pnpm` to build from source. [36] [36]

building a docker image from source needs at least 6 gb of ram. if the build runs out of memory with exit code `137`, use the official prebuilt image. [41] [18]

for a fresh [docker setup](https://dusk.bot/guides/openclaw-docker), you need git, docker desktop or docker engine, and docker compose v2. on a vps or public host, review docker's `DOCKER-USER` firewall chain first. [6]

get the setup files and run these commands in the same shell. [42] [42]

```
git clone --depth 1 --branch main https://github.com/openclaw/openclaw.git
cd openclaw
export OPENCLAW_IMAGE="ghcr.io/openclaw/openclaw:latest"
./scripts/docker/setup.sh
```

the script starts onboarding, saves a gateway token in `.env` and starts the gateway. keep that file private. [6] [42]

already running docker? **back up your state first.** a newer gateway migrates it on startup, usually without saving a copy. to go back, you need both the old image and its matching backup. [42]

then change `OPENCLAW_IMAGE` in `.env`. rerunning setup rewrites `.env` from your shell and the defaults. [6] `docker compose restart` won't apply the change. [23]

from the openclaw directory, pull the image and recreate the gateway using your existing compose files. [42]

```
docker compose pull openclaw-gateway openclaw-cli
docker compose stop openclaw-gateway
docker compose up -d openclaw-gateway
```

see also: [openclaw review](https://dusk.bot/guides/openclaw-review)

## how much disk space should i leave for chats?

**plan around the default session budget of `10gb` per agent.** protected chats can take you over that target. [43] [13] the 500 mb server minimum is a starting point. leave space for your workspace too. [1] [3]

if the store goes over budget, automatic cleanup can remove old reset and deletion archives. as a last step it can permanently delete the oldest chats archived by the session count limit. chats you archive yourself stay protected. [14]

preview what cleanup would do without changing anything. [14]

```
openclaw sessions cleanup --dry-run
```

if you're short on disk space, run `openclaw status` on the gateway computer. **Recovery copies (local)** shows how much space copies from updates and doctor take up. status never deletes them. [22]

after you verify the upgrade, preview which copies you could remove. [14] [44]

```
openclaw update cleanup --dry-run
```

## questions

### can i close my laptop if i use a cloud model?

if your laptop runs the gateway, replies stop when it sleeps. [1] if you want to close the lid and keep getting replies, compare [renting a server](https://dusk.bot/alternatives/openclaw-hosting) with [using a mac mini](https://dusk.bot/guides/openclaw-mac-mini) as an always-on gateway. [1]

### can i run openclaw from my phone alone?

the iphone and android apps both need a gateway running on another device. the apple app requires ios 26.2 or ipados 26.2 or later. [19] [20]

### why does openclaw still warn about node after i upgraded?

a running gateway keeps using the version it started with. [restart the gateway](https://dusk.bot/guides/restart-openclaw) with the patched version and reconnect. as an admin, open **Notifications → System** in the control ui to see whether the warning cleared. [15]

### does openclaw send my system specs anywhere?

yes. by default, openclaw's daily update request includes your operating system, cpu architecture, node version and openclaw version. feature statistics are off. [21]

cloudflare adds your approximate location (country, region code, city and time zone) to each recorded update check, even with `DO_NOT_TRACK` set. the service keeps these records for three months. [45]

run `openclaw telemetry show` to preview the request locally. the preview excludes the location cloudflare adds. [21] setting `update.checkOnStart: false` stops gateway telemetry and automatic updates. [21]

## sources

1. [openclaw server minimums, recommended specs and heavier workloads](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
2. [openclaw on a 1 gb server with swap and a cloud model](https://docs.openclaw.ai/install/digitalocean), checked 29 december 2026
3. [openclaw server storage and remote access](https://docs.openclaw.ai/vps), checked 29 december 2026
4. [openclaw raspberry pi models, storage and swap](https://docs.openclaw.ai/install/raspberry-pi), checked 29 december 2026
5. [openclaw installation and source build requirements](https://docs.openclaw.ai/install), checked 29 december 2026
6. [openclaw docker builds and official images](https://docs.openclaw.ai/install/docker), checked 29 december 2026
7. [openclaw local chat models, downloads and hardware requirements](https://docs.openclaw.ai/plugins/llama-cpp), checked 29 december 2026
8. [openclaw local model setup and context limits](https://docs.openclaw.ai/gateway/local-models), checked 29 december 2026
9. [openclaw gateway memory use and automatic resource profiles](https://docs.openclaw.ai/gateway/config-gateway), checked 29 december 2026
10. [openclaw gateway heap limits and saved crash reports](https://docs.openclaw.ai/cli/gateway/query), checked 29 december 2026
11. [openclaw memory warnings and what to do about them](https://docs.openclaw.ai/gateway/troubleshooting/gateway-service-and-process), checked 29 december 2026
12. [openclaw memory pressure thresholds and container limits](https://docs.openclaw.ai/gateway/diagnostics), checked 29 december 2026
13. [openclaw session storage and cleanup defaults](https://docs.openclaw.ai/concepts/session), checked 29 december 2026
14. [which openclaw archives disk cleanup can permanently delete](https://docs.openclaw.ai/reference/session-management-compaction/maintenance), checked 29 december 2026
15. [openclaw node versions, security updates and service warnings](https://docs.openclaw.ai/install/node), checked 29 december 2026
16. [openclaw mac app and command line requirements](https://docs.openclaw.ai/platforms/macos), checked 29 december 2026
17. [openclaw windows hub, powershell and wsl2 support](https://docs.openclaw.ai/platforms/windows), checked 29 december 2026
18. [openclaw docker image builds that exit with code 137](https://docs.openclaw.ai/install/docker/sandbox-and-troubleshooting), checked 29 december 2026
19. [openclaw iphone and ipad requirements](https://docs.openclaw.ai/platforms/ios), checked 29 december 2026
20. [openclaw android companion requirements](https://docs.openclaw.ai/platforms/android), checked 29 december 2026
21. [openclaw system information in update requests and how to opt out](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
22. [openclaw status and disk space used by recovery copies](https://docs.openclaw.ai/cli/status), checked 29 december 2026
23. [openclaw docker environment changes and when to recreate the gateway](https://docs.openclaw.ai/install/docker/environment-variables), checked 29 december 2026
24. [openclaw: hosting faq](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting.md), checked 28 december 2026
25. [openclaw: local models](https://docs.openclaw.ai/gateway/local-models.md), checked 29 december 2026
26. [openclaw: node compatibility](https://docs.openclaw.ai/install/node-compatibility.md), checked 29 december 2026
27. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
28. [openclaw docs: api usage and costs](https://docs.openclaw.ai/reference/api-usage-costs), checked 28 december 2026
29. [openclaw: gateway status](https://docs.openclaw.ai/cli/gateway/query.md), checked 29 december 2026
30. [openclaw: gateway resource profiles](https://docs.openclaw.ai/gateway/config-gateway.md), checked 29 december 2026
31. [openclaw: cli reference](https://docs.openclaw.ai/gateway/troubleshooting.md), checked 28 december 2026
32. [openclaw: memory pressure](https://docs.openclaw.ai/gateway/diagnostics.md), checked 29 december 2026
33. [openclaw: managed llama.cpp requirements on linux](https://docs.openclaw.ai/plugins/llama-cpp.md), checked 29 december 2026
34. [openclaw: prompt injection and small models](https://docs.openclaw.ai/gateway/security/prompt-injection.md), checked 29 december 2026
35. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
36. [openclaw: system requirements](https://docs.openclaw.ai/install.md), checked 28 december 2026
37. [openclaw: node.js](https://docs.openclaw.ai/install/node.md), checked 28 december 2026
38. [openclaw: macos requirements](https://docs.openclaw.ai/platforms/macos.md), checked 29 december 2026
39. [openclaw: windows hub](https://docs.openclaw.ai/platforms/windows.md), checked 29 december 2026
40. [openclaw: raspberry pi](https://docs.openclaw.ai/install/raspberry-pi.md), checked 28 december 2026
41. [openclaw: docker image builds](https://docs.openclaw.ai/install/docker/sandbox-and-troubleshooting.md), checked 29 december 2026
42. [openclaw: get the docker setup files](https://docs.openclaw.ai/install/docker.md), checked 28 december 2026
43. [openclaw: session maintenance](https://docs.openclaw.ai/concepts/session.md), checked 29 december 2026
44. [openclaw: preview recovery copy cleanup](https://docs.openclaw.ai/cli/status.md), checked 29 december 2026
45. [openclaw: update check location and retention](https://docs.openclaw.ai/gateway/telemetry.md), checked 29 december 2026

## read next

- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
