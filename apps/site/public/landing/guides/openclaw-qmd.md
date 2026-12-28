---
title: "What replaced OpenClaw QMD? How to migrate memory search"
description: "OpenClaw removed QMD. See which settings Doctor moves, how to keep searches local and how to find a missing note after the switch to built-in search."
url: https://dusk.bot/guides/openclaw-qmd
---

# what happened to openclaw qmd memory search?

openclaw dropped qmd, a local search engine for notes, in version 2026.8.1. [2] [9] openclaw now uses built-in sqlite search for memory by default. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-qmd#how-made)

skip the qmd install in older guides. if you used qmd with openclaw, back up before running doctor, the repair tool. [3] doctor moves your folder list into openclaw's new search settings. [1] your markdown files stay put. [1]

## what should i do with an old openclaw qmd setup guide?

keep the list of folders. pick a note in each one so you can tell if openclaw still finds it after the move.

| if the guide mentions | what openclaw does now | what to do |
| --- | --- | --- |
| installing qmd [1] [2] | openclaw removed the qmd memory backend in 2026.8.1 | skip the install. openclaw uses a built-in sqlite engine with keyword, vector and hybrid search |
| the qmd settings [1] [3] | doctor removes `memory.backend`, `memory.qmd` and `memory.search.qmd` | back up before the repair. doctor rewrites your config |
| collections [1] [2] | doctor moves supported paths and collections to `memory.search.extraPaths` | look for your folders there after the repair |
| chat history [1] [2] | doctor carries over session indexing if you had it on in qmd | search with the original agent. built-in memory search can't look through other agents' chats |
| local embeddings [1] [4] | openclaw defaults to openai for embeddings | choose llama.cpp for local search by meaning. set `memory.search.provider` to `"none"` for keywords alone |
| reranking or hyde [1] [4] | qmd model reranking and hyde are not available in the built-in engine | skip those settings. the same note can rank differently |
| the old qmd folder [1] [11] | doctor removes only empty qmd folders | keep the folder. a separate qmd installation may still use it |

