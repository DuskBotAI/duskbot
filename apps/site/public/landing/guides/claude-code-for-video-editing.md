---
title: "Claude Code for video editing with FFmpeg and Remotion"
description: "Cut an MP4 without overwriting it, find silences and time captions to the final edit. Add titles in Remotion or send a timeline to DaVinci Resolve."
url: https://dusk.bot/guides/claude-code-for-video-editing
---

# how do i edit a video with claude code?

claude code can run ffmpeg to cut your footage and use remotion to animate titles. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-for-video-editing#how-made)

it doesn’t watch the video on its own, so give it a transcript or ask it to extract still frames. [3] [1] start with a copy and save a short preview under a new name.

## which video edits can i give claude code?

give claude code the cuts you can describe precisely. keep the decisions about timing and meaning for yourself. a pause before someone answers a question can be worth keeping.

the requests below assume you’re working on copies of your footage.

| job | tool | what to ask claude code | what you decide |
| --- | --- | --- | --- |
| trim an interview [4] | ffmpeg | keep `00:05` to `00:15` with the first audio track | does the clip start and end on whole words? |
| cut silences [5] | ffmpeg `silencedetect` | list quiet stretches with start and end times. wait before cutting | which pauses should stay? |
| write captions [7] [8] | openai whisper | transcribe the finished audio into an `.srt` subtitle file | are names and numbers right? |
| resize a screen recording [5] | ffmpeg `scale` | make a smaller copy and preserve the picture’s proportions | can you still read the button labels? |
| join takes [6] | ffmpeg `concat` | compare the tracks, codecs and time bases before joining the files in my order | does the sound jump between takes? |
| choose a thumbnail [1] [4] | ffmpeg and claude code | extract stills from the moments i marked and compare the facial expressions | which frame represents the story? |
| add motion graphics [9] [23] | remotion | animate the guest’s name over the opening shot | does the title cover the guest or the captions? |
| finish in another editor [10] | remotion and opentimelineio | export an `.otio` timeline and list which elements i can still edit | do you need to change any titles that came through as rendered clips? |

## what do i need to install for video editing?

**start with claude code and ffmpeg for a simple cut.** add whisper for transcription or remotion for animated graphics. [2]

