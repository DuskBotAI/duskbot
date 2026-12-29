---
title: "YouTube to NotebookLM with or without an extension"
description: "Add a YouTube video to NotebookLM, get a summary with quotes and fix missing captions. See when a playlist extension is worth installing."
url: https://dusk.bot/guides/youtube-to-notebooklm
---

# how do i add a youtube video to notebooklm?

paste the youtube video link under add sources in notebooklm, now gemini notebook. [1] [7] choose a public video with speech and captions. automatic captions count. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/youtube-to-notebooklm#how-made)

the notebook imports only the transcript, so it can summarize a lecture but can't read a formula the lecturer silently writes on the board. [1] [2]

## why won't notebooklm import my youtube video?

open the link on youtube first. if the address is valid, look at the upload date, visibility and captions. [1]

| what you find | what went wrong | what to do |
| --- | --- | --- |
| uploaded less than 72 hours ago [1] | import may be unavailable | try again after that window |
| private video [1] | google accepts public videos only | ask for a transcript you can use |
| no captions [1] [3] | no transcript to import | wait for captions or ask the creator |
| unsupported video language [1] | the link can fail despite captions | paste a translation you can use |
| silent demonstration [1] | the video needs speech | add your written steps as text |

## where do i paste the youtube link on the web or my phone?

**start on youtube, even if you found the lecture on a course website.** importing the course page brings in its text and skips the embedded video. [1]

