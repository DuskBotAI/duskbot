---
title: "How to run OpenClaw on Codex with a ChatGPT plan"
description: "Set up Codex OAuth or an API key in OpenClaw, see which account pays for a reply and hand Codex one coding job without changing your usual model."
url: https://dusk.bot/guides/openclaw-codex
---

# how do i use codex in openclaw?

openclaw can use your chatgpt plan’s codex allowance. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-codex#how-made)

enable the official `@openclaw/codex` plugin and run `openclaw models auth login --provider openai` on the computer running openclaw. [25] [1] pick an `openai/gpt-*` model, then send `/status` in chat. look for `Runtime: OpenAI Codex` and the sign-in you expected. [26] [2]

## which account pays for my openclaw replies?

read the runtime and sign-in together in `/status`. the same model can use your plan for one reply and an api key for the next. [4] [27]

| what you see | what pays for the reply | where to look next |
| --- | --- | --- |
| codex runtime with codex oauth [2] [3] | your codex allowance or eligible credits | in chatgpt, open **Settings** > **Usage** for your remaining allowance and reset times |
| codex runtime with an api key [2] [4] | the key’s openai platform project | if you expected your plan, choose the subscription in the chat’s model and account picker |
| openclaw runtime with codex oauth [2] [4] | your codex allowance still applies | look for a custom endpoint or request override if you expected codex to run the task |
| either runtime with **Sign in with ChatGPT** [2] [5] | eligible chatgpt plan usage through token sharing | find the weekly app limit in chatgpt under **Settings** > **Usage**. openclaw doesn’t show it |

