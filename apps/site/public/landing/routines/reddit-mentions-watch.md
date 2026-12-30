---
title: "Watch Reddit for product mentions in the communities you read"
description: "Look for a product name in posts and recent comments from selected subreddits. Get the thread, the matching words and enough context to decide if it matters."
url: https://dusk.bot/routines/reddit-mentions-watch
---

# find a product mention buried in a reddit comment

**the question about your product might sit halfway down a thread with an unrelated title.** give your bot a product name and a short list of subreddits.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/routines/reddit-mentions-watch#how-made)

it searches for posts and reads recent comments separately. matching words come back to your dusk chat with a link to the conversation.

## the message

paste this into a chat with your bot

```
at 9 am daily, look for mentions from the previous 24 hours on reddit. look in r/paperbinders and r/bookrepair for "linen tally" or its aliases "linentally" and "linen-tally". search for matching posts in each subreddit. separately read its recent comments back to the cutoff.

return matching posts or comments here with the post or comment permalink, the matching phrase and what the writer wanted to know or share. group hits from the same thread. skip unrelated uses of the name. count the same item only once.

never reply, vote or message anyone. stay quiet if you finish every subreddit and find no matches. if a feed ends before you reach the cutoff, name the gap.
```

**when**

every morning at 9, covering the previous 24 hours

**needs**

reddit read only for post search, recent subreddit comments and thread context [3]. use your own subreddit list, product name and aliases.

see also: [reddit outages, day by day](https://dusk.bot/status/reddit)

## what comes back

an example, not a real run

```
r/paperbinders · comment by ruthmorris in “tracking short rolls”
question: can linen tally keep two partly used rolls under the same colour?
matched words: “linen tally” in the reply about inventory software. the post itself asks about shelving.
comment: /r/paperbinders/comments/1abc123/tracking_short_rolls/m2abc34/
```

## make it yours

- **add the spelling people actually use.** include an old product name if customers still call it that.
- **disambiguate a common word.** require a nearby term such as “app” or “inventory” when the name also describes an object.
- **choose what earns your attention.** ask for questions only if release announcements crowd out people seeking help.

## when it goes wrong

- **post search misses a reply.** keep the separate recent-comment read. the search action returns posts even when a query looks like a comment search. [3]
- **a joke sounds like a complaint.** read the parent and the surrounding replies before deciding what the writer meant.

## draw the boundary around the communities you can read

**a quiet morning covers only the places you named.** start with the communities where you already hear product questions. keep the subreddit and thread link together so you can read the surrounding conversation.

if you need an immediate alert for every mention across reddit, a daily look through selected communities is the wrong fit.

see also: [reddit](https://dusk.bot/integrations/reddit), [market research](https://dusk.bot/use-cases/market-research)

## questions

### does a second comment count as another mention?

**keep both under one thread.** two people can raise different questions there. include the matching comment for each question.

### can i follow a phrase without following an account?

**yes.** give the bot the phrase and the communities to read. it can look for the words without building a list of people.

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [composio: reddit actions](https://docs.composio.dev/toolkits/reddit), checked 20 november 2026

## read next

- [**how can ai triage a customer support inbox in zendesk?** see which reply is due first.](https://dusk.bot/use-cases/customer-support-inbox)
- [**an x assistant that brings the conversation to you** read the conversation before you post.](https://dusk.bot/integrations/twitter)
- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**what are the best notebooklm alternatives?** keep your files local and still get citations.](https://dusk.bot/alternatives/notebooklm)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
