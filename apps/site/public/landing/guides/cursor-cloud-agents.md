---
title: "Where to find Cursor background agents and what they cost"
description: "Find the Cloud menu in Grok Build, see which Cursor plans include it and work out what an agent can access and when it spends prepaid credit."
url: https://dusk.bot/guides/cursor-cloud-agents
---

# where did cursor background agents go?

cursor background agents are now called **cloud agents**. [1] cursor is now grok build. [10] on the x subscription, individual access starts at premium. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/cursor-cloud-agents#how-made)

in the editor, press `Cmd+Shift+P` or `Ctrl+Shift+P` and choose `Open Agents Window` in the command palette. [9] select **cloud** below the agent input. [1] you can close your laptop once the run starts. [3]

## should i use a local worktree or a cloud agent?

| what matters | local git worktree | cloud agent |
| --- | --- | --- |
| where edits go [9] [1] | a separate working copy of the project on your computer, with its own files and changes | a separate branch on a remote computer dedicated to the task |
| which files it starts with [9] [2] | the files in that worktree | a clean copy from your git host. local uncommitted edits stay behind |
| when you leave [10] [3] | local commands, file edits and tests run on your computer. keep it awake | close your laptop and let the tests finish remotely |
| how to review the work [9] [6] | open **diffs** in the agents window to review and commit edits | review the proposed changes in a pull request or try the app on the agent's desktop |

## which cursor plans include cloud agents?

**everyone gets the agents window. cloud access depends on your plan.** [9] [2]

free and plus plans do not include cloud agents. [2] the x subscription's premium plan costs $30 a month. [11] super, ultra, teams and enterprise also include cloud agents. [2] [8]

