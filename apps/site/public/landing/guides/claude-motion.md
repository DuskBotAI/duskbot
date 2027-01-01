---
title: "Claude Motion guide and animation options for Pro"
description: "Find out why Claude Motion is missing on Pro, copy a scene-by-scene prompt and see which video exports keep your voiceover."
url: https://dusk.bot/guides/claude-motion
---

# how do i make a video with claude motion?

**claude motion is out of beta on team and enterprise.** [5] free, pro, max and ultra don’t include it. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-motion#how-made)

choose **output** → **motion** in chat to make motion graphics. [2] it can’t generate realistic footage or people. [2] on pro, ask for an interactive animation instead. [1]

## why can i see artifacts but not claude motion?

every plan below includes artifacts. which templates you can use depends on your plan and, at work, your organization’s settings. [1] if you have both a personal and a work account, look at which one you’re using.

| plan | motion access | what to do |
| --- | --- | --- |
| free [1] | no motion template. [3] | if a sequence of stills will do, try [claude slides](https://dusk.bot/guides/claude-slides). |
| pro, max or ultra [1] | none of the three includes motion. [3] | ask for an interactive animation in chat. it’s in beta on these plans. [1] |
| team [2] | on by default. [2] | ask an owner to look under **organization settings** → **artifacts**. [2] |
| enterprise [2] | available now. on by default for most organizations from 6 january 2027. [2] | ask an owner whether your group has access. owners can limit motion through custom roles. [2] |

see also: [claude team and enterprise](https://dusk.bot/ai-plans/claude-team-and-enterprise)

## how do i make an animation on claude pro?

**ask for an [interactive animation](https://dusk.bot/guides/claude-artifacts) (beta) in chat.** [1] you can find the animation again in **your library** on the web or desktop. [1]

if you can’t create or edit an artifact in chat, look for **create and edit files**. the older name is **cloud code execution and file creation**. [1]

- on a personal account, turn it on under **settings** → **capabilities**. [1]
- on team or enterprise, ask an owner to turn it on under **organization settings** → **capabilities**. [1]

before attaching work files, bear in mind that anthropic lists model training as opt-out on pro, max and ultra. on team and enterprise, it’s off by default. [3]

say you want to show conference guests how to get from the entrance to the badge desk. attach a map with the route marked and try this.

```
make an interactive animation from this venue map. when i press play, move a dot from the entrance to the badge desk along the marked route. pause at each turn until i press play again. keep the room names easy to read. show a replay button when the dot reaches the desk.
```

if you want a link that updates as you work, [claude code](https://dusk.bot/guides/claude-code-for-non-developers) can publish the result of a session as a live interactive artifact at a private address. [1] pro includes claude code, and it draws on the same usage allowance as chat. [3]

for a video about your data, pro also includes the **data** template. it can turn data from a connected app or data platform into a short narrated video. [1]

need an mp4 to hand to the venue? the artifacts guide doesn’t list an mp4 export for these three options. [1] on team or enterprise, use the **motion** template to export an mp4. [2]

on enterprise, an owner can turn motion on now. [2] the 6 january 2027 change won’t override an owner’s earlier choice, including **keep disabled**. [2] see the enterprise question below for exceptions covering hipaa-ready configurations, organization-wide zero data retention and customer-managed encryption keys. [2]

## how do i make my first claude motion video?

**start with a chart, a picture or a few lines of text.** [2] claude writes code to animate them, so you can change an individual detail later. [2]

1. ask for an animation in any chat, or choose **output** → **motion** in the message box. [2] you can also open **artifacts** and pick a motion template. [2]
2. attach the material you want on screen. tell claude who will watch, where it will play and how long you have. [2]
3. replace the words in brackets and send the prompt.

```
make a [length] animation for [audience] to watch on [screen or place].
use [attached material] to explain [one thing they need to know].

open on [first scene]. draw attention to [starting point].
then show [what moves or changes]. keep [reference point] visible.
finish on [last scene]. hold the words “[final line]” long enough to read aloud.

make the sequence clear with the sound off. ask me about any missing details before you start.
```

1. play it through without sound. if you’re animating a venue map for conference guests, can you still see the entrance when the route reaches the badge desk? if the view moves too far, ask for a specific edit. [2]

```
keep the whole map in view during the route scene. slow the dot down at the last turn. leave the opening and closing scenes alone.
```

see also: [claude image generation](https://dusk.bot/guides/can-claude-generate-images)

## how long can the video be, and can i add my own clips?

**the whole animation can run for up to five minutes.** you can import up to 12 videos and use up to 60 seconds from each. [2] the five-minute limit still applies when you combine clips.

only add footage you have the rights to use. anyone who can open the animation can see the footage you select. [2]

editors can add video on the web, in claude desktop and on ios. [2] browser support determines which mp4, mov and webm files you can use. [2]

1. under the animation, choose **add video or photo** → **video**. [2]
2. select the section you want, then click **add**. [2] claude uploads a smaller copy of that selection. [2]
3. listen to the new scene. it keeps the original sound. [2] the editor flags music in the clip so you can mute it. keep the music only if you have the rights. [2]

**trimming on the timeline only hides the unused footage.** [2] if you included a private conversation, select the scene and choose **remove video**. add a clean selection instead. [2]

## how do i export an mp4, gif or mov?

**open share → export and choose the whole animation or a single scene.** [2]

- **mp4** is the video option for a walkthrough with sound. [2]
- **gif** gives you the animation without sound. use it for a moving chart in a presentation. [2]
- **mov** is also available when the animation has a clear background. [2]

for the conference example, export the route scene on its own if the venue already has an opening slide.

## why did my ai voiceover disappear?

**videos shared through send to leave out the ai voiceover.** motion warns you before you send or export a video that will lose its narration. [2]

when you download a video, the rule depends on the region. [2]

- in the eu and eea, video exports leave out the ai narration. [2]
- in south korea, the narration stays and the video displays an “ai-generated voice” label. [2]
- elsewhere, video exports include the ai narration. [2]

you need edit access to record your own voiceover. [2] recording is unavailable in the claude mobile app and on some work accounts. [2] see the screen recording question below for the full list.

to narrate it yourself, click **record voiceover** beside the play button. talk as the animation plays, then click **stop recording**. [2] exports include your recorded voice. [2]

## what should i check before sharing the animation?

**review the saved recordings as well as the final cut.** get permission from everyone you record. hiding your camera image leaves your face in the saved video, where anyone with access to the animation can see it. [2]

if viewers could mistake an ai narrator for someone on your team, say who made the voice in the closing frame. claude attaches signed content credentials to supported files. [4] anthropic’s marking guide doesn’t say which motion export formats carry them. [4]

converting the file or saving it again after an edit, such as adding music, can strip that metadata. [4]

animations start private. when you’re ready to give someone access, open the animation and click **share**. [2]

## questions

### will claude motion turn on for every enterprise account in january?

no. the 6 january 2027 change preserves an owner’s earlier choice, including **keep disabled**. [2] motion stays off by default for organizations with a hipaa-ready configuration, organization-wide zero data retention or customer-managed encryption keys. [2]

### can i upload my own music to claude motion?

no. motion generates music and sound effects from code. it offers no licensed tracks and doesn’t accept audio file uploads. [2] a video you add keeps its original sound. [2] make sure you have the rights to both the clip and its music. [2]

ask claude to leave out the music, then add a track you have rights to in a video editor after export. [2]

### can i record a screen walkthrough longer than a minute?

yes. you need edit access. a recording made inside motion can fill the time left in the animation, up to five minutes. [2] anyone with access to the animation can watch the recording, so get permission from everyone you record. [2]

use chrome, edge, firefox or safari. claude desktop can record your camera and microphone, but screen recording needs a browser. [2] recording is unavailable in the claude mobile app, on claude for government and in organizations with a hipaa-ready configuration, customer-managed encryption keys, zero data retention or k-12 terms. [2]

### does claude motion count against my usage limit?

on team, motion counts toward your seat’s usage limits. [2] [3] a long or complicated animation can use more of your [claude allowance](https://dusk.bot/ai-plans/claude-limits) than a typical chat message. [2] if you reach your limit, you can keep working with paid usage credits when they’re enabled. [3]

on enterprise, anthropic bills every animation at api rates on top of the seat fee. [3]

anthropic doesn’t give a fixed number of videos per plan. [2]

## sources

1. [anthropic on artifact templates, interactive animations and claude code](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them), checked 29 december 2026
2. [anthropic on creating, recording and exporting claude motion videos](https://support.claude.com/en/articles/17454997-get-started-with-claude-motion), checked 29 december 2026
3. [anthropic’s plan comparison and model training defaults](https://claude.com/pricing), checked 29 december 2026
4. [anthropic on content credentials and their limits](https://support.claude.com/en/articles/16266773-how-claude-marks-ai-generated-content), checked 29 december 2026
5. [claude changelog: motion availability](https://claude.com/changelog/claude-motion-is-now-generally-available), checked 29 december 2026

## read next

- [**can chatgpt analyze videos?** a timestamp doesn’t mean it heard the audio.](https://dusk.bot/guides/can-chatgpt-analyze-videos)
- [**can chatgpt make videos?** gifs in chat, realistic video by plugin.](https://dusk.bot/guides/can-chatgpt-make-videos)
- [**how do i install and use claude for excel?** follow a total back to its source cells.](https://dusk.bot/guides/claude-for-excel)
- [**can lawyers use claude for legal work?** ask for the clause and the page.](https://dusk.bot/guides/claude-for-legal-work)
- [**how do i use claude for outlook without letting it send mail?** claude drafts the reply. you click send.](https://dusk.bot/guides/claude-for-outlook)
- [**does anthropic offer free access to claude for teachers?** a school login isn’t permission to share records.](https://dusk.bot/guides/claude-for-teachers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
