---
title: "How to use Codex mobile in ChatGPT on iPhone and Android"
description: "Use Codex on iPhone or Android. Pair a Mac or Windows PC for local files, or open Cloud to review a fix on your phone while your laptop sleeps."
url: https://dusk.bot/guides/codex-mobile
---

# how do i use codex mobile on iphone or android?

**open codex in the chatgpt app on iphone or android.**

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-mobile#how-made)

choose **cloud** to work while your laptop sleeps, or scan the qr code in the chatgpt desktop app to use files on your mac or windows pc. [1] for local work, the host computer must stay awake and online. [1] on your phone you can start tasks, follow progress, approve commands and review diffs. [1]

## what can i do with codex in chatgpt on ios or android?

as of 30 december 2026, chatgpt supports remote access from ios and android. availability depends on your workspace and rollout. [2] on iphone, open **codex** in chatgpt. if your app still says **remote**, open that instead. [2]

| what you want | where to go in chatgpt | what happens |
| --- | --- | --- |
| use files on your computer [1] [2] | scan the qr code in chatgpt on your mac or windows pc, then choose the project | the host computer must stay awake and online with chatgpt open |
| work while your laptop sleeps [1] [3] | choose **cloud**, then an environment | each task gets its own workspace. you can skip pairing |
| pick up yesterday's cloud changes [3] | reopen the same cloud task | a new task gets a fresh workspace, even in the same environment |
| follow a task [1] [2] | open the original chat to see progress or give new instructions | chatgpt can notify you when codex needs an answer or finishes the task |
| decide whether a command can run [1] | open the request from your connected computer | read the command and choose **approve** or **deny** |
| review the fix [1] [3] | open the changed files and test results | the diff shows the lines codex added or removed |

