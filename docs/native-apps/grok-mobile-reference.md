# Grok Bot mobile: reference spec for the dusk bot native apps

Captured 2026-12-08. Images are in `/Users/siddharth/Desktop/dusk-review/2026-12-07-native-apps/grok-ref/`; the full list is in section (e).

## Sources and how far to trust each

| Source | What it gives | Trust |
|---|---|---|
| **Store frames.** App Store "Grok Bot" id 6794501026 (seller X Corp., bundle `co.anysphere.sand`, v1.30.0, first release 2026-08-11, updated 2026-12-04). Google Play `ai.x.grok.bot` (updated 2026-12-05). | The real phone layout: chat list, chat header, composer, sheets, create-bot. | Layout and colour are real. Sizes are estimated from marketing frames inside device mockups, so read them as ±2pt. |
| **Harness renders.** The Grok Bot 0.78.5 renderer in `~/Desktop/code/grok-ref`, rendered at 390x844 @3x with `isMobile`. | Exact computed values (`getComputedStyle`) for bubbles, type, composer, the working state and colours, light and dark. | Exact for the shared renderer. It is still the desktop shell squeezed onto a phone: a left bot rail, a centred header pill, no back button. Use it for tokens, not for phone layout. |
| **X and press.** | Nothing usable. | The Nitter mirror returned no matching tweets for any query (search, profiles, `from:`). 9to5Mac (2026-08-11) has only an icon hero. |

Nothing from `vendor/` (code, CSS, fonts, icons, assets) was copied. Every value below is a measurement or a description.

---

## (a) What makes Grok Bot mobile feel minimal

1. **One quiet ground and almost no chrome.**
   - Light is #FCFCFC, dark #121212.
   - No title bar, no tab bar, no separators, no section cards.
   - Chat has three floating pieces (back, identity pill, more). Home has three (avatar, search, plus).
2. **Small, even type.**
   - Messages are 14 to 15 over 20, not 17 over 24.
   - Weights stay at regular (420) and medium (500). Only markdown bold reaches 600.
   - Even the onboarding headline is 28/34 at 420, not semibold.
3. **One accent, owned by the bot.**
   - The user's bubble and the send disc take the bot's colour (Chief of staff black, Nova blue, Ember red). Nothing else on screen is coloured.
   - Proven in the harness: switching bots changes only those two fills.
4. **The assistant gets a soft tonal bubble.**
   - Ink at 6% over the ground, which flattens to about #EFEFEF in light and #1B1B1B in dark, plus a faint top-light gradient.
   - No border, no shadow, no avatar beside it.
5. **The bot's character is the only illustration.**
   - The coloured mascot with two slanted eye slits stands in for avatars, the working indicator, empty states and onboarding.
   - There are no letter avatars anywhere.
6. **The list is flat.**
   - Home is a pinned row of large mascots, then plain rows (mascot, name, time, one-line preview).
   - No "Pinned" or "Chats" headings, no dividers, no folder chrome in the store frames.
7. **The working state is a line of text, not a component.**
   - A 28px animated mascot plus a shimmering 14/22 label ("Thinking it through", "Digging around", "Typing…").
   - No bubble, no spinner, no card.
8. **Timestamps are rare and centred.**
   - One centred "Today 8:00 AM" (12/16, ink 68%) per session gap.
   - Per-message times are present but hidden (opacity 0) until asked for.
9. **Rich results are white cards, and only results are cards.**
   - Mail drafts, calendar, links and files use #FFFFFF, radius 20, a 0.5px ink 12% ring and a 2px/8px 3.5% drop.
   - Conversation stays in bubbles; actions are black or grey pills inside the card.
10. **Buttons are circles and pills, never boxes.**
    - Round glass buttons in the bars, a pill composer, 28px tonal discs inside it.
    - The primary button is a black pill; the secondary is a grey pill.

---

## (b) Token table

