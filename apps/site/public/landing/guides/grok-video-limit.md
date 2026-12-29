---
title: "Grok video limit by plan and when it resets"
description: "Find your weekly reset time, estimate how many more clips you can make and see why Grok can return a 480p video when you ask for 720p."
url: https://dusk.bot/guides/grok-video-limit
---

# what is the grok video limit?

grok publishes no fixed daily or weekly count for videos or images. [1] [2] the x subscription includes video on premium, super and ultra. free and plus don't. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/grok-video-limit#how-made)

clips draw from the same weekly allowance as images and chat. [2] open **settings → usage** for the percentage you've used and your next reset time. [2]

## which grok plan do i need for images or video?

**if you only need still images, start with [grok's free plan](https://dusk.bot/guides/is-grok-free)**. [1] the multiples below compare each paid plan's entire weekly allowance with plus. [1] [3] plus itself doesn't include video. [1]

| plan | monthly price | images | video | usage |
| --- | --- | --- | --- | --- |
| free [1] | $0 | limited | no | limited |
| plus [1] | $8 | yes | no | base pool |
| premium [1] | $30 | yes | yes | 4x plus |
| super [1] | $100 | yes | yes | 15x plus |
| ultra [1] | $200 | yes | yes | 50x plus |

see also: [apps like grok alternatives](https://dusk.bot/alternatives/grok)

## when does the grok video limit reset?

**a countdown of one day can mean less than 24 hours.** [3] grok rounds the countdown up to whole days. [3] if you need a clip today, look for the actual reset time.

on the web or in the mobile app, open **settings → usage**. [2] the progress bar shows the percentage used. [2] the same screen gives you your weekly reset date and time and your extra credit balance. [2]

grok began moving supergrok subscribers away from separate daily limits in june 2026. [2] that's why an old daily allowance tells you little about what you can make today.

if the bar looks high before you've made a video, read the breakdown by product. [2] voice calls draw from the pool even while you're silent. [2] if you use grok build on the desktop or in a terminal, look for its usage under **cursor**. [3]

see also: [codex usage reset](https://dusk.bot/guides/codex-usage-reset)

## how many more videos can i make this week?

**use a clip you already need to estimate what another one will take.** grok shows usage as a percentage, and different activities spend it at different rates. [2] [3]

**if the meter already shows 100%, stop here.** another clip can spend prepaid credit. [3] if auto top-up is on, grok can charge your saved payment method when your balance gets low. [6] wait for the reset to avoid extra spending.

1. wait until the meter shows more than 1%. that's the minimum it displays after your first activity of the week. [3] write down the total percentage used.
2. make one clip in [grok chat](https://dusk.bot/guides/grok-video-generator). [2] leave other grok work until you've taken the second reading.
3. return to **usage** and write down the new total. [2] keep a note of the clip's length and resolution so you can compare similar clips.

say the meter goes from 40% to 45% after one clip. here's how to estimate what's left.

```
45 - 40 = 5 percentage points per clip
100 - 45 = 55 percentage points left
55 ÷ 5 = about 11 more similar clips
```

use your own readings and round down. the estimate assumes each clip costs the same and you spend nothing else. if the meter didn't move, you can't estimate from that clip. discard any pair that spans a weekly reset.

prefer a spreadsheet? enter the first reading in `a1` and the second in `a2`. include both percent signs. paste these three lines into `a3`, one formula per row.

```
=a2-a1
=100%-a2
=if(a3>0,int(a4/a3),"no estimate")
```

`a3` shows the share that clip used. `a4` shows what's left. `a5` gives you a rough count of additional clips, rounded down.

## why did grok give me 480p when i asked for 720p?

**grok automatically switches to 480p when you reach your plan's 720p cap.** [4] you can still get a finished clip at the lower resolution. [4]

grok doesn't publish a 720p clip count for each plan or say exactly when that cap resets. [4] the weekly usage bar alone can't tell you how many more 720p clips you'll get. [2] [4]

if you're making a set of videos for the same project, inspect the first file's resolution before requesting the rest. don't count on a credit purchase to restore 720p. grok promises extra usage without making a resolution guarantee. [4] [6]

## what's the grok video length limit?

**grok gives no maximum clip length by subscription plan in its app help**. [1] [2] to continue a video you've already made, select the three dots at its bottom right and choose **extend**. [2]

the published duration limits come from the developer api. they depend on what you're asking it to do. [5]

- **generate a new clip.** the api accepts 1 to 15 seconds and defaults to 8 seconds. [5]
- **use reference images.** the original `grok-imagine-video` model allows up to 10 seconds in reference mode. [5]
- **edit an existing video.** use `grok-imagine-video`. [5] the edit keeps the original duration, up to 8.7 seconds, and matches the input resolution up to 720p. [5]

for text or a starting image, `grok-imagine-video-1.5` generates native 1080p through the api. [5] its reference mode tops out at 720p. [5] don't use those api settings as a promise about your subscription.

## what can i do when my weekly allowance runs out?

**if the next clip can wait, leave it until your weekly reset.** without extra credit, paid features pause until then. [2] [6]

check your prepaid balance and monthly spending cap before buying credit. [6] if you've reached the cap, buying more credit won't restart video generation. [6]

- **finish a project today.** if the cap allows it and you need more credit, buy it on the web. [2] [6] open [billing & invoices](https://grok.com/dashboard/billing), then **additional usage credits → buy credits** for a one-time purchase. [6] purchases start at $5. [2] credits normally expire one year after purchase. [2]
- **run out most weeks.** compare [grok's plan limits](https://dusk.bot/ai-plans/grok-limits) against what you've spent on top-ups. grok says a larger plan costs less per action than repeatedly buying extra credits. [8]
- **avoid automatic charges.** on an individual plan, open **additional usage credits**, select your setting beside **auto top-up** and turn it off. [6] on a team plan, ask an admin to turn it off. [6] you can still spend credit you've already bought until you use it up or it expires. [6]

## questions

### when does the grok image limit reset on the free plan?

grok lists limited image generation on the free plan without giving a count or reset time. [1] [2] the separate free allowances it names in its reset instructions cover chat and voice. [2] don't use their reset times to schedule an image job.

### do longer videos or higher resolutions use more of my weekly allowance?

grok says a high-quality video uses far more of your allowance than a chat message. [2] it doesn't publish a weekly percentage per second or resolution. [2] [3] the original `grok-imagine-video` api does charge by length and resolution. output costs $0.05 per second at 480p and $0.07 per second at 720p. [7]

### how many images can i attach to one grok video?

on the grok website, you can attach up to 7 reference images when making a video. [2] click the **+** beside the message box to select files, or drag them into the chat. [2]

### why can't i make another video when i still have prepaid credit?

you may have reached your monthly spending cap. it counts the extra usage you consume. adding money doesn't raise it. [6] paid extras pause until next month unless the cap goes up. [6]

on an individual plan, open **billing & invoices → additional usage credits → monthly additional usage limit**. [6] on a team plan, ask an admin to change the team's cap. [6]

## sources

1. [grok personal plans and feature comparison](https://grok.com/pricing), checked 29 december 2026
2. [grok website and app faq on usage, images and video](https://docs.grok.com/grok/faq.md), checked 29 december 2026
3. [the x subscription weekly pool and reset countdown](https://docs.grok.com/x-subscription/usage-limits.md), checked 29 december 2026
4. [grok help on the 720p video cap](https://grok.com/help/imagine), checked 29 december 2026
5. [grok video generation api duration and resolution limits](https://docs.grok.com/developers/model-capabilities/video/generation.md), checked 29 december 2026
6. [the x subscription prepaid balance and spending controls](https://docs.grok.com/x-subscription/prepaid-balance.md), checked 29 december 2026
7. [grok imagine video api pricing by resolution](https://docs.grok.com/developers/models/grok-imagine-video), checked 29 december 2026
8. [grok help on upgrading versus buying extra credits](https://grok.com/help/usage-and-limits), checked 29 december 2026

## read next

- [**can chatgpt make videos?** gifs in chat, realistic video by plugin.](https://dusk.bot/guides/can-chatgpt-make-videos)
- [**why does grok say “high demand” and how long should i wait?** a busy server or your weekly limit.](https://dusk.bot/guides/grok-high-demand)
- [**why is grok not working?** save your prompt before you reload.](https://dusk.bot/guides/grok-not-working)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
