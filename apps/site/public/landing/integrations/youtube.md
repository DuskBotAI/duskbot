---
title: "Can a free YouTube comment bot draft replies without posting?"
description: "Find unanswered questions with a YouTube comment bot that’s free for personal use on your computer. Draft replies in chat and choose when to post."
url: https://dusk.bot/integrations/youtube
---

# can i use a youtube comment bot for free?

**with youtube set to read only, dusk bot can group viewer questions and draft replies in chat without posting.**

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/youtube#how-made)

the desktop app is free for personal use on your computer. a work license costs $12 a month. [4] if you enable replies, a new bot on **Full access** can send up to 25 messages, comments and posts a day without asking.

## what a bot can do in YouTube

**youtube sends the bot up to 5 replies with each comment thread.** [6] your answer could be the sixth.

before drafting a reply, ask the bot to compare the number of replies it sees with youtube’s total. if the counts differ, have it fetch the rest with **List Comments**.

the table and setup steps assume you’ve set **Sending on your behalf** to **Ask every time**. [3] turn it on before you allow replies.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List Comment Threads | read | read 20 threads per page by default, newest first. ask for more pages to include older questions. [7] |
| List Comments | read | fetch replies using the original comment’s id. |
| Insert Comment Reply | send: emails wait for your yes, the rest can go out alone | post a reply under the viewer’s comment. **Ask every time** holds it for your approval. |
| List channel videos | read | give the bot your channel handle to find your uploads. |
| Video Details Batch | read | read several titles and descriptions together to find outdated links. |
| List Playlist Items | read | compare the videos in a playlist with your lesson plan. |
| List captions | read | find the track id for the language you want. |
| Download YouTube caption track | change | get the text of an accessible caption track on a video you own. |
| Update video | change | replace an old link in the description. leave tags out of the request to keep them. an empty list removes them all. |

composio, the connection service behind dusk bot's apps, lists **68 YouTube actions** (version 20261101_00, read 12 november 2026 [12]). dusk bot treats 31 as reads, 6 as sends and 31 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like post comment on video.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

## connect YouTube

1. open **Connected apps** in the sidebar.
2. pick YouTube and sign in on YouTube's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your YouTube.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**choose read only for drafts.** [1] in **Connect apps**, link your own composio account and sign in to youtube. pick claude, chatgpt or a model that comes with dusk bot. [5]

paste a video link from your channel into chat with this request.

```
read the questions under this video. fetch any replies missing from the thread preview. skip questions my channel has answered. if a thread is incomplete, flag it for me. otherwise, show the original question and a draft reply here. don’t post or moderate anything.
```

