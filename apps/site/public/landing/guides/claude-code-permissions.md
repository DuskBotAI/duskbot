---
title: "Claude Code permissions and how to stop repeat prompts"
description: "Copy Claude Code permission rules for Bash, files, websites and MCP tools. Find out why a command you allowed still asks for approval."
url: https://dusk.bot/guides/claude-code-permissions
---

# how do i stop claude code asking for permission every time?

type `/permissions` inside claude code to choose which commands can run without your approval. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-permissions#how-made)

for a test script you trust, put `Bash(npm test)` under **allow** and `Bash(git push *)` under **ask** to review matching pushes. [1] claude code reads **deny** first, then **ask**, then **allow**. the first match wins. [1]

## which claude code permission rule should i use?

put each rule in the list shown below, under `permissions` in your settings file. [1] an empty `allow` list still leaves room for commands to run under your [permission mode](https://dusk.bot/guides/claude-code-modes). [1] from v2.1.283, interactive terminal sessions default to auto when it’s available and to manual otherwise. [3]

read a script before you approve it. a script can delete files, and removing its permission won’t restore a file you have no other copy of. [1] [3]

| what you want | list | rule to copy | what it covers |
| --- | --- | --- | --- |
| run the usual tests [1] | `allow` | `Bash(npm test)` | the exact command, without extra arguments |
| review pushes [1] | `ask` | `Bash(git push *)` | commands starting with `git push`, with or without arguments |
| remove the bash tool [1] | `deny` | `Bash` | claude no longer sees bash in its list of tools |
| review changes to one file [1] | `ask` | `Edit(/package.json)` | built-in edits and writes to that file in the primary working directory, using project settings |
| block reads of environment files [1] | `deny` | `Read(.env)` | files named `.env` at any depth under the directory the rule starts from |
| keep the editor out of build output [1] | `deny` | `Edit(/dist/**)` | all built-in file editors under the project’s top-level `dist` folder, using project settings |
| block fetches from one website [1] | `deny` | `WebFetch(domain:example.com)` | also adds the host to the sandbox’s list of denied domains |
| review one mcp tool [1] | `ask` | `mcp__docs__search` | a tool named `search` on a server named `docs` |
| block every tool on that server [1] | `deny` | `mcp__docs__*` | every tool the `docs` server offers |

see also: [claude code for video editing](https://dusk.bot/guides/claude-code-for-video-editing), [claude code plan mode](https://dusk.bot/guides/claude-code-plan-mode)

## how do i approve one exact command?

**leave the star off the rule if you want to approve only the command on screen.** [1]

on the **bash command** prompt, read what follows **yes, and don’t ask again for**. if it says `npm test *`, you’re also approving future runs with extra arguments. choose **yes** for this run if you trust it. [1]

then type this at the claude code prompt. `/allowed-tools` opens the same dialog. [2]

```
/permissions
```

1. open **allow** and add `Bash(npm test)`. [1]
2. save the rule to `.claude/settings.local.json` for this repository. [1]
3. if you already approved `Bash(npm test *)`, remove that wider rule. adding the exact one leaves the wider one in place. [1]

from v2.1.234, you can change a rule while claude works. the change takes effect on the next tool call. [1]

## where do i save claude code permission rules?

**start with `.claude/settings.local.json` for your own rules in one repository.** use `.claude/settings.json` for rules you want to share with the project. `~/.claude/settings.json` holds your rules across projects. [1]

here’s a starter file for a project whose test script you trust to run without another prompt. if you already have a `permissions` section, add the entries to its existing lists. [1]

```
{
  "permissions": {
    "allow": [
      "Bash(npm test)"
    ],
    "ask": [
      "Bash(git push *)",
      "Edit(/package.json)"
    ],
    "deny": [
      "Read(.env)",
      "Read(.env.*)",
      "Edit(.env)",
      "Edit(.env.*)"
    ]
  }
}
```

the second read rule covers names like `.env.local`. the edit rules cover the built-in file editors. a test script can still open those files itself. [1]

before you trust an unfamiliar project, read its `.claude/` folders and `.mcp.json` files. project hooks can run commands on your computer. claude code waits for you to trust the folder before it uses the project’s `allow` list. its `ask` and `deny` rules apply earlier. [1]

the [claude code settings guide](https://dusk.bot/guides/claude-code-settings) covers where each file belongs.

## why does claude code still ask after i allow a command?

**open `/permissions` and look for a matching rule in every settings file the dialog lists.** [1] a more specific rule doesn’t get priority. [1]

suppose you saved the starter file above. your user settings also contain `Bash(npm *)`. which list holds that rule decides what happens to `npm test`. [1]

- **deny** blocks the test. the local approval can’t make an exception. [1]
- **ask** brings the prompt back. if you meant to review installs, narrow your rule to `Bash(npm install *)`. [1]
- **allow** approves a much larger set of commands. remove it if the test is all you meant to approve. [1]

if your organization put the deny rule in managed settings, a command-line approval can’t override it either. [1]

if none of those rules explains the block, look for a `PreToolUse` hook. a hook that exits with code `2` can stop a command before claude code considers your allow rule. [1]

## what does the star in a bash permission rule match?

**a star matches any text, including spaces. put it after the part of the command you want to keep fixed.** [1]

- **a missing space widens the rule.** `Bash(ls )` matches `ls` and `ls -la`. `Bash(ls)` also matches `lsof`. the older spelling `Bash(ls:)` means the same as `Bash(ls )`. [1]
- **a star before the subcommand leaves the action open.** `Bash(git * main)` matches merges and pushes to `main`. if you meant to allow history lookups, use `Bash(git log *)`. [1]
- **the same action can look different.** the starter file’s push rule misses `git -C. push` because the words before `push` changed. [1]
- **a second command needs its own approval.** in `npm test && npm run build`, the test rule covers only the first part. ask claude to run the tests alone if you don’t need the build. [1]
- **a log file adds another decision.** in `npm test > test.log`, claude code also considers the destination against your edit rules. ask for the output in the terminal if you don’t need a file. [1]

when you save an approval for a combined command, claude code can save up to five separate rules. open `/permissions` to see which parts it kept. [1]

## can a script still read a file i’ve blocked?

**yes. a test script can open `.env` even when `Read(.env)` stops claude’s file reader.** [1]

claude code can catch a shell command that names the file directly. it can miss a search through the whole folder or a node script that opens the file itself. use the [claude code sandbox](https://dusk.bot/guides/claude-code-sandbox) to limit shell access through the operating system. turn off retries outside the sandbox. [1]

if the built-in file tools still reach a file, look at the rule itself.

- **wrong tool.** use `Read(docs/**)**` for searches and `Edit(docs/)` for writes. claude code accepts `Grep(docs/**)**` and `Write(docs/)` as rules but won’t match those paths. [1]
- **wrong starting folder.** in project or local settings, `Read(/secrets/**)` starts at your primary working directory. in user settings, it points inside `~/.claude/secrets/`. use `//` for an absolute path or `~/` to start at home. [1]

a read denial also blocks `Edit` and, from v2.1.228, `Write` on the same path. add an `Edit` denial to cover `NotebookEdit` too. [1]

## how do i limit access to a website or an mcp tool?

**name the domain in a web rule or the individual tool in an mcp rule.** [1]

denying `WebFetch` removes the fetch tool. shell commands can still reach websites. denying `WebFetch(domain:*)` keeps the tool, refuses every fetch and blocks network hosts for sandboxed commands. [1]

for an [mcp server](https://dusk.bot/guides/claude-code-mcp-servers), use the name that appears in its tools. a server called `my.server` becomes `my_server`, so its `search` tool would be `mcp__my_server__search`. [1]

an mcp allow rule with arguments in parentheses won’t match. use the tool name alone. if your organization sets a claude.ai connector tool to `ask` and that setting reaches claude code in your session, your own allow rule won’t silence the prompt. [1]

## questions

### can i allow all bash commands in claude code?

yes, but a shell command could delete the only copy of a file without asking. keep broad approvals to a disposable environment without internet access. [3] putting `Bash` in `permissions.allow` covers the whole tool. `Bash(*)` means the same thing. matching ask and deny rules still take priority. [1] there are [safer ways to cut permission prompts](https://dusk.bot/guides/claude-code-dangerously-skip-permissions).

### why did claude code forget my don’t ask again choice?

for file edits, that approval lasts until the session ends. [1] a permanent bash approval normally goes into `.claude/settings.local.json` at the git repository root. worktrees share the main checkout’s saved rule. windows and folders outside git can use a different location. [1]

### can i put permission rules in `CLAUDE.md`?

instructions in `CLAUDE.md` guide what claude tries to do. they can’t grant or revoke access. [1] use `/permissions` to enforce a restriction. the [claude code rules guide](https://dusk.bot/guides/claude-code-rules) explains where project instructions fit.

### how do i use `--allowedTools` for one run?

pass the exact rule when you start claude code from your shell. use a repository you trust. a `-p` run skips the workspace trust dialog, and project hooks can still run. [1] this example lets the test script run without your approval. [3]

```
claude -p "run npm test and report any failures" --allowedTools "Bash(npm test)"
```

if an allow rule in `.claude/settings.json` works interactively but fails in a script, look for `this workspace has not been trusted`. a `-p` run ignores that file’s allow rules in a folder you haven’t trusted. [1]

## sources

1. [claude code permission rules, matching and settings](https://code.claude.com/docs/en/permissions), checked 29 december 2026
2. [claude code commands and aliases](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [claude code permission modes and unattended runs](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026

## read next

- [**how does claude code turn a prompt into a file edit?** the model chooses. the tool edits.](https://dusk.bot/guides/claude-code-architecture)
- [**how do i change the model in claude code?** change the model without losing the chat.](https://dusk.bot/guides/claude-code-change-model)
- [**which claude code environment variables do i need?** one variable can change who pays.](https://dusk.bot/guides/claude-code-environment-variables)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**how do i change the way claude code replies?** shorter replies, same coding work.](https://dusk.bot/guides/claude-code-output-styles)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