"Grok" values are measured in the harness at 390x844 unless marked *store est.* "dusk" values are read from:
- iOS: `apps/ios-native/App/Sources/DesignSystem/Theme.swift`
- Android: `apps/android-native/app/src/main/java/bot/dusk/mobile/ui/theme/{ChatTokens,Type}.kt`

Both apps already copy Grok's colour system (`grokFill`), so most colours match and the gaps are in **size and type**.

### Colour

| Token | Grok light | Grok dark | dusk light | dusk dark | Match? |
|---|---|---|---|---|---|
| App ground | #FCFCFC | #121212 (rail #0E0E0E) | #FDFDFD | #121212 | yes |
| Ink | #1C1C1C | #F5F5F5 | #1C1C1C | #F5F5F5 | yes |
| Secondary ink (timestamps, hints) | ink 68% | ink 66% | ink 68% (iOS) / 68% (Android `AD`) | 66% / 66% | yes |
| Tertiary ink (row time, icons) | ink 56% | ink 54% | ink 65% (iOS) / `A6` 65% (Android) | 54% / `8A` 54% | light is 9 points darker in dusk |
| Placeholder | ink 40% | ink 38% | not a token (system default) | | add a token |
| Assistant bubble | ink 6% over ground (about #EFEFEF) + top gradient white 16%→0 + 0.5px inset ring ink 6% | ink 4% (about #1B1B1B) + white 3% gradient | #EFEFEF flat | #1B1B1B flat | colour yes; the gradient and ring are missing |
| User bubble | bot colour, deep shade, e.g. Nova #126FD4, Ember #C82532, Quill #0D9655, Pixel #C82779; neutral bot #1C1C1C (store "Chief of staff" #0D0D0D) | Nova #116DD2 | `botFill` (e.g. blue #286EF9, red #EF3A3F, neutral #1C1C1C) | neutral #3B3B3B | concept yes. **Grok's bubble is a darker shade than its send disc**; dusk uses one fill for both |
| Send disc | bot colour, bright shade, e.g. Nova #1680F3, Ember #E72E3B | #116DD2 | same as the bubble | | split the shades |
| Text on user bubble | #FFFFFF | #F5F5F5 | #FFFFFF | #F5F5F5 | yes |
| Composer fill | #FFFFFF | #1F1F1F | iOS #FFFFFF, Android **#F0F0F4** | iOS #1F1F1F, Android **#2B2B2F** | Android differs |
| Composer border | 1px ink 24% | 1px ink 22% | hairline ink 24% (iOS) / `3D` 24% (Android) | 22% | yes |
| Composer shadow | 0 2 8 -1 black 5%, 0 1 2 black 3% | same | glass on iOS | | iOS uses Liquid Glass instead |
| Tonal disc (attach, mic) | ink 6% + 0.5px inset ink 8%, icon ink 56% | ink 4% + inset 6%, icon ink 54% | | | check |
| Header pill | #FFFFFF, 1px ink 8%, shadow 0 4 12 -1 ink 8% + 0 2 4 -2 ink 6% | #1F1F1F, 1px F5 6%, no shadow | glass | glass | iOS glass is fine; Android should use these |
| Result card | #FFFFFF, r20, ring 0.5px ink 12%, 0 2 8 ink 3.5% | #1F1F1F, ring F5 10% | code block #FFFFFF / #1F1F1F | | yes for code; reuse it for cards |
| Unread "NEW" label | #0B6DD3 | | unread #0B6DD3 | #4D9BFF | yes |
| Primary button | #1C1C1C pill, text #FCFCFC | | | | |

### Type

Grok's face is the system font (`-apple-system` and system-ui) at weight 420. dusk bundles Geist by decision (design-spec 1.2), so the sizes below are what to copy; the face is the owner's call (see the last note in (d)).

| Role | Grok | dusk now (iOS / Android) | Change? |
|---|---|---|---|
| Message body (both bubbles) | **14/20 w420** harness; **about 15/20** *store est.* (line pitch 20.3pt, glyph band 14.4pt on a 393pt screen) | **17/24 w400 +0.01em** | **yes: 15/20** |
| Assistant prose paragraphs | 14/22, gap between paragraphs 10, list items about 8 apart (*store*: 28.4 pitch versus 20.3 line) | 17/24 | yes: 15/21, paragraph gap 10, list gap 6 |
| Markdown bold | w600 | w600 | no |
| Header bot name | 14/20 w500 | 17 w500 (`titlePill`, `chatTitle`) | yes: 15/20 w500 |
| Session timestamp (centred) | 12/16 w420, ink 68%, padding 6 0, margin 14 top 8 bottom | 13/16 tertiary | yes: 12/16, secondary ink |
| Per-message time | 12/12 w500, ink 56%, hidden (opacity 0) | 13/16 shown | hide by default |
| Composer text and placeholder | 14/20; placeholder ink 40% | 17 (`field`) | yes: 15/20, ink 40% |
| Working line label | 14/22 shimmer | 17/24 | yes: 15/20 |
| Unread divider | 11/16 w500 +0.005em, uppercase "NEW", accent | none | add only if dusk shows unread in-chat (it does: `unread`) |
| System event ("Created routine ·") | 12/16, ink 68%, chip 24 tall, r full | | match if dusk has one |
| Onboarding headline | **28/34 w420 −0.02em** | 26/29.9 **w600** −0.025em | yes: 28/34 w400 (Geist has no 420 on iOS) |
| Primary button label | 14/20 w420 in a 36 pill (desktop scale); store pill about 48 tall | 17 w600, 52 tall | lighter: 16 w500 |
| Home row name | *store est.* about 16 w500 | 17 w400 (600 unread) | 16 w500 |
| Home row preview and time | *store est.* about 14 ink 56%, time about 13 ink 56% | 15 secondary, 13 tertiary | 14 / 13 |

### Shape, space and size

| Token | Grok | dusk now | Change? |
|---|---|---|---|
| Transcript side inset | 16 | 16 | no |
| Gap between bubbles | 16 flat (margin-top 12 + row padding 2+2), the same within and across speakers | 16 between groups, 4 inside a group | optional: 8 inside a group (see d) |
| Bubble radius | **18**, all corners, no tail | 20 | yes: 18 |
| Bubble padding | **7 / 12** (both sides) | user 8/14, bot 8/16 | yes: 7/12, or 8/12 at 15pt |
| User bubble max width | `min(80%, column − 82)` | column − 44 | yes: column − 82 |
| Assistant bubble max width | the same formula in the harness; *store* shows about column − 50 | column − 44 | keep |
| Image tile | r12, 6 gap in a strip, 0.5px ring ink 8% | r12 | no |
| Header height | 61 (padding 10 0) | 44 bar + 4 + 8 | about the same |
| Header pill | 41 tall, padding 7.5/13.5/7.5/7.5, avatar 24, gap 8, r full | 44 tall, padding 10/16 | close; avatar 24 |
| Header buttons (store) | round about 44, glass | 44 | no |
| Composer | **44 tall, r22**; content inset 44 left, 80 right; dock padding 0 16 16 | **48 tall, r24** | yes: 44/r22 |
| Composer discs | **28** (attach, mic, send), r full | 32 drawn, 44 hit | yes: 28 drawn, keep 44 hit |
| Composer "+" position (store iOS) | a **separate circle outside the pill**, left | inside the pill | yes (iOS); Android optional |
| Icon size in discs and rail | 18 to 20 | | 18 |
| Working line | height 36, padding-left 8, gap 8.5, mascot 28, margin-top 12 | 36 / 8 / 8.5 (already ported) | text size only |
| Result card radius | 20 | code 14 | cards 20 |
| Settings dialog | r14, 1px ink 12% (desktop) | sheet top r28 | no (phone uses sheets; store "Plugins" sheet is grey #F2F2F2 with r about 28) |

---

## (c) Screen by screen

### Chat list (home)
**Store:** `store-android-grokbot-04.png`; the iOS app matches by layout.

- **Top bar.**
  - Left: the user's avatar in a 36 to 40 round button.
  - Right: two round glass buttons, search and plus.
  - No title, no place name, no large title.
- **Pinned row.**
  - Three big mascots (about 64pt on a 393pt screen, *est.*) with their names under them, 13, ink about 70%.
  - The main bot has a small orange star badge at the bottom-right of its mascot.
  - The row has no label and no tile background.
- **List.**
  - Each row is the mascot (about 44 to 48, the mascot shape itself on the ground, no circle), then the name (about 16 w500, ink), the time right-aligned (13, ink 56%), and a one-line preview under it (14, ink 56%).
  - Rows are about 80 high with no separators and no section headers.
- **dusk now** (`home-light-17pro.png`, `home-after-phone-light.png`):
  - A place switcher title ("Sim iPhone", or "Emulator Pixel" as a 28 large title on Android).
  - "Pinned", "Work", "Home" and "Chats" headings.
  - Letter avatars in coloured circles.
  - Android has a "Search" field plus a black "New chat" pill at the bottom.

### Chat header
**Store:** `store-ios-grokbot-02.png`.

- A round glass back button on the left.
- An identity pill **left-aligned next to back**: avatar 24, name 14 to 15 w500.
- A round "…" button on the right.
- Nothing under the bar: no subtitle, no status line.
- The harness centres the pill only because it is the desktop shell.
- dusk now centres the pill at 17pt.

### Transcript
**Harness:** `harness-transcript-light.png`, `-dark`. **Store:** `store-ios-grokbot-02.png` to `-06.png`.

- One centred session time ("Today 8:00 AM").
- Bubbles are 16 apart.
- Images are rounded r12 tiles in a strip above the user bubble.
- A routine or system event is one grey 12pt line with a chip.
- Rich results (mail draft, calendar, link cards, file) are white r20 cards with a hairline ring, full column width, outside any bubble.

### Assistant reply style
- **A bubble, not plain text on the ground** (both store and harness).
- Tonal ink 6%, r18, padding 7/12, text 14 to 15 over 20, paragraphs 10 apart.
- Numbered lists use grey numerals with bold leads.
- No avatar or name next to replies, even in a 1:1 chat.
- The group chat shows the speaker mascot: see `harness-group-light.png`.

### User bubble
- The bot's colour (deep shade), white text, r18, padding 7/12, max `column − 82`.
- No tail and no read receipts.
- Attachments sit above it as separate tiles.

### Working state
**Harness:** `harness-thinking-*`, `harness-tool-*`, `harness-streaming-*`.

- An unbubbled line at the bottom: the bot's mascot at 28px (animated) and a shimmering label.
- The labels in order: "Thinking it through", then "Digging around" during tools, then "Typing…" while streaming.
- The shimmer is a gradient across the glyphs:
  - ink 40% → ink 40% at 25% → **ink 100% at 60%** → ink 40% at 75% → 40%
  - background-size 200%, **2.2s, steps(60), infinite**
- The streaming reply grows inside its bubble above the line.
- When done, a "NEW" divider (hairlines either side, accent label) marks where the unread reply starts, and the line goes away.
- dusk's `ChatWorkingLine` already has this geometry (36 tall, 8 padding, 8.5 gap); only its text size (17) differs.

### Composer
**Harness:** bottom of every transcript shot. **Store:** bottom of `store-ios-grokbot-02.png`.

- **Store iOS:**
  - A separate round "+" glass button on the left.
  - A pill field reading "**Ask** Chief of staff".
  - A grey mic disc inside the pill on the right.
- **Harness:**
  - A 44 tall r22 white field with a 1px ink 24% border and a soft 2/8 shadow.
  - 28px tonal attach disc inside on the left.
  - Mic disc and bot-colour send disc on the right.
  - Placeholder "Message Nova" at ink 40%.
- The dock sits 16 from the sides and bottom.
- dusk: 48 tall r24, "+" inside, mic plus waveform; Android fill #F0F0F4.

### Sheets and settings
**Store:** `store-android-grokbot-03.png` (Plugins), `-02.png` (Create New Bot).

- Sheets are a **grey #F2F2F2 card** with large top radius (about 28) over the dimmed home.
- Header: a round back or close button and a 15 to 16 w500 title, left-aligned.
- A pill search field.
- A small grey section label ("Featured", "Team plugins") with "View all" on the right.
- Rows: a 36 to 40 logo tile, a name, a one or two line grey description, and a trailing pill ("Add", or a green tonal "✓ Added").
- Create New Bot:
  - A big mascot preview.
  - The name in a grey r12 field.
  - A grid of 8 shapes, then 12 colour dots (the selected one gets a ring).
  - A full-width black "Create" pill.
- The harness Settings is the desktop dialog and is not representative on a phone (`harness-settings-general-*.png`).

### First run
**Store:** `store-ios-grokbot-01.jpg`. **Harness:** `harness-firstrun-*`, caught mid-animation.

- Light ground.
- Five floating coloured mascots, each a different shape.
- "Grok Bot" wordmark.
- Two stacked full-width pills: black "Log in" and grey "Sign up".
- The harness onboarding: "Meet Grok Bot" at 28/34 w420, then one composer-style field "Ask anything…", then a single black "Next" pill near the bottom.

### Empty
**Harness:** `harness-empty-*`.

- Nothing but the composer: the stage reads "No messages yet" (visually blank), and the rail says "No saved Bots yet" at 12/16 ink 68%.
- No illustration, no suggestion chips.

---

## (d) Change list

Do them in this order. Each change matches a measured value, so later ones do not need re-review against earlier ones.

| # | Change | From | To | iOS file area | Android file area |
|---|---|---|---|---|---|
| 1 | Message text size | 17/24 +0.01em | **15/20**, tracking 0 | `DesignSystem/Theme.swift` `DuskFont.bubble`; `Chat/MessageMarkdown.swift` | `theme/Type.kt` `DuskType.bubble`, `sampleBubble`; `theme/ChatTokens.kt` `ChatDims.body`/`bodyLine`; `chat/ChatMarkdown.kt` |
| 2 | Markdown rhythm | 17/24 paragraphs | 15/21; paragraph gap 10; list item gap 6; h1/h2/h3 to 18/24, 15/21, 15/21 at w600 | `Chat/MessageMarkdown.swift` | `chat/ChatMarkdown.kt` (`mdH1..3`, `inlineCode` 16→14) |
| 3 | Bubble radius | 20 | **18** | `DuskMetric.bubbleRadius` | `ChatDims.bubbleRadius` |
| 4 | Bubble padding | user 8/14, bot 8/16 | **7/12 both** (8/12 if 15pt clips descenders) | `Chat/ChatBubble.swift` lines about 113-114, 162-163 | `chat/Bubbles.kt` lines about 90, 112 |
| 5 | User bubble max width | column − 44 | **column − 82** (assistant stays at − 44) | `Chat/ChatBubble.swift`, `Chat/ChatColumn.swift` | `ChatDims.bubbleMaxInset` (split into user and bot) |
| 6 | Bubble finish | flat fill | add a top gradient (white 16%→0 light, 3% dark) and a 0.5px inner ring ink 6% on both bubbles | `Chat/ChatBubble.swift` background | `chat/Bubbles.kt` |
| 7 | User bubble versus send shade | one `botFill` | the bubble uses the deeper shade (about 12% darker: blue #286EF9 to #1F5FD6, red #EF3A3F to #C82532), the send disc keeps the bright one | `Theme.swift` bot fill switch | `ChatTokens.kt` add `bubble` to `BotFill` |
| 8 | Header name | 17 w500, pill centred | **15/20 w500**, avatar 24, pill **left-aligned after back** | `Chat/ChatTopBar.swift` (`titlePill`, the `.padding(.horizontal, touch+8)` centring) | chat top bar in `chat/ChatScreen.kt`; `DuskType.chatTitle` |
| 9 | Session timestamp | 13/16 tertiary | **12/16 secondary (ink 68%)**, 14 above, 8 below; hide per-message times until long-press or swipe | `Chat/ChatTranscript.swift` | `chat/ChatScreen.kt`, `DuskType.timestamp` |
| 10 | Working line | 17/24 | **15/20**, shimmer gradient 40/40/100/40/40 at 0/25/60/75/100, 200% size, 2.2s stepped (60) | `Chat/ChatWorkingLine.swift:103` | `chat/WorkingLine.kt`, `DuskType.workingLine` |
| 11 | Composer size | 48 tall r24, discs 32 | **44 tall r22, discs 28** (44 hit kept), placeholder 15/20 ink 40% | `Composer/ComposerStyle.swift` `height`; `Composer/ComposerBar.swift` | `ChatDims.composerMin`/`composerRadius`; `composer/Composer.kt` |
| 12 | Composer fill (Android) | #F0F0F4 / #2B2B2F | **#FFFFFF / #1F1F1F** + 1px border ink 24% / 22% + shadow 0 2 8 −1 black 5% | (iOS already #FFFFFF/#1F1F1F) | `ChatTokens.kt` `composer` |
| 13 | Composer "+" (iOS) | inside the pill | a separate 44 glass circle to the left of the pill, as in the store frames | `Composer/ComposerBar.swift` | optional (store Android frames do not show chat) |
| 14 | Placeholder copy | "Message Nova" | **"Ask Nova"** (store wording) | composer placeholder string | same |
| 15 | Tertiary ink (light) | ink 65% | **ink 56%** | `DuskColor.inkTertiary` | `ChatColors.inkTertiary` `0xA6`→`0x8F` |
| 16 | Home avatars | letter in a coloured circle | the bot's **mascot** (body plus eyes, already drawn in chat by `ChatAvatar`/`Mascot.kt`) on the ground, 48 rows, about 64 pinned | `Home/HomeRow.swift` (avatar at line about 16) | `home/HomeParts.kt`, reuse `chat/Mascot.kt` |
| 17 | Home headings | "Pinned", "Chats" labels | **drop "Pinned" and "Chats"**; keep folder names only when the user made folders, at 13 ink 56% | `Home/HomeView.swift` | `home/HomeScreen.kt` |
| 18 | Home row type | name 17 w400, preview 15, time 13 tertiary | name **16 w500**, preview **14 ink 56%**, time 13 ink 56% | `Home/HomeRow.swift:89-106` | `DuskType.rowName`/`rowPreview`/`rowTime` |
| 19 | Home top bar | place title (large on Android) + profile; Android bottom search + "New chat" pill | profile avatar left, round **search** and **plus** right; the place control moves into the profile or a quiet chip (owner call: the place switcher is a dusk feature) | `Home/HomeView.swift`, `Home/HomeBottomBar.swift` | `home/HomeBars.kt`, `home/PlaceControl.kt` |
| 20 | Onboarding headline | 26 w600 | **28/34 w400 −0.02em** | `DuskFont.headline` | `DuskType.headline` |
| 21 | Buttons | 52 tall, 17 w600 | about 48 tall, **16 w500**, black pill primary, grey pill secondary | `DuskFont.button` | `DuskType.buttonLabel` |
| 22 | Result and connector cards | code block style only | white r20, ring 0.5px ink 12%, shadow 0 2 8 ink 3.5% for every rich result | `Chat/ChatBubble.swift` card paths | `chat/Bubbles.kt` |

### Not changing
- Colours: ground, ink, bot fills and the bot bubble already match Grok.
- The 16 side inset.
- The 44 touch targets.
- The working-line geometry.
- Liquid Glass on iOS bars, which matches the store's round glass buttons.
- The 16 gap between groups.
- Optional: Grok also uses 16 *inside* a group. dusk's 4 reads tighter. 8 is a fair middle if the owner wants it closer.

### Owner call: the face
Grok uses the system font (SF Pro on iOS) at 420. A large share of its "plain" feel is SF at small sizes. dusk bundles Geist on purpose (design-spec 1.2: "Do not switch to SF Pro or Roboto silently"). The size changes above get most of the way with Geist. Switching to the system face is a separate decision for the owner.

---

## (e) Captured images

All are in `/Users/siddharth/Desktop/dusk-review/2026-12-07-native-apps/grok-ref/`.

**Store, Grok Bot (real phone UI in marketing frames)**

| File | What it shows |
|---|---|
| `store-ios-grokbot-01.jpg` | welcome: mascots, black "Log in" and grey "Sign up" pills |
| `store-ios-grokbot-02.jpg` | chat: header, centred time, grey assistant bubble with a list, black user bubble, composer |
| `store-ios-grokbot-03.jpg` | chat with a Google Calendar connected card and A/B/C options |
| `store-ios-grokbot-04.jpg` | chat with link cards and a black "Approved." reply |
| `store-ios-grokbot-05.jpg` | chat with a Mail draft card and black "Send" pills |
| `store-ios-grokbot-06.jpg` | chat with a routine, a summary bubble and a file card |
| `store-android-grokbot-01.png` | welcome (Android frame) |
| `store-android-grokbot-02.png` | Create New Bot sheet: mascot, name, shapes, colours, black "Create" |
| `store-android-grokbot-03.png` | Plugins sheet: search, featured rows, Added and Add pills |
| `store-android-grokbot-04.png` | **chat list**: top bar, pinned mascots, rows |

**Store, main Grok app (context only, a different product)**
- `store-ios-grok-01.jpg` to `05.jpg` (id 6670324846)

**Harness renders (390x844 @3x, isMobile)**
- Transcript: `harness-transcript-light.png`, `harness-transcript-dark.png`
- Working states: `harness-thinking-light.png`, `-dark`, `harness-tool-light.png`, `-dark`, `harness-streaming-light.png`, `-dark`
- Done state with the unread divider: `harness-done-light.png`, `-dark`
- Other chat content: `harness-widget-light.png` (result card), `harness-group-light.png` (group chat)
- Dialogs and panels: `harness-newbot-light.png`, `harness-panel-details-light.png`, `harness-settings-general-light.png`, `-dark` (desktop dialog, not representative)
- Empty and first run: `harness-empty-light.png`, `-dark`, `harness-firstrun-light.png`, `-dark` (mid-animation)

**dusk now, for comparison**
- `/Users/siddharth/Desktop/dusk-review/2026-12-07-native-apps/ios-polish/chat-stream-light-end.png`
- `/Users/siddharth/Desktop/dusk-review/2026-12-07-native-apps/ios-polish/home-light-17pro.png`
- `/Users/siddharth/Desktop/dusk-review/2026-12-07-native-apps/android-polish/chat-after-light-rest.png`
- `/Users/siddharth/Desktop/dusk-review/2026-12-07-native-apps/android-polish/home-after-phone-light.png`

## Gaps

- **Not seen on a real device:** the thinking or streaming state, settings, the chat list in dark mode, and the empty state on mobile. The store frames are light only, and the app is paid-beta gated.
- **Store sizes are estimates:** they come from mockup frames, scaled by the screen width as 393pt (iOS) or 412dp (Android).
- **Harness renders:** captured headless with animations disabled. Grok's mobile app may not use the same shell as the desktop renderer: the rail and the centred pill are desktop layout.
