---
title: "Open source AI coding agents by licence and permissions"
description: "Compare nine coding tools by release date, licence, model support and what they edit without asking. Set up OpenCode with Ollama for offline work."
url: https://dusk.bot/guides/open-source-ai-coding-agent
---

# which open source ai coding agent should i use?

start with opencode if you want an open source terminal agent that takes your own api key or a local ollama model. [1] [5]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/open-source-ai-coding-agent#how-made)

choose kilo code for vs code or jetbrains, and codex cli for chatgpt plus. [2] [3] kilo applies edits automatically in vs code and asks first in jetbrains. [4]

## when was the last release of each open source coding agent?

as of 29 december 2026, we chose a sample of open source tools you can use with your own key or model without switching editors. we compared licences, releases, platforms, model access and default permissions on the makers' pages. nobody here ran them side by side.

we left out void and zed because they're full editors. [52] [53] for terminal work on a kimi code subscription, we included pi and skipped kimi code's own cli to avoid covering that setup twice. [20] [54]

release dates follow the component named below. aider's date comes from its python package.

| coding agent | licence and latest release | where it runs | plans or local models | what happens without asking |
| --- | --- | --- | --- | --- |
| opencode [1] [5] [6] | mit. v2.6.7, 22 dec 2026 [55] | terminal, desktop | chatgpt plus or pro, ollama, lm studio | build runs commands and edits files, even outside the project |
| codex cli [3] [7] [8] [34] | apache 2.0. v0.180.0, 23 dec 2026 [56] | terminal | chatgpt plus, pro, business, enterprise or edu for cli access. api key, ollama or lm studio | edits and runs commands in a trusted git workspace. starts read-only outside version control |
| cline [9] [10] [11] [12] [48] | apache 2.0. v4.1.30, 16 dec 2026 [57] | vs code, terminal, desktop on macos and windows. jetbrains plugin is closed source | chatgpt via codex, your provider key, ollama, lm studio | editor asks first. a prompt passed to the cli runs tools automatically |
| kilo code [2] [4] [13] [47] | mit. vs code and cli v7.11.3, 23 dec 2026 [58]. jetbrains v7.2.1, 28 dec 2026 [59] | vs code, jetbrains, terminal | chatgpt go, plus or pro, your provider key, ollama, lm studio | vs code and cli edit directly. jetbrains asks. some shell commands run automatically |
| aider [14] [15] [16] | apache 2.0. v0.86.2, 12 feb 2026 [60] | terminal | your provider key or ollama | commits its edits and can commit your existing changes first |
| goose [17] [18] [49] | apache 2.0. v1.64.0, 17 dec 2026 [61] | desktop, terminal | chatgpt plus or pro, your provider key, ollama or models loaded inside goose | can change and delete files and use extensions |
| pi [19] [20] [21] | mit. v1.12.0, 25 dec 2026 [62] | terminal | chatgpt, github copilot, kimi code or your api key | reads, writes and runs files with your account's permissions |
| qwen code [22] [23] [50] | apache 2.0. cli v0.33.1, 28 dec 2026 [63] | terminal, editor, desktop, browser | qwen plus or pro, ollama, vllm or your api key | trusted folders start on auto. most project edits go through and a model judges shell commands. untrusted folders start on ask permissions |
| openhands [24] [25] [26] | mit. agent canvas v1.60.0, 24 dec 2026 [64] | browser with a local, docker or remote backend | your provider key, ollama, lm studio | default npm install gives full filesystem access. the local default profile loads enabled mcp servers and gets every saved secret |

