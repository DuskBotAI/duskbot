---
title: "Can ChatGPT analyze videos? Uploads and YouTube links"
description: "See which ChatGPT plans can analyze video and audio, how to summarize a YouTube video, and how to trim a recording to fit the 512 MB limit."
url: https://dusk.bot/guides/can-chatgpt-analyze-videos
---

# can chatgpt analyze videos?

**yes, chatgpt can analyze uploaded videos on plus, pro, business and enterprise.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/can-chatgpt-analyze-videos#how-made)

choose **GPT-6.3 Astra** in **Work** or **Codex** and attach an mp4 or webm file up to 512 mb. [1] for youtube videos with captions, open the description, select **Show transcript** and paste the text into chatgpt on any plan. [2] [3]

## which chatgpt plans can watch or hear a video?

**every plan can work with a transcript and screenshots.** [3] these are the options as of 29 december 2026. access can vary by region, app version and workspace. openai doesn’t list every supported device or country for video uploads. [1] [3]

| plan | where to go | what works |
| --- | --- | --- |
| all plans, including free and go [3] | a text chat on the web or a supported mobile app | paste a transcript and attach still images from the video |
| plus, pro, business and enterprise [1] [3] | work or codex with gpt-6.3 astra | analyze uploaded video up to 512 mb, including sound where the app supports it |
| plus, pro, business and enterprise [3] [6] | work or codex with gpt-6.3 astra | transcribe or analyze a separate audio file up to 512 mb. access is rolling out |
| eligible paid plans, including enterprise [3] | chat with gpt-6 at instant | transcribe an audio recording up to 6 minutes long where available. openai doesn’t name every eligible plan |
| free and go [4] | voice on the web, desktop, ios and android | talk by audio only. no live camera or screen sharing |
| plus, all pro plans and eligible business and enterprise workspaces [4] | voice in chat or work on ios and android | share your camera or screen live, subject to workspace permissions |

