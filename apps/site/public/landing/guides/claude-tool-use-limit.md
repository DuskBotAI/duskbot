---
title: "Claude reached its tool-use limit for this turn? What to do"
description: "Find out when to press Continue, how to avoid repeating work, whether it costs extra and what to type if Claude stops mid-task again."
url: https://dusk.bot/guides/claude-tool-use-limit
---

# claude reached its tool-use limit for this turn. how do i resume?

press **continue** for read-only work, or first check what claude already sent or changed. users report this pause when claude makes too many tool calls in one reply. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-tool-use-limit#how-made)

five-hour and weekly limits have different messages. [3] with usage credits on, continuing past either limit can cost extra. [3] look for “continuing with usage credits” (five-hour) or “now using credits” (weekly). [3]

## which claude limit did i hit?

look for the words **for this turn**, a reset time or a mention of credits. claude users report the first message and its continue button. [1] anthropic lists the other messages in its help centre. [3]

| what the message says | what it means | what to do |
| --- | --- | --- |
| claude reached its tool-use limit for this turn [1] | claude paused partway through one reply | review any changes, then press **continue** if available |
| 5-hour limit reached [3] [4] | you’ve used your session allowance. [3] | wait for the reset time shown. the five hours start with your first message. [4] |
| you’ve reached your weekly limit [3] [4] | you’ve used your weekly allowance. [3] | wait for the day and time in the message. [3] |
| continuing with usage credits or now using credits [2] [3] [7] | your requests are using paid credits. [3] | on pro, max or ultra, open **settings → usage** and turn off usage credits to stop extra charges. [2] under **usage credits**, use **adjust limit** to set a monthly spend limit during setup. [2] on team or seat-based enterprise, owners and primary owners manage usage credits. [7] |
| your message will exceed the length limit for this chat [3] [4] | the chat can’t fit the new input. [3] | send a smaller extract or start a new conversation |

## did i lose my work when claude stopped?

**the banner alone can’t tell you what was saved.** claude can use earlier messages in the same chat. [8] a claude desktop user reports that after pressing **continue**, claude sometimes lost track of what it was doing. [1]

before resuming, look in the app where the work should have landed. a connector can send a slack message or create a linear issue. [5]

say you asked claude to file a bug in linear and post the link in slack.

1. search linear for the bug title. if the issue exists, copy its link.
2. search the intended slack channel for the bug title. if you have the issue link, search for it too. open any matching linear link you find before creating another issue.
3. if the issue is missing, ask claude to create it now. if there’s no slack post, ask claude to draft one with the issue link in the chat for you to send. if the post lacks the link, reply in its thread with the link. if both are there, the job is done.

