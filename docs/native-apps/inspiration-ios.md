# iOS inspiration: Liquid Glass era apps, settings and open-source SwiftUI

Gathered 2026-12-08 for the native dusk bot iOS app. Read it with [research.md](research.md) (API verdicts, the 20 rules), [teardown-chatgpt-claude.md](teardown-chatgpt-claude.md) (ChatGPT and Claude behaviour, the copy list, 14 "beyond them" ideas) and [design-spec.md](design-spec.md) (our screens). Nothing here repeats those: glass only on the navigation layer, the composer `glassEffectID` morph, `defaultScrollAnchor`, the haptic map, zoom transitions, detented sheets, streaming fades, long-press + and Live Activities are all covered there already.

Evidence tags: **[V]** I or a subagent opened the page and it says this (link and date given). **[S]** a search snippet only, page not opened. **[SDK]** checked in the iOS 27.2 SDK swiftinterface. **[I]** my inference.

## 1. TL;DR

- The apps that won on Liquid Glass in 2026 use very little of it. Moonlitt (ADA 2026 Interaction winner) and Tide Guide (ADA 2026 Visuals winner) were praised for glass tied to one theme and palette, not for glass everywhere. The iPhone App of the Year, (Not Boring) Camera, is not glass at all: it wins on physical controls with a haptic per detent. [V]
- The most copyable patterns come from vendor write-ups, not reviews: Pocket Casts (glass mini player as a tab bar accessory, a count knocked out of a glass capsule), Things (one deformable glass primary button, buttons that morph into menus), Halide Mark III (an icon stays in the toolbar while a non-default setting is on), Craft (long-press quick action that remembers your pick), Linear (no refraction in dense UI, solid outlines under Increase Contrast) and Telegram (a Power Saving switch for glass effects). [V]
- Settings: Apple wants few settings, no duplicated system settings, and in-app account deletion. No app review in this era praises a specific app's settings, so the skeleton in section 3 is inference built on the HIG, Tailscale's machine list and Bluesky's account switcher. [V for sources, I for the skeleton]
- Open source: reuse Apple's Landmarks Liquid Glass sample (Apple Sample Code License, permissive), Pow, Vortex, Inferno, Wave, ScrollKit, swiftui-introspect and Textual (all MIT). Study only: Telegram-iOS (GPL, its Metal `LiquidGlassShapes` module and Oct 2026 "liquid glass recording blob"), Ice Cubes and Signal-iOS (AGPL). Avoid stream-chat-swiftui (proprietary licence despite being on GitHub). [V]
- The steal list is section 5: 20 items, mostly effort S.

## 2. Apps praised for Liquid Glass and motion

### 2.1 Awards (the strongest independent signal)