see also: [codex usage reset](https://dusk.bot/guides/codex-usage-reset), [hermes on mobile](https://dusk.bot/guides/hermes-agent-mobile)

## how do i pair my phone with my mac or windows pc?

**start in settings > connections in the chatgpt desktop app on your mac or pc.** a paired phone can direct codex to use that computer's files and signed-in accounts. only pair devices you own and trust. [2]

1. under **control this mac or pc**, choose **set up** or **add**. approve remote access and finish any verification. the qr code appears on your computer. [2]
2. scan the code with your phone. when chatgpt opens, confirm that the account and workspace match the ones on your computer. approve the connection. [1]
3. select the computer on your phone. choose a project and describe the job, or open a chat you started at your desk. [1] [2]

each qr code pairs that phone with that computer. to control another computer, repeat setup there. [2]

## what can i approve from my phone?

**when codex asks to run a command on your computer, you can approve or deny it from your phone.** [1] other requests can include downloading a package, editing a file outside the project or using a connected app. [6]

read the whole command. if you see both **approve** and **always approve**, choose **approve** for a single run. [1] [5]

say you asked codex to fix a typo on the checkout screen. the command on your phone would publish the site. tap **deny** and ask codex for a screenshot of the fix first. [1] [2]

to review the work, open the diff and look for changes outside the files you expected. if a test failed, read the terminal output and ask codex about the failure in the same chat. [2]

## why didn't codex ask me before changing a file?

**pairing your phone doesn't change which edits need approval.** codex can edit files and run routine commands inside an allowed project without a prompt. [5] [2]

in the chatgpt desktop app, codex defaults to **approve for me** unless you or your workspace chose otherwise. a separate ai reviewer decides which eligible requests to allow. [4] look for **auto-review approved** or **auto-review denied** on the action in the desktop chat. [6]

to decide for yourself, open the permissions menu below the message box in that desktop chat. choose **ask for approval** if your workspace allows it. this changes who reviews requests. routine edits can still go ahead. [4] [5]

## can i close my laptop while codex works?

**yes, if you started the task in codex cloud.** [3] for a local task, your phone loses access if the laptop sleeps or goes offline. quitting the chatgpt desktop app also breaks the connection. [2]

on a macbook, plug in the power cable. to keep working with the lid shut, connect an external display too. look under **connections** for **keep this mac awake**. choosing **sleep** still cuts the connection. [2]

decide [where the work will run with the laptop closed](https://dusk.bot/agents-when-laptop-closed) before you leave. the desktop app's **hand off** option can't move a local chat to codex cloud. [2]

**where can you review a fix on the way home?**

**paired laptop**

1. **at your desk** open the local checkout project
2. **laptop asleep** remote access stops
3. **on the train** the phone can't reach your laptop

**codex cloud**

1. **at your desk** start with the repository online
2. **laptop asleep** the cloud task can keep running
3. **on the train** reopen the task to read the diff

the cloud copy won't have changes you saved only on your laptop. [2] [3]

## how do i start a codex task without pairing a computer?

**in codex on your phone, choose cloud and pick an environment.** that's the set of tools and repositories available to the task. if **default environment** appears, you can start without a repository. on enterprise, choose a published environment you can access. [3] [8]

for an existing project, ask codex to get the repository from your connected github or gitlab account. a fresh copy won't include edits saved only on your laptop. [8] to keep changes from an earlier cloud task, reopen that chat. [3]

a cloud workspace can still reach the public internet. to limit that access, open **network access** in the environment settings on the web or desktop. turn off **allow unrestricted internet access** and allow only the domains you need. save and publish the environment before starting a new task. [3]

## how do i try the fix on my phone before publishing it?

**if your cloud task offers http previews, you can open the app in your own browser.** say the checkout button slips off the right edge of a phone. ask codex to start the app in the cloud workspace and tell you which port it uses. [3]

1. open **http previews** in the task. if you see the port, open it. [3]
2. if the port is missing, edit the task's environment. add the port under **http previews**, press enter and choose **apply**, then **apply to this chat**. [3]
3. try the private link in your phone's browser. fill the basket with a product whose name wraps onto another line. can you still reach checkout?

only you can open that link. remove the port when you're done to block new requests. [3]

## why can't i see my computer in chatgpt on my phone?

**look at the workspace name on both devices, even if the email addresses match.** the account and workspace must match. on the computer, keep chatgpt open with **allow other devices to connect** on. [2]

- **no codex or remote option?** update both apps. access depends on rollout and workspace settings. ask your admin whether **remote control** is enabled. [2]
- **signed out recently?** signing out turns off remote control but keeps the pairing. sign back in and turn remote control back on. [2]
- **old connection?** if you haven't used the connection since 8 june 2026, update both apps and pair again. [2]
- **computer listed, approval missing?** if the desktop chat is waiting for you, scan the qr code again or restart pairing from the computer. [2]

## questions

### can i connect codex on my phone directly to a linux server?

no. for remote access, pair your phone with a mac or windows pc. connect the chatgpt desktop app there to the server over ssh. commands run on the server, but your phone still needs the paired computer to stay online. [2]

### can i pair my phone from the codex cli?

no. pairing cannot be set up from the cli or ide extension. start in the chatgpt desktop app. [2]

### can i use an api key for codex mobile?

no. openai lists mobile remote control and codex cloud for chatgpt plus, pro, business, enterprise and education. an api key alone gives you neither. [7] see [codex plans and usage limits](https://dusk.bot/ai-plans/codex) for what each plan covers.

### can i text a bot from my phone with my laptop off?

yes. choose codex cloud for code. [3] for other jobs, we make dusk bot, a desktop app for running ai bots. pair the phone app with a paid cloud computer to [text your bots](https://dusk.bot/guides/ai-agent-you-can-text) with the laptop off. local pairing requires the computer and app to stay on. [9] [10]

## sources

1. [openai, codex on mobile](https://learn.chatgpt.com/docs/mobile), checked 28 december 2026
2. [openai, pairing and troubleshooting remote connections](https://learn.chatgpt.com/docs/remote-connections), checked 28 december 2026
3. [openai, codex cloud environments on mobile](https://learn.chatgpt.com/docs/environments/cloud-environments), checked 30 december 2026
4. [openai, desktop permission modes](https://learn.chatgpt.com/docs/permission-modes), checked 30 december 2026
5. [openai, what codex can do inside the sandbox](https://learn.chatgpt.com/docs/sandboxing), checked 30 december 2026
6. [openai, which requests go to auto-review](https://learn.chatgpt.com/docs/sandboxing/auto-review), checked 30 december 2026
7. [openai, codex features by chatgpt plan](https://learn.chatgpt.com/docs/pricing), checked 30 december 2026
8. [openai, starting a codex cloud task](https://learn.chatgpt.com/docs/cloud), checked 30 december 2026
9. [where a bot runs](https://dusk.bot/docs/dusk-cloud)
10. [pairing the phone app](https://dusk.bot/docs/phone)

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
