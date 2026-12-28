---
title: "Why is my ChatGPT not working? Fixes by error message"
description: "Find out if ChatGPT is down, match your error message to a fix and troubleshoot a blank screen, failed login or frozen app on iPhone and Android."
url: https://dusk.bot/guides/chatgpt-not-working
---

# why is my chatgpt not working?

**check chatgpt’s live status first and wait if an outage matches your problem.** [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-not-working#how-made)

otherwise, try the same device on another network, then open a private browser window. [1] if switching networks helps, look at your connection. if only the private window works, look at extensions and cookies.

## what does my chatgpt error message mean?

**the wording tells you where to start.** openai reports login, conversations and file uploads separately. an outage can affect one feature while the others work. its overall figures also cover different plans and models, so a green status doesn’t rule out trouble with yours. [2]

| message on screen | what it means | first thing to try |
| --- | --- | --- |
| Something went wrong. [1] [4] | a temporary problem at openai or on your device | refresh the page. if you’re signing in, wait at least 60 seconds before trying again. |
| A network error occurred. [1] | your device can’t keep a reliable connection to chatgpt | temporarily turn off your personal vpn or proxy. try the same device on another network. |
| An error occurred while connecting to the websocket. [1] [5] | chatgpt can’t keep its live connection open | temporarily turn off your personal vpn or proxy. try another browser. on work wi-fi, ask your network team about websocket connections. |
| There was a problem preparing your chat. [1] | an extension or content filter may be interfering with the page | open chatgpt in a private window with extensions off. |
| There was an error generating a response. [1] | chatgpt failed to finish an answer | select **Regenerate**. |
| Thinking… / Generating… / Working… [1] | the reply hasn’t finished | wait 30 to 60 seconds, then select **Stop generating** → **Regenerate**. |
| We detect suspicious activity. / Unusual Activity Detected [1] | openai detected traffic that looks unusual or automated | temporarily turn off your personal vpn or proxy. restart your browser or device and make sure nobody else uses your account. |
| You’ve reached the maximum length for this conversation [1] | that conversation is full, even on a paid plan | select **New chat** and bring over your latest draft and decisions. |
| Download failed / File Not Found [1] | the file link may have expired | ask chatgpt to make the file again and download it promptly. |
| Phone number required [1] | the windows or mac app is asking you to verify a number | follow the prompts with a mobile number from a supported country or region. |

see also: [chatgpt without login](https://dusk.bot/guides/chatgpt-without-login)

## what if chatgpt won’t load at all?

**give yourself ten minutes and change one thing at a time.** for a blank screen, first try a hard refresh with `Cmd + Shift + R` on mac or `Ctrl + Shift + R` on windows. [1]

if work or school manages your device or network, ask your administrator before changing vpn, proxy, dns, extension or cookie settings. [4] [5]

1. **try another network.** switch from wi-fi to mobile data on the same phone or connect your computer to a phone hotspot. if chatgpt loads, investigate the original network first. [5] if you use a personal vpn, proxy or secure dns tool, temporarily turn each one off in turn and reload. if that works, you’ve narrowed down the cause. [1]
2. **open a private window.** sign in to the same account. if it works there, something in your usual browser profile may be interfering. [4]
3. **try extensions one at a time.** in desktop chrome, open **More** → **Extensions** → **Manage extensions**. temporarily turn off a content blocker and reload. turn it back on before trying the next one. if the error follows one switch, you’ve narrowed it down. [1] [6]
4. **clear cookies for `chatgpt.com` only.** before clearing cookies, look under **Settings** → **Account** in chatgpt if you’re still signed in. note the email you’ll need to get back in. it can differ from the address on your receipts. [4] sign in again. if that works with your extensions back on, saved site data was a likely cause. [1]
5. **update the app.** if the web version works, install any available chatgpt update and repeat the same action in the app. note whether it still fails there. [3]
6. **try another device.** keep the account and network the same. if it works, focus on the first device. if both fail across different networks too, save those results for support. [1] [5]

**where to clear just those cookies**

- in chrome on a computer, open **More** → **Settings** → **Privacy and security** → **Third-party cookies** → **See all site data and permissions**. search for `chatgpt.com` and select **Delete** beside it. confirm with **Delete**. [7]
- in safari on mac, open **Safari** → **Settings** → **Privacy** → **Manage Website Data**. select `chatgpt.com` and click **Remove**. leave **Remove All** alone. [8]

see also: [best chatgpt apps](https://dusk.bot/guides/best-chatgpt-apps)

## why does chatgpt open but never finish a reply?

**wait 30 to 60 seconds, then stop the reply and ask for it again.** the buttons are **Stop generating** and **Regenerate**. [1]

1. select **New chat** and resend your prompt. [1]
2. if it stalls again, hard refresh the page or reload the desktop app. sign out of chatgpt and sign back in. [1]
3. open a private browser window with extensions off. temporarily turn off any personal vpn, proxy or secure dns service. [1]
4. try another browser, network or device. look for an outage affecting conversations. [1] [2]

if the old chat still opens, keep your latest draft handy. here’s a prompt to pick up the work in **New chat**. [1]

```
i’m working on [goal]. here’s my latest draft: [paste draft]. we’ve already decided [decisions]. please continue from [next step] and keep [important details] unchanged.
```

if replies arrive eventually, see [why chatgpt is slow](https://dusk.bot/guides/why-is-chatgpt-so-slow). if the screen mentions suspicious traffic, follow the [unusual activity guide](https://dusk.bot/guides/chatgpt-unusual-activity).

## why isn’t the chatgpt app working on my iphone?

**close and reopen the app, then try the same account in safari.** if safari works, look for a chatgpt update in the app store and an ios update on your phone. [3] [5]

- **google sign-in says cookies are disabled.** open the iphone’s **Settings** → **Apps** → **Safari** → **Advanced**. turn off **Block All Cookies** and try google sign-in again. [4]
- **you signed up with apple.** choose **Continue with Apple** with the original apple account. if you used **Hide My Email**, chatgpt may know you by an address ending in `@privaterelay.appleid.com`. [4]
- **you see `DeviceCheckError`.** make sure the date, time and time zone are right. use automatic date and time if available, then reopen chatgpt. [3]

## why does chatgpt say something went wrong on android?

**if it happens during sign-in, the google play store itself may need an update.** open google play, tap your profile picture, then **Settings** → **About** → **Update Play Store**. allow a few minutes for any update to install and retry. [4]

if the message says **Update Google Play services**, use the link in that message instead. google play services and the store are separate. [4]

if the sign-in window won’t open or finish, update chrome. open **Settings** → **Apps** → **Default apps** → **Browser app** → **Chrome**. the names can vary by phone. openai also supports brave for android sign-in. [4]

if the app freezes after you sign in, close it and install any chatgpt update from google play. try the same action on the web and note the difference. [3]

## why does chatgpt work at home but fail at work or school?

**ask someone on the same wi-fi if the same action fails for them.** tell your network team whether it works on mobile data. those two results help separate a device problem from a network problem. [5]

chatgpt can load the conversation but lose the connection that carries updates. if uploads alone fail, the network team has a different address to investigate. [5]

send the relevant lines to your administrator. [5]

```
chatgpt fails when i [action] on [network]. the error reads [exact wording]. on mobile data, [result]. others on the same wi-fi report [result].

for stalled replies, could you look at websocket connections to wss://ws.chatgpt.com over tcp port 443, including idle timeouts?

for failed uploads, could you look at access to *.oaiusercontent.com?
```

## what should i collect before contacting openai support?

**save the exact error, the time it happened and a way to repeat it.** open the chat bubble at the bottom right of `help.openai.com` and fill in the details below. [9]

```
account email and sign-in method: [email and method]
plan and workspace, if applicable: [details]
date, time and time zone: [when]
device and operating system: [details]
browser or app and version: [details]
what i did: [steps]
what happened: [exact error or screen behaviour]
what worked and what failed: [other network, private window, app, other device]
```

crop personal details out of screenshots. never send a password or one-time code. if support asks for a browser network log, called a har file, remove sensitive information before sharing it privately. [9]

## questions

### why does chatgpt say wrong authentication method?

**try the sign-in method you used when you created the account.** if you registered with google, select **Continue with Google** and choose the same google account. using another email or provider can create a separate account. openai doesn’t automatically merge them. [4]

### will deleting saved memories fix a chat memory full error?

**no.** on the free plan, **Chat memory full** or **Context window full** means the conversation has run out of room. deleting saved memories won’t help. if chatgpt offers a summary, use it to start a new chat and bring over any missing details. [10]

### why can’t i use chatgpt even though i have weekly usage left?

**plus and business standard accounts with shared usage need allowance left in both the five-hour and weekly periods.** open **Settings** → **Usage** for reset times. pro 100, pro 200, pro 500 and business premium have a weekly shared limit only. [11]

on pro, a notice may name a model or feature limit. check the reset time in that notice. you can still start a new text chat on **Instant** while you wait. it doesn’t use your shared allowance. see [chatgpt usage limits](https://dusk.bot/ai-plans/chatgpt-limits) for how codex counts. [11]

### chatgpt froze while sending an email. should i try again?

**look in the connected email account’s sent folder first.** a frozen reply leaves the outcome unclear. if the email went out, sending the request again could send a duplicate. if you can’t confirm what happened, stop before retrying. [12]

## sources

1. [openai help on chatgpt error messages, blank screens and stuck replies](https://help.openai.com/en/articles/7996703-troubleshooting-chatgpt-error-messages), checked 29 december 2026
2. [openai status and how it reports availability](https://status.openai.com/), checked 29 december 2026
3. [openai help on troubleshooting the chatgpt mobile app](https://help.openai.com/en/articles/7910461-troubleshooting-the-chatgpt-mobile-app), checked 29 december 2026
4. [openai help on signing in to chatgpt on the web, iphone and android](https://help.openai.com/en/articles/7426629-why-cant-i-log-in-to-chatgpt), checked 29 december 2026
5. [openai network recommendations for chatgpt on the web and in apps](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps), checked 29 december 2026
6. [google on managing chrome extensions](https://support.google.com/chrome/answer/2664769?hl=en), checked 29 december 2026
7. [google on deleting cookies for one website in chrome](https://support.google.com/chrome/answer/95647?co=GENIE.Platform%3DDesktop&hl=en), checked 29 december 2026
8. [apple on clearing website data in safari on mac](https://support.apple.com/en-us/guide/safari/sfri11471/mac), checked 29 december 2026
9. [openai on contacting support and sharing diagnostic information](https://help.openai.com/en/articles/6614161-how-can-i-contact-support), checked 29 december 2026
10. [openai help on full conversations and the short message test](https://help.openai.com/en/articles/20001639-why-does-chatgpt-say-context-window-full-or-chat-memory-full), checked 29 december 2026
11. [openai on shared usage limits for chatgpt and codex](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits), checked 29 december 2026
12. [openai help on incomplete actions in connected apps](https://help.openai.com/en/articles/20001497-troubleshooting-plugins-and-apps-in-chatgpt), checked 29 december 2026

## read next

- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