- **Apple Design Awards 2026** ([Apple Developer](https://developer.apple.com/design/awards/), opened 2026-12-08; [Apple newsroom, June 2026](https://www.apple.com/uk/newsroom/2026/06/apple-reveals-winners-of-the-2026-apple-design-awards/)) [V]
  - **Moonlitt: Moon Phase Tracker** (Interaction winner): SwiftUI-built, "best-in-class Liquid Glass integration, and easy onboarding". Apple gives no behaviour-level detail.
  - **Tide Guide** (Visuals and Graphics winner, Interaction finalist): new design plus Liquid Glass, custom animations, full-screen charts, widgets, and a palette that matches the colour of the sky through the day. Heise reportedly found its glass elements sometimes merge badly [S].
  - **(Not Boring) Camera** (Visuals finalist): giant buttons and haptic scroll wheels.
  - **Structured** (Inclusivity finalist): SwiftUI, "visually sharp and easy to scan", praised for simple layout by neurodivergent users.
- **App Store Awards 2026** (Dec 3 2026; [MobileSyrup](https://mobilesyrup.com/2026/12/03/2026-app-store-awards-winners/), [MacRumors](https://macrumors.com/2026/12/03/apple-announces-2026-iphone-app-of-year), both opened by a subagent) [V]
  - iPhone App of the Year: (Not Boring) Camera. Mac App of the Year: Things 3.
  - Not Boring Camera: on-screen dials for colour presets, exposure and lenses, a flash toggle switch, and a haptic as each dial turns ([Digital Camera World, Dec 2026](https://www.digitalcameraworld.com/tech/apps/this-app-gives-the-iphone-camera-retro-dials-and-film-like-effects-and-now-its-the-app-of-the-year)) [V].

**What this means for dusk bot [I]:** the 2026 bar is "one theme, carried through glass and colour", not "more glass". dusk's own name points at the Tide Guide move (a palette that follows the time of day), but that is a look decision for the owner and is listed as optional in the steal list.

### 2.2 Per app

| App | What it does well (concrete) | Source |
| --- | --- | --- |
| **Things 3** | Glass buttons glow and scale slightly on touch. The blue Magic Plus button deforms as you drag it. The sidebar is glass with colour showing through. Buttons morph into menus when pressed. | [Cultured Code, 2025-09-15](https://culturedcode.com/things/blog/2025/09/things-for-os-26/) [V, re-checked by me]; [MacStories roundup](https://www.macstories.net/?p=79622) [V] |
| **Pocket Casts** | The mini player is a glass accessory attached to the tab bar and collapses with it on scroll, showing the episode title and exact time left. The Up Next tab icon is drawn at runtime with the queue count knocked out of a glass capsule. Adding an episode flies its artwork into the Up Next tab. Multi-select hides the tab bar and mini player. Custom dialogs became native alerts and action lists became native sheets. | [Pocket Casts blog, 2026-06-11](https://blog.pocketcasts.com/2026/06/11/liquid-glass/) [V, re-checked by me] |
| **Halide Mark III** | Shipped glass a release late rather than rush it. Rare controls hide in "…", but an active manual setting keeps its icon in the toolbar as a reminder. The current Look shows as a small thumbnail; tapping expands a picker with a one-line description per Look. | [Lux, 2025-09-19](https://www.lux.camera/rewrites-and-rollouts/), [Lux, Mark III (May 2026)](https://www.lux.camera/halide-mark-iii/) [V, re-checked by me] |
| **Linear** | Custom tab bar that holds more than five items. Deliberately skipped refraction: third parties lack the pixel access, and refraction hurts dense UI. Under Increase Contrast their custom material draws solid outlines, mirroring system glass. | [Linear, 2025-10-21](https://linear.app/now/linear-liquid-glass) [V, re-checked by me] |
| **Telegram** | Oct 2025: its own glass-like UI that works below iOS 26. Jan 2026: "fully supports Liquid Glass" with refraction, plus a Settings > Power Saving control for interface effects. Oct 1 2026 commits add a Metal `LiquidGlassShapes` module and a "liquid glass recording blob" for voice messages. | [9to5Mac, 2025-10-13](https://9to5mac.com/2025/10/13/telegram-adopts-a-liquid-glass-like-design-no-ios-26-required/) [V]; [Telegram blog, Jan 2026](https://telegram.org/blog/new-design-ai-summaries) [V, re-checked by me]; [commits](https://github.com/TelegramMessenger/Telegram-iOS/commits/master/submodules/TelegramUI/Components/LiquidGlassShapes) [V via gh, 2026-10-01] |
| **Craft** | Glass only "where it improves clarity and focus". The + is emphasised in the bottom bar. Long-press on "…" gives quick actions, and the choice is remembered on device. | [Craft blog, 2025-09-15](https://www-staff.craft.do/blog/craft-update-3-2-6) [V] |
| **Perplexity Comet (iOS)** | Bottom glass address bar that morphs and minimises on scroll. A separate glass Assistant button docked bottom-left. Long-press the bar for tab actions, swipe it to change tabs. Closest analogue to a chat input. | [MacStories, ~Mar 2026](https://www.macstories.net/?p=196521) [V] |
| **Flighty** | Liquid Glass Live Activity (4.6.0, Sep 15 2025), a glass tab bar (4.9.0, Mar 31 2026), larger toolbar buttons. | [App Store](https://apps.apple.com/app/id1358823008) [V] |
| **Mercury Weather** | Transparent glass map, share and globe buttons over the satellite view (glass over imagery, not text). | [MacStories roundup](https://www.macstories.net/?p=79622) [V] |
| **Matter, Todoist, Gentler Streak** | Matter's tab bar shrinks to the selected tab plus search on scroll. Todoist's search button expands with a bounce and a selection bubble moves between tabs. Gentler Streak's section headers shrink on scroll. | [MacStories roundup](https://www.macstories.net/?p=79622) [V] |
| **CARROT Weather** | "Glassy redesign" in 6.3, glass elements in the 10th-anniversary update, personality intact. | [TapSmart](https://www.tapsmart.com/apps/carrot-weather-10/) [V]; 6.3 notes [S] |
| **Crumbl** | Moved its brand pink out of the top toolbar into the content layer so content shows through the controls. | [Apple new design gallery](https://developer.apple.com/design/new-design-gallery-2026) [V by subagent; the page is script-rendered and I could not re-read it] |

**No Liquid Glass-specific evidence found** for Ivory, Crouton, Signal, Arc Search or (Not Boring) Weather. Arc's successor Dia has no iOS app. No Apple App Store editorial story titled around "apps embracing Liquid Glass" turned up; the developer gallery above is the nearest thing.

**Sentiment layer:** Nitter search returned "No items found" for every query on 2026-12-08 (six queries, including "liquid glass"). User timelines partly work (MacStoriesNet yes; flighty, viticci and Dimillian empty). So there is no X designer-list layer in this file. That is a gap, not evidence that nobody discusses it.

## 3. Settings flows

### 3.1 Apple guidance (opened via the HIG docs JSON, 2026-12-08) [V]

- [Settings](https://developer.apple.com/design/human-interface-guidelines/settings): minimise settings; do not duplicate system settings (link to them); keep task-specific options in the screen they affect; detect what you can instead of asking.
- [Managing accounts](https://developer.apple.com/design/human-interface-guidelines/managing-accounts): if people can create an account in the app, they must be able to delete it in the app.
- [Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts): no alert for common, undoable destructive actions; an alert for uncommon ones that cannot be undone.
- [Searching](https://developer.apple.com/design/human-interface-guidelines/searching): one global search location, scope in the placeholder. Nothing says an app's settings need search.
- iOS 26 system Settings put search at the bottom with no option to move it; users complain it collides with the home swipe ([9to5Mac, 2026-02-23](https://9to5mac.com/2026/02/23/ios-26-4-makes-two-app-updates-that-bring-back-ios-18-designs/) on 26.4 moving search back to the top in the App Store and Games) [V by subagent].

### 3.2 Apps worth copying for settings

- **Tailscale iOS** ([redesign, 2023-07-20](https://tailscale.com/blog/reimagining-tailscale-for-ios)) [V]: the closest analogue to our "Computers" list. A machine list with status indicators, tap for detail (IPs, key expiry), long-press for copy IP and ping, avatar top right. A snippet says a bare activity dot confused desktop users [S]: pair every dot with a word.
- **Bluesky social-app** (MIT, React Native; [Settings.tsx](https://github.com/bluesky-social/social-app/blob/main/src/screens/Settings/Settings.tsx), read via gh 2026-12-08) [V]: identity header, then a "Switch account" row that expands inline (chevron up) instead of pushing a screen, then one flat group of link rows (Account, Privacy and security, Moderation, Notifications, Content and media, ...), each a separate file in `src/screens/Settings/`. Two levels deep at most.
- **Telegram**: Settings > Devices lists active sessions with device and IP, and lets you end them, including all others at once ([FAQ](https://telegram.org/faq), [2015 post](https://telegram.org/blog/sessions-and-2-step-verification)) [V]. Settings > Power Saving holds the glass-effects control (above).
- **Signal**: Settings > Linked devices, max 5, auto-unlink after 45 days inactive ([help, updated 2026-09-22](https://support.signal.org/hc/en-us/articles/360007320551)) [V by subagent].
- **Home Assistant companion**: Settings > Companion app > one row per server plus "Add Server" ([docs](https://companion.home-assistant.io/docs/getting_started/)) [V by subagent]. No live status shown, which is the gap Tailscale fills.

### 3.3 What that means for design-spec 2.12 [I]

Our settings sheet already has the right groups. The deltas worth making, all behaviour, no new sections:

1. Identity card stays first. Other accounts collapse into one "Switch account" row that expands in place (Bluesky), instead of listing each account permanently.
2. Computers rows keep dot plus word ("Online", "Asleep", "Not connected") and add "Last seen 4m ago" for non-online rows. Tap opens a detail page (status, last seen, version, where it runs, Rename, Remove), not only a "…" menu. Long-press keeps the quick menu (Tailscale).
3. No settings search at this size (about 8 groups). Revisit only if the screen passes roughly 15 top-level rows.
4. Destructive zone stays last and separated: Sign out (one alert, recoverable), Remove computer (alert naming the computer and what stops), Delete account (its own page, as the spec already has). This matches the HIG alert rule.
5. "This phone" gains one row: "Reduce glass effects" (Telegram), defaulting to the system Reduce Transparency value. Everything else there already exists.

## 4. Open-source SwiftUI code

Licences read with `gh api repos/<o>/<r> --jq .license.spdx_id` on 2026-12-08; where that gave NOASSERTION or nothing, I read the LICENSE file or README.

### 4.1 Reuse (permissive)

| Code | Licence | Last push | What to take |
| --- | --- | --- | --- |
| Apple sample: [Landmarks: Building an app with Liquid Glass](https://developer.apple.com/documentation/swiftui/landmarks-building-an-app-with-liquid-glass) | Apple Sample Code License (LICENSE.txt in the zip, dated 2026-10-21): use, modify and redistribute allowed; keep the notice only when redistributing it unmodified; no Apple marks; photos excluded | zip 2026-10-21 | `BadgesView.swift`: `GlassEffectContainer` + `glassEffectID` morph from one glass button into a stack, collapsed again on `scenePhase` change and `onDisappear` (Apple's fix for a half-open state on resume). `FlexibleHeader.swift`: a stretchy header from `onScrollGeometryChange`. Also `backgroundExtensionEffect()` and grouped toolbars. |
| [siteline/swiftui-introspect](https://github.com/siteline/swiftui-introspect) | MIT | 2026-11-22 | Reach the `UITextView` behind the composer or the `UIScrollView` behind the transcript when SwiftUI lacks a knob. |
| [EmergeTools/Pow](https://github.com/EmergeTools/Pow) (was movingparts-io) | MIT | 2026-04-13 | One-shot change effects (`changeEffect(.shine)`, `.pulse`, `.spray`) and transitions. |
| [twostraws/Vortex](https://github.com/twostraws/Vortex) | MIT | 2026-11-25 | SwiftUI particle systems; use once, never on a busy path. |
| [twostraws/Inferno](https://github.com/twostraws/Inferno) | MIT (gh says NOASSERTION; LICENSE file is MIT, Paul Hudson 2023) | 2026-05-17 | Metal shaders for SwiftUI `colorEffect` / `distortionEffect` / `layerEffect` (ripple, shimmer, noise). |
| [jtrivedi/Wave](https://github.com/jtrivedi/Wave) | MIT | 2026-03-25 | Velocity-preserving interruptible springs for UIKit and Core Animation, if any gesture goes UIKit. |
| [danielsaidi/ScrollKit](https://github.com/danielsaidi/ScrollKit) | MIT | 2026-06-05 | Sticky and stretchy scroll headers, scroll offset tracking. |
| [gonzalezreal/textual](https://github.com/gonzalezreal/textual) | MIT | 2026-06-15 (0.5.0) | Successor to swift-markdown-ui (now in maintenance mode): native text selection with copy, Foundation `AttributedString` markdown, math, code blocks, tables. Pre-1.0. A candidate to compare against our MarkdownView 3.0, mainly for selection. |
| [exyte/Chat](https://github.com/exyte/Chat) | MIT | 2026-11-27 | Reference chat UI in SwiftUI (input view, attachments, reply). Read for patterns; our list approach is already decided. |
| [scenee/FloatingPanel](https://github.com/scenee/FloatingPanel) | MIT | 2026-10-07 | Maps-style panel with custom snap points, if a system sheet is ever not enough. |
| [airbnb/lottie-ios](https://github.com/airbnb/lottie-ios) | Apache-2.0 | 2026-11-30 | Only if the mascot needs designer-made animation files. |
| [bluesky-social/social-app](https://github.com/bluesky-social/social-app) | MIT | 2026-12-07 | React Native, so patterns only: settings structure, account switcher. |
| [mattt/chat-ui-swift](https://github.com/mattt/chat-ui-swift) | MIT | 2026-11-28 | Small, current SwiftUI chat app; easy read on streaming state. |

Stale, skip: [markiv/SwiftUI-Shimmer](https://github.com/markiv/SwiftUI-Shimmer) (MIT, last push 2024-08-14; a `TimelineView` + gradient mask does the same, see teardown item 7).

### 4.2 Study only (copyleft or proprietary)

| Code | Licence | Last push | Why read it |
| --- | --- | --- | --- |
| [TelegramMessenger/Telegram-iOS](https://github.com/TelegramMessenger/Telegram-iOS) | No root LICENSE file and gh reports none; the README tells forks to publish their code to comply. Telegram's apps are known as GPL v2+ (not re-verified here). Treat as copyleft. | 2026-12-01 | `submodules/TelegramUI/Components/LiquidGlassShapes` (Metal backdrop and shape pipelines, a surface release policy) and the Oct 2026 recording blob. The best real-world example of custom glass on a chat app. Do not copy code. |
| [Dimillian/IceCubesApp](https://github.com/Dimillian/IceCubesApp) | AGPL-3.0 | 2026-10-13 | The 2.0 iOS 26 PR (#2280, 2025-08-27): compose button as a tab bottom accessory, `GlassEffectContainer` transitions, removed the custom sidebar, removed a content gradient for performance, disabled tab bar collapse. A good list of what a mature SwiftUI app dropped to adopt glass. |
| [signalapp/Signal-iOS](https://github.com/signalapp/Signal-iOS) | AGPL-3.0 | 2026-12-04 | Linked devices, voice note recording and the message list at scale. |
| [GetStream/stream-chat-swiftui](https://github.com/GetStream/stream-chat-swiftui) | Proprietary "Source Code License Agreement" (gh: NOASSERTION) | 2026-12-07 | Do not use or copy. |

Not found: three "liquid glass examples" repos I guessed at (Aeastr/Glasskit, mobileinf/LiquidGlass, Ryu0118/swiftui-liquid-glass-examples) return 404. `gh search repos "liquid glass swiftui"` returns only small repos under 10 stars, so Apple's sample remains the best reusable glass reference.

## 5. Steal list for dusk bot iOS (20)

Effort: S under 2 days, M under a week. APIs marked [SDK] were confirmed present in the iOS 27.2 SDK. Each item is behaviour, not new chrome, unless it says "owner OK".

| # | Behaviour | API or library | Screen | Effort | From |
| --- | --- | --- | --- | --- | --- |
| 1 | The place pill (which computer or cloud you are on) expands in place into a short glass column of your computers, each with a dot and word; pick one to switch. It collapses on background and on disappear so it never resumes half-open. | `GlassEffectContainer` + `glassEffectID` + `scenePhase` reset, as in Landmarks `BadgesView` (Apple sample licence) | place/VPS indicator | M | Apple Landmarks |
| 2 | While any computer is not the default (asleep, or you switched away from the cloud), the place pill keeps a small glyph for it, so you always know where your message goes. | plain SwiftUI state in the toolbar item | chat header, home | S | Halide Mark III |
| 3 | A running count (bots working, or unread replies) is knocked out of the glass capsule rather than drawn as a red badge on top. | `Canvas` or `.mask` with `.blendMode(.destinationOut)` inside the glass label | home "+" or place pill | S | Pocket Casts |
| 4 | A long job or live voice call shows as a strip attached to the bottom bar that collapses with it on scroll, instead of a banner. Only if home uses a `TabView`; otherwise a `safeAreaBar` strip. | `tabViewBottomAccessory` + `tabViewBottomAccessoryPlacement` [SDK], `tabBarMinimizeBehavior(.onScrollDown)` [SDK] | home | M | Pocket Casts, Ice Cubes |
| 5 | The home "+" is the one liquid primary: `.interactive()` glass so it glows and scales under the finger; long-press opens a quick menu (new chat with a bot, on a computer) and remembers the last pick as the tap default. | `Glass.regular.interactive()`, `Menu` with `primaryAction:` | home | S | Things, Craft |
| 6 | Header "…" buttons are real `Menu`s inside the glass toolbar so they morph into the menu, never a custom popover. | `Menu` in `ToolbarItem`, grouped with `ToolbarSpacer` | chat header | S | Things, MacStories roundup |
| 7 | In a long transcript the top toolbar minimises on scroll down and returns on scroll up; the composer never moves (rule 3). | `toolbarMinimizationBehavior(_:for:)` (iOS 27) [SDK] | chat | S | Matter, Comet |
| 8 | "Reduce glass effects" switch in Settings > This phone. Defaults to the system Reduce Transparency value; when on, glass becomes `Glass.identity` plus an opaque fill. | `@Environment(\.accessibilityReduceTransparency)` [SDK], `Glass.identity` | settings | S | Telegram Power Saving |
| 9 | Any custom glass-like surface (place column, recording blob) draws a 1 pt solid outline under Increase Contrast, and skips fake refraction. | `@Environment(\.colorSchemeContrast)` | all custom glass | S | Linear |
| 10 | Every confirm and every action list is a system alert or `confirmationDialog`, never a custom card; they inherit glass and morph for free. | `.alert`, `.confirmationDialog` | settings, hold menu | S | Pocket Casts |
| 11 | Selecting several chats on home hides the composer and bottom bar so the selection toolbar has the room. | `toolbarVisibility(.hidden, for: .bottomBar)`, `EditMode` | home | S | Pocket Casts |
| 12 | Settings identity card stretches on overscroll and the title condenses into the nav bar on scroll. | Landmarks `FlexibleHeader` pattern (`onScrollGeometryChange`) or ScrollKit (MIT) | settings | S | Apple Landmarks |
| 13 | Other accounts sit behind one "Switch account" row that expands in place; no permanent row per account. | `DisclosureGroup` or animated `if` in `Form` | settings | S | Bluesky |
| 14 | Computers rows: dot plus word, "Last seen 4m ago" when not online, tap for a detail page (status, last seen, version, Rename, Remove), long-press for quick actions (Rename, Copy name, Check now). | `NavigationLink`, `contextMenu`, `Text(date, style: .relative)` | settings | S | Tailscale |
| 15 | Folder section headers on home shrink as they pin, so long lists keep their place without heavy headers. | `LazyVStack(pinnedViews: .sectionHeaders)` + `onScrollGeometryChange` scale | home | S | Gentler Streak |
| 16 | One-line description under each choice in the computer or bot picker, shown for the selected row only. | plain SwiftUI, `.contentTransition(.opacity)` | onboarding place pick, picker sheet | S | Halide Looks |
| 17 | Text size picker steps with a selection haptic per detent, like a physical dial, and the sample bubble reflows live. | `.sensoryFeedback(.selection, trigger: size)`, `Slider(step:)` | settings > Text size | S | (Not Boring) Camera |
| 18 | One-shot delight only on real events: a single `.shine` when a computer comes online after pairing, one particle burst when the first bot reply lands in onboarding. Never on chat traffic. | Pow `changeEffect(.shine)` (MIT); Vortex (MIT) for the burst | onboarding, pairing | S | Pow, Vortex |
| 19 | Hold-to-talk voice note as a glass blob that grows from the mic, with slide-to-cancel. Study Telegram's design, write our own on `GlassEffectContainer` (no Telegram code, GPL). Owner OK needed: it is teardown idea 7 made concrete. | `glassEffect` + `glassEffectUnion` [SDK], `DragGesture`, optional Inferno ripple shader (MIT) | composer | M | Telegram |
| 20 | Native text selection inside bot replies (select a sentence, not only copy all). Spike Textual against MarkdownView 3.0 on a 2,000-line reply before switching. | gonzalezreal/textual (MIT, 0.5.0) | chat | M | Textual |

Optional, owner call, look not behaviour: tint the few glass surfaces with a dusk palette that shifts with local time (Tide Guide's ADA-winning move, and on-brand for the name). Not in the 20 because it is a look change.

## 6. Uncertainty

- No behaviour-level source for what makes Moonlitt or Tide Guide's glass "best-in-class"; Apple's copy is one line each. Installing both and screen-recording is the only way to learn more.
- Telegram's exact licence was not confirmed from a file in the repo (none at the root); treat as copyleft regardless.
- Pow, Vortex, Inferno and Wave were not built against the iOS 27.2 SDK here. Check Swift 6 strict concurrency before adding any.
- Textual is pre-1.0; streaming performance not measured.
- The Apple new design gallery content came through a subagent; the page is script-rendered and I could not re-read it.
- I downloaded Apple's Landmarks zip (320 MB, docs-assets.developer.apple.com) to read its LICENSE and two Swift files, then deleted it.
- X discourse layer missing (Nitter search empty on 2026-12-08).
