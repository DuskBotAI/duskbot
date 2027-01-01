---
title: "How many tokens does Claude Pro include?"
description: "See what Claude Pro’s five-hour and weekly limits mean, how many tokens fit in a chat by model and where to find your own usage."
url: https://dusk.bot/guides/how-many-tokens-claude-pro
---

# how many tokens do you get with claude pro?

**anthropic doesn’t publish a token quota for claude pro per session, week or month.** [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/how-many-tokens-claude-pro#how-made)

it gives no fixed message count either, so don’t treat 44,000 or 27 million tokens as guaranteed. [2] pro gives you at least five times the free plan’s usage per five-hour session. [2] a separate weekly limit covers all models. [9] see both in **settings** → **usage**. [3]

## how many tokens fit in one claude pro chat?

as of 29 december 2026, the largest chat windows hold 1 million tokens. [1] the **context window** measures how much claude can work with at once in one conversation. [6] claude always keeps some of that space for its reply. [6]

| model | context window in chat |
| --- | --- |
| sonnet 5.6 and 5.5 [1] | 1,000,000 tokens in standard chat. [1] if your account combines chat and cowork, even regular chats get 500,000 tokens. [1] |
| sonnet 5 [1] | 1,000,000 tokens [1] |
| opus 5.6, 5.5 and 5 [1] | 1,000,000 tokens [1] |
| opus 4.8, 4.7 and 4.6 [1] | 500,000 tokens [1] |
| haiku 5.5 [1] | 1,000,000 tokens [1] |
| fable 5.2 and 5.1 [1] [2] | 1,000,000 tokens. [1] requires paid usage credits on pro. [2] |
| fable 5 [1] [2] | 500,000 tokens. [1] requires paid usage credits on pro. [2] |
| other pro chat models [1] | 200,000 tokens, roughly 500 pages of text or more [1] |

## can i work out how many tokens i get every five hours?

**no. the fivefold comparison gives you no starting token count to multiply.** anthropic doesn’t give the same multiplier for weekly usage either. [2]

when you see a token estimate online, look for what went into it. did it count earlier messages every time claude read them again? did it include text that claude could reuse from its cache? cached project material counts less against your allowance. [3]

a million-token context window can still have plenty of room when your session allowance runs out. starting another chat gives you room for a different conversation. your plan usage carries across chats. [6]

## where can i see how much claude pro i have left?

**two bars, no token count.** [3] open **settings** → **usage** and look under **plan usage limits**. [3]

- **current session** shows how much of your five-hour allowance you’ve used and how much time remains. [3]
- **weekly limits** shows your usage across models and your next reset time. [3]

for a task you do regularly, note where both bars sit before you start. look again when you finish. keep the model and effort level the same when comparing runs.

leave claude code idle during the comparison, since it draws from the same allowance. [2] if you use claude duet, its automatic morning brief and check-ins can also move the weekly bar during the comparison. [6]

that gives you a way to budget for another similar task. anthropic gives no conversion from either bar to tokens remaining. [3] see [when claude limits reset](https://dusk.bot/ai-plans/claude-limits) if one is full.

see also: [claude tool-use limit](https://dusk.bot/guides/claude-tool-use-limit)

## what is a token in claude, in words?

**a token can be a whole word, part of a word or a single character.** claude can split an unfamiliar word into several pieces. the language and model matter too. [4]

in 2023, anthropic estimated that 100,000 tokens held about 75,000 words. [5] claude 4.7 and later models turn the same text into roughly 30% more tokens than models before 4.7, depending on the content. [8] anthropic doesn’t say it measured that difference against the 2023 tokenizer. [8]

here’s what those two estimates would mean for a 750-word draft, assuming a model before 4.7 matches the 2023 average and the newer model counts 30% more.

```
model before 4.7: 750 words ≈ 1,000 tokens
same draft at 30% more: 1,000 × 1.30 ≈ 1,300 tokens
```

use that for a sense of scale. a word count alone can’t tell you exactly how much of a chat your document will fill. [4]

## why can two chats of the same length use different amounts?

**the messages you can see leave out some of the work claude does.** [7]

suppose you ask for a delivery date. in one chat, you paste the sentence that gives the date. in another, you attach the original order and several revised schedules, then ask claude to find the latest commitment.

both answers could be a single date. the second request gives claude more to read. web searches, running code and creating files can add more work again. [3]

even with identical files and questions, a higher effort setting uses more tokens. [10] that’s why counting the messages in someone else’s session tells you little about yours.

## does claude read the chat again every time i reply?

**each follow-up brings the conversation so far back to claude.** that includes context you don’t see in the chat window. [7] [3]

here’s the arithmetic for the earlier messages alone. assume that each question and answer together add 1,000 tokens, every turn rereads all earlier exchanges, and nothing gets cached or summarised.

```
second question rereads   1,000 tokens
third question rereads    2,000 tokens
fourth question rereads   3,000 tokens

total reread = 1,000 + 2,000 + 3,000
             = 6,000 tokens
```

the first exchange appears in all three rereads. that’s how a short follow-up can bring a lot of text with it. this sum illustrates repeated reading. anthropic hasn’t published a formula for converting it into pro usage. [2]

with code execution enabled, claude automatically summarises earlier messages as the window fills. [1] long chats that reach this point use more of your allowance. [6]

see also: [claude code token cost](https://dusk.bot/guides/reduce-claude-code-token-usage)

## how do i use fewer tokens without losing the thread?

**keep related questions together. start fresh when the old discussion stops helping or you’re nearing your usage limit in a long chat.** [3] [6]

if you’ve spent a long chat revising a proposal, ask for a short handover before moving on.

```
write a brief for a new chat. keep the agreed wording, decisions, deadlines and open questions. leave out rejected drafts and the discussion that led to each decision. flag anything i still need to confirm.
```

read the brief for missing details, then paste it into a new chat with your next request.

- **for routine edits**, click the model name beside the send button, choose **effort** and select **low** or **medium**. [10]
- **for work based on a document**, switch off connected apps you don’t need. tell claude to skip web searches if the document has everything it needs. [6]
- **for a file you use repeatedly**, remove anything you can’t share with anthropic first. model training on pro is opt-out. [2] add the file to a project so cached portions count less on later requests. after a long break, the cache can expire and the first request counts that material in full again. [3]

## how much do extra claude tokens cost?

**if you enable [usage credits](https://dusk.bot/guides/claude-usage-credits), work beyond your included pro limits costs extra at standard api rates.** [2]

look up the model you’re using in [claude api token prices](https://dusk.bot/guides/claude-api-pricing). input and output have separate rates, so a long document with a short answer costs differently from a short prompt that produces a long report. [2]

building an app with the claude console? pro doesn’t include that api usage. you need separate console access and billing. [9]

## questions

### can i count the tokens in a prompt before sending it to claude?

yes. token counting on the claude api costs nothing per request, but rate limits apply. [8] you need api access, for example through the claude console, which pro doesn’t include. [8] [9] counting your prompt alone won’t match what a pro chat uses because the app adds context you can’t see. [7]

the token counting endpoint estimates input tokens for the model you choose. it can count text, images and pdfs, though some tools and file sources aren’t supported. the final request can differ slightly from the estimate. [8]

### does claude lose my old messages when it summarises a chat?

no. claude keeps the full conversation available for reference after it summarises earlier messages. [1] if the exact wording matters, point it back to the original message.

### does claude code have the same context window as claude chat?

it depends on the model. for example, opus 4.8 has a 500,000-token window in chat and a 1 million-token window in claude code. [1] both draw from your pro usage allowance. [2]

### can my weekly usage go up while i’m away from claude?

yes. for example, if you use claude duet, its automatic morning brief and check-ins count towards your weekly allowance only. [6] duet availability depends on your billing country. [2]

## sources

1. [anthropic on context windows by model in chat, claude code and cowork](https://support.claude.com/en/articles/8606394-how-large-is-the-context-window-on-paid-claude-plans), checked 29 december 2026
2. [anthropic on claude plans, model access and api pricing](https://claude.com/pricing), checked 29 december 2026
3. [anthropic on reading the usage dashboard and making an allowance last](https://support.claude.com/en/articles/9797557-usage-limit-best-practices), checked 29 december 2026
4. [anthropic’s glossary on tokens and how claude splits words](https://platform.claude.com/docs/en/about-claude/glossary), checked 29 december 2026
5. [anthropic’s 2023 estimate of words in 100,000 tokens](https://www.anthropic.com/news/100k-context-windows), checked 29 december 2026
6. [anthropic on the difference between usage and conversation length](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 29 december 2026
7. [claude academy on how earlier messages return with each request](https://academy.claude.com/tutorials/parametric-memory-and-context), checked 29 december 2026
8. [anthropic on estimating input tokens for a specific model](https://platform.claude.com/docs/en/build-with-claude/token-counting), checked 29 december 2026
9. [claude help: pro plan](https://support.claude.com/en/articles/8325606-what-is-the-pro-plan), checked 29 december 2026
10. [claude help: model and effort settings](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings), checked 29 december 2026

## read next

- [**what do you get on the claude free plan?** the clock starts with your first message.](https://dusk.bot/guides/claude-free-plan)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)
- [**claude pro vs max: which plan should you pay for?** what did you spend after pro ran out?](https://dusk.bot/ai-plans/claude-pro-vs-max)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
