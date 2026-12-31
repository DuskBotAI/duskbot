---
title: "Codex config.toml location, example and override order"
description: "Find your Codex settings file on Mac, Linux, Windows or WSL. Copy a starter configuration and see why a model or approval change didn't take effect."
url: https://dusk.bot/guides/codex-config-toml
---

# where is codex config.toml and which file wins?

edit `~/.codex/config.toml` to change your default codex model, provider or approval policy. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-config-toml#how-made)

on desktop, open **settings > configuration > open config.toml** to get there. [8] if your edit changes nothing, type `/debug-config` in the codex terminal chat to see which settings and policies apply. [6]

## which codex setting wins, from highest priority to lowest?

| priority | where to look | what takes effect |
| --- | --- | --- |
| command line [1] [2] [6] | prefer a dedicated flag such as `--model` or `--sandbox` | the value you pass for this run |
| trusted project [1] [2] | `.codex/config.toml` in the project or a subfolder | the closest file to your working folder wins for settings a project can change |
| selected profile [1] [2] | `~/.codex/profile-name.config.toml` | settings in the file you select with `--profile` override your personal defaults |
| personal settings [1] | `~/.codex/config.toml` | your defaults across projects |
| workspace defaults [1] | cloud-managed `config.toml` | defaults your signed-in workspace delivers, when available |
| system settings [1] | `/etc/codex/config.toml` on unix | machine-wide defaults if the file exists |
| built-in defaults [1] | codex itself | the fallback when no higher layer sets the value |

## where to find config.toml on your computer

**look in the home folder of the system running codex.** the default personal settings file is `~/.codex/config.toml` under that home folder. [1]

- **mac and linux** open `~/.codex/config.toml` in your editor. [1]
- **native windows** look for `config.toml` in the `.codex` folder inside your home folder (`~`). [2] in the desktop app, choose **settings > configuration > open config.toml** to open it directly. [8]
- **wsl2** open `~/.codex/config.toml` inside linux, where codex runs. [7] [1] to reach the file from windows explorer, enter `\\wsl$` and choose your linux distribution. [7] then open `home\<user>\.codex\config.toml` with your linux username in place of `<user>`. [7] [1]