see also: [openclaw on iphone](https://dusk.bot/guides/openclaw-ios), [openclaw heartbeat](https://dusk.bot/guides/openclaw-heartbeat)

## how do i turn on the openclaw codex plugin?

**openclaw can install the official plugin for you when you connect your subscription.** [5] openclaw handles chat channels, session files, model selection, approvals and the transcript you see. codex runs the task, resumes the thread, picks up after tool calls and compacts the conversation. [1]

on the computer running your [openclaw gateway](https://dusk.bot/guides/openclaw-tutorial), you’ll need gateway administrator access. run `openclaw plugins list` in a terminal and look for `codex` in the list. [6] [7]

if it’s missing, use the exact package name below. plugins run code on the gateway computer. [26] [6]

```
openclaw plugins install @openclaw/codex
```

if it’s there but disabled, turn it on with this command. [28] [6]

```
openclaw plugins enable codex
```

if `plugins.allow` has entries, include `codex` there. an empty list lets installed plugins load automatically. `plugins.deny` takes priority. [1] [6]

the plugin comes with a codex executable. you can skip a separate cli installation for this setup. [1]

## how do i sign in with chatgpt or an api key?

**choose one login command. codex oauth is the default.** if you have several agents, add `--agent <id>` to the login command, replacing `<id>` with the agent’s id. [2] [8]

**chatgpt plan.** check openai’s current terms before using your subscription. run this on the gateway computer. [25]

```
openclaw models auth login --provider openai
```

approve the one-time device code in a browser. if openclaw runs on a server, you can use your laptop’s browser. when openai turns device-code login off, sign-in falls back to a local browser. [2]

**api key.** openai bills the api project separately. [29] get a key from the openai platform dashboard, then enter it at the terminal prompt. [5] [30]

```
openclaw models auth login --provider openai --method api-key
```

run `openclaw models auth list --provider openai` to find the saved profile. [5] [8]

## how do i choose a model and confirm codex is running?

**send `/status` in the chat you want to use and look for `Runtime: OpenAI Codex` in the reply.** the model name alone can’t tell you. [26] [4]

new subscription setups start with `openai/gpt-6-astra` as the default. signing in again keeps your current model. list your choices in the terminal. [5] [4]

```
openclaw models list --provider openai
```

to change the default model, run the command below. replace the model name if your account lacks astra. scheduled jobs that follow the default will switch too. [9] [10]

```
openclaw models set openai/gpt-6-astra
```

let active work finish. in an existing chat, send `/new default` on its own. it archives that session and clears its pinned model. [11] [15]

by default, local codex can run commands with full access to the computer without asking. [31] openclaw doesn’t isolate `HOME`. when codex runs `gh`, `git` or cloud command-line tools, they can read your settings and tokens. [27]

for a first reply, choose **Permissions** > **Read only** in the chat box. ask a short question, then send `/status` again. [12] [2]

send `/codex binding` to see the attached codex thread and its model settings. neither status nor binding tells you the charge for a completed request. [1]

## why is openclaw using the wrong runtime or account?

**look at the connection first if the runtime is wrong. look at the saved accounts if the bill is wrong.** [4]

- **codex is missing from the provider list.** that’s expected. choose an `openai/gpt-*` model. `codex` is the runtime. [15]
- **the runtime still says openclaw.** with the runtime unset or `auto`, codex needs an official openai or chatgpt https responses endpoint. custom headers or timeouts can keep the task on openclaw even with `agentRuntime.id` set to `"codex"`. [14]
- **codex won’t connect.** as the owner, send `/codex status` for the connection, account and rate limits. verify the plugin is enabled and allowed. custom, remote and macos desktop app-servers need codex `0.149.0` or newer. [13] [15]
- **an api key took over.** look for a backup key in `auth.order.openai`. to exclude it from that order, list only your subscription profile. an agent’s own account order takes priority over the shared setting. [16] [4]

## how much of my chatgpt plan does openclaw use?

**a long debugging job can use far more of your allowance than a short question.** the model, files, chat history and tool results all affect usage. [3]

for gpt-6 astra, openai estimates 5 to 45 local messages per five hours on plus and standard business. [3] that’s an estimate for local codex messages. there’s no fixed number of openclaw replies. weekly limits can apply too. pro has no five-hour limit. [3]

openai lists codex access on free and go for the desktop app, subject to rollout. plus includes the cli and web as well. [3]

on plus and pro, eligible codex requests can automatically spend credits you already have after included usage runs out. [3] if you hit a codex limit, openclaw tries the next saved profile in order. the model and runtime stay the same. [27]

if `openclaw models status` shows `blocked:subscription_limit`, read the [reset time](https://dusk.bot/guides/codex-usage-reset) on that line. signing in again won’t bring it forward. [5]

codex oauth can also cover image generation and transcription when your account allows them. text-to-speech needs a separate credential. [2]

## can i give codex one coding job and keep my usual model?

**yes. ask your agent to send codex a one-off task through the agent client protocol (acp).** your agent gets the result and writes the reply you see. [22] [20]

acp runs on the gateway computer, outside the openclaw sandbox. use a trusted project. hooks in `.codex/config.toml` can run commands as soon as the session opens without asking you. [20]

**Full access** lets the requesting agent use file tools everywhere, subject to required workspace limits. nobody reviews its commands. [12] choosing this mode also lets the agent install plugins that run code on the gateway computer. [32]

the requesting chat needs **Full access**, which requires `operator.admin` rights. a sandboxed chat can’t start an acp job. [12] [20]

[install the codex cli](https://dusk.bot/guides/install-codex-cli) on the gateway computer. [18] then install and enable the official acp plugin there. [17]

```
openclaw plugins install @openclaw/acpx
openclaw config set plugins.entries.acpx.enabled true
```

include `acpx` in any nonempty `plugins.allow` list. [17] send `/acp doctor` in chat. by default, it checks the first agent in `acp.allowedAgents`, or `codex` if that setting is unset. [33] if the backend isn’t ready, fix the reported problem and run it again. [17]

codex needs its own sign-in for acp. openclaw doesn’t copy your cli login into acp’s separate `CODEX_HOME`. [17] if you can’t sign in there and don’t need the handoff, use `/codex bind` in a separate chat to work with codex directly. [18] [22]

the manual command `/acp spawn codex --mode oneshot --thread off` starts an unbound session. [19] for a result through your usual agent, send this message with your project in the agent’s workspace. [19] [34]

```
use sessions_spawn with runtime: "acp", agentId: "codex", mode: "run".
find the test that covers an expired sign-in link.
tell me the file and what it checks. if there isn't one, say so.
don't edit files or run commands.
```

a successful handoff returns a `childSessionKey` to the agent. [20] the default `approve-reads` policy allows reads and asks about writes and commands. if nobody can receive a required prompt, the job fails. [18]

## questions

### is sign in with chatgpt the same as codex oauth?

no. the separate `--method siwc` option needs permission to share plan usage. approving identity alone saves the account but won’t let it answer. for codex login, use the default `oauth` method. [2] [5]

### can openclaw reuse my existing codex cli login?

cli setup keeps each agent’s login separate by default. [5] if no openclaw account is selected, set `appServer.homeScope: "user"` in the codex plugin to share your login, settings and threads over `stdio` or `unix`. [35] [23]

to import only the login, stop the gateway. replace `<codex-home>` and `<agent-id>` with your codex folder and agent id. review the plan before running the second command. `--yes` skips confirmation. [24]

`openclaw migrate plan codex --from <codex-home> --agent <agent-id> --include-secrets --item auth:openai` [27]

`openclaw migrate apply codex --from <codex-home> --agent <agent-id> --include-secrets --item auth:openai --yes` [27]

### does a local codex review count as a github review?

no. reviews outside github use your general allowance. [3] in a codex chat, send `/codex review` to review uncommitted changes in the thread’s checkout. the first reply confirms the review started. the findings come later. [13]

### does openclaw send my codex logs to openai?

the `/codex diagnostics` command asks before uploading thread logs to openai. [13] openclaw separately reports installation counts, update checks and update outcomes by default. those reports exclude prompts and messages. `openclaw telemetry off` stops installation counts and optional feature statistics. setting `update.checkOnStart: false` stops gateway telemetry and automatic updates. [21]

## sources

1. [openclaw codex plugin, runtime checks and native tools](https://docs.openclaw.ai/plugins/codex-harness), checked 29 december 2026
2. [openclaw on codex login, chatgpt token sharing and api keys](https://docs.openclaw.ai/providers/openai/authentication), checked 29 december 2026
3. [openai on codex plans, included usage, credits and reviews](https://learn.chatgpt.com/docs/pricing), checked 29 december 2026
4. [openclaw runtime selection and which openai account pays](https://docs.openclaw.ai/providers/openai/runtimes), checked 29 december 2026
5. [openclaw openai setup and subscription login recovery](https://docs.openclaw.ai/providers/openai/setup), checked 29 december 2026
6. [openclaw plugin installation, access lists and permissions](https://docs.openclaw.ai/tools/plugin), checked 29 december 2026
7. [openclaw commands for listing installed and enabled plugins](https://docs.openclaw.ai/cli/plugins/list), checked 29 december 2026
8. [openclaw model commands and saved account profiles](https://docs.openclaw.ai/cli/models), checked 29 december 2026
9. [openclaw default openai models and astra selection](https://docs.openclaw.ai/providers/openai/models), checked 29 december 2026
10. [openclaw on which chats and scheduled jobs inherit a model change](https://docs.openclaw.ai/gateway/config-agents/models), checked 29 december 2026
11. [openclaw chat commands for new sessions and status](https://docs.openclaw.ai/tools/slash-commands), checked 29 december 2026
12. [openclaw session permissions and access to external agents](https://docs.openclaw.ai/gateway/permission-modes), checked 29 december 2026
13. [openclaw codex commands, native reviews and diagnostic uploads](https://docs.openclaw.ai/plugins/codex-harness/commands), checked 29 december 2026
14. [openclaw codex routing and request overrides](https://docs.openclaw.ai/plugins/codex-harness/routing), checked 29 december 2026
15. [openclaw fixes for codex runtime and connection problems](https://docs.openclaw.ai/plugins/codex-harness/troubleshooting), checked 29 december 2026
16. [openclaw account order and api-key backup after a usage limit](https://docs.openclaw.ai/concepts/model-failover), checked 29 december 2026
17. [openclaw acp plugin installation and host requirements](https://docs.openclaw.ai/tools/acp-agents/quickstart), checked 29 december 2026
18. [openclaw acpx setup and default permission requests](https://docs.openclaw.ai/tools/acp-agents-setup), checked 29 december 2026
19. [openclaw one-off acp commands and session settings](https://docs.openclaw.ai/tools/acp-agents/sessions), checked 29 december 2026
20. [openclaw acp task delivery, host access and project hooks](https://docs.openclaw.ai/tools/acp-agents/delivery), checked 29 december 2026
21. [openclaw telemetry defaults and opt-out settings](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
22. [openclaw on native codex and external acp sessions](https://docs.openclaw.ai/tools/acp-agents), checked 29 december 2026
23. [openclaw on sharing the codex cli login, settings and threads](https://docs.openclaw.ai/plugins/codex-harness/native-features), checked 29 december 2026
24. [openclaw migration requirements and credential import flags](https://docs.openclaw.ai/cli/migrate), checked 29 december 2026
25. [openclaw: codex subscription login](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting.md), checked 29 december 2026
26. [openclaw: verify the codex runtime](https://docs.openclaw.ai/plugins/codex-harness.md), checked 29 december 2026
27. [openclaw: codex subscription limits and account fallback](https://docs.openclaw.ai/plugins/codex-harness/auth.md), checked 29 december 2026
28. [openclaw: enabling codex](https://docs.openclaw.ai/nodes/session-hosting.md), checked 29 december 2026
29. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 30 december 2026
30. [openclaw: openai api key login](https://docs.openclaw.ai/providers/openai/authentication.md), checked 29 december 2026
31. [openclaw: local codex approval defaults](https://docs.openclaw.ai/plugins/codex-harness/approval-and-sandbox.md), checked 29 december 2026
32. [openclaw: full access and plugin installation](https://docs.openclaw.ai/gateway/permission-modes.md), checked 29 december 2026
33. [openclaw: acp health check agent](https://docs.openclaw.ai/tools/acp-agents-setup.md), checked 29 december 2026
34. [openclaw: one-off codex jobs through acp](https://docs.openclaw.ai/tools/acp-agents/delivery.md), checked 29 december 2026
35. [openclaw: codex account selection](https://docs.openclaw.ai/providers/openai/runtimes.md), checked 29 december 2026

## read next

- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)
- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
