---
title: "Best open source AI assistants and what their licences cover"
description: "Compare six open source AI assistants by licence, release date and limits. See which work offline, which cost nothing at work and which can delete files."
url: https://dusk.bot/guides/open-source-ai-assistant
---

# what is the best open source ai assistant?

pick jan for offline chat, openclaw for whatsapp or slack, and hermes agent for desktop control on mac, windows or linux. choose rakazo to manage bots from your phone.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/open-source-ai-assistant#how-made)

use goose to edit code with a local model. for a household or team that wants separate logins on one server, pick librechat. all six charge $0 in licence fees, even at work. models and hosting can cost extra.

## which ai assistants are open source?

our six picks come first. we compared licences, release notes and project docs on 28 december 2026. these are picks on paper: we did not run the projects side by side. we make dusk bot.

| project | licence | release date | where it falls short |
| --- | --- | --- | --- |
| jan [1] [2] [3] | Apache 2.0 | 28 oct 2026 | jan lists memory across chats as a future feature |
| openclaw [4] [5] [6] | MIT | 25 dec 2026 | anyone who can message your agent can use its tools |
| hermes agent [7] [8] [9] | MIT | 24 dec 2026 (stable) | on linux, screen capture under Wayland requires XWayland |
| rakazo [10] [11] [12] | Apache 2.0 | 27 dec 2026 | the server installer uses docker and compose. some macs can skip both |
| goose [13] [14] [15] | Apache 2.0 | 17 dec 2026 | by default it can change or delete files without asking |
| librechat [16] [17] [18] | MIT | 25 dec 2026 (release candidate) | you host a web app. no desktop installer |
| leon (watch) [19] [20] [21] | MIT | 27 dec 2026 (alpha) | the desktop app is still in pre-alpha |
| khoj (watch) [22] [23] [24] | AGPL-3.0 | 20 dec 2026 | maintenance mode limits new features |
| localagi (archived) [25] [26] [27] | MIT | 8 may 2026 | the maintainer points new users to localai |

## how do i tell if an ai agent is really open source?

**read the `LICENSE` file.** can anyone use the code for any purpose? can you change it and sell copies with or without your changes? [51] look at what the licence covers.

**hermes agent** puts its source code under mit. [7] **openbot** uses mit for its template. it also needs copilotkit intelligence. the free local licence covers personal use and experiments. renew online every 30 days. production needs a separate licence. [28]

**mausbot** covers its desktop and phone apps under apache 2.0. [30] the `enterprise/` folder is source-available. development and testing are free. production needs an organisation key. hosting it for others or putting your brand on it needs a partner agreement. [29]

- **open webui** restricts server branding changes from v0.6.6. if more than 50 people have direct access in any 30 days, get written permission first or an enterprise licence allowing the change. [31] [47]
- **n8n** allows internal business use under its sustainable use licence. you can only give others access or copies for free and for noncommercial use. [32] [33]
- **dusk bot** is source-available under polyform noncommercial. we left it out because it isn't open source. a work licence costs $12 a month. [34] [35]

## which ai assistants can i use at work for free?

**all six picks allow paid work without a licence fee.** to skip a model subscription, run jan on your own computer with a local model that's free for commercial use. [1] [38] on a mac, you'll need apple silicon. [40] openclaw has no paid tier. hosting and model fees depend on what you choose. [36] [43]

self-host **rakazo** for $0 in licence fees and supply the computer and model. rakazo cloud standard includes ai for $20 a month or $192 a year. [37] on apple silicon with macos 26 or later, the desktop app can skip docker if it includes the server bundle. [12]

rakazo cloud standard includes a monthly ai allowance. when it runs out, extra credits cost more. [57]

rakazo's data agreement rules out training on customers' personal data. [55]

**librechat** gives everyone a separate login and lets you share agents with a group. [52] you run the server. docker compose installs the services it needs. [18]

librechat keeps chats in your own database. with a cloud model, prompts and attachments still go to that company. [56]