see also: [claude mcp](https://dusk.bot/guides/claude-mcp)

## what if continue is missing or doesn’t work?

**send a short resume message in the same chat.** that gives claude the earlier conversation to work from. [8] add any filenames, issue links or other results you’ve confirmed.

```
review the results already in this chat. list what’s finished, what’s uncertain and what’s left. resume at the first unfinished step that only needs reading. don’t repeat completed actions. if anything might already have gone through, stop and ask me. don’t send, buy, edit or delete anything.
```

once you’ve confirmed in the app that a send, purchase or change didn’t go through, approve that step alone.

```
now do only [describe the unfinished action]. show me the result and stop.
```

if claude starts opening the same pages again, ask it to write what it can from the results already in the chat. have it flag the unanswered questions. you can then choose which gaps deserve another search.

if even a short text message fails across different chats, look for a claude service incident. anthropic distinguishes outages from temporary capacity warnings, which can clear after a few minutes. [3]

see also: [claude prompts](https://dusk.bot/guides/claude-prompts)

## does pressing continue cost extra?

**anthropic lists no separate fee for the continue button in its guidance on usage charges.** [3] the work claude does next still counts towards your allowance. web searches, code runs and file creation all affect usage. [8]

users in github issue #33969 report that after pressing **continue**, claude sometimes reread the chat and repeated work, using more of their allowance. [1]

on a paid plan with [usage credits](https://dusk.bot/guides/claude-usage-credits) enabled, requests switch to pay-as-you-go pricing when you reach a session or weekly limit. [3] an earlier warning can stay visible until the next request goes through. [3]

if you want to stay within your included allowance, open **settings → usage** before resuming. pro, max, ultra, team and seat-based enterprise accounts can see their [plan limits](https://dusk.bot/ai-plans/claude-limits) there. [8] verified ultra accounts have no five-hour limit. [4]

## how many tool calls does claude allow per turn?

**as of 29 december 2026, anthropic gives no number for its apps in its help articles on limits.** [3] [4]

a tool call is a request claude makes to do something, such as finding a file in google drive. [5] say you want to compare several proposals. you might ask claude to find the folder, open each document and look up missing details.

in march 2026, claude desktop users in github issue #33969 reported pauses at about **20 tool calls per turn**. [1] one had previously seen 40 or more calls without a pause. another reported 60 to 80 or more. [1] those observations don’t tell you how many calls your next reply gets.

a bot marked the desktop report `invalid` on the claude code tracker, and anthropic hasn’t answered it there. [1]

the github reporter thinks the app banner comes from the api’s `pause_turn`. [1] anthropic’s api guide doesn’t confirm that link. [9] the number anthropic publishes for its api counts a different thing. [9]

## how do i stop claude hitting the tool-use limit so often?

give each reply a smaller job and tell claude where to stop. anthropic recommends planning requests and turning off tools you don’t need. [8] [4] the prompts below are suggestions for applying that advice. there’s no guarantee the banner will disappear.

**for a folder full of files**, ask for a small batch with a record of what’s left.

```
start with the first few files in this folder, in filename order. give me a short summary of each and list the filenames you finished. name the next file to read, then stop. wait for me before opening another batch.
```

**for a job that spans several apps**, ask for a plan before claude starts using tools.

```
first give me a plan without using any tools. split the job into stages and say which app each stage needs. wait for my approval. after each stage, show me the result and stop. keep anything you want to send as a draft in this chat.
```

claude can bring in a connected app even if you haven’t named it. [5] in the chat, click **+** or type `/`, hover over **connectors** and switch off the services you won’t need. [5] claude duet doesn’t offer that switch for an individual chat. [5]

with 10 or more active connectors, anthropic suggests trying **on demand** to leave more room in the chat. [5] find it under **+ → connectors → tool access**. [5]

if the answer is in the files you’ve given it, say to skip web search. anthropic recommends that when you don’t need current information. [4]

## what does pause_turn mean in the claude api?

**`pause_turn` means anthropic’s server reached its iteration limit while running tools such as web search.** [9] the default is **10 server-side iterations per request**. [9] that figure counts iterations. it gives you neither an individual tool-call count nor a limit for the claude apps.

if you’ve enabled the resumable messages beta, use the resumption token instead of the steps below. leaving it out can cause a `400` error. [9]

for a standard messages api request, resume the turn like this.

1. keep the earlier messages. append the entire response content unchanged as an assistant message, including tool calls still waiting for results. [9]

```
messages.append({"role": "assistant", "content": response.content})
```

1. send the next request with the same tools. don’t add a user message asking claude to continue. [9]
2. if the response includes a container, pass its id back so the turn keeps its files. [9]

keep the paused responses too. the last response contains only the final part of the turn. [9]

if your application runs the requested tool, look for `tool_use` instead. [9]

## questions

### will upgrading to claude max raise the tool-use limit?

anthropic offers higher usage allowances on higher plans, but its limits guide makes no promise of more tool calls per reply. [4] a max subscriber reported seeing the same banner in claude desktop. [1] i wouldn’t upgrade for this message alone.

### can i make claude ask before it sends an email?

you can require approval for a specific sending tool. [6] on the web or desktop, open **connectors → select the connector → permissions → tool permissions**. [6] choose **always ask** beside the sending tool if available. [6]

choosing **always allow** later for that tool or its group, even in a chat or on your phone, overrides **always ask**. [6] claude may still get the same information through a different tool without asking. [6]

as of 29 december 2026, it’s rolling out on pro, max, ultra, team and enterprise. [6] organisation rules can restrict it. it covers the selected tool and has limited support in research. [6]

### why does claude say my team has reached a limit when i have usage left?

some team plans have shared daily or weekly allowances alongside individual allowances. if the team uses its share, work continues on usage credits when enabled. otherwise, you need to wait for the team’s reset. [3] [4]

### what if the same connector keeps failing?

if the app is connected but a particular tool fails, give anthropic support the connector name, tool name and time of failure. anthropic says this kind of failure has no reference id. a sign-in failure is different and can include an `ofid_` reference. [5]

## sources

1. [claude desktop users reporting the tool-use banner and continue button on github](https://github.com/anthropics/claude-code/issues/33969), checked 29 december 2026
2. [anthropic on turning off usage credits and setting a monthly spend limit](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 29 december 2026
3. [anthropic on claude error messages and usage credit charges](https://support.claude.com/en/articles/12466728-troubleshoot-claude-error-messages), checked 29 december 2026
4. [anthropic on usage allowances, reset times and chat length](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 29 december 2026
5. [anthropic on connected apps, tool permissions and connection failures](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
6. [anthropic on requiring approval for individual connector tools in chat and cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 29 december 2026
7. [anthropic on who manages usage credits for team and seat-based enterprise plans](https://support.claude.com/en/articles/12005970-manage-usage-credits-for-team-and-seat-based-enterprise-plans), checked 29 december 2026
8. [claude help: usage limit best practices](https://support.claude.com/en/articles/9797557-usage-limit-best-practices), checked 29 december 2026
9. [claude docs: stop reasons and fallback](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), checked 29 december 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**claude for nonprofits: how much can our charity save?** what five staff would pay.](https://dusk.bot/guides/claude-for-nonprofits)
- [**what do you get on the claude free plan?** the clock starts with your first message.](https://dusk.bot/guides/claude-free-plan)
- [**how many tokens do you get with claude pro?** a short reply can carry a long chat.](https://dusk.bot/guides/how-many-tokens-claude-pro)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
