---
title: "How to use OpenAI’s Codex plugin for Claude Code"
description: "Install OpenAI’s plugin, ask Codex to challenge a design, hand off a task and see which reviews count toward your Codex allowance."
url: https://dusk.bot/guides/codex-plugin-for-claude-code
---

# how to use the codex plugin for claude code

in claude code, run `/plugin marketplace add openai/codex-plugin-cc` then `/plugin install codex@openai-codex` to install openai’s plugin. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-plugin-for-claude-code#how-made)

enter `/reload-plugins` followed by `/codex:setup` to confirm codex is ready. [1] use `/codex:review` for a read-only second opinion. [1] with chatgpt sign-in, that review counts toward your general codex allowance. [2] openai bills api key use separately. [2]

## which codex command should i use in claude code?

| command | what it does | when to use it |
| --- | --- | --- |
| `/codex:setup` [1] | checks the codex installation and sign-in | start here if codex won’t run |
| `/codex:review` [1] | reviews uncommitted changes or compares branches without editing files | get a general review before you commit |
| `/codex:adversarial-review` [1] | questions your design without editing files | name a decision you want challenged |
| `/codex:rescue` [1] | hands codex a task that can include editing files | investigate a failing test or try a fix |
| `/codex:transfer` [1] | turns the current claude code session into a saved codex conversation | continue the same debugging session directly in codex |
| `/codex:status` [1] | lists running and recent jobs in this repository | find out if your review has finished |
| `/codex:result` [1] | retrieves a finished job’s saved output | read the findings from an earlier run |
| `/codex:cancel` [1] | stops an active background job | stop a review you started against the wrong branch |

## what do i need to run codex inside claude code?

**the plugin runs the codex command-line app (cli) on your computer.** [1]

you need node.js 18.18 or later. [1] a paid claude plan or a claude console account gives you access to claude code. [5]

there’s a wrinkle with chatgpt free. openai includes it in the plugin’s requirements. [1] as of 29 december 2026, openai lists codex in the desktop app for free and go as access rolls out. [2] it lists cli access for plus, pro, business, enterprise and edu, and for api key sign-in. [2]

on free or go, try a small task in the codex cli before counting on the plugin. an openai api key also works, with separate api billing. [1] [2]

## how do i install and reload openai’s plugin?

**enter these four lines in order at the claude code prompt.** [1]

```
/plugin marketplace add openai/codex-plugin-cc
/plugin install codex@openai-codex
/reload-plugins
/codex:setup
```

