---
title: "How to use OpenClaw with Obsidian and protect your notes"
description: "Let OpenClaw search selected notes in your Obsidian vault and write drafts in one folder. See what memory-wiki creates and which edits survive a rebuild."
url: https://dusk.bot/guides/openclaw-obsidian
---

# how do i use openclaw with obsidian?

openclaw is an ai agent that can search your obsidian vault. [20] [21] give openclaw read-only access to `notes/` and let it write only in `drafts/`. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-obsidian#how-made)

point `memory.search.extraPaths` at the notes folder. [2] skip the `memory-wiki` plugin unless you want a separate vault of generated pages with links to their sources. [22] [7]

## which notes can openclaw read or change?

an obsidian vault is a folder of markdown files. [1] use your computer's file permissions to limit what the openclaw account can change. [3] [4]

| folder | access to give openclaw | what happens to your notes |
| --- | --- | --- |
| `notes/` in your vault [2] [3] | read only | openclaw can search the originals when you add this folder to `memory.search.extraPaths` |
| `drafts/` in your vault [1] [5] | read and write | openclaw can create and overwrite drafts. obsidian shows the changes automatically |
| your journal and `.obsidian/` [1] [3] | no access | the account running openclaw can't open your private entries or change vault settings |
| `memory/` in the agent workspace [6] | read and write outside the vault | openclaw can add to its own daily note when it shortens a long chat |
| optional wiki vault [7] | read and write in a separate folder | `memory-wiki` creates source pages and reports. edits inside the marked notes block survive a rebuild |

