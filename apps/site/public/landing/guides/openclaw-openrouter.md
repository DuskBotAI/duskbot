---
title: "How to set up OpenRouter in OpenClaw with a spending cap"
description: "Set an OpenRouter key limit before OpenClaw makes a request. Pick a model, verify which key paid for the reply and find the budget behind a 403."
url: https://dusk.bot/guides/openclaw-openrouter
---

# how do i use openrouter with openclaw?

set a spending limit on a new api key at `openrouter.ai/keys` before connecting openclaw. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-openrouter#how-made)

run `openclaw onboard --auth-choice openrouter-api-key` and enter that key when asked. [20] fresh setup uses `openrouter/auto` to let openrouter choose the model. [20] if a `403` names a budget, wait for its reset or ask your admin to raise it. [1]

## how do i choose an openrouter model for one chat or by default?

**try a model in one chat with `-s` before changing the shared default.** [21] scheduled jobs can pick up a new default on their next run. [21]

for example, the openrouter catalog id `moonshotai/kimi-k2.6` becomes `openrouter/moonshotai/kimi-k2.6` in openclaw. replace the bracketed parts below, including the brackets. keep the `openrouter/` prefix only once. [1] [7]

| choice | model id | where to set it | which chats change |
| --- | --- | --- | --- |
| automatic routing [1] [7] | `openrouter/auto` | accept the default during fresh openrouter setup | chats that follow the shared default |
| try a model [1] [8] | `openrouter/moonshotai/kimi-k2.6` | in chat, send `/model <model> -s` with the full id | only this session, until you send `/model default -s` or pick another model |
| set a shared default [1] [9] | `openrouter/moonshotai/kimi-k2.6` | run `openclaw models set openrouter/<provider>/<model>` in a terminal | chats and scheduled jobs that inherit the default, from their next run |

## how do i cap spending before openclaw makes a request?

**set the cap before you run setup, because openclaw can send a paid request to verify the connection.** [5] [4]

1. at `openrouter.ai/keys` create a separate api key for openclaw. [1] management keys can't send chat requests. [3]
2. set a credit limit in us dollars. for a one-time test, choose a limit that never resets. [2]
3. for a recurring allowance, choose daily, weekly or monthly. [2]

resets happen at midnight utc, on monday for weekly budgets and on the first of the month for monthly budgets. [2]

if you use the api, call `GET https://openrouter.ai/api/v1/key` with the new key as a Bearer token. [2] [4] look for a number in `limit`, as in this excerpt from openrouter's 10-credit example. [2] [3]

```
{
  "limit": 10,
  "limit_remaining": 10,
  "limit_reset": null
}
```

`null` in `limit_reset` means the allowance never refills. `null` in `limit` means the key has no cap of its own. [2]

leave room for native web search. the model provider's searches can take the key over its cap by one request's search costs. [2]

## where do i put the openrouter key in openclaw?

**enter the key at the setup prompt on the computer running your openclaw gateway.** [1] [18]

for paid models, add credits in openrouter under **Settings > Credits**. each paid request draws on that balance. setting a cap doesn't add credits. [4] [2]

