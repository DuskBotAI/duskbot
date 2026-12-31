---
title: "Codex hooks examples and how to fix review warnings"
description: "Copy two Codex hooks to block a shell command and format a file after an edit. Find hooks.json, review new hooks and fix ones that never run."
url: https://dusk.bot/guides/codex-hooks
---

# how to set up codex hooks

codex hooks run scripts at specific points in a task. [1] put them in `.codex/hooks.json` for a trusted project. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-hooks#how-made)

use `PreToolUse` to block a command or `PostToolUse` to format a file after an edit. [1] if codex says hooks need review, open `/hooks` in the terminal to inspect them. [1]

## which codex hook fires when?

| event | when it fires | can it stop codex? |
| --- | --- | --- |
| `SessionStart` [1] | when a session starts, resumes, clears, forks or gets a shorter chat history | after shortening the main chat, it can end the turn before the next model request |
| `UserPromptSubmit` [1] | before codex sends your prompt | yes, it can reject the prompt |
| `PreModelRequest` [1] | before each attempt to contact the model, including retries | no, for logging only |
| `PostModelRequest` [1] | when a model request finishes, fails or gets cancelled | no, for logging only |
| `PreToolUse` [1] | before a supported tool runs | yes, it can deny the call or change its input |
| `PermissionRequest` [1] | when codex is about to ask for approval | yes, it can deny or approve the request, or leave it to you |
| `PostToolUse` [1] | after a tool returns a result, even when a shell command fails | it can replace the result codex sees. it can't undo the action |
| `PreCompact` [1] | before codex shortens the chat history | yes, it can stop the summary from happening |
| `PostCompact` [1] | after codex shortens the chat history | yes, it can stop codex at that point |
| `SubagentStart` [1] | when a helper agent starts | no, it can give the helper extra instructions |
| `SubagentStop` [1] | when a helper agent finishes | it can request another pass. `continue: false` wins over that request |
| `Stop` [1] | when codex finishes a turn | a block asks codex to keep working. `continue: false` overrides that request |
| `Interrupt` [1] | when you interrupt an active turn in the main chat | no, it can't prevent the interruption or restart the turn |
| `SessionEnd` [1] | when the main session ends, including a normal exit | no, it can't keep the session open |

## where does hooks.json go?

**you can create `hooks.json` without adding anything to `config.toml` first.** [1]

choose how widely you want the hook to run.

- **one project** uses `.codex/hooks.json` inside a trusted repository. codex looks from the project root down to your working folder. [1]
- **your account** uses `$CODEX_HOME/hooks.json` when you've set `CODEX_HOME`. [1] otherwise, the default is `~/.codex/hooks.json` on macos and linux or `%USERPROFILE%\.codex\hooks.json` on windows. [1]
- **the whole machine** uses `/etc/codex/hooks.json` on macos and linux or `%ProgramData%\OpenAI\Codex\hooks.json` on windows. [1]

codex trusts hooks in the system file by policy, so they run without a `/hooks` review. [1] you can't disable these managed hooks in the hook browser. [1] use file and directory permissions to control who can edit or move the file. [1] reserve that access for administrators.

