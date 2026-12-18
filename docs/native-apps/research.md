# Native apps research: iOS, Android and watch

Research for the dusk bot native apps, gathered 2026-12-07. Related docs: [protocol.md](protocol.md) (the wire contract) and [design-spec.md](design-spec.md) (the look and screens).

Method: the SwiftUI and UIKit APIs were read from the Xcode 27.2 SDK interface files and type-checked with `swiftc` (compile only, not run in a simulator). The Android versions were read from Maven metadata and sources jars (not built yet). Library data comes from `gh api` and Maven metadata on 2026-12-07.

## 1. TL;DR

- Real Liquid Glass goes only on the navigation layer (bars, composer, jump-to-bottom button, sheets). Message bubbles and code blocks stay flat. Apple says glass is "best reserved for the navigation layer that floats above the content" ([WWDC25 219](https://developer.apple.com/videos/play/wwdc2025/219/)).
- iOS chat is `ScrollView` + `LazyVStack` with `defaultScrollAnchor(.bottom)`, not `List` and not the flipped-list trick. The composer sits in `safeAreaBar` with interactive keyboard dismiss.
- iPhone Duo has public APIs in the 27.1 SDK: `DeviceHinge`, `onHingeChange`, `ReservedRegion`, `ArrangementView`. Apple says not to use hinge updates for layout ([Duo HIG](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo)). Layout uses `ArrangementView`, size classes and `ReservedRegion`.
- watchOS has no Speech framework. The watch app uses system dictation in a `TextField` and talks to the server directly with `URLSession`. The phone only hands over the URL and token.
- Android blocker: Compose BOM 2026.12.00 and core 1.19.1 need `compileSdk 37`. Compile against 37, target 36, minSdk 26 ([material3 notes](https://developer.android.com/jetpack/androidx/releases/compose-material3)).
- Material 3 Expressive is mostly stable in material3 1.5.0 (Nov 18 2026). Only `LoadingIndicator`, `MaterialShapes` and a few morph helpers still need the opt-in.
- Android chat is `LazyColumn` with `reverseLayout`, stable keys, and the streaming tail held in its own `State` so only one leaf recomposes per frame.
- Users hate hidden gestures, vanishing controls, lost personalisation, and custom tab bars that fight native glass. They love a calm composer, small delight on non-critical paths, and haptics on commit moments only (section 2).
- Picks: MarkdownView, EventSource and Nuke on iOS; mikepenz markdown, Coil 3, telephoto and OkHttp on Android. All MIT or Apache-2.0. GPL and AGPL apps are study only (section 6).
- Nothing here has run on a device yet. The plan in section 7 ends with an isolated fixture and simulator and emulator runs for that reason.

## 2. What people love and hate

Note on sources: the X posts were gathered through Nitter until it was rate limited. The rest came from the web (help centres, changelogs, press, App Store review snippets). No in-window Reddit, Threads or HN threads were found. Links are converted to x.com. Post dates are in brackets. App Store review snippets are undated.

### What shipped in the window (Oct 7 to Dec 7 2026)

- ChatGPT new mobile design (iOS and Android), Nov 19: a custom bottom tab bar (Home, More, Dot, plus up to 5 pinned tools). Press-and-drag pins items in or out. The "New chat" button is removed. Settings has a "New ChatGPT design" toggle to switch back. It reached Plus and EU on Dec 2. [Bleuel](https://x.com/JustinBleuel/status/2123559280309629205), [help](https://help.openai.com/en/articles/20001723)
- ChatGPT Voice: Advanced and Standard voice retire Dec 11 and GPT-Live replaces them. [VickyEmersonUK Dec 7](https://x.com/VickyEmersonUK/status/2129848001321742534)
- ChatGPT composer predictions left beta Dec 4: a suggested next message appears in the composer, accepted with Tab (Space on mobile). [ZebGrayAI Dec 7](https://x.com/ZebGrayAI/status/2129911481114542259), [release notes](https://help.openai.com/en/articles/6825453-chatgpt-release-notes)
- Claude mobile refresh (iOS 26+ first, then Android), Nov 20 to 21: a custom tab bar under the composer (swipe across tabs, long-press a tab for recents), a thumb-reachable sidebar with search at the bottom, a model picker wheel (long-press for effort), font choice, a theme-switch ripple and "juggle to refresh". [changelog](https://claude.com/changelog/claude-for-ios-design-refresh), [ithinkdiff](https://ithinkdiff.com/claude-mobile-app-redesign-tab-bar-code-sessions), [Destefanis](https://x.com/daniel__designs/status/2123860186951516287)
- Claude for Apple Watch, Dec 1: voice-first, with a complication, model switching and read-only calendar and reminders. Chats do not persist on the watch. [MacRumors](https://www.macrumors.com/2026/12/01/claude-app-apple-watch/), [iGeeksBlog](https://www.igeeksblog.com/claude-apple-watch-app/)
- Grok: no confirmed redesign in the window. The separate "Grok Bot" agent app gets the design praise.

### ChatGPT

Love
- The redesign "removed so much friction" and "feels lightweight and airy" on iPhone Duo (@gpt972394, Dec 3). https://x.com/gpt972394/status/2128632112853192975
- Press-and-drag to pin tools into the tab bar, praised as "jiggle physics" (@mechintwerp, Nov 20). https://x.com/mechintwerp/status/2123924152667287720 and https://x.com/JustinBleuel/status/2123859747539649019
- Swipe up in a chat to start a new chat: "Pulling up is such a quality of life update" (@wiggycorp, Dec 7). https://x.com/wiggycorp/status/2129848820582531172 Also (@kenanhsaleh, Dec 7). https://x.com/kenanhsaleh/status/2129830640279548408
- Minimal look: (@raffiki_art, Dec 7) https://x.com/raffiki_art/status/2129833453629886913 and "super clean" (@morganlinton, Nov 22). https://x.com/morganlinton/status/2124356546838868372
- Switching back to the old design was itself praised (@wrenmist, Nov 20). https://x.com/wrenmist/status/2123642209040056825
- Android users felt the app was "airier" (@teeknisyen, Dec 2). https://x.com/teeknisyen/status/2128198904973799556
- Voice usage "nearly doubled" since GPT-Live, per OpenAI as relayed by @jpshrodinger (Dec 6). https://x.com/jpshrodinger/status/2129534315482464558

Hate
- The removed New chat button is the top complaint. The design lead replied "we may bring back" (Dec 7). https://x.com/JustinBleuel/status/2129819359799345514, https://x.com/ianzelbo/status/2129869061232398354, https://x.com/signulll/status/2129917211204800666
- Hidden gestures: swipe-up for new chat is "just weird" (@charbs_io), and the same swipe also opens task details (@ennyonx), so one gesture does two things. https://x.com/charbs_io/status/2129886819957530821, https://x.com/ennyonx/status/2129858041541541896
- The Temporary chat button only shows with the keyboard up, and voice mode starts by accident (@swapstar, Dec 7). https://x.com/swapstar/status/2129836411843207181 and https://x.com/trssttn/status/2129919333094613384
- The left-swipe drawer is laggy on iPhone (@capkeb, Dec 3). https://x.com/capkeb/status/2128538287371354565
- Accent colours were removed, so user bubbles are stuck on blue (Android 1.2026.335, Dec 2). https://x.com/ChiaraCervetta/status/2128223942355648805, https://x.com/TaeyeonUchiha/status/2128168510266523806, https://x.com/noxrsoex/status/2123971897599861022
- On Android the cursor disappears after dictation or paste until an app restart (@LortzRegan). https://x.com/LortzRegan/status/2123887654760743174
- Arabic renders mirrored in the new iOS UI (@mhmd52571, Dec 2). https://x.com/mhmd52571/status/2128177247966072993
- In Projects on iOS, + then Photos closes the menu without opening the library (Nov 20/21). https://x.com/gladiadoresdel/status/2123656825081893163
- The Dot tab shows a black screen for 3 to 5 s after returning from background (@WhosCinq, Dec 2) and goes blank until you switch tabs (@cupcake_trader). https://x.com/WhosCinq/status/2128156991130607746, https://x.com/cupcake_trader/status/2128196611574841577
- Freezes and force closes when loading a chat after the upgrade (@RubiksAIHub, Dec 5). https://x.com/RubiksAIHub/status/2129326002421764145
- Projects need more taps: "Mobile UX should be gesture-driven, fast" (@tonyblu331, Dec 1). https://x.com/tonyblu331/status/2127823118593069436
- No swipe-to-reply on Dot messages, and reordering the bar needs a separate screen (@matt_gravagna, Nov 21). https://x.com/matt_gravagna/status/2123996296516448472
- Android Dots is "super laggy" (@yeeekz, Dec 3). https://x.com/yeeekz/status/2128395025591480799
- "Say No to custom TabViews" (@mariusfanu, Nov 21). https://x.com/mariusfanu/status/2123940309432434800
- The iOS app silently switches the chosen model back (@Treerjover, Dec 7). https://x.com/Treerjover/status/2129917323431854555
- The "every change is a regression" mood (@selzer25, Nov 8). https://x.com/selzer25/status/2119508020245786744

### Claude

Love
- "juggle to refresh is nuts" (@joshpuckett, Nov 20). https://x.com/joshpuckett/status/2123877526401618023
- The custom tab bar sits under the input to give focus back to the composer. The team tried native first: "once we tried a custom one... it just felt right" (Destefanis, Nov 20). https://x.com/daniel__designs/status/2123882369170149420
- Long-press + to add photos fast was requested and confirmed "included" (Nov 20). https://x.com/daniel__designs/status/2123891771746975843
- Users wanted the serif kept, and font choice shipped. https://x.com/happygoldnbeetl/status/2123873237658669321, [ithinkdiff](https://ithinkdiff.com/claude-mobile-app-redesign-tab-bar-code-sessions)
- "The Claude app is significantly more smooth in almost every way" (@ruben_kostard, Nov 13). https://x.com/ruben_kostard/status/2121132816012640441 And "feels responsive both desktops and mobile" (@TheUnrealRagnar, Nov 19). https://x.com/TheUnrealRagnar/status/2123484441595253244
- Claude Duet on Android: "best android app i have ever used the smoothness, animation, native look and feel, the haptics" (@nawazish_khan1, Nov 26). https://x.com/nawazish_khan1/status/2125975766626390451
- Excitement about the Apple Watch app (@masterhooks_, Dec 7). https://x.com/masterhooks_/status/2129938982708355455, [MacRumors Dec 1](https://www.macrumors.com/2026/12/01/claude-app-apple-watch/)
- The Claude PM argues a watch is a better personal phone than an iPhone Duo: "No scrolling. No distractions." (@RobertJBye, Dec 7). https://x.com/RobertJBye/status/2129940814272831586

Hate
- A custom tab bar instead of native Liquid Glass: "Why not just use native TabView that gets Liquid Glass automatically?" The PM replied "We tested it but really didn't like it" (Nov 21). https://x.com/filipvabrousek/status/2124105614880301549, https://x.com/RobertJBye/status/2124109027579965602, https://x.com/psantloki/status/2123879658571657226
- A layout regression on iPhone Duo, acknowledged as a "weird regression will fix" (Nov 22). https://x.com/davidnyuwin/status/2124351459949175018
- Question cards cover the reply, so users cannot read Claude's text while answering (@Shoehorner, Nov 21). https://x.com/Shoehorner/status/2124185981003891052
- The chat font is too small for low vision, and the answer pointed to Dynamic Type (@Akeel1994, Nov 20). https://x.com/Akeel1994/status/2123885320873910440
- Users missed the old look (@tiagozip_, Nov 21). https://x.com/tiagozip_/status/2124092428437352822
- Android got the refresh later than iOS (Nov 20). https://x.com/codeandchaosai/status/2123870602448494830
- Slide artifacts need tap-to-advance (@Darkolorin, Nov 22). https://x.com/Darkolorin/status/2124492874767053041
- Watch limits: chats do not persist and calendar and reminders are read-only ([iGeeksBlog](https://www.igeeksblog.com/claude-apple-watch-app/), [techbytes](https://techbytes.app/posts/anthropic-just-released-the-first-claude-app-for-apple-watch/)).

### Grok (Grok app and Grok Bot app)

Love
- Grok Bot mobile: "one of the more polished apps I've used in a really long time - the animations are delightful" (@gauravnvarma, Dec 7). https://x.com/gauravnvarma/status/2129809879649116585
- "Grok bot just werks", in contrast to laggy ChatGPT Dots (@smeshtheraid, Dec 7). https://x.com/smeshtheraid/status/2129842649398165741 Also https://x.com/yeeekz/status/2128395025591480799
- The Grok app "has gotten way better and less laggy" (@mikepat711, Nov 15). The user still prefers the separate Grok Bot app because it saves a step. https://x.com/mikepat711/status/2121804367179182470

Hate
- Grok Bot on Android has laggy chat scrolling and videos that do not play. @grok blamed the device (Dec 6). https://x.com/grok/status/2129523860156342339
- Grok looped on an image generation and burned 100% of the user's quota, and support did not answer (@AnotherHomoCon, Oct 27). https://x.com/AnotherHomoCon/status/2115023288967594211
- The voice update forces mic-only input, so you cannot type and hear voice replies. Users also report disconnects while driving and very slow voice replies (App Store snippets, undated). https://apps.apple.com/us/app/grok/id6670324846
- Freezes that spread to iOS until Grok is closed (App Store review, undated). https://apps.apple.com/au/app/grok/id6670324846

### Cross-app signal from design engineers

- "182 app sounds later": premium feel comes from sound on the moments that matter (pay, send, notify) plus a matching haptic (@tobiadonadon_, Nov 28). https://x.com/tobiadonadon_/status/2126805742560657511
- Over-haptic is a real failure: an agent "added haptics where appropriate" and the app vibrated on every interaction (@ericbuildsio, Nov 12). https://x.com/ericbuildsio/status/2121012103930880493
- "Apps... feel laggy and reek of AI... animations piled on everywhere" (@Voxyz_ai, Nov 1). https://x.com/Voxyz_ai/status/2116938319518998672
- ChatGPT's haptic toggle sits in Settings > General (Android: Personalization) ([help](https://help.openai.com/en/articles/20001723)). Earlier, out of window: the iOS reasoning slider was praised as "so haptics responsive" (@thegenioo, Aug 7). https://x.com/thegenioo/status/2085783863004127425
- Instagram moving from press-to-pause to tap-to-pause was called imprecise by ChatGPT's design lead (Nov 23). https://x.com/JustinBleuel/status/2125014076082512268

### Caveats on the sentiment data

- Nitter search returned mostly noise and then rate-limited, so Grok coverage is thin and Grok Bot versus Grok app is often blurred. No Grok redesign, Liquid Glass adoption or M3 Expressive adoption was confirmed.
- Claude Android "Material 3 Expressive" comes from a search snippet whose page returned 403, so it is not verified. "ChatGPT android looks like liquid glass" is a single post ([@HvnnaLtpSyndrom, Dec 4](https://x.com/HvnnaLtpSyndrom/status/2128872279299768456)).

### The 20 design rules for dusk bot

1. Keep one always-visible New chat control, top-right or in the bar. Gestures (swipe up, swipe in the drawer) are accelerators, never the only path. ChatGPT is already walking this back.
2. One gesture means one thing everywhere. Do not let swipe-up mean "new chat" in one state and "task details" in another.
3. Controls never move or vanish with keyboard state. Voice is not the default tap target next to the composer.
4. The drawer follows the finger 1:1 at 120 Hz with a live view, not a blurred snapshot stack. Test it on an older iPhone.
5. Use the native Liquid Glass tab bar and toolbars on iOS 26 and 27 unless a custom bar is clearly better. If custom, match system glass, safe areas and Dynamic Type exactly.
6. Keep the composer as the hero. Keep the tab count small (ChatGPT caps it at 5).
7. Ship a "switch back to the old look" toggle for a few weeks after any big redesign.
8. Never drop personalisation in a redesign. Carry settings across or migrate them.
9. Use haptics only on commits: send, reply finished, snap points, pin and drop, toggle. Add a haptics on/off setting.
10. Long-press shortcuts: long-press + for photos, long-press a tab for recents.
11. The cursor and selection must survive dictation and paste on Android. Test dictation, paste and RTL (Arabic, Hebrew) before every release.
12. When resuming from background, never show a blank or black screen. Render the last state, then refresh.
13. Sheets and question cards must collapse or allow peeking so the user can read the reply they are answering.
14. Each Android build should feel native in its own right (Material 3 Expressive motion and type, predictive back). Users punish "iOS first, Android later".
15. Fold and Duo layouts: test open, half-open and closed postures, and do not ship a big-screen regression.
16. Voice must let you type and still hear replies, must not disconnect in the car, and must show a clear live state.
17. Respect the user's model or mode choice and never silently revert it.
18. Make the watch app voice-first with one complication, and keep its threads in sync with the phone.
19. Use Dynamic Type everywhere, chat text included.
20. Custom delight is fine in small doses on non-critical paths, never on keyboard or high-frequency paths.

## 3. iOS (SwiftUI, Swift 6, Xcode 27.2)

Verified against the iOS 27.2 SDK interface files. Code blocks marked `[tc]` were type-checked with `xcrun swiftc -typecheck -swift-version 6` and had 0 errors. Runtime behaviour was not tested in a simulator. New 27.x APIs use `@available(anyAppleOS 27.0, *)`.

### 3.1 Liquid Glass

Signatures (iOS 26.0 unless noted):

```swift
func glassEffect(_ glass: Glass = .regular, in shape: some Shape = DefaultGlassEffectShape()) -> some View
struct Glass { static var regular, clear, identity; func tint(_:); func interactive(_ isEnabled: Bool = true) }
struct GlassEffectContainer<Content: View>: View { init(spacing: CGFloat? = nil, @ContentBuilder content: () -> Content) }
func glassEffectID(_ id: some Hashable & Sendable, in namespace: Namespace.ID) -> some View
PrimitiveButtonStyle.glass / .glass(_ glass: Glass) (26.1) / .glassProminent
struct ToolbarSpacer { init(_ sizing: SpacerSizing = .flexible, placement:) }
func scrollEdgeEffectStyle(_ style: ScrollEdgeEffectStyle?, for edges: Edge.Set)   // .automatic .hard .soft
func tabBarMinimizeBehavior(_:)   // .onScrollDown etc.
func tabViewBottomAccessory(isEnabled: Bool, content:)   // 26.1
```

Where glass goes (from [Meet Liquid Glass, WWDC25 219](https://developer.apple.com/videos/play/wwdc2025/219/) and [Build a SwiftUI app with the new design, WWDC25 323](https://developer.apple.com/videos/play/wwdc2025/323/)):

- Glass is for the navigation layer that floats above content. Never glass on glass. Do not mix Regular and Clear. Clear only if the content is media-rich, tolerates a dimming layer, and the content on top is bold and bright.
- Tint only primary actions. "When every element is tinted, nothing stands out." Colour goes in the content layer.
- Partial sheets are inset glass by default and go opaque at full height. Remove custom `presentationBackground`. Sheets and menus morph out of the glass button that opens them (`matchedTransitionSource` + `navigationTransition(.zoom)`).
- Group glass in `GlassEffectContainer` for performance and morphing. Put `glassEffect` after other appearance modifiers ([docs](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views), [glassEffect](https://developer.apple.com/documentation/swiftui/view/glasseffect(_:in:))).
- Chat mapping: glass on the nav bar, toolbar buttons, floating composer pill, jump-to-bottom button and model picker sheet. No glass on bubbles, code blocks or markdown cards.

iOS 27 versus 26 ([What's new in SwiftUI, WWDC26 269](https://developer.apple.com/videos/play/wwdc2026/269/)):

- The refined glass look applies with no code change and responds to a system Liquid Glass slider.
- New in 27.0: `TabRole.prominent`, `toolbarMinimizationBehavior(_:for:)` (the talk says "toolbarMinimizeBehavior", the SDK name wins), `ToolbarOverflowMenu`, `ToolbarItemPlacement.topBarPinnedTrailing`, `.visibilityPriority`, `presentationPlacement`, `textInputBorderShape(.capsule)`, `NavigationTransition.crossFade`.
- iPhone apps are resizable in iOS 27. Use size classes, never idiom or screen.

Composer with glass `[tc]`:

```swift
GlassEffectContainer(spacing: 8) {
  HStack(alignment: .bottom, spacing: 8) {
    TextField("Message", text: $draft, axis: .vertical).lineLimit(1...6)
      .padding(.horizontal, 14).padding(.vertical, 10)
      .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 22))
      .glassEffectID("field", in: ns)
    if !draft.isEmpty {
      Button { send() } label: { Image(systemName: "arrow.up") }
        .buttonStyle(.glassProminent).buttonBorderShape(.circle).glassEffectID("send", in: ns)
    }
  }.animation(.smooth(duration: 0.25), value: draft.isEmpty)
}
```

Sheets `[tc]`: `.presentationDetents([.medium, .large])` with `.presentationBackgroundInteraction(.enabled(upThrough: .medium))` and `.navigationTransition(.zoom(sourceID: "model", in: zoom))`. Under a floating composer use `.scrollEdgeEffectStyle(.soft, for: .bottom)`.

A ChatGPT-style app usually has no tab bar (drawer plus a single stack). Use `TabView` only if there are real sections.

### 3.2 Chat list and streaming

Verdict: `ScrollView` + `LazyVStack` plus the iOS 18 scroll APIs beats `List` for chat. Do not use the flipped list trick (`rotationEffect(180)`): it breaks VoiceOver order, context menus, text selection and scroll-edge effects, and `defaultScrollAnchor(.bottom)` makes it unnecessary.

```swift
func defaultScrollAnchor(_ anchor: UnitPoint?, for role: ScrollAnchorRole) -> some View  // 18: .initialOffset .sizeChanges
func scrollPosition(_ position: Binding<ScrollPosition>, anchor: UnitPoint? = nil)       // 18
func onScrollGeometryChange<T: Equatable>(for: T.Type, of:, action:)                      // 18
func onScrollTargetVisibilityChange<ID: Hashable>(idType: ID.Type, threshold: Double = 0.5, _:)
func scrollDismissesKeyboard(_ mode: ScrollDismissesKeyboardMode)                        // .interactively
```

Pinned to the bottom while streaming `[tc]`:

```swift
ScrollView {
  LazyVStack(alignment: .leading, spacing: 12) {
    ForEach(model.messages) { MessageRow(msg: $0).id($0.id) }
  }.scrollTargetLayout()
}
.defaultScrollAnchor(.bottom, for: .initialOffset)
.defaultScrollAnchor(.bottom, for: .sizeChanges)   // streaming growth keeps the bottom pinned
.scrollPosition($position)                          // ScrollPosition(edge: .bottom)
.scrollDismissesKeyboard(.interactively)
```

Lazy stack rules from [Dive into lazy stacks and scrolling, WWDC26 321](https://developer.apple.com/videos/play/wwdc2026/321/): content offset and size are estimates and shift, so use `onScrollTargetVisibilityChange` on the last id for "is at bottom" when precision matters. Filter data, not views. Set up row state in `init`, not `onAppear`. Keep durable state in the model, not row `@State`. Do not change row layout after appear through `onGeometryChange` into state.

Streaming without jank (design guidance, standard practice, not from a primary source):

- Split each assistant message into blocks (paragraph, code, list) as separate `Equatable` rows. Only the last block changes per token. Parse markdown per finished block once and cache it.
- Batch tokens: append to the model at most every 30 to 50 ms (or per frame). Use an `@Observable` per-message object so only the streaming row invalidates.
- Do not put `.animation` on the whole list. For a glyph fade-in use `TextRenderer` (iOS 18). `contentTransition(.numericText)` is for numbers only.
- If the user scrolls up mid-stream (`position.isPositionedByUser` and not at the bottom), do not call `scrollTo`.

### 3.3 Composer and keyboard

```swift
TextField("Message", text: $draft, axis: .vertical).lineLimit(1...6)
.safeAreaBar(edge: .bottom) { Composer() }   // iOS 26 [tc]; pre-26 fallback is safeAreaInset
.scrollDismissesKeyboard(.interactively)
```

SwiftUI keyboard avoidance is automatic for safe-area-respecting content: the bar rides the keyboard and the `.sizeChanges` anchor keeps the last message visible. Do not add `.ignoresSafeArea(.keyboard)` on the scroll view. `TextEditor(text: Binding<AttributedString>, selection:)` exists since iOS 26 for rich text.

### 3.4 Haptics

SwiftUI (iOS 17+): `.sensoryFeedback(_:trigger:)` with `.success .warning .error .selection .impact(weight:intensity:)`, and iOS 26 `.press(.button | .buttonIconOnly | .slider | .toggle | .tab)`.

```swift
.sensoryFeedback(.press(.buttonIconOnly), trigger: sendCount)   // send
.sensoryFeedback(.success, trigger: finishedCount)               // reply done
```

UIKit when finer control is needed: `UIImpactFeedbackGenerator(style: .soft, view: v)`, `prepare()`, `impactOccurred(intensity: 0.35)`. CoreHaptics (`CHHapticEngine`) for richer patterns.

How ChatGPT does its streaming haptic is unverified. Recommendation: one `.success` at the end, no per-token ticks, and a user toggle. If ticks are wanted, keep them at 10 to 20 Hz at most. This matches the user feedback that over-haptic apps feel bad (section 2).

### 3.5 Speech (SpeechAnalyzer, iOS 26+, not on watchOS)

Everything in `Speech.swiftinterface` is `@available(anyAppleOS 26, *)` and `@available(watchOS, unavailable)`.

```swift
actor SpeechAnalyzer { init(modules:options:); func start(inputSequence:); func finalizeAndFinishThroughEndOfInput() }
SpeechTranscriber(locale:preset:)   // .progressiveTranscription gives volatile then final results
AssetInventory.assetInstallationRequest(supporting:) -> downloadAndInstall()
// new in 27: CaptureInputSequenceProvider.providerWithSession(from:compatibleWith:) -> .captureSession, .analyzerInputs
```

iOS 27 dictation `[tc]`:

```swift
let t = SpeechTranscriber(locale: locale, preset: .progressiveTranscription)
if let r = try await AssetInventory.assetInstallationRequest(supporting: [t]) { try await r.downloadAndInstall() }
let provider = try await CaptureInputSequenceProvider.providerWithSession(from: AVCaptureDevice.default(for: .audio)!, compatibleWith: [t])
let analyzer = SpeechAnalyzer(modules: [t])
provider.captureSession.startRunning()
try await analyzer.start(inputSequence: provider.analyzerInputs)
for try await r in t.results { /* r.isFinal ? commit : show light (volatile) */ }
```

Notes: the block-based `installTap(onBus:bufferSize:format:block:)` is deprecated in iOS 27, and its replacement's Swift spelling was not found. Per [WWDC25 277](https://developer.apple.com/videos/play/wwdc2025/277/) the model runs out of process (no app size or memory cost), volatile results show lighter and are replaced by final ones, and you always `finalize` on stop ([docs](https://developer.apple.com/documentation/speech/speechanalyzer)). Voice-call UI is a full-screen cover with a glass end-call button, an audio-level orb from RMS, and `AVAudioSession` `.playAndRecord` with `.voiceChat` mode (standard practice).

### 3.6 Gestures, drawer, sheets

- There is no system side-drawer API. Build a `ZStack` (menu, chat) with the chat offset by a `DragGesture` that tracks 1:1 and releases into a spring with the gesture velocity. SwiftUI springs are interruptible, so a grab mid-animation works. Start the drag only from the leading 20 to 30 pt or when it is horizontally dominant, so it does not fight vertical scroll.
- On regular width (iPad, iPhone Duo inner display) use `NavigationSplitView`. The sidebar is free and collapses to a stack on compact.
- `navigationTransition(.zoom(sourceID:in:))` + `matchedTransitionSource(id:in:)` (iOS 18) for chat list to chat and button to sheet.
- Springs: `.smooth`, `.snappy`, `.bouncy`; `.interactiveSpring` during a drag.

### 3.7 iPhone Duo

Public docs: [HIG](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo), [overview](https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo), [Prepare your app for iPhone Duo](https://developer.apple.com/videos/play/tech-talks/111461/). The companion talks (Raise the Bar, Strike a Pose, multiple displays and scenes) were named but not opened.

Facts from the talk and docs:

- The outer display is compact width. The inner display is regular by regular and ignores supported orientations.
- A build against the 27.1 SDK is needed to go edge to edge. On the outer display and inner landscape, the nav bar, toolbar, tab bar and status bar go vertical at the side.
- Do not use `UIScreen.main` (to be deprecated), idiom or interface orientation for layout. Use size classes, scene bounds and safe areas (they are asymmetric). `UIRequiresFullScreen` is honoured but the app still resizes.

SwiftUI APIs (all `anyAppleOS 27.1`, verified in the SDK):

```swift
struct DeviceHinge { var status: Status; var angle: Angle }     // Status: .closed .partiallyOpen .fullyOpen
struct DeviceHingeContext { var hinge: DeviceHinge? }
func onHingeChange(isEnabled: Bool = true, _ action: (_ old: DeviceHingeContext, _ new: DeviceHingeContext) -> Void) -> some View
struct ReservedRegion { id; kind; frame: CGRect; margins: EdgeInsets; isActive: Bool }  // Kind: .occlusion (cameras) .division (the fold)
GeometryProxy.reservedRegions(kind:options: = [], layoutDirectionBehavior: = .mirrors) -> [ReservedRegion]
struct ArrangementView<Primary, Secondary>: View { init(primary:secondary:) }
func arrangementViewStyle(_ style: some ArrangementViewStyle)   // .split | .overlay
splitArrangementLayoutRatio(_:) / splitArrangementLayoutSize(...) / overlayArrangementEdge(_:)
func toolbarVerticalBehavior(_:)  // .automatic | .disabled
EnvironmentValues.toolbarVerticalEdge: HorizontalEdge?
```

UIKit equivalents (headers): `UIHinge` (`status`, `angle` in radians), `UIHingeInteraction(updateHandler:)` (`update.hinge` nil means no hinge), `UIViewReservedRegion` and `UIView.reservedRegions(kind:options:)`, `UIArrangementViewController` (`updateArrangement(_:animated:)`, `setViewController(_:forPlacement:)`), `UITraitCollection.verticalBarEdge`, `UIViewController.preferredVerticalBarBehavior` with `setNeedsUpdateOfVerticalBarConfiguration()`, `UIBarButtonItem.visibilityPriority` and `.axisBehavior`, `UISheetPresentationController.preferredPlacement`. There is no posture enum beyond hinge status.

Layout rules:

- Apple's rule: hinge updates treat the hinge as input (angle UI, games). "Don't use hinge updates for layout." Use `ArrangementView` or `ReservedRegion`. Division regions are active only when partially open. Fully open returns none.
- Closed (outer, compact): a single chat stack. The system moves bars to the side. Keep the composer in the safe area.
- Open (inner, regular): `NavigationSplitView` with history as the sidebar and chat as the detail.
- Optional chat plus canvas pane: `ArrangementView { ChatView() } secondary: { CanvasView() }.arrangementViewStyle(.split)`.
- A floating composer that must avoid the fold reads `p.reservedRegions(kind: .division).first` (nil when flat).
- Do not put `ArrangementView` inside `ScrollView`, `List` or `NavigationSplitView`. Navigation goes outside it.
- Give every toolbar item a title and an SF Symbol (`Label`), or it cannot go vertical.
- Test in Xcode's Device Hub with open, close and fold controls. The "App Resizability" agent skill in Xcode 27.1 covers SwiftUI and Duo.

### 3.8 watchOS 27, voice first

The watchOS 27.2 SDK has no Speech.framework. `SpeechAnalyzer` and `SFSpeechRecognizer` are unavailable. WatchKit, WatchConnectivity, AVFAudio and AVFoundation are present.

Input options:

1. System dictation through a `TextField`. The tap opens the system input sheet (dictation, scribble, keyboard). It is on-device and needs no mic permission UI. `textInputSuggestions` is unavailable on watchOS.
2. `WKInterfaceController.presentTextInputController(withSuggestions:allowedInputMode:completion:)` or `presentAudioRecorderController(withOutputURL:preset:options:completion:)`.
3. Raw audio with `AVAudioRecorder` after `AVAudioApplication.requestRecordPermission`, then transcribe on the server or relay to the phone `[tc]`:

```swift
try AVAudioSession.sharedInstance().setCategory(.record, mode: .default); try AVAudioSession.sharedInstance().setActive(true)
let rec = try AVAudioRecorder(url: URL.temporaryDirectory.appending(path: "q.m4a"),
  settings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 16000, AVNumberOfChannelsKey: 1])
```

Networking: prefer direct `URLSession` from the watch. Use WatchConnectivity only for the auth handoff and state sync: `updateApplicationContext` (latest state), `transferUserInfo` (queued), `sendMessage(_:replyHandler:errorHandler:)` only when `isReachable`, `transferFile(_:metadata:)` for audio. This is standard Apple guidance and was not re-verified against a 2026 doc.

Glass on watch: `glassEffect`, `Glass` and `.buttonStyle(.glass / .glassProminent)` are available from watchOS 26.0. `ToolbarSpacer` is unavailable. Use `.handGestureShortcut(.primaryAction)` (double tap) for talk or send. `defaultScrollAnchor(.bottom)` works `[tc]`.

### 3.9 iOS unknowns

- No runtime test yet. Glass morph timing, `.sizeChanges` anchoring during streaming and Duo layout need a check on the iPhone Duo and iPhone 17 simulators.
- The Swift name of the new throwing `installTap` (iOS 27) was not found.
- No X discourse layer for iOS APIs (Nitter returned nothing).

## 4. Android (Kotlin, Compose, Material 3 Expressive)

Checked 2026-12-07 from Maven metadata and sources jars. Not compiled. Run one `./gradlew assembleRelease` to confirm.

### 4.1 Versions and the compileSdk blocker

Compose BOM 2026.12.00 (ui 1.13.1, material3 1.5.0) and core 1.19.1 ship `minCompileSdk=37` in their AAR metadata. `compileSdk 36` does not work with them. Use `compileSdk 37` (platform `android-37.0` is installed locally), `targetSdk 36`, `minSdk 26`. The only way to stay on 36 is BOM 2026.06.01 (ui 1.11.4, material3 1.4.0, Expressive still alpha). Not recommended.

| artifact | latest stable | notes |
|---|---|---|
| AGP `com.android.application` | 9.5.3 | needs Gradle 9.6.0+, max API 37 ([AGP releases](https://developer.android.com/build/releases/gradle-plugin)) |
| Gradle wrapper | 9.8.1 | 9.9.3 is newer than KGP 2.5.0's tested max ([KGP compat](https://kotlinlang.org/docs/gradle-configure-project.html), [Gradle versions](https://services.gradle.org/versions/all)) |
| Kotlin | 2.5.0 | AGP 9.0 to 9.5 default KGP is 2.2.10 ([built-in Kotlin](https://developer.android.com/build/migrate-to-built-in-kotlin)); declaring the compose plugin at 2.5.0 aligns KGP |
| KSP | 2.3.15 | kapt is incompatible with built-in Kotlin, use KSP |
| Compose BOM | 2026.12.00 | [BOM pom](https://dl.google.com/android/maven2/androidx/compose/compose-bom/2026.12.00/compose-bom-2026.12.00.pom) |
| material3 | 1.5.0 (Nov 18 2026) | [release notes](https://developer.android.com/jetpack/androidx/releases/compose-material3) |
| navigation3 runtime and ui | 1.2.2 | stable; back stack is your own `SnapshotStateList`; navigation-compose 2.10.2 still works |
| adaptive-navigation3 | 1.3.0 | list-detail scene strategy |
| activity-compose | 1.13.0 | |
| core-ktx | 1.19.1 | 1.18.0 is the last for compileSdk 36 |
| window | 1.5.1 | breakpoints 600, 840, 1200, 1600 dp |
| OkHttp and okhttp-sse | 5.5.1 | |
| Coil 3 | 3.6.3 | |
| multiplatform-markdown-renderer | 0.46.0 | 0.47.0-rc01 exists |

`libs.versions.toml` (trimmed to the entries the plan uses):

```toml
[versions]
agp = "9.5.3"
kotlin = "2.5.0"
ksp = "2.3.15"
composeBom = "2026.12.00"
activityCompose = "1.13.0"
coreKtx = "1.19.1"
lifecycle = "2.11.1"
navigation3 = "1.2.2"
adaptiveNav3 = "1.3.0"
window = "1.5.1"
profileinstaller = "1.4.1"
baselineprofile = "1.5.0"
coroutines = "1.11.0"
serialization = "1.13.0"
okhttp = "5.5.1"
coil = "3.6.3"
markdown = "0.46.0"

[libraries]
androidx-navigation3-runtime = { module = "androidx.navigation3:navigation3-runtime", version.ref = "navigation3" }
androidx-navigation3-ui = { module = "androidx.navigation3:navigation3-ui", version.ref = "navigation3" }
androidx-material3-adaptive-navigation3 = { module = "androidx.compose.material3.adaptive:adaptive-navigation3", version.ref = "adaptiveNav3" }
compose-bom = { module = "androidx.compose:compose-bom", version.ref = "composeBom" }
compose-material3 = { module = "androidx.compose.material3:material3" }
okhttp = { module = "com.squareup.okhttp3:okhttp", version.ref = "okhttp" }
okhttp-sse = { module = "com.squareup.okhttp3:okhttp-sse", version.ref = "okhttp" }
coil-compose = { module = "io.coil-kt.coil3:coil-compose", version.ref = "coil" }
coil-network-okhttp = { module = "io.coil-kt.coil3:coil-network-okhttp", version.ref = "coil" }
markdown-m3 = { module = "com.mikepenz:multiplatform-markdown-renderer-m3", version.ref = "markdown" }
markdown-code = { module = "com.mikepenz:multiplatform-markdown-renderer-code", version.ref = "markdown" }
markdown-coil3 = { module = "com.mikepenz:multiplatform-markdown-renderer-coil3", version.ref = "markdown" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
kotlin-serialization = { id = "org.jetbrains.kotlin.plugin.serialization", version.ref = "kotlin" }
ksp = { id = "com.google.devtools.ksp", version.ref = "ksp" }
baselineprofile = { id = "androidx.baselineprofile", version.ref = "baselineprofile" }
```

App module: no `org.jetbrains.kotlin.android` plugin (AGP 9 has built-in Kotlin). `android { compileSdk = 37; defaultConfig { minSdk = 26; targetSdk = 36 } }`, release with `isMinifyEnabled = true`, `kotlin { jvmToolchain(21) }`. If `compileSdk = 37` does not resolve `android-37.0`, use `compileSdk { version = release(37) }`. Prove it with one build.

### 4.2 Material 3 Expressive status

In material3 1.5.0 sources ([sources jar](https://dl.google.com/android/maven2/androidx/compose/material3/material3/1.5.0/material3-1.5.0-sources.jar)) these carry no opt-in: `MaterialExpressiveTheme`, `MotionScheme.expressive()`, `ButtonGroup`, `HorizontalFloatingToolbar`, `VerticalFloatingToolbar`, `FlexibleBottomAppBar`, `SplitButtonLayout`, `WideNavigationRail`, `ModalWideNavigationRail`, `ShortNavigationBar`, `ToggleButton`, `LinearWavyProgressIndicator`, `FloatingActionButtonMenu`, `SegmentedListItem`.

Still `@ExperimentalMaterial3ExpressiveApi`: `LoadingIndicator`, `ContainedLoadingIndicator`, `PullToRefreshDefaults.LoadingIndicator`, `MaterialShapes`, `RoundedPolygon.toShape()` and `toPath()`, `Morph.toPath()`, one `DropdownMenuItem` overload, the slider `Thumb`.

```kotlin
@Composable fun AppTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val ctx = LocalContext.current
    val scheme = when {
        Build.VERSION.SDK_INT >= 31 -> if (dark) dynamicDarkColorScheme(ctx) else dynamicLightColorScheme(ctx)
        dark -> darkColorScheme() else -> expressiveLightColorScheme()
    }
    MaterialExpressiveTheme(colorScheme = scheme, motionScheme = MotionScheme.expressive(), content = content)
}
```

Read springs with `MaterialTheme.motionScheme.defaultSpatialSpec<Float>()` and `fastEffectsSpec()`. `LocalMotionScheme` is deprecated in 1.5.0. `material3 1.6.0-alpha01` adds shared-axis navigation transitions, but it is alpha, so hand-roll the spec on 1.5.0.

Composer actions can be a `ButtonGroup` (`clickableItem`, `toggleableItem`, overflow to a menu). A thinking state is `ContainedLoadingIndicator()` with the opt-in. Navigation: `ShortNavigationBar` on phones, `WideNavigationRail` or `ModalWideNavigationRail(state = ...)` on tablets. Exact parameter lists of the button group, split button and floating toolbar helpers were not re-read.

### 4.3 Chat list performance

Guidance from the [Compose performance best practices](https://developer.android.com/develop/ui/compose/performance/bestpractices) and list docs:

```kotlin
LazyColumn(state = listState, reverseLayout = true) {          // index 0 is the newest, sticks to the bottom
  items(msgs.asReversed(), key = { it.id }, contentType = { it.role }) { m ->
    if (m.streaming) StreamingBubble(streamTail) else Bubble(m)   // only this item reads the tail
  }
}
@Composable fun StreamingBubble(tail: State<String>) { Text(text = tail.value) }
```

- Stable keys are required with `reverseLayout` and insertions, or scroll position jumps and items lose `remember` state. `contentType` lets the slot pool match user, assistant and tool bubbles.
- Keep tokens out of the list's `List<MsgUi>`. Accumulate in the ViewModel and publish to a `StateFlow<String>` at most once per frame (`sample(16.ms)` or `conflate()`). Re-emitting a whole new list per token rebuilds every item comparison.
- Use `derivedStateOf { listState.firstVisibleItemIndex > 0 }` for the jump-to-bottom button. Auto-follow only when the user is at the bottom: `if (!listState.canScrollBackward) listState.requestScrollToItem(0)`.
- Parse markdown off the main thread for finished messages and cache by id. Mark data classes `@Immutable` or rely on strong skipping.
- Add a baseline profile (`:baselineprofile`, `profileinstaller`) and measure with Macrobenchmark (10+ iterations). Always benchmark a release-like build, because debug Compose is several times slower. Keep R8 on for release.
- Markdown in the list: the mikepenz library has `rememberStreamingMarkdownState().append(chunk)` that re-parses only the unstable tail (present in the 0.46.0 sources). Wrap code fences in `horizontalScroll`. Whether its `-code` module re-parses per token was not verified, so throttle updates to about 30 Hz either way.

### 4.4 Edge to edge, IME, composer

- targetSdk 35+ enforces edge to edge. Still call `enableEdgeToEdge()` before `setContent`.
- Manifest `android:windowSoftInputMode="adjustResize"`. With edge to edge the window does not resize, Compose reads `WindowInsets.ime`. Do not use `adjustPan`.
- Apply `imePadding()` (or `windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars))`) once, on the composer's parent. It animates with the keyboard (API 30+, backported to 21). Do not double-pad.
- `Modifier.imeNestedScroll()` is still `@ExperimentalLayoutApi` in foundation-layout 1.13.1. It gives the finger-tracked keyboard dismiss on API 30+.
- Composer: `TextField(state = rememberTextFieldState(), lineLimits = TextFieldLineLimits.MultiLine(1, 6))`. material3 1.6.0-alpha01 deprecates the `value/onValueChange` overloads, so start on `TextFieldState`.

### 4.5 Predictive back, drawer, shared elements

- Manifest `android:enableOnBackInvokedCallback="true"` (default on for targetSdk 36).
- navigation3 `NavDisplay(backStack, onBack, entryDecorators, sceneStrategy, transitionSpec, popTransitionSpec, predictivePopTransitionSpec, entryProvider)`. Predictive back is built in. Per-screen overrides go through `metadata = NavDisplay.transitionSpec { ... }`.
- Custom sheets and panels: `PredictiveBackHandler(enabled) { progress: Flow<BackEventCompat> -> ... }` (activity-compose 1.13.0).
- Drawer: `ModalNavigationDrawer(drawerState, gesturesEnabled = true, drawerContent = { ModalDrawerSheet(drawerState = drawerState) { ... } })`. Passing `drawerState` to the sheet gives it predictive back. The edge swipe conflicts with system back on gesture nav, so also give a menu button and keep horizontal scrollers off the left edge.
- Shared elements: `SharedTransitionLayout { NavDisplay(..., sharedTransitionScope = this) }` with `Modifier.sharedElement(rememberSharedContentState(key), animatedVisibilityScope = LocalNavAnimatedContentScope.current)`. `SharedTransitionLayout`, `sharedElement` and `sharedBounds` have no experimental annotation in animation 1.13.1.

### 4.6 Haptics

Compose `HapticFeedbackType` (ui 1.13.1): `Confirm, ContextClick, GestureEnd, GestureThresholdActivate, KeyboardTap, LongPress, Reject, SegmentFrequentTick, SegmentTick, TextHandleMove, ToggleOn, ToggleOff, VirtualKey`. They map through `HapticFeedbackConstantsCompat`, so old APIs get a fallback.

```kotlin
val haptic = LocalHapticFeedback.current
haptic.performHapticFeedback(HapticFeedbackType.Confirm)                    // send succeeded
haptic.performHapticFeedback(HapticFeedbackType.Reject)                     // send failed
haptic.performHapticFeedback(HapticFeedbackType.GestureThresholdActivate)   // swipe-to-reply threshold
```

Do not tick per token. If streaming ticks are used, keep at least 50 to 80 ms between them, stop when the user scrolls away, and honour the system touch-feedback setting (the View path does, raw `Vibrator` does not). On devices without rich haptics `SEGMENT_FREQUENT_TICK` probably falls back to a weaker effect or nothing (inference).

### 4.7 Speech and voice

- Dictation: `SpeechRecognizer.createSpeechRecognizer(ctx)` or on-device `createOnDeviceSpeechRecognizer(ctx)` (API 31+, check `isOnDeviceRecognitionAvailable`). Use `EXTRA_PARTIAL_RESULTS = true`, `onPartialResults` to fill the composer and `onRmsChanged` for a level meter. Main thread only. Needs `RECORD_AUDIO`. On API 30+ declare the `android.speech.RecognitionService` `<queries>` entry.
- Voice chat with the backend: `AudioRecord(VOICE_COMMUNICATION, 16000/24000, MONO, PCM_16BIT)` for platform echo cancellation, `AudioManager.mode = MODE_IN_COMMUNICATION`, `setCommunicationDevice()` (API 31+), `AudioTrack` with `USAGE_VOICE_COMMUNICATION`. Background use needs a foreground service with `foregroundServiceType="microphone"` and `FOREGROUND_SERVICE_MICROPHONE`. For call-style UX use `androidx.core:core-telecom` 1.1.0.
- These snippets come from established APIs and were not re-read for Dec 2026 changes.

### 4.8 Networking and images

SSE with OkHttp 5.5.1 `EventSources.createFactory(client).newEventSource(req, listener)` wrapped in a `callbackFlow` with `awaitClose { es.cancel() }`. Set `readTimeout(0)` on the streaming client only. WebSocket is `client.newWebSocket(req, listener)` with `pingInterval(20.seconds)`. Use one shared `Json { ignoreUnknownKeys = true; explicitNulls = false }`. Coil 3 needs `coil-network-okhttp` explicitly. Share the `OkHttpClient` through `OkHttpNetworkFetcherFactory`.

### 4.9 Foldables and large screens

```kotlin
val info = currentWindowAdaptiveInfo(supportLargeAndXLargeWidth = true)
val wide = info.windowSizeClass.isWidthAtLeastBreakpoint(WindowSizeClass.WIDTH_DP_MEDIUM_LOWER_BOUND) // 600dp
val tabletop = info.windowPosture.isTabletop
```

- Lower level: `WindowInfoTracker.getOrCreate(ctx).windowLayoutInfo(activity)` gives `FoldingFeature` (`state`, `orientation`, `isSeparating`, `occlusionType`, `bounds`). Tabletop is `HALF_OPENED` with a horizontal hinge: messages above, composer below. Book is `HALF_OPENED` vertical: list-detail.
- navigation3 with `rememberListDetailSceneStrategy()` gives two panes at 600/840 dp and one pane with predictive back on phones, from one back stack.
- `android:resizeableActivity` is ignored on large screens from API 36, so test every screen resizable.

### 4.10 Where the usual advice fails here

- Everyone pins `compileSdk = 36` as the "current" SDK. Here Compose 1.12+, material3 1.5 and core 1.19 require 37.
- Everyone wraps Expressive in `@OptIn(ExperimentalMaterial3ExpressiveApi::class)` from 2025 samples. On 1.5.0 it is only needed for `LoadingIndicator` and `MaterialShapes` morphs.
- Everyone streams text by copying the message list per token. In Compose that re-diffs every item.

### 4.11 Android unknowns

- Versions and API presence come from metadata and sources, not a build. KGP 2.5.0 docs list AGP up to 9.4.1 as fully tested, so 9.5 likely works but is not guaranteed.
- No X discourse layer for Android APIs.

## 5. Libraries

Checked 2026-12-07. Stars, licence (GitHub SPDX) and last push from `gh api repos/OWNER/REPO`. SPM versions are the latest git tag or release. Maven versions come from `repo1.maven.org` `maven-metadata.xml`. Rule: GPL, AGPL and unlicensed code is study only, never copied.

### 5.1 Pick list

iOS (SwiftUI, Swift 6):

| Need | Dependency | Coordinates | Licence |
|---|---|---|---|
| Streaming markdown, code, math | [MarkdownView](https://github.com/LiYanan2004/MarkdownView) 3.0.0 (iOS 16+, `StreamingMarkdownReader` and `StreamingMarkdownSource`) | `.package(url: "https://github.com/LiYanan2004/MarkdownView", from: "3.0.0")` | MIT |
| SSE parsing | [EventSource](https://github.com/mattt/EventSource) 1.6.1 (Swift 6, iOS 15+) | `.package(url: "https://github.com/mattt/EventSource", from: "1.6.1")` | MIT |
| Image load and cache | [Nuke](https://github.com/kean/Nuke) 14.0.0 (+NukeUI `LazyImage`) | `.package(url: "https://github.com/kean/Nuke", from: "14.0.0")` | MIT |
| WebSocket | none (`URLSessionWebSocketTask`) | system | |
| Keychain | none, own 50-line `SecItem*` wrapper with `kSecAttrAccessibleAfterFirstUnlock` | system | |
| File preview | none (QuickLook, `.quickLookPreview`) | system | |
| Image zoom | none (UIScrollView-backed zoom view; study [LazyPager](https://github.com/gh123man/SwiftUI-LazyPager), MIT) | | |

Markdown fallback: [textual](https://github.com/gonzalezreal/textual) 0.5.0 (MIT, needs iOS 18+, pre-1.0, no explicit streaming API in its README).

Android (Compose):

| Need | Dependency | Coordinates | Licence |
|---|---|---|---|
| Markdown (M3), code, images | [multiplatform-markdown-renderer](https://github.com/mikepenz/multiplatform-markdown-renderer) | `com.mikepenz:multiplatform-markdown-renderer-m3:0.46.0`, `-code:0.46.0`, `-coil3:0.46.0` | Apache-2.0 |
| Images | [Coil 3](https://github.com/coil-kt/coil) | `io.coil-kt.coil3:coil-compose:3.6.3`, `coil-network-okhttp:3.6.3` | Apache-2.0 |
| Zoomable image viewer | [telephoto](https://github.com/saket/telephoto) | `me.saket.telephoto:zoomable-image-coil3:0.19.0` | Apache-2.0 |
| HTTP, SSE, WebSocket | [OkHttp](https://github.com/square/okhttp) (moved to lysine-dev/okhttp, Maven group unchanged) | `com.squareup.okhttp3:okhttp:5.5.1`, `okhttp-sse:5.5.1` | Apache-2.0 |
| Token storage | none (Android Keystore + DataStore) | | |

Patterns to copy from [Jetchat in compose-samples](https://github.com/android/compose-samples) (Apache-2.0).

### 5.2 Checked and not picked

| Repo | Licence | Verdict |
|---|---|---|
| [swift-markdown-ui](https://github.com/gonzalezreal/swift-markdown-ui) 2.4.1 | MIT | avoid: README says "MarkdownUI is in maintenance mode", points to Textual |
| [swift-markdown](https://github.com/swiftlang/swift-markdown) 0.9.0 | Apache-2.0 | only if we write our own renderer (parser, no UI) |
| [Splash](https://github.com/JohnSundell/Splash) | MIT | avoid: Swift-only grammar, dormant since 2024 |
| [HighlightSwift](https://github.com/appstefan/HighlightSwift) 1.2.0 | MIT | optional: highlight.js on JavaScriptCore, add only if the renderer's highlighting is weak |
| [exyte/Chat](https://github.com/exyte/Chat) 3.3.7 | MIT | study only: messenger-shaped; lift composer and scroll ideas. Its SPM tags are ahead of its GitHub Releases page (2.1.4) |
| [Kingfisher](https://github.com/onevcat/Kingfisher) 8.17.1 | MIT | alternative to Nuke, pick one |
| [Agrume](https://github.com/JanGorman/Agrume), [ImageViewer](https://github.com/Krisiacik/ImageViewer) | MIT | study / avoid (UIKit, ageing) |
| [swift-eventsource](https://github.com/launchdarkly/swift-eventsource) 3.4.0 | Apache-2.0 | avoid for chat: long-lived feed client, not request-scoped POST streams |
| [KeychainAccess](https://github.com/kishikawakatsumi/KeychainAccess), [keychain-swift](https://github.com/evgenyneu/keychain-swift) | MIT | avoid: dormant since 2024 |
| [MacPaw/OpenAI](https://github.com/MacPaw/OpenAI) 0.6.1 | MIT | study only: streaming and Codable patterns |
| [compose-richtext](https://github.com/halilozercan/compose-richtext) 1.0.0-alpha05 | Apache-2.0 | avoid: alpha |
| [compose-markdown](https://github.com/jeziellago/compose-markdown) 0.7.3 | MIT | avoid: wraps a Markwon `TextView` in `AndroidView` |
| [Markwon](https://github.com/noties/Markwon) 4.6.2 | Apache-2.0 | avoid: View-based, dormant |
| [Highlights](https://github.com/SnipMeDev/Highlights) 1.2.0 | Apache-2.0 | optional if the renderer's code module is not enough |

### 5.3 Prior art: permissive (study, patterns may be adapted)

- [android/compose-samples (Jetchat)](https://github.com/android/compose-samples), Apache-2.0: reverse `LazyColumn`, jump-to-bottom button, IME insets, composer.
- [gluonfield/enchanted](https://github.com/gluonfield/enchanted), Apache-2.0, SwiftUI Ollama client: streaming transcript, model picker.
- [skydoves/chatgpt-android](https://github.com/skydoves/chatgpt-android), Apache-2.0: thin and tied to the Stream Chat SDK.
- [pocketpal-ai](https://github.com/a-ghorbani/pocketpal-ai) (React Native, MIT), [LibreChat](https://github.com/LibreChat-AI/LibreChat) (web, MIT, conversation model and branching), [maid](https://github.com/Mobile-Artificial-Intelligence/maid) (Flutter, MIT), [bluesky social-app](https://github.com/bluesky-social/social-app) (React Native, MIT: list virtualisation, composer, optimistic send): UX only, not native.
- Dormant, avoid as a dependency: [OllamaKit](https://github.com/kevinhermawan/OllamaKit), [ChatGPTSwiftUI](https://github.com/alfianlosari/ChatGPTSwiftUI).

### 5.4 Study only (copyleft or no licence file): never copy code

- [chatbox](https://github.com/chatboxai/chatbox), GPL-3.0, Electron.
- [gpt_mobile](https://github.com/Taewan-P/gpt_mobile), GPL-3.0, Compose multi-provider streaming.
- [rikkahub](https://github.com/rikkahub/rikkahub), AGPL-3.0, the most polished open Compose LLM client seen.
- [conduit](https://github.com/cogwheel0/conduit), GPL-3.0, Flutter.
- [Signal-iOS](https://github.com/signalapp/Signal-iOS), AGPL-3.0: composer growth, keyboard tracking, attachment tray.
- [Telegram-iOS](https://github.com/TelegramMessenger/Telegram-iOS), GPL (no root LICENSE file): inverted list, interactive keyboard.
- [mastodon-ios](https://github.com/mastodon/mastodon-ios), GPL-3.0.
- [IceCubesApp](https://github.com/Dimillian/IceCubesApp), AGPL-3.0: best pure-SwiftUI long-list reference.
- Ivory (Tapbots) is closed and not available.

### 5.5 Library unknowns

- Streaming render performance of MarkdownView versus Textual on long answers is not benchmarked. Prototype both with a 5k-token stream before locking.
- The highlighter inside the mikepenz `-code` module, and whether it re-parses per token, was not verified.
- X and Nitter sentiment on these libraries was not searched. This section is registry and GitHub data only.

## 6. Plan

- Repos: `apps/ios-native` (XcodeGen project, SwiftUI app `DuskBot`, watch app `DuskWatch`, local package `DuskKit` with the data layer shared by phone and watch) and `apps/android-native` (Gradle, `:app` Compose UI, `:core` data). Bundle and application id stay `bot.dusk.mobile` so pushes through the relay and existing installs keep working; the owner confirms before any store release.
- Data layer first, from [protocol.md](protocol.md): pairing and redeem, bearer token in the Keychain or Keystore, route list (direct first, relay next), chat list with folders, paged history with digest rows hidden, idempotent send, one SSE stream for live replies and status steps, stop, models, uploads, settings, push register.
- iOS UI: real Liquid Glass only on the navigation layer (top bar, composer, jump-to-bottom, tab and toolbar items, sheets) through `glassEffect`, `GlassEffectContainer`, `.buttonStyle(.glass)` and system bars; content stays flat. Chat is `ScrollView` + `LazyVStack` pinned to the bottom with `defaultScrollAnchor`. Composer in `safeAreaBar` with interactive keyboard dismiss. Haptics only on commit moments.
- iPhone Duo: `ArrangementView` splits chat list and chat on the inner screen, single column on the outer screen, `ReservedRegion` keeps content off the fold, `onHingeChange` only for small touches, never for layout.
- Android UI: `MaterialExpressiveTheme` with the expressive motion scheme, edge to edge, predictive back, IME-aware composer, `LazyColumn` with stable keys and a frame-throttled streaming bubble, list-detail on large and foldable screens.
- Watch: voice first. Dictate with system dictation, send to the current bot, show the streamed reply; URL and token come from the phone over WatchConnectivity.
- Reuse: MarkdownView, EventSource and Nuke on iOS; mikepenz markdown, Coil 3, telephoto and OkHttp on Android. Copyleft apps are study only.
- Test: isolated fixture (`apps/native-test/fixture.mjs`) with seeded folders and chats and a scripted streamed reply; flows on the iOS Simulator (iPhone 17 Pro, iPhone Duo in each posture, Apple Watch) and an Android emulator; screenshots and recordings in `~/Desktop/dusk-review/2026-12-07-native-apps/`.

## 7. Sources

Apple
- https://developer.apple.com/videos/play/wwdc2025/219/
- https://developer.apple.com/videos/play/wwdc2025/323/
- https://developer.apple.com/videos/play/wwdc2025/277/
- https://developer.apple.com/videos/play/wwdc2026/269/
- https://developer.apple.com/videos/play/wwdc2026/321/
- https://developer.apple.com/videos/play/tech-talks/111461/
- https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views
- https://developer.apple.com/documentation/swiftui/view/glasseffect(_:in:)
- https://developer.apple.com/documentation/speech/speechanalyzer
- https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo
- https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo

Android and build tooling
- https://developer.android.com/jetpack/androidx/releases/compose-material3
- https://developer.android.com/develop/ui/compose/performance/bestpractices
- https://developer.android.com/build/releases/gradle-plugin
- https://developer.android.com/build/migrate-to-built-in-kotlin
- https://kotlinlang.org/docs/gradle-configure-project.html
- https://services.gradle.org/versions/all
- https://dl.google.com/android/maven2/androidx/compose/material3/material3/1.5.0/material3-1.5.0-sources.jar
- https://dl.google.com/android/maven2/androidx/compose/compose-bom/2026.12.00/compose-bom-2026.12.00.pom

Product pages and press
- https://help.openai.com/en/articles/20001723
- https://help.openai.com/en/articles/6825453-chatgpt-release-notes
- https://claude.com/changelog/claude-for-ios-design-refresh
- https://ithinkdiff.com/claude-mobile-app-redesign-tab-bar-code-sessions
- https://www.macrumors.com/2026/12/01/claude-app-apple-watch/
- https://www.igeeksblog.com/claude-apple-watch-app/
- https://techbytes.app/posts/anthropic-just-released-the-first-claude-app-for-apple-watch/
- https://apps.apple.com/us/app/grok/id6670324846
- https://apps.apple.com/au/app/grok/id6670324846

Libraries and prior art
- https://github.com/LiYanan2004/MarkdownView
- https://github.com/mattt/EventSource
- https://github.com/kean/Nuke
- https://github.com/gonzalezreal/textual
- https://github.com/gonzalezreal/swift-markdown-ui
- https://github.com/swiftlang/swift-markdown
- https://github.com/JohnSundell/Splash
- https://github.com/appstefan/HighlightSwift
- https://github.com/exyte/Chat
- https://github.com/onevcat/Kingfisher
- https://github.com/gh123man/SwiftUI-LazyPager
- https://github.com/JanGorman/Agrume
- https://github.com/Krisiacik/ImageViewer
- https://github.com/launchdarkly/swift-eventsource
- https://github.com/kishikawakatsumi/KeychainAccess
- https://github.com/evgenyneu/keychain-swift
- https://github.com/MacPaw/OpenAI
- https://github.com/mikepenz/multiplatform-markdown-renderer
- https://github.com/halilozercan/compose-richtext
- https://github.com/jeziellago/compose-markdown
- https://github.com/noties/Markwon
- https://github.com/SnipMeDev/Highlights
- https://github.com/coil-kt/coil
- https://github.com/saket/telephoto
- https://github.com/square/okhttp
- https://github.com/android/compose-samples
- https://github.com/gluonfield/enchanted
- https://github.com/a-ghorbani/pocketpal-ai
- https://github.com/LibreChat-AI/LibreChat
- https://github.com/chatboxai/chatbox
- https://github.com/skydoves/chatgpt-android
- https://github.com/Taewan-P/gpt_mobile
- https://github.com/rikkahub/rikkahub
- https://github.com/cogwheel0/conduit
- https://github.com/Mobile-Artificial-Intelligence/maid
- https://github.com/kevinhermawan/OllamaKit
- https://github.com/alfianlosari/ChatGPTSwiftUI
- https://github.com/bluesky-social/social-app
- https://github.com/signalapp/Signal-iOS
- https://github.com/TelegramMessenger/Telegram-iOS
- https://github.com/mastodon/mastodon-ios
- https://github.com/Dimillian/IceCubesApp

X posts
- ChatGPT: https://x.com/JustinBleuel/status/2123559280309629205, https://x.com/JustinBleuel/status/2123859747539649019, https://x.com/JustinBleuel/status/2129819359799345514, https://x.com/JustinBleuel/status/2125014076082512268, https://x.com/VickyEmersonUK/status/2129848001321742534, https://x.com/ZebGrayAI/status/2129911481114542259, https://x.com/gpt972394/status/2128632112853192975, https://x.com/mechintwerp/status/2123924152667287720, https://x.com/wiggycorp/status/2129848820582531172, https://x.com/kenanhsaleh/status/2129830640279548408, https://x.com/raffiki_art/status/2129833453629886913, https://x.com/morganlinton/status/2124356546838868372, https://x.com/wrenmist/status/2123642209040056825, https://x.com/teeknisyen/status/2128198904973799556, https://x.com/jpshrodinger/status/2129534315482464558, https://x.com/ianzelbo/status/2129869061232398354, https://x.com/signulll/status/2129917211204800666, https://x.com/charbs_io/status/2129886819957530821, https://x.com/ennyonx/status/2129858041541541896, https://x.com/swapstar/status/2129836411843207181, https://x.com/trssttn/status/2129919333094613384, https://x.com/capkeb/status/2128538287371354565, https://x.com/ChiaraCervetta/status/2128223942355648805, https://x.com/TaeyeonUchiha/status/2128168510266523806, https://x.com/noxrsoex/status/2123971897599861022, https://x.com/LortzRegan/status/2123887654760743174, https://x.com/mhmd52571/status/2128177247966072993, https://x.com/gladiadoresdel/status/2123656825081893163, https://x.com/WhosCinq/status/2128156991130607746, https://x.com/cupcake_trader/status/2128196611574841577, https://x.com/RubiksAIHub/status/2129326002421764145, https://x.com/tonyblu331/status/2127823118593069436, https://x.com/matt_gravagna/status/2123996296516448472, https://x.com/yeeekz/status/2128395025591480799, https://x.com/mariusfanu/status/2123940309432434800, https://x.com/Treerjover/status/2129917323431854555, https://x.com/selzer25/status/2119508020245786744, https://x.com/HvnnaLtpSyndrom/status/2128872279299768456, https://x.com/thegenioo/status/2085783863004127425
- Claude: https://x.com/daniel__designs/status/2123860186951516287, https://x.com/daniel__designs/status/2123882369170149420, https://x.com/daniel__designs/status/2123891771746975843, https://x.com/joshpuckett/status/2123877526401618023, https://x.com/happygoldnbeetl/status/2123873237658669321, https://x.com/ruben_kostard/status/2121132816012640441, https://x.com/TheUnrealRagnar/status/2123484441595253244, https://x.com/nawazish_khan1/status/2125975766626390451, https://x.com/masterhooks_/status/2129938982708355455, https://x.com/RobertJBye/status/2129940814272831586, https://x.com/RobertJBye/status/2124109027579965602, https://x.com/filipvabrousek/status/2124105614880301549, https://x.com/psantloki/status/2123879658571657226, https://x.com/davidnyuwin/status/2124351459949175018, https://x.com/Shoehorner/status/2124185981003891052, https://x.com/Akeel1994/status/2123885320873910440, https://x.com/tiagozip_/status/2124092428437352822, https://x.com/codeandchaosai/status/2123870602448494830, https://x.com/Darkolorin/status/2124492874767053041
- Grok: https://x.com/gauravnvarma/status/2129809879649116585, https://x.com/smeshtheraid/status/2129842649398165741, https://x.com/mikepat711/status/2121804367179182470, https://x.com/grok/status/2129523860156342339, https://x.com/AnotherHomoCon/status/2115023288967594211
- Cross-app: https://x.com/tobiadonadon_/status/2126805742560657511, https://x.com/ericbuildsio/status/2121012103930880493, https://x.com/Voxyz_ai/status/2116938319518998672