these commands assume [openclaw is installed](https://dusk.bot/guides/openclaw-tutorial) on macos, linux or windows. [5] for security fixes, use node 24.24.0 or newer on 24.x, or 26.15.1 or newer. [22]

by default, openclaw can [run commands on that computer](https://dusk.bot/guides/is-openclaw-safe) without asking. [23] set `tools.exec.mode` to `ask` for approval on commands outside the allowlist. [19] to disable `exec` globally or for one agent, use `tools.deny: ["exec"]` in the config. [23] start with a short question that needs no tools.

by default, setup saves your api key in plain text in an auth profile. [24]

to save a reference instead, first create or edit `~/.openclaw/.env` on the gateway computer so setup and the gateway service can both read it. [25] [18] on a new line, type `OPENROUTER_API_KEY=` and paste your capped key right after the `=`. [20] [18] then add `--secret-input-mode ref` to the command below and choose the environment variable when prompted. [16]

for first setup, run this in a terminal. keep the key out of the command and out of chat. [20] [6]

```
openclaw onboard --auth-choice openrouter-api-key
```

wait for setup to verify the connection with a reply. if the provider step fails, the command exits. fix the error it reports and run it again. [5] [16]

if setup asks **Keep OpenClaw running in the background?**, the default is yes. choosing no keeps the gateway running in that terminal until you press `Ctrl+C` to stop it. [26] [5]

**already running openclaw?** add the key directly with the command below. if you have multiple agents, add `--agent <id>` with the intended agent's id. [1] [6]

```
openclaw models auth login --provider openrouter --method api-key
```

see also: [claude code with openrouter](https://dusk.bot/guides/claude-code-openrouter), [openclaw requirements](https://dusk.bot/guides/openclaw-system-requirements)

## should i use oauth or my api key?

**choose the api key option to use the exact key you capped.** oauth and manual setup both save an api key in `openrouter:default`. [20]

for browser sign-in, the terminal command is `openclaw onboard --auth-choice openrouter-oauth` instead. openclaw doesn't say that oauth reuses a key you've already capped. [1]

fresh onboarding picks `openrouter/auto` for automatic routing. adding a provider to an existing setup normally keeps your current default. [20] [16]

signing in through **Settings → Models → Connect** or private chat leaves model selection to you. [1] use the table to [pick an openrouter model](https://dusk.bot/guides/openclaw-change-model). if a chat still uses your old choice, send `/model default -s` to follow the default again. [20] [27]

## how can i tell which key paid for the reply?

**look for your test request in openrouter's activity history, filtered by api key.** [4]

first run `openclaw models status` to see the default model, backup models and sign-in state. this leaves out any model you picked in chat. [28] [6]

run `openclaw gateway status` to confirm the gateway is listening. if the installed service is stopped, run `openclaw gateway start` and wait for it to be ready. [17]

find your agent id with `openclaw agents list` in the terminal. the test below sends a real request and can spend credits. [5] [4]

replace `<agentId>` with that id and `<model>` with `moonshotai/kimi-k2.6`, including the brackets in each replacement. the model choice applies to this run only. [1] [13]

```
openclaw agent --agent <agentId> --model openrouter/<model> -m "Reply with exactly: KEY-OK"
```

look for `KEY-OK` in the terminal, then match the time and model in **Activity**. [28] [4]

for a chat reply, send `/status` to see if a backup model answered. the account shown for quota can differ from the one that paid. [29] [10]

## why does openclaw keep using my old openrouter key?

**a saved profile takes priority over `OPENROUTER_API_KEY` by default.** [12] [20]

list your saved profiles on the gateway computer. if you have multiple agents, include `--agent <id>` on both commands below. a running gateway tells you when a profile hides an environment key. [6] [12]

```
openclaw models auth list --provider openrouter
```

if `openrouter:default` holds the old key, this replaces it for agents using that profile. enter the capped key at the prompt. the gateway can stay running. [28] [6]

```
openclaw models auth paste-api-key --provider openrouter --profile-id openrouter:default
```

repeat the short test before starting a longer job. if you have other accounts or backup models configured, openclaw can try them after a billing failure. each can have its own costs. [11]

## why did i get a 403 with credits left?

**a budget can block your request even when the account has money left.** [20] [2]

look for the budget name in the message. if you have the api response, read `error.metadata.limit_source` to see which limit stopped you. [2]

| if the value is | what ran out |
| --- | --- |
| `openrouter_guardrail_budget` | a spending limit set by a guardrail for a member or key |
| `openrouter_workspace_budget` | a budget shared across the workspace |
| `openrouter_key_limit` | the key's own allowance |

signing in again won't fix a budget error. wait until `error.metadata.resets_at` or ask your administrator to raise the named limit. a lifetime workspace budget never resets. [1] [2]

openclaw disables the credential for 10 minutes after a billing failure. that timer is separate from openrouter's budget reset. [29] [2]

before a big job, run `openclaw status --usage` to see the key budget and recent usage. [30] [10] add `--agent <id>` if you have several agents and no default. [15]

in `GET /api/v1/key`, `limit_remaining` covers the key alone. `effective_budget.remaining_usd` shows what's left under the budget that will block you first. [2] [2]

## questions

### why does openclaw say the model is not allowed?

pick an allowed model from `/model list` or add its exact id to `agents.defaults.modelPolicy.allow`. leaving that list empty or unset allows every model. [27] [27] if the list hides every openrouter model, signing in can add `openrouter/*` and allow the whole provider. [1] [6]

### what if openrouter returns 402 instead?

read `error.metadata.limit_source` in the response. for `openrouter_in_flight_budget`, wait as long as `Retry-After` says. for `openrouter_credits`, shorten the request or add credits. `openrouter_key_limit` means the key reached its cap. wait for its reset or raise the limit. [2]

### why am i getting a 429 on a new key?

a new key doesn't raise your rate limits. wait before retrying and follow `Retry-After` when present. if a capacity error says `X-Should-Retry: false`, shorten your prompt or request a higher limit. [2]

### what data leaves my computer?

openrouter forwards requests to the model provider. it logs times, models and token counts by default. prompt logging is opt-in. [4] model training is off by default. openrouter skips providers that log prompts or whose policies it can't confirm unless you turn on model training in privacy settings. [4] **Retention and Training** providers may then train on your messages. [4]

openclaw sends update checks, install counts and update results to its telemetry service. cloudflare adds your approximate location to each recorded update check, even with `DO_NOT_TRACK=1`. the service keeps those records for three months. [31] `update.checkOnStart: false` stops gateway telemetry and automatic updates. [14]

## sources

1. [openclaw openrouter setup, model ids and spending errors](https://docs.openclaw.ai/providers/openrouter), checked 29 december 2026
2. [openrouter key limits, budget resets and error codes](https://openrouter.ai/docs/api/reference/limits), checked 29 december 2026
3. [openrouter management keys and credit limit examples](https://openrouter.ai/docs/guides/overview/auth/management-api-keys), checked 29 december 2026
4. [openrouter credits, activity filters and data policies](https://openrouter.ai/docs/faq), checked 29 december 2026
5. [openclaw onboarding and connection verification](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
6. [openclaw model commands and replacing a saved openrouter key](https://docs.openclaw.ai/cli/models), checked 29 december 2026
7. [openclaw model selection, restrictions and session choices](https://docs.openclaw.ai/concepts/models), checked 29 december 2026
8. [openclaw model switches and shared sign-in profiles](https://docs.openclaw.ai/help/faq-models), checked 29 december 2026
9. [openclaw model defaults for chats and scheduled jobs](https://docs.openclaw.ai/gateway/config-agents/models), checked 29 december 2026
10. [openclaw usage readings for openrouter accounts and keys](https://docs.openclaw.ai/concepts/usage-tracking), checked 29 december 2026
11. [openclaw billing failures, account changes and backup models](https://docs.openclaw.ai/concepts/model-failover), checked 29 december 2026
12. [how openclaw chooses between saved keys and environment variables](https://docs.openclaw.ai/auth-credential-semantics), checked 29 december 2026
13. [openclaw terminal requests with a model for one run](https://docs.openclaw.ai/cli/agent), checked 29 december 2026
14. [openclaw telemetry defaults and controls](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
15. [openclaw usage commands for a selected agent](https://docs.openclaw.ai/cli/status), checked 29 december 2026
16. [openclaw setup with an existing model and provider errors](https://docs.openclaw.ai/start/wizard-cli-reference), checked 29 december 2026
17. [openclaw gateway startup and first reply](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
18. [openclaw provider keys on the gateway computer](https://docs.openclaw.ai/gateway/authentication), checked 29 december 2026
19. [openclaw command approval modes and how to disable exec](https://docs.openclaw.ai/tools/exec), checked 29 december 2026
20. [openclaw: openrouter](https://docs.openclaw.ai/providers/openrouter.md), checked 28 december 2026
21. [openclaw: model selection scope](https://docs.openclaw.ai/gateway/config-agents/models.md), checked 29 december 2026
22. [openclaw: node compatibility](https://docs.openclaw.ai/install/node-compatibility.md), checked 29 december 2026
23. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
24. [openclaw: onboarding credential storage](https://docs.openclaw.ai/start/wizard-cli-reference.md), checked 29 december 2026
25. [openclaw: environment variables](https://docs.openclaw.ai/help/environment.md), checked 29 december 2026
26. [openclaw: background service choice](https://docs.openclaw.ai/start/onboarding.md), checked 29 december 2026
27. [openclaw: return a chat to the default model](https://docs.openclaw.ai/concepts/models.md), checked 28 december 2026
28. [openclaw: cli reference](https://docs.openclaw.ai/cli/models.md), checked 28 december 2026
29. [openclaw: model failover](https://docs.openclaw.ai/concepts/model-failover.md), checked 29 december 2026
30. [openclaw: openrouter usage and key budget](https://docs.openclaw.ai/concepts/usage-tracking.md), checked 29 december 2026
31. [openclaw: update check location and retention](https://docs.openclaw.ai/gateway/telemetry.md), checked 29 december 2026

## read next

- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**how much does openrouter cost?** each standard card top-up has a minimum fee.](https://dusk.bot/ai-plans/openrouter)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
