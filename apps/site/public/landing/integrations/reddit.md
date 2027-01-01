---
title: "What can dusk bot do on Reddit? Setup and posting limits"
description: "Find unanswered questions in Reddit posts and comments. Set up dusk bot to draft replies in chat and see when Reddit requires written approval."
url: https://dusk.bot/integrations/reddit
---

# how do i set up a reddit bot to find unanswered questions?

with read-only access to reddit, dusk bot can find unanswered questions and draft replies in chat.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/reddit#how-made)

on your computer, personal use costs $0 and a work license costs $12 a month. [4] get reddit's approval first, in writing for commercial use. [5] with posting enabled, a new bot can publish up to 25 replies a day without asking. [3]

## what a bot can do in Reddit

**sorting by `comments` ranks reddit posts by reply count.** it doesn't search the replies. to catch a product name that appears only in a comment, ask dusk bot to read recent comments in each subreddit separately. [8]

the table and setup below assume you've set **Sending on your behalf** to **Ask every time**. new bots start on **Full access**. [3]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search across subreddits | read | find posts that mention your product, newest first |
| List subreddit comments | read | look for the same name in recent comments across a subreddit |
| Retrieve posts from subreddit | read | browse new posts in one community even if the author never names the product |
| Retrieve Comments for a Post | read | see what the author asked and which fixes readers already suggested |
| Expand More Comments | change | request collapsed replies in batches of up to 20 comment ids |
| Get subreddit rules | read | look for limits on links or promotion before drafting |
| List subreddit post flairs | read | see which labels your account can put on a post |
| Post a comment | send: emails wait for your yes, the rest can go out alone | publish a reply to the original post or to a specific comment |

composio, the connection service behind dusk bot's apps, lists **50 Reddit actions** (version 20261116_00, read 20 november 2026 [8]). dusk bot treats 37 as reads, 5 as sends and 8 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like post a comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [reddit outages, day by day](https://dusk.bot/status/reddit)

## connect Reddit

1. open **Connected apps** in the sidebar.
2. pick Reddit and sign in on Reddit's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Reddit.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**choose read only for all three routines.** open **Connect apps** in dusk bot, a desktop app for running ai bots. link your own composio account once, then sign in on reddit. [1]

give the bot the product's exact spelling and the subreddits to read. if the name has another meaning, include a phrase that rules out false matches. try a thread you know first. ask which question the replies left open.

## routines to copy

send a message below to your bot. the schedule card shows the next runs. to try it now, open the routine in the bot's side panel and choose **Run now**. [2]

### which questions still need a reply?

```
every weekday at 9, search reddit posts for my product name. separately, look for it in recent comments in each subreddit i named. cover the time since the last successful run, including weekends. start with the past week on the first run. skip unrelated uses of the name.

open each matching thread. if any replies are missing, list the thread separately as incomplete. otherwise, link me to questions that still need help and say what the replies missed. don't post or message anyone.
```

weekdays at 09:00 · links to open questions and a separate list of incomplete threads

### which export formats keep coming up?

```
every friday at noon, read this week's posts about exports in the subreddit i named. group requests by the job people want to do. for each job, list the formats they asked for and link the threads. separate requests that came up once from those in several threads. leave the notes here.
```

fridays at 12:00 · a list of recurring requests with the original discussions

### does my draft fit the subreddit rules?

```
every thursday at 2 pm, look for a new reddit draft in this chat. if there's none, skip this run. compare the draft with the rules of the subreddit i named. for each line you'd change, quote the rule that applies. list any post flairs available to me that fit. leave publishing to me.
```

thursdays at 14:00 · suggested edits with the rule behind each one

see also: [slack](https://dusk.bot/integrations/slack)

## what it asks you first

a new bot starts on **Full access**. without a sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day in total. [3]

set **Sending on your behalf** to **Ask every time** to see each one first. read the text and make sure the reply goes to the right comment. this setting covers connected apps. it doesn't stop a bot from clicking a post button on a website. [3]

private messages count as sends too. reddit requires the recipient's consent before an app contacts them privately. [5]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the lower setting, ask every time, makes each reply through the reddit connection wait for your approval.

## what it cannot do

- **find every mention across reddit.** the [reddit mentions routine](https://dusk.bot/routines/reddit-mentions-watch) reads recent comments only in the communities you name.
- **expand collapsed replies with read-only access.** dusk bot counts that action as a change. to load those replies, add **Expand More Comments** to the bot's list of allowed actions. you can leave posting off. [1] [8]
- **guarantee a reply stays visible.** a locked thread can reject it. moderation filters can hide a comment even after reddit accepts it. [8]

## do i need a bot to search reddit?

**no. for a single lookup, use reddit search.** try `title:"dusk bot"` to find posts with that phrase in the title. to find a reply in a thread you already have open, use the search bar below the comment box on desktop. [6]

use dusk bot when you want to review questions on a schedule. if a reader already gave the fix, save the link for your help docs and skip the reply.

## does reddit allow bots?

**yes, if reddit approves the job your external bot will do.** a dusk bot work license covers the app. for commercial use of reddit data, you also need reddit's written approval, even if the bot only reads. [4] [5]

if you're building an app on reddit, start with **devvit**, reddit's developer platform. reddit prohibits automated spam, including posting the same pitch across subreddits. [5]

## how can i tell if a thread still needs a reply?

look at the author's last question. it can be different from the one in the title.

the thread

```
ramona asks how to export a parts list.
a reader explains how to save a pdf.
ramona adds that the machinist needs to edit the quantities.
```

what still needs a reply

```
can ramona export the list as editable rows?
reply to her follow-up if you know how. she already has the pdf instructions.
```

an illustration with made-up names and numbers.

see also: [customer support inbox](https://dusk.bot/use-cases/customer-support-inbox)

## questions

### can dusk bot alert me to reddit mentions in real time?

**no.** the routine looks on a schedule. cover the time since the last successful run. a monday search limited to the past 24 hours misses saturday's posts. [2]

### why did my reddit search stop at five posts?

**the reddit search action in dusk bot returns five posts by default.** ask for up to 100 per request. for more, ask the bot to read the next pages and skip posts it has already seen. [8]

### which bot should i use to reply with my subreddit rules?

**use reddit's automoderator if you moderate the community.** it can reply to new posts that match a rule with a link to your guidelines. it won't go back through old posts. [7]

### why is the post flair list empty?

**your reddit account may lack permission to set flair.** the subreddit can still require it. read the community rules before posting. [8]

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending permissions](https://dusk.bot/docs/computer)
4. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
5. [reddit responsible builder policy](https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy), checked 28 december 2026
6. [reddit help on search filters and comment search](https://support.reddithelp.com/hc/en-us/articles/19696541895316-Available-search-features), checked 28 december 2026
7. [reddit help on automoderator](https://support.reddithelp.com/hc/en-us/articles/15484574206484-Automoderator), checked 28 december 2026
8. [composio, Reddit toolkit (catalog version 20261116_00)](https://docs.composio.dev/toolkits/reddit), checked 20 november 2026

## read next

- [**what are the best notebooklm alternatives?** keep your files local and still get citations.](https://dusk.bot/alternatives/notebooklm)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**what's the best ai tool for students?** pick a tool for the work due this week.](https://dusk.bot/guides/best-ai-for-students)
- [**how accurate is chatgpt?** one wrong date can spoil a good answer.](https://dusk.bot/guides/how-accurate-is-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
