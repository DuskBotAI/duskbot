---
title: "Claude Code plan mode and how to exit without approval"
description: "Start Claude Code in plan mode, edit the plan and leave without approving it. See when /plan opens a sidebar that keeps your current permissions."
url: https://dusk.bot/guides/claude-code-plan-mode
---

# how do i use claude code plan mode?

run `claude --permission-mode plan` in your shell to have claude code propose changes before coding. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-plan-mode#how-made)

to leave without approving, press Esc if the approval prompt is open, then press Shift+Tab. [1] shell commands can still change files during planning. [1] `/plan` can open a sidebar that keeps your current permissions. [1]

## when is claude code plan mode worth using?

use plan mode when you want to review the approach before claude starts work. [2] since v2.1.345, claude suggests plan mode only when the approach is unclear. [4] for a typo in vs code, ask for the fix directly in manual mode and review the edit. [8]

from v2.1.283, new interactive terminal and vs code sessions default to auto when available. claude can edit files without asking you first. [1] [8]

| what you need | what to use | what to ask for or review |
| --- | --- | --- |
| find where a cart loses items [2] | a question in chat | ask claude to trace what happens to the cart at sign-in and name the files involved |
| fix a typo in `Cart.tsx` [1] [8] | manual mode | give claude the replacement text and review the edit directly |
| decide how to combine two carts [1] [5] | plan mode | compare what happens when the same book appears in both carts |
| change how the app stores carts [1] [5] | plan mode | ask which files read the old format and how to test existing carts |
| comment on one step in a draft [1] | the plan sidebar, if available | select the line and leave feedback. your current permissions still apply |
| review each edit in a larger fix [1] | plan mode, then manual approval | agree on the approach first. approve individual edits as claude works |
| keep claude from changing generated code [1] [5] | a deny rule and a sandbox | block matching file edits and limit where shell commands can write |
| review the finished fix [5] | a review prompt | ask a subagent to compare the changes with the plan and flag missing tests |

