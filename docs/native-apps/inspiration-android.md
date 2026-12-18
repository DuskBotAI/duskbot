# Android inspiration: Material 3 Expressive apps and Compose code to reuse

Gathered 2026-12-08. This doc adds to [research.md](research.md) (API versions, M3E opt-in status, chat list performance, IME, predictive back, haptics) and [teardown-chatgpt-claude.md](teardown-chatgpt-claude.md) (ChatGPT and Claude apps). It does not repeat them. Its scope is which shipped apps and open-source code to copy from, and the steal list.

Method:
- Repo licences: `gh api repos/<o>/<r> --jq .license.spdx_id`. Activity: `pushed_at`. Latest release: `releases/latest`. All read 2026-12-08.
- Code: four repos shallow-cloned and read with rg (androidify, compose-samples, google-ai-edge/gallery, meticha/material-3-expressive-catalog).
- App behaviour: press articles, each opened, with its date.
- X via Nitter returned "No items found" for "material expressive", "m3 expressive app" and "expressive android smooth" on 2026-12-08. This doc has no X sentiment layer. That is a gap, not a sign that nobody talks about it.

## 1. TL;DR

- Google's own M3E apps express mostly through containment: a rounded-top content container over a darker bar layer, pill search bars, short bottom bars and grouped settings cards. Motion is spent on a few moments only: Photos' pull-to-refresh shape morph, wavy backup progress, pressed buttons changing shape in Phone, and springy notification dismissal ([9to5Google recap, 2025-12-27](https://9to5google.com/2025/12/27/recap-material-3-expressive/)). Copy that budget.
- The best Compose code to lift is Google's own and Apache-2.0:
  - **compose-samples Jetchat** (pushed 2026-12-04). It now has an Android 17 backdrop-blur modifier, a mesh-gradient recording glow and a `TextFieldState` rich-text composer.
  - **google-ai-edge/gallery** (pushed 2026-12-04). A real on-device LLM chat app: "pin the last user message to the top" padding, collapsible thinking, slash-command overlay, long-press copy with haptic.
  - **Androidify** (v1.3.0, 2025-09-26). `MotionScheme`-driven shared bounds, a floating toolbar, a colour-splash transition.
- Licence corrections to the brief:
  - **Twine** is GPL-3.0, not Apache, so it is study only.
  - **Tivi** and **Ivy Wallet** are archived, and Ivy is GPL-3.0.
  - **Lawnchair** shows `NOASSERTION` in the API, but its `LICENSE.txt` is Apache-2.0 (Launcher3 fork).
  - **"material-components-android-compose-catalog"** does not exist. The real Apache options are the androidx material3 catalog and `meticha/material-3-expressive-catalog`.
- **Android 17 native blur.** `RenderNode.setBackdropRenderEffect` (SDK 37.2, `CINNAMON_BUN`) gives native in-window backdrop blur. Jetchat's `BackdropBlurModifier.kt` wraps it with a pre-17 fallback colour. dusk already uses Haze 2.2.0. Keep Haze as the cross-version path, and treat the Jetchat modifier as a later fast path on 17+ (inference: it was not built or measured here).
- What to avoid, shown by the evidence:
  - Telegram's Feb 2026 redesign (permanent bottom bar, glass) was received mostly negatively for wasted screen space and iOS styling ([9to5Google, 2026-02-07](https://9to5google.com/2026/02/07/telegram-for-android-redesign-goes-all-in-on-liquid-glass-rolling-out-now/)).
  - Gemini's "Neural Expressive" redesign was criticised for merging menus. That rests on a search snippet only, because the Android Authority page returned 403.

## 2. Apps praised for M3 Expressive, and what they do

Most rows come from one source, the 9to5Google redesign tracker ([2025-09-08, updated 2025-11-17](https://9to5google.com/2025/09/08/google-material-3-expressive-redesign/)). Treat them as one source, not many. Rows with their own link were checked separately.

| App | What it ships | Source, date |
|---|---|---|
| Google Messages | The thread sits in a container with a rounded top, under a darker app-bar layer. The "plus" menu uses pill buttons with fewer per row. The emoji/GIF/sticker switcher is a connected button group with a pill active tab. | [9to5Google 2025-06-02](https://9to5google.com/2025/06/02/google-messages-material-3-expressive-chat/) |
| Gmail | The list and messages sit in containers. Swipe-to-archive is pill-shaped. The search app bar keeps the menu and avatar outside the pill. | tracker; [9to5Google 2025-05-13](https://9to5google.com/2025/05/13/material-3-expressive-google-apps/) |
| Google Photos | A floating toolbar holds album actions. Backup shows wavy progress and a backup indicator in the header. Pull-to-refresh morphs shapes (the standout motion in the recap). | tracker; [recap 2025-12-27](https://9to5google.com/2025/12/27/recap-material-3-expressive/) |
| Phone (Pixel) | Pressed buttons change shape. Buttons are ovals instead of circles. End call is a large pill, and the caller photo animates. Four tabs became three, and the keypad tab replaced the FAB. | [Android Authority teardown 2025-05-30](https://www.androidauthority.com/phone-by-google-material-3-expressive-teardown-3562641/); tracker |
| Clock | The add/edit alarm panel slides up with tall type. Enabled alarms are highlighted, dismiss is a big button instead of a slider, and the stopwatch buttons are larger. The bottom bar is shorter and the FAB is a rounded square. | [Android Authority 2025-05-06](https://www.androidauthority.com/google-clock-material-3-expressive-design-3554619/) (leak); tracker |
| Keep | A search app bar, with containers for note actions. | tracker |
| Files | An animated home carousel, a pill toolbar, a navigation rail on large screens. | tracker |
| Recorder | Most actions moved into an overflow sheet, and capture is simpler. | tracker |
| Android 16 system | Dismissing a notification is springy: neighbours react to the drag, the dismiss has a haptic, and the shade is softly blurred. | [Google blog 2025-05-13](https://blog.google/products/android/material-3-expressive-android-wearos-launch/) |
| Loading indicator | A 7-shape morph loop for waits under about 5 s, replacing the indeterminate spinner. Used in pull-to-refresh. | [9to5Google 2025-05-16](https://9to5google.com/2025/05/16/material-3-expressive-loading-indicator/) |
| Androidify (Google showcase) | `MotionScheme.expressive()` springs, a shared element morphing a rectangle into a circle, a `Cookie9Sided` capture button and a floating toolbar. | [Android Developers Blog 2025-05-20](https://android-developers.googleblog.com/2025/05/androidify-building-delightful-ui-with-compose.html) |
| Gemini app | Rebranded "Neural Expressive" around I/O 2026. Critiques say the model picker got less clear and the attachments and tools menus were merged. | Search snippet only (Android Authority 403). Unverified. |

The research behind M3E ([design.google](https://design.google/library/expressive-material-design-google-research), undated, probably 2025):
- 46 studies with more than 18,000 participants.
- In eye-tracking on 10 apps, key elements were spotted up to 4x faster.
- Users over 45 were as fast as younger users.
- A strong minority preferred calmer designs, and breaking established patterns hurt usability.

For dusk, that means: make the primary action (send, stop) big and obvious, keep layouts conventional, and keep expressiveness at the edges.

Google Play Best of 2026 ([blog, 2026-11-17](https://blog.google/products-and-platforms/platforms/google-play/best-of-play-awards-2026)) has no design category. No 2026 Google "spotlight" of a third-party M3E app was found. AndroidHeadlines ([2026-12-02](https://www.androidheadlines.com/2026/12/compose-material-3-expressive-stable-material-2-deprecated.html)) names Claude, in passing, as a third-party M3E app.

## 3. Open-source Compose code

Checked 2026-12-08. Rule from research.md: Apache and MIT can be reused with attribution. GPL, AGPL and unlicensed code is study only: read it for ideas and never copy its code.

| Repo | Licence | Stars | Last push | Status | What to read |
|---|---|---|---|---|---|
| [android/compose-samples](https://github.com/android/compose-samples) (Jetchat, Reply) | Apache-2.0 | 23.6k | 2026-12-04 | active | See 3.1 |
| [google-ai-edge/gallery](https://github.com/google-ai-edge/gallery) | Apache-2.0 | 25.6k | 2026-12-04 | active | See 3.2 |
| [android/androidify](https://github.com/android/androidify) | Apache-2.0 | 2.0k | 2026-12-07 (release v1.3.0 2025-09-26) | active | See 3.3 |
| [android/nowinandroid](https://github.com/android/nowinandroid) | Apache-2.0 | 22.2k | 2026-12-07 | active | Architecture, baseline profiles, adaptive list-detail. Not a visual reference. |
| [android/snippets](https://github.com/android/snippets) | Apache-2.0 | 1.2k | 2026-12-07 | active | Doc-sized samples for every Compose API |
| [meticha/material-3-expressive-catalog](https://github.com/meticha/material-3-expressive-catalog) | Apache-2.0 | 233 | 2026-10-13 (v1.1.2 2025-07) | slow | Ready variants of every M3E component, see 3.4 |
| [material-components/material-components-android](https://github.com/material-components/material-components-android) | Apache-2.0 | 17.5k | 2026-12-01 | active | Views library. Read it for the token values only. |
| [chrisbanes/haze](https://github.com/chrisbanes/haze) | Apache-2.0 | 2.7k | 2026-12-07 (2.2.0, 2026-12-02) | active | Already used, in `ui/glass/DuskGlass.kt` |
| [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass) (`io.github.kyant0:backdrop`) | Apache-2.0 | 5.0k | 2026-12-02 (2.0.2) | active | Refraction lens and liquid glass. One accent only, see the steal list. |
| [saket/telephoto](https://github.com/saket/telephoto) | Apache-2.0 | 1.6k | 2026-07-22 (0.19.0, 2026-04-02) | maintained | Zoomable image viewer with flick-to-dismiss |
| [valentinilk/compose-shimmer](https://github.com/valentinilk/compose-shimmer) | Apache-2.0 | 1.1k | 2026-07-09 (v1.5.0) | maintained | One shimmer shared across a skeleton |
| [T8RIN/ImageToolbox](https://github.com/T8RIN/ImageToolbox) | Apache-2.0 | 16.0k | 2026-12-07 | active | Large real M3E app: settings search, grouped preference cards, shape picker |
| [LawnchairLauncher/lawnchair](https://github.com/LawnchairLauncher/lawnchair) | API says NOASSERTION; `LICENSE.txt` is Apache-2.0 | 14.1k | 2026-12-07 | active | Compose preference screens. Check per-file headers before copying. |
| [IacobIonut01/ReFra](https://github.com/IacobIonut01/ReFra) (formerly Gallery) | Apache-2.0 | 3.1k | 2026-12-04 | active | Media grid, viewer and sheet gestures |
| [alexzhirkevich/compose-cupertino](https://github.com/alexzhirkevich/compose-cupertino) | Apache-2.0 | 1.7k | 2025-10-05 | stale | Skip. It is iOS styling on Android, which the Telegram reception warns against. |
| [chrisbanes/tivi](https://github.com/chrisbanes/tivi) | Apache-2.0 | 6.7k | 2024-11-12 | **archived** | Patterns only. Do not depend on it. |
| [JunkFood02/Seal](https://github.com/JunkFood02/Seal) | GPL-3.0 | 31.4k | 2026-11-25 | active | Study only. Its settings structure is a good reference. |
| [ReadYouApp/ReadYou](https://github.com/ReadYouApp/ReadYou) | GPL-3.0 | 7.8k | 2026-08-11 | maintained | Study only. Reading view and settings. |
| [msasikanth/twine](https://github.com/msasikanth/twine) | **GPL-3.0** (not Apache) | 2.5k | 2026-12-07 | active | Study only. Glass-like reader UI. |
| [Ivy-Apps/ivy-wallet](https://github.com/Ivy-Apps/ivy-wallet) | GPL-3.0 | 3.2k | 2026-10-22 | **archived** | Skip |
| [nsh07/Tomato](https://github.com/nsh07/Tomato) | GPL-3.0 | 1.6k | 2026-12-03 | active | Study only. A small M3E app that uses the whole toolkit. |
| [rikkahub/rikkahub](https://github.com/rikkahub/rikkahub) | AGPL-3.0 | 9.4k | 2026-12-05 | active | Study only. Closest open-source Android LLM chat client. |
| [Vali-98/ChatterUI](https://github.com/Vali-98/ChatterUI) | AGPL-3.0 | 3.0k | 2026-12-06 | active | Study only. React Native, so not a Compose reference. |

### 3.1 Jetchat, the parts worth lifting (Apache-2.0, last commit 2026-12-04)

Paths are under `Jetchat/app/src/main/java/com/example/compose/jetchat/`.

- **`blur/BackdropBlurModifier.kt`.** `Modifier.backdropRenderEffect(renderEffect, shape, tint, elevation, outerShadowOnly, fallbackColor)` runs on `RenderNode.setBackdropRenderEffect`, gated on `Build.VERSION.SDK_INT_FULL >= VERSION_CODES_FULL.CINNAMON_BUN` (Android 17, 37.2). Below that it draws the fallback colour. `outerShadowOnly` clips the shadow out from under the glass so the frosted interior is not darkened. dusk can copy that detail into DuskGlass even while it stays on Haze.
- **`blur/MagnifierModifier.kt`.** A chained `RenderEffect` with refraction, chromatic dispersion, a Fresnel rim and a specular sheen. Too much for chrome. It could make a one-off text-selection loupe.
- **`conversation/UserInput.kt`.** While recording, an animated mesh-gradient glow sits behind the input card and replaces the idle primary-tinted shadow. The mic button fills with the same gradient (`rememberRecordButtonMeshGradientPainter`).
- **`conversation/RichTextState.kt`.** Built on `TextFieldState`. `isBlank` and `isEmpty` are `derivedStateOf`, so the send button recomposes only when emptiness flips, not on every keystroke.
- **`conversation/JumpToBottom.kt`** and **`Conversation.kt`** (lines 455 to 520). `reverseLayout = true`, a 56 dp threshold through `derivedStateOf`, and the button's offset driven by `transition.animateDp`.

### 3.2 google-ai-edge/gallery, a real Compose LLM chat (Apache-2.0, last commit 2026-12-04)

Paths are under `Android/src/app/src/main/java/com/google/ai/edge/gallery/ui/common/chat/`.

- **`ChatPanel.kt` lines 330 to 400.** `dynamicBottomPadding`, a `derivedStateOf`, sums the heights of the last user message and everything below it. It then pads the list so the new user message pins to the top of the viewport while the answer streams in below. This is the ChatGPT and Claude behaviour, written in Compose. It also debounces the "at bottom" flag by 500 ms (`collectLatest` plus `delay(500)`), so the jump button does not flicker during streaming.
- **`MessageBodyThinking.kt`.** Thinking auto-expands while it runs (`AnimatedVisibility` + `expandVertically`) and collapses when it finishes.
- **`SlashSkillSuggestionsView.kt`** and **`SlashSkillVisualTransformation.kt`.** A `/` command overlay anchored to the composer, with the command token styled inline through a `VisualTransformation`.
- **`LongPressCopyContainer.kt`.** Long-press copies and fires `HapticFeedbackType.LongPress`.
- **`ChatHistorySideSheet.kt`, `ContextCompactionBanner.kt`, `TextInputHistorySheet.kt`, `MessageBubbleShape.kt`, `ZoomableImage.kt`.** A history side sheet, a "context was compacted" banner, a recall sheet for earlier prompts, a bubble shape, and an image viewer.

### 3.3 Androidify (Apache-2.0)

Paths are under `core/theme/src/main/java/com/android/developers/androidify/theme/`.

- **`Motion.kt`.** `MotionScheme.sharedElementTransitionSpec` returns `BoundsTransform { _, _ -> slowSpatialSpec() }`. Shared elements take their spring from the theme, not a hard-coded tween.
- **`SharedElementsConfig.kt`.** `Modifier.sharedBoundsReveal(...)` and `sharedBoundsWithDefaults(...)` wrap `sharedBounds` with a clip-path reveal. Note that `sharedElementTransitionSpec()` here is `tween(600)`. Do not copy that 600 ms. dusk's motion tokens own the durations.
- **`components/HorizontalToolbar.kt`.** `HorizontalFloatingToolbar` with `ToggleButton`s whose `checkedShape = MaterialTheme.shapes.large`, so the selected item morphs its shape on toggle.
- **`transitions/ColorSplashTransition.kt`.** A circular size animation (`animateTo(targetSize, enterSpec)`, then `animateTo(DpSize.Zero, exitSpec)`) that floods the screen with colour between two screens.
- **`feature/home/.../HomeScreenCompact.kt` and `HomeScreenMedium.kt`.** One screen, two layouts split on window size class.

### 3.4 meticha catalog (Apache-2.0)

Paths are under `app/src/main/java/com/cavin/material3expressivecatalog/components/`. Use them as a copy-paste starting point for each component:
- `floatingtoolbar/FloatingToolBarVariant1.kt` and `FloatingToolBarVariant2.kt`
- `buttongroup/ConnectedButtonGroupComposable.kt`
- `splitbutton/SplitButtonVariant1.kt` to `SplitButtonVariant3.kt`
- `widenavigationrail/WideNavigationRail.kt`
- `progressindicators/RefreshIndicatorComposable.kt`

Caveat: the last release was 2025-07, built against material3 alphas. On 1.5.0 the opt-ins and some parameter names differ (research.md 4.2). Treat the files as layout references and re-type them against 1.5.0.

## 4. Settings flows

What was verified:
- **Pixel Settings, Android 16 QPR1 (Sep 2025).** Pages are grouped into rounded containers, and Sound & vibration was reorganised ([9to5Google 2025-09-03](https://9to5google.com/2025/09/03/android-16-qpr1-pixel/)). Section icons sit on coloured circles, with colours grouped by theme, and toggles show a check or a cross ([9to5Google 2025-05-20](https://9to5google.com/2025/05/20/android-16-settings-redesign/)). That redesign changed the look, not the structure.
- **Android 17.** Adds blur tinted with dynamic colour ([9to5Google 2026-01-25](https://9to5google.com/2026/01/25/android-17-blur/)). A later QPR1 note says spacing went back to denser. That note is a search snippet only.
- **Google Messages settings.** The long list is being split into sections, with illustrations on sub-pages. Some screens look sparse ([Android Authority 2026-10-23](https://www.androidauthority.com/p-3727401/), an APK teardown of a work-in-progress build).
- **Telegram Android 12.4.0 (Feb 2026).** A permanent bottom bar with a Settings tab replaced the drawer. Reception was negative. Telegram's own post says the effects can be reduced in Settings > Power Saving ([telegram.org 2026-02-09](https://telegram.org/blog/crafting-android-design-and-more)).

What was not verified on any source:
- how Pixel Settings search ranks results
- its suggestion cards
- connected-device status rows
- Signal's and Telegram's settings search and grouping
- Google app settings

The structure below is reasoned from Android platform conventions and the open-source code in section 3. Treat it as inference.

What makes a good settings flow, applied to dusk:
1. **Search at the top.** It searches every leaf row, including rows on sub-pages, and opens the leaf with that row briefly highlighted. Pixel Settings works this way. ImageToolbox has an Apache-licensed Compose version: read its settings search in `feature/settings`. I did not open that file, so the path is unverified.
2. **Grouped containers.** The first and last rows of a group get the large outer corners, and middle rows get small corners. material3 1.5.0 `SegmentedListItem` does this (research.md 4.2).
3. **A status row at the top**, before any preferences. In dusk this is "your computer": the place, online or asleep, and its version. It is the equivalent of Pixel's connected-devices row, and the most useful fact in dusk's settings.
4. **Toggles show their state on the thumb.** Use a check or a cross icon (`Switch(thumbContent = ...)`).
5. **Sub-pages use the shared-axis X transition**, with a predictive-back seek. Hand-roll it on 1.5.0, as research.md 4.2 says.
6. **A reduce-effects switch** (Telegram's Power Saving). Glass, morphs and the mesh glow turn off together. Follow the system's reduce-motion and battery-saver settings by default.

## 5. Where the usual advice fails here

- Everyone says to use the M3E components everywhere to look modern. Google's own research found that breaking established patterns hurt usability and that a strong minority prefers calmer designs. Google's apps kept the expressive motion to a few moments. For dusk, whose UI rules are borderless, tonal and chat-only, expressiveness belongs on send, stop, the thinking indicator and the place indicator. It does not belong on every list row.
- Everyone points to Twine as the open-source glass UI to reuse. It is GPL-3.0. The reusable glass code is Haze (in use), Kyant's backdrop and Jetchat's `BackdropBlurModifier`, all Apache-2.0.
- Everyone builds chat auto-scroll as "follow the bottom". The behaviour that works for LLM chat pins the latest user message to the top and lets the answer fill the space below. Gallery's `dynamicBottomPadding` is the only open-source Compose version I found.

## 6. Steal list for dusk bot Android (20)

Effort: S is under half a day, M is 1 to 2 days, L is 3 or more days. The "dusk file" column names today's file under `apps/android-native/.../ui/`. Compose APIs are from material3 1.5.0 and foundation and animation 1.13.1 (research.md 4.1 and 4.2).

| # | Behaviour | Compose API / library | OSS file to read | Screen (dusk file) | Effort |
|---|---|---|---|---|---|
| 1 | The new user message pins to the top of the viewport and the answer streams into the space below. There is no jump while tokens arrive. | `derivedStateOf` dynamic bottom padding over `LazyListState.layoutInfo` | gallery `ChatPanel.kt` (`dynamicBottomPadding`) | chat (`chat/ChatScreen.kt`) | M |
| 2 | The "at bottom" flag is debounced by 500 ms, so the jump-to-bottom pill never flickers during streaming. The pill slides on a spring. | `snapshotFlow { !canScrollForward }.collectLatest { delay(500) }`, `updateTransition().animateDp` | gallery `ChatPanel.kt`; Jetchat `JumpToBottom.kt` | chat | S |
| 3 | The send button morphs to stop while streaming, and the pressed shape squeezes. | `IconButton(shapes = IconButtonDefaults.shapes())` press morph, `MaterialShapes` + `Morph.toPath()` (opt-in) | Androidify `HorizontalToolbar.kt` (`checkedShape`) | composer (`composer/Composer.kt`) | M |
| 4 | Send only recomposes when the field flips between empty and non-empty, never per keystroke. | `TextFieldState` + `derivedStateOf { text.isBlank() }` | Jetchat `RichTextState.kt` | composer | S |
| 5 | While dictating, a soft moving gradient glow sits behind the composer and replaces its shadow, and the mic fills with the same gradient. Keep the glow inside dusk's colour rules. | `ShaderBrush` / mesh painter + `animateFloatAsState` alpha | Jetchat `UserInput.kt` (`rememberRecordButtonMeshGradientPainter`) | composer (`composer/Dictation.kt`) | M |
| 6 | The thinking state uses the M3E shape-morph loader for waits under 5 s, then a working line with live tool steps. | `ContainedLoadingIndicator()` (opt-in) | meticha `progressindicators/` | chat (`chat/WorkingLine.kt`) | S |
| 7 | The reasoning block auto-expands while it runs and collapses to one line when the answer starts. | `AnimatedVisibility(expandVertically())` | gallery `MessageBodyThinking.kt` | chat (`chat/Bubbles.kt`) | S |
| 8 | Long-press a reply to copy, with a LongPress haptic and a lifted bubble. | `combinedClickable` + `HapticFeedbackType.LongPress` | gallery `LongPressCopyContainer.kt` | chat (`chat/HoldMenu.kt`) | S |
| 9 | Typing `/` opens a command and skill overlay anchored to the composer, and the token gets an inline chip style. | `VisualTransformation` + `Popup` anchored by geometry | gallery `SlashSkillSuggestionsView.kt`, `SlashSkillVisualTransformation.kt` | composer (`composer/PlusKey.kt`) | M |
| 10 | The attach/tools menu is a connected button group with a pill active segment (Messages' emoji switcher), not a long list. | `ButtonGroup` / connected `ToggleButton`s | meticha `buttongroup/ConnectedButtonGroupComposable.kt` | composer plus sheet | S |
| 11 | Chat actions that apply to a selection (copy, share, retry, branch) appear in a floating toolbar that hides on scroll (Photos). | `HorizontalFloatingToolbar` + `FloatingToolbarDefaults.exitAlwaysScrollBehavior` | Androidify `HorizontalToolbar.kt`; meticha `floatingtoolbar/` | chat (`chat/ReplyActions.kt`) | M |
| 12 | Glass bars use native backdrop blur on Android 17+ and Haze below 17. The shadow is clipped out from under the glass. | `RenderNode.setBackdropRenderEffect` behind an `SDK_INT_FULL` gate; Haze 2.2.0 | Jetchat `blur/BackdropBlurModifier.kt` (`outerShadowOnly`) | all bars (`glass/DuskGlass.kt`) | M |
| 13 | The place indicator (your VPS or Mac) lives in the top bar and shows its state as shape and colour: online, waking, asleep. Expanding it morphs it into a status card. | `sharedBounds` + `MotionScheme.slowSpatialSpec()` as the bounds transform | Androidify `Motion.kt`, `SharedElementsConfig.kt` | place indicator (`shell/Presence.kt`, `home/HomeBars.kt`) | M |
| 14 | The home chat list sits in a rounded-top container over a darker bar layer (Messages and Gmail), with a pill search bar and the avatar outside it. | `Surface(shape = RoundedCornerShape(topStart, topEnd))`, `SearchBar` / `AppBarWithSearch` | none open-source; [Messages 2025-06-02](https://9to5google.com/2025/06/02/google-messages-material-3-expressive-chat/) | home (`home/HomeScreen.kt`) | S |
| 15 | Swiping a chat row to archive or pin uses a pill-shaped reveal, a threshold haptic, and neighbours that spring into the gap (the Android 16 notification feel). | `SwipeToDismissBox` + `animateItem(placementSpec = spring)` + `GestureThresholdActivate` | none open-source; [Google blog 2025-05-13](https://blog.google/products/android/material-3-expressive-android-wearos-launch/) | home (`home/HomeParts.kt`) | M |
| 16 | Pull-to-refresh on home uses the shape-morph loader, not the spinner (Photos' standout). | `PullToRefreshBox(indicator = { PullToRefreshDefaults.LoadingIndicator(...) })` (opt-in) | meticha `RefreshIndicatorComposable.kt` | home | S |
| 17 | Settings opens with a status row ("your computer": place, state, version), then search, then grouped segmented containers. Toggles show a check or a cross. | `SegmentedListItem`, `Switch(thumbContent)`, `SearchBar` | ImageToolbox settings (Apache, path unverified); Seal (GPL, study the structure only) | settings (`settings/SettingsScreen.kt`, `SettingsParts.kt`) | M |
| 18 | Settings sub-pages use shared-axis X with a predictive-back seek, and a search hit opens its leaf with that row briefly highlighted. | navigation3 `NavDisplay(predictivePopTransitionSpec)` + a hand-rolled shared-axis spec | nowinandroid navigation; research.md 4.5 | settings (`settings/SettingsPanes.kt`) | M |
| 19 | Images open with zoom, pan and flick-to-dismiss, and the thumbnail morphs into the viewer. | telephoto `ZoomableAsyncImage` (Coil 3) + `sharedElement` | telephoto README; gallery `ZoomableImage.kt` | chat (`chat/ImageViewer.kt`) | S |
| 20 | Onboarding uses a colour-splash transition from "Get started" into the sign-in step, then the connect grid, on one surface. Use one splash only. The order stays as approved: Get started, Sign in, Connect your AI grid. | circular `Animatable<DpSize>` reveal | Androidify `transitions/ColorSplashTransition.kt` | onboarding (`SessionFlows.kt`) | S |

Plus one rule, not a feature: a single "Reduce effects" switch. It turns off glass, morphs and the glow together, and follows the system's reduce-motion and battery-saver settings by default (Telegram's Power Saving is the precedent). Per dusk's "capable by default" rule it ships on, with the switch to turn it off.

## 7. Uncertainty

- No X or Threads sentiment, because Nitter returned nothing for three queries. No Reddit pass was made.
- The per-app details from 9to5Google largely trace to one tracker article. Android Authority's Gemini critique and the Android 17 QPR1 spacing note are search snippets only.
- Pixel Settings search, suggestions and connected-device rows, and Signal's and Telegram's settings internals, have no source. Section 4 points 1 to 6 are partly inference.
- Not verified:
  - The ImageToolbox settings-search file path.
  - Whether Lawnchair's per-file headers match its Apache `LICENSE.txt`.
  - Whether the meticha catalog compiles on material3 1.5.0.
- Jetchat's `backdropRenderEffect` needs SDK 37.2 at runtime. Its cost compared with Haze was not measured. Nothing in the steal list was built or run.

## Sources opened

- [9to5Google M3E tracker 2025-11-17](https://9to5google.com/2025/09/08/google-material-3-expressive-redesign/)
- [9to5Google recap 2025-12-27](https://9to5google.com/2025/12/27/recap-material-3-expressive/)
- [9to5Google Messages chat 2025-06-02](https://9to5google.com/2025/06/02/google-messages-material-3-expressive-chat/)
- [9to5Google M3E Google apps 2025-05-13](https://9to5google.com/2025/05/13/material-3-expressive-google-apps/)
- [9to5Google loading indicator 2025-05-16](https://9to5google.com/2025/05/16/material-3-expressive-loading-indicator/)
- [9to5Google Android 16 settings 2025-05-20](https://9to5google.com/2025/05/20/android-16-settings-redesign/)
- [9to5Google QPR1 2025-09-03](https://9to5google.com/2025/09/03/android-16-qpr1-pixel/)
- [9to5Google Android 17 blur 2026-01-25](https://9to5google.com/2026/01/25/android-17-blur/)
- [9to5Google Telegram 2026-02-07](https://9to5google.com/2026/02/07/telegram-for-android-redesign-goes-all-in-on-liquid-glass-rolling-out-now/)
- [Telegram blog 2026-02-09](https://telegram.org/blog/crafting-android-design-and-more)
- [Android Authority Clock 2025-05-06](https://www.androidauthority.com/google-clock-material-3-expressive-design-3554619/)
- [Android Authority Phone 2025-05-30](https://www.androidauthority.com/phone-by-google-material-3-expressive-teardown-3562641/)
- [Android Authority Messages settings 2026-10-23](https://www.androidauthority.com/p-3727401/)
- [Google blog M3E launch 2025-05-13](https://blog.google/products/android/material-3-expressive-android-wearos-launch/)
- [Android Developers Blog Androidify 2025-05-20](https://android-developers.googleblog.com/2025/05/androidify-building-delightful-ui-with-compose.html)
- [design.google M3E research](https://design.google/library/expressive-material-design-google-research)
- [Google Play Best of 2026](https://blog.google/products-and-platforms/platforms/google-play/best-of-play-awards-2026)
- [AndroidHeadlines 2026-12-02](https://www.androidheadlines.com/2026/12/compose-material-3-expressive-stable-material-2-deprecated.html)
- [Signal linked devices and tablets](https://signal.org/blog/linked-devices-and-android-tablets/)
- GitHub API and the shallow clones listed in section 3, read 2026-12-08
