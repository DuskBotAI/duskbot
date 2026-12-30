---
title: "How to run Claude Code with Ollama and a local model"
description: "Launch Claude Code with Ollama in one line or set it up by hand. See which model is running locally, how to set 64k context and whether it fits on your GPU."
url: https://dusk.bot/guides/claude-code-ollama
---

# how to run claude code with ollama

run `ollama launch claude` in your project folder to start claude code with ollama. [1] [2] pick a local model like `qwen3.5` and ollama runs it on your computer. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-ollama#how-made)

claude code handles file edits and commands in your terminal. [1] for larger projects, set ollama's context window to at least 64k tokens. [1]

## what do i need to run claude code locally?

start with ollama and a local model that supports tools. ollama can install claude code for you. [1] [2]

| task | what to use | what matters |
| --- | --- | --- |
| quick start [1] [2] | `ollama launch claude` | pick a local model. names ending in `:cloud` send the work to ollama's servers |
| manual setup [1] [6] | `claude --model qwen3.5` | point claude code at `http://localhost:11434` first. use `ollama` as the auth token and leave the api key empty |
| context [1] [3] | ollama's context length slider | use a 64k or larger context window for bigger repositories |
| hardware [3] [9] | `ollama ps` after your first prompt | read `CONTEXT` for the active window. `100% GPU` under `PROCESSOR` means the whole model fits on the gpu |
| tools [1] [7] | a local model with tool support for file edits | ollama has limited support for hosted web search and can't force a specific tool call |
| phone and voice [6] | a claude account with the gateway settings removed | remote control and voice dictation are unavailable with a gateway key |

