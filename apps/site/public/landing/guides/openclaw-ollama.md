---
title: "How to use OpenClaw with Ollama and fix tool calls"
description: "Set up OpenClaw with Ollama, fix tool calls that show up as JSON and see which model answered. Includes a read-only test and context settings."
url: https://dusk.bot/guides/openclaw-ollama
---

# how do i run openclaw with a local ollama model?

start ollama on the openclaw gateway computer and run `ollama pull gemma4`. [3] in `openclaw onboard` choose **Ollama** > **Local only**.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-ollama#how-made)

enter `http://127.0.0.1:11434` and select `gemma4` for chat. [2] [3] leave off `/v1` or tool calls can appear as plain text. [25] after a reply, send `/status` to see which model answered. [26]

## which base url should i use for tool calls?

**use ollama's native address so openclaw can call `/api/chat` directly.** [1] in `openclaw.json` spell the key `baseUrl` exactly. openclaw rejects `baseURL` during validation. [1]

replace `host` below with the name your [openclaw gateway](https://dusk.bot/guides/openclaw-architecture) uses to reach the ollama computer. [25] [3]

| server | base address | tool calls |
| --- | --- | --- |
| ollama on the gateway computer [3] [4] | `http://127.0.0.1:11434` | no suffix. `api: "ollama"` supports tools while the reply streams |
| ollama on another computer [1] [2] | `http://host:11434` | native tools work here too. use `ollama-local` as the key on a private network |
| ollama in openai compatibility mode [1] [4] | `http://host:11434/v1` | unreliable. the model can print the tool call as json in the chat |
| lm studio [5] | `http://localhost:1234/v1` | keep `/v1` here. the server must support `/v1/messages` for chat |

## how do i start from scratch with ollama?

**ollama can install openclaw and open a chat in your terminal.** [8] get ollama from `https://ollama.com/download` and start it. [2] openclaw needs node 24.16.0+ on 24.x or 26.1.0+. use 24.24.0+ or 26.15.1+ for security fixes. [9]

start with a question you wrote yourself. by default, openclaw runs commands on the gateway computer without asking the trusted owner. sandboxing is off. [10] [27]

download the model, then start the launcher. [25] [8]

```
ollama pull gemma4
ollama launch openclaw
```

accept the npm install if prompted. choose the downloaded `gemma4` entry. a `:cloud` tag means a hosted model. [8] [2]

ollama sets your primary model, installs and starts the gateway in the background, and enables [web search](https://dusk.bot/guides/openclaw-web-search). local models need `ollama signin` for that search to work. [8]

see also: [openclaw review](https://dusk.bot/guides/openclaw-review)

## how do i connect an existing openclaw install?

**choose Local only in openclaw's ollama setup.** if you've run it before, save your custom model entries first. setup replaces the list in `models.providers.ollama` each time. [28]

1. run `openclaw onboard` on the gateway computer and choose **Ollama** > **Local only**. [2] [7]
2. enter `localhost:11434` if both apps run there. use `ollama-local` as the key for a local or private network server. [28] [2]
3. pick a chat model. setup looks first for a loaded model with tool support and at least 16k of context. it tries a real reply before saving. [28] if none qualifies, setup asks before downloading one. [2]

for hosted models alongside local ones, run `ollama signin` on the ollama computer before choosing **Cloud + Local**. for hosted models without a local server, pick **Ollama Cloud** and use a real api key. public remote servers also need a real credential. [25] [2]

## how do i know which model answered?

**ask a short question, then send `/status` in that chat.** look for `ollama/gemma4` as the model that answered. if a fallback replied, openclaw shows it alongside your selection. [26] [3]

send `/model status` to see the server address and api mode. [24] these terminal commands show the available models, your default and your fallbacks. `openclaw models status` leaves out the model you picked for an individual chat. [3] [11]

```
openclaw models list --provider ollama
openclaw models status
```

- **wrong default?** run `openclaw models set ollama/gemma4` to change it. [3] [29]
- **old model in one chat?** send `/model default -s` to follow the default again. [13]
- **cloud model answered?** remove hosted fallbacks under **Settings → Agents → Overview**. an empty list turns fallback off. [12]

## should i set 16k, 32k or 64k of context?

**start with openclaw's default cap of 32,768 input tokens.** for a discovered model with a smaller window, openclaw uses the smaller limit. [30]

16,384 tokens is the minimum for automatic setup. [15] ollama recommends at least 64,000 for agent work. [14] a longer window needs more memory. [14]

run `ollama ps` during a reply. `CONTEXT` shows how much space ollama allocated. `PROCESSOR` shows the split between cpu and gpu. [14] compare that with `Ctx` in the openclaw model list. when the input cap differs from the full window, it shows both. [11]

in `~/.openclaw/openclaw.json` find the model under `models.providers.ollama.models` and merge these fields into its entry. [7] [3]

```
{
  "contextTokens": 32768,
  "params": { "num_ctx": 32768 }
}
```

`contextTokens` limits the input openclaw sends. ollama gets the same limit unless you set `params.num_ctx` separately. [30] [4]

if your model and memory can handle 64,000 tokens, set both values to `64000` for longer tasks. lower both if memory runs short. `maxTokens` limits the reply. [3] [6]

## what can i trust a small local model with?

**give it your own text to rewrite, with tools off.** an email or web page can hide instructions that trick a small model. keep it away from your inbox, shell commands and file changes. [31] [18]

to try a prompt without tools, workspace files or chat history, run this in a terminal. [19] [3]

```
openclaw infer model run \
  --model ollama/gemma4 \
  --prompt "Reply with exactly: ok"
```

`ok` confirms the model can answer a short prompt. [3] for tools, [pick a stronger model](https://dusk.bot/guides/best-model-for-openclaw). the `openclaw/small` profile shortens the prompt while keeping every tool you allow. [18] [15]

## how can i test tool calls with read access only?

**ask the model to find a filename in one file, then read the other.** that second step tests whether it can use the first tool result. [15]

make an empty folder called `fixture` and save these files inside it. [15]

- `catalog.json` contains `{"amber":"rec-41.json"}`
- `rec-41.json` contains `{"value":"VX-5904"}`

by default, `openclaw agent exec` can run shell commands without approval. save this separate `local-test.json` beside the folder to allow only `read` for the test. [16] [15] keep `read` in the list. an empty `tools.allow` adds no restriction. [17] [23]

```
{
  "models": {
    "providers": {
      "ollama": {
        "baseUrl": "http://127.0.0.1:11434",
        "apiKey": "ollama-local",
        "api": "ollama",
        "models": [{ "id": "gemma4", "name": "gemma4", "input": ["text"] }]
      }
    }
  },
  "tools": { "allow": ["read"], "deny": ["skills_read"], "toolSearch": false }
}
```

from the folder containing `local-test.json` run openclaw's test with `ollama/gemma4` as the model. [3] [15]

```
openclaw agent exec --config ./local-test.json --cwd ./fixture \
  --model "ollama/gemma4" --code-mode direct --json \
  "Read catalog.json to find amber's record file. Read that file and return only its exact value."
```

look for `VX-5904` in `final` and `read` under `toolSummary.tools` if present. `provider` and `model` identify the model for this run. [15] [16] the command runs outside the gateway. it deletes the temporary session afterward and leaves your regular settings intact. [16]

if it stops at the filename, look in the server log for the first tool result in the next request. if it's there, inspect the chat template. [15]

if the test passes but chat prints json, check `models.providers.ollama` in `~/.openclaw/openclaw.json` for `api: "ollama"` and a `baseUrl` without `/v1` at the end. [7] [6] a model's own `baseUrl` overrides that address, so look there too. [32]

see also: [claude code with ollama](https://dusk.bot/guides/claude-code-ollama)

## can i use lm studio instead of ollama?

**yes. load a model in the lm studio app first.** openclaw setup needs a model trained to use tools with at least 16k of context. it never downloads one. [33]

if authentication is on, set `LM_API_TOKEN` before starting setup. [5]

```
lms server start --port 1234
openclaw onboard
```

choose **LM Studio** and enter `localhost:1234` at the server prompt. leave the key blank if authentication is off. pick your model at **Default model**. [5]

if setup asks for more context, reload the model with at least 32,768 tokens and try again. [5] after a reply, use `/status` to look for a model starting with `lmstudio/` in that chat. [5] [12]

## questions

### can i download an ollama model from the dashboard?

yes. go to **Settings > Models** > **Pull a model**, pick **Ollama**, enter `gemma4:e4b` and press **Pull**. keep the browser open until it finishes. choose the download under **Defaults for all agents** > **Model** to make it the default. downloading alone leaves your selection unchanged. [1]

### why does ollama work on my laptop but fail in docker?

inside the gateway container, `127.0.0.1` points back to the container. for ollama running on the host, docker setup defaults to `http://host.docker.internal:11434` and needs ollama listening on an address docker can reach. [20]

### why is my ollama model missing from openclaw?

run `curl http://127.0.0.1:11434/api/tags` if both apps run on the same machine. if the connection fails, start `ollama serve` in another terminal. [3] [6] if the model is missing from the response, pull it on that server. [6] if it's there, run `openclaw models list --refresh` to update the catalog. [11]

### does local only keep openclaw offline?

no. chat apps still see messages you send through them. [22] by default the gateway contacts openclaw for daily update checks, installation counts and update results. those reports exclude prompts. feature statistics are off by default. [21] setting `update.checkOnStart: false` stops these reports and automatic updates. [21]

## sources

1. [openclaw on the native ollama address and model downloads](https://docs.openclaw.ai/providers/ollama), checked 29 december 2026
2. [openclaw on ollama setup, model selection and keys](https://docs.openclaw.ai/providers/ollama/setup), checked 29 december 2026
3. [openclaw settings and test commands for local ollama](https://docs.openclaw.ai/providers/ollama/recipes), checked 29 december 2026
4. [openclaw on ollama tool calls and context limits](https://docs.openclaw.ai/providers/ollama/advanced), checked 29 december 2026
5. [openclaw setup and troubleshooting for lm studio](https://docs.openclaw.ai/providers/lmstudio), checked 29 december 2026
6. [openclaw fixes for missing models and tool calls as text](https://docs.openclaw.ai/providers/ollama/troubleshooting), checked 29 december 2026
7. [how to edit openclaw settings without replacing the file](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
8. [ollama on launching openclaw and enabling web search](https://docs.ollama.com/integrations/openclaw), checked 29 december 2026
9. [openclaw on supported node versions and security fixes](https://docs.openclaw.ai/install/node), checked 29 december 2026
10. [openclaw command approvals for a trusted operator](https://docs.openclaw.ai/gateway/security/trust-model), checked 29 december 2026
11. [openclaw on saved model lists, context and defaults](https://docs.openclaw.ai/cli/models), checked 29 december 2026
12. [openclaw on the model that answered and how to turn off fallbacks](https://docs.openclaw.ai/concepts/model-failover), checked 29 december 2026
13. [openclaw on model choices for individual chats](https://docs.openclaw.ai/concepts/models), checked 29 december 2026
14. [ollama on context length, memory and processor use](https://docs.ollama.com/context-length), checked 29 december 2026
15. [openclaw on context requirements and the two-file tool test](https://docs.openclaw.ai/gateway/local-models), checked 29 december 2026
16. [openclaw agent exec settings, temporary state and results](https://docs.openclaw.ai/cli/agent), checked 29 december 2026
17. [openclaw on which tools an agent can use](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated), checked 29 december 2026
18. [openclaw on hidden instructions and small models](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 29 december 2026
19. [what a direct openclaw model request includes](https://docs.openclaw.ai/cli/infer), checked 29 december 2026
20. [openclaw in docker with ollama on the host](https://docs.openclaw.ai/install/docker/networking-and-storage), checked 29 december 2026
21. [openclaw update requests, statistics and controls](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
22. [where openclaw keeps chats and who sees messages](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 29 december 2026
23. [how openclaw matches an empty tool policy](https://docs.openclaw.ai/plugins/sdk-entrypoints/tool-policy-and-sandbox), checked 29 december 2026
24. [openclaw chat commands for inspecting a model's connection](https://docs.openclaw.ai/tools/slash-commands), checked 29 december 2026
25. [openclaw: ollama](https://docs.openclaw.ai/providers/ollama.md), checked 28 december 2026
26. [openclaw: model failover](https://docs.openclaw.ai/concepts/model-failover.md), checked 29 december 2026
27. [openclaw: sandboxing](https://docs.openclaw.ai/gateway/sandboxing.md), checked 28 december 2026
28. [openclaw: ollama setup](https://docs.openclaw.ai/providers/ollama/setup.md), checked 28 december 2026
29. [openclaw: models](https://docs.openclaw.ai/concepts/models.md), checked 28 december 2026
30. [openclaw: ollama context windows](https://docs.openclaw.ai/providers/ollama/advanced.md), checked 29 december 2026
31. [openclaw: prompt injection and small models](https://docs.openclaw.ai/gateway/security/prompt-injection.md), checked 29 december 2026
32. [openclaw: ollama provider configuration](https://docs.openclaw.ai/providers/ollama/configuration.md), checked 29 december 2026
33. [openclaw: lm studio setup](https://docs.openclaw.ai/providers/lmstudio.md), checked 29 december 2026

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