see also: [openclaw qmd](https://dusk.bot/guides/openclaw-qmd), [obsidian](https://dusk.bot/integrations/obsidian)

## how do i keep openclaw from editing my originals?

run the openclaw gateway, the service behind your chats, under a separate account on your computer. [4] with [openclaw's default permissions](https://dusk.bot/guides/is-openclaw-safe), commands can run without asking. if openclaw runs under your login, it can edit or delete the same notes you can. [8] [5]

back up your vault first. [18] from your usual account, create `notes/` and `drafts/` side by side. keep the vault folder itself read-only for the gateway account. use the table above to set access for each folder and the files inside. [3]

on a mac, select a folder in finder, choose **file**, then **get info**. add the gateway account under **sharing & permissions**. set `notes/` to **read only** for that account. include the files already inside. set `drafts/` to **read & write**. [3]

sign in as the gateway account. try saving an edit to a disposable note in `notes/` and creating a new file in `drafts/`. only the draft should save. open it from your usual account too. once both checks pass, put the notes you want openclaw to search in `notes/`.

## how do i get openclaw to search my obsidian vault?

give `memory.search.extraPaths` the full path to `notes/` on the computer running openclaw. built-in search scans subfolders and skips symbolic links. [2] [21] if your vault sits outside the agent workspace, `excludePaths` won't filter its contents. point search at the smallest folder you want to share. [2]

openclaw uses openai by default for embeddings, which let you search by meaning. a remote provider can receive note text and charge for indexing. [10] [2] set `provider` to `none` for keyword search only. [10] your [chat model](https://dusk.bot/guides/best-model-for-openclaw) can still see the passages openclaw finds. [11]

the settings below apply to all agents. to limit search to a particular agent, put the settings under `agents.entries.<id>.memory.search` instead. any folders you list globally still count. [2]

merge this into the gateway account's `~/.openclaw/openclaw.json` file. replace the path with yours. changing an existing provider can require an index rebuild. [9] [2]

```
{
  "memory": {
    "search": {
      "provider": "none",
      "extraPaths": ["/path/to/vault/notes"]
    }
  }
}
```

ask openclaw to use `memory_search` for an unusual phrase in your disposable note. look for the filename and the line containing the phrase. the first search after you add a folder starts a rebuild. if openclaw warns that results are stale, try again once it finishes. [6] [21]

## how do i send drafts back to obsidian?

start a local openclaw session in the vault's `drafts/` folder. in the control panel, choose **new session**, select **local** and pick that folder. choosing a folder outside the agent workspace requires an openclaw administrator. [12]

keep only drafts there. even with **ask me** selected under **permissions**, openclaw's file tools can edit files in that folder without asking. the prompt covers commands. commands on your approved list can run without a prompt and may reach outside the folder. [5]

for [meeting notes](https://dusk.bot/use-cases/meeting-notes), put a sample decision in `notes/alpha.md` and try this request.

use `memory_search` to find the decision in `notes/alpha.md` and the line that supports it. if `decision.md` already exists in the current folder, stop. otherwise, create it and save both there.

open `drafts/decision.md` in obsidian and compare the line with the original. keep `drafts/` out of `extraPaths` so a later search won't mistake the draft file for another source. [1] [2]

see also: [openclaw memory](https://dusk.bot/guides/openclaw-memory)

## what does the openclaw memory plugin do to my notes?

openclaw's default memory plugin, `memory-core`, indexes your obsidian notes without rewriting the originals. the index normally lives in the agent's sqlite database. [21] a search alone won't add the matches to `MEMORY.md`. [19]

openclaw keeps its own plain markdown files in the agent workspace. use `MEMORY.md` for lasting decisions. [6]

before openclaw shortens a long chat, `memory-core` can append details to `memory/YYYY-MM-DD.md` in that workspace. this automatic save is on by default. it leaves existing text alone and skips the save if the sandbox blocks workspace writes. [6]

the optional `memory-wiki` plugin builds pages you can browse in obsidian. its default `isolated` mode uses the wiki's own sources. adding a search folder doesn't import those notes into the wiki. choose `bridge` mode to bring in material your memory plugin exports, including daily notes. [7]

## how do i open the memory wiki in obsidian?

give the wiki its own empty folder outside your personal vault. obsidian warns that links can break when you put one vault inside another. [1] choose a folder both accounts can open. give the gateway write access there. [3]

in `openclaw.json` merge this into `plugins.entries.memory-wiki.config` and replace the path. `renderMode` changes the markdown format from `native` to `obsidian`. [7]

```
{
  "vault": {
    "path": "/path/to/wiki",
    "renderMode": "obsidian"
  }
}
```

these commands are from the docs, read 28 december 2026. [13] run them as the gateway account from the root of your original vault. replace `./notes/alpha.md` and the search term if you used a different note.

```
openclaw plugins enable memory-wiki
openclaw wiki init
openclaw wiki ingest ./notes/alpha.md
openclaw wiki search "alpha"
```

openclaw creates starter pages in the wiki folder. the import turns the selected file into a page under `sources/` and rebuilds the wiki. [13] [7] in obsidian, choose **manage vaults**, then **open folder as vault** and select the wiki folder. [14]

on a wiki page, put your own edits inside the block marked for human notes. openclaw preserves that block when it rebuilds the page. [7] for open knowledge format imports, look under `## Notes` between `<!-- openclaw:human:start -->` and `<!-- openclaw:human:end -->`. importing again can replace everything outside those markers. [7]

## questions

### can openclaw read one obsidian note without indexing the vault?

yes. start a local openclaw session in the folder that contains the note. an openclaw administrator can pick a folder outside the agent workspace. [12] choose **read only** under **permissions** and ask for the note by filename. that mode blocks commands and edits through openclaw's own file tools. [5]

### does obsidian have to be open for openclaw to work?

no. openclaw can search markdown and build the wiki with obsidian closed. [21] [7] to open pages in the desktop app, openclaw can also use obsidian's command line tool. the tool launches obsidian if needed. [7] [15] openclaw rejects `obsidian.useOfficialCli: true` with `vault.scope: "agent"` because the cli uses a shared vault name. [7]

### can i chat with openclaw inside obsidian?

yes, but the openclaw community plugin comes from humanity labs, a third party. it adds a chat sidebar, and its current-note command sends the open note to the agent. [16]

setup asks for your gateway token. you must also run its script with `sudo`, which changes openclaw's browser origin check. repeat that after every openclaw update. [16] community plugins inherit obsidian's access to your files. leave restricted mode on if you only need openclaw to search the folder. [17]

### can i get a note back if openclaw overwrites it?

only if you have an earlier copy. on the device where you edited the note, open obsidian settings and choose **file recovery** under **core plugins**. under **snapshots**, choose **view** and search by filename. if there's no snapshot, look in your backup. [18]

## sources

1. [obsidian on vault folders and outside edits](https://obsidian.md/help/data-storage), checked 28 december 2026
2. [openclaw memory search paths and exclusions](https://docs.openclaw.ai/reference/memory-config.md), checked 28 december 2026
3. [apple on file and folder permissions in finder](https://support.apple.com/guide/mac-help/change-permissions-for-files-folders-or-disks-mchlp1203/mac), checked 28 december 2026
4. [openclaw on running the gateway under its own account](https://docs.openclaw.ai/gateway/security/secrets-and-storage.md), checked 28 december 2026
5. [openclaw session permissions and command approvals](https://docs.openclaw.ai/gateway/permission-modes.md), checked 28 december 2026
6. [openclaw memory files and automatic saves](https://docs.openclaw.ai/concepts/memory.md), checked 28 december 2026
7. [openclaw memory wiki settings and preserved notes](https://docs.openclaw.ai/plugins/memory-wiki.md), checked 28 december 2026
8. [openclaw on where commands run by default](https://docs.openclaw.ai/start/why-openclaw/the-trust-boundary.md), checked 28 december 2026
9. [openclaw configuration file](https://docs.openclaw.ai/gateway/configuration.md), checked 28 december 2026
10. [openclaw keyword search and embedding providers](https://docs.openclaw.ai/concepts/memory-search.md), checked 28 december 2026
11. [what openclaw sends to the chat model](https://docs.openclaw.ai/concepts/context.md), checked 28 december 2026
12. [openclaw session folders and administrator access](https://docs.openclaw.ai/web/control-ui/sessions-and-sidebar.md), checked 28 december 2026
13. [openclaw wiki commands and imports](https://docs.openclaw.ai/cli/wiki.md), checked 28 december 2026
14. [obsidian on opening a folder as a vault](https://obsidian.md/help/manage-vaults), checked 28 december 2026
15. [obsidian command line requirements](https://obsidian.md/help/cli), checked 28 december 2026
16. [obsidianclaw chat sidebar and active note command](https://github.com/oscarhenrycollins/obsidianclaw), checked 28 december 2026
17. [obsidian community plugin permissions](https://obsidian.md/help/plugin-security), checked 28 december 2026
18. [obsidian file recovery and local snapshots](https://obsidian.md/help/plugins/file-recovery), checked 28 december 2026
19. [openclaw memory core and indexing](https://docs.openclaw.ai/concepts/memory-architecture.md), checked 28 december 2026
20. [openclaw on what its ai agent does](https://docs.openclaw.ai/start/why-openclaw.md), checked 28 december 2026
21. [openclaw: builtin memory](https://docs.openclaw.ai/concepts/memory-builtin.md), checked 28 december 2026
22. [openclaw: plugin inventory](https://docs.openclaw.ai/plugins/plugin-inventory.md), checked 28 december 2026

## read next

- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**can i use dusk bot for free as a student?** quiz me on my notes, one question at a time.](https://dusk.bot/for/students)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