see also: [agent memory](https://dusk.bot/glossary/agent-memory)

## how do i move from qmd to built-in memory search?

let doctor read your old settings before you remove anything. [1] an openclaw update may have done the work already. [3] if the qmd settings are gone and your folders appear under `memory.search.extraPaths` in `openclaw.json`, skip the repair. [1] [5]

all commands below come from the docs, read 28 december 2026. use a terminal on the machine running openclaw, outside the gateway. start with a report that makes no changes. [3]

```
openclaw doctor --lint
```

back up your settings, agent databases and workspace. the archive includes credentials, so run this from a private folder outside your workspace. copy external notes separately. save any `.jsonl` transcripts you need too, since the archive skips those in session folders. [6]

```
openclaw backup create --verify
```

if verification fails, stop here. if you use qmd separately, make a copy of its folder too. openclaw added protection for standalone qmd settings and indexes in version 2026.9.7. [11]

by default, openclaw uses an existing openai key for embeddings. that sends text from your notes and searches to openai. if you want to keep both local, choose keyword search or local embeddings before your next sync. [1] [4]

doctor rewrites your config and applies other recommended repairs too. [3] choose the command that fits your gateway.

**openclaw manages the gateway.** doctor stops the gateway for the repair and starts it again on success. [3]

```
openclaw doctor --fix
```

**you use a separate service manager.** stop the gateway through that manager first. in a unix shell, run the repair as the account that owns the data, with the service's settings. start the gateway through the manager after a successful repair. [12]

```
OPENCLAW_SERVICE_REPAIR_POLICY=external openclaw doctor --fix
```

if doctor can't finish, the gateway can stay stopped. fix the problem doctor names before you [restart openclaw](https://dusk.bot/guides/restart-openclaw). [3]

## can i still search my notes locally without qmd?

yes. for keywords alone, set `memory.search.provider` to `"none"` in `openclaw.json`. openclaw calls this mode `fts-only`. [4] [5]

an embedding model lets openclaw find a note when you remember the idea but forget the wording. llama.cpp runs that model on your computer. [4]

for a fresh llama.cpp setup, the first command switches memory search to local. the second asks before downloading the server and model. your chat model stays the same. use the same openclaw profile for both commands. [8]

```
openclaw config set memory.search.provider local
openclaw models auth login --provider llama-cpp --method local
```

## how do i know if openclaw can still find my notes?

search for a distinctive word from a note in an old qmd collection. your agent can quote `MEMORY.md` even if search is broken. openclaw loads that file at the start of a private session. [13]

openclaw indexes the original notes again at the next sync. [1] the first search can start a rebuild. a paid embedding provider can charge you for that work. [7]

you can leave the gateway running for this search. replace `query` with the word you picked. [14] [7]

```
openclaw memory search "query"
```

look for the original file path in the results. the command searches your default agent unless you choose another with `--agent`. [7]

- **daily notes turn up, but the collection is missing.** compare the folder with `memory.search.extraPaths`. openclaw skips symbolic links. for an [obsidian vault](https://dusk.bot/guides/openclaw-obsidian), use the real folder's full path. [5]
- **openclaw finds the filename but misses a paraphrase.** a filename match can work without embeddings. in the control ui, open **memory → overview → test** to see if the provider responds. [4] [7]
- **openclaw warns that results are stale.** give the rebuild time to finish. openclaw can still show matches from the previous index while it works. [1] [7]

see also: [claude code memory](https://dusk.bot/guides/claude-code-memory)

## when do i need to rebuild the memory index myself?

rebuild if results stay stale or openclaw reports an index mismatch after you change embedding models. a change to the folder list alone starts a rebuild on the next search. [1] [5]

stop the gateway before indexing. your embedding provider may charge for the full rebuild. replace `main` with the affected agent's id. start the gateway again when indexing finishes. [1] [7]

```
openclaw memory index --force --agent main
```

## why do the same notes come back in a different order?

qmd could ask a model to sort the matches a second time. openclaw's built-in search skips that step. [9] [1]

qmd could also expand a question into several searches. one technique, hyde, drafts a possible answer and looks for notes that resemble it. openclaw retired that feature along with the qmd backend. [10] [2]

openclaw's hybrid search combines keyword matches with matches by meaning. openclaw gives older daily notes less weight. age doesn't count against undated notes. try the filename if you know which decision you're after. [4]

## can i delete the old qmd folder?

yes, though it's safe to leave `~/.openclaw/agents/<agentId>/qmd/` where it is. deleting it is permanent and could wipe a separate qmd index. back up the folder and confirm no other qmd installation uses it before removing it. [1] [11]

keep `openclaw-agent.sqlite` and its companion files. that database holds sessions and transcripts alongside the search index. rebuilding the index can't bring back deleted conversations. [1]

## questions

### can i still use qmd outside openclaw?

yes. qmd still runs as a separate local search tool. installing qmd again won't make it an openclaw memory backend. [9] [1]

### do i need to import my openclaw memory after qmd?

no. openclaw stores notes as plain markdown files in the agent workspace. [14] the control ui's import option brings in notes from codex, claude code and hermes. openclaw reads your existing notes where they are. [14] [2]

### what if i already deleted the qmd settings?

recover the folder list from your backup and add the paths to `memory.search.extraPaths` in `openclaw.json`. openclaw searches subfolders too. for a folder outside the workspace, `excludePaths` won't keep private notes out of the index. point to a narrower folder or use `pattern` to select the files you want. [5]

## sources

1. [openclaw built-in memory and migration from qmd](https://docs.openclaw.ai/concepts/memory-builtin.md), checked 28 december 2026
2. [openclaw 2026.8.1 release notes on retiring qmd](https://docs.openclaw.ai/releases/2026.8.1/memory.md), checked 28 december 2026
3. [openclaw doctor checks and repairs](https://docs.openclaw.ai/cli/doctor/running.md), checked 28 december 2026
4. [openclaw memory search, embeddings and ranking](https://docs.openclaw.ai/concepts/memory-search.md), checked 28 december 2026
5. [openclaw memory settings and additional folders](https://docs.openclaw.ai/reference/memory-config.md), checked 28 december 2026
6. [openclaw backup contents and skipped files](https://docs.openclaw.ai/cli/backup.md), checked 28 december 2026
7. [openclaw memory commands and gateway requirements](https://docs.openclaw.ai/cli/memory.md), checked 28 december 2026
8. [openclaw local embeddings with llama.cpp](https://docs.openclaw.ai/plugins/llama-cpp.md), checked 28 december 2026
9. [qmd search engine and model reranking](https://github.com/tobi/qmd), checked 28 december 2026
10. [qmd query expansion and hyde](https://github.com/tobi/qmd/blob/main/docs/SYNTAX.md), checked 28 december 2026
11. [openclaw 2026.9.7 release notes on standalone qmd files](https://docs.openclaw.ai/releases/2026.9.7.md), checked 28 december 2026
12. [openclaw repairs with an external gateway supervisor](https://docs.openclaw.ai/cli/doctor/recovery.md), checked 28 december 2026
13. [openclaw: user model](https://docs.openclaw.ai/concepts/user-model.md), checked 29 december 2026
14. [openclaw: memory overview](https://docs.openclaw.ai/concepts/memory.md), checked 28 december 2026

## read next

- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)
- [**how do i set up an openclaw slack bot?** two tokens, no public address.](https://dusk.bot/guides/openclaw-slack)
- [**how do i set up an openclaw telegram bot?** a pairing code means your message got through.](https://dusk.bot/guides/openclaw-telegram)
- [**how do i uninstall openclaw completely?** remove the gateway before the command.](https://dusk.bot/guides/uninstall-openclaw)
- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
