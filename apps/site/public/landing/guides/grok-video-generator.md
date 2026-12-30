---
title: "Grok video generator guide for text and photos"
description: "Make a Grok video with sound from text or a photo. Copy a product prompt, choose the opening frame and find out why 720p can drop to 480p."
url: https://dusk.bot/guides/grok-video-generator
---

# can grok make videos from text or a photo?

yes, grok can turn text or a photo into a video with sound. [1] [2] the x subscription includes video on premium ($30 a month), super and ultra. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/grok-video-generator#how-made)

free and plus don't include it. [3] open a regular grok chat and describe the video you want. [1]

## which image setting should i choose for my video?

in video mode, grok puts a single attached photo in the first frame. there's a slot for a final image too. [4] choose the setting that matches the part of the shot you want to control.

| image setting | what you want | desk lamp example |
| --- | --- | --- |
| first frame [4] | open on your photo | start with the lamp off |
| last frame [4] | finish on your photo | end on the lit map |
| loop [4] | match the start and finish | turn the lamp on, then off |
| reference [4] [6] | guide the look of the scene | use the lamp in a different room |

## where do i find grok imagine video?

**if the imagine tab has gone, you can start in chat.** grok is moving image and video creation into regular conversations on [grok.com](https://grok.com/) and in its mobile apps. [1]

- **from text.** open a regular grok chat. [1] if you see a mode picker in the message box, choose **Video**. [8] describe the opening view, then say what happens next. [1]
- **from a photo.** use a photo you own or have permission to use. if someone else appears in it, get their consent before uploading it. then click or tap **+** beside the message box and choose your photo. [1] on the web, you can also drag it into the chat. [1]
- **from an image already open in imagine.** choose **Make Video → Add Prompt** and describe the movement. [4]

on the web, you can attach up to 7 reference images for a video. [1] for a product clip, start with the photo that shows the angle you want viewers to see first.

see also: [making videos with chatgpt](https://dusk.bot/guides/can-chatgpt-make-videos)

## what's a good grok video prompt for a product?

**give the camera a job and the sound a cue.** imagine video 1.5 can generate sound effects, background noise and dialogue alongside the action. [2] turn audio on for this clip. the switch applies to each generation separately. [4]

copy this template and replace the words in brackets.

```
make a [length] video in one continuous shot.
start with a [close or wide] view of [product] in [setting].
move the camera [direction and speed].
show [one visible action].
play [sound] as [the moment it happens].
end on [the detail you want people to remember].
```

here's a version you can paste straight into chat.

```
make a six-second video in one continuous shot.
start close on a red desk lamp, switched off.
pull back slowly to reveal a paper map beneath it.
the lamp turns on. warm light spreads over the map.
play a dry switch click as the light comes on.
hold on the bend in the river. no speech or music.
```

using your own lamp photo? replace the opening description with `start on the attached photo`. keep the camera movement and the click. if the lamp is already on in your photo, reverse the action and end in darkness.

## how long can a grok video be?

**to make a clip longer, open the three dots at its bottom right and choose Extend.** [1]

spacexsi shows a six-second, 720p clip as an example for imagine video 1.5 fast. [2] its chat faq gives no maximum length for a new clip or an extension. [1]

for a product display that repeats, open the original image and choose **Make Video → Loop**. grok uses that image at both ends of the video. [4]

for the lamp example, ask the camera to return to its starting position as the light goes out. that gives the next play somewhere to begin.

## why did my 720p grok video come out at 480p?

**grok drops to 480p when you reach your plan's 720p cap.** [5] save the prompt for when 720p is available again. grok's help article gives no cap size or separate reset time. [5]

the two [grok video limits](https://dusk.bot/guides/grok-video-limit) work differently. the 720p cap lowers resolution. the weekly allowance controls how much you can generate before paying extra. [1]

- **video generation stops altogether.** open **Settings → Usage** to see your weekly reset time and how much each product used. [1] video draws on the same weekly allowance as chat. [1] paid features pause when that allowance runs out unless you have extra usage credits. [1]
- **the clip has a grok watermark.** grok adds it to identify ai work. there's no switch to remove it. [5] spacexsi's rules also prohibit hiding or changing it. [1] if your brief requires footage without a watermark, use original footage.
- **grok refuses the prompt.** video requests go through spacexsi's moderation. [4] [6] if a harmless request keeps getting blocked, send feedback from help in the app. [8]

before generating more clips, check whether **Auto Top Up** is on. it can buy more credits when your balance gets low. [1]

see also: [is grok free?](https://dusk.bot/guides/is-grok-free)

## how much does the grok video api cost?

**the cheapest model costs $0.02 per second of video at 480p.** [9] spacexsi recommends that one, `grok-imagine-video-1.5-lite`, for simple videos. [6]

| price per second | 480p | 720p | 1080p |
| --- | --- | --- | --- |
| `grok-imagine-video-1.5-lite` [9] | $0.02 | $0.03 | $0.14 |
| `grok-imagine-video-1.5` [10] | $0.08 | $0.14 | $0.25 |
| `grok-imagine-video` [7] | $0.05 | $0.07 | no |

text input is free on all three. an input image adds $0.01 on the two 1.5 models. [9] [10] on the original, an image adds $0.002 and input video costs $0.01 per second. [7] use the [grok plan comparison](https://dusk.bot/ai-plans/grok) for subscription prices.

for text to video, set `duration` from 1 to 15 seconds. the default is 8 seconds. [6] in reference-to-video mode, reference images guide the generated clip. on `grok-imagine-video`, that clip can last up to 10 seconds. [6]

making a vertical clip from a landscape photo? crop the photo to 9:16 first. in image-to-video mode, the api follows the photo's proportions and ignores `aspect_ratio`. [6]

download the result if you want to keep it. the api returns a temporary video link. [6]

## questions

### can grok imagine make a 1080p video?

you can upscale a 720p video to 1080p from the imagine canvas. [4] the `grok-imagine-video-1.5` api also generates native 1080p from text or a starting image. its reference-to-video mode tops out at 720p. [6]

### why won't imagine accept a photo from my iphone?

look at the file format. grok lists heic among its chat uploads, while the imagine release notes say imagine blocks heic. [1] [4] export a jpeg or png copy and attach that file. [1]

### why does grok ask me to upgrade when i already pay for premium?

use your original sign-in method. [1] bought through x? on grok.com, open **Settings → Account** and choose **Connect your X Account**. [1] used hide my email? sign in with apple. [1] if the plan still looks inactive, update the app, sign out and sign back in. [1]

### can i recover a deleted grok video?

no. grok permanently deletes generated videos, and they don't appear in deleted conversations. [1] if you only lost track of a clip, search your library before deleting anything. [2]

## sources

1. [grok faq on video creation, uploads, subscriptions and usage](https://docs.grok.com/grok/faq.md), checked 29 december 2026
2. [spacexsi on grok imagine video 1.5, sound and library search](https://grok.com/news/grok-imagine-video-1-5), checked 29 december 2026
3. [grok personal plans and video generation access](https://grok.com/pricing), checked 29 december 2026
4. [grok release notes on imagine controls and video quality](https://grok.com/product/grok/changelog), checked 29 december 2026
5. [grok help on watermarks and the 720p cap](https://grok.com/help/imagine), checked 29 december 2026
6. [spacexsi video generation api settings and limits](https://docs.grok.com/developers/model-capabilities/video/generation.md), checked 29 december 2026
7. [grok-imagine-video api input and output prices](https://docs.grok.com/developers/models/grok-imagine-video), checked 29 december 2026
8. [grokshelf on choosing video mode in the chat box](https://grokshelf.com/guides/grok-imagine-not-working), checked 29 december 2026
9. [grok-imagine-video-1.5-lite api prices by resolution](https://docs.grok.com/developers/models/grok-imagine-video-1.5-lite), checked 29 december 2026
10. [grok-imagine-video-1.5 api prices by resolution](https://docs.grok.com/developers/models/grok-imagine-video-1.5), checked 29 december 2026

## read next

- [**what are the best apps like grok?** where to get news and make a clip for free.](https://dusk.bot/alternatives/grok)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**what are grok's usage limits?** your reset date is in the grok dashboard.](https://dusk.bot/ai-plans/grok-limits)
- [**is supergrok worth it?** your old plan may already cover grok bot.](https://dusk.bot/ai-plans/is-supergrok-worth-it)
- [**what does grok mean?** a word from mars for when it clicks.](https://dusk.bot/glossary/what-does-grok-mean)
- [**can i use a youtube comment bot for free?** find the questions you haven’t answered.](https://dusk.bot/integrations/youtube)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
