---
title: "Google Assistant vs Gemini on Android and at home"
description: "Find out where Google Assistant still works, which voice commands Gemini can handle and what to do when your morning routine stops working."
url: https://dusk.bot/vs/google-assistant-vs-gemini
---

# is gemini replacing google assistant on all my devices?

gemini has replaced google assistant on most android phones, and you can't switch back. [2] [13]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/vs/google-assistant-vs-gemini#how-made)

google announced a september 3, 2026 start for the rollout and expected it to take several weeks. [1] speakers and smart displays can still run assistant. google plans their move to gemini for home in august 2027. [8]

## the short version

### pick a device that still runs google assistant if

- you rely on interpreter mode there. gemini on android lacks that mode. [3]
- you want podcasts or news by voice. google lists both as not supported in gemini on android yet. [3]

### pick gemini on android if

- you want to search gmail or drive with gemini history on and google workspace connected. [3] [11]
- you want to talk through an idea and ask follow-up questions in gemini live. [4]

see also: [gemini in google messages](https://dusk.bot/guides/gemini-in-google-messages)

## which everyday commands still work?

|  | google assistant | gemini on android |
| --- | --- | --- |
| set a timer [4] [12] | by voice | by voice |
| make a call [3] [5] | call a contact by voice | call through a connected app |
| turn on the lights [3] [5] [10] | by voice or in a routine | by voice with google home connected |
| start a routine [3] [5] [10] | say the trigger phrase | say or type it with google home connected |
| play music [3] [4] [5] | songs and radio stations | songs from supported providers, no radio stations |
| work offline [6] | some phone settings by voice | some of those commands are missing |
| use the lock screen [3] | handles hey google on a locked pixel tablet | texts with hey google, voice match and lock screen access on. some replies require unlocking |

## where did the switch to google assistant button go?

**google removed the shortcut from gemini's account menu.** [2] by september 28, 2026, 9to5google found it missing with google app 17.60 stable and 17.62 beta. [2]

if you want to [turn off gemini](https://dusk.bot/guides/turn-off-gemini), you can still choose what happens when you reach for your phone.

menus vary by phone. [13]

- **stop the power button opening gemini.** try **settings → system → gestures → press & hold power button** or search settings for `power`, `side button` or `gesture`. [13]
- **remove the default assistant.** try **settings → apps → default apps → digital assistant app → default digital assistant app → none** or search settings for `digital assistant app`. [13] you can also choose another assistant app there. [13]
- **stop voice activation alone.** in gemini, open **menu → your profile picture → settings → talk to gemini hands-free** and turn off **hey google**. [13]

see also: [gemini gems](https://dusk.bot/guides/gemini-gems)

## where does google assistant still work?

**in a car, it matters which device runs the software.** [7] android auto follows your phone. cars with google built-in kept assistant after the mobile cutoff, though some cars already offer gemini. [7]

- **watches and headphones.** the phone rollout included paired wear os watches and compatible headphones or earbuds. [7]
- **tvs.** some tvs still answer hey google through assistant. [10] the september change left tvs alone. [7] google gave no single tv cutoff date in its announcement. [4]
- **speakers and smart displays.** the upgrade is free, but it doesn't happen by itself. if you never upgrade, google says its own speakers and displays stop working once assistant is discontinued, and other brands' may too. [8]
- **the whole home moves.** the change applies across your household, and android authority reports you can't reverse it. [9] check compatibility first. after the switch, some third-party speakers may keep limited assistant support, and sonos commands can stop working. [9]

before you move your home over, look for **google home → profile picture → home settings → set up gemini for home**. if the banner is missing, look for **early access** at the bottom of home settings. [9]

## why did my good morning routine stop working?

**if the lights come on but the news never plays, the routine has already started.** google lists news among the services missing from gemini on android. [3]

1. use the same personal google account in gemini and google home. [10] work and school accounts can't connect google home. [10]
2. ask gemini to turn on a light and follow the connection prompts. [10] if none appear, add `@google home` to your request. [10]
3. type the phrase you normally say, such as `good morning`. [3] [5]
4. if typing works, look at voice activation first. turn on **hey google** under **voice match** and follow the setup prompts. [3]
5. if neither speaking nor typing works, gemini may not support the starter. [3] try a **quick action** button in google home, a community tip reported by the droid guy. [10]
6. if only part of the routine runs, listen for the action gemini says it can't handle. [3] try that action separately.

an alarm step that asks you what time you meant needs a reply. gemini can't carry on that exchange inside a routine. [3] leave that step out and set the alarm separately.

there's another easy mistake. if you hear the forecast but the chart disappears, the weather step worked. gemini now gives routine answers in voice and text only. [3]

## what does gemini do better on a phone?

**you can ask about something on your screen without describing it first.** [3] open a recipe in chrome, bring up gemini and tap **ask about screen or ask about page**. [3]

try this request while the recipe is open.

`which ingredients do i need to divide between steps? list when to use each part.`

then ask `what can i prepare while the oven heats up?` gemini supports follow-up questions in the same conversation. [3]

for a recipe on paper, tap **camera** in gemini and take a photo. [3] compare the quantities in the answer with the original before you start. gemini can get details wrong. [3]

## what happens to my voice after hey google?

**in standby, google assistant sends none of your speech to google.** [3] it still listens for the wake words on gemini's behalf. after voice match recognizes you, assistant sends your request to google's servers. [3]

a similar voice or recording can fool voice match. [3] consider that before allowing texts from a locked phone.

a similar sound can wake it by mistake. with **keep activity** on, google saves those accidental requests in gemini apps activity too. [3] with it off, accidental requests stay out of that history. [3]

your voice model lives on the devices where you use voice match. google may temporarily send the model and detected audio to its servers for comparison. it deletes the model and comparison data there immediately afterward. [3]

chat history has a different rule. even with history off, google keeps new chats for around 2 months. [11]

to stop training, turn off **chat content** and the audio, gemini live videos and screenshares setting in **gemini history**. [11] with chat content on, google still trains on gemini live transcripts. [11] sending feedback can be an exception to both settings. [11]

for gemini for home recordings, turn off the separate setting in **google home history**. [11]

## how we checked

we read google's help pages and the rollout reports on december 29, 2026. we used google's notice for the start date and the september reporting for when the menu disappeared. [1] [2] the comparison covers the gemini mobile app. gemini for home has its own rollout. [8]

## questions

### do i have to teach gemini my voice again?

no, if you already used hey google and voice match with assistant on android. gemini can use that setup straight away. [3] if you delete your voice match model, you'll need to set it up again. [3]

### why do i still hear google assistant on my pixel tablet?

even with gemini as your primary assistant, a locked pixel tablet uses google assistant for hey google. [3] that includes hub mode. a request for your calendar or email needs you to get past the lock screen. assistant can then pass the request to gemini. [3]

### can a child use hey google with gemini?

hey google and voice match with gemini are unavailable for supervised accounts. [3] voice activation also depends on the language and country. [3]

### how do i delete the recordings from voice match setup?

open `g.co/assistant/enrollment-clips` to find or delete the clips you recorded during setup. [3] to remove the voice model from your device too, choose **delete voice match model** in voice match settings. [3]

## sources

1. [google assistant help, mobile removal notice and rollout timing](https://support.google.com/assistant/thread/457649886?hl=en), checked 29 december 2026
2. [9to5google, disappearance of the switch to google assistant shortcut](https://9to5google.com/2026/09/28/google-assistant-gemini-android/), checked 29 december 2026
3. [google gemini help, mobile commands, routines and voice privacy](https://support.google.com/gemini/answer/14579631?hl=en), checked 29 december 2026
4. [google, the move from assistant to gemini on mobile](https://blog.google/products-and-platforms/products/gemini/google-assistant-gemini-mobile/), checked 29 december 2026
5. [how-to geek, everyday calls, music and morning routines with assistant](https://www.howtogeek.com/i-ditched-google-assistant-for-gemini-and-the-change-caught-me-off-guard/), checked 29 december 2026
6. [android headlines, offline phone commands missing from gemini](https://www.androidheadlines.com/2026/09/google-assistant-killed-android-gemini.html), checked 29 december 2026
7. [how-to geek, which cars, watches and tvs the mobile change covered](https://www.howtogeek.com/google-assistant-shuts-down-on-android-in-september/), checked 29 december 2026
8. [google home help, the move to gemini for home on speakers and displays](https://support.google.com/googlehome/answer/18957422?hl=en), checked 29 december 2026
9. [android authority, household upgrade steps and third-party speaker support](https://www.androidauthority.com/google-assistant-to-gemini-upgrade-3741873/), checked 29 december 2026
10. [the droid guy, voice timers, tv support and google home troubleshooting](https://thedroidguy.com/google-assistant-gone-android-gemini-1288260), checked 29 december 2026
11. [google gemini privacy hub, chat training, recordings and feedback](https://support.google.com/gemini/answer/13594961?hl=en), checked 29 december 2026
12. [google, comparing gemini with google assistant and setting timers by voice](https://gemini.google/assistant/#comparing-gemini-with-google-assistant), checked 29 december 2026
13. [google help on switching back to google assistant](https://support.google.com/gemini/answer/16938321?hl=en), checked 29 december 2026

## read next

- [**is grok better than gemini?** pick the one closest to your information.](https://dusk.bot/vs/grok-vs-gemini)
- [**claude vs chatgpt vs gemini vs grok** one pick per job and a pair worth keeping.](https://dusk.bot/vs/claude-chatgpt-gemini-grok)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)
- [**is google ai mode the same as gemini?** notebook sources sync. chats stay separate.](https://dusk.bot/vs/google-ai-mode-vs-gemini)
- [**google ai vs chatgpt** when to search and when to stay in chat.](https://dusk.bot/vs/google-ai-vs-chatgpt)
- [**when should i use notebooklm vs gemini?** one notebook, two ways to ask.](https://dusk.bot/vs/notebooklm-vs-gemini)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
