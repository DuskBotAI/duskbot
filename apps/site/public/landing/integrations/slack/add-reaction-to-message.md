---
title: "How to add Slack emoji reactions with AI"
description: "Give a bot rules for adding eyes to a Slack handoff. Preview the exact message, approve the reaction and see why a second run can report success."
url: https://dusk.bot/integrations/slack/add-reaction-to-message
---

# how do i get ai to react to a slack message?

**connect slack in dusk bot, the desktop app we make.** tell the bot which message to react to and which emoji to add.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack/add-reaction-to-message#how-made)

give it permission to add reactions and set **Ask for approval** to review each change. [1] [3] for a stock handoff, agree that `eyes` means you received the report for review. someone still needs to verify the count.

## where it helps

- **stock counts.** mark the report as received once it includes the location, count date and quantities.
- **shift changes.** acknowledge a handover that names the next person on call. leave a request for cover alone.
- **deliveries.** use the reaction for proof of arrival at the loading bay. keep the inspection of the goods separate.

## the short version

**a stock report and a correction can arrive in the same minute.** ask the bot to show you the channel, the posting time and the exact words before it reacts.

### how does the bot pick the right message?

the bot can look up the post in channel history. slack uses the channel id and the message’s exact timestamp. a rounded time or a message link alone won’t work in the reaction action. [4] [5]

give the emoji name without colons, like `eyes`. [5] if the report has a correction, decide which version to acknowledge before the bot adds anything.

see also: [openclaw on slack](https://dusk.bot/guides/openclaw-slack)

## step by step

1. choose **Connect apps**, link your own composio account and sign in to the right [slack workspace](https://dusk.bot/integrations/slack). give this bot **read only** access for the preview. [1]
2. ask which of yesterday’s reports qualify. compare one suggestion with the original message and its replies.
3. set **Ask for approval**. allow channel lookup, history, thread replies, reading reactions and **Add reaction to message**. leave posting and editing off. [1] [3]
4. try the reaction on a report you approve. open the message in slack and look for the emoji before you schedule the job.
5. paste the routine into the bot’s chat. look for recent runs in its side panel. pause the routine if it picks the wrong report. [2]

see also: [claude code in chat apps](https://dusk.bot/guides/claude-code-telegram-discord-slack)

## send this to your bot

paste this into a chat with your bot

```
every weekday at 4:45 pm in my time zone, read #stock-handoffs in slack from the previous weekday’s 4:45 pm cutoff through now. include the weekend on mondays. read every page of results. use only the slack connection.

look for completed stock reports with a location, count date and quantities. read their replies too. if any read fails, stop and tell me where. hold reports with missing details, corrections or conflicting counts for the same place and date.

show me the exact post and time for each candidate here. ask before adding eyes to each one. skip any post where my connected account already added eyes. never post a reply or approve the figures. stay quiet if there are no reports.
```

**when**

weekdays at 4:45 pm in your time zone. keep your computer awake and the app open for a local run. [2]

**needs**

slack channel lookup, history, thread replies, reading reactions and adding a reaction through composio. [5]

what comes back looks like this (an example)

```
#stock-handoffs · friday
east loft · 3:14 pm · count date 4 june · 8 crates
add eyes to this report?

west loft · 3:27 pm · hold
a reply disputes the crate count.
```

## what can go wrong

- **a green tick can look like sign-off.** agree on what the team should do when it sees the emoji.
- **a late correction changes the picture.** if a reply arrives while you’re reviewing a report, have the bot read the thread again.
- **a missed shift can leave a gap.** if a scheduled run never happened, ask for the missing dates before relying on the next report. [2]

## permissions and asking first

dusk bot counts **Add reaction to message** as a change: it alters something in Slack, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Slack asks for to run it: `reactions:write`.

**a reaction counts as a change to slack.** the sending rule alone won’t make the bot ask about it. use **Ask for approval** to review changes through the connection. [3] [5] if you only need a list of handoffs, keep access read only and ask for a [channel digest](https://dusk.bot/routines/slack-channel-digest).

## more a bot can do in Slack

- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)
- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [slack to-do lists](https://dusk.bot/integrations/slack/create-slack-list-item)
- [create slack canvas](https://dusk.bot/integrations/slack/create-slack-canvas)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## which handoffs should get eyes?

| example report | what to do | why |
| --- | --- | --- |
| east loft, 4 june, 8 crates | ask to add eyes | the report includes all three details |
| west loft, 6 crates | leave it alone | the posting date might differ from the count date |
| two east loft counts for 4 june disagree | hold both | a later timestamp alone can’t settle the count |
| your account already added eyes | skip the post | the same reaction won’t raise the count again |

## what it looks like

an example of a correction that arrives before the routine runs.

before

```
east loft · 4 june · 8 crates
reply · one crate belongs to the other shift
```

after the bot

```
hold the east loft report.
ask the shift lead for the corrected count.
leave both messages untouched.
```

an illustration with made-up names and numbers.

## questions

### will the bot react as soon as a slack message arrives?

**this routine looks on a schedule.** to shorten the wait, ask it to look every 15 minutes and read posts since its last successful run. choose a start time for the first run. [2]

### can i use a custom slack emoji?

**try a standard emoji first.** composio warns that custom emoji names can fail without an error. if you try one, open the message and verify the reaction in slack. [5]

### why did the reaction succeed twice but only appear once?

**the same account can add a particular emoji to a message only once.** slack returns `already_reacted` on a repeat. composio treats that result as success. you can’t use the number of successful runs to count handoffs. [4] [5]

### does slack read-only access let a bot add emoji?

**no.** a bot with read-only access through composio can find the message. adding a reaction takes write permission. you can allow that action while keeping message posting off. [1] [5]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [slack developer docs, adding a reaction and handling duplicates](https://docs.slack.dev/reference/methods/reactions.add/), checked 30 december 2026
5. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**how can product managers use ai to decide what to ship?** a closed ticket can still mean a pilot.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**which apps can i connect to grok bot?** your bots share the apps you connect.](https://dusk.bot/guides/grok-bot-connectors)
- [**how does grok bot work for teams?** private chats can use a shared login.](https://dusk.bot/guides/grok-bot-for-teams)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
