---
title: "How to use Codex mobile in ChatGPT on iPhone and Android"
description: "Find Codex in the ChatGPT app, pair a Mac or Windows PC, and approve commands from your phone. Choose Cloud if your laptop will be asleep."
url: https://dusk.bot/guides/codex-mobile
---

# how do i use codex mobile on iphone or android?

codex mobile is openai's coding agent in the chatgpt app for iphone and android. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-mobile#how-made)

codex tasks run in the cloud or on a connected computer you keep awake and online. [1] to use your mac or windows pc, scan the qr code in the chatgpt desktop app. [1] from your phone, you can start tasks, follow progress, approve commands and review diffs. [1]

## what can i do with codex in chatgpt on ios or android?

you can start or continue a task without a separate codex download. [1] on iphone, open **codex** in chatgpt. if you see **remote** instead, tap that. [2]

| what you want | where to go in chatgpt | what happens |
| --- | --- | --- |
| use files on your computer [1] [2] | scan the qr code in chatgpt on your mac or windows pc, then choose the project | the host computer must stay awake and online with chatgpt open |
| work while your laptop sleeps [1] [3] | choose **cloud**, then an environment | each task gets its own workspace. you can skip pairing |
| follow a task [1] [2] | open the original chat to see progress or give new instructions | chatgpt can notify you when codex needs an answer or finishes the task |
| decide whether a command can run [1] | open the request from your connected computer | read the command and choose **approve** or **deny** |
| review the fix [1] [3] | open the changed files and test results | the diff shows the lines codex added or removed |

## how do i pair my phone with my mac or windows pc?

on your mac or pc, open **settings** in the chatgpt desktop app and choose **connections**. a paired phone can direct codex to use that computer's files and signed-in accounts. only pair devices you own and trust. [2]

1. under **control this mac or pc**, choose **set up** or **add**. approve remote access and finish any verification. the qr code appears on your computer. [2]
2. scan the code with your phone. when chatgpt opens, confirm that the account and workspace match the ones on your computer. approve the connection. [1]
3. select the computer on your phone. choose a project and describe the job, or open a chat you started at your desk. [1] [2]

each qr code pairs that phone with that computer. to control another computer, repeat setup there. [2]

## what can i approve from my phone?

you can approve or deny a terminal command before codex runs it on your computer. [1] other requests can include downloading a package, editing a file outside the project or using a connected app. [6]

read the whole command. if you see both **approve** and **always approve**, choose **approve** for a single run. [1] [5]

say you asked codex to fix a typo on the checkout screen. the command on your phone would publish the site. tap **deny** and ask codex for a screenshot of the fix first. [1] [2]

to review the work, open the diff and look for changes outside the files you expected. if a test failed, read the terminal output and ask codex about the failure in the same chat. [2]

## why didn't codex ask me before changing a file?

codex can make edits and run routine commands inside a project you've allowed it to change. those actions can go ahead without a prompt, even after you pair your phone. [5] [2]

in the chatgpt desktop app, codex defaults to **approve for me** unless you or your workspace chose otherwise. a separate ai reviewer decides which eligible requests to allow. [4] look for **auto-review approved** or **auto-review denied** on the action in the desktop chat. [6]

to decide for yourself, open the permissions menu below the message box in that desktop chat. choose **ask for approval** if your workspace allows it. this changes who reviews requests. routine edits can still go ahead. [4] [5]

see also: [chatgpt and codex limits](https://dusk.bot/ai-plans/chatgpt-limits)

## can i close my laptop while codex works?

yes, if you started the task in codex cloud. [3] for a local task, your phone loses access if the laptop sleeps or goes offline. quitting the chatgpt desktop app also breaks the connection. [2]

on a macbook, plug in the power cable. to keep working with the lid shut, connect an external display too. look under **connections** for **keep this mac awake**. choosing **sleep** still cuts the connection. [2]

decide [where the work will run with the laptop closed](https://dusk.bot/agents-when-laptop-closed) before you leave. the desktop app's **hand off** option can't move a local chat to codex cloud. [2]

## how do i start a codex task without pairing a computer?

open codex on your phone, choose **cloud** and pick an environment. that's the set of tools and repositories available to the task. if **default environment** appears, you can start without a repository. on enterprise, choose a published environment you can access. [3] [8]

for an existing project, ask codex to get the repository from your connected github or gitlab account. a fresh copy won't include edits saved only on your laptop. [8] to keep changes from an earlier cloud task, reopen that chat. [3]

a cloud workspace can still reach the public internet. to limit that access, open **network access** in the environment settings on the web or desktop. turn off **allow unrestricted internet access** and allow only the domains you need. save and publish the environment before starting a new task. [3]

## why can't i see my computer in chatgpt on my phone?

make sure chatgpt is running on the computer and **allow other devices to connect** is on. match both the account and the workspace on your phone to the ones on your computer. [2]

- **no codex or remote option?** update both apps. access depends on rollout and workspace settings. openai's codex mobile pages don't list countries. ask your admin whether **remote control** is enabled. [2]
- **signed out recently?** signing out turns off remote control but keeps the pairing. sign back in and turn remote control back on. [2]
- **old connection?** if you haven't used the connection since 8 june 2026, update both apps and pair again. [2]
- **computer listed, approval missing?** if the desktop chat is waiting for you, scan the qr code again or restart pairing from the computer. [2]

see also: [claude code from your phone](https://dusk.bot/claude-code-from-your-phone)

## questions

### can i connect codex on my phone directly to a linux server?

no. for remote access, pair your phone with a mac or windows pc. connect the chatgpt desktop app there to the server over ssh. commands run on the server, but your phone still needs the paired computer to stay online. [2]

### can i pair my phone from the codex cli?

no. pairing cannot be set up from the cli or ide extension. start in the chatgpt desktop app. [2]

### can i use an api key for codex mobile?

no. openai lists mobile remote control and codex cloud for chatgpt plus, pro, business, enterprise and education. an api key alone gives you neither. [7] see [codex plans and usage limits](https://dusk.bot/ai-plans/codex) for what each plan covers.

## sources

1. [openai, codex on mobile](https://learn.chatgpt.com/docs/mobile), checked 28 december 2026
2. [openai, pairing and troubleshooting remote connections](https://learn.chatgpt.com/docs/remote-connections), checked 28 december 2026
3. [openai, codex cloud environments on mobile](https://learn.chatgpt.com/docs/environments/cloud-environments), checked 28 december 2026
4. [openai, desktop permission modes](https://learn.chatgpt.com/docs/permission-modes), checked 28 december 2026
5. [openai, what codex can do inside the sandbox](https://learn.chatgpt.com/docs/sandboxing), checked 28 december 2026
6. [openai, which requests go to auto-review](https://learn.chatgpt.com/docs/sandboxing/auto-review), checked 28 december 2026
7. [openai, codex features by chatgpt plan](https://learn.chatgpt.com/docs/pricing), checked 28 december 2026
8. [openai, starting a codex cloud task](https://learn.chatgpt.com/docs/cloud), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**when does codex usage reset?** find your reset time before you spend one.](https://dusk.bot/guides/codex-usage-reset)
- [**how to install codex cli on mac, linux or windows** find the copy your terminal opens.](https://dusk.bot/guides/install-codex-cli)
- [**what is a personal ai agent, and which app should i use?** what runs before you open your laptop.](https://dusk.bot/personal-ai-agent)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
