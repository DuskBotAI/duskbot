---
title: "How OpenClaw memory works and why it forgets"
description: "Find the note OpenClaw saved, see what reached the model, import memory from other tools and rebuild search without losing your chats."
url: https://dusk.bot/guides/openclaw-memory
---

# how does openclaw memory work?

openclaw saves memory as markdown files in `~/.openclaw/workspace` by default. [21]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-memory#how-made)

ask it to save decisions in `MEMORY.md` and preferences in `USER.md` at the workspace root. daily notes go under `memory/` by date. [1] [13] if it forgets, find the line on disk first. then run `openclaw memory search "query"` with a distinctive word from it. [1] [11]

## where does openclaw keep my notes and when does it read them?

on the computer running the gateway, run `openclaw agents list` to find your agent's workspace. openclaw doesn't merge notes from old workspaces. [2] [13]

here's what the default `memory-core` plugin keeps with sqlite. [17] [22]

| file or index | what it holds | when openclaw uses it | after an index reset |
| --- | --- | --- | --- |
| `MEMORY.md` [3] [5] | lasting decisions and short summaries | at the start of eligible private chats. groups, channels, subagents and cron jobs skip it | file stays |
| `USER.md` (optional) [2] [5] | current preferences and how you like to work | at session start, with a separate limit of 4,000 characters | file stays |
| `memory/YYYY-MM-DD.md` or `memory/YYYY-MM-DD-<slug>.md` [1] [6] | daily notes and the discussion behind decisions | today's and yesterday's notes can load on the first turn after `/new` or `/reset` in chat. older notes are searchable | files stay |
| sqlite index in `openclaw-agent.sqlite` [4] [5] | pieces of notes for keyword search and embeddings for matching by meaning | when you or your agent search | index and cached embeddings cleared |

