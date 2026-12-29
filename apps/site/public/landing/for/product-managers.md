---
title: "AI for product managers, from feedback to release notes"
description: "Trace Slack requests to Jira or Linear, catch a missing decision before standup and write release notes that distinguish a pilot from a full rollout."
url: https://dusk.bot/for/product-managers
---

# how can product managers use ai to decide what to ship?

ask your ai assistant to group feedback by the problem customers describe and link each request to a ticket.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/for/product-managers#how-made)

before announcing a release, ask who can use it today and which note confirms that. dusk bot, a desktop app for running ai bots, can read slack alongside jira or linear on a schedule. [1] [2] the work license costs $12 monthly on your computer. your ai provider bills separately. [3]

## what can ai take off a product manager’s plate?

| when | what a bot does |
| --- | --- |
| before standup | find the open question behind a stalled ticket. name the person who asked and the decision they need. |
| after a customer call | match the problem in the call notes to a ticket. keep the customer’s proposed fix beside it. |
| before planning | flag tickets where nobody has said how to tell whether the fix worked. leave estimates to the team. |
| before a release | pull out the audience, platform and date from the rollout note. leave anything missing as a question. |
| after the release | look for reports that the feature is missing. include the replies in the [slack digest](https://dusk.bot/routines/slack-channel-digest). |

## the routines

### which decision is holding up standup?

```
every weekday at 8:45 am, read open issues and their comments in the linear project i named. find the decisions people need me to make. for each, link the issue, name who asked and quote the question. read later comments before you call it unanswered.

keep blocked work separate from work without a recent update. list missing acceptance criteria under planning. tell me if you couldn't read a comment. post the brief here. leave the issues, owners, priorities and estimates alone.
```

pick one project in [linear](https://dusk.bot/integrations/linear). you can use [jira](https://dusk.bot/integrations/jira) instead. both composio connections can read issues and comments. [4] [5]

### how many customers asked for the same thing?

```
every tuesday at 2 pm, read the past week’s posts in my slack feedback channel and the replies in each thread. for each problem, show the original requests beside any suggested fixes. group reposts under the original. count distinct customer accounts only when the notes identify them. list unattributed reports separately.

search the jira project i named. put the issue key next to the supporting message and explain the match. flag uncertain matches. suggest a question for the next customer call. draft here only. don't create or update tickets.
```

for [slack](https://dusk.bot/integrations/slack), allow both **Fetch conversation history** and **Retrieve conversation replies**. [6] a correction may sit in the replies.

### what can we put in the release notes?

```
every friday at noon, read this week's issues and comments under the release label i gave you. compare them with the rollout notes and replies in the slack channel i named. show the latest date and source link for each claim. flag conflicts, holds and rollbacks.

draft a sentence here for each change with a confirmed audience and platform. keep unfinished items and unknown rollout dates in a separate list of questions. if you only have a closed issue, ask who can confirm availability. don't publish, post or edit anything.
```

try a release where your team paused the rollout. the pause should appear above any draft announcement.

see also: [bug triage](https://dusk.bot/use-cases/bug-triage), [github issue triage](https://dusk.bot/routines/github-issue-triage)

## how do i tell a feature request from the problem behind it?

**ask what the customer was trying to finish when they got stuck.** someone asking for a csv export might need to reconcile invoices or share a list with a warehouse. those jobs call for different follow-up questions.

| feedback | what to find in the ticket | what to ask next |
| --- | --- | --- |
| finance needs a csv | fields missing from the current report | which column do you add by hand? |
| the warehouse needs a csv | the file format the warehouse accepts | what happens when you import the current file? |
| support forwarded the finance request | the original account and conversation | is this a new case or the same request? |

count affected accounts separately from messages. a mention in standup and a repost in slack can both trace back to the same person. weigh the cost of the problem alongside reliability, accessibility and commitments you've already made.

## what if the ticket says done but the customer still can’t use it?

**look for the latest rollout decision and who it covers.** keep the ticket as evidence of engineering work. look in the release channel for a pilot, a platform restriction or a later pause.

if a ticket and a later message disagree, keep both dates and links. ask the release owner to settle the conflict. a later message may describe a different group.

**which changes belong in the customer update?**

**draft for that audience**

- rollout confirmed
- platform and audience named

**ask the release owner**

- closed ticket only
- two dates for the same group

**hold the announcement**

- rollout paused
- change rolled back

## how do i try this without giving a bot permission to post?

**use your own composio account and set each connection to read only.** in dusk bot, choose **Connect apps**. link the tracker your team uses. add slack if the decision lives there. give this bot access to those connections. [1]

name the project and channel in chat. paste a routine and look at the schedule card. choose **Run now** in the bot’s side panel and compare the brief with a discussion you remember. [2]

if you later allow writes, choose **Ask for approval** to review edits. changing a ticket’s status can happen without a sending prompt. [7]

for sends through these connections with no sending rule, here’s the default. a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [1]

these rules don't cover a token you paste for jira or linear, or a bot clicking a button on a website. keep those routes out of this setup.

## how would you write the release note for a pilot?

**name the people who can use the feature now.** keep the wider release date out of the announcement until someone confirms it.

what olivia found

```
monday · export ticket closed
tuesday · rollout note confirms csv export for pilot shops on desktop
wednesday · support asks when mobile will follow
```

draft for pilot shops

```
you can now export a csv on desktop.

questions for the release owner before a wider announcement
when will other shops get access?
is there a date for mobile?
```

an illustration with made-up names and numbers.

## mistakes people make

**calling quiet work blocked**

find the question the team needs answered. if nobody raised a blocker, ask for an update.

**using a repeated request as a vote**

trace each mention to the original conversation. count a new account only when you can identify it.

## questions

### do i need both jira and linear?

no. use the tracker where your team records its decisions. jira alone can supply the issues and comments for the standup brief. [5] if you skip slack, ask for the release note in a ticket comment.

### can a read-only bot update a ticket while it summarizes the discussion?

a read-only composio connection blocks changes through that connection. ask for proposed edits in chat. review them yourself before changing the roadmap. [1]

### what does a scheduled feedback review cost?

as of 30 december 2026, a dusk bot work license for one person costs $12 monthly. your computer needs to be awake with the app open. if you want the brief with your laptop closed, dusk cloud pro includes the license for $50 monthly. ai usage is separate. [2] [3]

## sources

1. [dusk bot docs: connected apps and permissions](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
4. [composio: linear actions](https://docs.composio.dev/toolkits/linear), checked 30 december 2026
5. [composio: jira actions](https://docs.composio.dev/toolkits/jira), checked 30 december 2026
6. [composio: slack actions](https://docs.composio.dev/toolkits/slack), checked 30 december 2026
7. [dusk bot docs: permissions and sends](https://dusk.bot/docs/computer)

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**how do i use claude with github?** the review came before the fix.](https://dusk.bot/integrations/github)
- [**can i text claude code from telegram, discord or slack?** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**how do i get ai to react to a slack message?** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