see also: [x (twitter)](https://dusk.bot/integrations/twitter), [claude connectors](https://dusk.bot/guides/claude-connectors)

## routines to copy

**all three routines work with read-only access.** put the links and notes in the bot’s project folder. send the message, then open the routine in the bot’s side panel. choose **Run now** to see the result in chat. [2]

### what should i cover in the next video?

```
every tuesday at 10 am, read the last 7 days of youtube comments on the beginner videos in my youtube-review file. group repeated questions by topic. show the video link and the viewer’s words for each one. read the replies and flag questions my channel already answered. put the list here. don’t reply or moderate.
```

tuesdays at 10:00 · recurring questions with the original comments

### which lessons are hard to find?

```
at noon on the first friday of each month, open the youtube playlist linked in my lesson plan. compare each topic in the plan with the video titles. if no title mentions a topic, show me the closest match here so i can watch it before recording a replacement. leave the playlist alone.
```

first friday monthly at 12:00 · topics to look for inside the lessons

### which descriptions still point to the old files?

```
every thursday at 3 pm, read the youtube descriptions for the videos in my description-review file. compare the contact address and resource links with the current ones in that file. for each mismatch, show the video, the old line and its replacement here. if everything matches, stay quiet. don’t edit any videos.
```

thursdays at 15:00 · old and proposed wording side by side

## what it asks you first

a new bot starts on **Full access**. emails through connected apps still wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

**to reply without starting new threads**, allow **Insert Comment Reply** alongside **List Comment Threads** and **List Comments**. leave **Post Comment on Video** off. these rules cover connected apps only. they won’t stop a bot from clicking a post button on a website.

read only also blocks moderation, playlist changes and edits to video details. if you allow any of those actions, choose **Ask for approval** to review each change. [3]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

choose Ask every time for youtube replies and Ask for approval for changes to video descriptions.

## what it cannot do

- **the bot can’t diagnose a broken link from a complaint alone.** open the link while signed out. you might see a request for access instead of a missing file.
- **titles alone can’t tell you which lessons to record.** a video may cover a topic without naming it. watch the closest match first.
- **local routines pause when your computer sleeps or you close dusk bot.** a routine you missed by less than 12 hours runs once when you return. dusk bot skips older runs. dusk cloud wakes up for scheduled runs. [2]

## do i need a bot to find unanswered youtube comments?

**no. for a quick search, use youtube studio.** on your computer, open **Community** and select **Published**. filter by questions and response status. [8]

open the three-dot menu on a published comment and choose **Find similar comments**. youtube looks back 90 days for similar comments. to find older ones, search by keyword. [8]

use dusk bot if you want a weekly list across videos. for [market research](https://dusk.bot/use-cases/market-research), keep each viewer’s wording beside the topic so you can tell a request from a complaint.

## can claude summarise any youtube video from a link?

**no. claude needs caption text to summarise what the speaker said.** a link alone isn’t enough. this youtube connection can only download accessible tracks on videos your account owns.

1. ask the bot to list caption tracks for the video.
2. allow **Download YouTube caption track** separately. dusk bot counts this download as a change, so read only blocks it.
3. ask it to download the text using the caption track id. the video id won’t work.

if the download fails, skip the summary. you can still review titles, descriptions and comments. if you use captions for a [newsletter](https://dusk.bot/use-cases/newsletter), keep the speaker’s words separate from your commentary.

## questions

### do i need a paid ai plan to use a youtube comment bot?

**no. the dusk bot desktop app comes with free models.** if you use your own ai plan, your provider bills you separately. [5] the youtube connection needs your own composio account. its free plan includes 10,000 tool calls a month. [9] reading a page of threads and fetching more replies use separate calls.

### can a youtube bot reply to comments for me?

**yes, if you allow the reply action.** set **Sending on your behalf** to **Ask every time** to review each reply through the youtube connection. [3] avoid posting the same promotion across videos. youtube treats repetitive comments meant to drive traffic as spam. [10]

### can it edit videos?

**the youtube connection can edit titles, descriptions and tags. it can’t cut footage.** to trim a video under 6 hours long, open **Content** in youtube studio on a computer. select the video, then **Editor** and **Trim & cut**. you keep the same link, views and comments. [11]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: approval and sending](https://dusk.bot/docs/computer)
4. [dusk bot personal use and work licenses](https://dusk.bot/docs/account-and-billing)
5. [dusk bot models and ai costs](https://dusk.bot/docs/faq)
6. [youtube data api, reply counts and missing replies](https://developers.google.com/youtube/data/reference/rest/v3/commentThreads), checked 28 december 2026
7. [youtube data api, comment order and page size](https://developers.google.com/youtube/data/reference/rest/v3/commentThreads/list), checked 28 december 2026
8. [youtube help, finding and answering comments in studio](https://support.google.com/youtube/answer/9482367?co=GENIE.Platform%3DDesktop&hl=en), checked 28 december 2026
9. [composio free plan and monthly tool calls](https://composio.dev/pricing/for-you), checked 28 december 2026
10. [youtube help, comment spam](https://support.google.com/youtube/answer/2801973?hl=en), checked 28 december 2026
11. [youtube help, trimming a video in studio](https://support.google.com/youtube/answer/9057455?hl=en), checked 28 december 2026
12. [composio, YouTube toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/youtube), checked 12 november 2026

## read next

- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
