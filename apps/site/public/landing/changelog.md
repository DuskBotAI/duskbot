---
title: "what's new / dusk bot"
description: "Every dusk bot release, newest first: what changed and what got fixed."
url: https://dusk.bot/changelog
---

# what's new

every release of dusk bot, newest first.

## 0.2.51

29 december 2026

New AI models show up by themselves, safer Claude updates, and Android notifications you can answer

#### everywhere

- New AI models show up in your picker by themselves soon after they come out, without an app update. [#822](https://github.com/DuskBotAI/duskbot/pull/822)
- Updating Claude from the app changes the copy your bots really use, on your own server too. If something goes wrong, the old one comes back. [#827](https://github.com/DuskBotAI/duskbot/pull/827)
- When Claude turns down the model you picked or is overloaded, your bot goes on with the next one that costs no more, and says so. [#827](https://github.com/DuskBotAI/duskbot/pull/827)
- ChatGPT connects on computers where installing it kept failing: on Windows with Git's tools, and on a Mac or Linux computer without npm. [#835](https://github.com/DuskBotAI/duskbot/pull/835)
- Scrolling back through a long chat keeps your place. It no longer jumps or lands on an almost empty screen. [#845](https://github.com/DuskBotAI/duskbot/pull/845)
- New chats start lighter: bots load the tools they rarely need only when they need them, which uses less of your plan. [#812](https://github.com/DuskBotAI/duskbot/pull/812)
- Voice calls work on phones, and a pasted image is attached once. [#782](https://github.com/DuskBotAI/duskbot/pull/782)
- Claude and Pi bots ask before they click, type or act on your computer or phone, unless you gave them full access.
- Gemini CLI bots can use their computer and your team's tools. [#810](https://github.com/DuskBotAI/duskbot/pull/810)
- A bot's browser on a shared computer that is asleep says so, and wakes it when you open it. [#810](https://github.com/DuskBotAI/duskbot/pull/810)
- Bots you move from your computer to a server or a cloud keep working: they switch to Auto by themselves. [#810](https://github.com/DuskBotAI/duskbot/pull/810)
- New bots stay on the same AI when the model they were set to is gone. [#827](https://github.com/DuskBotAI/duskbot/pull/827)
- Long chats stay quick when you switch between versions of an answer or open the Library. [#810](https://github.com/DuskBotAI/duskbot/pull/810)
- A one-time routine that has passed no longer shows up as needing you. [#810](https://github.com/DuskBotAI/duskbot/pull/810)
- The settings pages are in Japanese. [#810](https://github.com/DuskBotAI/duskbot/pull/810)
- dusk cloud is locked down further. Tools inside a chat app still reach the web, but can no longer connect straight to a database.

#### phone app

- On Android, each bot has its own notifications with its icon and color, and you can answer or approve right there. [#810](https://github.com/DuskBotAI/duskbot/pull/810)

#### your own server

- The built-in voice works on Linux servers with ARM processors. [#810](https://github.com/DuskBotAI/duskbot/pull/810)
- Setting up your own server works next to a Cloudflare tunnel you already have. [#810](https://github.com/DuskBotAI/duskbot/pull/810)

get it: [download page](https://dusk.bot/download) · [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.51)

## 0.2.50

26 december 2026

Windows starts reliably, messages never vanish, and fixes from your reports

#### everywhere

- A message that can't be sent after a reconnect comes back as Not sent, with its words, instead of disappearing. [#732](https://github.com/DuskBotAI/duskbot/issues/732) [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- A purchase you confirm goes through on the first try, and only for the bot and chat you confirmed it in. [#737](https://github.com/DuskBotAI/duskbot/pull/737)
- Connect apps asks for a new Composio key when the old one stopped working, instead of failing every time. [#772](https://github.com/DuskBotAI/duskbot/pull/772)
- Pi says when it isn't signed in and which command to run. Before, every message quietly went to the backup model. [#772](https://github.com/DuskBotAI/duskbot/pull/772)
- The bots' browser restarts by itself after a tab crashes, and opens right away while a bot is busy in it. [#698](https://github.com/DuskBotAI/duskbot/issues/698) [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- Forms inside a page keep what was typed when a bot's browser checks for a human test. [#769](https://github.com/DuskBotAI/duskbot/pull/769)
- Replying to a bot's message in a group gets the answer from that bot. [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- Antigravity stays connected after it updates itself, and the same Google account can't be added twice. [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- The Vault stops asking for a key you already gave. [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- A bot corrects its notes properly when you tell it something is not true. [#769](https://github.com/DuskBotAI/duskbot/pull/769)
- Waits that have ended leave the Routines panel. [#741](https://github.com/DuskBotAI/duskbot/issues/741) [#769](https://github.com/DuskBotAI/duskbot/pull/769)
- A routine that fails three times in a row pauses and tells you once. [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- Settings can hide the Connect apps button in the sidebar. [#745](https://github.com/DuskBotAI/duskbot/issues/745) [#770](https://github.com/DuskBotAI/duskbot/pull/770)
- Connect Mint, QuestionPunk, Roam and Taskade from Connect apps. [#770](https://github.com/DuskBotAI/duskbot/pull/770)
- Transcript exports no longer include file paths from your computer. [#769](https://github.com/DuskBotAI/duskbot/pull/769)

#### desktop app

- Fixed dusk bot refusing to open on Windows with "previous server process is still shutting down". [#771](https://github.com/DuskBotAI/duskbot/pull/771)
- Voice calls on Windows use the speech service you picked in Settings, so your words come out right. [#701](https://github.com/DuskBotAI/duskbot/issues/701) [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- Settings can hide This Mac, or This computer, from the server menu. [#568](https://github.com/DuskBotAI/duskbot/issues/568) [#770](https://github.com/DuskBotAI/duskbot/pull/770)

#### phone app

- On the phone, the box for an AI key stays above the keyboard. [#735](https://github.com/DuskBotAI/duskbot/pull/735)
- The model list scrolls on Android. [#752](https://github.com/DuskBotAI/duskbot/issues/752) [#769](https://github.com/DuskBotAI/duskbot/pull/769)
- The phone says when a computer is on but can't be reached, instead of saying it isn't running. [#735](https://github.com/DuskBotAI/duskbot/pull/735)

#### your own server

- Backups work while your phone is linked, and no longer stop on Codex's temporary files. [#738](https://github.com/DuskBotAI/duskbot/issues/738) [#769](https://github.com/DuskBotAI/duskbot/pull/769)
- You can raise how many one-time routines a bot may have waiting. [#535](https://github.com/DuskBotAI/duskbot/issues/535) [#770](https://github.com/DuskBotAI/duskbot/pull/770)

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.50)

## 0.2.49

22 december 2026

Paused clouds that say so, steadier browser sign-ins, and fixes

#### everywhere

- A dusk cloud whose plan ended says it is paused and shows the date your bots and chats are kept until. Before, the app could say it can't reach it. [#719](https://github.com/DuskBotAI/duskbot/pull/719)
- The bots' browser keeps you signed in to sites after it restarts. [#700](https://github.com/DuskBotAI/duskbot/issues/700) [#702](https://github.com/DuskBotAI/duskbot/pull/702)
- A human check on a page no longer reloads it and empties a form the bot had filled in. [#698](https://github.com/DuskBotAI/duskbot/issues/698) [#702](https://github.com/DuskBotAI/duskbot/pull/702)
- Voice hears languages other than English correctly with Cartesia and Fish Audio. [#701](https://github.com/DuskBotAI/duskbot/issues/701) [#705](https://github.com/DuskBotAI/duskbot/pull/705)
- Quiet routine replies stay out of the starred chat and send no notification. [#705](https://github.com/DuskBotAI/duskbot/pull/705)
- A "Waiting for you" status clears once the question is answered. [#705](https://github.com/DuskBotAI/duskbot/pull/705)
- Antigravity stays signed in after its CLI updates. [#705](https://github.com/DuskBotAI/duskbot/pull/705)

#### desktop app

- A paused dusk cloud keeps its place in the desktop's list and opens by itself once its plan is back. [#721](https://github.com/DuskBotAI/duskbot/pull/721)
- A waking dusk cloud says it is waking until it answers, and a message you send meanwhile waits and sends itself. [#710](https://github.com/DuskBotAI/duskbot/pull/710)
- Short connection drops no longer flicker through the desktop app. [#710](https://github.com/DuskBotAI/duskbot/pull/710)
- Fixed dusk bot not starting on some Windows PCs, and console windows flashing on Windows. [#705](https://github.com/DuskBotAI/duskbot/pull/705)
- Quitting with VPS Link set up no longer freezes the app. [#525](https://github.com/DuskBotAI/duskbot/issues/525) [#528](https://github.com/DuskBotAI/duskbot/pull/528)

#### your own server

- A dusk cloud backup that gets cut off continues where it stopped. [#706](https://github.com/DuskBotAI/duskbot/pull/706)

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.49)

## 0.2.48

18 december 2026

Fairer free trials and a webhook fix

#### everywhere

- Free trials of dusk cloud need a debit or credit card, and each card gets one free trial. A prepaid card can still buy a plan. [#686](https://github.com/DuskBotAI/duskbot/pull/686)
- Team plans start paid, with no free trial. [#686](https://github.com/DuskBotAI/duskbot/pull/686)
- Upgrading to another plan during a free trial ends the trial and starts the paid plan right away. [#686](https://github.com/DuskBotAI/duskbot/pull/686)
- A webhook can only start a routine you can see. [#680](https://github.com/DuskBotAI/duskbot/pull/680)

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.48)

## 0.2.47

18 december 2026

Artifacts on your own server, servers that update themselves, and fixes

#### everywhere

- On a call, your bot says what it's doing in plain words while it works, and tells you when its server has no voice key. [#641](https://github.com/DuskBotAI/duskbot/pull/641)
- Routines have Duplicate, which makes a paused copy you can change, on desktop and phone. [#576](https://github.com/DuskBotAI/duskbot/pull/576)
- Ready-made weather, scores and stocks cards, with prompts to try them. [#545](https://github.com/DuskBotAI/duskbot/pull/545)
- An artifact link you can't open shows which account you're signed in with and lets you switch. [#624](https://github.com/DuskBotAI/duskbot/pull/624)
- New models show up within about 10 minutes of release, and model search lists matching providers first. [#590](https://github.com/DuskBotAI/duskbot/pull/590)
- Codex in the bot box starts its threads again instead of failing to load AGENTS.md. [#667](https://github.com/DuskBotAI/duskbot/pull/667)
- A new bot's hello and a /new chat start fresh, with no topic from another chat. [#635](https://github.com/DuskBotAI/duskbot/pull/635)
- No more "Continuing:" rows when a bot carries on by itself. [#622](https://github.com/DuskBotAI/duskbot/pull/622)
- Floo and Keenable are in the apps directory; Keenable opens with no sign-in. [#610](https://github.com/DuskBotAI/duskbot/pull/610)

#### desktop app

- Bots share or stop sharing an artifact when you ask in the chat, and artifact links in a chat open in the side panel. [#626](https://github.com/DuskBotAI/duskbot/pull/626)
- Web addresses you type show as links in the prompt box and in sent messages, and a bot mention shows that bot's face and colour. [#517](https://github.com/DuskBotAI/duskbot/pull/517)
- A room's panel lists the room's conversations. [#548](https://github.com/DuskBotAI/duskbot/pull/548)
- Picking a model or a thinking level closes the model menu. [#630](https://github.com/DuskBotAI/duskbot/pull/630)
- Creating a bot no longer flashes "You already have a bot called" for a moment. [#627](https://github.com/DuskBotAI/duskbot/pull/627)
- The waking line at the top of the sidebar leads with its spinner and no longer cuts off. [#638](https://github.com/DuskBotAI/duskbot/pull/638)
- Confirm dialogs line up their title and text with the icon and buttons. [#629](https://github.com/DuskBotAI/duskbot/pull/629)
- When the bots' server can't start because of a database error, the app tells you which one. [#674](https://github.com/DuskBotAI/duskbot/pull/674)
- Antigravity sign-in offers Open in browser and Copy link instead of opening a tab by itself. [#644](https://github.com/DuskBotAI/duskbot/pull/644)
- The usage graph and usage report load faster. [#646](https://github.com/DuskBotAI/duskbot/pull/646)
- Skill rows in Settings use the right words. [#664](https://github.com/DuskBotAI/duskbot/pull/664)

#### phone app

- On the phone, Computer opens a bot's own NAS or server desktop instead of the built-in browser, and turns to landscape again on iPhone. [#668](https://github.com/DuskBotAI/duskbot/pull/668)
- Your voice input choices follow you to your phone and other devices. [#669](https://github.com/DuskBotAI/duskbot/pull/669)
- Pairing with a link from a newer app says so, instead of calling the code broken. [#666](https://github.com/DuskBotAI/duskbot/pull/666)
- On iPhone Duo, the chat list sits beside the chat when it's open and stays out of the way on the outer screen. [#636](https://github.com/DuskBotAI/duskbot/pull/636)

#### your own server

- Artifacts work on your own server: link it to your dusk account from the app and your bots can make and share artifacts there too. [#639](https://github.com/DuskBotAI/duskbot/pull/639)
- A provider key only goes to that provider's own address and never follows a redirect. [#660](https://github.com/DuskBotAI/duskbot/pull/660)
- A webhook can only be made, moved or changed by someone who can see its bot or room. [#662](https://github.com/DuskBotAI/duskbot/pull/662)
- dusk cloud backups no longer count against your cloud's own traffic, and a backup that can't finish stops retrying every 10 minutes. [#569](https://github.com/DuskBotAI/duskbot/pull/569)

#### command line

- Your own server installs its updates by itself while no bot is working. If you installed it with npm, run duskbot update once and restart it; after that it keeps itself current. [#640](https://github.com/DuskBotAI/duskbot/pull/640)

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.47)

## 0.2.46

14 december 2026

A finished phone app, steadier artifacts, and fixes

#### everywhere

- The note line under an artifact card is gone, so the chat stays clean.
- A routine left behind by a deleted bot no longer stops your computer's server from starting.
- In a call you can keep talking while a reply waits for you to finish.
- The model menu keeps a signed-in provider when a related one is signed out.
- One-time routines set more than a week ahead are no longer refused.
- Charts keep impossible dates as written instead of rolling them into the next month.
- Fewer noisy log lines and error reports, so real problems stand out.

#### desktop app

- A desktop sign-in link only works from the network that started it, so a link someone else opens can't sign in to your computer.
- A docked artifact stays open while the bot checks its own work, and the panel no longer jumps between widths.
- Prompt box text keeps its size after you switch bots.
- On Windows, no console windows flash open while the app runs.
- The phone companion keeps running on a computer whose network adapters can't be listed.
- Choosing This Mac while you're on a personal server opens this computer.
- On Linux, dusk bot shows its icon in the system tray.
- The app finds a new version even when one of its update feeds is behind.

#### phone app

- The phone app feels finished: replies arrive smoothly, the working line shows only once the bot has your message, long thinking stays in view, and the first keyboard opens without a jump.
- On iPhone and iPad, trackpad clicks land where the pointer is.
- The Android back button works again after you leave a chat.
- On the phone, Open and download on a document card work.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.46)

## 0.2.45

12 december 2026

Artifacts beside the chat, notifications that know where you are

#### everywhere

- Bots make an artifact for long plans, itineraries, documents, pages, games and apps, and keep short answers in the chat.
- Forms inside an artifact respond when you submit them, and still send nothing anywhere.
- Replies never show a file path from the bot's computer in place of an artifact.
- While a bot writes or edits an artifact you see it take shape in the chat, an edit updates its card, and a save that fails says so.
- Type @ to point a bot at a document or artifact from this chat, another chat, or a file on its computer.
- A notification you saw on one device stays quiet on the others, and reading a chat anywhere clears it everywhere.
- Opening a chat from a notification shows the reply at once.
- Stop always frees the bot within seconds, and the app retries instead of leaving you on a dead screen.
- Bots wait out a busy AI provider instead of failing replies and routines.
- Ten reported bugs fixed, including usage limits that stuck, Take over in the browser, previews, providers, skills and backups.

#### desktop app

- Artifacts open on the right beside the chat on your computer, even at the default window size, with Open in browser one click away, so the conversation keeps going while you look.
- Sharing an artifact opens without a flash.
- Updates download only what changed since your last version, so they finish much faster.

#### phone app

- On iPhone, sent messages rise smoothly from the composer, quick sends are never lost and the chat holds your place.
- The phone opens straight into your list or the chat you left, and stays connected on a weak network.

#### your own server

- A dusk cloud with a full disk never locks you out.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.45)

## 0.2.44

7 december 2026

Smoother first run, bots that say what they're doing

#### everywhere

- Bots say what they are about to do ("I'll check the website and compare the options") instead of "On it", and only greet you when you come back after a while.
- While a bot works you see its real steps: Searching, Reading 3 pages, Opening a site, Running tests.
- On iPhone, text stays the same size however often you leave and come back, the chat holds your place, and one tap on the arrow glides to the latest message.
- Move bots between folders and reorder folders from your phone, synced with your computer.
- The app opens straight away while your bots wake, and a disconnected AI keeps its place with Reconnect.
- Dictation gets names right, and calls wait for you to finish your thought before answering.
- Connecting Antigravity works beside your own Gemini, and a failed install says what to do.
- The same ChatGPT account is no longer listed twice in the model menu.
- Voice settings stay saved on your computer and phone.
- Reminders far in the future no longer stop a bot from setting one for tomorrow.

#### desktop app

- New installs open on the welcome every time, never on a pairing screen for your own computer.
- Settings always lists This computer, so you can get back from a server or a cloud.

#### your own server

- Installing your own server tells you to quit the dusk bot app if it holds the port, instead of failing at the last step.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.44)

## 0.2.43

5 december 2026

Routines that run cleanly, bots that just do it

#### everywhere

- Routines that come due together in one chat each run once, one after another, with their own result.
- A message you send while a routine is running gets its own reply right after, instead of taking over the routine's turn.
- Run now starts one run, however many times you click it, and a routine a bot deletes shows Undo.
- After reading a page, bots go ahead with settings, routines and choices you left to them instead of asking you to send go. They still stop before spending, deleting for good or messaging other people.
- Bots keep your corrections, open steps and questions through a compact, and a new chat knows what you said to your other bots and rooms lately.
- A skill a bot writes after reading a page, an email or another bot waits for your OK.
- Antigravity bots no longer fail every other turn on a retired Gemini model.
- A bot with many tool servers on still answers, using the ones that fit.
- Context size is read from LiteLLM and other OpenAI-compatible servers, so long chats compact in time.
- Older Android phones can pair, and iPhone notifications show the bot's reply again.
- Connected apps show apps you connected on another device, and connectors keep working on My Cloud after you sign in again on desktop.

#### desktop app

- Quitting the Mac app right after closing its window no longer hangs.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.43)

## 0.2.42

4 december 2026

One main chat and smarter routines

#### everywhere

- Everything a bot does on its own, routines and follow-ups included, now happens in your starred main chat. Use /new when you want another chat.
- A routine learns from the chat: tell the bot a link or a fix once and the next run uses it.
- One job is one routine. A bot updates the routine it already has instead of adding more, and clears out finished, broken or duplicate ones by itself.
- A key or token you give for a routine goes to your Vault, and the routine names it instead of showing it.
- After a run fails, the next one is told why and tries another way instead of repeating it.
- Bots can change your other bots and app settings for you when you ask, and they decide small things themselves instead of asking. They still ask before deleting, spending or messaging other people.
- Bots can install skills on your other bots, and a skill folder dropped into a bot's folder shows up in its Skills tab.
- The model menu and the Backup row always show the model that is actually answering.

#### your own server

- An update to your dusk cloud is no longer undone because one of your routines could not finish its own job.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.42)

## 0.2.41

4 december 2026

Tidier routines, Mac notifications, and fixes

#### everywhere

- Every routine has an on and off switch, one-time ones included, and a one-time routine leaves the list once it has run.
- A routine works and reports in the chat it was made in instead of opening new chats.
- A bot no longer piles up many one-time routines for one job.
- When you tell a bot to go ahead, a scheduled check does what you said instead of holding back again.
- When a model fails once, only that reply uses the backup; the next message goes back to the model you chose, and the model menu shows the one answering.
- Switching to a backup model no longer adds lines to your chat.

#### desktop app

- Mac notifications are back: a bot's reply shows as a banner, and dusk bot is listed in System Settings so you can turn them off.
- Conversation rows lose the extra dots menu (right click or hold for it), and the search field is quieter.
- The Files menu opens fully above the app, with no tooltip over it.
- Hovering a pasted text chip no longer covers the screen with its contents.
- Skills cards in Settings have the same rounded corners as the rest.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.41)

## 0.2.40

3 december 2026

Shorter replies, keys from chat, and fixes

#### everywhere

- Paste a key in the chat with the app's name beside it and the bot saves it to your Vault and uses it, with no card to fill in.
- Paste an MCP server link in the chat and the bot connects it itself, key inside or not.
- A bot answers a short question in a sentence or two, and a longer answer starts with the point, then short bullets.
- A bot tells you it is on your ask within a few seconds, even when its model is slow to start.
- A bot makes a skill on its own only when it has earned one, so your skill list stays short.
- A bot reads every file you attach before it answers, and says so when it could not open one.
- A reply that was cut off at its length limit is carried on to the end instead of stopping halfway.
- Saying enough, never mind or forget it stops the bot's work.
- A bot asks you to sign in to a site once, then looks at the page or finds another way.
- Replies no longer show a Sources pill underneath.
- Cancelling during the free trial keeps your dusk cloud running until the trial ends.
- A dusk cloud that is always busy still updates within a day instead of waiting forever.
- Approving a new device from a code is safer.

#### desktop app

- The bot panel no longer shows a Where it works row, and a bot with no routines says what they are and how to ask for one.
- Bringing your bots home from My Cloud no longer fails on Windows when antivirus holds a backup folder.

#### your own server

- A webhook or routine address can require the sender's signature.
- A routine run can set itself to run once more later.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.40)

## 0.2.39

1 december 2026

A faster phone, a smoother browser, and fixes

#### everywhere

- A paused dusk cloud says so, with the date its bots and chats are kept until and a button to buy it back.
- The bot's browser scrolls up to twice as smoothly over a cloud connection, and your first click lands faster.
- A bot no longer writes the same answer twice under Continuing.
- Codex policy refusals say so, instead of asking you to sign in again.
- A reply you stop while it's still setting up ends quietly instead of failing.
- Pages a bot makes can no longer reveal your IP address.

#### desktop app

- The bot's browser shows its loading bar the moment you press Enter.
- A bot's server SSH alias is back under its panel > Advanced > Access.
- OpenCode on Windows no longer fails every turn as crashed.

#### phone app

- Text on iPhone no longer grows each time you come back to the app.
- The phone opens about twice as fast, and a notification opens its chat sooner.
- Hold a chat and pick Reorder chats to drag your phone's list into any order, the same order as your Mac.
- Videos, audio and PDFs a bot sends now open on Android.
- Add another account on iPhone has a working back button.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.39)

## 0.2.38

30 november 2026

Delete side chats, and sign-in and update fixes

#### everywhere

- Delete a chat from its ⋯ menu. With one chat left, the bot is back to a single chat.
- Google Antigravity sign-in no longer loops on 'no longer active', and a login waits 15 minutes.
- A document card has its own Download button, and no second closing message follows it.
- Anyone who missed 0.2.37's What's new sees it once.

#### desktop app

- Advanced switches on a place with an older server say so instead of staying off.
- Pressing Downloading update no longer opens the download page.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.38)

## 0.2.37

29 november 2026

Side chats, past chats and calls that just work

#### everywhere

- /new opens a side chat and your main chat stays put. Star a chat to make it main.
- Advanced mode shows every tool call with its terminal output, diffs and timing.
- The Mac app icon follows macOS 26's dark, tinted and clear icon styles.
- Sessions: a bot can start fresh every day at 4 am, or after 6 or 24 idle hours.
- Calls fall back to the Mac's or phone's built-in voice, so they need no setup.
- Enter while a bot works steers it mid-reply. Cmd+Enter queues for after.
- Chats compact by themselves at 80% of the model's context, or 50, 70 or 90% per bot.
- Chats are titled from your first message, and a bot with several gets a switcher.
- Stop one tool call. The bot is told it was stopped and keeps going.
- A message dusk bot can't send says why, with the button that fixes it.
- .jsonl, .ndjson, .geojson and rotated .log files attach as text.
- Antigravity's Google sign-in survives network blips and gives back the same link if you press again.
- A chat that never loads gives up after 30 s instead of spinning.
- Needs you clears once you reply past a sign-in or password card.
- Calls wait for 1.2 s of quiet, so a breath mid-sentence no longer sends half of it.
- Calls listen in the bot's language.
- Older pages of long cloud chats load in the right order.

#### desktop app

- Memory in the bot panel shows what your bot just saved and how full its notes are, with undo on each.
- Delete from here down rewinds a chat, and the bot replies from what's left.
- Show bot-to-bot replies can fold what bots say to each other.
- Hold Cmd to number your first nine chats, then press 1 to 9 to open one.
- Unread chats show in bold, and a routine's reply marks its chat unread.
- Check for updates runs the app's own updater on Mac, Windows and Linux.
- Sign-in goes through your computer's own network, so proxies and company certificates work.
- Backspace at the start of a message removes the last attachment.
- Claude, ChatGPT and Codex sign-ins say when the browser didn't open, and name the real cause.
- Sign in to open my cloud only shows when your sign-in really ended.
- The app no longer opens to a blank page while its server starts.
- Text from dictation apps and extensions is sent.
- Taking over the bot's browser keeps working after a missed click.
- Settings > Models no longer crashes on some searches.
- On Windows, updates finish unpacking before the app starts, and sites no longer see a headless browser.
- On Windows, Keep this computer awake works on Modern Standby PCs.

#### phone app

- Share text, links and photos to any bot from another app's share sheet.
- Notifications show the bot's reply and picture, and arrive on Android even when the app is closed.
- Settings > Give feedback on the phone, with screenshots.
- A sheet iPhone refuses to show no longer freezes the app.
- The iPhone keyboard no longer leaves a band behind after it closes.
- Phone notifications open the right place, and reading a chat clears it on your other Android phones.
- The phone follows its server when it moves, and Android's Back stays inside Settings.
- Android gets a themed home-screen icon.

#### your own server

- Bots search your past chats by topic and read them back, so 'continue what we did' works.
- Cloud bots can run commands and read files on your Mac.
- A bot can answer texts on your own Twilio number, next to Telegram and Discord.
- A group chat's working folder can be changed after it starts.
- dusk cloud Starter runs 12 bots instead of 5.
- A bot whose model was removed or renamed moves to its backup AI and says which.
- Cloud wakes retry and check in every few seconds, so they finish instead of stalling.
- A cloud waits to update while you're using it.
- Claude and Codex logins no longer sign each other out when they renew.
- Codex and Copilot can use this computer again.
- A cloud bot's question on your Mac no longer hangs the reply when nobody answers.
- Gemini and Copilot errors show as errors, not as the bot's reply.
- Your bot no longer repeats its status line in other words.
- A finished restore no longer stops dusk bot from starting.
- Slack and webhook events that fail to save are kept and run later, not dropped.
- Webhooks from Tally, Typeform and Stripe are matched by their event type.
- Telegram and Discord answer every pairing try, and long messages never split a character.
- Antigravity bots with many tools stay under its limits.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.37)

## 0.2.32

27 november 2026

Fresh chats, and a cloud that wakes itself

#### everywhere

- Type /new for a clean chat, or /compact to shorten a long one.
- Phone alerts arrive, and your phone tells you if they can't.
- Attach a .zip and your bot reads every file in it.
- iPhone photos arrive as pictures, and code files keep their names.
- After an update, the app shows what's new, like this.
- A chat you leave for 6 hours is summed up before you come back.
- Every release lists all it changed on dusk.bot/changelog. [#353](https://github.com/DuskBotAI/duskbot/issues/353)
- Screenshots a bot takes while it works stay in its steps, not in your chat.
- In a long chat, the message you are reading stays put while older ones load.
- A tool failure card no longer shows when the tool actually worked.

#### desktop app

- A sleeping dusk cloud says Waking and opens on its own.
- While it works, your bot's mascot glances to show what it is doing.
- Getting started is quicker: AIs already on this computer connect by themselves.
- A chat's own notes sit in the middle, like bots talking to each other.
- The window is simpler, with no row of places down the side.
- Connect an AI always shows all eight AIs to pick from.
- Google Antigravity signs in more reliably and says plainly what to fix when it can't.
- The line under a working bot says what it is doing right away.
- When a model is turned down, the message says to pick another one.
- On Windows, Codex installs itself even without Node.js.
- Linking a server no longer fails with a missing file error.
- A message's menu is no longer cut off at the edge of the chat.
- App updates finish on slow or dropping connections, and a Mac app on another server's page updates itself.
- On Windows, a Windows Hello check that did not pass before a QR code says so, with Try again.

#### phone app

- The phone can pair by scanning the QR code a server shows in its browser sign-in.
- The phone's QR scanner always closes.

#### your own server

- Ask one bot to forget something and your other bots forget it too.
- Your dusk cloud keeps Codex up to date by itself.
- A dusk cloud brought back from its archive starts up again.
- A Telegram watch passes on every message, long ones in parts.
- Claude stays signed in when its login renews.
- ChatGPT, Grok and Kimi stay signed in when you use more than one computer.
- If ChatGPT turns down a model, Codex uses its default one instead of stopping.
- A new model picked for a Hermes bot works from the next message.
- Your bot says a quick first line again while it works, so you hear back in seconds.
- A helper's working notes stay out of the chat; you get your bot's own reply.
- An AI you added with a key gets tested too, so bots no longer get stuck on the free backup.
- Script checks waiting for your OK can be allowed again, instead of showing Expired at once.
- Your bot no longer makes up settings that dusk bot does not have.
- A message sent just as a bot starts gets one answer, not two.
- A bot that sends something through a connected app can say it is done.
- Fewer routines fail: a briefing with nothing new stays quiet instead of counting as a failure.
- A routine run that fails for a passing reason quietly tries once more.
- Routine reports keep symbols like € and emoji intact. [#334](https://github.com/DuskBotAI/duskbot/issues/334) [#335](https://github.com/DuskBotAI/duskbot/pull/335)
- Bots can use this computer's shell on a server you run with duskbot serve, and find files anywhere in your home folder.
- Busy or rate limited AIs are retried for longer before a reply fails.

#### command line

- duskbot update says when a newer server is out and updates it for you.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.32)

## 0.2.31

25 november 2026

Bots that sound like a person

#### everywhere

- Everyday replies come as one to three short messages that open with the result, with no narrated plan.
- Bots read the room: clean sentences for polished people, short and warm for everyone else, and they play along with a joke once.
- "Keep an eye on my day" is on by default once apps are connected; pause or delete the routine to turn it off.

#### desktop app

- A new bot says hi with what's on your plate instead of asking what you'd like.

#### phone app

- Android app 1.2.12 is in this release; it registers for push notifications as soon as it pairs. [#353](https://github.com/DuskBotAI/duskbot/issues/353)

#### your own server

- An app you connect or reconnect mid-chat works on the next message, including on Antigravity and the other ACP engines. [#208](https://github.com/DuskBotAI/duskbot/issues/208)
- Bots find the right tool faster when many apps are connected.
- In a group chat, a bot keeps each room's facts to that room.
- Teammate bots no longer get stuck re-sending work they already sent.
- A sleeping dusk cloud wakes more reliably.

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.31)

## 0.2.30

25 november 2026

Chained routines and smoother phones

#### everywhere

- Routines can follow each other: one can read another's latest report, or run as soon as the one it follows finishes.
- When a chat engine runs out of credit, rate-limits or goes down, the turn carries on with the bot's next engine.
- Bots can read each other's chats, read only, on by default; turn it off under Permissions.

#### desktop app

- A reply carries the full message it replies to.
- Quitting on a Mac no longer hangs on a blank window when the direct link to a server fails. [#209](https://github.com/DuskBotAI/duskbot/issues/209)
- A message you send a bot from Telegram or Discord no longer turns that thread into the bot's main chat. [#207](https://github.com/DuskBotAI/duskbot/issues/207)
- Cmd+= (Ctrl+= on Windows and Linux) makes text bigger, beside Cmd+- and Cmd+0. [#200](https://github.com/DuskBotAI/duskbot/issues/200)
- The Mac app no longer waits for its rollout turn when its own server already runs the newer version. [#210](https://github.com/DuskBotAI/duskbot/issues/210)
- Long chats with many hidden tool steps no longer bounce on "Show later messages". [#205](https://github.com/DuskBotAI/duskbot/issues/205) [#213](https://github.com/DuskBotAI/duskbot/pull/213)
- Antigravity's added Google accounts start Google sign-in and never show Claude's sign-in. [#211](https://github.com/DuskBotAI/duskbot/issues/211) [#212](https://github.com/DuskBotAI/duskbot/pull/212)
- Long chats open and scroll back faster, and the app downloads less on first load.
- A follow-up typed while the server is unreachable stays on screen and sends once it is back. [#293](https://github.com/DuskBotAI/duskbot/pull/293)
- Lists and quotes carry on while you type in the message box. [#235](https://github.com/DuskBotAI/duskbot/pull/235)

#### phone app

- Android: notifications through a Messages channel, the microphone for voice, and plain http only to local addresses.
- Smoother motion when opening and leaving a chat on the phone.

#### your own server

- A script-only routine runs a command on its schedule and posts what it prints, with no AI turn. [#298](https://github.com/DuskBotAI/duskbot/issues/298)
- A routine can set how late a missed run may still start, including never. [#305](https://github.com/DuskBotAI/duskbot/issues/305)
- A self-hosted server can tell time in its owner's time zone (DUSK_ADOPT_TIME_ZONE=1), like a dusk cloud. [#306](https://github.com/DuskBotAI/duskbot/issues/306)
- A bot can mark its own routine run as failed when the data it needs is broken. [#307](https://github.com/DuskBotAI/duskbot/issues/307)
- Script checks on a server installed without install.sh explain the AppArmor fix instead of asking for a reinstall. [#308](https://github.com/DuskBotAI/duskbot/issues/308)
- A script check that wakes the AI uses the routine's own time limit, not a fixed 60 seconds. [#309](https://github.com/DuskBotAI/duskbot/issues/309)
- Phone pairing works with servers linked through the second link node. [#202](https://github.com/DuskBotAI/duskbot/issues/202)

get it: [github release](https://github.com/DuskBotAI/duskbot/releases/tag/v0.2.30)
