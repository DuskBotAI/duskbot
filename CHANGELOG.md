# Changelog

Notable changes to dusk bot, newest first. Installers and checksums for each version are on the
[releases page](https://github.com/DuskBotAI/duskbot/releases) and at [dusk.bot/download](https://dusk.bot/download).

## Unreleased

- Explained in Bot settings → **Where it works** and **Settings → Your computer** when running on Windows that **My Cloud** bots cannot access a Windows PC directly, surfaced place-loading and cloud-switch errors cleanly instead of failing silently, and added [Where bots run](docs/where-bots-run.md) covering multi-place limits, Windows support, bot migration, and backups.

## 0.2.42

- Everything a bot does on its own, routines and follow-ups included, now happens in your starred main chat. Use /new when you want another chat.
- A routine learns from the chat: tell the bot a link or a fix once and the next run uses it.
- One job is one routine. A bot updates the routine it already has instead of adding more, and clears out finished, broken or duplicate ones by itself.
- A key or token you give for a routine goes to your Vault, and the routine names it instead of showing it.
- After a run fails, the next one is told why and tries another way instead of repeating it.
- Bots can change your other bots and app settings for you when you ask, and they decide small things themselves instead of asking. They still ask before deleting, spending or messaging other people.
- Bots can install skills on your other bots, and a skill folder dropped into a bot's folder shows up in its Skills tab.
- The model menu and the Backup row always show the model that is actually answering.
- An update to your dusk cloud is no longer undone because one of your routines could not finish its own job.

## 0.2.41

- When the free model runs out and one of your own keys works, the card says so, and one button moves the bot onto that key and tries again.
- A bot can switch to another saved key from chat ("use key 2 for Mia"), and a bot's Key row picks between saved keys for its provider.
- A provider failure moves that one reply to the backup AI without a note in the chat, and the bot goes back to its chosen model afterwards.
- Routines run in and report to the chat they were made in, or the starred chat. A one-time routine leaves the list once its time has passed.
- On the Mac, a bot's notification shows as a system banner again, and dusk bot is listed in System Settings > Notifications.
- On the phone, a sleeping dusk cloud reads as starting while it wakes, not as a load failure.

## 0.2.40

- Paste a key in the chat with the app's name beside it, and the bot saves it to your Vault and uses it. Paste an MCP server link and the bot connects it.
- Short questions get a sentence or two. Longer answers start with the point, then short bullets.
- A bot tells you within a few seconds that it is on your ask, even when its model is slow to start.
- A bot reads every file you attach before it answers, and says so when it could not open one.
- A reply cut off at its length limit carries on to the end, and saying "enough" or "never mind" stops the bot's work.
- A webhook or routine address can require the sender's signature, and a routine run can schedule itself to run once more later.
- Cancelling during the free trial keeps your dusk cloud running until the trial ends, and approving a new device from a code is safer.

## 0.2.39

- The phone opens about twice as fast, and you can reorder its chat list to match your Mac.
- The bot's browser scrolls up to twice as smoothly over a cloud connection.
- A paused dusk cloud says so, with the date its bots and chats are kept until and a button to buy it back.
- Videos, audio and PDFs a bot sends open on Android, and Add another account on iPhone has a working back button.
- OpenCode on Windows no longer fails every turn, and pages a bot makes can no longer reveal your IP address.

## 0.2.38

- Delete a side chat from its ⋯ menu. With one chat left, the bot goes back to a single chat.
- Google Antigravity sign-in no longer loops on "no longer active".
- A document card has its own Download button, and pressing Downloading update no longer opens the download page.

## 0.2.37

- /new opens a side chat and your main chat stays put. Star a chat to make it the main one.
- Bots search your past chats by topic and read them back, so "continue what we did" works.
- Press Enter while a bot works to steer it mid-reply, or Cmd+Enter to queue a message for after. You can stop a single tool call and the bot keeps going.
- Chats compact by themselves at 80% of the model's context, and a bot can start a fresh session every day or after 6 or 24 idle hours.
- Advanced mode shows every tool call with its terminal output, diffs and timing.
- Calls fall back to the Mac's or phone's built-in voice, so they need no setup.
- Cloud bots can run commands and read files on your Mac, and dusk cloud Starter runs 12 bots instead of 5.
- A bot can answer texts on your own Twilio number. On the phone, share text, links and photos to any bot from another app.
- Phone notifications show the bot's reply and picture, and arrive on Android while the app is closed.
- Many sign-in, call, webhook and Windows fixes.

## 0.2.34

- The account menu updates through the app, a cloud window redraws after it wakes, and a stuck start gives up instead of hanging.

## 0.2.33

- Dialogs and sheets across the app share the Settings look, and many smaller fixes.

## 0.2.32

- Type /new for a clean chat, or /compact to shorten a long one.
- Attach a .zip and your bot reads every file in it.
- After an update, the app shows what's new. Every release lists all its changes on [dusk.bot/changelog](https://dusk.bot/changelog).
- A sleeping dusk cloud says Waking and opens by itself.
- AIs already on this computer connect by themselves when you get started.
- Claude, ChatGPT, Grok and Kimi stay signed in when logins renew or you use more than one computer.
- `duskbot update` says when a newer server is out and updates it.
- Phone alerts arrive, and the phone tells you when they can't.

## 0.2.31

- Everyday replies come as one to three short messages that open with the result.
- Bots match how you write, and play along with a joke once.
- An app you connect mid-chat works from the next message.
- "Keep an eye on my day" is on by default once apps are connected.
- Android app 1.2.12 registers for push notifications as soon as it pairs.

## 0.2.30

- Routines can follow each other: one can read another's latest report, or run as soon as it finishes.
- A script-only routine runs a command on its schedule and posts what it prints, with no AI turn.
- When an AI runs out of credit, hits a rate limit or goes down, the turn carries on with the bot's next AI.
- Bots can read each other's chats, read only. Turn it off under Permissions.
- Long chats open and scroll back faster, and a message typed while the server is unreachable sends once it is back.
- Cmd+= makes text bigger.

## 0.2.29

- A sleeping dusk cloud wakes when the desktop reconnects, and room replies are no longer dropped as repeats.

## 0.2.28

- A bot asks before it sends a message through a connected app.
- The first chat runs on the AI you picked.
- Phone linking is faster on mobile data.
- Try again on a failed routine run starts a new run, and lists that failed to load say so with Try again.

## 0.2.26

- Cloud bots can work on this Mac, and bots on dusk cloud get their tools.
- Bots run long jobs in the background.
- Every bot falls back to a backup AI by itself. Advanced has a switch to turn that off.
- Routine schedules read in plain words ("Weekdays at 10:00, UK time") and keep the time zone you named.
- In a Telegram group, the bot can read what was said before it was mentioned.

## 0.2.25

- Voice runs in its own process.

## 0.2.21 to 0.2.24

- Fixes and small improvements.

## 0.2.20

- Intel Macs open again.

## 0.2.19

- Linux AppImage updates install from inside the app, and the Android app is on [dusk.bot/download](https://dusk.bot/download).

## 0.2.18

- On Windows, the server starts on slow first runs and updates install from inside the app.

## 0.2.17

- A working bot shows its mascot and one plain word, and a message sent while it works gets a quick reply.
- One loading mascot replaces "Waking your cloud" and the skeleton.
- Phone linking is switched off for now.

## 0.2.15

- The free model stays first in the model picker, with OpenCode's free models listed by name, and a bot's model badge names the model that is really answering.
- Link your iPhone from Settings > Phone: one QR code and a short letters-only code, and every linked phone shows where it is connected.
- When a reply fails, it says why in plain words: a missing model, a refused request, a chat that got too long, an outage or a stopped AI.
- dusk cloud starts with 3 days free, and the first chat is ready to type in with jobs to tap.
- The account menu leads with your name, then your address and plan; give feedback and updates share one slim line in the sidebar.
- Codex signs in through your browser on this computer instead of a device code.
- Fixed: local memory search on Windows, Grok sign-in errors and rate limits, the Computer tab showing the right screen, and many smaller fixes.

## 0.2.14

- A fresh install starts clean: nothing from other apps is copied in, and no keychain prompt asks for another app's key.
- An AI is never signed in to without you pressing its button: an old Grok login no longer opens the browser on first launch.
- dusk cloud says what moves before you pay, a cloud bot's screen is labelled its cloud computer, and smaller fixes.

## 0.2.13

- Chat is just chat: no tool steps or run receipts under replies.
- Routines answer in the bot's own chat, like any message.
- Give feedback from the sidebar, with pictures; the same spot turns into the update button when a new version is ready.
- A short, skippable step asks for the Mac permissions bots need, and nothing is asked at launch any more.
- Voice typing shows your words as you speak.
- A clearer dusk cloud plans sheet, more AI providers, and a simpler way to bring what your AI knows about you.
- Opening dusk bot outside Applications offers to move it there.
- Warmer replies, and many fixes.

## 0.2.12

- Bots remember better: facts keep their dates, the right ones come back when they matter, and duplicates merge without losing anything.
- Setup brings in what you already use, starting with the app that already knows you, memory included.
- Connecting an AI shows real install progress, and signing in to one says what to do in the browser.
- Local bots browse in their own browser, where you can watch and use it with them.
- Moving to dusk cloud takes your whole Vault, sealed, and backs it up as soon as the move checks out.
- Smoother motion across dialogs, menus, tooltips, the sidebar and the dock.
- Mac updates install cleanly for every user; sign in with X is gone.

## 0.2.11

- First run starts with a welcome, offers every sign-in from the first frame, and leads with what this Mac already holds.
- Signing in from the app lands on onboarding or home, never on the app link.
- New bots greet with a fixed line, so nothing is spent before your first message.
- Every bot knows the basics about itself: its name, home, memory, computer, browser, routines and apps.
- Voice settings test the mic once it is ready; Windows shows the default microphone.

## 0.2.10

- When the backup AI takes over, the model chip and panel show the AI that is answering now.
- Voice: a problem shows as a card above the message box, and the home page listens through this computer.
- Gemini sign-in on a remote workspace comes back through the desktop.
- Connect an AI opens and closes smoothly, and Send stays until the server has your message.
- Ready-made bots have new names and sharper instructions.

## 0.2.9

- Sign up in the browser and come straight back to the app, signed in.
- Signing in to an AI no longer asks you to paste a code.
- Connected apps stay in sync.
- Moving to dusk cloud or your own server works again where it stalled.
- The dashboard opens faster.
- First run offers a dusk bot account, with a quiet Skip for now.

## 0.2.8

- The app updates itself on the Mac: the sidebar says Update to, then Downloading with progress, then Restart to update.
- Stop ends the turn at the press, and nothing of it lands after.
- A model picked mid-reply applies from the next message.
- First run: a found AI has Continue, Skip works while it checks, and picking This Mac just goes on.
- Start fresh in the bot panel, with its confirm, progress and retry.
- After a move to a server of your own, this computer opens a clean workspace.
- Menus, switches and dialogs fit their windows and edges better.

## 0.2.7

dusk bot for Windows and Linux, beside the Mac.

- Windows x64: a one-click installer (DuskBot-setup.exe) and a portable zip. Not code-signed yet, so SmartScreen asks
  before it runs (More info, then Run anyway).
- Linux x64: an AppImage and a .deb for Ubuntu and Debian.
- First run asks less: an AI that already answers is used without asking, and Connect an AI shows clear stages.
- Copilot and Cursor sign in from the app, in the background, with no terminal.
- Notes from another AI can be pasted or dropped into any bot's chat.

## 0.2.6

Both packages (your own server and dusk cloud) built from one commit again.

- A server's bots move to a new dusk cloud by themselves once it is ready (the cloud now says it takes moves).
- The install line retries its own download five times, every other try over IPv4, and stops with a plain message if
  none arrives.
- Menus, dialogs and status lines read in sentence case on the desktop and the phone.

## 0.2.5

- An AI you connect always comes first: new bots start on it, and bots and conversations on the free backup model move
  to it as soon as it is ready.
- With no AI connected, a reply the free backup model couldn't give is a "Connect your AI to start" card with one button
  to connect one, instead of an error.
- A new bot's first message on dusk cloud no longer fails at once with "Invalid path" when another bot's turn is running.

## 0.2.4

- When the free backup model has used up its free replies, the chat says so within seconds and suggests connecting your
  own AI, instead of trying other free models that share the same limit.
- A free backup model that answers with nothing counts as no answer: the next free model gets the message, and if none
  answers, the chat says so plainly.

## 0.2.3

0.2.1 and 0.2.2 were own-server packages only; this is the first version on every line since 0.2.0.

- A new person's first message always gets an answer: a free backup model that sends nothing in 25 seconds hands the same
  message to the next free model, and if none answers, the chat says so plainly and what to do.
- Every account step goes to your browser for its context: sign in or make your account there, then land on your plan's
  checkout, billing or home, and the app signs itself in and goes on by itself (coming back to the app is optional).
- Moving a server's bots to dusk cloud while signed out no longer stops at "sign in on this Mac's own page first".
- Linking your own server while signed out signs you in in the browser, then shows the install line by itself.
- The install line stops with a plain message when a download fails, and every download retries, falling back to IPv4.
- A sleeping cloud says it is asleep instead of "waking up".

## 0.2.0, first light

The first public release. dusk bot is your own crew of AI helpers: each bot gets a job, a chat and a computer of its own,
and works on the Claude, ChatGPT, Gemini or Grok you already use. Free for personal use, with no account and no card.

### Bots

- Give each bot one job in plain words, and run as many as you like at once, each with its own chat, files and memory.
- Memory you can read and edit: a bot keeps notes on how you like things done, and every note says where it came from.
- Routines: ask once, and it runs on a schedule or the moment something happens.
- Rooms: put several bots in one thread to hand work to each other; they ask you before anything big.
- Bring the AI you already pay for (Claude, ChatGPT, Gemini, Grok, Cursor, Copilot, DeepSeek and more), an API key, or a
  model you run yourself. Use a different model for each bot and swap any time.

### Computer

- Every bot gets a browser and a desktop of its own to sign in to and click through.
- Watch it work live and take the mouse back whenever you like.
- The live screen connects straight to your bot when it can, with a relay through Cloudflare as a backup.

### Phone

- Text your bots from your iPhone or Android: scan a code on your computer to pair.
- Answer questions, approve things and hear when a bot is done.
- The phone app runs in your phone's browser for now; App Store and Google Play listings come later.

### Connectors

- Plug bots into 60+ apps, including GitHub, Google Drive, Notion, Linear, Airtable, Todoist, ClickUp, Trello and Dropbox.
- One-click sign-in for the apps that support it.

### dusk cloud

- Free keeps your bots on your own computer. dusk cloud (Plus and Pro) runs them on a machine we host, so they keep
  working with your laptop shut.
- Or run the server on your own VPS with one line.

### Privacy

- Your bots, chats and memory live on your computer, or your own cloud machine.
- Logins you save are filled in for your bot and never shown to it.
- Bots ask before the risky stuff: sending, paying, deleting.

### Platforms

- macOS 12 or later (Apple silicon and Intel), Windows 10 or 11 (64-bit), Ubuntu 24.04 (64-bit, beta).
- The macOS build is not notarized yet and the Windows build is unsigned, so each shows a one-time security prompt.
