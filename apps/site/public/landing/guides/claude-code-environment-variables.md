---
title: "Claude Code environment variables and how to set them"
description: "Set 12 Claude Code environment variables for one run, a terminal or a project. See which value wins and when an API key changes your bill."
url: https://dusk.bot/guides/claude-code-environment-variables
---

# which claude code environment variables do i need?

set claude code environment variables in your shell before starting `claude`. [1] to keep them across projects, put them under `env` in `~/.claude/settings.json`. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-environment-variables#how-made)

leave `ANTHROPIC_API_KEY` unset to use your subscription. when claude code uses that key, you pay api rates even if you’re signed in. [3] [4]

## which variable changes what?

**never commit an api key or token.** anyone who gets your key can run up charges on your account. [5] settings files store `env` values in plain text. [6] the two credentials below are examples.

these 12 variables cover sign-in, models, limits, privacy, proxies and features you can turn off. see [anthropic’s full environment variables list](https://code.claude.com/docs/en/env-vars) for the rest. [1]

| what you want | variable | example value | what changes |
| --- | --- | --- | --- |
| pay for api use [1] [3] | `ANTHROPIC_API_KEY` | `example-key` | the account behind the key pays api rates when claude code uses it |
| sign in to a gateway [1] [4] | `ANTHROPIC_AUTH_TOKEN` | `example-token` | claude code adds `Bearer` before the token in the `Authorization` header |
| choose a model [1] [13] | `ANTHROPIC_MODEL` | `sonnet` | start on sonnet unless you pick another model with `--model` or `/model` |
| set model effort [1] | `CLAUDE_CODE_EFFORT_LEVEL` | `high` | request high effort on models that support it. an effort cap still applies |
| limit reply length [1] | `CLAUDE_CODE_MAX_OUTPUT_TOKENS` | `32000` | cap most replies at 32,000 tokens. a lower model limit wins |
| give commands more time [1] | `BASH_DEFAULT_TIMEOUT_MS` | `300000` | give foreground bash and powershell commands five minutes by default, up from two |
| set the longest command timeout [1] | `BASH_MAX_TIMEOUT_MS` | `600000` | the usual ceiling is ten minutes. a longer default timeout raises it |
| stop usage metrics [1] [19] | `DISABLE_TELEMETRY` | `1` | stop telemetry and requests for feature flags. error reporting has a separate switch |
| route requests to a gateway [1] [15] | `ANTHROPIC_BASE_URL` | `https://gateway.example.com` | send api requests to this address. a host other than `api.anthropic.com` disables remote control |
| use a network proxy [1] [14] | `HTTPS_PROXY` | `https://proxy.example.com:8080` | route https connections through the proxy. lowercase `https_proxy` takes priority |
| turn off background updates [1] | `DISABLE_AUTOUPDATER` | `1` | you can still update manually with `claude update` |
| turn off automatic summaries [1] | `DISABLE_AUTO_COMPACT` | `1` | stop automatic and idle compaction. `/compact` still works |

see also: [change the claude code model](https://dusk.bot/guides/claude-code-change-model)

## how do i make sure claude code uses my subscription?

**leave `ANTHROPIC_API_KEY` unset in the terminal that starts claude code.** signing in again won’t displace a key you’ve approved. [4]

in an interactive session, claude code asks once before using the key. a `claude -p` run uses a key it finds without asking. [1] that matters if a script runs against your [api account instead of your subscription](https://dusk.bot/guides/claude-subscription-vs-api). [3]

if you already approved the key, type this at the claude code terminal prompt. [4]

```
/config
```

open `Config` and turn off `Use custom API key`. the option appears only while the variable exists. [2] [4]

to remove the key from the current shell as well, exit claude code. in bash or zsh on mac or linux, run the following. [3]

```
unset ANTHROPIC_API_KEY
```

in powershell, clear the variable for this terminal. [10]

```
$env:ANTHROPIC_API_KEY = $null
```

if the key returns in a new terminal, look for its export in `~/.zshrc`, `~/.bashrc` or `~/.bash_profile`. [1] [3] on windows, open `System Properties` → `Advanced` → `Environment Variables` and look under `User variables`. [3] remove the saved entry if you no longer need it.

## how do i set a variable for one run or one terminal?

**put the value on the launch command for one run. set it in the shell to reuse it.** [7] [9]

suppose a build needs longer than the usual two minutes. `BASH_DEFAULT_TIMEOUT_MS` takes milliseconds. the examples below give foreground commands five minutes. [1]

**mac and linux, one run.** in bash or zsh, put the assignment before `claude`. the next launch keeps your previous shell setting. [7] [8]

```
BASH_DEFAULT_TIMEOUT_MS=300000 claude
```

**mac and linux, this terminal.** export the variable once. subsequent launches from that shell inherit it. [1]

```
export BASH_DEFAULT_TIMEOUT_MS=300000
claude
```

**windows, one run.** powershell 7.4 added the `-Environment` option to `Start-Process`. [9] run this in powershell to keep the change in the new process. [9]

```
Start-Process claude -NoNewWindow -Wait -Environment @{ BASH_DEFAULT_TIMEOUT_MS = '300000' }
```

**windows, this terminal.** in powershell, use `$env:` before the variable name. this also works if your version lacks `-Environment`. [1] [10]

```
$env:BASH_DEFAULT_TIMEOUT_MS = '300000'
claude
```

## where do i put environment variables in settings.json?

**add an `env` object at the top level of the file.** use strings for the values, including numbers. [1] [6]

choose the [claude code settings file](https://dusk.bot/guides/claude-code-settings) by who needs the change. [2]

- **your projects on this computer.** edit `~/.claude/settings.json`. on windows, the path is `%USERPROFILE%\.claude\settings.json`. [2]
- **one project, for you.** edit `.claude/settings.local.json`. if you create it yourself, add it to `.gitignore`. [2]
- **everyone on the project.** put shared values in `.claude/settings.json`. keep credentials out of the file. [2] [5]

open the file in your editor. for a new file, paste the whole example. if you already have an `env` object, add the two entries inside it. [6]

```
{
  "env": {
    "BASH_DEFAULT_TIMEOUT_MS": "300000",
    "CLAUDE_CODE_EFFORT_LEVEL": "high"
  }
}
```

claude code reads the strings directly. it leaves `~` and `$HOME` as written inside a value. use an absolute path for variables that take a folder name. [1]

## how do i check what’s set without showing my api key?

**use your terminal to inspect the shell, then use `/status` to see which account and settings files claude code picked up.** [3] [2]

in bash or zsh, these commands show the timeout and report whether the key has a value. they leave the key itself off screen. [7] [11]

```
echo "$BASH_DEFAULT_TIMEOUT_MS"
if [ -n "${ANTHROPIC_API_KEY:-}" ]
then
  echo 'api key set'
else
  echo 'api key empty or unset'
fi
```

in powershell, `Test-Path` reports `True` when the variable exists, even if its value is empty. [10] [12]

```
$env:BASH_DEFAULT_TIMEOUT_MS
Test-Path Env:ANTHROPIC_API_KEY
```

inside claude code, type the following before sending a request. [4]

```
/status
```

on the `Status` tab, read `Setting sources` to find the files in use. claude code skips empty files. [2] if you have both a login and a key, it marks the credential it isn’t using. [4]

for a gateway such as [openrouter](https://dusk.bot/guides/claude-code-openrouter), look for `Anthropic base URL` and either `Auth token` or `API key`. a missing address means the gateway setting didn’t reach the session. [15]

## why does claude code ignore my environment variable?

**look for the same variable in a settings file first.** in a normal terminal session, an `env` entry replaces the value claude code inherited from your shell. [1]

suppose your terminal prints `300000`, but commands still time out after two minutes. if the project’s `env` sets `BASH_DEFAULT_TIMEOUT_MS` to `120000`, that explains the difference. [1] [6]

- **two files set it.** managed settings come first, then `--settings`, project local, shared project and user settings. put a personal project exception in `.claude/settings.local.json`. [2]
- **a flag sets it too.** `--model` and `/model` override `ANTHROPIC_MODEL`. the order reverses for effort. `CLAUDE_CODE_EFFORT_LEVEL` beats both `--effort` and `/effort`. [1]
- **you removed it.** saving applies new and changed values to the running environment. removing an entry takes effect when you [restart claude code](https://dusk.bot/guides/restart-claude-code). features that read variables only at startup also need a restart. [1]
- **the file never loaded.** remove trailing commas and `//` comments. run this in your terminal to find entries claude code rejected. [2]

```
claude doctor
```

## how do i set environment variables in vs code?

**use `~/.claude/settings.json` for both the terminal and the vs code extension.** for the chat panel alone, use `claudeCode.environmentVariables` in vs code’s own settings. [2] [16]

open the command palette with Cmd+Shift+P on mac or Ctrl+Shift+P on windows and linux. choose `Preferences: Open User Settings (JSON)`. [17]

add this property to the existing settings object. the extension expects a list of names and values. [16]

```
{
  "claudeCode.environmentVariables": [
    {
      "name": "BASH_DEFAULT_TIMEOUT_MS",
      "value": "300000"
    }
  ]
}
```

if you want to use the same timeout from the integrated terminal, put it in claude code’s `env` object instead. [2] [16]

## questions

### does setting `DISABLE_TELEMETRY` to `0` turn telemetry back on?

no. any nonempty value turns telemetry off, including `0` and `false`. unset the variable to allow it again. [1] the switch stops usage metrics that go to anthropic and its logging providers. to opt out of error reports as well, set `DISABLE_ERROR_REPORTING` to `1`. [19]

### where do i set environment variables for claude code on the web?

open your cloud session’s `⋯` menu → `Edit environment` → `Environment variables`. enter one `KEY=value` pair per line and choose `Save changes`. [18] start a new session to use the change immediately. anyone using the environment can read its values, so use a network secret for eligible api keys. [18]

### can i use a different claude code folder for work?

yes. set `CLAUDE_CONFIG_DIR` in your shell or user settings. it changes where claude code keeps settings, session history and plugins. [1] project and local settings can’t set it. in bash or zsh, start a work session like this. [1] [8]

```
CLAUDE_CONFIG_DIR="$HOME/.claude-work" claude
```

### do i need both `HTTPS_PROXY` and `ANTHROPIC_BASE_URL`?

they do different jobs. use `HTTPS_PROXY` when your network requires an https proxy. [14] use `ANTHROPIC_BASE_URL` when your gateway provides a different api endpoint. confirm the address with whoever runs the gateway before sending code through it. [15] changing the host away from `api.anthropic.com` also turns off [remote control from your phone](https://dusk.bot/claude-code-from-your-phone). [1]

## sources

1. [claude code environment variables](https://code.claude.com/docs/en/env-vars), checked 29 december 2026
2. [claude code settings files and precedence](https://code.claude.com/docs/en/settings), checked 29 december 2026
3. [managing api keys and subscription billing in claude code](https://support.claude.com/en/articles/12304248-manage-api-key-environment-variables-in-claude-code), checked 29 december 2026
4. [claude code authentication and credential priority](https://code.claude.com/docs/en/authentication), checked 29 december 2026
5. [anthropic’s api key security guidance](https://support.claude.com/en/articles/9767949-api-key-best-practices-keep-your-keys-safe-and-secure), checked 29 december 2026
6. [how claude code applies the env setting](https://code.claude.com/docs/en/settings-reference), checked 29 december 2026
7. [bash reference manual on command environments and conditions](https://www.gnu.org/software/bash/manual/bash.pdf), checked 29 december 2026
8. [zsh command assignments](https://zsh.sourceforge.io/Doc/Release/Shell-Grammar.html), checked 29 december 2026
9. [starting one process with a different environment in powershell](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/start-process?view=powershell-7.5), checked 29 december 2026
10. [powershell environment variables and scope](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_environment_variables?view=powershell-7.5), checked 29 december 2026
11. [zsh conditional expressions](https://zsh.sourceforge.io/Doc/Release/Conditional-Expressions.html), checked 29 december 2026
12. [testing whether a powershell path exists](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/test-path?view=powershell-7.5), checked 29 december 2026
13. [claude code model names and aliases](https://code.claude.com/docs/en/model-config), checked 29 december 2026
14. [claude code network proxy settings](https://code.claude.com/docs/en/network-config), checked 29 december 2026
15. [connecting claude code to a gateway and verifying the address](https://code.claude.com/docs/en/llm-gateway-connect), checked 29 december 2026
16. [claude code extension settings in vs code](https://code.claude.com/docs/en/vs-code-settings), checked 29 december 2026
17. [opening user settings in vs code](https://code.visualstudio.com/docs/configure/settings), checked 29 december 2026
18. [environment variables and network secrets in cloud sessions](https://code.claude.com/docs/en/cloud-environments), checked 29 december 2026
19. [claude code usage metrics and error reports](https://code.claude.com/docs/en/data-usage), checked 29 december 2026

## read next

- [**how do i change the way claude code replies?** shorter replies, same coding work.](https://dusk.bot/guides/claude-code-output-styles)
- [**how do i stop claude code asking for permission every time?** run the tests. ask before a push.](https://dusk.bot/guides/claude-code-permissions)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