1. copy the address of the video. on your computer, open [notebook.google](https://notebook.google) and create a notebook or open one you own. [1]
2. on the left, select **add sources**. paste the video address as a youtube url. [1] [1]
3. open the new source in the viewer on the left. the **source guide** has a summary of the whole video. [1]

**on iphone or android**, open gemini notebook and tap **create new** if you need a notebook. [8] open the video in youtube, tap **share**, select **gemini notebook** and choose your existing notebook. [8]

see also: [notebooklm vs chatgpt](https://dusk.bot/vs/notebooklm-vs-chatgpt)

## how do i get a notebooklm youtube summary with timestamps?

**ask for a quote beside each timestamp.** google promises a text transcript. it doesn't promise that the transcript includes timing. [1]

on the web, select only the video in the **source** panel. [1] on your phone, open **chat** and select it in the prompt box. [8] paste this into chat.

```
summarize this lecture in the order the speaker explains it.
for each main point, give a short exact quote from the transcript.
include the starting timestamp if the source gives one.
otherwise write “time unavailable”. never estimate a time.
flag any step where the speaker refers to something on screen without describing it.
```

if a time is missing, use the quote to find the passage when you replay the lecture. listen before quoting the speaker in your work. background noise and accents can throw off youtube's automatic captions. [3]

for a graph the speaker barely mentions, add the slide as a pdf if you have permission. [8] on the web, an image works too. [1] select both sources and ask which numbers appear on the slide and which the lecturer says aloud. [1]

## how do i add a video without captions?

**if you own the recording or have permission to upload it, use the original audio file.** notebooklm transcribes the recording during import and saves the text as a source. [1]

1. find the recording on your computer. google accepts mp3 and wav files, among other formats. [1]
2. open your notebook, choose **add sources** and upload the audio file. the upload limit is 200 mb. [1]
3. ask for a summary of a passage you remember. compare the answer with the recording before relying on the rest.

poor sound can make the audio import fail too. google lists the languages it accepts under **languages supported for audio import**. [1]

youtube replaces automatic live captions with fresh captions for the replay. the wording can change. [3]

## how do i fix a wrong quote in my lecture notes?

**correct the transcript before you make another study guide.** a single missing word can reverse the point of a lecture.

if you uploaded the video, sign in to youtube studio. follow **subtitles → choose the video**. choose **more** beside the caption track you want to edit, then correct the wording. [3] open the transcript in your notebook and check the line. [1]

if the old wording remains or it's someone else's lecture, write the correction in your own words. paste it into the notebook as a separate text source and give it a clear title. [1] select the correction and the lecture together. [1]

ask “which parts of the explanation change when you apply my correction? quote the original line beside each change.”

already made [study materials](https://dusk.bot/guides/notebooklm-for-studying)? regenerate them with the correction. updating or deleting a source leaves the existing studio outputs unchanged. [1]

## can i add a whole youtube playlist or channel to notebooklm?

**for a handful of lectures, add the video links one at a time.** google lists individual youtube videos as sources. its instructions give no way to expand a playlist or channel link. [1]

google lets you paste several web links at once, separated by a space or a new line. [1] it doesn't say whether that covers youtube links, so try two before you paste twenty. these third-party chrome extensions can collect links for you. [4] [5]

- **youtube to notebooklm**, from `yt.to.notebooklm`, offers bulk imports from playlists, channels and search results. it can also send other browser tabs to a notebook. its chrome store privacy disclosure lists **user activity**. [4]
- **notebooklm web importer**, from less but better, llc, handles videos, web pages and open tabs. its free plan accepts individual video links in bulk, and imports up to 20 videos or pages a day as you view them. [5] direct playlist imports need its **premium** plan. [5] for a channel, the maker recommends choosing playlists or individual videos. [5]

neither description lists every site the extension can read. [4] [5] neither is made by google. check the publisher to avoid look-alikes. read chrome's permission prompt before installing. if the access feels too broad, paste the links yourself.

count your existing sources before importing a course. the free tier allows 50 sources per notebook, excluding notes. qualifying work or school accounts may have higher limits. [6] compare [notebooklm source limits by plan](https://dusk.bot/guides/notebooklm-pricing) if the course won't fit.

see also: [youtube](https://dusk.bot/integrations/youtube)

## questions

### how long can a youtube video be for notebooklm?

google sets no limit in minutes. the caption file can contain up to 500,000 words. [1] a long video can still run into trouble earlier if youtube can't generate its captions. [3]

### why did a youtube video disappear from my notebook?

if the creator deletes the video or makes it private, google automatically removes the source from your notebook within 30 days. [1]

### why doesn't notebooklm cite a specific line from my short clip?

when a source is very short, notebooklm can refer to the whole source without citing individual passages. [2] open the source and compare the wording with the clip before using the quote.

### why are the automatic captions in a different language from the audio i'm playing?

when a video has several audio tracks, youtube generates automatic captions in the default language. [3] compare the captions with the track you want to study before importing the link.

## sources

1. [google help on adding youtube links, audio files and other notebook sources](https://support.google.com/gemininotebook/answer/16215270?hl=en), checked 29 december 2026
2. [google help on missing answers and source citations](https://support.google.com/gemininotebook/answer/16269187?hl=en), checked 29 december 2026
3. [youtube help on automatic captions, corrections and livestream replays](https://support.google.com/youtube/answer/6373554?hl=en), checked 29 december 2026
4. [youtube to notebooklm chrome extension features and privacy disclosure](https://chromewebstore.google.com/detail/youtube-to-notebooklm/kobncfkmjelbefaoohoblamnbackjggk), checked 29 december 2026
5. [notebooklm web importer on playlists, channels and browser tabs](https://notebooklm-web-importer.com/youtube-to-notebooklm), checked 29 december 2026
6. [google's notebook source allowances by plan](https://support.google.com/gemininotebook/answer/16213268?hl=en), checked 29 december 2026
7. [google's announcement of the notebooklm rename](https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/), checked 29 december 2026
8. [google help on creating a notebook in the mobile app](https://support.google.com/gemininotebook/answer/16296687?hl=en), checked 29 december 2026

## read next

- [**what are the best notebooklm alternatives?** keep your files local and still get citations.](https://dusk.bot/alternatives/notebooklm)
- [**when should i use notebooklm vs gemini?** one notebook, two ways to ask.](https://dusk.bot/vs/notebooklm-vs-gemini)
- [**does notebooklm have an api?** create a notebook from your terminal.](https://dusk.bot/guides/notebooklm-api)
- [**how do i set up notebooklm mcp in claude code?** add sources straight from claude code.](https://dusk.bot/guides/notebooklm-mcp)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does gemini cost per month?** when to pay for more than plus.](https://dusk.bot/ai-plans/gemini)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
