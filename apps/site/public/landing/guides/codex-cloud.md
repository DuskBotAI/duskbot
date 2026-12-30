---
title: "Codex Cloud setup and how to get your changes back"
description: "Start a Codex Cloud task from the web or terminal, configure its environment and bring the changes back through a pull request or by hand."
url: https://dusk.bot/guides/codex-cloud
---

# how to run codex cloud with your laptop closed

codex cloud runs your task on openai's computers while your laptop sleeps. [11] [1] you need a chatgpt sign-in on plus, pro, business, enterprise or edu.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-cloud#how-made)

api keys don't include cloud access. [6] on the web or desktop, choose **work in > cloud** and send your task. [1] reopen the same chat to review changes and open a pull request. [2] [1]

## codex cloud vs local: which should you use?

| what matters | local | cloud |
| --- | --- | --- |
| where the files live [1] [3] | your current project folder on your computer | a separate workspace for each task on openai's computers |
| default hardware per task [2] [3] | your computer's processor, memory and disk | plus and edu plus get 2 virtual cpus, 8 gib of memory and 8 gib of disk space. pro, business, enterprise, edu and edu pro get 4 virtual cpus, 16 gib of memory and 32 gib of disk space |
| secrets and sign-ins [2] [3] | keep the credentials your project needs on your machine | configure variables or http secrets separately. your browser sign-ins don't follow you |
| internet access [2] | the local sandbox blocks network access by default. [12] | the environment controls which sites codex can reach. look under **network access** |
| uncommitted changes [2] [3] | codex works with edits you've saved in the current folder | edits on your laptop stay behind. the original cloud task keeps its own unfinished changes |
| can you close the lid? [1] [3] | keep the computer awake, even if you use a separate git worktree | yes. the task can continue while your computer sleeps |
| usage [6] | local messages use your chatgpt allowance. api keys have separate billing | shares your plan allowance. a cloud task can use more than a local message |

