---
title: "Claude Code for email: find the mail you need again"
description: "Use Claude Code in dusk bot to sort one slice of Gmail and make label changes you approved, with trash left out of the job."
url: https://dusk.bot/guides/claude-code-for-email
---

# claude code for email: clean up one slice first

**find that old contract without spending lunch in gmail search.** a claude code bot in dusk can read one sender's mail and propose labels. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/guides/claude-code-for-email#how-made)

start read only, open the full threads and choose what belongs together. then allow the label changes you want. leave deletion out; ongoing inbox triage is a separate job.

## pick a cleanup you can finish over coffee

**pick the sender whose mail you keep hunting for.** add a date range and decide what you are collecting.

- old reference mail
- threads from a finished project
- newsletters you no longer read

ask for candidate threads and a reason for each. leave deletion out. unclear mail should stay uncertain. use [email triage](https://dusk.bot/use-cases/email-triage) for ongoing sorting and reply drafts.

see also: [create email draft in gmail](https://dusk.bot/integrations/gmail/create-email-draft)

![A dusk bot chat where a bot called Echo sums up five new emails, says two need a reply, and lists all five in a table by priority, sender and subject.](https://dusk.bot/art/shots/inbox.webp?v=036f12df)

a bot's morning inbox summary, in the app. the shop and its orders are demo data.

## give the bot reading access

**get the first shortlist while your mail stays untouched.** choose claude code for a dusk bot. connect gmail under **connected apps** and allow that bot to read only. [1] [3]

you sign in on google's page. composio holds the connection; dusk stores no gmail sign-in credentials. [1]

label separate inboxes and name the one you mean. dusk supports up to five usable accounts per app. an empty search might mean the wrong mailbox. [1]

your claude sign-in runs on anthropic's terms, not ours. read them (checked 12 november 2026) before you put it on a schedule. [6]

## read the conversation before choosing the label

**an old subject can hide a reply you still owe.** have the bot fetch the whole thread before proposing a label. [2]

ask for the sender, the reason it matches your date range and the proposed label. open the messages before saying yes.

the [gmail guide](https://dusk.bot/integrations/gmail) lists the search actions. keep the candidate list short enough to read in full.

see also: [reply to email thread in gmail](https://dusk.bot/integrations/gmail/reply-to-email-thread)

## allow one visible change

**file the messages you chose under the label you agreed.** allow only the actions the job needs. [1] [2]

**modify email labels** happens to count as a send in dusk, so it waits for **Allow**. the thread and batch versions don't wait. leave those two out. a daily sending amount also permits changes without asking. [2] [4]

for this step, allow **modify email labels** and **create label**. leave deletion and outgoing email out. the thread action is **modify thread labels**; the batch action is **batch modify gmail messages**.

## find the contract under its new label

**open the new label and find the mail you meant to keep.** ask what changed and what the bot could not finish. compare the report with gmail, including messages outside your chosen sender and date range.

if the grouping is wrong, fix the criteria before widening the job. keep bulk deletion out.

an email waits for your yes before it goes, unless you set a daily amount. adding a label to a single email counts as a send too, so on **Ask every time** each one waits for a tap. [1] [4]

## know when a label job becomes an account-settings job

**labels get you organised; filters need extra permissions.** so do vacation replies, imap, pop, forwarding, send-as and delegates. the standard gmail connection cannot use those settings. [1]

your own composio project can add them. on dusk cloud, ask support. the bot should tell you about the limit rather than retrying.

a label won't change gmail settings or explain why you kept a message. tell the bot that context. for microsoft mail, start with [outlook's actions](https://dusk.bot/integrations/outlook).

## finish once before making it repeat

**finish the backlog, then stop.** a cleanup is usually a one-off. schedule a separate review only if new work keeps arriving. name the source, time, result and quiet rule. [5]

local dusk routines need an awake computer and open app. dusk cloud keeps them running.

if choosing the bot is unfamiliar, start with the [non-developer guide](https://dusk.bot/guides/claude-code-for-non-developers). the win is finding that contract in five seconds next month.

## try it in 2 minutes

1. connect gmail to the bot with read only
2. choose one sender and date range
3. ask for five candidate threads and reasons
4. open those threads before permitting labels

## mistakes people make

**judging a thread by its old subject**

read the conversation before calling it finished.

**giving every gmail action to a label helper**

allow only the specific label actions you reviewed.

## questions

### can i use claude code to clean up my gmail inbox?

**yes, connect gmail and start with one sender.** use read only for the shortlist. open the full threads, then choose the label changes to allow. [1] [2] [3]

### will it ask before changing labels?

**the action matters.** single-message label changes follow sending approval. thread and batch label changes do not. leave those out of the allowed list. [2] [4]

### can it set up filters instead?

**filters need extra google permissions.** the catalog includes a filter action, but the standard connection cannot use it. [1] [2]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026
3. [dusk bot docs: ai setup](https://dusk.bot/docs/getting-started)
4. [dusk bot docs: approval settings](https://dusk.bot/docs/computer)
5. [dusk bot docs: routines](https://dusk.bot/docs/routines)
6. [anthropic: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 12 november 2026

## read next

- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**permanently delete one gmail conversation with ai** permanent means every message in it.](https://dusk.bot/integrations/gmail/delete-thread)
- [**find gmail messages from a half-remembered detail** the message behind the detail you remember.](https://dusk.bot/integrations/gmail/fetch-emails)
- [**get the gmail attachment you actually need** the file from the email you meant.](https://dusk.bot/integrations/gmail/get-gmail-attachment)
- [**find the gmail drafts you have left unfinished** unfinished mail, gathered for review.](https://dusk.bot/integrations/gmail/list-drafts)
- [**clear one gmail message without deleting it forever** clear the message, keep recovery possible.](https://dusk.bot/integrations/gmail/move-to-trash)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