still paying for a legacy start, pro, pro+ or ultra plan? you already have cloud access. [2] compare [cursor plans](https://dusk.bot/ai-plans/cursor) before switching.

## how much does a cursor background agent cost?

**on premium, super and ultra, third-party models like claude and gemini spend prepaid credit from the first request.** [8]

grok build publishes rates by model, with no flat price per cloud run. [2] on the x subscription, included models such as grok 4.7 and composer 2.5 use your weekly allowance first. [8] you share that allowance with the editor and grok chat. [8]

individual subscribers pay the model's api list price for third-party requests. [8] teams and enterprise pay another $0.25 per million tokens on eligible third-party requests. [12]

when you buy usage beyond the weekly allowance, grok 4.7 rates depend on your settings. [8] choosing a larger context window can also increase the number of tokens a run uses. [1]

- **standard grok 4.7 with fast off** costs $2 per million uncached input tokens. [13] cached input costs $0.50 per million tokens. [13] output costs $6 per million tokens. [13]
- **grok 4.7 with the 500k context window and fast off** doubles all three standard rates. [8]

**fast with the standard window** costs the same as 500k with fast off. [8] using fast and 500k together costs more again. [8]

here's how uncached input alone could cost $2 on standard grok 4.7 with fast off, after your weekly allowance runs out. count the text the model reads across the whole conversation, including the follow-up.

```
first task       720,000 uncached input tokens
follow-up      + 280,000 uncached input tokens
total          1,000,000 uncached input tokens
```

grok build asks for a spend limit when you first use cloud agents. [1] under **billing > additional usage credits**, set a **monthly additional usage limit** to cap extra spending. on teams, an admin sets the shared cap. [8]

see also: [background agent](https://dusk.bot/glossary/background-agent)

## what can the agent do without asking?

**cloud agents run terminal commands without waiting for your approval at each step.** [7]

the agent gets its own virtual machine, a remote computer separate from your laptop. [3] internet access is on by default. [7] instructions hidden in a file it reads could trick it into sending code to an outside server. [7]

open the environment under **cloud agents > environments** and review its network access. [5]

- **allow all network access** puts no restrictions on domains. [5]
- **default + allowlist** permits grok build's default domains and any you add. [5]
- **allowlist only** permits just the domains you enter. an empty list permits none. [5]

keep credentials out of the repository. mark sensitive values as **runtime secrets** to keep them out of the model, conversation, tool output and commits. [7]

## how do i set up the cloud machine?

**give the agent what it needs to run the test that proves the fix.**

the machine has a terminal and browser. you can use ubuntu, windows in beta or macos in beta. [4]

before anyone can start a cloud agent from a repository, a grok build account admin must connect github, gitlab, bitbucket cloud or azure devops. [1]

for github or gitlab, setup requires admin privileges on both grok build and your git provider. [7] that admin installs the cursor app on your git organization and chooses which repositories it can reach. [7]

connect your own git account afterward. [7] you need read and write access to the repository and any dependent repositories or submodules. [1]

1. open `grok.com/dashboard/cloud-agents` and choose **new environment > start agent**. the desktop shortcut is **new agent > set up environment**. [4]
2. select the repositories and add any secrets the installation needs. [4]
3. review the proposed `baseInstall` script for system tools, where available, and `install` for project dependencies. save the environment. [4]
4. open **builds** and confirm the new build succeeded. a failed build leaves agents using the last successful one. [4]

once a single-repository environment reads its configuration from `.cursor/environment.json`, its dashboard settings become read-only. [4] you change scripts by committing the updated file. [4]

to share the setup through git, commit the configuration the setup agent proposed. [4] keep every script you rely on. for a pnpm project, the `install` script can run this command. [4]

```
pnpm install
```

if tests need a running database, put its startup command in `start` instead. a build keeps files on disk, but running services don't survive into the next agent session. [4]

see also: [cursor mcp](https://dusk.bot/guides/cursor-mcp)

## how do i start a cloud agent from desktop, web or chat?

**give the agent a way to tell when it's finished.** for a broken checkout, try a request like this.

```
reproduce the duplicate order when i click pay twice.
fix it, add a test and open a draft pull request.
include a recording of the same steps after the fix.
```

- **desktop**. in the agents window, select **cloud** under the input and send the task. [1]
- **web**. open `cursor.com/agents` in your browser to start or manage a run. [1]
- **phone**. start a cloud agent in the grok build app for ios or android. [1]
- **slack**. once your workspace admin installs the grok build app, mention `@Build` with the task. [1]
- **github**. the cloud agent instructions use `@cursor` on an issue or pull request. [2] grok also announced a switch to `@Build` for github from 7 december. [10] look for an active run before trying the other mention.

## can i close my laptop while the agent works?

**yes, once the task runs in the cloud.** [3]

steering a local terminal session from your phone still leaves commands, edits and tests running on your computer. [10] the difference matters when you [close your laptop](https://dusk.bot/agents-when-laptop-closed).

**move to cloud** carries over the conversation and its context. uncommitted changes stay on your computer. [2]

say you've written a test that reproduces the duplicate order. commit it and push it to the branch the agent will use before moving the conversation. otherwise the agent starts without your new test. [2]

## where do i find the finished work?

**look for a pull request, a proposed change you can review before merging.** [7]

the agent pushes its own branch and opens the pull request ready for review unless you ask for a draft. [7] screenshots, recordings and links to logs show what it tested. [6]

for the checkout fix, try clicking pay twice yourself. you can take control of the agent's desktop and hand it back afterward without downloading the branch. [6]

anyone with the link can view media embedded in a github pull request description without signing in. [6] leave **post artifacts to github** off for demos that show sensitive data.

## questions

### why won't my cursor cloud agent start even though i'm on premium?

sign in and confirm your git account has read and write access to the project and its dependencies. [1] if you've hit your plan's limit on simultaneous cloud runs, archive finished agents to free their slots. [1] archiving only hides a run from the dashboard. [7] the **delete agent api** removes its transcript and artifacts. [7]

### why can't my cloud agent see the api key i added?

secrets belong to a workspace or team. make sure you added the key under **secrets** in the right account. [1] start a new agent after saving it. a running agent won't pick up the new value. [1]

### does a cloud run count as one request on an old cursor plan?

on legacy request-based plans, cloud agents always use max mode. grok build converts the model's api cost plus the max mode surcharge into the equivalent number of included requests. on-demand billing takes over when those requests run out. [2]

### does grok build keep my code or train on it?

encrypted snapshots of cloned code expire 30 days after the last start or resume. [7] you can't delete them on demand. [7]

grok build keeps encrypted conversations and demos on its servers indefinitely by default. [7] the **delete agent api** removes an agent's transcript and artifacts on demand. [7] enterprise teams can cap conversation retention. [7] with privacy mode on, grok build doesn't train on your code, prompts or responses. [7]

## sources

1. [grok build cloud agent reference](https://docs.grok.com/build/agents-window/cloud-agent), checked 29 december 2026
2. [grok build cloud agent plans and handoff](https://docs.grok.com/build/agents-window/help/ai-features/cloud-agents), checked 28 december 2026
3. [grok build background agents](https://docs.grok.com/build/agents-window/help/ai-features/background-agents), checked 29 december 2026
4. [grok build cloud environment setup](https://docs.grok.com/build/agents-window/cloud-agent/setup), checked 29 december 2026
5. [grok build cloud agent settings](https://docs.grok.com/build/agents-window/cloud-agent/settings), checked 29 december 2026
6. [grok build cloud agent capabilities](https://docs.grok.com/build/agents-window/cloud-agent/capabilities), checked 29 december 2026
7. [grok build cloud agent security and data retention](https://docs.grok.com/build/agents-window/cloud-agent/security), checked 29 december 2026
8. [grok build models and pricing](https://docs.grok.com/build/agents-window/models-and-pricing), checked 29 december 2026
9. [grok build agents window](https://docs.grok.com/build/agents-window/agent/agents-window), checked 29 december 2026
10. [grok on the cursor name change and new mentions](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
11. [the x subscription: pricing](https://docs.x.ai/x-subscription/pricing.md), checked 31 december 2026
12. [the x subscription: grok build token rate](https://docs.x.ai/x-subscription/cursor-token-rate), checked 31 december 2026
13. [xai api pricing](https://docs.x.ai/developers/pricing), checked 31 december 2026

## read next

- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**is cursor now grok build?** same editor. the plan switch is optional.](https://dusk.bot/vs/cursor-vs-grok-build)
- [**cursor vs windsurf, now grok build vs devin desktop** what your editor subscription covers.](https://dusk.bot/vs/cursor-vs-windsurf)
- [**grok build cli vs claude code** which edits you can undo and who pays.](https://dusk.bot/vs/grok-build-vs-claude-code)
- [**opencode vs cursor (now grok build)** what you keep when the owner changes.](https://dusk.bot/vs/opencode-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
