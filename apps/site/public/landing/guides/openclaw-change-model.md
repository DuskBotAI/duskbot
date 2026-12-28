---
title: "How to change the model in OpenClaw for one chat or for good"
description: "Switch models in one OpenClaw chat or set a new default. Fix “model is not allowed” and add a fallback before you hit a rate limit."
url: https://dusk.bot/guides/openclaw-change-model
---

# how do i change the model in openclaw?

send `/model list` in openclaw chat to see providers, then `/models openai` for openai’s model ids. [16] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-change-model#how-made)

use `/model openai/gpt-5.4 -s` for this chat only, replacing the example id with yours. [1] for the shared default, run `openclaw models set <provider/model>` in your terminal. replace the whole bracketed part with the same id. [16]

## which model command should i use?

**try the model in one chat before changing a default.** the new default applies to future chats that inherit it. existing chats and scheduled jobs that follow it switch on their next run. [1] [17]

openclaw added the choice of chat, agent or shared default in 2026.8.1. [14] changing a default from chat takes owner or admin access. use your full model id in place of `openai/gpt-5.4` or the bracketed text below. [2]

| what you want | where | command | what changes |
| --- | --- | --- | --- |
| try a model [2] | chat | `/model openai/gpt-5.4 -s` | only this session |
| undo the trial [1] [8] | chat | `/model default -s` | this session follows the agent’s default again |
| set one agent’s default [2] [4] | chat | `/model openai/gpt-5.4 -a` | changes this chat and gives the agent its own primary model. it now uses only its own fallbacks, if any |
| set the shared default from chat [2] | chat | `/model openai/gpt-5.4 -g` | this chat and the shared default |
| set the shared default from the terminal [1] [3] | terminal | `openclaw models set <provider/model>` | the shared default. chats with their own model keep it |
| see the backups [1] [3] | terminal | `openclaw models fallbacks list` | shows the shared list in order without editing it |