see also: [claude code alternatives](https://dusk.bot/alternatives/claude-code), [codex free trial](https://dusk.bot/guides/is-codex-free), [free ai for coding](https://dusk.bot/guides/best-free-ai-for-coding)

## what's a good open source alternative to claude code?

**pick opencode if you want to change models without changing your terminal workflow.** use `/connect` for a provider and `/models` to choose what handles the next request. [1] [33]

the opencode readme gives this installer. [5] [65]

```
curl -fsSL https://opencode.ai/v2/install | bash
```

**plan runs shell commands without asking by default.** it blocks direct edits outside its own plan files, but a shell command can still change your project. [6] [45]

the readme says plan asks before running bash commands. the current permission docs show no such rule for `shell`. [5] [6]

to review each command, add this rule to the `permissions` list in `opencode.jsonc`. [6]

```
{ "action": "shell", "resource": "*", "effect": "ask" }
```

run `opencode` in your project and use `/agents` to select **plan**. [33] choose **allow once** for commands you approve. [6]

there's a catch if you're trying to replace claude code entirely. choosing **claude agent** inside opencode launches claude code on your computer. [1] pick a different provider to leave that dependency behind.

if you'd prefer to build your own terminal workflow, compare [opencode and pi](https://dusk.bot/vs/opencode-vs-pi). pi has no built-in permission system. [19]

## what should i install in vs code or jetbrains?

**pick kilo code for both editors if you want the same project settings.** the default for file edits changes when you switch editors. [4] [31]

in vs code, run the extension install command from kilo's setup guide. [30]

```
code --install-extension kilocode.kilo-code
```

for jetbrains, open **settings → plugins → marketplace**, search for **kilo code** and click **install**. restart if the editor asks. [2] [46]

in vs code, open **settings → auto approve** and set **edit** to **ask** if you want to review each patch. reload the window after changing a project permission rule. [31]

want the terminal version too? the readme gives this separate install command. [2]

```
npm install -g @kilocode/cli
```

if you want to replace the editor itself, see the [cursor alternatives](https://dusk.bot/alternatives/cursor). cursor is now grok build. [66]

## can i use the chatgpt plan i already pay for?

**yes. start with codex cli if you already have chatgpt plus.** as of 29 december 2026, plus costs $20 a month and includes cli access. [67] [34]

openai includes codex across all chatgpt plans. for free and go, its pricing page lists desktop access subject to rollout. plus and pro include the cli. [37] [34]

on mac or linux, use openai's installer, then start codex in your project. [3] [68]

```
curl -fsSL https://chatgpt.com/codex/install.sh | sh
codex
```

choose **sign in with chatgpt**. entering an api key puts the session on a separate bill. [3] [69]

openai also lists kilo code, opencode and pi for plan usage. signing in and allowing an app to spend your allowance are separate decisions. [35] cline and goose also offer chatgpt sign-in through codex. [48] [49]

in kilo's vs code extension, open **settings → providers → openai** and sign in with chatgpt to connect directly. for cloud agents, **byok → your chatgpt subscription** sends your requests and included code through the kilo gateway to openai. [13]

when you hit your chatgpt limit, kilo stops eligible requests without charging a saved key or credits. [13] if the gateway can't renew your sign-in before sending a request, it may use a saved api key or kilo credits instead. [13]

compare [codex and opencode on the same plan](https://dusk.bot/ai-plans/codex-vs-opencode) before buying another subscription. check your provider's current terms before connecting a work account.

## how do i run a coding agent fully offline?

**use opencode with a downloaded ollama model and disconnect the machine from the internet.** download the tools, model and project dependencies first. leave local connections available so opencode can reach ollama. [1] [39]

with ollama running, download a model while you're online. here's the example from ollama's command reference. [40]

```
ollama pull gemma4
ollama ls
```

set `OLLAMA_NO_CLOUD=1` in ollama's environment and restart ollama. that turns off its hosted models and web search. [39]

open your project, run `opencode`, then enter `/models`. choose the downloaded model under **ollama**. opencode discovers it on your computer without an account. [1] [33]

**the memory catch:** ollama recommends at least 64,000 tokens of context for coding. [41] raise the context slider in ollama's settings if your hardware allows it. a larger window needs more memory. [41]

ask for a small edit. in another terminal, run this to see the loaded model, context size and how much work falls to the cpu. [41]

```
ollama ps
```

if the model barely fits, read the [local ai hardware guide](https://dusk.bot/guides/best-computer-for-local-ai) before buying a bigger machine.

## does an open source coding agent keep my code private?

**a hosted model can receive your code even when the entire agent runs on your laptop.** who receives it depends on the model and how you connect. [36] [13]

say you sign in to openai from opencode. opencode keeps the sign-in tokens on your device. it sends the prompt, included files and code directly to openai. anomaly says its servers don't receive that content. [36]

in kilo, the **byok** connection for chatgpt sends your request and code through the kilo gateway first. choose the local openai provider in vs code or the cli to send them straight to openai. [13]

openai says it can store personal data in the us or in countries or territories where its affiliates, partners, vendors or service providers are located. [38] for codex on chatgpt plus or pro, openai may use conversations to improve models unless you turn off training in chatgpt's data controls. [37]

ollama says it doesn't receive your prompts when you run a model locally. [39] an agent can still run a command that contacts the internet. restrict network access separately if the repository must stay on your machine. [6]

## how do i make opencode ask before changing files?

**give file edits and shell commands separate permission rules.** opencode's default build agent can edit outside your project. a command runs with your account's access to files and the network. [6]

for a new project configuration, put this in `opencode.jsonc`. if you already have a permissions list, merge the rules into it. [32] [6]

```
{
  "permissions": [
    { "action": "edit", "resource": "*", "effect": "ask" },
    { "action": "shell", "resource": "*", "effect": "ask" },
    { "action": "external_directory", "resource": "*", "effect": "ask" }
  ]
}
```

the edit rule covers writes and patches. the shell rule matters because a command can also change a file. the last matching rule wins, so look for later exceptions. [6]

for a repository you don't trust, use an [agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox) with a disposable copy and no personal credentials. a container can still reach network services you leave available. [21]

## what happened to roo code, continue, cline and gemini cli?

**skip roo code and continue for a new installation. cline still works with your own provider.** here's where each stands as of 29 december 2026. [27] [28]

- **roo code** shut down its extension and archived the repository. [27] if you still have the installation, open kilo's vs code settings and choose **about kilo code → import sessions from roo code** to bring over conversation history. [29]
- **continue** made its repository read-only and stopped active maintenance. its final release covered the cli and both editor extensions. [28]
- **cline** is joining replit. new account sign-ups have closed. [10] existing credits and clinepass work until 15 january 2027. [10]
- **gemini cli** still accepts a paid gemini api key. we left it out because google now maintains it for enterprise gemini code assist. [51] google moved free individual access and google ai pro and ultra users to antigravity cli on 18 june 2026. [70] [51]

in cline's vs code settings, choose **local models** for ollama or lm studio. you can also connect a provider key. changing providers preserves your task history, so you can resume an old task. [10]

anaconda acquired kilo. you can still bring your own provider key or run local models with ollama or lm studio. [47]

aider deserves a separate look. its latest python package dates to v0.86.2, 12 feb 2026. [60] we'd choose a project with more recent releases if you depend on new model support.

## how can i tell if a github project is open source?

**open the licence for the component you're about to install.** the open source initiative's definition requires access to source code and permission to modify and redistribute it. [42]

- **claude code** has a public repository. its licence reserves all rights and points to anthropic's commercial terms. [43]
- **github copilot cli** grants installation and use rights. github expressly withholds permission to modify the software. [44]
- **cline** publishes the vs code extension and cli under apache 2.0. its readme excludes the jetbrains plugin. [9]

codex is another reason to read the component name. openai's apache 2.0 licence covers the cli repository. [3] that tells you nothing about the licence of a model you connect to it.

## questions

### can i run a local coding agent without ollama?

yes. goose can load supported models directly in its own process. its default mode can change or delete files without asking. choose **manual approval** in settings before starting a new session if you want to review tool calls. [17] [18]

### does aider commit changes i made myself?

yes. if aider needs to edit a file with uncommitted work, it can commit your changes first. it then commits its own edits separately. use `/undo` to discard its last change, or start with `--no-dirty-commits` to stop it committing your existing work. [16]

### why does github show a different version of qwen code?

qwen code publishes the cli and its development kits separately. as of 29 december 2026, github marks the typescript sdk v0.1.63, 28 dec 2026 as latest. [71] the cli release is v0.33.1, 28 dec 2026. [63]

### can i limit which keys openhands can use?

yes, if your agent server supports secret controls. create a named profile in **agents** and choose **none** or **selected** for secrets. the built-in local openhands profile gets every saved secret. if the picker is missing, the server leaves profiles unrestricted. [26]

## sources

1. [opencode on provider keys, subscriptions and local model discovery](https://opencode.ai/docs/providers/), checked 29 december 2026
2. [kilo code repository, licence and installation instructions](https://github.com/Kilo-Org/kilocode), checked 29 december 2026
3. [openai codex cli readme, licence and chatgpt sign-in](https://github.com/openai/codex), checked 29 december 2026
4. [kilo code on default tool permissions in each editor and the cli](https://kilo.ai/docs/automate/how-tools-work), checked 29 december 2026
5. [opencode repository, mit licence and installers](https://github.com/anomalyco/opencode), checked 29 december 2026
6. [opencode on shell access, external directories and permission rules](https://opencode.ai/docs/permissions/), checked 29 december 2026
7. [openai on codex sandbox defaults and workspace trust](https://learn.chatgpt.com/docs/agent-approvals-security), checked 29 december 2026
8. [openai on local model providers in codex](https://learn.chatgpt.com/docs/config-file/config-advanced), checked 29 december 2026
9. [cline repository and which editor clients have published source](https://github.com/cline/cline), checked 29 december 2026
10. [cline on joining replit, account closure and switching providers](https://docs.cline.bot/joining-replit), checked 29 december 2026
11. [cline on approvals in the editor](https://docs.cline.bot/cline-overview), checked 29 december 2026
12. [cline cli reference on automatic approval for prompts](https://docs.cline.bot/cli/cli-reference), checked 29 december 2026
13. [kilo code on connecting chatgpt and reaching plan limits](https://kilo.ai/docs/ai-providers/openai-chatgpt-plus-pro), checked 29 december 2026
14. [aider repository, apache licence and terminal workflow](https://github.com/Aider-AI/aider), checked 29 december 2026
15. [aider on using ollama models](https://aider.chat/docs/llms/ollama.html), checked 29 december 2026
16. [aider on automatic git commits and undo](https://aider.chat/docs/git.html), checked 29 december 2026
17. [goose repository, apache licence and built-in local inference](https://github.com/aaif-goose/goose), checked 29 december 2026
18. [goose on default permissions and manual approval](https://goose-docs.ai/docs/guides/managing-tools/goose-permissions), checked 29 december 2026
19. [pi repository, mit licence and operating system permissions](https://github.com/earendil-works/pi), checked 29 december 2026
20. [pi on supported subscription sign-ins](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/docs/subscriptions.md), checked 29 december 2026
21. [pi on filesystem access, containers and network isolation](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/docs/security.md), checked 29 december 2026
22. [qwen code repository, apache licence and supported providers](https://github.com/QwenLM/qwen-code), checked 29 december 2026
23. [qwen code on default approval mode and command classification](https://qwenlm.github.io/qwen-code-docs/en/users/features/approval-mode/), checked 29 december 2026
24. [openhands agent canvas repository, mit licence and deployment options](https://github.com/OpenHands/OpenHands), checked 29 december 2026
25. [openhands on local backends and model connections](https://docs.openhands.dev/openhands/usage/agent-canvas/overview), checked 29 december 2026
26. [openhands on default profiles, enabled servers and saved secrets](https://docs.openhands.dev/openhands/usage/agent-canvas/agent-profiles), checked 29 december 2026
27. [roo code shutdown notice and repository archive](https://github.com/RooCodeInc/Roo-Code), checked 29 december 2026
28. [continue on ending active maintenance and its final release](https://github.com/continuedev/continue), checked 29 december 2026
29. [kilo code on importing roo code sessions in vs code](https://kilo.ai/docs/code-with-ai/platforms/vscode), checked 29 december 2026
30. [kilo code's vs code extension install command](https://kilo.ai/docs), checked 29 december 2026
31. [kilo code on changing tool approval rules and reloading the editor](https://kilo.ai/docs/getting-started/settings/auto-approving-actions), checked 29 december 2026
32. [opencode on project configuration files](https://opencode.ai/docs/config/), checked 29 december 2026
33. [opencode terminal commands for choosing models and agents](https://opencode.ai/docs/cli/tui/), checked 29 december 2026
34. [openai on codex access by plan and separate api billing](https://developers.openai.com/codex/pricing), checked 29 december 2026
35. [openai on which coding tools can use a chatgpt allowance](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 29 december 2026
36. [opencode privacy policy for sign-in tokens and model requests](https://opencode.ai/legal/privacy-policy), checked 29 december 2026
37. [openai on model training and codex data controls](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 29 december 2026
38. [openai privacy policy on international data storage](https://openai.com/policies/row-privacy-policy/), checked 29 december 2026
39. [ollama on local prompts and turning off cloud features](https://docs.ollama.com/faq), checked 29 december 2026
40. [ollama commands for downloading and listing models](https://docs.ollama.com/cli), checked 29 december 2026
41. [ollama on context length, memory and processor use](https://docs.ollama.com/context-length), checked 29 december 2026
42. [open source initiative definition of open source](https://opensource.org/osd), checked 29 december 2026
43. [anthropic's claude code licence](https://raw.githubusercontent.com/anthropics/claude-code/main/LICENSE.md), checked 29 december 2026
44. [github copilot cli licence and restrictions on modification](https://raw.githubusercontent.com/github/copilot-cli/main/LICENSE.md), checked 29 december 2026
45. [opencode on what build and plan can change](https://opencode.ai/docs/agents/), checked 29 december 2026
46. [kilo code's jetbrains marketplace installation instructions](https://kilo.ai/docs/code-with-ai/platforms/jetbrains), checked 29 december 2026
47. [kilo on its acquisition by anaconda, provider keys and local models](https://kilo.ai/pricing), checked 29 december 2026
48. [cline on openai codex subscription sign-in without an api key](https://docs.cline.bot/provider-config/openai-codex), checked 29 december 2026
49. [goose on chatgpt plus and pro sign-in, provider keys and ollama](https://goose-docs.ai/docs/getting-started/providers), checked 29 december 2026
50. [qwen code on signing in with a qwen plus or pro subscription](https://raw.githubusercontent.com/QwenLM/qwen-code/main/docs/users/configuration/auth.md), checked 29 december 2026
51. [google on gemini cli maintenance, paid api keys and the move to antigravity cli](https://github.com/google-gemini/gemini-cli), checked 29 december 2026
52. [void on its standalone ai development environment](https://raw.githubusercontent.com/voideditor/void/main/README.md), checked 29 december 2026
53. [zed repository on its standalone code editor](https://raw.githubusercontent.com/zed-industries/zed/main/README.md), checked 29 december 2026
54. [moonshot ai on kimi code cli, compatible providers and sign-in](https://raw.githubusercontent.com/MoonshotAI/kimi-code/main/README.md), checked 29 december 2026
55. [opencode release on github](https://github.com/anomalyco/opencode/releases/tag/v2.6.7), checked 29 december 2026
56. [openai codex cli release on github](https://github.com/openai/codex/releases/tag/rust-v0.180.0), checked 29 december 2026
57. [cline release on github](https://github.com/cline/cline/releases/tag/v4.1.30), checked 29 december 2026
58. [kilo code vs code and cli release](https://github.com/Kilo-Org/kilocode/releases/tag/v7.11.3), checked 29 december 2026
59. [kilo code jetbrains plugin release](https://github.com/Kilo-Org/kilocode/releases/tag/jetbrains/v7.2.1), checked 29 december 2026
60. [aider-chat package release on pypi](https://pypi.org/project/aider-chat/0.86.2/), checked 29 december 2026
61. [goose release on github](https://github.com/aaif-goose/goose/releases/tag/v1.64.0), checked 29 december 2026
62. [pi coding agent changelog](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/CHANGELOG.md), checked 29 december 2026
63. [qwen code cli release](https://github.com/QwenLM/qwen-code/releases/tag/v0.33.1), checked 29 december 2026
64. [openhands agent canvas release](https://github.com/OpenHands/OpenHands/releases/tag/v1.60.0), checked 29 december 2026
65. [opencode docs: intro](https://opencode.ai/docs), checked 28 december 2026
66. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
67. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026
68. [codex docs: codex cli](https://learn.chatgpt.com/docs/codex/cli), checked 28 december 2026
69. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 31 december 2026
70. [google on when individual gemini cli access moved to antigravity cli](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/), checked 29 december 2026
71. [qwen code typescript sdk release](https://github.com/QwenLM/qwen-code/releases/tag/sdk-typescript-v0.1.63), checked 29 december 2026

## read next

- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**openclaw vs opencode** openclaw can start opencode from chat.](https://dusk.bot/vs/openclaw-vs-opencode)
- [**opencode vs cursor (now grok build)** what you keep when the owner changes.](https://dusk.bot/vs/opencode-vs-cursor)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