[install claude code](https://dusk.bot/guides/install-claude-code) and sign in. on the ffmpeg download site, open `Get packages & executable files`. choose `Windows EXE Files`, `macOS` or `Linux Packages`. the large download button gives you source code. the links below it lead to ready-made builds. [11]

on a mac with homebrew, run this in your terminal. [12]

```
brew install ffmpeg
```

in the same terminal, confirm that both video tools are available and read your build’s licence. [4] [14]

```
ffmpeg -version
ffprobe -version
ffmpeg -L
```

ffmpeg uses the lgpl 2.1 or later. including certain optional components puts the whole build under the gpl. [13] homebrew lists its ffmpeg package under the gpl 3.0 or later. [12] the distinction matters if you plan to distribute the software with an app.

## how do i cut a clip without overwriting the original?

**put a copy in an empty folder and keep the original on a disconnected drive.** claude code’s `/rewind` can’t restore a file that only shell commands changed. [27]

for this example, name the copy `interview.mp4`. pick a recording with sound that runs longer than 15 seconds.

in current versions, interactive terminal sessions start in auto mode by default where available. [16] for this edit, use [manual permissions](https://dusk.bot/guides/claude-code-permissions). claude code added the `manual` spelling in v2.1.200. [15]

open a terminal in the folder with the copy. manual mode asks before most edits and shell commands. [16]

```
claude --permission-mode manual
```

paste this at the claude code prompt.

```
make a ten-second clip starting five seconds into interview.mp4.
use ffmpeg with -n. require the first video and first audio track.
re-encode both. write only preview.mp4.
never change interview.mp4. if preview.mp4 exists, stop.
show me the command and wait for my approval.
```

compare claude’s proposal with this command. you can also run it yourself in a second terminal in the same folder. [4]

```
ffmpeg -n -ss 5 -i interview.mp4 -t 10 -map 0:v:0 -map 0:a:0 preview.mp4
```

`-ss` sets the start. `-t` sets the length. `-n` makes ffmpeg stop if the output already exists. [4] for another attempt, change the output name to `preview-2.mp4`.

see also: [editing photos in chatgpt](https://dusk.bot/guides/can-chatgpt-edit-photos)

## how do i check that claude code made the right cut?

**read the file details, then play the clip with sound.** ffprobe can tell you which tracks made it into the export. [14] you’ll need to listen for a missing syllable.

run this in your terminal alongside `preview.mp4`. [14] [18]

```
ffprobe -v error -show_entries stream=codec_type,width,height:format=duration,size preview.mp4
```

look for a `video` stream, an `audio` stream and a duration close to ten seconds. play the original from `00:05` and compare the opening words.

- **the clip starts too early.** look for `-c copy` in the proposed command. when seeking before the input, stream copying can keep footage from an earlier seek point. use the re-encoding command above. [4]
- **the audio track is missing.** run the same ffprobe command on `interview.mp4`. the example requires an audio track and stops if it can’t find one. [4]
- **you hear the wrong microphone.** if the recording has two audio tracks, try `-map 0:a:1` for the second one. save another preview. [4]

## how do i remove silences and keep captions in sync?

**cut the picture and sound together, then transcribe the finished cut.** captions timed to the original recording will fall behind after you remove a pause.

first, run this in your terminal to list quiet stretches without writing a video file. [5] [6]

```
ffmpeg -i interview.mp4 -map 0:a:0 -af silencedetect -f null -
```

by default, ffmpeg looks for audio at or below `-60dB` for at least two seconds. [5] listen around each reported start and end. if room noise hides the pauses, raise the noise threshold. if quiet words disappear into the list, lower it.

at the claude code prompt, give it the ranges you approved.

```
remove only the ranges i approved from both picture and sound.
keep a little room around each spoken word.
show the proposed cuts before running ffmpeg.
use -n and write a new file called cut.mp4.
```

once you like the cut, install openai’s whisper in a python environment. it also needs ffmpeg. [7] run this in your terminal.

```
pip install -U openai-whisper
```

whisper can replace an existing subtitle file with the same name. save any corrections elsewhere first. use a new output folder for each pass. [19]

run these commands in the folder containing `cut.mp4`. the second one requests only the subtitle file. [7] [8]

```
ffmpeg -n -i cut.mp4 -map 0:a:0 cut.wav
whisper cut.wav --model turbo --output_format srt --output_dir captions
```

open `captions/cut.srt` and compare the words with the audio near the beginning and end. [19] if you change the cut again, redo the timing.

## how do i use claude code with remotion?

**use remotion when you want to change a title or animation between videos.** its [claude skills](https://dusk.bot/guides/claude-skills) give claude code instructions for working on a video project. [9]

remotion’s free licence covers individuals and teams of up to three people. [20] companies with four or more people generally need a company licence, even if one person edits. qualifying nonprofits and evaluations have exceptions. [20]

install node.js 16 or later for this setup. on a mac, remotion requires macos 15 or later. [21]

start outside a git repository. `--yes` skips the setup questions and fails inside an existing repository. remotion added it in v4.0.439. [22] run these lines in a terminal, stopping if one fails.

```
npx create-video@latest --yes --blank my-video
cd my-video
npx remotion skills add
npm run dev
```

the skills command dates to v4.0.411. [28] open the address the terminal prints and leave remotion studio running. [9]

copy `cut.mp4` into `my-video/public/`. [23] open a second terminal from the same starting folder and run these lines.

```
cd my-video
claude --permission-mode manual
```

at the claude code prompt, describe what should move.

```
/remotion-best-practices use public/cut.mp4 as the full video.
keep its sound and duration. fade in the guest’s name, maya,
at the lower left during the opening shot. leave room for captions.
let me preview it before rendering.
```

in studio, play the opening shot. choose `Render`, review the settings and choose `Render video`. [24] for a series of [campaign videos](https://dusk.bot/guides/claude-code-for-marketing), ask claude to make the guest’s name a field you can change.

## what does a long video cost in claude code?

**budget for the transcript claude reads and the copies you keep on disk.** claude code includes conversation history and tool results in later requests. api billing counts tokens, and subscription usage draws on your plan limits. [17]

for a single disputed cut, give claude the nearby transcript lines and their timestamps. keep the full transcript in a file until you need it.

at the claude code prompt, open the usage report. [29] claude code added `/usage` for plan limits in v2.0.0. it merged `/cost` and `/stats` into `/usage` in v2.1.118. [15]

```
/usage
```

if you use the api, look under `Session` for your token usage. on pro, max and ultra, `Estimated cost` isn’t your bill. [17]

on disk, allow room for the working copy, previews, extracted audio and final render. the `size` field in the ffprobe command helps you compare exports. [18] finish one clip before asking for a folder full of them.

## questions

### can i finish a claude code edit in davinci resolve?

yes. remotion added opentimelineio export in v4.0.544. with its agent skills installed, select your composition in studio. open the arrow beside `Render` and choose `Export as OpenTimeline...`. copy the suggested prompt into claude code. [10]

in davinci resolve, choose `File` → `Import` → `Timeline...` and select the `.otio` file. keep its media folder with it. if clips appear offline, relink them to that folder. [10]

some effects and titles may come through as rendered media. read the agent’s report before promising an editable handoff. [10]

### why aren’t the captions visible in my mp4?

whisper wrote a separate subtitle file. [8] [19] to put the words directly on the picture, use a build of ffmpeg with the `subtitles` filter and `libass` support. [5]

in your terminal, look for `subtitles` in the filter list. [4]

```
ffmpeg -filters
```

correct the text first. viewers can’t turn off captions drawn into the picture. keep the uncaptioned cut and run this in the same folder. [5]

```
ffmpeg -n -i cut.mp4 -vf subtitles=captions/cut.srt -c:a copy captioned.mp4
```

### does my client’s staff count toward the remotion licence?

if your client receives only the finished video and has no access to the project, count your agency’s staff. if the client owns or operates the remotion project, combine both companies’ headcounts. contractors who help run the same project count too. [20]

### does the footage stay on my computer?

a local ffmpeg command can work on your files, but claude code sends prompts and tool results to the model. [17] [25] for confidential material, ask for commands with example filenames in an empty folder. run them yourself where the footage lives. keep private transcripts and frames out of chat.

remotion also reports successful command-line renders when you set a licence key. its report includes the machine’s ip address and excludes the video content and metadata. [26]

## sources

1. [claude code shell commands and supported image files](https://code.claude.com/docs/en/tools-reference), checked 29 december 2026
2. [anthropic’s video editing example with ffmpeg, whisper and remotion](https://claude.com/resources/articles/a-field-guide-to-claude-fable-finding-your-unknowns), checked 29 december 2026
3. [claude model input and output types](https://platform.claude.com/docs/en/models/overview), checked 29 december 2026
4. [ffmpeg trimming, stream selection and output options](https://ffmpeg.org/ffmpeg.html), checked 29 december 2026
5. [ffmpeg silence detection, resizing and subtitle filters](https://ffmpeg.org/ffmpeg-filters.html), checked 29 december 2026
6. [ffmpeg joining requirements and output without a file](https://ffmpeg.org/ffmpeg-formats.html), checked 29 december 2026
7. [openai whisper installation and transcription](https://github.com/openai/whisper), checked 29 december 2026
8. [whisper command-line options and subtitle formats](https://github.com/openai/whisper/blob/main/whisper/transcribe.py), checked 29 december 2026
9. [remotion projects and skills for claude code](https://www.remotion.dev/docs/agents), checked 29 december 2026
10. [remotion timeline export and davinci resolve import](https://www.remotion.dev/docs/opentimeline/export), checked 29 december 2026
11. [ffmpeg downloads for mac, windows and linux](https://www.ffmpeg.org/download.html), checked 29 december 2026
12. [homebrew ffmpeg package and licence](https://formulae.brew.sh/formula/ffmpeg), checked 29 december 2026
13. [ffmpeg licensing and optional components](https://www.ffmpeg.org/legal.html), checked 29 december 2026
14. [ffprobe file and stream inspection](https://ffmpeg.org/ffprobe.html), checked 29 december 2026
15. [claude code releases and permission mode changes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
16. [claude code starting permission modes](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
17. [claude code token usage and cost estimates](https://code.claude.com/docs/en/costs), checked 29 december 2026
18. [ffprobe output fields for dimensions, duration and file size](https://github.com/FFmpeg/FFmpeg/blob/master/doc/ffprobe.xsd), checked 29 december 2026
19. [how whisper names and writes subtitle files](https://github.com/openai/whisper/blob/main/whisper/utils.py), checked 29 december 2026
20. [remotion licence eligibility and client work](https://www.remotion.dev/docs/license/faq), checked 29 december 2026
21. [remotion installation and system requirements](https://www.remotion.dev/docs), checked 29 december 2026
22. [remotion project setup flags and defaults](https://www.remotion.dev/docs/cli/create-video), checked 29 december 2026
23. [using local video and audio files in remotion](https://www.remotion.dev/docs/video-and-audio), checked 29 december 2026
24. [rendering a video from remotion studio](https://www.remotion.dev/docs/render), checked 29 december 2026
25. [what claude code sends over the network](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
26. [remotion render reporting and collected information](https://www.remotion.dev/docs/telemetry), checked 29 december 2026
27. [claude code checkpoint limits](https://code.claude.com/docs/en/checkpointing), checked 29 december 2026
28. [remotion skills command](https://www.remotion.dev/docs/cli/skills), checked 29 december 2026
29. [claude code usage report](https://code.claude.com/docs/en/commands), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
