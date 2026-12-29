---
title: "Hermes Agent vs OpenCode for daily briefs and code fixes"
description: "Compare a scheduled Hermes brief with an OpenCode session. Use the same local model in both and see which file changes need your approval."
url: https://dusk.bot/vs/hermes-agent-vs-opencode
---

# hermes agent vs opencode

choose hermes agent for a morning brief in chat. its gateway starts the job on schedule. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/hermes-agent-vs-opencode#how-made)

choose opencode to trace a failing test and edit your project from the terminal. [9] [12] both are open source. [1] [2] both let you choose a hosted model or run one locally. [6] [7]

## the short version

### pick hermes agent if

- you want one catch-up report when the gateway comes back after an outage. [26]
- you want a review to wait until the tasks it depends on are done. [8]

### pick opencode if

- you want to move from a plan to a patch in the same terminal session. [9] [12]
- you want to undo a change and get your original request back to edit. [12]

## what changes if i use the same model in both?

|  | Hermes Agent | OpenCode |
| --- | --- | --- |
| who starts the work [3] [4] | the gateway runs your saved brief when it's due | you open the project or a script sends a prompt |
| built-in scheduling [3] [4] [5] | yes, ask in chat or use a cron expression | unknown for v2. the github actions schedule example is for v1 |
| starting folder [3] [12] | the gateway's working directory unless you set `--workdir` | the folder where you start opencode |
| model choice [6] [7] [23] | choose a provider or your own server with `hermes model` | use `/connect` for a provider or select a local model with `/models` |
| parallel work [8] [9] | kanban tasks can run in separate git worktrees | background subagents report back to the main session |
| file access by default [10] [11] | file tools can write outside the project, with some protected paths | `build` can edit files outside the project without asking |

## how do i get a morning brief from hermes?

**ask in the chat where you want the brief and leave the hermes gateway running. [3] [27]**

run `hermes gateway setup` and choose your messaging app. [25] to make a chat your home channel, send `/sethome` there. [28]

say your nightly tests save a report on the gateway computer. give hermes the full path in a connected messaging app. ask for each failed test and its first error every morning at 9. include the report date so an old file is easy to spot. [3]

- request file access for the job. confirm the time and recipient on the approval card. [3]
- run `hermes cron list` and look for `[active]` beside the job. times default to the agent's time zone. [13] [3]
- run `hermes cron status` to see when the scheduler last ran. [26]