see also: [openclaw commands](https://dusk.bot/guides/openclaw-commands), [openclaw home assistant](https://dusk.bot/guides/openclaw-home-assistant)

## how do i switch models for one chat?

**send the model command as a separate message with `-s` at the end.** [12] without a flag, openclaw changes only this session by default. [16] the flag keeps the change here even if someone set `agents.defaults.modelSelectionScope` to `agent` or `global` in settings. [17]

pick a chat you’re comfortable sharing with the new provider. openclaw sends the whole conversation if it’s short, or a shortened version if it’s long. the full transcript stays in the session. [4]

pick your model when you start the chat if you can. switching later loses the provider’s prompt cache, so the next reply can take longer and cost more. [16] if the chat already has messages, the control ui asks before switching to a hosted model. [16]

send these lines one at a time. for another provider, replace `openai` on the second line. copy a full id from the results for the third line. [1] [2]

```
/model list
/models openai
/model openai/gpt-5.4 -s
```

ask a question that needs no tools. by default, openclaw can run commands on the gateway computer without asking the trusted owner first. [18] [15] after you get a reply, send `/status` to see which model answered. [19]

## how do i set the default model in openclaw?

**make sure your chosen model answered before you save it.** in the dashboard, open **Settings → Models** and choose it in the **Model** row. the form saves automatically. [1] [5]

for the terminal route, use the computer running your [openclaw gateway](https://dusk.bot/guides/openclaw-architecture) service. [12] replace `<provider/model>` including the brackets. the second command reads back the shared setting. [16] [6]

```
openclaw models set <provider/model>
openclaw config get agents.defaults.model --json
```

look for your model id under `primary` in the result. the first command writes `agents.defaults.model.primary` for agents that follow the shared default. [16] [3]

by default, the gateway loads model changes for the next turn. if you turned off automatic reloading by setting `gateway.reload.mode` to `off` in your config, you’ll need to [restart the gateway](https://dusk.bot/guides/restart-openclaw) yourself. [13]

## why is openclaw still using the old model?

**compare the saved default, the chat’s choice and the model that answered.** the terminal command `openclaw models status` leaves out your chat’s own choice. send `/model status` in that chat to see it. [3] [12]

- **only the test chat switched.** if openclaw couldn’t save the new default, the chat can still use your pick. read back the shared setting before you count on it elsewhere. [20] [6]
- **one agent still uses the old model.** run `openclaw models status --agent <agentId>` with that agent’s id to see its default. [3] to restore the shared setting, open **Settings → Agents → Overview → Model selection** and choose **Inherit default**. picking the same model by name pins that agent to it, even when the shared default changes later. [21]
- **one chat still uses the old model.** sending `/new` or `/reset` alone keeps the model you picked. send `/model default -s` to clear that choice. openclaw keeps the account if it works with the default. [16] [1]
- **the right model is selected but another one replied.** a fallback can answer without changing your selection. send `/status` after the reply to see both names. [4]

## how do i fix “model is not allowed”?

**pick a permitted model from `/model list` or add the exact id to the list named in the error.** setting a model as the default doesn’t add it to the list. [16] [1]

```
Model override "provider/model" is not allowed by agents.defaults.modelPolicy.allow.
```

if you manage the gateway, run `openclaw config file` to find the active file. the usual path is `~/.openclaw/openclaw.json` on the gateway computer. [7]

1. find `agents.defaults.modelPolicy.allow` in the file. if `agents.entries.*.modelPolicy.allow` exists for your agent, that list takes priority. edit it instead. [8]
2. add the full id in quotes alongside the existing entries. for example, add `"openai/gpt-5.4"` for that model alone. deleting the shared list or setting it to `[]` allows any model under that policy. [16] [1]
3. save and run `openclaw config validate` in the terminal. fix any errors, then retry your chat command. [22] [7]

`agents.defaults.models` holds aliases and model settings. adding the id there won’t change the allowlist. [8]

## how do i add a fallback before i hit a limit?

**choose a backup you can already use on another account or provider.** if the first account runs out of credit, a different model on that same account can hit the same block. [4]

openclaw can send chat history to the backup automatically. another provider can charge its own rates. a backup can run even if it’s outside the list of models you can select by hand. [4] [10]

the shared list lives at `agents.defaults.model.fallbacks` in your config. [3] run the first command to see it. replace `<model-or-alias>` in the second with the backup’s full id, such as `anthropic/claude-sonnet-4-6` for an account with access. [23] [4]

```
openclaw models fallbacks list
openclaw models fallbacks add <model-or-alias>
openclaw models status
```

look for the backup and its sign-in details in the last command’s output. **Model route issues** can flag missing credentials. [23] [3]

**set a separate backup if the agent has its own primary model.** it won’t inherit the shared list. [21] under **Settings → Agents → Overview → Model selection**, open **More settings** and choose **Edit fallback chain** in the **Fallback model** row. **No fallback model** or `fallbacks: []` turns backups off for that agent’s chats. [5] [4]

## what if i’ve already hit a rate or spending limit?

**select “Choose another model” on the error card to switch now.** for a usage limit, leaving the web chat open lets openclaw retry once when the limit resets. switching models cancels that retry. [9]

the web app shows **Trying fallback model…** when an attempt starts. wait for a reply before you assume it worked. if the switch fails mid-task, see what the agent already did before trying again. [10]

- **temporary rate limit.** openclaw retries the same model first. it can then try another account with that provider before moving through the backups in order. [4]
- **openrouter reports a spending limit.** a `403` can mean the key or workspace has used its budget. signing in again won’t help. openclaw disables the key across all models for 10 minutes. [19] [4] use another provider, wait for the reported reset or ask your administrator to raise the limit. lifetime workspace budgets never reset. [24] [11]
- **one request exceeds the provider’s entire tokens-per-minute limit.** openclaw won’t try a fallback. send `/new` or `/reset` to clear the chat history. if the first message still exceeds the limit, choose a model or provider with a higher limit. [19] [4]

see also: [openclaw openrouter](https://dusk.bot/guides/openclaw-openrouter), [openclaw with gemini](https://dusk.bot/guides/openclaw-gemini)

## questions

### why did openclaw stop picking a model after an update?

releases through 2026.11.6 picked a model automatically. [16] when you upgrade from one of those releases, `openclaw doctor --fix` saves your previous model as `agents.defaults.model.primary`. for openai, this requires openai credentials. [1]

without a primary, openclaw now uses the first configured provider model. if there’s none, normal replies stop. choose a model in **Settings → Models** to resume. [8] [16]

### why is a model missing from the picker?

the picker shows only models that `agents.defaults.modelPolicy.allow` permits. [2] `provider/*` allows every model from that provider. shared gateways also filter by role. [1] refresh with `openclaw models list --refresh` or see hidden models with `openclaw models list --all`. [1] [3]

missing credentials? use **Models → Connect provider**. signing in can add `<provider>/*` if the list hid that provider entirely. [9] [5]

### will a model i pick in chat use my fallbacks?

for a predictable result, send `/model default -s` to use the agent’s default and its configured backups. [1] [4] openclaw’s faq says manual picks get no backup. its failover guide says an api model picked in chat can use backups, while a chat set to claude cli or gemini cli stays there. [12] [4]

### why is the backup still answering after the rate limit cleared?

after a rate limit, openclaw tries the working backup first for 10 minutes after its last use, up to 30 minutes total. changing the selected model or the fallback list ends that preference. [19] [4]

## sources

1. [openclaw model selection, defaults and allowed models](https://docs.openclaw.ai/concepts/models), checked 29 december 2026
2. [openclaw chat commands and model selection flags](https://docs.openclaw.ai/tools/slash-commands), checked 29 december 2026
3. [openclaw terminal commands for models, fallbacks and sign-in status](https://docs.openclaw.ai/cli/models), checked 29 december 2026
4. [openclaw fallback order, limits and conversation history](https://docs.openclaw.ai/concepts/model-failover), checked 29 december 2026
5. [openclaw dashboard settings for shared and per-agent models](https://docs.openclaw.ai/web/control-ui/settings), checked 29 december 2026
6. [openclaw commands to read and validate your settings](https://docs.openclaw.ai/cli/config), checked 29 december 2026
7. [openclaw configuration file and how to edit it](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
8. [openclaw model settings and which chats inherit them](https://docs.openclaw.ai/gateway/config-agents/models), checked 29 december 2026
9. [openclaw web chat model picker and recovery after a usage limit](https://docs.openclaw.ai/web/control-ui/chat), checked 29 december 2026
10. [openclaw 2026.12.17 on backup models and interrupted tasks](https://docs.openclaw.ai/releases/2026.12.17), checked 29 december 2026
11. [openclaw on openrouter spending budgets and 403 errors](https://docs.openclaw.ai/providers/openrouter), checked 29 december 2026
12. [openclaw model switching and account questions](https://docs.openclaw.ai/help/faq-models), checked 29 december 2026
13. [when the openclaw gateway applies model changes](https://docs.openclaw.ai/gateway/configuration/hot-reload), checked 29 december 2026
14. [openclaw 2026.8.1 model selection changes](https://docs.openclaw.ai/releases/2026.8.1/models-and-providers), checked 29 december 2026
15. [openclaw command execution and default approvals](https://docs.openclaw.ai/tools/exec), checked 29 december 2026
16. [openclaw: browse models in chat](https://docs.openclaw.ai/concepts/models.md), checked 28 december 2026
17. [openclaw: who inherits a model change](https://docs.openclaw.ai/gateway/config-agents/models.md), checked 29 december 2026
18. [openclaw docs: security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 28 december 2026
19. [openclaw: model failover](https://docs.openclaw.ai/concepts/model-failover.md), checked 29 december 2026
20. [openclaw: failed default model changes](https://docs.openclaw.ai/tools/slash-commands.md), checked 29 december 2026
21. [openclaw: restore the shared model for an agent](https://docs.openclaw.ai/web/control-ui/settings.md), checked 29 december 2026
22. [openclaw: validate settings](https://docs.openclaw.ai/cli/config.md), checked 29 december 2026
23. [openclaw: add a fallback model](https://docs.openclaw.ai/cli/models.md), checked 28 december 2026
24. [openclaw: openrouter](https://docs.openclaw.ai/providers/openrouter.md), checked 28 december 2026

## read next

- [**what is the best model for openclaw?** compare the cost of the same job on each model.](https://dusk.bot/guides/best-model-for-openclaw)
- [**what is claude code router and do i need it?** see which provider got your request.](https://dusk.bot/guides/claude-code-router)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