see also: [best free ai agent](https://dusk.bot/guides/best-free-ai-agent), [ai assistant for linux](https://dusk.bot/guides/ai-assistant-for-linux)

## which ai assistants work fully offline?

**jan works offline once you download a model.** [38] for offline coding in goose, stick to local tools and a supported local model. goose can load it without a separate model server. [39]

a local model alone won't keep your data on your computer. **rakazo** can use one, but commands and web pages can still send data to public sites. [41] [42]

## which open source ai agent can i use from my phone?

**openclaw** works in whatsapp, telegram, slack and discord. [43] for imessage you need a mac signed in to messages, even if openclaw runs elsewhere. [53]

by default, a new sender has to ask to pair with openclaw, and you approve them. [43]

**rakazo** has iphone and android apps for managing several bots. start jobs by email or on a schedule and see each run. [12]

you must be 13 or older to use rakazo's hosted service and phone apps. [58]

rakazo's scheduled jobs can send messages or change records without asking, if your away settings allow it. [54]

## are open source ai agents safe?

**goose can edit or delete files without asking by default.** check the mode in your current session. changing the default only affects new sessions. [15]

even an email you're summarising can hide instructions. openclaw warns that no model is immune to [prompt injection](https://dusk.bot/guides/is-openclaw-safe). [45]

**mausbot** starts with full access to the tools, folder and computer you give it. even with approvals on, some actions can go ahead without asking. [30]

rewriting a paragraph in **jan**? turn off the shell tool in chat so jan can't run commands through it. [2]

## how do i know if a project is still maintained?

**read the release label and the project's status notice.** librechat published a release candidate on 25 december. [17] leon's 27 december release was an alpha. [20] its desktop app is still in pre-alpha. [21]

**khoj** shipped an update in december despite being in maintenance mode. [23] [24] khoj cloud has closed, so you'll need to host it yourself. [46]

**localagi** is archived. its features now live in localai. [27]

## questions

### can i use jan offline on an intel mac?

not with current versions. since v0.8.5, jan needs apple silicon to run local models on a mac. [40]

### which open source ai agents can control my desktop?

hermes agent can click and type on mac, windows and linux. [9] openclaw needs an experimental plugin on windows and linux. its windows hub can't control your desktop yet. [44]

### does open webui cost money above 50 users?

no. internal use is free at any size with the original branding prominent and unchanged. if more than 50 people have direct access in any rolling 30 days, even adding your logo needs permission. [31] [47] the desktop app uses agpl-3.0. [48]

### can an open source ai agent run a job on a schedule?

yes. tell hermes agent when to repeat the job and leave its gateway running. [49] librechat's experimental scheduled chats are off until an administrator enables them. the default minimum gap is one hour. [50]

## sources

1. [jan licence](https://raw.githubusercontent.com/janhq/jan/main/LICENSE), checked 28 december 2026
2. [jan release notes and chat controls](https://jan.ai/changelog), checked 28 december 2026
3. [jan and memory across chats](https://jan.ai/), checked 28 december 2026
4. [openclaw licence](https://raw.githubusercontent.com/openclaw/openclaw/main/LICENSE), checked 28 december 2026
5. [openclaw release date](https://api.github.com/repos/openclaw/openclaw/releases/latest), checked 28 december 2026
6. [who can share an openclaw gateway](https://docs.openclaw.ai/gateway/security/trust-model), checked 28 december 2026
7. [hermes agent licence](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/LICENSE), checked 28 december 2026
8. [hermes agent release date](https://api.github.com/repos/NousResearch/hermes-agent/releases/latest), checked 28 december 2026
9. [hermes agent desktop control and wayland support](https://hermes-agent.nousresearch.com/docs/user-guide/features/computer-use), checked 28 december 2026
10. [rakazo licence](https://raw.githubusercontent.com/elie222/rakazo/main/LICENSE), checked 28 december 2026
11. [rakazo release date](https://api.github.com/repos/elie222/rakazo/releases/latest), checked 28 december 2026
12. [rakazo requirements, phone apps and schedules](https://raw.githubusercontent.com/elie222/rakazo/main/README.md), checked 28 december 2026
13. [goose licence](https://raw.githubusercontent.com/aaif-goose/goose/main/LICENSE), checked 28 december 2026
14. [goose release date](https://api.github.com/repos/aaif-goose/goose/releases/latest), checked 28 december 2026
15. [goose permissions and autonomous mode](https://goose-docs.ai/docs/guides/managing-tools/goose-permissions), checked 28 december 2026
16. [librechat licence](https://raw.githubusercontent.com/danny-avila/LibreChat/main/LICENSE), checked 28 december 2026
17. [librechat release candidate](https://github.com/danny-avila/LibreChat/releases/tag/v0.9.0-rc1), checked 28 december 2026
18. [running librechat locally](https://www.librechat.ai/docs/local), checked 28 december 2026
19. [leon licence](https://raw.githubusercontent.com/leon-ai/leon/develop/LICENSE.md), checked 28 december 2026
20. [latest leon release including alphas](https://api.github.com/repos/leon-ai/leon/releases?per_page=1), checked 28 december 2026
21. [leon desktop development status](https://raw.githubusercontent.com/leon-ai/leon/develop/README.md), checked 28 december 2026
22. [khoj licence](https://raw.githubusercontent.com/khoj-ai/khoj/master/LICENSE), checked 28 december 2026
23. [khoj release date](https://api.github.com/repos/khoj-ai/khoj/releases/latest), checked 28 december 2026
24. [khoj maintenance policy](https://raw.githubusercontent.com/khoj-ai/khoj/master/README.md), checked 28 december 2026
25. [localagi licence](https://raw.githubusercontent.com/mudler/LocalAGI/main/LICENSE), checked 28 december 2026
26. [last localagi release](https://api.github.com/repos/mudler/LocalAGI/releases/latest), checked 28 december 2026
27. [localagi archive notice](https://raw.githubusercontent.com/mudler/LocalAGI/main/README.md), checked 28 december 2026
28. [openbot template and copilotkit intelligence licences](https://raw.githubusercontent.com/CopilotKit/OpenBot/main/README.md), checked 28 december 2026
29. [mausbot licensing by folder](https://raw.githubusercontent.com/milind-soni/OpenMausBot/main/LICENSING.md), checked 28 december 2026
30. [mausbot apps and default permissions](https://mausbot.com/), checked 28 december 2026
31. [open webui server licence and branding clause](https://raw.githubusercontent.com/open-webui/open-webui/main/LICENSE), checked 28 december 2026
32. [n8n sustainable use licence](https://raw.githubusercontent.com/n8n-io/n8n/master/LICENSE.md), checked 28 december 2026
33. [why n8n calls itself fair-code](https://docs.n8n.io/sustainable-use-license/), checked 28 december 2026
34. [dusk bot licence](https://dusk.bot/license)
35. [dusk bot work licence price](https://dusk.bot/pricing)
36. [openclaw costs](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
37. [rakazo prices for self-hosting and cloud](https://rakazo.com/pricing), checked 28 december 2026
38. [running models in jan](https://raw.githubusercontent.com/janhq/jan/main/README.md), checked 28 december 2026
39. [goose for code and local models](https://raw.githubusercontent.com/aaif-goose/goose/main/README.md), checked 28 december 2026
40. [jan system requirements for mac](https://jan.ai/docs/desktop/mac), checked 28 december 2026
41. [rakazo commercial use and local models](https://rakazo.com/), checked 28 december 2026
42. [rakazo network access](https://raw.githubusercontent.com/elie222/rakazo/main/SECURITY.md), checked 28 december 2026
43. [openclaw chat apps](https://raw.githubusercontent.com/openclaw/openclaw/main/README.md), checked 28 december 2026
44. [openclaw desktop control](https://docs.openclaw.ai/nodes/computer-use), checked 28 december 2026
45. [openclaw warning about prompt injection](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 28 december 2026
46. [khoj cloud shutdown notice](https://app.khoj.dev/), checked 28 december 2026
47. [open webui internal use and branding](https://docs.openwebui.com/license), checked 28 december 2026
48. [open webui desktop licence](https://raw.githubusercontent.com/open-webui/desktop/main/README.md), checked 28 december 2026
49. [scheduling jobs with hermes agent](https://hermes-agent.nousresearch.com/docs/user-guide/features/cron), checked 28 december 2026
50. [librechat limits on scheduled chats](https://www.librechat.ai/docs/features/scheduled_chats), checked 28 december 2026
51. [open source initiative's definition](https://opensource.org/osd), checked 28 december 2026
52. [librechat accounts and shared agents](https://raw.githubusercontent.com/danny-avila/LibreChat/main/README.md), checked 28 december 2026
53. [openclaw imessage setup](https://docs.openclaw.ai/channels/imessage), checked 28 december 2026
54. [rakazo: what it can do without asking](https://rakazo.com/docs/approvals/), checked 28 december 2026
55. [rakazo: data and privacy](https://rakazo.com/dpa/), checked 28 december 2026
56. [librechat: data and privacy](https://www.librechat.ai/docs/compare/librechat_for_companies), checked 28 december 2026
57. [rakazo: charges and limits](https://rakazo.com/docs/account/#billing-on-rakazocom), checked 28 december 2026
58. [rakazo: who can use it](https://rakazo.com/terms/#your-account), checked 28 december 2026

## read next

- [**what's the best private ai assistant?** who sees your words before you get a reply.](https://dusk.bot/guides/best-private-ai)
- [**which self-hosted ai agent should i run?** can a $12 server run the model too?](https://dusk.bot/guides/self-hosted-ai-agent)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)
- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)
- [**which telegram ai bot should i use?** who reads the message and who pays for the ai.](https://dusk.bot/guides/telegram-ai-agent)
- [**what is a personal ai agent, and which app should i use?** what runs before you open your laptop.](https://dusk.bot/personal-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