see also: [making videos with chatgpt](https://dusk.bot/guides/can-chatgpt-make-videos)

## how do i upload a video to chatgpt?

**choose the model before you attach the file.** an upload can succeed even when the app can’t analyze the video. [1]

1. start a conversation. if you see separate tabs, open **Work**. if [chat and work share one conversation](https://dusk.bot/vs/chatgpt-work-vs-chat), select the model name in the message box. [5]
2. select the name above the slider and choose **GPT-6.3 Astra**. in desktop **Codex**, open the model selector in the message box. [5]
3. on the web, select **+** → **Add photos & files**. choose your mp4 or webm recording. [1] [3]
4. ask about the part you care about. include the start and end times if you know them. [1]

before uploading, get permission from the people you can see or hear. cut out anything private that the answer doesn’t need. for a call you’d prefer to keep private, try [meeting notes without recording](https://dusk.bot/use-cases/meeting-notes).

if analysis won’t start, confirm the model and workspace. access can differ between **Work** and **Codex** on the same account. video analysis is unavailable in **Temporary Chat** and **Lockdown Mode**. [1]

## can chatgpt summarize a youtube video from a link?

**openai doesn’t say that pasting a youtube link lets chatgpt watch the video.** its video guide covers attached files. [1] if chatgpt uses web search, the results and citations can be incomplete or wrong. [7]

for a summary of what the speaker said, give chatgpt the words.

1. on a computer, open the youtube video and expand its description.
2. select **Show transcript**. [youtube’s transcript guide](https://support.google.com/youtube/answer/15930243?hl=en) says this works for videos with captions. [2]
3. copy the relevant text, keeping the timestamps where available. paste it into a chat with the first question below.
4. click a line in youtube’s transcript to jump back to that moment and hear it yourself. [2]

if chatgpt already answered from a link, open **•••** → **View sources** under its answer on the web. see what it cited before you rely on the summary. [7]

see also: [youtube](https://dusk.bot/integrations/youtube)

## how can i analyze a video on the free plan?

**paste the transcript and add screenshots where the words leave something out.** the free plan accepts images and text. it doesn’t include uploaded audio or astra video analysis. [1] [3]

in our example, a presenter says “pick this one” while pointing at a menu. the transcript leaves you guessing which option to choose.

pause while the pointer is over the option. take a screenshot, then another after the menu closes. put the playback time beside each image in your message. ask which setting changed.

on free, you get up to 3 file uploads a day. openai can lower that during busy periods. each image can be up to 20 mb. [3]

if the video has no captions, type what you hear around the moment you want help with. for a silent demonstration, start with the screenshots.

## what are five good questions to ask about a video?

**ask for a timestamp and something you can verify when you jump to it.** the times in our prompts are invented. replace them with times from your recording.

**summarize a lecture or youtube transcript**

```
which parts explain the main idea? give each part a short heading, its starting timestamp and one useful example. use only the transcript. leave out any times it doesn’t give you.
```

**follow a tutorial**

```
between 00:12 and 00:28, which menu options does the presenter choose? list them in order with timestamps. flag any labels you can’t read.
```

**find what went wrong in a screen recording**

```
what was the last visible action before the error at 01:15? give its timestamp and copy the error text. keep possible causes separate from what you saw.
```

**transcribe a difficult exchange**

```
what did each speaker say between 02:10 and 02:35? timestamp each turn. mark unclear words as [unclear]. tell me if you have no audio for this part.
```

**compare the narration with the picture**

```
from 03:00 to 03:40, where does the presenter do something different from what they say? give each timestamp, the spoken instruction and the action on screen.
```

## can chatgpt transcribe a video and tell who spoke?

**yes, where astra can hear the recording, but it can get words and speakers wrong.** a timestamp in the answer doesn’t prove chatgpt received the audio for that moment. [1]

if the answer describes the picture and skips the conversation, play the original to make sure it has sound. ask about a short exchange. listen again wherever people talk over each other. [1] [6]

if you have a separate audio recording, attach a wav, mp3 or m4a file. an mp4 that contains video won’t work as an audio upload. [3]

in **Chat**, the 6-minute transcription option uses **GPT-6** → **Instant** where available. **GPT-6.2** in **Chat** can’t transcribe uploaded audio. [3]

## how do i fit a long video under 512 mb?

**cut the recording to the part you need first.** lower the resolution if the clip is still too large. openai gives a 512 mb file limit and doesn’t say how many minutes a video can run. [1]

if you have [ffmpeg](https://ffmpeg.org/ffmpeg.html) installed, run this in the folder with your recording. our example takes two minutes from a 1080p video, starting 12 minutes in. [8]

```
ffmpeg -n -ss 00:12:00 -i "recording.mp4" -t 00:02:00 -vf "scale=-2:720" -c:v libx264 -c:a aac "clip-12m.mp4"
```

- replace `recording.mp4` with your filename. `-ss` sets the starting time and `-t` sets the duration. [8]
- the [scale filter](https://ffmpeg.org/ffmpeg-filters.html) makes the picture 720 pixels tall. `-2` keeps the proportions and rounds the width to an even number. [9] if the original is under 720 pixels tall, remove `-vf "scale=-2:720"` to avoid enlarging it. [9]
- `-n` stops ffmpeg if the output file already exists. the command writes a new mp4 and leaves the original alone. [8]

look at the new file’s size before uploading. if small text matters, keep the original resolution and cut a shorter clip instead.

remember the starting time. in our example, 00:15 in the clip corresponds to 12:15 in the original.

## why did chatgpt miss something that happened on screen?

**chatgpt can inspect selected frames and miss what happened between them.** a quick click, a flashing warning or small print can escape notice. asking again about a shorter interval can help, with no guarantee it catches everything. [1]

pause the original on the missing detail. attach a clear still with its timestamp and ask chatgpt to read the visible text. for a change that happens quickly, add the frame immediately before it.

if timing matters, use the original recording to settle it. chatgpt’s timestamps can be wrong too. [1]

## questions

### can chatgpt watch live video from my phone?

yes, on plus, all pro plans and eligible workspaces. in the ios or android app, tap **Voice**, then the camera control or **+** → **Live video**. sharing needs app version 1.2026.314 or later, or 1.2026.335 for **Work** on android. the controls are still rolling out. enterprise workspaces with uae inference residency have audio only. [4]

### does chatgpt edu include video analysis?

openai lists edu among the plans eligible for gpt-6.3 astra. its video guide lists plus, pro, business and enterprise. it doesn’t confirm uploaded video analysis for edu. [1] [5]

### why does chatgpt say i reached the upload limit?

failed uploads can count toward the limit. if the message gives a retry time, wait until then. on the web, **Settings** → **Storage** shows saved-file usage. chatgpt doesn’t show how many uploads remain in your rolling allowance. [3]

### does deleting the chat remove my uploaded file?

openai’s upload guide doesn’t say how it keeps uploaded videos after you delete a chat. for documents and images, a file saved separately in **Library** or **Space** can remain after you delete the chat. remove the saved copy separately. deleting that copy alone can also leave content from the file in the conversation. [3]

## sources

1. [openai help on analyzing uploaded videos with gpt-6.3 astra](https://help.openai.com/en/articles/20001708-analyze-uploaded-videos-with-video-understanding), checked 29 december 2026
2. [youtube help on viewing video transcripts](https://support.google.com/youtube/answer/15930243?hl=en), checked 29 december 2026
3. [openai help on file formats, upload limits and audio transcription](https://help.openai.com/en/articles/8555545-uploading-files-audio-and-videos-to-chatgpt), checked 29 december 2026
4. [openai help on live video and screen sharing in chatgpt voice](https://help.openai.com/en/articles/20001274-chatgpt-voice), checked 29 december 2026
5. [openai help on choosing a model in chatgpt and codex](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt), checked 29 december 2026
6. [openai help on analyzing uploaded audio](https://help.openai.com/en/articles/20001743-analyze-uploaded-audio-with-audio-understanding), checked 29 december 2026
7. [openai help on web search and reviewing sources](https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt), checked 29 december 2026
8. [ffmpeg manual on trimming, encoding and protecting existing files](https://ffmpeg.org/ffmpeg.html), checked 29 december 2026
9. [ffmpeg filter manual on scaling video and keeping its proportions](https://ffmpeg.org/ffmpeg-filters.html), checked 29 december 2026

## read next

- [**how do i use chatgpt translate?** tell it who will read the translation.](https://dusk.bot/guides/chatgpt-translate)
- [**how accurate is chatgpt?** one wrong date can spoil a good answer.](https://dusk.bot/guides/how-accurate-is-chatgpt)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)
- [**can chatgpt edit photos?** change the background. keep the freckles.](https://dusk.bot/guides/can-chatgpt-edit-photos)
- [**how do i write a cover letter with chatgpt that sounds like me?** one good story fits on half a page.](https://dusk.bot/guides/chatgpt-cover-letter)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
