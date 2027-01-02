---
title: "How to use Claude Code with OpenRouter and verify the setup"
description: "Set up Claude Code with OpenRouter, see which key to leave blank and verify the charge in Activity. Find out why Remote Control and dictation stop working."
url: https://dusk.bot/guides/claude-code-openrouter
---

# how do i use claude code with openrouter?

point claude code at openrouter with `ANTHROPIC_BASE_URL=https://openrouter.ai/api`. put your openrouter key in `ANTHROPIC_AUTH_TOKEN` and set `ANTHROPIC_API_KEY=""`. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-openrouter#how-made)

restart claude code and use `/status` to confirm the address and key name. after your first prompt, openrouter activity shows which model answered and what you paid. [1]

## which settings connect claude code to openrouter?

openrouter is an api gateway. claude code can send requests straight to it, so you don't need to install a separate router app. [1]

| claude code setup | setting or step | what matters |
| --- | --- | --- |
| previous sign-in [1] [2] | `/logout` once inside claude code | clears the saved login and key approval. skip if you never signed in |
| openrouter key [1] | `OPENROUTER_API_KEY` | load your openrouter key first |
| gateway [1] | `ANTHROPIC_BASE_URL` | `https://openrouter.ai/api` without `/v1` |
| key to send [1] | `ANTHROPIC_AUTH_TOKEN` | `"$OPENROUTER_API_KEY"` in bash or zsh |
| key to clear [1] | `ANTHROPIC_API_KEY` | `""` with nothing between the quotes |
| after restarting [1] [2] | `/status` in claude code | both `https://openrouter.ai/api` and `ANTHROPIC_AUTH_TOKEN` |
| after a prompt [1] | model and spend in openrouter activity | usage is billed to your openrouter credits |
| model support [1] [3] | claude models | openrouter guarantees compatibility only when anthropic serves the request |
| unavailable features [2] | remote control and voice dictation | to restore both, remove the gateway key and url, then sign in to claude.ai |

