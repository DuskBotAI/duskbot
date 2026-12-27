---
title: "Reddit bot for finding mentions worth a human reply"
description: "Find product mentions in Reddit posts, read questions in context, and compare a draft with subreddit rules before you decide to join the conversation."
url: https://dusk.bot/integrations/reddit
---

# a reddit bot that reads the thread before you reply

**the title mentions your product. the replies may already have solved the problem.**

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/reddit#how-made)

a reddit bot can search for posts, open the discussion and bring the unanswered question to your dusk chat. ask it to read the community rules before drafting a response. you decide whether joining that thread helps.

## what a bot can do in Reddit

**start with what someone actually asked.** search returns posts. opening one gives the bot its discussion. finding a brand mention is a reason to read the thread, especially when the same word also names something else.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search across subreddits | read | find recent posts that use the product name |
| Retrieve posts from subreddit | read | browse recent submissions from a particular subreddit |
| Retrieve Comments for a Post | read | read the original question and the visible replies together |
| Expand More Comments | change | retrieve additional replies under a collapsed branch when allowed |
| Get subreddit rules | read | read rules about links or promotion before preparing a draft |
| List subreddit post flairs | read | look up post flairs available to the connected account |
| Post a comment | send: emails wait for your yes, the rest can go out alone | publish the reviewed text as a reply to the chosen post or comment |

composio, the connection service behind dusk bot's apps, lists **50 Reddit actions** (version 20261116_00, read 20 november 2026 [4]). dusk bot treats 37 as reads, 5 as sends and 8 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like post a comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

## connect Reddit

1. open **Connected apps** in the sidebar.
2. pick Reddit and sign in on Reddit's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Reddit.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give the bot your product's spelling and the communities you follow.** include a phrase that rules out a common false match. choose search, post listings, rules and comment reads for a research bot. it can leave every suggested response in your dusk chat.

## routines to copy

**ask for a thread link beside each finding.** you should be able to open the conversation and see why the bot picked it. give it the relevant subreddit names and any draft you want reviewed.

### mentions that need help

```
every weekday at 9, search recent reddit posts for my product name. read the visible replies on matching threads. bring me links to questions about using the product that still lack an answer. flag partial threads. skip name collisions and don't post.
```

weekdays at 09:00 · support questions with the discussion attached

### questions behind a feature request

```
every friday at noon, read this week's posts in <subreddit> about exports. look for the format people needed and the job they were doing. group similar requests here with links. keep a one-off request separate from a repeated one.
```

fridays at 12:00 · a short research note with evidence for each grouping

### would this community accept the draft

```
each thursday at 2, compare this draft with the written rules for <subreddit>: <paste the community post draft here>. quote any rule that affects the draft. list available post flairs that fit. if you see no draft, skip the run. leave publishing to me.
```

thursdays at 14:00 · rules and flair choices for the person writing the post

see also: [reddit mentions watch](https://dusk.bot/routines/reddit-mentions-watch)

## what it asks you first

**a draft in dusk chat stays there until you choose to publish.** posting a reddit comment or sending a private message counts as a send. read the destination and text before approving.

a new bot starts on **Full access**, where comments and private messages can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

## what it cannot do

- **find every mention inside comments through post search.** search omits non-post matches. read comments on a known thread when that's where the discussion happened.
- **expand every reply with read-only access.** dusk treats the comment expansion action as a change. report the gap if the initial thread contains more replies.
- **promise that a posted reply stays visible.** a locked thread can reject a comment. moderation filters can hide it even after a successful submission.

## when to leave a thread alone

**skip the bot if the goal is to drop the same pitch everywhere.** a support answer should address the question the author asked. if another reader already gave the fix, the most useful result may be a link for your help docs and no reply.

## what it looks like

an example from a product team's morning review.

before

```
ramona finds a post about exporting a parts list. the title mentions her tool. a reader already explained the pdf option.
```

after the bot

```
answered: how to export a pdf.
still open: can the machinist get editable rows? read the follow-up before drafting a reply.
```

an illustration with made-up names and numbers.

see also: [slack](https://dusk.bot/integrations/slack)

## questions

### can a reddit ai assistant look for my brand in real time?

**the mentions routine searches on a schedule.** its results cover posts returned for your query. choose a time window that includes the interval since the last run.

### why is the flair list empty?

**the connected account may lack access to set a flair.** an empty list doesn't settle whether the community requires one. read the rules before preparing the post.

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending permissions](https://dusk.bot/docs/computer)
4. [composio, Reddit toolkit (catalog version 20261116_00)](https://docs.composio.dev/toolkits/reddit), checked 20 november 2026

## read next

- [**give the next support shift a ticket handoff** pick up where the last shift left off.](https://dusk.bot/use-cases/customer-support-inbox)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**an ai market research bot that shows its sources** get the brief. follow the evidence back.](https://dusk.bot/use-cases/market-research)
- [**an x assistant that brings the conversation to you** read the conversation before you post.](https://dusk.bot/integrations/twitter)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