the first line adds openai’s marketplace, the catalog where claude code finds the plugin. [1] the second line installs the plugin and the third reloads your [claude code plugins](https://dusk.bot/guides/claude-code-plugins) so the commands appear. [1]

if codex is missing and you have the npm package manager, setup can offer to install it. [1] you can also [install the codex cli yourself](https://dusk.bot/guides/install-codex-cli) with this terminal command. [6]

```
npm install -g @openai/codex
```

if codex is installed but signed out, enter `!codex login` in claude code. [1] run `/codex:setup` again to verify the sign-in. [1]

## which account, settings and usage limit does codex use?

**your local codex sign-in decides how openai bills the work.** [1] [2]

run `codex login status` in a terminal to see your active sign-in method. [7] with chatgpt sign-in, reviews and delegated tasks count toward your codex allowance. [1] the separate code review category applies only to reviews run through github. [2]

on plus and pro, eligible requests can automatically spend existing credits after your included allowance runs out. [2] open **settings > usage** in chatgpt to see what’s left and [when it resets](https://dusk.bot/guides/codex-usage-reset). [8]

if codex picks an unexpected model, look at [your codex settings](https://dusk.bot/guides/codex-config-toml) in `~/.codex/config.toml` first. [9] a trusted project can override the model and reasoning effort through `.codex/config.toml` in the project folder. [1]

## when should i ask codex to challenge a design?

**both reviews leave your files alone. the adversarial review lets you choose the risk to investigate.** [1]

use `/codex:review` for uncommitted changes or `/codex:review --base main` to compare your branch with the main branch. [1] the ordinary review won’t accept extra instructions about what to look for. [1]

say claude added a cache of recent orders so checkout can retry a request safely. what happens if the server saves an order and crashes before updating the cache? could the retry create another order?

that’s a good use for a second model. put the design question after the command options. [1]

```
/codex:adversarial-review --base main challenge whether this was the right caching and retry design
```

turn the concern into a test. save the first order, drop the reply and retry with an empty cache. expect one saved order. a second model agreeing with the first wouldn’t settle that question.

## how do i hand off one task or transfer the whole session?

**use rescue for a job you can describe in a sentence. transfer when you’d have to retell the whole debugging session.**

rescue can edit files in the same working copy that claude uses. [1] save your work first and avoid having both agents edit the same files at once.

for an investigation, give codex a concrete task in claude code. [1]

```
/codex:rescue investigate why the tests started failing
```

use `--resume` to continue a rescue task or `--fresh` to start another. [1] omit both and the plugin can offer to continue the latest rescue conversation in this repository. [1]

for the whole conversation, enter `/codex:transfer` in claude code. [1] copy the `codex resume <session-id>` command it prints and run it in your terminal. [1]

stay with the plugin to review the change in front of you. if you want claude and codex as separate helpers with their own chats, we make dusk bot, a desktop app that runs both command-line tools. in a [group chat](https://dusk.bot/docs/group-chats), @mention the one you want. [4]

put both on **Ask for approval** before they share a working copy. [3] each still uses its own plan.

see also: [oh my claude code](https://dusk.bot/guides/oh-my-claude-code)

## how do i find a background result or cancel a job?

**use the job id with `/codex:result` to read a finished review or `/codex:cancel` to stop one in progress.** [1]

for a review across several files, start it in the background. the second command lists running and recent jobs for the current repository. [1]

```
/codex:review --background
/codex:status
```

say the job you want has the id `task-abc123` in the list.

- **finished**. enter `/codex:result task-abc123` to read the saved output. [1]
- **still running**. wait and run `/codex:status` again to see its progress. [1] if you no longer want the job, enter `/codex:cancel task-abc123` to stop it. [1]

when the result includes a codex session id, you can reopen that run with `codex resume <session-id>` in your terminal. [1]

## why can the optional review gate drain my allowance?

**start with one read-only review. leave the automatic gate off unless you can watch the session.**

the gate uses a stop hook, a rule that asks codex to review claude’s response when claude tries to finish. [1] if codex finds an issue, the hook prevents claude from stopping so it can address the finding. [1] that cycle can repeat and drain your allowance quickly. [1]

imagine you request a review yourself, then the gate runs after claude’s first answer and each of two fixes.

```
1 manual review
+ 1 automatic review of the first answer
+ 2 automatic reviews after fixes
= 4 codex reviews
```

openai gives no fixed allowance cost per plugin review. even similar tasks can use different amounts depending on the model, context and tools involved. [2]

to turn off automatic reviews, run `/codex:setup --disable-review-gate` in claude code. [1] if you decide to monitor a session with the gate on, use `/codex:setup --enable-review-gate` to enable it. [1]

see also: [claude code lsp](https://dusk.bot/guides/claude-code-lsp), [claude code /advisor](https://dusk.bot/guides/claude-code-advisor)

## questions

### does installing the codex plugin change which model claude code uses?

no. claude code uses claude models. [10] openai’s plugin sends reviews and delegated tasks to the local codex cli, which uses its own model settings. [1]

### why aren’t the codex commands showing up after installation?

run `/reload-plugins` in claude code after installing the plugin. [1] look for `codex:codex-rescue` under `/agents` as another sign that it loaded. [1] once the commands appear, use `/codex:setup` to verify the codex installation and sign-in. [1]

### why does codex transfer fail even though reviews work?

older codex versions without session import need an upgrade. [1] if your release supports self-update, run `codex update` in your terminal. [11] if you used `--source` to choose a transcript yourself, the file must be under `~/.claude/projects` on your machine. [1]

### which status command shows how much codex usage i have left?

enter `/status` inside the codex cli to see remaining usage limits. [8] in claude code, `/codex:status` lists background jobs for the current repository. [1]

## sources

1. [openai’s codex plugin for claude code](https://github.com/openai/codex-plugin-cc/blob/main/README.md), checked 28 december 2026
2. [openai on codex plan access and review usage](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
3. [dusk bot docs: what a bot may do on your computer](https://dusk.bot/docs/computer)
4. [dusk bot docs: group chats](https://dusk.bot/docs/group-chats)
5. [claude code docs: authentication](https://code.claude.com/docs/en/authentication), checked 28 december 2026
6. [codex help: cli](https://learn.chatgpt.com/docs/codex/cli), checked 28 december 2026
7. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
8. [openai help: 11369540 using codex with your chatgpt plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 28 december 2026
9. [codex configuration basics](https://learn.chatgpt.com/docs/config-file/config-basic), checked 29 december 2026
10. [claude code docs: llm gateway](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
11. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**gpt-5.6 sol vs claude fable 5** one code review, four api bills.](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5)
- [**what's the best ai for programming?** count the fixes you have to make.](https://dusk.bot/guides/best-ai-for-programming)
- [**how do i use the frontend design skill in claude code?** give claude a reason to pick that layout.](https://dusk.bot/guides/claude-code-frontend-design-skill)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
