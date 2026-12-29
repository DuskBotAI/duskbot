# dusk bot phone app: what real people said, and what it means for the native rebuild

Collected 2026-12-08. Sources: GitHub issues on DuskBotAI/duskbot (about 45 phone-related issues read with comments), X replies under @buildwithsid and @duskbot_hq posts (read through the Nitter mirror), the App Store listing, Product Hunt, Google Play, Reddit, Hacker News, and Hindsight memory. No prod databases or admin APIs were touched.

How much there is:
- **GitHub issues:** most of the detailed feedback. It comes from about 12 power users and contributors (nummersex, Satya-Siba-Nayak, aoza1089, azizdabaz, pranavgawaii, colorlesspilgrimage, viniciusbregoli, Yabuku-xD, shubhook and others). Most of these issues are already fixed on dev or main. They still matter: they show what broke in the Capacitor shell, which the native apps must not break again.
- **X:** about 45 user posts. The main signals are Android access, needing a computer, and wanting to see and steer what the bot is doing.
- **App Store** (id 6834725640, v1.6, updated 2026-12-04): 5.0 from 2 ratings in the US and 1 in India, and no written reviews in us, in, gb, de, ca or au.
- **Google Play** (`bot.dusk.mobile`): 404. The listing is not public, so Android is sideload only.
- **Product Hunt** (launch 2026-11-16): one phone comment.
- **Reddit and Hacker News:** nothing found.

Status keys: **open** = still open on GitHub. **fixed (web)** = fixed in the Capacitor app; carry the fix into native. **n/a** = not phone-specific.

---

## 1. Feedback items (deduplicated)

### 1a. Bugs