in the [vs code extension](https://dusk.bot/guides/codex-vs-code), select the gear at the top right, then **codex settings > open config.toml** to open the file. [1]

if you've set `CODEX_HOME`, look for `config.toml` in that directory instead. [2] the directory must already exist. [5]

see also: [claude code settings](https://dusk.bot/guides/claude-code-settings)

## a short codex config.toml example

**put these four lines above the first toml table header, such as `[features]`.** top-level settings come before tables in toml. [4] if you already have a line for a setting, edit it in place.

this example lets codex change files in your workspace. [2] a trusted project can override a `read-only` setting in your personal file or profile. [1] [3] for a read-only review, pass `--sandbox read-only` at launch so the command-line setting wins. [1] [6]

use `/model` in the terminal chat to find a model your account and workspace can access. [6]

```
model = "gpt-6.1-sol"
model_provider = "openai"
approval_policy = "on-request"
sandbox_mode = "workspace-write"
```

- `model` picks the default model. replace `gpt-6.1-sol` if your account doesn't have access. [4]
- `model_provider` selects the service that handles model requests. `openai` is the built-in default. [3]
- `approval_policy` controls when codex pauses. with `on-request`, the model decides when to ask. [4]
- `sandbox_mode` sets the file and network boundaries for commands. `workspace-write` allows workspace edits with outbound network access off by default. [3] [4]

if a command needs access beyond your folder, review the [approval and sandbox options](https://dusk.bot/guides/codex-dangerously-skip-permissions) before loosening `sandbox_mode` or `approval_policy`.

**full access removes filesystem and network limits**. [9]

commands can delete files outside your workspace if the operating system allows it. [10] [9] use `sandbox_mode = "danger-full-access"` only where the environment already isolates processes. [2]

## how to save a separate profile for reviews

**give each profile its own file beside your personal config.** a profile is a named set of changes to your usual settings. [2]

a trusted project can override the profile's sandbox setting and allow edits. [2] [3] for a review profile, create `~/.codex/deep-review.config.toml` and put this line at the top.

```
sandbox_mode = "read-only"
```

`codex --profile deep-review` selects that file. [2] to keep the sandbox read-only even when the project allows writes, add the higher-priority `--sandbox` flag. [1] [6]

```
codex --profile deep-review --sandbox read-only
```

you can leave the model and provider out of this file. codex reads your personal settings first, then applies the changes in the selected profile. [2]

since codex `0.134.0`, `--profile` no longer reads `[profiles.profile-name]` inside the main file. [2] move those settings into the separate file and remove the old `profile = "profile-name"` selector too. [2]

## why a project can override your review profile

**a trusted project's settings take priority over a selected profile.** codex resolves each setting separately. [2]

suppose you start the review profile above without the sandbox flag. your trusted project's `.codex/config.toml` contains `sandbox_mode = "workspace-write"` and no model setting. with those files alone, you'd get a writable workspace and the model from your personal file.

inside a project, codex reads settings from the project root down to your current folder. [2] if two files set the same key, the nearer one wins. [2]

an untrusted project gets no local configuration, [hooks](https://dusk.bot/guides/codex-hooks) or rules. your personal and system settings still load. [1]

on a managed computer, an administrator can restrict the settings you're allowed to choose through `requirements.toml` policies. [3] a command-line flag can't lift those restrictions. [3]

## how to catch a typo or find an ignored setting

**start in the folder where the change failed.** type `/pwd` in the codex terminal chat to see which folder the session uses. [6]

our `codex --help` output for codex-cli 0.177.3 on macos says `--strict-config` stops codex with an error if `config.toml` contains a field that version doesn't recognize.

for a suspected typo, run this from the same folder. skip this step if `codex --help` on your machine doesn't list `--strict-config`.

```
codex --strict-config
```

if startup succeeds, codex opens its usual terminal chat because you ran it without a subcommand. [2]

if codex reports an unknown field, compare its spelling with the intended key. fix any typo and run the command again. if the setting still looks wrong, use these commands inside the terminal chat.

1. `/status` shows the active model, approval policy and folders codex can write to. [9]
2. `/debug-config` lists configuration layers **lowest priority first**, the reverse of the table above. it also shows which layers are active and where policies come from. [6]
3. `/warnings` shows the warnings codex kept from this session. [6] codex also prints a warning at startup when it ignores a restricted key in a project file. [2]

if the model alone looks wrong, `codex debug models` prints the model catalogue your copy of codex sees. [6]

see also: [codex resume](https://dusk.bot/guides/codex-resume)

## where to change providers and what a project cannot set

**put provider settings in your personal file, even for a trusted project.** codex ignores restricted project settings and prints a warning at startup. [2]

if you're keeping the built-in openai provider and changing only its server address, use `openai_base_url` in your personal file. [2] you can't redefine the built-in provider with `[model_providers.openai]` in that file. [2]

for a custom provider, `model_provider = "proxy"` selects the connection defined under `[model_providers.proxy]` in your file. [2] if `env_key` points to an openai api key, that use is billed at api rates, separately from your chatgpt allowance. [11] put the server address in `base_url` and the name of the environment variable holding your key in `env_key`. [2] [5]

codex ignores these keys in a project's `.codex/config.toml` file. [3]

- provider and connection settings include `model_provider`, `model_providers`, `openai_base_url`, `chatgpt_base_url` and `experimental_realtime_ws_base_url`. [3]
- profile selection covers `profile` and `profiles`. [3]
- app request details, notifications and telemetry cover `apps_mcp_product_sku`, `notify` and `otel`. [3]

## which settings in older examples need replacing?

**keep project trust separate from command approvals.** `approval_policy = "untrusted"` is no longer supported. `trust_level = "untrusted"` still works for project entries in your personal settings. [3]

- **approval prompts.** `on-failure` is deprecated. use `approval_policy = "on-request"` for interactive terminal work. [3]
- **web search.** the old `web_search`, `web_search_cached` and `web_search_request` switches under `[features]` are deprecated. move the choice above the tables with `web_search = "cached"` or `web_search = "live"` as appropriate. [1]
- **writing style.** `friendly` and `pragmatic` no longer select a personality. `personality = "none"` still removes the built-in personality instructions. [1]
- **project instructions.** codex reserves `instructions` for future use. [3] put your coding conventions and test instructions in [AGENTS.md](https://dusk.bot/guides/codex-agents-md) instead.

## questions

### do codex cli and vs code use the same config.toml?

yes, if both run on the same system with the same `CODEX_HOME` directory. [1] [5] by default, codex uses your linux home folder in wsl2 and your windows home folder on native windows. [2] [7] look for the green `WSL: <distro>` indicator in vs code to confirm you're connected to the same linux distribution. [7]

### why does the desktop app handle approvals differently from the terminal?

the terminal defaults to you as the reviewer unless configuration or policy changes it. desktop defaults to automatic review unless you've chosen a setting or a workspace approval policy applies. [3] set `approvals_reviewer = "user"` for manual review of eligible requests where your policy allows it. [3]

### can i change the model for code reviews only?

yes. set `review_model` in your personal config to a model you can access. if you leave it unset, `/review` uses the current session model. [3]

### can i put mcp servers in the project settings file?

yes. [codex mcp servers](https://dusk.bot/guides/codex-mcp) can live in a trusted project's `.codex/config.toml` or in your personal file. [12] type `/mcp` in the terminal chat to see available tools, or use `/mcp verbose` for server diagnostics. [6]

## sources

1. [openai codex configuration basics and priority order](https://learn.chatgpt.com/docs/config-file/config-basic), checked 29 december 2026
2. [openai codex profiles and advanced configuration](https://learn.chatgpt.com/docs/config-file/config-advanced), checked 29 december 2026
3. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
4. [openai codex sample configuration](https://learn.chatgpt.com/docs/config-file/config-sample), checked 29 december 2026
5. [openai codex environment variables](https://learn.chatgpt.com/docs/config-file/environment-variables), checked 29 december 2026
6. [openai codex terminal commands and diagnostics](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
7. [openai codex on windows subsystem for linux](https://learn.chatgpt.com/docs/windows/wsl), checked 29 december 2026
8. [openai best practices for codex](https://learn.chatgpt.com/guides/best-practices), checked 29 december 2026
9. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
10. [codex permission profiles](https://learn.chatgpt.com/docs/permissions), checked 29 december 2026
11. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 31 december 2026
12. [codex help: mcp](https://learn.chatgpt.com/docs/extend/mcp), checked 28 december 2026

## read next

- [**which codex auto review do you need?** one reviews actions. the other reads code.](https://dusk.bot/guides/codex-auto-review)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