see also: [codex vs chatgpt](https://dusk.bot/vs/codex-vs-chatgpt)

## start your first codex cloud task on the web

**you can start without downloading a repository to your laptop.** [1]

1. sign in to chatgpt and start a chat on the web. on desktop, open the chatgpt dropdown and choose **codex** first. [1] [3]
2. choose **work in > cloud** and select **default environment** if available. in an enterprise workspace, choose a published environment you can access. [2]
3. if you're working on an existing project, ask codex to clone it. that means copying the repository from your connected github or gitlab account into the cloud workspace. [1]
4. send your request. for a first run without a project, try this one. [1]

```
write a python script that finds duplicate files by content.
test it on sample files with different names but identical contents.
show me the matches without deleting anything.
```

once the task starts, you can close the lid. open [codex on your phone](https://dusk.bot/guides/codex-mobile) to follow its progress or ask for changes. [2] [11]

## how to start codex cloud from the terminal

**the two hyphens matter.** the cli's own `codex --help` output for version 0.177.3 on macos, read 29 december 2026, lists `--cloud` for opening a cloud session. that version rejects `codex cloud` as an unrecognized subcommand.

```
codex --cloud
```

for a saved environment, add `--env <ENV_ID>` and replace `<ENV_ID>` with its id. openai's cloud environments guide doesn't say where to find that id. without it, choose the environment by name under **work in > cloud > select environment** on the web or desktop. [2]

the `codex exec --help` output also lists `--cloud` and `--env` for non-interactive runs on this version.

if cloud won't open, run `codex login status` to see how you signed in. [13] codex cloud needs a chatgpt sign in. [13] an api key alone gives you local access. [6]

## where do the changes show up?

**reopen the original task. a new chat in the same environment gets different working files.** [2]

read the changed files and test results in the chat. ask for any fixes there before you take the work back. [1]

commit work you want to keep. by default, you can recover the cloud computer's saved state for up to seven days. count from when you last started a turn or resumed the task. [2]

- **for a repository**, commit the work or open a pull request (pr) to propose the changes. [1] save any unfinished local edits before switching branches. use your git client to fetch the branch with the changes and check it out locally.
- **for the standalone script above**, ask codex to paste the full script into the chat. copy the code into a new file on your laptop and save it. [1] if you saved it inside a git repository, use `/diff` in a local codex session there to inspect the changes, including untracked files. `/diff` needs a git repository. [14]

openai's current cloud guide gives no menu path for a one-click **apply locally** action. [2]

if **ssh access** is enabled, you can also connect to the cloud files from your terminal or editor. codex adds a profile to your local ssh configuration. turning off ssh access later may leave existing connections active. [2]

in the desktop app, choose **set up ssh** next to **ssh**. [2] name the profile and select **create and copy command**. run the copied command in your terminal or select the profile in your editor. [2]

see also: [claude scheduled tasks](https://dusk.bot/guides/claude-scheduled-tasks)

## what is a codex cloud environment?

**an environment is the starting setup you can reuse across tasks.** it holds the repositories, tools and access settings your project needs. [2]

1. on the web or desktop, open **settings > codex cloud > environments > create environment**. [2]
2. select your repositories. connect github if prompted, or choose your gitlab.com connection if it appears. [2]
3. select **get started**. codex inspects the project, installs what it needs and tests the setup. tell it if you need a particular package version or service. [2]
4. review the setup report and resolve any failures. save your changes, choose **publish**, then **start a new task**. [2]

saving stores the settings. publishing captures the prepared files that future tasks start with. [2] the **install script** prepares dependencies. the **start skill** tells codex how to start services and confirm they're ready. [2]

## how to give codex access to a private package

**allowing a site through the network settings doesn't sign codex in.** a private package can need both permission to reach the site and a credential. [2]

openai's current guide gives no universal default for internet access. open **network access** in your environment. [2]

untrusted web content can trick codex into following hidden instructions. that's prompt injection. [5] it can expose code or secrets. point codex only at trusted content and allow only the hosts you need. [5]

turn off **allow unrestricted internet access**. leaving it on opens every public destination and disables domain controls. [2] enable **allow package manager domains** if needed or enter exact hosts under **additional allowed domains**. [2]

programs can read the raw value of an environment variable. [2] keep tokens in **http secrets** unless a program needs the raw value.

- **http secrets > manage** for a token that goes to a specific service. enter the key, value and allowed domains. [2] use a different key from any direct variable. programs see a stand-in for the token. the network proxy inserts the real credential for allowed destinations. [2] requests must use https on port 443. [2]
- **environment variables > manage** for a value the program must read directly, such as `APP_MODE=development` in a development setup. [2]

save and test access during setup. publish or republish, then try the download in a new task. [2]

## why the legacy cloud instructions look different

**the advice that internet access switches off after setup belongs to codex cloud (legacy).** [5]

legacy still handles code review and the linear and github integrations. openai plans to retire that experience. its guide gives no retirement date. [4] [2]

in legacy, setup scripts can download dependencies. the coding agent starts with internet access off by default. you can grant it limited access if needed. [5]

legacy also removes secrets before the agent starts working. [4] current cloud environments can use network secrets during setup and while the task runs. [2]

## why a cloud task fails when it works locally

**start with the first command that failed in the setup conversation.** ask codex to fix the cause and rerun that command. [2]

- **the package still won't download.** a registry at `packages.example.com` can send downloads to `downloads.example.com` too. allow both hosts and confirm the secret covers the destination that needs it. [2]
- **the new setup never appears.** look for **unpublished** under **settings > codex cloud > environments**. publish it, or choose **edit > republish** for an existing setup. start a fresh task. [2]
- **the tests can't reach your development server.** your laptop's running services and vpn connection don't transfer automatically. start the service in the cloud environment or configure its own private network access. [3] [2]
- **a gitlab project is missing.** desktop's automatic project setup covers connected github.com repositories and excludes gitlab. [2] create a reusable environment on the web or desktop. if gitlab appears in the repository picker, select your gitlab.com connection and search for the repository. [2]

## how much of your codex allowance does cloud use?

**moving a task to the cloud won't give you another allowance.** local messages and cloud chats draw from the same plan. [6]

openai lists cloud access for plus, pro, business, enterprise and edu. compare [codex plans](https://dusk.bot/ai-plans/codex) before subscribing for cloud work. [6]

openai gives no fixed count of cloud tasks per plan. a long investigation can use more than a short local request. see **settings > usage** for your remaining allowance and reset times. [6]

on plus and pro, eligible requests can automatically spend credits you already have after you reach your included limit. [6]

openai estimates 2 to 15 credits for a typical codex task with gpt-6.2 sol. that estimate covers codex tasks in general. cloud tasks may use more of your allowance than local messages. [6]

## questions

### can codex keep working if i close my laptop?

yes, if you started a cloud task. a local task still needs the computer running it to stay awake, even when you control it from your phone. [1] [11] see [which agents work with the laptop closed](https://dusk.bot/agents-when-laptop-closed) for other setups.

for a job that repeats, codex has its own scheduled tasks. ones that use local files need the computer on and the chatgpt desktop app running. [15]

we make dusk bot, a desktop app that can run openai's codex cli on a [routine](https://dusk.bot/docs/routines) you set up in chat. locally, nothing runs while the computer sleeps or the app is closed. [9] with the lid closed, your bots need our paid cloud computer or a server you look after. [10]

set the bot to **Ask for approval** before a routine touches your code. [8]

### can i use codex web without github?

yes. choose **default environment** if available and start with a task that needs no repository. [1] if gitlab appears in the repository picker when you create a reusable environment, you can select your gitlab.com connection. [2]

### can codex cloud see my uncommitted changes?

edits saved only on your laptop don't transfer automatically. if you made the edits in a cloud task, reopen that same task to continue with its uncommitted files. [3] [2]

### can i change the default model for codex cloud?

openai says codex cloud doesn't support changing its default model. workspace owners and admins can set separate starting defaults for chat and for work and codex. those settings don't change the cloud default. [7]

## sources

1. [openai on starting and reviewing codex cloud tasks](https://learn.chatgpt.com/docs/cloud), checked 29 december 2026
2. [openai on current cloud environments and access settings](https://learn.chatgpt.com/docs/environments/cloud-environments), checked 29 december 2026
3. [openai on local and cloud working files](https://learn.chatgpt.com/docs/environments/modes), checked 29 december 2026
4. [openai on legacy codex cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environment), checked 29 december 2026
5. [openai on legacy cloud agent internet access](https://learn.chatgpt.com/docs/cloud/internet-access), checked 29 december 2026
6. [openai on codex plans and cloud usage](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
7. [openai on model availability and cloud defaults](https://learn.chatgpt.com/docs/enterprise/workspace-model-availability), checked 29 december 2026
8. [dusk bot docs: what a bot may do on your computer](https://dusk.bot/docs/computer)
9. [dusk bot docs: routines](https://dusk.bot/docs/routines)
10. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
11. [codex docs: codex on mobile](https://learn.chatgpt.com/docs/mobile), checked 28 december 2026
12. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
13. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
14. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
15. [codex docs: scheduled tasks](https://learn.chatgpt.com/docs/automations), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)
- [**should i use codex or opencode with chatgpt plus?** switching tools won't reset your limit.](https://dusk.bot/ai-plans/codex-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