you can also put hooks under `[hooks]` in your [codex configuration](https://dusk.bot/guides/codex-config-toml). [2] pick one format per folder. codex loads both when it finds both. [1]

## why does codex say hooks need review?

**treat a hook in a cloned repository as code you're about to run with your own account's permissions.**

the warning means codex found a new or changed hook that needs your approval. it skips that hook until you trust the current definition. [1]

1. type `/hooks` in the codex terminal and choose the event. [3]
2. inspect the command and open the script it points to. look for anything that reads private files, sends data elsewhere or deletes work.
3. trust the hook if you're happy with what it does. otherwise, disable it. [3]

codex ties trust to the exact hook definition. [1] a plugin update that changes a bundled script triggers another review even if the definition stays the same. [1] after pulling changes to a project, read any changed hook scripts again before running codex. don't wait for another warning.

on desktop, choose **review hooks** in the message box or open **settings > hooks**. [1] hooks managed by your administrator already have policy approval. you can't disable those from the hook browser. [1]

see also: [openclaw hooks](https://dusk.bot/guides/openclaw-hooks), [claude code settings](https://dusk.bot/guides/claude-code-settings)

## how do i block a shell command before it runs?

**use `PreToolUse` and return a denial before the shell gets the command.** [1]

use a scratch git repository for both examples. they need local codex on macos or linux with git and `/usr/bin/python3` available. create a `.codex/hooks` folder for the scripts.

save this first example as `.codex/hooks.json` in the repository. the `matcher` selects the tool. shell commands match `Bash`. [1]

```
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "^Bash$",
        "hooks": [
          {
            "type": "command",
            "command": "/usr/bin/python3 \"$(git rev-parse --show-toplevel)/.codex/hooks/pre_tool_use_policy.py\""
          }
        ]
      }
    ]
  }
}
```

codex sends one json object through standard input, the data a script reads when it starts. [1] the shell command sits in `tool_input.command`. [1]

save this python script as `.codex/hooks/pre_tool_use_policy.py` inside the same repository.

```
import json
import sys

request = json.load(sys.stdin)
command = request["tool_input"]["command"]

if "rm -rf" in command or command.strip() == "echo rewritten":
    print(json.dumps({
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": "Blocked by the project hook."
        }
    }))
```

review the hook in `/hooks` first. ask codex to run exactly `echo rewritten` as a shell command. look for the refusal. never test a deletion guard by asking it to delete something.

remove the harmless test condition afterwards. the remaining text match can catch a quoted example and miss other ways of deleting files. keep your [sandbox and approval settings](https://dusk.bot/guides/codex-dangerously-skip-permissions) in place.

## how do i run a formatter after an edit?

**this example rewrites one file, `sample.json` in the repository root.** use a disposable copy. even an edit elsewhere can trigger it if the patch mentions that filename.

`PostToolUse` runs after the edit. both `Edit` and `Write` match the file editing tool `apply_patch`. [1] the script receives the patch text in `tool_input.command`. [1]

use this as a standalone `.codex/hooks.json` file. to keep both examples, put the `PostToolUse` entry alongside `PreToolUse` inside the same outer `hooks` object.

```
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "/usr/bin/python3 \"$(git rev-parse --show-toplevel)/.codex/hooks/post_tool_use_review.py\""
          }
        ]
      }
    ]
  }
}
```

save the formatter as `.codex/hooks/post_tool_use_review.py` in your repository.

```
import json
import sys
from pathlib import Path

request = json.load(sys.stdin)
patch = request["tool_input"]["command"]
target = Path(__file__).resolve().parents[2] / "sample.json"

if target.name in patch and target.is_file() and not target.is_symlink():
    original = target.read_text(encoding="utf-8")
    try:
        data = json.loads(original)
    except json.JSONDecodeError:
        print(json.dumps({"systemMessage": "sample.json needs valid JSON."}))
    else:
        formatted = json.dumps(data, indent=2) + "\n"
        if formatted != original:
            target.write_text(formatted, encoding="utf-8")
```

review the new hook. ask codex to use `apply_patch` to write `[1,2]` on one line in `sample.json` at the project root. look for each number on its own indented line afterwards.

use `/diff` to inspect the changes, including new files. [3] a successful hook can exit with code `0` and print nothing. [1]

## why is my codex hook not working?

**start with `/hooks` to see whether codex found your hook and trusts it.** [3]

- **missing from the list?** an untrusted project skips its local configuration, hooks and rules. [2] personal and system hooks can still load there. [1]
- **nothing runs?** hooks start enabled. [1] look under `[features]` for `hooks = false` or the older `codex_hooks = false`. [1] in `requirements.toml`, an administrator can disable all hooks with `[features].hooks = false` or allow only managed hooks with `allow_managed_hooks_only = true`. [1] use `/debug-config` to see which configuration files and policies apply. [3]
- **works from the root only?** hook commands start in the session's working folder. [1] use `/pwd` to see yours. [3] the examples above find their scripts from the git root.
- **the script runs but the command gets through?** background hooks can't block anything. [1] remove `"async": true` from a blocking hook. `PreToolUse` ignores plain text on `stdout`. [1]
- **an error appears but the tool still runs?** if `PreToolUse` returns `continue: false`, `stopReason`, `suppressOutput` or `permissionDecision: "ask"`, codex marks the hook as failed, reports the error and continues the tool call. [1] to block it, return `permissionDecision: "deny"` inside `hookSpecificOutput` or exit with code `2` and write the reason to `stderr`. [1]
- **a warning disappeared?** type `/warnings` to bring back saved warnings and their details. [3]

## how do i get an alert when codex finishes?

**for a completion alert, start with notification settings.**

in the chatgpt desktop app, open **settings** and choose whether completion alerts appear always, only in the background or never. [5] in the codex terminal, open `/config` to adjust notifications. [3]

for a custom sound, use a small script that plays one. the codex terminal can run an external program when a turn finishes. [5] configure `notify` in your personal `~/.codex/config.toml` file. [2] the editor extension uses `notify` on the connected codex host. [5] codex ignores it in project configuration. [2]

use `Stop` for a script that needs the final reply. `SessionEnd` can wait until you close the session. [1]

## should i use a hook, a rule or agents.md?

**choose based on what needs to happen if codex misses an instruction.**

- **a hook** runs code when an event matches. [1] use one to format a file after an edit.
- **a rule** controls which commands codex can run outside the sandbox. rules are experimental. [4] a `prefix_rule` can require approval for commands beginning with `gh pr view` or forbid a matching command. [4]
- **[AGENTS.md](https://dusk.bot/guides/codex-agents-md)** holds instructions codex reads before it starts work. [6] put your project's preferred formatting style there.

if you want a formatter to run after every matching edit, put the formatter in a hook. keep the explanation of why your team uses that style in `AGENTS.md` instead.

## questions

### why did my codex hook run twice?

codex can run the same command twice when two files register it for the same event. [1] look through your personal and project hooks, including inline entries in `config.toml`. [1] keep one copy of the command.

### can a codex hook block every tool call?

no. hosted tools such as `WebSearch` and direct calls from app widgets skip the local tool hooks. [1] matching command hooks also start together, so one can't stop another from starting. [1]

### why does my stop hook make codex keep working?

a `Stop` hook that returns `decision: "block"` asks codex to continue using your reason as a new prompt. [1] read `stop_hook_active` to see whether the hook already requested another pass. [1] let the turn finish when that field is true.

### can i use codex hooks without writing a shell script?

yes. an `mcp_tool` hook can call a tool on an [existing mcp connection](https://dusk.bot/guides/codex-mcp). [1] the hook won't start or reconnect the server. a missing server or unavailable tool won't block the action. [1] `SessionEnd` doesn't support `mcp_tool` hooks. [1]

## sources

1. [openai on codex hooks and event behavior](https://learn.chatgpt.com/docs/hooks), checked 29 december 2026
2. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
3. [openai codex developer commands](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
4. [openai on codex command rules](https://learn.chatgpt.com/docs/agent-configuration/rules), checked 29 december 2026
5. [openai on codex notifications](https://learn.chatgpt.com/docs/notifications), checked 29 december 2026
6. [codex help: agents md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), checked 28 december 2026

## read next

- [**which codex auto review do you need?** one reviews actions. the other reads code.](https://dusk.bot/guides/codex-auto-review)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