see also: [openclaw heartbeat](https://dusk.bot/guides/openclaw-heartbeat)

## how do i get openclaw to remember a decision?

**ask your agent to save the decision and name the file it changed.** it should confirm only after writing the note. [1]

if you decide to send invoices on fridays, ask for the billing day in `MEMORY.md` and the discussion in the day's note. [1] [21] if you prefer a short invoice summary, put that preference in `USER.md` and replace it when it changes. [3]

open **Agent settings → Files** in the control ui. look for the line about friday in the root `MEMORY.md` file. if the file is missing, choose **Add file**, enter the decision and select **Save**. [8]

by default, before summarizing a long chat, openclaw silently asks the agent to save important details. [21] the built-in plugin appends to the daily note. if the sandbox blocks writes, openclaw skips the save and summarizes anyway. [1]

if the decision exists only in chat, use **Import memory → From past sessions** to preview and import trusted excerpts. look under `memory/session-backfill/<agent-id>/` for the dated copies. [5]

## why did openclaw miss a line i can see in memory.md?

**compare the file on disk with the part the model saw.** after a reply, send `/context list` in the chat. [23] [7]

find `MEMORY.md` under `Injected workspace files` and compare `raw` with `injected`. a smaller second number means the model got a shortened copy. the file on disk stays intact. [7] [9]

startup files get 20,000 characters each and 60,000 in total by default. [6] `USER.md` has a lower cap. [24] move detailed logs into `memory/` and leave a short decision in the main file. [1]

**using codex inside openclaw?** when memory tools are available, codex reads `MEMORY.md` through them. ask it to use `memory_get` with the file path. [9] [1]

**looking for yesterday's note?** sending `/new` or `/reset` alone doesn't call the model. recent daily notes can load when you send your next message. [25] ask the agent to use `memory_search` for older details. [1]

## how do i import memory from codex, claude code or hermes?

**open Settings → Import memory in the control ui.** you need `operator.admin` access. choose the destination agent, review the filenames, select the collections and confirm. [26] [8]

if the list is empty, look for the originals on the gateway computer. opening the dashboard on your laptop won't make its files visible to a remote gateway. [26]

- **codex**. openclaw copies `MEMORY.md` and `memory_summary.md` from `~/.codex/memories` or `CODEX_HOME/memories` into the `memory/imports/codex/` folder. [1]
- **[claude code](https://dusk.bot/guides/claude-code-memory)**. markdown from `~/.claude/projects/*/memory` and any configured `autoMemoryDirectory` goes into the `memory/imports/claude-code/` folder. [1]
- **hermes**. look for copies of `memories/MEMORY.md` and `memories/USER.md` in the `memory/imports/hermes/` folder. [19]

openclaw leaves the originals alone and skips credentials, settings and transcripts. you can search the copies. importing leaves the agent's own `MEMORY.md` unchanged. [21] [1]

**Replace existing imports** overwrites conflicting copies after a verified backup. if you want those changes, enable it, refresh and confirm. [1] [8]

## what if openclaw memory search finds nothing?

**search for a distinctive word from the saved line before stopping the gateway.** terminal search updates the index before it returns. [5] [22]

replace `query` with your word and add `--json` at the end for the results below. search uses the default agent unless you add `--agent <id>` with your agent's id. [1] [5]

```
openclaw memory search "query"
```

| what you see | what to do next |
| --- | --- |
| `{"results":[]}` | no match. try the exact filename. [5] [11] if `memory_get` can read the file, look for a matching rule in `memory.search.excludePaths` before rebuilding. [10] |
| `stale: true` | read `warning` and `action` for the next step. after a folder change, let the automatic rebuild finish and search again. [5] [4] |
| `"status":"disabled"` | memory is off even if the command succeeded. check that `memory.search.enabled` is `true` for this agent. [5] [10] |
| search finds the note but the agent forgets | send `/active-memory status` in chat. if paused, use `/active-memory on` for this session. [15] by default, active memory searches deeper when you ask about the past and ordinary recall finds no strong match. [14] |

if `plugins.slots.memory` selects another plugin, terminal memory search is unavailable. rebuilding the built-in index won't fix that plugin. [5]

for old search collections, follow the [qmd migration steps](https://dusk.bot/guides/openclaw-qmd) first. [4] the [obsidian wiki](https://dusk.bot/guides/openclaw-obsidian) works alongside the memory plugin. [1]

## how do i rebuild the index without losing my chats?

**confirm the note exists, then rebuild the index in place.** the default database is `~/.openclaw/agents/<agentId>/agent/openclaw-agent.sqlite` and it also holds sessions and transcripts. never delete it or its `-wal`, `-shm` or `-journal` files. rebuilding can't recover lost chats. [4]

stop the gateway for memory status, indexing and reset. [27] replies pause across all channels. [20] in an interactive terminal, run `openclaw gateway stop` for an installed service. for a foreground gateway, press **Ctrl-C** in its terminal. [12]

replace `<agent-id>` including the brackets with the id from `openclaw agents list` throughout. [2] `--deep` calls the embedding provider. rebuilding can cost money. [5] [4]

```
openclaw memory status --agent <agent-id> --deep
```

- `Embeddings: unavailable` means you should verify the provider, credentials and model first. [4]
- `Vector store: unavailable` means the sqlite accelerator didn't load. search still works more slowly. [4]

for persistent stale results or an `index identity` mismatch, rebuild and compare status. openclaw keeps the old index until the replacement is ready. [5] [27]

```
openclaw memory index --agent <agent-id> --force --verbose
openclaw memory status --agent <agent-id> --deep
```

**need to discard cached embeddings too?** use this pair instead. reset asks for confirmation and clears the index and cache. your markdown files, sessions and transcripts stay. [27] [21]

```
openclaw memory reset --agent <agent-id>
openclaw memory index --agent <agent-id>
```

if indexing fails, keep the database files. run `openclaw backup create --verify` before further repairs. keep the archive private because it includes credentials. [4] [18]

start the service with `openclaw gateway start` or run `openclaw gateway run` in the foreground. [12] repeat the same search and look for the saved line. [5]

see also: [restart openclaw](https://dusk.bot/guides/restart-openclaw)

## questions

### does openclaw delete daily notes after 30 days?

no. a dated note loses half its ranking weight in hybrid search after 30 days. the file stays until you delete it. `MEMORY.md` and `USER.md` keep their weight. [11] [16]

### can openclaw remember something i said in another chat?

yes. the same agent can recall private chats by default when `session.dmScope` is unset or `"main"` with no binding override. direct message isolation turns that default off. groups and channels are excluded from this feature. [28] [10] background indexing can send eligible chats to your embedding provider and cost money before your first search. [10]

### can i search my notes without an openai api key?

yes. openclaw defaults to openai embeddings for matching by meaning. for keyword search alone, set `memory.search.provider` to `"none"` in `openclaw.json` and look for `fts-only` in memory status. [10] [11]

### can a memory make openclaw ask before running commands?

a note can remind the agent to ask. it can't enforce that rule. [1] by default, openclaw can run commands for the trusted owner without prompting. use [approval settings](https://dusk.bot/guides/is-openclaw-safe) for a firm limit. [29] [1]

## sources

1. [openclaw memory files, imports and automatic saves](https://docs.openclaw.ai/concepts/memory), checked 29 december 2026
2. [openclaw workspace locations and file editor](https://docs.openclaw.ai/concepts/agent-workspace), checked 29 december 2026
3. [openclaw preferences and private session limits](https://docs.openclaw.ai/concepts/user-model), checked 29 december 2026
4. [built-in memory search and safe sqlite recovery](https://docs.openclaw.ai/concepts/memory-builtin), checked 29 december 2026
5. [openclaw memory commands and search results](https://docs.openclaw.ai/cli/memory), checked 29 december 2026
6. [workspace file limits and daily notes after a reset](https://docs.openclaw.ai/gateway/config-agents/workspace-and-bootstrap), checked 29 december 2026
7. [how to read the openclaw context report](https://docs.openclaw.ai/concepts/context), checked 29 december 2026
8. [control ui file editing and memory import permissions](https://docs.openclaw.ai/web/control-ui/settings), checked 29 december 2026
9. [workspace files in the model prompt and codex behavior](https://docs.openclaw.ai/concepts/system-prompt), checked 29 december 2026
10. [openclaw memory settings, excluded paths and private chat recall](https://docs.openclaw.ai/reference/memory-config), checked 29 december 2026
11. [keyword search, embedding providers and note ranking](https://docs.openclaw.ai/concepts/memory-search), checked 29 december 2026
12. [stopping and starting a service or foreground gateway](https://docs.openclaw.ai/help/faq/logging-and-debugging), checked 29 december 2026
13. [openclaw memory on a remote gateway computer](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 29 december 2026
14. [when active memory searches before a reply](https://docs.openclaw.ai/concepts/active-memory/how-it-works), checked 29 december 2026
15. [active memory controls for the current chat](https://docs.openclaw.ai/concepts/active-memory/session-controls), checked 29 december 2026
16. [how long openclaw keeps memory files](https://docs.openclaw.ai/help/faq/sandboxing-and-memory), checked 29 december 2026
17. [the default openclaw memory plugin](https://docs.openclaw.ai/tools/plugin), checked 29 december 2026
18. [creating and verifying an openclaw backup](https://docs.openclaw.ai/cli/backup), checked 29 december 2026
19. [hermes memory files and their import destination](https://docs.openclaw.ai/install/migrating-hermes), checked 29 december 2026
20. [how the openclaw gateway connects all channels](https://docs.openclaw.ai/concepts/architecture), checked 29 december 2026
21. [openclaw: memory overview](https://docs.openclaw.ai/concepts/memory.md), checked 28 december 2026
22. [openclaw: builtin memory](https://docs.openclaw.ai/concepts/memory-builtin.md), checked 28 december 2026
23. [openclaw: slash commands](https://docs.openclaw.ai/tools/slash-commands.md), checked 28 december 2026
24. [openclaw: user file character limit](https://docs.openclaw.ai/concepts/user-model.md), checked 29 december 2026
25. [openclaw: daily notes after a reset](https://docs.openclaw.ai/gateway/config-agents/workspace-and-bootstrap.md), checked 29 december 2026
26. [openclaw: memory import permissions](https://docs.openclaw.ai/web/control-ui/settings.md), checked 29 december 2026
27. [openclaw: memory commands while the gateway runs](https://docs.openclaw.ai/cli/memory.md), checked 29 december 2026
28. [openclaw: private conversation recall defaults](https://docs.openclaw.ai/reference/memory-config.md), checked 29 december 2026
29. [openclaw docs: security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 28 december 2026

## read next

- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**how much does perplexity cost?** upgrading from pro to max means paying monthly.](https://dusk.bot/ai-plans/perplexity)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what are the best apps like grok?** where to get news and make a clip for free.](https://dusk.bot/alternatives/grok)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
