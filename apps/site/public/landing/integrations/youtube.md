---
title: "YouTube AI assistant for comments and channel reviews"
description: "Review YouTube comments, playlists and channel data with dusk bot. See available caption actions, three routines and the limits on video summaries."
url: https://dusk.bot/integrations/youtube
---

# a youtube assistant for the work around your videos

**your next video idea may already be sitting in the comments.** a dusk bot can collect viewer questions, group recurring topics and bring you the comments behind them.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/youtube#how-made)

it also reads video details and playlists with the ai you choose. spoken-content summaries need downloadable captions; that action requires video ownership, so a link alone is not enough.

## what a bot can do in YouTube

**turn the work around your videos into a list you can act on.**

- comments show what viewers keep asking.
- playlists show the videos in your series.
- video details give you titles and descriptions to review.
- captions, when available, give you the spoken content for a summary.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List channel videos | read | **find the uploads.** collect videos from the channel you name. |
| Video Details Batch | read | **spot outdated descriptions.** read the details of selected videos together. |
| List Comment Threads | read | **gather viewer questions.** read comment threads for the chosen videos. |
| List Comments | read | **read the replies.** inspect individual comments needed for a response review. |
| List Playlist Items | read | **review a lesson series.** list the videos in the playlist you give it. |
| List captions | read | **find the caption track.** see what the connection returns for your video. |
| Download YouTube caption track | change | **download an owned track.** get caption text when your account owns the video. |
| Insert Comment Reply | send: emails wait for your yes, the rest can go out alone | **answer a viewer.** send a reviewed reply under the sending rule. |

composio, the connection service behind dusk bot's apps, lists **68 YouTube actions** (version 20261101_00, read 12 november 2026 [4]). dusk bot treats 31 as reads, 6 as sends and 31 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like post comment on video.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

## connect YouTube

1. open **Connected apps** in the sidebar.
2. pick YouTube and sign in on YouTube's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your YouTube.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start with the questions under one video.**

connect youtube with read access and name the channel or videos. leave replies and moderation out of that first job.

for captions, allow the download action separately: dusk counts it as a change, so read only blocks it. your account must still own the video; extra app access does not bypass that requirement.

see also: [claude connectors](https://dusk.bot/guides/claude-connectors)

## routines to copy

**have the useful bits ready for the next recording.** keep video links, lesson lists and current contact details in project files. these routines bring the review to chat without publishing or moderating.

### viewer question notebook

```
every tuesday at 10, read the beginner-series video links in the project’s youtube-review file. gather their youtube comment threads. group practical questions by topic, with the video and comment behind each. return the notebook here. never reply or moderate comments.
```

tuesdays at 10:00 · a topic notebook for the next recording

### playlist coverage check

```
on the first friday of each month at noon, read the onboarding playlist link and lesson checklist in the project folder. list its youtube videos and compare their titles with that checklist. show possible missing topics here. flag title gaps for a lesson review; do not assume the lesson itself is missing. never change the playlist.
```

first friday monthly at 12:00 · a playlist review with possible topic gaps

### video description housekeeping

```
every thursday at 3, read video links from the project’s description-review file. compare their youtube descriptions with the current contact address and resource links in that file. show mismatches beside the current wording here. never update the videos.
```

thursdays at 15:00 · description mismatches beside the current wording

## what it asks you first

**a viewer will read the reply as yours.** comments and replies count as sends.

a new bot starts on **Full access**, where comments and replies can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

video edits, playlist changes and moderation use different rules. read-only access blocks them. if you allow writes, choose the exact actions and say "ask me before you change anything". the question notebook can stay read only.

## what it cannot do

- **summaries need caption text.** downloading it requires video ownership and a track the connection can access.
- **use titles and comments for a details review.** they cannot tell you what the speaker said.
- **allow caption download separately.** dusk counts it as a change, which read-only access blocks.
- **a sleeping laptop misses scheduled reviews.** local jobs need dusk running on an awake computer. dusk cloud provides a host that stays on.

## viewer questions can shape the next recording

**make the next recording answer a question people actually asked.** group repeated viewer questions and keep the original comment beside each summary. read the tone and context before choosing a topic. a reported problem alone cannot tell you what caused it.

[market research](https://dusk.bot/use-cases/market-research) covers broader topic work. for a [newsletter](https://dusk.bot/use-cases/newsletter), keep caption evidence separate from your own commentary.

see also: [x (twitter)](https://dusk.bot/integrations/twitter)

## choose the review you need

**for channel planning, comments and video details may be plenty.** ask for a question list or description review by name. you can get useful work without a transcript.

for a spoken-content summary, get the caption track and text first. if the download fails, have the bot say so and stop that summary. titles and comments cannot stand in for the words spoken.

## mistakes people make

**asking for a summary when only the title came back**

require caption text first. if unavailable, stop or request a details review.

**treating a playlist-title gap as a missing lesson**

read the actual lesson before planning a replacement.

ask for the comment behind every topic. a viewer’s own words are a better brief than a guess.

## questions

### can claude summarise any youtube video here?

**no, caption access must succeed first.** this download action requires ownership of the video. if the bot has only titles and descriptions, it should say that and review those details.

### can it answer comments for me?

**yes, use the reply action for an answer you reviewed.** keep sending on **Ask every time** for replies you want to approve. [3] the question routine only reads.

### what can it do besides video summaries?

**get viewer questions and channel housekeeping into a short list.** group recurring questions, compare playlist titles with a lesson plan or find descriptions with outdated links.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: approval and sending](https://dusk.bot/docs/computer)
4. [composio, YouTube toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/youtube), checked 12 november 2026

## read next

- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**put a clear test update on a jira issue** test evidence where the team can read it.](https://dusk.bot/integrations/jira/add-comment)
- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)
- [**ask what an asana task actually says** the task details before you begin.](https://dusk.bot/integrations/asana/get-a-task)
- [**find the canva design someone shared with you** the shared design you were trying to find.](https://dusk.bot/integrations/canva/list-user-designs)
- [**make a real excel table from the range you choose** a table with its boundaries agreed.](https://dusk.bot/integrations/excel/add-table)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