see also: [openclaw openrouter](https://dusk.bot/guides/openclaw-openrouter)

## what do i paste into the terminal?

paste the exports into bash or zsh, then launch [claude code](https://dusk.bot/guides/install-claude-code) from that same terminal. on windows, use bash in wsl. commands from the docs, read 28 december 2026. [1] [2]

if you've signed in to anthropic before, openrouter recommends signing out once inside claude code. this clears your saved login and any prior api key approval. then quit claude code. [1] [2]

```
/logout
```

get your key from **api keys** in openrouter settings. pasting a key into a command can save it in shell history. use your keychain or secrets manager to load `OPENROUTER_API_KEY` if you can. [1] [12]

on macos, if you saved the key in keychain under `openrouter`, load it like this. [1]

```
export OPENROUTER_API_KEY="$(security find-generic-password -s openrouter -w)"
```

if you still need to set `OPENROUTER_API_KEY` by hand, replace everything between the quotes. [1]

```
export OPENROUTER_API_KEY="<your-openrouter-api-key>"
```

copy these lines as they are. leave the last pair of quotes empty even if you signed out. [1]

```
export ANTHROPIC_BASE_URL="https://openrouter.ai/api"
export ANTHROPIC_AUTH_TOKEN="$OPENROUTER_API_KEY"
export ANTHROPIC_API_KEY=""
```

launch claude code in an empty folder for the first prompt. in claude code 2.1.283 and later, interactive terminals start in auto mode by default when available. that lets claude code edit files and run commands without asking each time. [4]

```
claude
```

## how do i know claude code is using openrouter?

look for both the address and the key name inside claude code. the address alone can't tell you who pays. [3]

```
/status
```

for the openrouter credit setup, these are the two lines you want. [1]

```
Auth token: ANTHROPIC_AUTH_TOKEN
Anthropic base URL: https://openrouter.ai/api
```

if the address is missing, claude code didn't pick up your gateway setting. if you see the right address but **login method** names your claude account, the saved login is still active. quit and restart claude code from the terminal where you set the variables. [1] [2]

when both lines match, close the panel and ask claude for a one-word reply. find the request and model in **activity** on openrouter. [1]

on a busy account, choose **1 hour** and group by **api key**. open **spend** to see how many [openrouter credits](https://dusk.bot/ai-plans/openrouter) that key used in the minute you sent the prompt. [11]

see also: [claude code environment variables](https://dusk.bot/guides/claude-code-environment-variables)

## why leave the anthropic api key blank?

signing out of claude code leaves any old anthropic key in your shell. setting `ANTHROPIC_API_KEY` to an empty string keeps claude code from sending that key. [1]

openrouter expects the key in the `Authorization` header. claude code sends `ANTHROPIC_AUTH_TOKEN` there as a bearer token. a key in `ANTHROPIC_API_KEY` goes in a different header, `x-api-key`. [2] [1]

a blank **auth token** breaks the connection. the shell copies the value of `OPENROUTER_API_KEY` as soon as you set `ANTHROPIC_AUTH_TOKEN`. if you loaded the key later, repeat the exports and restart claude code. [1]

## why do i get a 401, a 404 or a missing model?

start with the key for a `401` and the address for a `404`. a missing model can point to a login conflict. [1] [2]

- **401 after editing settings.** the gateway rejected the key. claude code treats `$OPENROUTER_API_KEY` in a settings file as literal text. a value in the file's `env` block overrides the shell. look for a conflicting entry in `~/.claude/settings.json` or `.claude/settings.local.json` before replacing your key. [1] [2]
- **404 on the first message.** claude code adds `/v1/messages` itself. a base url ending in `/api/v1` produces `/api/v1/v1/messages`. end the base url at `/api` instead. [1]
- **model not found after switching accounts.** if the status panel names `ANTHROPIC_API_KEY`, signing out again won't help. look for an old key in your shell profile and make sure the empty value comes last. [1]

## what stops working with an openrouter key?

remote control and voice dictation are unavailable with a gateway key. [2] voice dictation needs your claude.ai login for transcription. [remote control from your phone](https://dusk.bot/claude-code-from-your-phone) also requires you to remove the openrouter base url. [2]

an openrouter key alone won't sign you in to [claude code channels](https://dusk.bot/guides/claude-code-channels). channels require a claude.ai login or an anthropic console api key. [14] ultrareview runs in anthropic's cloud and needs a claude.ai login. [15]

to switch back, open a fresh terminal without the gateway exports. if you saved the key and address in a profile or settings file, remove those entries first. start claude code and sign back in. [2] [5]

```
/login
```

## how do i pick an openrouter model in claude code?

turn on model discovery in the same terminal before starting claude code. [1]

```
export CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1
```

restart claude code and open the picker. openrouter shows a selection from its catalog. [1]

```
/model
```

choosing sonnet still leaves openrouter a choice of providers. to prefer anthropic and keep backups, put anthropic first in an openrouter preset and use that preset as your model. if you allow only anthropic in privacy settings, you lose other backup providers across that account or workspace. [1]

if you want sonnet for coding and opus for [subagents](https://dusk.bot/guides/claude-code-subagents), set these defaults before launch. choose sonnet in the main session. [1]

```
export ANTHROPIC_DEFAULT_SONNET_MODEL="~anthropic/claude-sonnet-latest[1m]"
export CLAUDE_CODE_SUBAGENT_MODEL="~anthropic/claude-opus-latest[1m]"
```

keep `[1m]` on these names. without it, claude code assumes a smaller context window and summarizes the conversation early. [1]

an `unrecognized_model` warning about a `~anthropic` name can come from claude code's local model list. if the prompt succeeds, look in openrouter activity to see which model answered. [1]

## where does my code go?

openrouter sends your prompt and any code in it to the provider that runs the model. [10] the standard openrouter address uses global routing. if your code must stay in a specific country, don't use the address above. [8]

openrouter records usage details. prompt logging and use of your prompts to improve openrouter are off by default. openrouter can still keep content flagged as child abuse material. it also sorts a small sample of prompts into categories, stored anonymously. [6]

some models run on safety retention endpoints. there, openrouter or the provider may keep any prompt or reply to prevent abuse. pick **zdr only** in openrouter's privacy settings to leave those out. [6]

providers have separate storage and training policies. in openrouter privacy settings, opt out of providers that train on your data. [7]

claude code can still send usage metrics to anthropic and third-party logging services outside the gateway. set `DISABLE_TELEMETRY=1` to stop those metrics. this also stops claude code from fetching feature flags, which can keep remote control off after you switch back. [9]

## questions

### do openrouter credits count against my claude plan limit?

no. when you put the openrouter key in `ANTHROPIC_AUTH_TOKEN`, openrouter charges your credits. on its standard pay-as-you-go plan, buying credits by card adds a 5.5% fee, with a minimum of $0.80. [13] your claude plan limits don't apply to those requests. [1] [3]

openrouter also offers a separate setup that keeps your claude.ai login active. eligible anthropic requests use your plan and stop at its limit. regional routing, zero data retention and hipaa requests still use credits. [5]

### can i use any openrouter model with claude code?

no. the picker can list models from other companies. anthropic doesn't support using claude code with non-claude models. [3] openrouter guarantees compatibility only for claude models served by anthropic itself. [1]

### why does claude code forget openrouter in a new terminal?

a new terminal starts without the values you set in the previous one. to keep the setup, add the gateway lines to `~/.zshrc` or `~/.bashrc` after your keychain loads the key. keep the secret itself out of shared files. the native claude code install skips project `.env` files. [1] [2]

## sources

1. [openrouter's claude code setup, model settings and troubleshooting](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration.md), checked 28 december 2026
2. [anthropic on gateway credentials, status and feature limits](https://code.claude.com/docs/en/llm-gateway-connect), checked 28 december 2026
3. [anthropic on model support and subscription billing behind a gateway](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
4. [claude code permission modes and terminal defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
5. [openrouter's separate subscription setup and billing exceptions](https://openrouter.ai/docs/cookbook/coding-agents/bring-your-own-subscription), checked 28 december 2026
6. [what openrouter saves about requests](https://openrouter.ai/docs/guides/privacy/data-collection), checked 28 december 2026
7. [openrouter provider logging and training controls](https://openrouter.ai/docs/guides/privacy/provider-logging), checked 28 december 2026
8. [openrouter global and regional routing](https://openrouter.ai/docs/guides/features/in-region-routing), checked 28 december 2026
9. [claude code usage metrics and how to turn them off](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
10. [openrouter privacy policy on sharing inputs with model providers](https://openrouter.ai/privacy), checked 28 december 2026
11. [openrouter activity filters and spend by api key](https://openrouter.ai/docs/cookbook/administration/activity-export), checked 28 december 2026
12. [zsh on saving commands in shell history](https://zsh.sourceforge.io/Doc/Release/Parameters.html), checked 28 december 2026
13. [openrouter on fees for buying credits](https://openrouter.ai/docs/faq), checked 28 december 2026
14. [claude code help: channels](https://code.claude.com/docs/en/channels), checked 28 december 2026
15. [claude code help: ultrareview](https://code.claude.com/docs/en/ultrareview), checked 28 december 2026

## read next

- [**what is claude code router and do i need it?** see which provider got your request.](https://dusk.bot/guides/claude-code-router)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
