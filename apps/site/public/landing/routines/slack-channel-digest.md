---
title: "How to get a daily Slack channel digest with AI"
description: "Set up Slack’s morning Recap or copy a prompt for a 5:30 pm digest. Link each decision to the message that settled it, even in an older thread."
url: https://dusk.bot/routines/slack-channel-digest
---

# how do i get a daily slack channel digest with ai?

slack business+ and enterprise+ include a morning recap. [5] or schedule a 5:30 pm weekday digest in the dusk bot desktop app ($12 a month for a work license). [1] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/routines/slack-channel-digest#how-made)

give your ai bot read-only slack access. name two channels and ask it to read thread replies separately. [4] the digest in dusk chat should link each decision, commitment and open question to its source.

## the message

paste this into a chat with your bot

```
every weekday at 5:30 pm in my time zone, summarize #launch and #support in slack. read what changed since 5:30 pm on the previous weekday. on mondays, start after friday’s cutoff.

use only the slack connection and those two channels. read the history, including posts i’ve seen. search for new replies to older posts. open relevant threads and read every page of results.

give me one short digest here. name the channel and link each timestamp to the exact message.
- decisions need a confirming post or reply. keep proposals separate.
- say who promised what. include a deadline only if they gave one.
- list questions still open after you’ve read the replies.

skip greetings, chatter and repeated announcements. report only changes.

flag any channel or thread you couldn’t read in full. stay quiet only if all reads succeed and you find nothing new.

skip direct messages. never post, reply, react, mark messages read or change slack.
```

**when**

weekdays at 5:30 pm in your time zone. a reply at 5:31 pm on friday goes into monday’s digest.

**needs**

choose [slack](https://dusk.bot/integrations/slack) under **Connect apps**, link your own composio account and sign in to the right workspace. set this bot’s slack access to read only. [2] allow channel history, message search, thread replies and message links. [4]

see also: [weekly google docs report](https://dusk.bot/routines/google-docs-weekly-report-draft), [create slack canvas in slack](https://dusk.bot/integrations/slack/create-slack-canvas)

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## what comes back

an example, not a real run

```
decision · #launch · 10:20
the public demo moves to thursday. petra confirmed it in yesterday’s thread.

commitment · #support · 15:40
arthur will test the corrected import file tomorrow morning.

open question · #launch · 16:10
should the old signup page stay live?

i read both channels and the relevant threads in full.
```

## make it yours

- **swap in your channels.** a [product manager](https://dusk.bot/for/product-managers) might pair releases with feedback. for operations, try shift handoffs. add another channel only if it changes what you need to know.
- **set the hours.** name the time zone your team uses for handoffs. start at midnight for today’s messages only. that leaves out late replies from the night before.
- **follow one topic.** try customer escalations. group repeat mentions and cap the digest at five items. keep the message links.
- **move it to the morning.** for a [daily briefing](https://dusk.bot/use-cases/daily-briefing), ask for yesterday’s decisions and put anything due today first.

## when it goes wrong

- **the link opens a suggestion.** look for the reply that confirmed the demo date. without one, the date stays open. read sensitive discussions in full before sharing.
- **yesterday’s decision keeps coming back.** ask what changed in the latest reply. a new deadline belongs in the digest. a thank-you can stay in slack.
- **no digest arrived.** open the routine in the bot’s side panel. look at recent runs before assuming both channels were quiet. choose **Run now** to try again. [1]

## how do i turn on slack’s daily recap?

**on slack business+ or enterprise+, open Recap in the desktop sidebar.** click **Manage Recap**, select your channels and click **Save**. your role or workspace settings can limit access. [5]

| what you need | where to look |
| --- | --- |
| yesterday’s updates each morning | open **Recap** in slack. choose **More details** to see the sources. [5] |
| a one-time summary on slack pro or above | open the channel’s three-dot menu. choose **Summarize channel** for unread messages, the last 7 days or a date range. [5] |
| an end-of-day digest in dusk chat | paste the prompt into dusk bot. use **Edit** on the schedule card if the next run looks wrong. [1] on the first run, follow a link to verify a decision. |

see also: [when slack last had trouble](https://dusk.bot/status/slack)

## why did my slack digest miss a thread reply?

**channel history and unread lists both leave out thread replies.** the [slack connection](https://dusk.bot/integrations/slack) needs a separate step to read them. [4]

try `in:#launch is:thread on:2026-12-28` in slack. replace the channel and date with yours. leaving out “demo” helps you find a reply that mentions only the day. [7]

compare the full thread with the digest. if the bot missed replies, ask it to flag the gap before calling a question unanswered.

## should i ask for unread messages or the whole day?

**use channel history for a daily digest.** if you read the channel at lunch, an unread-only summary can miss the morning’s decisions. [4]

for a personal catch-up, the unread list starts where your connected account left off. without a saved reading position, old posts can reappear. the default is 25 messages per batch. ask for every batch. [4]

## questions

### will the digest appear in a slack channel?

**the routine replies in dusk chat.** read-only access blocks posts through the slack connection. sharing the digest in slack takes a separate job with permission to post. [2]

a new bot starts on **Full access**. for connected apps with no sending rule, emails wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to review each send through a connected app. [3]

### can the bot read other channels or direct messages?

**yes, if the slack account and the bot’s permissions allow it.** naming channels in the prompt guides the job without limiting access. [2]

this routine skips direct messages. looking up unread messages from a particular teammate is a separate action. [4] limit which bots can use slack and which actions they can call. [2]

### what if my laptop is asleep at 5:30 pm?

**local routines need your computer awake and dusk bot open.** dusk bot catches up once if the run is less than 12 hours late. come back at 9 pm and it runs. wait until 9 am the next day and it skips that digest. [1]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: app access and sending](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: sending settings](https://dusk.bot/docs/computer)
4. [composio: slack history, threads and links](https://docs.composio.dev/toolkits/slack), checked 28 december 2026
5. [slack: ai summaries and daily recaps by plan](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack), checked 28 december 2026
6. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
7. [slack: search by channel, thread and date](https://slack.com/help/articles/202528808-Search-in-Slack), checked 28 december 2026

## read next

- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**let a bot acknowledge a slack message with a reaction** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)
- [**how do i create a to-do list in slack?** turn a slack message into a task.](https://dusk.bot/integrations/slack/create-slack-list-item)
- [**queue a slack message for later** choose the time before it is queued.](https://dusk.bot/integrations/slack/schedule-message)
- [**correct the slack message people already have** one existing message, corrected carefully.](https://dusk.bot/integrations/slack/update-a-slack-message)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