if the gateway is down, run `hermes gateway` in the foreground or [keep it running on a server](https://dusk.bot/guides/hermes-agent-vps). [13]

on linux, `hermes gateway install` installs a user service. on macos it installs a launchd service. [28] for a linux server that should start the gateway at boot, use `sudo hermes gateway install --system` instead. [28]

by default, a recurring brief catches up once after an outage. add `--catch-up off` to `hermes cron create` to skip that job's missed runs past the grace period. [3] [26]

command-line jobs skip the approval card and save results in `~/.hermes/cron/output/` by default. hermes keeps the newest 50 files per job. [3] [26]

## why did my brief go missing or cover the wrong project?

**each run starts fresh. give the job its own project folder and tell it where to send the result. [26] [13]**

run `hermes cron doctor` to separate timing problems from failed deliveries. [3]

| what you see | what to do |
| --- | --- |
| ignored `AGENTS.md` | set `--workdir` to the project's absolute path. the folder must exist. [26] [3] |
| `Overdue:` | look for a stopped gateway before starting another run. [3] |
| `delivery_failed` | the job ran. read the reason in `hermes cron list` and verify the destination. [26] [13] |

an early manual run can send another message or change files. the scheduled run still happens. [26]

## can opencode start work on a schedule too?

**a script can start opencode. the v2 terminal guide doesn't say if opencode has a built-in scheduler. [4]**

by default, opencode v2 can edit files outside your project and run shell commands without asking. [11] for an unattended report, set `edit` and `shell` to `deny` for `*` in `opencode.jsonc` first. [11]

if you already schedule scripts, run `opencode run "Explain this repository"` from the project directory. it prints the answer without opening the interactive session. [4]

the github actions guide covers opencode v1. a scheduled workflow requires a `prompt` and runs without a user permission check. look in the logs and pull requests for results. [5]

## how do i trace a failing test in opencode?

**use `plan` to investigate, then switch to `build` for edits. [9]**

1. run `opencode` in the project folder. it defaults to **Build**. use `/agents` to choose **Plan**. [12] [9]
2. type `@` and select the test file. use a range like `@src/auth.ts#20-45` to narrow it down. [12]
3. ask opencode to use **Explore** to trace the code the test calls. [9]

**Explore** reports back from a separate session. a subagent has its own permissions and can have more access than its parent. [9] [9]

to work in a separate git worktree, press **Ctrl+O**, then **Right** on the project. press **Ctrl+N** to create it. [12] choose [hermes kanban](https://dusk.bot/guides/hermes-agent-kanban) for tasks that need to survive restarts or wait for a reviewer. [8]

## can opencode edit files outside my project without asking?

**yes. opencode v2 allows outside edits and shell commands by default in `build` mode. [11] [11]**

the read tool asks before opening `.env` or `.env.` files and allows `.env.example` files. **Plan** blocks ordinary edits through file tools. shell commands still have your file and network access. [11]

to get a prompt for outside access and shell commands, add these rules to your project's `opencode.jsonc` file. put these broad rules first in `permissions`. keep exceptions like a `git push *` deny after them. the last match wins. [20] [11]

```
{
  "permissions": [
    { "action": "external_directory", "resource": "*", "effect": "ask" },
    { "action": "shell", "resource": "*", "effect": "ask" }
  ]
}
```

keep both rules. opencode can't always tell which folders a shell command will touch. choose **Allow once** to approve only the pending request. [11] [11]

in hermes, a separate model call reviews risky local commands in the default `smart` mode. [29] by default, scheduled jobs block commands that need human approval. they can still push to branches other than `main` or `master` if they have access. [10] [30]

## can both use the same local model without an api key?

**yes. both can use the same local ollama server. [6] [7]**

with ollama running, use `ollama list` to find a model you've downloaded. pick one with tool support for file edits. [24] [6]

- in a terminal, run `hermes model` and choose **Custom endpoint (self-hosted / VLLM / etc.)**. enter `http://localhost:11434/v1` as the address. skip the key, leave api mode blank for automatic detection and enter the model name. [6]
- in opencode, run `/models` to find it. opencode lists only ollama models that report the `completion` capability. [7] [7]

if opencode lists it but hermes refuses to start, look at the `CONTEXT` column in `ollama ps` while the model is loaded. hermes needs at least 64,000 tokens for tool use. [6] [31]

a larger window needs more memory. if you start ollama by hand, use `OLLAMA_CONTEXT_LENGTH=64000 ollama serve` to set the window on the server. [14]

for that setup, enter `64000` as the context length in the hermes custom endpoint wizard. ollama's `/api/show` reports the model's maximum, which can exceed the `num_ctx` you're running. [1] [32]

## does choosing opencode in hermes start the coding agent?

**no. choosing an opencode provider in `hermes model` routes model requests to opencode. hermes still runs the task. [22] [23]**

**OpenCode Zen** charges by usage. **OpenCode Go** uses a subscription. opencode's free-tier chat models work only inside opencode. [22] [15]

for code reviews, hermes ships a separate `opencode` skill that calls the opencode command line. it's off by default. [33] [17]

find it with `hermes skills browse --source official` in your terminal. [18] the install command is `hermes skills install official/<category>/<skill>` with `autonomous-ai-agents` as the category and `opencode` as the skill. [17]

see also: [openclaw vs opencode](https://dusk.bot/vs/openclaw-vs-opencode), [opencode vs pi](https://dusk.bot/vs/opencode-vs-pi)

## how we checked

we compared reporting a failed test with fixing it. we read both projects' guides on 29 december 2026 and separated opencode's v1 github example from v2. we didn't run either app.

## questions

### what happens if the main hermes model fails?

backups are optional. after repeated rate limits or server errors, hermes tries them in the order you set. a cloud backup can receive the conversation and charge for reading it again. [16] use `hermes fallback add` to choose a backup and `hermes fallback check` to verify credentials without a model request. [34] [35]

### does undo restore my files in both apps?

in hermes, `/undo` rewinds chat only. v2 checkpoints are off by default. use `hermes chat --checkpoints` before edits and `/rollback` to list saved versions. [19] [36] opencode uses snapshots for file recovery. `/undo` reverts the last prompt and its work. use `/redo` before sending another prompt to restore it. [12] [20]

### where do my prompts go and can they train a model?

hermes stores chats locally in `~/.hermes/` and sends prompts to your chosen provider. [1] opencode console hosts models in the us and eu. openai, anthropic and xai keep api requests for 30 days. [15] google keeps them for up to 55 days. [15]

during their free periods, tidepool alpha free and iceman free keep your data and use it to improve their models. [15] big pickle and flint 1.1 free may also use it for model improvement. [15]

### does hermes share usage statistics?

sending usage metrics to nous is off by default. choose **No thanks** during terminal setup to keep it off. use `hermes setup telemetry` to change your choice later. [21]

## sources

1. [hermes agent license and local data](https://hermesagent.com/docs/reference/faq), checked 29 december 2026
2. [opencode introduction](https://opencode.ai/docs/), checked 29 december 2026
3. [hermes job setup, folders and delivery](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
4. [opencode in the terminal and in scripts](https://opencode.ai/docs/cli), checked 29 december 2026
5. [opencode v1 github actions events](https://opencode.ai/docs/github), checked 29 december 2026
6. [hermes providers and local ollama setup](https://hermesagent.com/docs/integrations/providers), checked 29 december 2026
7. [opencode providers and local model discovery](https://opencode.ai/docs/providers), checked 29 december 2026
8. [hermes kanban workspaces and dependencies](https://hermesagent.com/docs/user-guide/features/kanban), checked 29 december 2026
9. [opencode agents and background work](https://opencode.ai/docs/agents), checked 29 december 2026
10. [hermes command approvals and file access](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
11. [opencode v2 permissions and saved approvals](https://opencode.ai/docs/permissions), checked 28 december 2026
12. [opencode project folders, file references and undo](https://opencode.ai/docs/tui), checked 29 december 2026
13. [hermes job status and delivery problems](https://hermesagent.com/docs/guides/cron-troubleshooting), checked 29 december 2026
14. [ollama context size and memory requirements](https://docs.ollama.com/context-length), checked 29 december 2026
15. [opencode console billing and data use](https://opencode.ai/docs/zen), checked 29 december 2026
16. [hermes backup providers and retry rules](https://hermesagent.com/docs/user-guide/features/fallback-providers), checked 29 december 2026
17. [hermes optional opencode skill](https://hermesagent.com/docs/reference/optional-skills-catalog), checked 29 december 2026
18. [browsing official hermes skills](https://hermesagent.com/docs/user-guide/features/skills), checked 29 december 2026
19. [hermes checkpoints and file recovery](https://hermesagent.com/docs/user-guide/checkpoints-and-rollback), checked 29 december 2026
20. [opencode project settings and snapshots](https://opencode.ai/docs/config), checked 29 december 2026
21. [hermes metrics and consent](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
22. [hermes setup and opencode provider keys](https://hermesagent.com/docs/getting-started/quickstart), checked 29 december 2026
23. [hermes model setup and command reference](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
24. [hermes local models and tool support](https://hermesagent.com/docs/guides/local-ollama-setup), checked 29 december 2026
25. [hermes messaging setup and home channels](https://hermesagent.com/docs/user-guide/messaging), checked 29 december 2026
26. [hermes: missed recurring jobs](https://hermesagent.com/docs/user-guide/features/cron.md), checked 29 december 2026
27. [hermes: scheduled jobs and the gateway](https://hermesagent.com/docs/guides/cron-troubleshooting.md), checked 29 december 2026
28. [hermes: home channel](https://hermesagent.com/docs/user-guide/messaging.md), checked 28 december 2026
29. [hermes: configuration](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026
30. [hermes: unattended repository writes](https://hermesagent.com/docs/user-guide/security.md), checked 29 december 2026
31. [hermes: model requirements](https://hermesagent.com/docs/getting-started/quickstart.md), checked 29 december 2026
32. [hermes: matching ollama context length](https://hermesagent.com/docs/reference/faq.md), checked 29 december 2026
33. [hermes: optional opencode skill](https://hermesagent.com/docs/reference/optional-skills-catalog.md), checked 29 december 2026
34. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
35. [hermes: checking backup models](https://hermesagent.com/docs/user-guide/features/fallback-providers.md), checked 29 december 2026
36. [hermes: enabling file checkpoints](https://hermesagent.com/docs/user-guide/checkpoints-and-rollback.md), checked 29 december 2026

## read next

- [**what’s the best model for hermes agent?** side jobs go on the bill too.](https://dusk.bot/guides/best-model-for-hermes-agent)
- [**opencode vs cursor (now grok build)** what you keep when the owner changes.](https://dusk.bot/vs/opencode-vs-cursor)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**should i use codex or opencode with chatgpt plus?** switching tools won't reset your limit.](https://dusk.bot/ai-plans/codex-vs-opencode)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