see also: [openclaw with ollama](https://dusk.bot/guides/openclaw-ollama), [claude code router](https://dusk.bot/guides/claude-code-router)

## how do i start claude code with ollama in one line?

open ollama, then run this in a terminal from your project folder. [2]

```
ollama launch claude
```

choose a local model when ollama asks. if you want qwen, you can name the model in the launch command. [4] [5]

```
ollama launch claude --model qwen3.5
```

if ollama doesn't recognize `launch`, use ollama 0.15 or later. [8]

commands are from the docs, read 28 december 2026. [1] [4]

## how do i connect claude code to ollama manually?

point claude code at the ollama server in a fresh bash or zsh terminal. the settings last until you close that shell. [6] in powershell, use the one-line launch above. [1]

[install claude code](https://dusk.bot/guides/install-claude-code) if needed, then open ollama. see which models you already have. [1] [4]

```
ollama ls
```

if qwen is missing, download it and open a local chat. [5] [2]

```
ollama run qwen3.5
```

type this at the ollama prompt to get back to your shell. [2]

```
/bye
```

run the next block in your project folder. for another model, replace `qwen3.5` with its full name from the list. [1] keep the token as `ollama` and the api key empty. the local server doesn't need a real key. [1] [7]

```
export ANTHROPIC_AUTH_TOKEN=ollama
export ANTHROPIC_API_KEY=""
export ANTHROPIC_BASE_URL=http://localhost:11434
claude --model qwen3.5
```

## how can i tell if claude code is using my local model?

match the model in claude code to the one ollama has in memory. even a server at `localhost` can send work to an ollama cloud model. [2]

in claude code, open the [status screen](https://dusk.bot/guides/claude-code-cheat-sheet) to see the model and connection. [14]

```
/status
```

with the manual setup, `Anthropic base URL` should show `http://localhost:11434` and `Auth token` should name `ANTHROPIC_AUTH_TOKEN`. [1] [6] if you see a different address or a claude login, look in the `env` block of claude code's settings. those values override your shell exports. [6]

ask claude code to find the project's test command and name the file that defines it. while you wait, run this in another terminal. [3]

```
ollama ps
```

find the same model under `NAME` and look for cpu or gpu use under `PROCESSOR`. [9] compare the answer with the file before asking for edits.

to rule out cloud models, set `disable_ollama_cloud` to `true` in `~/.ollama/server.json` and restart ollama. this also turns off ollama's web search. [9]

## what context length should i set in ollama?

ollama recommends at least 64,000 tokens for coding tools. [3] claude code loads project instructions and tool descriptions before your first question. every file claude code reads takes up more of that window. [15]

in the ollama app, open settings and move the context length slider to 64k or higher. [3] if linux runs ollama as a systemd service, set `OLLAMA_CONTEXT_LENGTH` to `64000` for that service and restart it. [9] [3]

keep ollama on its default local address. anyone who can reach the local api can use it without a key. [9] [7] if you start the server yourself in bash or zsh, use this line when no copy is running. [3]

```
OLLAMA_CONTEXT_LENGTH=64000 ollama serve
```

leave that terminal open. start claude code in another and send a prompt. ollama lists a 256k maximum for `qwen3.5`, but the `CONTEXT` column in `ollama ps` tells you how much you can use now. [5] [3]

see also: [claude code for free](https://dusk.bot/guides/use-claude-code-free)

## does my computer have enough memory?

if `ollama ps` shows `100% GPU` with at least 64k tokens under `CONTEXT`, your gpu has room for that model at ollama's recommended window. [9] [3] a cpu/gpu split puts some of the model in system memory. `100% CPU` puts all of it there. either can slow replies. [9] [2]

on an apple silicon mac, look at available unified memory. on a dedicated graphics card, look at available video memory, or vram. [2] [3]

ollama estimates that `glm-4.7-flash` needs about 23 gb of vram at 64k tokens. [8] a card with 24 gib of vram clears that estimate, yet ollama lists a 32k default for that card. [3] try raising the context length before buying hardware.

qwen's download size tells you how much disk space to set aside. a longer context window needs extra memory. [3] [5]

| local model | download size | when to pick it |
| --- | --- | --- |
| `qwen3.5` | 6.6 to 7.6 gb | start here to follow ollama's manual setup. [5] [1] |
| `qwen3.5:4b` | 3.3 to 4 gb | try this if the larger model runs slowly on your machine. [5] [2] |

see also: [computers for local ai](https://dusk.bot/guides/best-computer-for-local-ai)

## why does claude code say my prompt is too long?

ollama returns `400` with `prompt is too long` when the input leaves no room for a reply. [7] if the first question fails, send a smaller excerpt. in a long chat, ask claude code to summarize earlier messages with this command. [13] [15]

```
/compact
```

if the error keeps coming back, compare the window claude code assumes with `CONTEXT` in `ollama ps`. [10] [3] if claude code warns about an unknown `qwen3.5` model and the sizes differ, use ollama's number. in your shell, set `CLAUDE_CODE_MAX_CONTEXT_TOKENS` to that value and restart claude code. [10]

that setting tells claude code when to summarize. to give the model more space, change the window in ollama. [10] [3]

if the reply cuts off instead, look at the stop reason in ollama's api response. `model_context_window_exceeded` means the window filled during the reply. `max_tokens` means the reply hit its output limit. [7]

## what stops working with ollama?

you lose [remote control from your phone](https://dusk.bot/claude-code-from-your-phone) and voice dictation while the ollama auth token is active. [6] to get both back after the manual setup, open a fresh terminal without the gateway settings and use your claude account. [6]

ollama offers its own web search. support for anthropic's hosted web search is partial, and ollama's api can't force a model to call a particular tool. [1] [7]

ollama provides this integration. anthropic doesn't support routing claude code to non-claude models through a gateway. [1] [16]

## questions

### does ollama run claude itself on my computer?

no. when you choose `qwen3.5` in ollama, qwen answers your prompts on your machine. claude code is the terminal app that gives qwen tools to work with your files. [1] [5]

### does a local ollama model use my claude code plan limits?

no. with the ollama auth token active, claude code uses that token in place of your [claude subscription](https://dusk.bot/ai-plans/claude-code). changing the base url alone can leave your saved claude login active. [16]

### does running claude code locally keep everything offline?

no. ollama says local prompts stay on your device and it doesn't train on your inputs or outputs. [11] claude code saves plain text transcripts locally for 30 days by default. [12] claude code can also send usage metrics and look for updates outside ollama. [6]

### will claude code ask before editing my files?

in manual mode, claude code asks before most edits and shell commands. it can read project files without asking. [17] the terminal defaults to auto mode on supported models, where a model reviews actions for you. qwen isn't on anthropic's list, so claude code starts in manual mode unless you choose another mode. [17]

## sources

1. [ollama's claude code setup](https://docs.ollama.com/integrations/claude-code), checked 28 december 2026
2. [ollama quickstart for local and cloud models](https://docs.ollama.com/quickstart), checked 28 december 2026
3. [ollama context length and gpu memory](https://docs.ollama.com/context-length), checked 28 december 2026
4. [ollama command line reference](https://docs.ollama.com/cli), checked 28 december 2026
5. [ollama's qwen 3.5 model sizes and tool support](https://ollama.com/library/qwen3.5), checked 28 december 2026
6. [anthropic on gateway credentials, status and feature limits](https://code.claude.com/docs/en/llm-gateway-connect), checked 28 december 2026
7. [ollama's anthropic api compatibility and context errors](https://docs.ollama.com/api/anthropic-compatibility), checked 28 december 2026
8. [ollama on launch and memory for glm-4.7-flash](https://ollama.com/blog/launch), checked 28 december 2026
9. [ollama on local servers and reading the processor column](https://docs.ollama.com/faq), checked 28 december 2026
10. [anthropic on correcting the window for a custom model](https://code.claude.com/docs/en/model-config), checked 28 december 2026
11. [ollama privacy policy](https://ollama.com/privacy), checked 28 december 2026
12. [anthropic on local transcripts and telemetry](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
13. [anthropic on fixing a prompt that's too long](https://code.claude.com/docs/en/errors#prompt-is-too-long), checked 28 december 2026
14. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026
15. [claude code help: context window](https://code.claude.com/docs/en/context-window), checked 28 december 2026
16. [claude code help: llm gateway](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
17. [claude code docs: permission modes](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026

## read next

- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