| # | Item | Platform | Source, date | Status |
|---|---|---|---|---|
| B1 | **Remote desktop trackpad misses taps.** Taps land away from the target or don't register, so forms on the remote desktop are unusable. A contributor's diagnosis: stale geometry in `ScreenTrackpad.tsx`. | iOS | [#501](https://github.com/DuskBotAI/duskbot/issues/501), 2026-12-03 | open |
| B2 | **Voice settings don't sync between desktop and iPhone.** An OpenAI voice config set on desktop doesn't appear on the phone, and was wiped from both. | iOS | [#530](https://github.com/DuskBotAI/duskbot/issues/530), 2026-12-05 | open |
| B3 | **Notifications say only "New message"**, not the bot's reply. The server sends a sealed preview only when the phone's push registration has a `previewKey`. | iOS | [#510](https://github.com/DuskBotAI/duskbot/issues/510), 2026-12-04 | closed 12-05, no comment; check it on a device |
| B4 | **Videos, audio and PDFs a bot sends don't load.** CapacitorHttp turned binary responses into text. | Android | [#449](https://github.com/DuskBotAI/duskbot/issues/449), 2026-11-29 | fixed (web) in 0.2.39 via DuskStream |
| B5 | **Image uploads corrupted.** Every byte above 0x7F became U+FFFD. Same root cause as B4: the native HTTP bridge treats bodies as text. | iOS | [#6](https://github.com/DuskBotAI/duskbot/issues/6), 2026-11-17 | fixed (web) |
| B6 | **Pairing failures, many variants.** (1) "Not on the same network" because cleartext LAN was blocked and `ACCESS_LOCAL_NETWORK` was missing. (2) A Tailscale code is accepted, then reports unreachable. (3) The Mac shows paired but the iPhone shows an error. (4) A quick-tunnel server says "That code expired". (5) A relay 404. (6) An old or vendor WebView lacks `AbortSignal.any` and X25519. | both | [#93](https://github.com/DuskBotAI/duskbot/issues/93), [#58](https://github.com/DuskBotAI/duskbot/issues/58), [#59](https://github.com/DuskBotAI/duskbot/issues/59), [#78](https://github.com/DuskBotAI/duskbot/issues/78), [#202](https://github.com/DuskBotAI/duskbot/issues/202), [#511](https://github.com/DuskBotAI/duskbot/issues/511), 2026-11-17 to 12-04 | mostly fixed (web). #511 was closed with no comment. |
| B7 | **Replies don't stream and the app drops to Reconnecting.** The WebView sends an Origin header the companion rejects, blocks LAN SSE, and fails a 403 preflight on own servers. | Android, both | [#57](https://github.com/DuskBotAI/duskbot/issues/57), [#103](https://github.com/DuskBotAI/duskbot/issues/103), [#79](https://github.com/DuskBotAI/duskbot/issues/79), 2026-11-17 to 11-19 | fixed (web) via a native stream client |
| B8 | **Works on Wi-Fi, fails on cellular.** "Online" only meant the PC checks in with the account service, and the relay node didn't match. | iOS | [#351](https://github.com/DuskBotAI/duskbot/issues/351), 2026-11-25 | fixed (web) |
| B9 | **Notification problems.** (1) A stack of one notification per message. (2) Notifications stay stuck on a second phone after you read on the first. (3) A white dot instead of the status-bar icon. (4) Tapping a notification doesn't switch to the place that sent it. (5) "Turn on notifications" does nothing. (6) An old APK never registers for push. | both | [#368](https://github.com/DuskBotAI/duskbot/issues/368), [#319](https://github.com/DuskBotAI/duskbot/issues/319), [#408](https://github.com/DuskBotAI/duskbot/issues/408), [#431](https://github.com/DuskBotAI/duskbot/issues/431), [#353](https://github.com/DuskBotAI/duskbot/issues/353), [#352](https://github.com/DuskBotAI/duskbot/issues/352), 2026-11-25 to 11-28 | fixed (web) |
| B10 | **Live Activity stuck on "Thinking"** after the reply is done. | iOS | [#428](https://github.com/DuskBotAI/duskbot/issues/428), 2026-11-28 | fixed (web) |
| B11 | **Closing in-app Safari during provider sign-in closes the sign-in sheet.** | iOS | [#429](https://github.com/DuskBotAI/duskbot/issues/429), 2026-11-28 | fixed (web) |
| B12 | **Share extension problems.** It can open a different bot's draft, and a shared image can vanish when switching place. | iOS | [#445](https://github.com/DuskBotAI/duskbot/issues/445), [#446](https://github.com/DuskBotAI/duskbot/issues/446), 2026-11-29 | fixed (web) |
| B13 | **Keyboard covers the lower fields** of the custom-model form, and the form won't scroll them into view. | iOS | [#97](https://github.com/DuskBotAI/duskbot/issues/97), 2026-11-19 | fixed (web) |
| B14 | **Input zoom.** "the app is zoomable, and when focus on the input, it zooms in then keyboard covers the input." | iOS | [@dinhtungdu](https://x.com/dinhtungdu/status/2122685253194289333), 2026-11-17 | goes away in native |
| B15 | **The QR scanner can't be closed** during pairing. | iOS | [@thesighsrikar](https://x.com/thesighsrikar/status/2126023870096499194), 2026-11-26 | unknown |
| B16 | **The models list can't be scrolled.** "android app is smoth, just you can't scroll models on it". | Android | [@AymenLouhab](https://x.com/AymenLouhab/status/2126614974625722635), 2026-11-28 | unknown |
| B17 | **Chat transcript gaps.** (1) Opening a chat can miss new messages. (2) A day stamp shows over blank space for folded bot-to-bot runs. (3) Scrolling bounces with a "Show later messages" pill after a tool-heavy turn. | both | [#432](https://github.com/DuskBotAI/duskbot/issues/432), [#484](https://github.com/DuskBotAI/duskbot/issues/484), [#205](https://github.com/DuskBotAI/duskbot/issues/205) | fixed (web) |
| B18 | **The offline outbox can lose a saved unsent message** if you send again while it loads. | both | [#375](https://github.com/DuskBotAI/duskbot/issues/375), 2026-11-27 | fixed (web) |
| B19 | **The connected apps list goes stale** on the phone until you reconnect. Connectors broke on My Cloud after reconnecting on desktop. | both | [#520](https://github.com/DuskBotAI/duskbot/issues/520), [#475](https://github.com/DuskBotAI/duskbot/issues/475), 2026-12-01 to 12-04 | fixed (web), partly unverified |
| B20 | **Connection problems from China.** "Tried it and deleted it; the connection often fails in China" (translated). | unknown | [@PennWokHei](https://x.com/PennWokHei/status/2126457355475018057), 2026-11-27 | open, no repro |
| B21 | **Cloud computer problem on mobile and desktop**, reported to the owner by email. | both | [@RobSpera](https://x.com/RobSpera/status/2126337886131749082), 2026-11-27 | unknown, no details |
| B22 | **A long chat full of tool steps jumps or goes almost empty when scrolled up**, and a repeated-call notice runs off the right edge in red. The page counted folded steps as messages. | iOS (video sent by a user) | to the owner, 2026-12 | open (web). Native Android: the notice is never drawn; scrolling back used to stop after about five turns, because a page of steps held nothing to show, and now goes on until there is something to read (`OlderHistoryTest`) |

### 1b. Missing features and requests

| # | Item | Platform | Source, date |
|---|---|---|---|
| F1 | **Get Android to people properly.** No Play listing. Users said they "can't download the apk", got a 404 for Android, asked "No android version?" and "Why don't you put it in play store?". The owner replied that the Play Store "takes a bit of time". Before launch, about a dozen users asked "when android". | Android | [@Sujaltwt](https://x.com/Sujaltwt/status/2126337411244531853), [@abhishekashwinc](https://x.com/abhishekashwinc/status/2126361632045748478), [@heyim_shree](https://x.com/heyim_shree/status/2126360101758124460), [@Sujaltwt](https://x.com/Sujaltwt/status/2126338468532126034), [#16](https://github.com/DuskBotAI/duskbot/issues/16), 2026-11-17 to 11-27; Play 404 checked 2026-12-08 |
| F2 | **Use the phone without the computer on.** Users asked: "can i use it on my phone without keeping my Mac open?", "chat with my agents even when my mac is offline", "keep it working even with the mac lid closed?" and "It says I need a computer to set it up??" | both | [@MadebyPrasoon](https://x.com/MadebyPrasoon/status/2125972583321686482), [@MadebyPrasoon](https://x.com/MadebyPrasoon/status/2122420123785154835), [@jayyseo](https://x.com/jayyseo/status/2122734336961302861), [@rosch_weston](https://x.com/rosch_weston/status/2122723458014753249), 2026-11-16 to 11-26 |
| F3 | **Show real progress, not "Working...".** One user asked for "intermediate progress updates while the bot is cooking". Another said the app "needs to show tool calls and reasoning steps so you can stop the agent as soon as something looks off". | both | [@bilkulanmol](https://x.com/bilkulanmol/status/2128056324558839943), 2026-12-02; [@Sharky45701](https://x.com/Sharky45701/status/2122731375539183980), 2026-11-17 |
| F4 | **Talk to the bot while it works, and stop or pause it.** Users asked "Can I talk to my bot while they are working on something?" and said "reply while it's working is the one i'd use most". Another asked for pause and resume, and for stopping a single command. | both | [@Shorox71](https://x.com/Shorox71/status/2122571872722395529), [@smobilefactory](https://x.com/smobilefactory/status/2122799370362077512), [#84](https://github.com/DuskBotAI/duskbot/issues/84), 2026-11-17 to 11-18 |
| F5 | **Return adds a new line; the send button sends.** While a bot works, the only send control was an unlabeled clock. | iOS | [#19](https://github.com/DuskBotAI/duskbot/issues/19), 2026-11-17 (fixed) |
| F6 | **Full-width bot replies on the phone**, with user bubbles up to about 85%. | iOS | [#11](https://github.com/DuskBotAI/duskbot/issues/11), 2026-11-17 (fixed) |
| F7 | **Preview .md and .txt files in the app** instead of downloading them. "the most common type of file my bots send me". | both | [#21](https://github.com/DuskBotAI/duskbot/issues/21), 2026-11-17 (fixed) |
| F8 | **Delete messages or turns.** "Delete from here down" shipped. | both | [#206](https://github.com/DuskBotAI/duskbot/issues/206), 2026-11-23 |
| F9 | **Live Markdown styling** in the composer while typing. | both | [#516](https://github.com/DuskBotAI/duskbot/issues/516), 2026-12-04 (open) |
| F10 | **Rich cards for weather, scores and similar** ("especially on mobile"). The owner says `show_widget` already covers this. | both | [#338](https://github.com/DuskBotAI/duskbot/issues/338), 2026-11-25 (open) |
| F11 | **Bigger text.** "No font resizing". | both | [#200](https://github.com/DuskBotAI/duskbot/issues/200), 2026-11-22 |
| F12 | **A way to hide bot-to-bot replies** in chat. | both | [#393](https://github.com/DuskBotAI/duskbot/issues/393), 2026-11-28 (shipped) |
| F13 | **Watch a bot's browser** on a remote machine or cloud from the phone. | both | [#73](https://github.com/DuskBotAI/duskbot/issues/73), 2026-11-18 (fixed) |
| F14 | **The Android APK should say when a new version is out.** | Android | [#353](https://github.com/DuskBotAI/duskbot/issues/353), 2026-11-26 (shipped) |
| F15 | **"Allow to use it from the web as well"**, seeing the bot's screen like the app does. | web | [@Azuzuly](https://x.com/Azuzuly/status/2126382131454861604), 2026-11-27 |
| F16 | **"What can dusk bot do on mobile that it can't on desktop?"** A positioning question that points at phone-first value: notifications, voice, share, widgets. | both | [@tylermart](https://x.com/tylermart/status/2126022025601024122), 2026-11-26 |
| F17 | **"Is the phone app out yet?"** At the 2026-11-16 launch, people did not know the phone app existed. | both | [Product Hunt](https://www.producthunt.com/products/dusk-bot), about 2026-11-18 |

### 1c. UX friction

| # | Item | Platform | Source, date |
|---|---|---|---|
| U1 | **Confusing connection status.** "Online" in the app does not mean the phone can reach the computer, so users see "online" but can't connect. | both | [#351](https://github.com/DuskBotAI/duskbot/issues/351), 2026-11-25 |
| U2 | **Too many pairing paths**: QR, a 12-character code, a link, LAN, Tailscale, relay, Cloudflare and own-server CLI. Most bug reports are pairing. | both | B6, B7, [#352](https://github.com/DuskBotAI/duskbot/issues/352) |
| U3 | **Settings don't follow across devices.** Voice (B2), connected apps (B19), and the voice option greyed out after moving to cloud. | both | [#530](https://github.com/DuskBotAI/duskbot/issues/530), [#520](https://github.com/DuskBotAI/duskbot/issues/520), [#374](https://github.com/DuskBotAI/duskbot/issues/374) |
| U4 | **Confusion between pre-launch and launch builds.** "what is the difference between the current duskbot mobile app and the one you are launching tomorrow?" | both | [@atpaawej](https://x.com/atpaawej/status/2125974214045999607), 2026-11-26 |
| U5 | **Sign-in confusion.** "how do I log in" (translated). | unknown | [@uh143322351721](https://x.com/uh143322351721/status/2126374709940072593), 2026-11-27 |
| U6 | **"I'm sorry but the bots are ugly"** (one voice; others love the mascots, see P5). | unknown | [@AlexanderA70884](https://x.com/AlexanderA70884/status/2126477064484147292), 2026-11-28 |
| U7 | **"Analytics you cant turn off btw."** | n/a | [@Fx_Stray](https://x.com/Fx_Stray/status/2123204331784503690), 2026-11-18 |
| U8 | **Bug reports aren't linked to the reporter's account**, so errors can't be traced. | both | Hindsight memory, 2026-11-11 |

### 1d. Praise

| # | Item | Platform | Source, date |
|---|---|---|---|
| P1 | "android app is smoth" | Android | [@AymenLouhab](https://x.com/AymenLouhab/status/2126614974625722635), 2026-11-28 |
| P2 | "Damn bro, for mobile" and "shipped mobile before i finished my todo list" | both | [@amitkushh](https://x.com/amitkushh/status/2126366282912292959), [@deepak_twt_](https://x.com/deepak_twt_/status/2126347797960265926), 2026-11-27 |
| P3 | "Best designed grok bot alternative i have seen." | n/a | [@sharadnotes](https://x.com/sharadnotes/status/2122698854890078677), 2026-11-17 |
| P4 | "feels more intuitive than openbot" | n/a | [@blackispeg](https://x.com/blackispeg/status/2129690269125853330), 2026-12-06 |
| P5 | "I really love those little 8-bit creatures" and "The tiny mascot is a nice touch too" | n/a | [@dingson](https://x.com/dingson/status/2126189663115411892), [@luffyselah](https://x.com/luffyselah/status/2122824915107910096) |
| P6 | Praise for how fast the owner ships feedback. | n/a | [@ramxcodes](https://x.com/ramxcodes/status/2127081453414715451), 2026-11-29 |
| P7 | App Store: 5.0 stars, with 3 ratings across 2 countries. | iOS | [listing](https://apps.apple.com/us/app/dusk-bot/id6834725640), checked 2026-12-08 |

---

## 2. Top 20 for the native apps (ranked)

The rank is set by how often people raised an item, how badly it hurts, and whether native fixes it structurally. Effort: S = days, M = 1 to 2 weeks, L = more.

| Rank | Do this | Platform | Effort | Why (items) |
|---|---|---|---|---|
| 1 | **Ship Android on Google Play** (the closed test with 12 testers for 14 days starts the clock now; see `docs/store-launch.md`). Keep the APK update line until then. | Android | M (mostly calendar time) | F1, F14, B9(6). The loudest single complaint. |
| 2 | **One native byte-safe network layer** (URLSession / OkHttp) for uploads, downloads, SSE and relay streams. No string bodies anywhere. Add a transport test for binary round-trips. | both | M | B4, B5, B7. These were all WebView/CapacitorHttp failures. |
| 3 | **Pairing that just works, with honest status.** One primary path: a signed-in account plus the computer picker, with QR as the fallback. Show "reachable", not "online". Name the exact fix when a route fails. Handle LAN cleartext, local-network permission, Tailscale and relay node affinity. | both | L | B6, B8, U1, U2 |
| 4 | **Phone-first without a computer:** make "Use dusk cloud" a first-class first-run choice, and say plainly when a bot needs the computer awake. | both | M | F2, F16, "It says I need a computer". Needs an owner OK if it reshapes first run (memory `dusk-onboarding-order`). |
| 5 | **Rich notifications:** decrypt the sealed preview in the iOS Notification Service Extension and the Android FCM handler. One notification per conversation, cleared on all devices when read. A tap switches to the source place. Monochrome small icon. | both | M | B3, B9 |
| 6 | **Real progress while the bot works:** the working line names the actual step (it already maps steps to words) and updates promptly. Tapping it shows the current step and a Stop. | both | M | F3, F4. See the conflicts in section 3. |
| 7 | **Talk while it works:** a typed message during a turn queues or steers, with a clear label. Stop is reachable. | both | S | F4, F5 |
| 8 | **Native keyboard handling:** Return adds a new line, send is a button, the composer sits above the keyboard, focused fields scroll into view, and there is no page zoom. | both | S (free in SwiftUI and Compose if built right) | B13, B14, F5 |
| 9 | **Remote desktop trackpad:** the native gesture layer maps taps to the pointer through current geometry. | iOS first, then Android | M | B1 (open) |
| 10 | **Media and file viewers:** native video and audio players, QuickLook / PdfRenderer, and Markdown preview with Save. | both | M | B4, F7 |
| 11 | **Settings sync from the server**, never cached forever: voice config, connected apps, models. Refresh on screen focus and on push. | both | M | B2, B19, U3 |
| 12 | **Lists that scroll everywhere:** model picker, settings, sheets. Check with long lists. | both | S | B16 |
| 13 | **Scanner with a visible Close and Back**, using VisionKit on iOS and CameraX/ML Kit on Android. | both | S | B15 |
| 14 | **Transcript correctness:** fetch the newest page on open, never show a bare day stamp, keep hidden tool steps out of paging. | both | M | B17 |
| 15 | **A durable outbox:** offline sends survive restarts and race-free loads. | both | S | B18 |
| 16 | **Share extension and share target** that never redirect to another bot and keep images when switching place. | both | M | B12 |
| 17 | **Live Activity and Android ongoing notification** that always reconcile to done. | both | S | B10 |
| 18 | **Provider sign-in in ASWebAuthenticationSession / Custom Tabs**, so closing the browser keeps the sheet. | both | S | B11 |
| 19 | **Dynamic Type and font scale honoured everywhere.** Full-width bot replies, user bubbles up to 85%. | both | S | F11, F6 |
| 20 | **In-app "Give feedback" carries the account and app version** (with consent), so reports are traceable. | both | S | U8 |

---

## 3. Things that contradict the current native design (`design-spec.md`)

1. **The composer never shows Stop, but users want to stop or steer the agent.**
   - The spec (§0.4) keeps Stop off by the owner's rule, behind `composerStopEnabled`.
   - Two users ask to see steps "so you can stop the agent as soon as something looks off", and another asked for pause and resume (F3, F4, #84).
   - The iPhone 1.0 composer had Stop (#19).
   - Owner call: keep it off, or put Stop where it doesn't read as chrome, for example in the working line or its hold menu.
2. **"Chat only: no tool chips" versus "show tool calls and reasoning".**
   - The spec bans tool chips and receipts (header rules).
   - Users want visible steps (F3).
   - The working line already maps steps to words ("Searching", "Running a command"), so the conflict is narrower than it looks.
3. **Fun words and slow rotation work against "progress, not Working...".**
   - The spec holds a step word for at least 5.9s, adds fun words ("Shenaniganing", "Bamboozling") after 15s at 25 to 50% odds, and shows no counter (§2.8 working line).
   - The user asked for real intermediate progress (F3).
   - Suggestion: when a real step is known, always show it, and use fun words only while the bot is thinking with no step.
4. **First run assumes a computer.**
   - The spec's Welcome body says "In dusk bot on your computer, go to Settings › Phone and scan the QR", and "Connect your AI" is desktop only (§0.1, §2.1).
   - Users asked for phone-only use and were put off by "need a computer" (F2).
   - A cloud-first path exists (§2.4), but it is not the lead.
   - Changing the order needs an owner OK.
5. **The hold menu has no "Delete from here down".**
   - "Delete from here down" shipped for #206 (in the message menu).
   - The §2.11 hold menu list doesn't include it. Either the phone web app lacks it, or the spec missed it. Check `MessageHold.tsx`.
6. **No Play Store path in the spec.**
   - §2.14 only has the APK update line ("{app} {version} is out." / "Download").
   - Plan for Play distribution. On Play builds, hide sideload update prompts and use Play in-app updates.
7. **No conflict on glass.** No user mentioned glass or the visual chrome on the phone. The only visual complaint is "bots are ugly" (one person), against several who praise the mascots. The glass decision is the owner's taste, not user-driven.

---

## Gaps in this research

- **X search was empty.** Nitter search returned "No items found" for every query (it looks broken, not rate-limited). X coverage comes from reading reply threads under the owner and brand posts. The owner's with_replies stops at 2026-11-28, so replies after that are under-covered.
- **No written store reviews.** The App Store has none. The Play listing is not public, so there are no Play reviews.
- **Reddit was only covered through web search.** Reddit and Hacker News returned nothing relevant.
- **"Fixed" means GitHub says fixed.** I did not re-test any of them on a device. #510 and #511 were closed with no comment.
- **One handle is unverified.** "@javicitou_" mentioned "iOS 1.5 bugs"; I could not confirm it was about this app, so it is excluded.
