# ChatGPT and Claude mobile: interaction and motion teardown

Gathered 2026-12-08 for the dusk bot native rebuilds. Read it with [research.md](research.md), which covers the sentiment and the 20 rules, the API verdicts and library picks, and [design-spec.md](design-spec.md), which covers our own screens and tokens. This file does not repeat them. It adds how each app moves and behaves, then a copy list and a "beyond them" list.

## 0. How to read the evidence tags

- **[V]** I opened the linked page and it says this. Each [V] carries a link and a date.
- **[O]** I observed this in the apps up to mid 2026 (classic design). It was not re-checked on a Dec 2026 build, so it may have changed in the Nov 19 to 23 redesigns.
- **[E]** This is an estimate: a timing or curve inferred from the platform default the app most likely uses. No source publishes ChatGPT or Claude motion numbers. Treat every [E] as a starting value to tune on a device, not as a measurement.
- **[S]** This is a platform fact, read from SDK or library source.

Source limits:
- Nitter returned empty timelines for both @JustinBleuel and @daniel__designs (Dec 8), so the designer-thread layer comes only from research-x-sentiment.md.
- androidauthority and macobserver returned 403.
- There is no OpenAI or Anthropic engineering post about either mobile app. I searched OpenAI, Anthropic and the Android Developers blog. The only Compose case study is Instagram Direct ([Sep 30 2026](https://android-developers.googleblog.com/2026/09/jetpack-compose-ai-native-ui-instagram-direct.html)).
- I could not play App Store preview videos or YouTube from here.

So the motion numbers in this file are mostly [E]. That is a real gap: someone has to screen-record both apps at 120 fps and step through the frames (section 9).

## 1. TL;DR

- **Navigation.** Both apps moved from a drawer to a custom bottom tab bar in Nov 2026.
  - ChatGPT: Home, More and Dot, with up to 5 pinned tools. Press and hold pins a tool. The New chat button is gone; swipe up in a chat starts a new one. [V]
  - Claude: Chat, Projects, Code and Artifacts, in a bar under the composer. Swipe across the bar to switch tabs, and long-press a tab for its recents. [V]
  - The history drawer survives in both apps, behind a top-left button.
- **Chat screen.** ChatGPT pins your sent message near the top and leaves empty room below it for the reply. [O, plus a pattern write-up] It shows text in soft per-chunk fades, ticks a haptic while streaming, turns Send into Stop, and puts an action row under each reply. Claude animates its spark mark while working. [V]
- **Composer.**
  - ChatGPT: + on the left, then mic for dictation, then voice. While dictating, + morphs into ×. [V]
  - Long-press + shows your 4 most recent photos, and dragging from + attaches one. [V]
  - Hold Send to pick a level (Instant, Thinking, Extended). [V]
  - Claude: the model picker is a small wheel, and long-press sets effort. [V]
- **Voice.** In ChatGPT, GPT-Live replies appear as text in the chat while they are spoken, and voice keeps running in the background. [V] Claude voice opens from a waveform button, defaults to hands-free with a push-to-talk option, and works in CarPlay. [V]
- **Android.**
  - Claude went "full Material 3 Expressive". Its predictive back moves the search bar but shows no preview of the previous screen, the one flaw reviewers flagged. [V]
  - ChatGPT can be the default assistant and has a Quick Settings tile. [V, 2024 to 2025 sources]
- **For dusk bot.** Copy these behaviours on top of real platform navigation (a UINavigationController or NavigationStack push, a Compose predictive-back seek), not a custom drawer. Both apps took heat for custom bars and a laggy drawer.

## 2. Navigation model

### 2.1 ChatGPT, iOS and Android (new design, Nov 19 2026)

- **Bar.** A bottom tab bar with Home (house), More (four circles) and, for eligible users, a Dot tab. Projects can be pinned and shows as a folder. [V] [help 20001723, updated Dec 2026](https://help.openai.com/en/articles/20001723)
  - The preview grid in More reads "Tap and hold an item to pin it to the tab bar". Long-press on a tool gives "Reorder" and "Pin to tab bar". [V] [Digital Trends, Nov 19 2026](https://digitaltrends.com/computing/chatgpt-new-mobile-design)
  - Up to 5 pinned tools, praised for "jiggle physics" when dragged. [V] (research.md section 2)
- **New chat.** On Home you "select the message box to expand it". The model name sits next to + inside the box, and the picker offers Chat or Work. [V] (help, as above)
  - Swipe up in a chat starts a new chat. [V] It is also triggered by Android scrolling screenshots, which wiped temporary chats on 1.2026.251. [V] [community, Sep 20 2026](https://community.openai.com/t/android-swipe-up-for-new-chat-is-breaking-scrolling-screenshots/1399226)
  - The removed button is the top complaint, and OpenAI "may bring back". [V] (research.md)
- **Drawer.** On Home, a two-line menu icon opens a sidebar of recents (newest first) with Search. [V] (help)
  - A swipe also opens it. Android users say it fires "during normal scrolling" and ask for a toggle. [V] [community, Nov 21 2026](https://community.openai.com/t/feature-request-configurable-sidebar-gesture-navigation-in-chatgpt-android/1419139)
  - One user found the iPhone drawer laggy. [V] (research.md)
- **Classic layout** [O]:
  - The drawer opens with a horizontal pan that starts anywhere in the chat, not only at the edge. The chat layer slides right, a strip of it (about 15 to 20% of the width [E]) stays visible and dimmed, and the sidebar is revealed underneath it.
  - The drawer tracks the finger 1:1 and settles with a critically damped spring of about 0.35 to 0.45 s [E]. Tapping the strip closes it.
  - Top bar: menu at the left, model name with a chevron in the centre, new-chat (pencil) at the right.
- **Chat open and close** [O]:
  - Picking a chat in the drawer closes the drawer onto the new chat. There is no push animation, because the chat is the root.
  - From Projects, a chat pushes in from the right with the standard iOS parallax: the outgoing view moves about 30% and dims [S, UINavigationController default].
- **Opt-out.** Settings > New ChatGPT design. Not on iPad, iPhone SE or iPhone Duo at launch. [V] [ai-tldr, Nov 19 2026](https://ai-tldr.dev/releases/openai-chatgpt-new-mobile-experience/)

### 2.2 Claude, iOS (Nov 20 2026, iOS 26+) and Android (Nov 23 2026)

- **Bar.** A custom tab bar directly under the message box: Chat, Projects, Code and Artifacts. [V] [ithinkdiff, Nov 21 2026](https://ithinkdiff.com/claude-mobile-app-redesign-tab-bar-code-sessions), [Design Compass, Nov 23 2026](https://designcompass.org/en/2026/11/23/claude-mobile-app-tab-bar-redesign/)
  - Swipe horizontally across the bar to change tabs. Long-press a tab and its recents list appears just above the bar; long-press Projects lists project names, with "New Project" at the bottom. [V]
  - They tried a native bar first and went custom to "focus more on the message box". [V]
  - On the foldable (Duo) layout the bar goes vertical on the right. [V] (Design Compass)
- **Drawer.** The sidebar is thumb-reachable, with search at its bottom. [V] (ithinkdiff)
  - On Android the hamburger menu is "mainly for chat history now", and a top-corner button opens it. [V] [9to5Google, Nov 23 2026](https://9to5google.com/?p=739740), [Android Headlines, Nov 24 2026](https://www.androidheadlines.com/?p=1326194)
- **Search.** "Pull-down search" is announced as "coming soon to iPhone and iPad". It finds a chat, project or setting, or acts on a chat. [V] [iPhone in Canada, about Oct 29 2026](https://www.iphoneincanada.ca/2026/10/29/claude-iphone-carplay-voice-mode/)
- **Refresh.** "Juggle to refresh" is a custom pull-to-refresh that a designer called a favourite detail. [V] (research.md)
- **Theme switch.** Switching themes plays a ripple: the new theme spreads in a circle from the tap point. [V] (ithinkdiff)
- **Android motion.** Predictive back plays "a smooth animation that moves the search bar" but "doesn't show a preview of the previous screen". [V] (9to5Google, Android Headlines)
  - Bye: "we went full Material 3 Expressive to make everything feel as native as possible". [V] (Android Headlines)
  - The app keeps its own palette, with no dynamic colour. [V]
- **Older classic, both platforms** [V, Oct 2024]: "smoother navigation, primarily through sliding gestures" and a haptic feedback setting. [testingcatalog](https://testingcatalog.com/claude-ai-mobile-update-brings-smoother-navigation-haptic-feedback-and-more)

### 2.3 What this means for dusk bot

- Our home is a chat list with folders and pinned bot tiles (design-spec 2.7), so it is a push model, not a drawer.
- That suits the native stack well: an interactive pop from the edge on iOS and a predictive back seek on Android. Neither app gets this right: ChatGPT has no push for its root chats, and Claude's Android back has no preview.

## 3. Chat screen

| Behaviour | ChatGPT | Claude |
|---|---|---|
| On send | The user message animates to near the top. Empty space below is reserved, and the reply grows into it. The view does not follow the tail until the reply passes the fold. [O] The pattern needs dynamic bottom padding and correction passes ([write-up](https://medium.com/@disgcfrguy/the-scroll-problem-nobody-talks-about-when-building-ai-chat-interface-987c223cafc0), 403 for me, summary from search). Complaints: unwanted jumps and position resets after app switch or rotation ([community](https://community.openai.com/t/bug-report-feature-improvement-request/1419967)). | Classic stays bottom-anchored and follows the stream [O]. Whether the Nov refresh pins the message to the top is unknown. |
| Streaming reveal | Text arrives in chunks. Each new run fades in from 0 to 1 over about 150 to 250 ms [E], with no slide and no per-letter typing [O]. A haptic ticks while it generates, which users read as "not frozen" or "annoying". It turns off below 20% battery or in Low Power Mode [V]. [wccftech](https://wccftech.com/how-to/disable-annoying-haptic-feedback-vibrations-in-chatgpt-for-iphone-tutorial/), [iOS FAQ](https://help.openai.com/en/articles/7885016-chatgpt-ios-app) | Text streams in paragraph chunks with a quieter fade [O]. The Claude spark mark animates while generating [V]. [Pratt critique, Feb 8 2026](https://ixd.prattsi.org/2026/02/design-critique-claude-mobile-app/) |
| Working | A pulsing dot before the first token. Then a "Thinking" label with a moving shimmer across the text, which you can tap to expand into the reasoning summary [O]. | A spark animation plus a status line [O]. Question cards cover the reply (research.md). |
| Stop | Send morphs into a filled square Stop while streaming [O]. | The same: a Stop square in the composer [O]. |
| Jump to bottom | A small round arrow-down button floats above the composer when you scroll up. It fades and scales in at about 0.9 to 1 [E] [O]. | Similar [O]. |
| Action row under reply | Copy, thumbs up, thumbs down, read aloud (speaker), regenerate, and a share or ••• menu [O]. On Android the ••• menu holds Copy, Read aloud and Share [V] (help 20001723). | Copy, retry and thumbs [O]. |
| Hold menu | On a user bubble: Copy, Edit and Select text [O]. On a reply: Copy, Select text, Read aloud and "Branch in new chat" (iOS since Dec 2025) [V]. [MacObserver](https://www.macobserver.com/?p=434685), [TechRadar](https://www.techradar.com/ai-platforms-assistants/chatgpt/the-chatgpt-app-just-got-a-big-upgrade-on-ios-and-android-to-stop-your-chats-spiraling-out-of-control) | Copy and Select text on a user bubble. Copy, retry and feedback on a reply [O]. |
| Edit | Mobile edit behaviour is inconsistent: sometimes it sends a new message, appends instead of replacing, or has no version toggle [V, community 2025 to 2026]. [community](https://community.openai.com/t/chatgpt-mobile-app-cannot-edit-message/1315724) | Editing your last message re-runs the reply [O]. |
| Code, tables, math | Code blocks have a language label and a Copy button and scroll sideways. Tables scroll sideways [O]. | The same, plus artifacts that open full screen (a Code or Artifacts tab since Nov) [V]. |
| Look | User bubble on the right. Replies have no bubble and run full width [O]. Accent colours were dropped in the redesign [V]. | A blue question bubble and a sans reply in the new look [V] (changelog caption, [Nov 20 2026](https://claude.com/changelog/claude-for-ios-design-refresh)). You can pick separate interface and reply fonts [V]. |

## 4. Composer

### ChatGPT

- **Shape.** One rounded field, roughly a capsule when it holds one line and a 20 to 24 pt rounded rectangle when it wraps [O/E].
  - Left: +. Right: mic (dictation) and a waveform voice button.
  - When there is text, Send (arrow up, filled ink) replaces the voice button [O]. While streaming it becomes Stop.
- **Expand.** At about 6 lines the field scrolls inside itself. A drag handle or expand arrow opens a full-screen editor [O].
- **+ sheet.**
  - Tap: a sheet with a strip of recent photos and rows for Camera, Photos and Files, then tools [O].
  - A redesigned photo picker shipped in Aug 2026 [V]. [MacStories](https://www.macstories.net/ios/openai-updates-chatgpt-for-ios-with-customizable-widgets-for-chatgpt-work-and-codex-remote/)
  - Long-press: your 4 most recent photos, and tapping one attaches it. "Long press on + menu to quickly attach recents on iOS" (Adam Fry, Aug 21 2026) [V]. [Digital Trends, Aug 23 2026](https://www.digitaltrends.com/phones/chatgpt-for-iphone-now-lets-users-grab-recent-photos-with-a-long-press/)
  - Press and slide from + attaches a recent photo "with a fluid animation" (@kedia_naman demo, praised by OpenAI staff) [V]. [Digg](https://digg.com/ai/eyit18ob)
- **Hold Send.** Opens a level selector (Instant, Thinking, Extended) before sending [V]. [Business Today, Jun 2 2026](https://businesstoday.in/technology/artificial-intelligence/story/openai-quietly-adds-secret-gesture-to-chatgpt-app-and-new-navigation-features-all-details-534505-2026-06-02)
- **Dictation.**
  - + rotates and morphs into × ("I love how the ChatGPT iOS app turns the + into an x") [V]. [Digg](https://digg.com/ai/vh2qstw3)
  - A live waveform fills the field. Confirm (✓) transcribes into the field and does not send [O].
  - Android loses the cursor after dictation or paste [V] (research.md).
- **Predictions.** A suggested next message appears ghosted in the field. Space accepts it on mobile (out of beta Dec 4) [V] (research.md).
- **Keyboard.** The composer rides the keyboard, and dragging the transcript down dismisses the keyboard interactively [O]. Temporary chat shows only with the keyboard up, and voice starts by accident [V] (research.md).

### Claude

- **Classic.** Placeholder "Chat with Claude". +, two mic icons and a waveform. The + gives files and images, style, and toggles for web search, research and health [V]. Critique: the mic icons are redundant and the waveform is unclear (Pratt, Feb 2026).
- **New.**
  - The + menu is redesigned [V].
  - The model picker is a small wheel in the composer row, and long-press goes straight to effort [V] (ithinkdiff).
  - Long-press + adds photos fast [V] (research.md).
  - The composer sits directly above the tab bar, so the input is the visual centre [V].

## 5. Sheets and menus

- **ChatGPT.**
  - The model picker opens from the model name inside the expanded composer [V] (help 20001723).
  - In the classic design it was a pull-down `UIMenu` from the title [O].
  - Pin and unpin use context menus [V].
  - Delete is ••• > Delete with a confirmation, and deleted chats cannot be restored [V].
  - Settings path: Home > sidebar > profile > Settings. Haptics are in General on iOS and under Personalization on Android [V].
  - Liquid Glass was adopted on iOS 26 in Sep 2025 [V]. [testingcatalog](https://www.testingcatalog.com/openai-prepares-a-new-dailys-pulse-updates)
- **Claude.**
  - Long-press tab recents appear as a list just above the bar, not as a sheet [V].
  - Voice settings come from a gear: top right, or bottom left on iPhone in some chats [V]. [support](https://support.claude.com/en/articles/11101966-use-voice-mode)
  - The detents for the + menu and model sheets are unknown.
- **Both** [O]: system context menus with a lifted preview of the bubble on iOS. Android uses a dropdown or bottom sheet.

## 6. Voice

- **ChatGPT.**
  - Entry is the Voice icon in the message bar. "Start with Voice" can open it on every new chat [V].
  - GPT-Live replies "appear as text in the chat while they are spoken". The transcript is added after the call. Controls: mic mute, exit, and + to add an image or type mid-call. There is no camera or screen share in Live [V]. [help 8400625](https://help.openai.com/en/articles/8400625-voice-conversations-in-chatgpt)
  - Background conversations continue while the phone is locked or you are in other apps, shown as a Live Activity [V]. [Thurrott, Jul 15 2026](https://www.thurrott.com/a-i/338971/chatgpts-voice-mode-now-supports-live-activities-on-ios)
  - Classic Advanced voice used a full-screen breathing blue orb with a bottom control row [O].
  - Advanced and Standard retire Dec 11 [V] (research.md).
- **Claude.**
  - Entry is the waveform next to the mic [V]. You choose a voice. Hands-free is the default: "If Claude does interrupt you, simply start speaking again". Push-to-talk is "hold a button while speaking". You can switch models mid-call. The transcript is saved to the chat [V] (support).
  - Works in CarPlay since about Oct 29 2026 [V].
  - Watch app since Dec 1 [V] (research.md).
  - The on-screen visual is not documented. From the classic app: a soft animated shape plus captions [O, low confidence].

## 7. Haptics map

| Moment | ChatGPT | Claude |
|---|---|---|
| Streaming tokens | Continuous light ticks [V] | None reported |
| Send | Light impact [O] | Light [O] |
| Drawer or tab snap, pin drop | The pin drag has "jiggle" feedback [V]. Snap haptic [O] | Tab swipe [O] |
| Hold menus | System context-menu haptic [S] | The same [S] |
| Hold Send, picker wheel | Selection ticks [O/E]. The reasoning slider was praised as "so haptics responsive" (Aug 2026) [V] | Wheel detents [E] |
| Toggle | Settings > Haptic feedback (Android needs OEM pattern support) [V] [help 8144762](https://help.openai.com/en/articles/8144762-haptic-feedback-in-the-chatgpt-android-app) | Haptics setting since 2024 [V] |

## 8. Platform surfaces

**iOS**

| Surface | ChatGPT | Claude |
|---|---|---|
| Liquid Glass | Since Sep 2025 [V]. The new tab bar is custom ("Say No to custom TabViews") | The refresh needs iOS 26. The custom bar is not native glass, and the PM said "tested it but really didn't like it" [V] |
| Live Activity / Dynamic Island | Background voice [V] | None found |
| Widgets | "ChatGPT shortcuts", small and medium, with configurable buttons (new chat, camera, photos, dictation, voice) per Chat, Work or Remote [V, Aug 2026]. A Dot widget with message and call buttons [V, Oct 2026]. [MacStories](https://macstories.net/reviews/chatgpt-dots-gain-widget-and-new-shortcuts-actions/) | New chat, dictation and photo buttons (iOS 18+) [V]. [support](https://support.claude.com/en/articles/10263469-use-claude-app-intents-shortcuts-and-widgets-on-ios) |
| App Intents / Shortcuts | Message, dictate or call your Dot, also in Spotlight [V]. The widget buttons are not Shortcuts actions [V] | "Ask Claude", usable from Spotlight, Siri, Share and chained in Shortcuts [V] |
| Control Center / Lock Screen | Voice control, plus a Remote voice control with the same icon (confusing) [V] | "Analyze Photo with Claude" and "Open Claude" [V]. [support](https://support.claude.com/en/articles/10302511-accessing-claude-app-on-ios-lock-screen-control-center-and-action-button) |
| Action button | Voice or a Dot call [V]. [MacRumors](https://www.macrumors.com/how-to/chatgpt-iphone-action-button-assistant/) | Open Claude via Controls [V] |
| Watch / CarPlay | (none found) | Watch app, voice in CarPlay [V] |

**Android**

| Surface | ChatGPT | Claude |
|---|---|---|
| M3 Expressive | Unconfirmed. One user said it "looks like liquid glass" | "Full Material 3 Expressive", warm custom palette, no dynamic colour [V] |
| Predictive back | Unknown | Search bar moves, no preview of the previous screen [V] |
| Default assistant | Yes. Invoking it opens voice. There is no hotword [V]. [9to5Google, Mar 2025](https://9to5google.com/2025/03/14/chatgpt-default-assistant-android/) | Not found |
| Quick Settings tile | Assistant overlay at the bottom of the display [V, 2024 to 2025]. [9to5Google](https://9to5google.com/2024/01/23/chatgpt-android-quick-settings-shortcut/) | Not found |
| Widget | No official one; a Sep 2026 request asks for it [V] | Not found |

## 9. What still needs a device (not answerable from the web)

1. Record both apps at 120 fps on an iPhone 17 and a Pixel 10. Step through the frames to measure: the pin-to-top move on send, the per-chunk fade length, the Send-to-Stop morph, the drawer spring, the tab-swipe settle and the Claude ripple speed.
2. Check whether Claude's refresh pins the sent message to the top.
3. Check ChatGPT's swipe-up distance threshold and what visual follows the finger.
4. Check which sheets use system detents and which are custom.

Until then every [E] above is a starting value.

## 10. Copy list for dusk bot

Every item respects the owner rules in design-spec.md: chat only, no tool chips, no Stop in the composer, mascot in the working line, a top bar and composer limited to glass. Where a rival behaviour conflicts with a rule, the item says so. Tags show the platform and then the closest native API.

**Navigation**

1. **Push into a chat with an interactive pop** (both).
   - iOS: `NavigationStack`, plus `navigationTransition(.zoom(sourceID:in:))` from the home row or pinned tile, with `matchedTransitionSource` on the avatar.
   - Keep the system edge-swipe pop. If you need a full-width back swipe, which the classic ChatGPT drawer had, attach a `UIPanGestureRecognizer` that drives `UIPercentDrivenInteractiveTransition` on a `UINavigationController` with a custom `UIViewControllerAnimatedTransitioning`.
   - The custom transition: outgoing at 30% parallax with a 10% black dim, a shadow on the incoming edge, and a release spring of about 0.4 s with damping 1.0 [E].
   - Android: `NavHost` with `PredictiveBackHandler` seeking a `SeekableTransitionState`, using shared-element avatar and name via `SharedTransitionLayout` plus `sharedElement()`. Show the preview of the previous screen that Claude misses.
   - Android spring values, read from androidx `ExpressiveMotionTokens` [S]: spatial default damping 0.8 / stiffness 380, fast 0.6 / 800, slow 0.8 / 200; effects use damping 1.0 at 1600 / 3800 / 800. The Standard scheme uses 0.9 damping at 700 / 1400 / 300. Use `MaterialTheme.motionScheme` (Expressive) to get the system Claude says it adopted (whether Claude uses these exact springs is inferred) ([source](https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens)).
2. **Full-width back swipe that never fights vertical scroll** (iOS). Begin only when |dx| > 1.5|dy| after 10 pt. That is the same gate our timestamp drag uses, so the two conflict: the timestamp reveal is a leftward drag and back is rightward, so decide by sign. Make it fail when a horizontally scrollable code block or table is under the finger.
3. **New chat is always a visible button** (both). Use the home bar's existing "+" (design-spec 2.7). Swipe-up for new chat is not copied: it is the top complaint and it fires on scroll screenshots.
4. **Long-press a home row for a preview** (iOS: `contextMenu(menuItems:preview:)` showing the last 3 messages. Android: a `combinedClickable` long-press into an M3 `DropdownMenu` plus a peek card). This copies Claude's long-press-for-recents idea onto our list.

**Chat screen**

5. **Pin the sent message to the top** (both). It is ChatGPT's best idea, but it causes "jumps" complaints when done wrong. How to build it:
   - On send, scroll so the new user bubble sits 12 to 16 pt below the top fade.
   - Reserve a spacer under it equal to the viewport minus the bubble height, and shrink the spacer as the reply grows (never let it go below 0).
   - Do not auto-follow the tail until the reply passes the composer. Then follow only if the user has not scrolled.
   - Restore the exact position after app switch or rotation (a known ChatGPT bug).
   - iOS: `ScrollView` + `LazyVStack`, `scrollPosition(id:anchor: .top)` on the new id, and the spacer as the last row.
   - Android: `LazyListState.animateScrollToItem(index, scrollOffset)` with a trailing spacer item. With `reverseLayout` (research.md 4.3) the maths inverts, so keep the spacer at index 0.
   - This changes our bottom-anchored model. Flag it to the owner as a behaviour change.
6. **Streaming fade per chunk** (both). Show new text runs at 0 to 1 opacity over 180 ms ease-out [E], with no blur and no slide. Batch them at 30 to 50 ms (research.md).
   - iOS: a `TextRenderer` that reads a per-run "age" attribute.
   - Android: `AnnotatedString` spans with an alpha from an `Animatable` per run, or a `drawWithContent` mask on the tail block only.
   - Reduce Motion means an instant reveal.
7. **Working line** (both). Keep our mascot line, which already exists, and add ChatGPT's shimmer only to the status text: a gradient mask moving left to right over about 1.6 s in a loop [E]. iOS `TimelineView` + `mask`. Android `Brush.linearGradient` with `rememberInfiniteTransition`.
8. **Jump to bottom pill** (both). Appear after scrolling one viewport away from the end: scale 0.9 to 1 and opacity, using the 280 ms B curve (design-spec 0.3). Show an unread count of new bot messages if any arrive. iOS glass (allowed, research.md 3.1). Android `SmallFloatingActionButton`.
9. **Hold menu with a lifted preview** (iOS: `UIContextMenuInteraction` with a `UITargetedPreview` of the bubble only, so the transcript does not lift. Android: a scrim plus a scaled bubble and an M3 menu). Items, our existing set (design-spec 2.11), extended with Copy, Select text, Reply, Read aloud and "Continue in new chat" (ChatGPT's branch).
10. **Inline action row under the last bot reply only** (both). Copy and read aloud. Thumbs are not copied, because there is no feedback pipeline. Fade it in after the stream finishes with a 120 ms delay [E]. This conflicts with "chat only, no receipts" only if it looks like chrome, so keep it to icons in tertiary ink and get owner OK.
11. **Code and table blocks scroll sideways inside the bubble** (both), with a copy affordance. Give the block's horizontal pan priority over the back swipe (item 2).

**Composer**

12. **Long-press + for recent photos** (both). ChatGPT and Claude both ship it, and users asked for it.
    - iOS: a long press presents a small glass popover above + with the 4 latest `PHAsset` thumbnails. Read them through `PHPickerViewController`-free limited access; if access is limited, fall back to the picker.
    - Android: `ActivityResultContracts.PickVisualMedia` for tap, and a long-press row via the MediaStore query (needs `READ_MEDIA_VISUAL_USER_SELECTED` on 14+).
13. **Press-and-slide from + to a thumbnail, release to attach** (iOS first). One continuous gesture: a `UILongPressGestureRecognizer` with a tracked location, a selection haptic per thumbnail, and a light impact on release.
14. **+ morphs to × while dictating** (both). Rotate 45° and crossfade the symbol with `contentTransition(.symbolEffect(.replace))`. Android `AnimatedContent`. The live waveform sits in the field, and ✓ commits the text without sending.
15. **Composer follows the keyboard with interactive dismiss** (iOS `safeAreaBar` + `.scrollDismissesKeyboard(.interactively)`. Android `imePadding()` + `WindowInsetsAnimationCompat` and `Modifier.imeNestedScroll()`). Controls never move with keyboard state.
16. **Send button morph** (both). Empty means voice, text means send. Use a scale-and-fade swap: 0.8 to 1 at 150 ms [E], with `glassEffectID` morphing on iOS (research.md 3.1). Stop stays off per the owner rule.
17. **Hold Send for options** (both, optional). ChatGPT uses it for the reasoning level. For dusk it could be "send silently" or "send to all bots in the room". Needs owner OK (it is new UI).

**Sheets, voice, haptics**

18. **Model/bot picker as a detented sheet** that morphs from its button (iOS `.presentationDetents([.medium,.large])` with zoom from the source. Android `ModalBottomSheet`).
19. **Voice call shows the reply as text in the transcript while it is spoken** (ChatGPT GPT-Live), and supports typing mid-call. iOS: a Live Activity with end and mute (ActivityKit, Dynamic Island compact and expanded). Android: a foreground service notification with `MediaStyle`-like actions.
20. **Haptic map** (both): a selection tick on picker detents and thumbnail scrub, light on send, success on reply done, rigid on a pin drop. No per-token ticks, because they split users. One toggle in Settings. iOS `sensoryFeedback`. Android `HapticFeedbackConstants` (`CONFIRM`, `SEGMENT_TICK`, `GESTURE_END`), falling back to `CLOCK_TICK` where an OEM lacks primitives (OpenAI's note).
21. **Theme switch ripple** (both, small delight, Claude). A circular reveal from the tap point over 400 ms [E]. iOS: snapshot the old window and mask it with a growing circle. Android: `ViewAnimationUtils.createCircularReveal` or a Compose `clip(CircleShape)` scale.

**System surfaces**

22. **iOS:**
    - widget (new chat with a chosen bot, plus voice);
    - App Intents "Message {bot}" and "Call {bot}" as `AppEntity` bots, so they show up in Spotlight, Siri, the Action button and Control Center via `ControlWidget`;
    - share extension "Send to {bot}".
    Beat ChatGPT by making the widget buttons Shortcuts actions too (MacStories' complaint).
23. **Android:**
    - predictive back with a previous-screen preview;
    - a Quick Settings `TileService` ("Talk to {bot}");
    - a Glance widget;
    - `ACTION_SEND` share target with Direct Share shortcuts per bot (`ShortcutManagerCompat.pushDynamicShortcut`).
    Default-assistant support (`VoiceInteractionService`) is a later, bigger item.

## 11. Beyond them: 14 ideas neither app has

Each idea has its reason and an effort estimate (S is under 2 days, M is under a week, L is more).

1. **Per-bot presence in the chat header.** The name pill shows what the bot is doing ("reading your calendar"), from data we already stream. Neither app shows live state outside the message. Effort S.
2. **Pull down on the transcript to see when the bot last ran and what it remembers**, the way Messages has its details pull. It gives memory a place without adding chrome. Effort M.
3. **Resume where you left off.** Reopen each chat at the exact last-read message with a hairline "new since you left" marker. ChatGPT users complain it jumps to the bottom on resume. Effort S.
4. **Swipe a bot reply right to quote-reply it**, as in iMessage and WhatsApp. ChatGPT Dot users asked for it, and we already have swipe-reply orbs. Effort S.
5. **Draft per chat that survives everything**, including the cursor position and attachments, synced to desktop. Neither app reliably keeps drafts across devices. Effort M.
6. **Haptic "reply landed" only when the app is open and you are looking elsewhere in it** (another chat or home). Pair it with a one-line in-app banner that you can tap to jump. This uses haptics for a real event, never for streaming. Effort S.
7. **Hold the voice button to talk and release to send** (walkie-talkie) from the composer, without opening a call screen. It is faster than both apps' mode switch, and the push-to-talk users exist (Claude docs). Effort M.
8. **Lock Screen Live Activity for long bot jobs** (not only voice): the bot name, a one-line status and an "Open" action, ending with the result. ChatGPT uses Live Activities only for voice. Effort M.
9. **Glanceable home tiles.** Pinned bot tiles show a two-word last state ("Waiting on you", "Done 9:41") in place of only an unread dot. Effort S.
10. **Scrub the transcript by day.** Long-press the scroll indicator to get a date scrubber, like Photos, with a selection tick per day. Long chats in both apps are hard to navigate on a phone, and ChatGPT's table of contents is web only. Effort M.
11. **Offline first.** Open instantly to the cached transcript with zero spinners. Queue sends offline and mark them "will send". Both apps show blank or black screens after background (research.md). Effort M.
12. **One-hand reach mode.** On large phones, a downward swipe on the home list's lower half brings the top rows into thumb reach. Claude moved search to the bottom for this reason. Effort S.
13. **Share sheet that picks the right bot.** The extension ranks bots by what is shared (a link, a photo or a PDF) using the bots' declared skills. Effort M.
14. **Watch complication per bot** that shows the last reply and offers one-tap dictation, with threads synced (beating Claude's non-persistent watch chats). Effort L.

## Result
STATUS: partial. The behaviours and surfaces are well sourced. The motion numbers are estimates, because no source publishes them and I could not play or record the apps.
CHANGED: /Users/siddharth/Desktop/code/dusk-wt-native/docs/native-apps/teardown-chatgpt-claude.md
VERIFIED: OpenAI help 20001723, 8400625 and 8144762; Claude changelog and support (voice, intents, controls); ithinkdiff; Design Compass; 9to5Google and Android Headlines (these two agree on Claude Android predictive back, so that point has independent corroboration); Digital Trends (redesign and long-press photos); MacStories (widgets and Dots); Thurrott; Business Today; Digg (+ to × and drag-attach); OpenAI community threads; the Pratt critique; androidx M3 motion tokens [S].
UNVERIFIED: every [E] timing; every [O] item for the post-Nov-19 builds; the Claude voice visual; ChatGPT Android M3 and predictive back.
NEXT: a 120 fps screen recording of both apps (section 9), and owner calls on items 5, 10 and 17.
