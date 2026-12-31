---
title: "Grok not working? What to fix and when to wait"
description: "Is Grok down or did one chat stall? Match the error to a fix, pick up an unfinished reply and find out when your usage resets."
url: https://dusk.bot/guides/grok-not-working
---

# why is grok not working?

check our live grok status page or the official [status.x.ai](https://status.x.ai) first. [8] if there's an outage, wait for it to clear. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/grok-not-working#how-made)

save your long prompt in a note before you reload. if you see a wait card, let it resume. [9] if you see a limit, check its reset time. [9] if only one long chat keeps stalling, try your question in a fresh chat. [3]

## is it grok or just me?

at capacity, grok shows a wait card that resumes on its own. [9] a usage limit card tells you when your limit resets. [9]

| what you see | possible cause | what to do first |
| --- | --- | --- |
| “grok was unable to finish replying” [3] | a stalled thread or an outage | wait briefly, then retry |
| “high demand” [2] | heavy traffic | let a wait card resume on its own. [9] if the request failed, [wait a few minutes before retrying](https://dusk.bot/guides/grok-high-demand). [2] |
| limit reached [1] | a free limit or your paid weekly allowance | read the reset time on the card. [9] on a paid plan, open **Settings → Usage**. [1] |
| blank page [1] [2] | a browser session problem | try a private window |
| app won't open [1] [2] | an outdated app | restart, then look for updates |
| only grok in x fails [2] | an x app problem | reopen x and update it |

see also: [is grok free?](https://dusk.bot/guides/is-grok-free)

## how do i pick up an unfinished reply?

**keep the last complete sentence.** users report seeing “grok was unable to finish replying” in long chats and during outages. [3] the message alone can't tell you which happened. [3]

give it a moment. if you still see part of the reply, look for the option to retry or regenerate it. [3] the message itself suggests trying later or picking a different model. [3]

if the same thread stalls again, copy the key details into a fresh chat. [3] bring over your original question, any decisions you made and the last complete sentence. put this above your notes.

```
pick up where the reply stopped. keep the decisions in my notes. write only the part after the last complete sentence. if you're missing a detail, ask for it first.
```

if the question involves several large files, split it into follow-ups. [1] for example, ask for the delivery dates in each order first. then ask which orders arrive after the event.

## why is grok not loading in the app or on the web?

**start with the app or browser that failed.** spacexsi recommends these fixes for sign-in and activation problems. [1]

**in the grok app**

1. restart the grok app. [1] if it still won't open, look for an update and try the website in the meantime. [2]
2. if you can get into the app, log out. sign back in the same way you did when you subscribed. [1] [6]
3. clear the app cache if your device offers that option. [1]
4. still stuck? delete the app, install it again and sign in to the same account. [1]

**on the web**

1. clear your browser cache. [1] [3] clearing cookies can sign you out of x, so leave cookies unchecked if you only want to clear the cache. [3]
2. in chrome, open **Settings > Privacy and security > Clear browsing data**. [3] select **Cached images and files**, choose a time range and click **Clear data**. [3]
3. open [grok.com](https://grok.com) in a private window in chrome or edge. [1] if it loads there, a browser extension could be interfering in your regular window. [2]

if the site opens but you can't get past the sign-in screen, follow the [grok login steps](https://dusk.bot/guides/grok-login) for your sign-in method.

see also: [chatgpt not working](https://dusk.bot/guides/chatgpt-not-working)

## when should i stop retrying?

**use the exact reset time if you've spent your weekly allowance.** [1] open **Settings → Usage** on the web or your phone for your weekly reset date and time. [1]

free chat and voice limits reset on their own schedule. [1] you may still have free usage after your paid allowance runs out. [1]

barely used chat? if you've unified your grok build account, look under **Cursor** for terminal and desktop usage. [5] see [grok usage limits](https://dusk.bot/ai-plans/grok-limits) for what counts toward your weekly allowance. [5]

to stay within your included allowance, wait for the reset. further use can spend prepaid credits. [5] if you turned on **Auto Top Up**, grok can buy more when your balance runs low. [1]

## where do i report a grok problem?

**if only x fails, contact x.** use its help center or message @premium on x. [1] spacexsi provides grok inside x, but x runs its own service. [1]

for a grok bug, open **Settings** in the app and choose **Report a Problem**. [4] to reach a person, use the **Contact support** form in [grok help](https://grok.com/help/troubleshooting). [4]

spacexsi asks for your account email, platform, browser and operating system. [1] send your account email through the private support form. never put it in a public post on x.

include a screenshot or a conversation share link. [1] crop out private details before you send a screenshot. read the conversation before sharing a link. only send it if you're comfortable sharing its contents with support and the engineering team. [1]

copy this into the private support form and fill in the blanks.

```
my grok account email is ___.
i'm using grok on web / ios / android.
my browser and operating system are ___.
when i ___, grok shows ___.
in a new chat, ___.
in a private window, ___.
```

## questions

### why does grok ask me to upgrade when i already paid?

first, sign in with the account you bought it with. [6] if you bought through an app store, confirm the plan shows as active there and in grok. [1] for a web purchase, review your grok billing details. [1]

if you used apple's hide my email, choose **sign in with apple**. [1] typing the relay address into the email field won't bring up the subscription. [6]

### why does grok say “tap to retry” when i attach a file?

look at the file size first. [1] grok allows up to 150 mb per file for most documents, images, audio and code. [1] limits can vary by platform and plan. [1] try a smaller copy or convert a document to pdf or plain text. [1]

### does leaving voice mode open use up my allowance?

yes. on paid plans, an open voice call counts against weekly usage even while you're quiet. [1] tap the **x button** when you're done speaking. [1]

### what if every chat fails but there's no outage listed?

try grok.com and the app, or another browser or device. [2] if both fail and you see no limit or wait card, try switching from wi-fi to mobile data. [7] if grok still won't respond, report the error to grok support. [4] include the time it happened and what you tried.

## sources

1. [spacexsi's grok faq on app fixes, usage and support](https://docs.grok.com/grok/faq.md), checked 29 december 2026
2. [windows report on grok loading problems and high demand](https://windowsreport.com/how-to-fix-grok-not-working-something-went-wrong-error/), checked 29 december 2026
3. [grokipedia on user reports of unfinished replies and ways to resume](https://grokipedia.com/page/Grok_Could_not_complete_reply_error), checked 29 december 2026
4. [grok help on reporting a problem and contacting support](https://grok.com/help/troubleshooting), checked 29 december 2026
5. [spacexsi on weekly usage, reset times and additional charges](https://docs.grok.com/x-subscription/usage-limits.md), checked 29 december 2026
6. [grok help on account access and missing subscriptions](https://grok.com/help/account-and-billing), checked 29 december 2026
7. [technipages on switching connections when grok returns errors](https://www.technipages.com/how-to-fix-grok-ai-not-working/), checked 29 december 2026
8. [the official grok and xai status page](https://status.x.ai), checked 29 december 2026
9. [what happens when grok reaches capacity](https://grok.com/product/grok/changelog), checked 29 december 2026

## read next

- [**how much does grok cost?** when to pay for a year of grok.](https://dusk.bot/ai-plans/grok)
- [**is grok better than gemini?** pick the one closest to your information.](https://dusk.bot/vs/grok-vs-gemini)
- [**what is the grok video limit?** how many clips can you still make this week.](https://dusk.bot/guides/grok-video-limit)
- [**how do i use grok for the first time?** four prompts for your first ten minutes.](https://dusk.bot/guides/how-to-use-grok)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
