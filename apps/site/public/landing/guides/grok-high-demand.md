---
title: "Grok high demand error or usage limit? How to tell"
description: "See which Grok message clears on its own, where to find your reset time and which X Subscription plan offers priority at peak times."
url: https://dusk.bot/guides/grok-high-demand
---

# why does grok say “high demand” and how long should i wait?

grok’s “high demand” message usually means the service is too busy to answer right now. [1] it doesn’t prove you’ve hit your account limit. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-high-demand#how-made)

if grok shows a wait card, let it resume on its own. [3] a usage limit card tells you when you can try again. [3]

## which message do you see in grok?

spacexsi’s faq and usage help don’t explain the exact “high demand” wording or give a retry time for it. [4] [5]

| on screen | what it means | what to do | how long to wait |
| --- | --- | --- | --- |
| “high demand” or “under heavy usage” [1] [2] | likely congestion | look for an outage | no fixed time |
| wait card [3] | grok is at capacity | let grok resume | automatic, no estimate |
| “limit reached” with a reset time [2] [3] | your usage cap | pause requests | until the reset shown |
| “tap to retry” on a file [4] | upload failed | try a smaller file | no delay given |

## what should i try when grok is under heavy usage?

**if your request failed outright, save the prompt before you retry.** a wait card can pick up where grok stopped without another submission. [3]

1. **look for an outage.** check our live grok status page or the official one at [status.x.ai](https://status.x.ai). [9] if an incident matches the time your chat stopped working, wait for an update. if everything looks operational, grok can still be busy. [8] try the next step.
2. **try a lighter task in fast mode.** open the model picker and choose **fast** if you see it. [3] try a short text request. on a mac, `Cmd+/` opens the picker. [3] with a keyboard, `Shift+Tab` cycles through modes in the message box. [3]
3. **start a new chat.** try a short version of your original question that needs no files or earlier messages. on 12 june 2026, roboin reported that even resending the same message worked in the android app. [1] that's one person's experience with an immediate retry.
4. **see if only one app is busy.** roboin says traffic can differ between grok.com, the grok app and grok inside x. [1]
5. **come back later.** if the short request fails too, put the original prompt aside. roboin recommends waiting after an unsuccessful retry and gives no fixed interval. [1]

if the short request works, go back to the original job. for complex uploads, grok suggests asking separate follow-up questions. [4]

## where can i see my grok usage and reset time?

**if you have a paid plan, open Settings → Usage on the web or mobile.** [4]

the percentage tells you how much of your weekly allowance you’ve **used**. [4] look for your weekly reset date and time and any extra usage credits you have left. [4]

the free tier’s chat and voice limits reset separately from the paid weekly allowance. [4] if you see a usage limit card, follow the reset time on that card. [3]

on the x subscription, eligible work in grok and grok build draws from the same weekly allowance. [6] a long coding task can use far more of it than a chat message. [4]

for a breakdown of what used your allowance, see [grok’s weekly limits](https://dusk.bot/ai-plans/grok-limits).

grok rounds the countdown up to whole days. [6] “it resets in 1 day” can mean less than 24 hours remain. [6] use the date and time in **usage** to decide when to return. [4]

see also: [claude usage limits](https://dusk.bot/ai-plans/claude-limits)

## will paying for grok stop the high demand error?

**ultra is the only personal plan that lists priority access at peak times.** [7] the [pricing table](https://grok.com/pricing) gives no plan a maximum wait or a guarantee that every request will go through. [7]

- **plus and premium** include different amounts of weekly usage. [6] [7] neither lists a peak-time benefit. [7]
- **super** costs $100 a month and lists faster responses at peak times. [7]
- **ultra** costs $200 a month and lists priority access at peak times. [7]

if you regularly run out before your reset, compare [grok’s weekly limits](https://dusk.bot/ai-plans/grok-limits). extra credits pay for usage beyond your included allowance. [6] spacexsi makes no promise that buying credits will get a waiting chat moving. [6] [7]

see also: [is grok free?](https://dusk.bot/guides/is-grok-free)

## where did the 24-hour wait come from?

**spacexsi gives no 24-hour wait for high demand.** [4] [5]

piunikaweb described a disruption that had lasted about a day in april 2026. [2]

in april 2026, piunikaweb’s dwayne cubbins reported that text requests failed for both paying and nonpaying users. [2] the high demand notice suggested upgrading for priority access. [2]

in an update on 24 april, cubbins said some people on the free tier now saw “limit reached” instead. [2] reddit users reported 24-hour reset timers for auto and fast modes. [2] those reports give you no deadline for a high demand warning.

## what if grok keeps showing high demand all day?

**open feedback in grok if the warning keeps coming back.** [3] you can ask for a reply from the support team. [3] include your account email, platform, browser or operating system and a screenshot. [4]

if the warning appeared on a text request, you can send this with the screenshot.

```
grok showed “high demand” when i sent a text prompt. can you tell whether grok was at capacity or whether i reached a limit on my account?
```

add the time and time zone, the mode you chose and what happened in a fresh chat. if the app also fails to load or sign you in, follow the [grok troubleshooting steps](https://dusk.bot/guides/grok-not-working).

spacexsi shares bug reports with its engineering team and gives no guaranteed time for a fix. [4]

## questions

### why does my grok usage already say 1% after a reset?

on a paid plan, the meter displays a minimum of 1% after your first activity of the new week. [6] that reading alone doesn't tell you how much your first message cost. [6]

### can grok show high demand when i still have usage left?

yes. a busy service can delay a request even if your plan still has room. [1] [3] the weekly meter shows how much you’ve used. it doesn’t tell you how busy grok is right now. [4]

### can paying users get the same warning?

yes. on 12 june 2026, roboin reported seeing the warning in the android app while paying for the older x premium plan. [1] even the current ultra plan promises priority at peak times without promising immediate access. [7]

## sources

1. [roboin on the high demand message and an android retry, updated 12 june 2026](https://roboin.io/article/en/2026/04/24/grok-high-demand-error-causes-and-fixes/), checked 29 december 2026
2. [piunikaweb on the april 2026 disruption and the later limit reached reports](https://piunikaweb.com/2026/04/22/grok-high-demand-heavy-usage-error/), checked 29 december 2026
3. [grok changelog on capacity cards, usage limits and keyboard shortcuts](https://grok.com/product/grok/changelog), checked 28 december 2026
4. [spacexsi faq for the grok website and apps](https://docs.grok.com/grok/faq.md), checked 29 december 2026
5. [grok help on usage and limits](https://grok.com/help/usage-and-limits), checked 29 december 2026
6. [the x subscription weekly allowance, reset countdown and extra usage](https://docs.grok.com/x-subscription/usage-limits.md), checked 29 december 2026
7. [grok personal plans and peak-time benefits](https://grok.com/pricing), checked 29 december 2026
8. [data studios on high demand while grok’s status shows operational](https://www.datastudios.org/post/grok-is-under-high-demand-what-the-message-means-why-it-appears-and-what-it-usually-indicates), checked 29 december 2026
9. [the official grok and xai status page](https://status.x.ai), checked 29 december 2026

## read next

- [**what is the grok video limit?** how many clips can you still make this week.](https://dusk.bot/guides/grok-video-limit)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**what are gemini's usage limits and when do they reset?** find your reset time before buying credits.](https://dusk.bot/ai-plans/gemini-limits)
- [**how much does grok cost?** when to pay for a year of grok.](https://dusk.bot/ai-plans/grok)
- [**is supergrok worth it?** your old plan may already cover grok bot.](https://dusk.bot/ai-plans/is-supergrok-worth-it)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