see also: [claude code for ios](https://dusk.bot/guides/claude-code-ios-app), [claude code superpowers](https://dusk.bot/guides/claude-code-superpowers)

## how do i turn on plan mode in the terminal, vs code or desktop?

**in the terminal, look for `⏸ plan mode on` below the prompt.** that tells you which permission mode you're in. [2]

for a new session, run this in your shell from the project folder. [1]

```
claude --permission-mode plan
```

in a running session, Shift+Tab cycles through modes at the regular prompt. from auto, you pass through manual and accept edits before reaching plan, where available. [1]

since v2.1.0, you can also type this at the claude code prompt. it enters plan mode unless your session uses the sidebar. [4] [1]

```
/plan
```

- **vs code.** open a file and click the claude icon at the top right. [8] click the mode indicator at the bottom of the prompt box → **plan**. [1] v2.1.280 added support for typing `/plan` in the extension. [4]
- **desktop.** open the **code** tab → mode selector under the prompt → **plan**. if your prompt box has a **permission mode** menu, use **+** → **permission mode** → **plan**. [1]

in either app, pick another mode from the same menu to leave. [1]

## why does /plan open a sidebar instead?

**the sidebar keeps your current permission mode.** if that mode allows edits, claude can make them while it plans. [1]

the sidebar requires v2.1.346 or later. your session must start in fullscreen mode in a terminal at least 110 columns wide. Shift+Tab skips plan mode in these sessions. [1]

when the plan is ready, Enter at an empty prompt starts the work. to comment first, press →, pick a line with ↑ or ↓, type your comment and press Enter. [1]

for one session, use the launch flag above. to bring back both ways of entering plan mode, type this inside a session with the sidebar. [1]

```
/plugin
```

open the **built-in** tab, find `cc-plugin-plan` and disable it. both `/plan` and Shift+Tab can now take you into plan mode. [1]

if you wanted claude to plan in the cloud, see [what replaced ultraplan](https://dusk.bot/guides/claude-code-ultraplan).

## can claude code change files in plan mode?

**yes. a shell command can change files before you approve the plan.** claude code usually blocks edits through its file tools until you approve the edit or the plan. [1] checkpoints can't restore a file that only a bash command changed. [5]

in an interactive terminal, even having [bypass permissions](https://dusk.bot/guides/claude-code-dangerously-skip-permissions) available matters. file edits and shell commands can run without a prompt or a classifier review. start without that option if you want to review commands. [1]

otherwise, when auto mode is available, a classifier reviews most shell commands for you by default. [1]

to review them yourself, open settings at the claude code prompt. [6]

```
/config
```

turn off **use auto mode during plan**. the setting is `useAutoModeDuringPlan`. claude then asks about commands outside its built-in read-only set. you get those prompts when auto mode is unavailable too. [1] [6]

for a command you always want to approve yourself, add an `ask` rule in [claude code permissions](https://dusk.bot/guides/claude-code-permissions). [1]

## what should i type after /plan?

**give claude a decision to make and a case the proposed fix must handle.** name the relevant file if you know it. [5]

v2.1.72 added the option to put the task after `/plan`. [4] type this example at the claude code prompt to start planning right away. [3]

```
/plan trace how we merge a guest cart into a saved cart at sign-in. if a book appears in both, compare adding the quantities with keeping the larger quantity. name the files each option would change. propose a test for a sign-in request that reaches the server twice.
```

a plan that says to merge the carts still leaves you with a decision. should the shopper end up with more copies of the book?

if you want to keep the larger quantity, choose **no, keep planning** at the approval prompt. [1] give claude this feedback.

```
keep the larger quantity for each book. add a test that repeats the sign-in request and expects the cart to stay the same. leave checkout alone.
```

## how do i edit, approve or exit a plan?

**at the approval prompt, Shift+Tab approves the plan.** to leave without approving it, press Esc first, then Shift+Tab. with no approval prompt open, Shift+Tab alone takes you out of plan mode. [1]

to rewrite a step yourself, press Ctrl+G at the approval prompt. claude code opens the proposed plan in your default text editor. [1]

every yes starts work and leaves plan mode. read the rest of the label to see which permissions apply next. [1]

- **no, keep planning.** stay in plan mode and tell claude what to change. [1]
- **yes, manually approve edits.** switch to manual mode and review each edit individually. [1]
- **yes, and use auto mode.** switch to auto. claude can edit without waiting for you while the classifier reviews actions. [1]
- **yes, auto-accept edits.** this replaces the auto option when auto is unavailable. `acceptEdits` allows file edits and common filesystem commands, including some deletions, without asking. [1]
- **yes, and switch to bypass permissions (no further prompts) for this session.** this replaces the automatic option if you started with bypass enabled. `bypassPermissions` skips most safeguards. explicit `ask` rules still apply. [1]
- **yes, clear context and …** this optional choice clears the conversation context. claude starts from the plan alone, in the mode named at the end of the label. [6]

see also: [codex plan mode](https://dusk.bot/guides/codex-plan-mode)

## how do i make plan mode the default?

**set `permissions.defaultMode` to `plan` for new terminal sessions.** use `.claude/settings.json` for one project or `~/.claude/settings.json` for your machine. [1]

add this to the settings file. if it already has a `permissions` section, put `defaultMode` inside that section.

```
{
  "permissions": {
    "defaultMode": "plan"
  }
}
```

a launch flag takes priority. project and managed settings also outrank your personal file. if a new session starts in another mode, see [which claude code settings file to edit](https://dusk.bot/guides/claude-code-settings). [1]

**vs code** ignores project settings when choosing the starting mode. set `claudeCode.initialPermissionMode` to `plan` in vs code's user or remote settings. [1]

**desktop** reads the same settings files as the terminal for local sessions. a mode you previously picked for that folder can override the project setting. choosing plan from the menu lasts for that session only. [1]

## questions

### where does claude code save plans?

claude code normally keeps plan files in `~/.claude/plans/`. [1] set `plansDirectory` to choose another folder. claude code resolves the path from the project root, so `./plans` puts the files inside your project. [6]

to find the current plan without looking through filenames, type this inside a local claude code terminal session. [3]

```
/plan open
```

it opens the plan in the sidebar or your editor. opening it in your editor also turns on plan mode. [3]

### which model does claude code use for plan mode?

your model setting determines which model plans. to see it, type this inside claude code. v2.1.329 fixed the missing planning model names for `opusplan` and `haiku`. [7] [4]

```
/status
```

to use opus for planning and sonnet for implementation, select `opusplan` at the claude code prompt. [7] the option first appeared in the model picker in v1.0.77. [4]

```
/model opusplan
```

model restrictions can change that pairing. on the anthropic api, `opusplan` can fall back to sonnet for planning if no permitted opus version qualifies. [7]

### where did the clear context option go?

claude code v2.1.81 hid it by default. [4] to bring it back, set `showClearContextOnPlanAccept` to `true` in your settings file. [6]

before choosing it, put any decisions you still need into the plan. claude starts implementation without the earlier conversation context. [6]

### why is claude code asking me to approve a blank plan?

leave the approval prompt with Esc and open the plan before agreeing to anything. [1] [3] v2.1.352 fixed a case where claude asked for approval without saving the plan to its file. [4] if you're on an older version, [update claude code](https://dusk.bot/guides/update-claude-code) and ask it to write the plan again.

## sources

1. [claude code permission modes, the plan sidebar and approval choices](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
2. [starting plan mode and tracing code through a project](https://code.claude.com/docs/en/common-workflows), checked 29 december 2026
3. [claude code commands and how to open a plan](https://code.claude.com/docs/en/commands), checked 29 december 2026
4. [claude code command releases and plan mode fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
5. [writing a specific prompt, restricting edits and reviewing changes](https://code.claude.com/docs/en/best-practices), checked 29 december 2026
6. [plan files, shell command review and context settings](https://code.claude.com/docs/en/settings-reference), checked 29 december 2026
7. [claude code model selection and opusplan](https://code.claude.com/docs/en/model-config), checked 29 december 2026
8. [opening claude code in vs code and reviewing edits](https://code.claude.com/docs/en/vs-code), checked 29 december 2026

## read next

- [**how does claude code turn a prompt into a file edit?** the model chooses. the tool edits.](https://dusk.bot/guides/claude-code-architecture)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**which claude code rules can stop an edit?** a deny rule can stop a direct edit.](https://dusk.bot/guides/claude-code-rules)
- [**what does the claude code sandbox block?** a read-only file can still give away a key.](https://dusk.bot/guides/claude-code-sandbox)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
