---
title: "Claude Code Router setup, routing rules and fallback models"
description: "Set up Claude Code Router, check which provider received a request and test one routing rule. Compare CCR with Claude Code’s fallback models and OpenRouter."
url: https://dusk.bot/guides/claude-code-router
---

# what is claude code router and do i need it?

**claude code router (ccr) is a local app that sends claude code requests to the model providers you choose.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-router#how-made)

use it if you need rules for different requests or a backup provider after a rate limit. [2] to change claude models, use `/model` instead. [3] anthropic doesn’t support routing claude code to non-claude models. [4]

## when do i need claude code router?

**use ccr when the destination depends on the request.** for example, claude code and codex can share a gateway on your computer. you can change the provider there without editing both tools. [1] [2]

if you only need [openrouter](https://dusk.bot/guides/claude-code-openrouter), connect directly with its api key. [5] here are the options as of 30 december 2026.

| what you want | what to use | what to watch for |
| --- | --- | --- |
| pick a provider based on the request [1] [2] | musistudio’s claude code router, available under the mit licence | ccr uses the first enabled rule that matches. put specific rules above broader ones |
| plan with opus and write code with sonnet [3] | claude code's built-in `opusplan` setting | leaving plan mode switches you to sonnet. you need access to both models |
| try a backup when a model is overloaded [3] [2] | claude code's `--fallback-model` option | claude code won't switch on a rate limit. ccr can |
| use a company gateway [4] | `ANTHROPIC_BASE_URL` and the key your company issues | if you change only the address, requests can still count against your claude plan |
| spend openrouter credits [5] | connect claude code directly to `https://openrouter.ai/api` with an openrouter key | openrouter only guarantees compatibility when anthropic serves the model directly |
| run a model locally [6] [4] | ollama's claude code launcher. pick a local model with tool support | anthropic doesn't support non-claude models through any gateway, including a local one |

see also: [claude code with ollama](https://dusk.bot/guides/claude-code-ollama), [claude code for free](https://dusk.bot/guides/use-claude-code-free)

## how do i set up claude code router with npm?

**install musistudio’s package and start with a profile you open only from ccr.** [1] [7]

anthropic says it doesn't endorse, maintain or audit third-party gateways. [4] every prompt and piece of code you send through ccr passes through it. check the `@musistudio/` prefix before you install. [1]

you’ll need [claude code](https://dusk.bot/guides/install-claude-code) and node.js 22 or newer for the npm version. [1] [7]

leave the host set to `127.0.0.1` so only your computer can reach ccr. the browser link contains a key to your ccr settings. keep it out of screenshots. [8] [9]

run these in a terminal. we checked the commands on 30 december 2026. [1] [8]

```
npm install -g @musistudio/claude-code-router@latest
ccr ui
```

by default, ccr opens the settings page on port `3458` and takes model requests at `http://127.0.0.1:3456`. the settings page can open even when the gateway is down. look for **running** under **server**. [9]

1. in **providers**, choose **add provider**. pick a preset, enter the provider's api key and choose a model. **check connection** sends a real request that can cost tokens. save the provider once it connects. [10]
2. under **api keys**, create a ccr client key. this key lets claude code reach ccr. ccr stores the provider key on your computer, in `~/.claude-code-router` on mac and linux or `%APPDATA%\claude-code-router` on windows. protect that folder and its backups. uninstalling the npm package leaves it there. [8]
3. open **server**. if the gateway isn't running, select **start**. [9]
4. in **agent config**, add a claude code profile. name it `Claude Code - Work` to match the command below. choose **only opened from ccr** and **cli only**. pick your model, enable the profile and save. [7]

launch this profile from your project folder. opening claude code directly keeps your usual settings. [7]

```
ccr "Claude Code - Work"
```

**which key belongs where?**

- **settings in the browser** the private link lets you manage ccr.
- **claude code to ccr** a client key lets an app use the local gateway.
- **ccr to the provider** the provider bills the account behind its api key.

keep all three private. changing the address alone can leave your claude plan active. [9] [4]

## how can i tell which model answered?

**look at resolved provider and resolved model in the request log.** the **request model** field only tells you what claude code asked for. [11]

use a project without private code. ccr can record the prompt, reply and errors. under **settings → logs & observability**, turn on **request logs**. send a short question from the profile, then find it under **logs**. [11]

### why is the log empty?

| what you see | check next |
| --- | --- |
| settings open, no model replies | open **server** and check that the gateway is running. the settings port and model port differ. [9] |
| claude answers, but ccr shows no request | check logging is on. relaunch the enabled profile by name. opening claude directly can skip ccr. [7] [11] |
| yesterday’s request is missing | regular logs stay on your computer for the current day. the next log read or write after local midnight clears the previous day’s entries. [11] |

for a failed request, note the time, request id and status code. keep the request body, response and credentials out of public bug reports. [11]

## how do i send requests for one model to another provider?

**match the model name from the log in a routing rule.** open **routing**. a rule can override a model you picked in claude code. for a main request, the profile default applies when the model name is missing or unrecognized. [2]

1. choose **add** and name the rule. under **condition**, select `request.body`, enter `model` as the field and choose `==` for an exact match. [2]
2. paste the **request model** name as the value. under **rewrite request parameters**, choose **set** for `request.body.model`. enter the new provider and model as `provider/model`. [2]
3. enable the rule and save. send another message with the original model selected. the log should now show the same **request model** and a different **resolved provider**. [2]

### why does my rule keep losing to another one?

suppose two providers both offer the same claude model. you want just that model to go through the second provider. a broader rule already sends every model whose name starts with `claude-` to the first. [2]

| rule order | result for that model |
| --- | --- |
| prefix first, exact match second | the first provider gets the request |
| exact match first, prefix second | the second provider gets it |

ccr uses the first enabled match. move the exact rule above the prefix rule and leave fallback off while checking. compare the **route reason** and **resolved provider** for the same request model before and after the change. [2]

then try a different model with the same prefix. it should still reach the first provider. if both changed, check that you used `==` for the narrow rule. [2]

## can claude code switch to a backup model without ccr?

**yes.** for this session, claude code can try sonnet and then haiku if your main model is unavailable. [3]

```
claude --fallback-model sonnet,haiku
```

claude code tries your main model again on your next message. a rate limit won't trigger that list. `/status` won’t show the list either. watch for a notice when claude code actually switches. [3]

a backup provider can receive your code. choose backups you trust. [2]

when a provider returns `429` for a rate limit, ccr can retry the same model or switch. in **routing**, open **default on failure**. choose **retry** to stay on the model or **fallback targets** to list backups in order. a matching rule's **on failure** setting takes priority. [2]

**a successful reply can hide an error.** with fallback targets, even a provider’s `401` can send the request to the next provider. look at the attempts in the log before concluding the first key works. choose **off** to keep ccr from trying a second provider. [2]

**what happens after a provider returns 429?**

**ccr fallback off**

- ccr sends the request once
- ccr skips the backup list

**retry**

- try the same model again
- respect the provider’s retry delay

**fallback targets**

- try backups in order
- another provider may receive the code

a rule’s failure setting overrides the global choice. these are ccr’s options for a rate limit. [2]

## can i use claude code with deepseek or other models?

**yes.** ccr can send claude code requests to deepseek or gemini. [1] anthropic doesn't support either setup, even through a gateway that accepts claude code's request format. [4]

ollama, an app for running local and cloud models, can launch claude code without ccr. to run the model on your computer, choose a local model with tool support. [6]

```
ollama launch claude
```

ollama recommends you use a 64k or larger context window for bigger repositories. [6] the window determines how much code and conversation the model can see at once. [12]

## how do i use openrouter without claude code router?

**connect claude code directly to openrouter with your openrouter key.** the hosted gateway charges those requests to your [openrouter credits](https://dusk.bot/ai-plans/openrouter). [5]

if you previously signed in with anthropic, openrouter asks you to sign out once in claude code. this clears the saved login. [5]

```
/logout
```

quit claude code. open a bash or zsh terminal where you've already loaded `OPENROUTER_API_KEY`. otherwise `ANTHROPIC_AUTH_TOKEN` will be empty. [5] leave `ANTHROPIC_API_KEY` blank on purpose so an old anthropic key won't interfere. [5]

the last export is optional. it adds openrouter models to the picker. for other shells, use the [openrouter setup guide](https://dusk.bot/guides/claude-code-openrouter). [5]

```
export ANTHROPIC_BASE_URL="https://openrouter.ai/api"
export ANTHROPIC_AUTH_TOKEN="$OPENROUTER_API_KEY"
export ANTHROPIC_API_KEY=""
export CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1
claude
```

inside claude code, open the status screen. [5]

```
/status
```

look for `https://openrouter.ai/api` under **anthropic base url** and `ANTHROPIC_AUTH_TOKEN` under **auth token**. if you see a claude.ai login instead, relaunch from the terminal where you set the key. [5]

a `404` can mean the address contains `/v1` twice. end the address at `/api` because claude code adds `/v1/messages` itself. [5]

## does changing the base url change who pays?

**no. the credential determines who pays.** if you set only `ANTHROPIC_BASE_URL`, claude code can still send your saved claude.ai login through that gateway. your plan limits and billing then apply. [4]

anthropic doesn't allow other developers to collect, store or pass along claude.ai logins, so give ccr an api key instead. [13] use only a gateway you trust. [4]

a gateway key takes those requests off your [claude subscription](https://dusk.bot/guides/claude-subscription-vs-api). the provider bills whoever owns the api key it receives from the gateway. [4]

## questions

### do i need ccr to switch between sonnet and opus?

no. in claude code's `/model` picker, highlight [sonnet or opus](https://dusk.bot/vs/claude-sonnet-vs-opus). press `s` for this session or `enter` to save your choice. for automatic switching, set the model to `opusplan`. claude code uses opus in plan mode and sonnet for edits if your account allows both. [3]

### why does ccr say it can't find my profile?

enable the profile in **agent config**. for duplicate names, use the profile id. the npm launcher is `ccr` and the desktop launcher is `ccr-app`. [8]

### can i choose an openrouter model that's missing from the picker?

yes. for sonnet requests, set `ANTHROPIC_DEFAULT_SONNET_MODEL` to the openrouter model id. openrouter's activity dashboard shows which model answered. [5]

### can i use claude code remote control with a gateway key?

no. remote control and voice dictation are unavailable with a gateway key. to [use claude code from your phone](https://dusk.bot/claude-code-from-your-phone) with remote control, remove the gateway key and `ANTHROPIC_BASE_URL` from the session and sign in with claude.ai. [14]

## sources

1. [musistudio's claude code router repository and quick start](https://github.com/musistudio/claude-code-router), checked 30 december 2026
2. [ccr routing rules, retries and fallback targets](https://ccrdesk.top/en/routing/), checked 30 december 2026
3. [anthropic on model selection, opusplan and fallback models](https://code.claude.com/docs/en/model-config), checked 30 december 2026
4. [anthropic on gateway support and subscription billing](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
5. [openrouter's claude code setup and compatibility notes](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration.md), checked 28 december 2026
6. [ollama's claude code launcher and model requirements](https://docs.ollama.com/integrations/claude-code), checked 28 december 2026
7. [ccr profiles for claude code](https://ccrdesk.top/en/configuration/agents/claude-code/), checked 30 december 2026
8. [ccr command reference and browser access](https://ccrdesk.top/en/guides/cli/), checked 30 december 2026
9. [ccr server addresses and client keys](https://ccrdesk.top/en/configuration/server/), checked 30 december 2026
10. [ccr provider setup and connection checks](https://ccrdesk.top/en/guides/provider/), checked 30 december 2026
11. [ccr request logs and model details](https://ccrdesk.top/en/guides/observability/), checked 30 december 2026
12. [anthropic on what fits in the context window](https://code.claude.com/docs/en/context-window), checked 30 december 2026
13. [anthropic on claude.ai logins and third-party tools](https://code.claude.com/docs/en/legal-and-compliance), checked 30 december 2026
14. [claude code help: llm gateway connect](https://code.claude.com/docs/en/llm-gateway-connect), checked 28 december 2026

## read next

- [**how do i change the model in openclaw?** try it in one chat before you set the default.](https://dusk.bot/guides/openclaw-change-model)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
