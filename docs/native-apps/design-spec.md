# dusk bot phone app: design and interaction spec for the native rebuilds

The source of truth for the SwiftUI (iOS) and Compose (Android) rebuilds of the phone app. It describes the Capacitor web UI as it ships today on `feat/native-apps` (branched from `dev`, 2026-12-07). Every value carries `file:line`, so you can re-read it when the web app changes. Paths are repo-relative. `en:N` means line N of `src/locales/en.json`.

How to read this:
- **The web app is the reference, not the target.** Where the web app fakes a native behaviour (CSS glass, a spring played as keyframes, a hand-drawn switch), the native rebuild uses the real platform part and keeps the numbers below as the feel to match. Section 4 lists the decisions that need the owner.
- **Owner rules win over code.** The owner's picks are in `~/.claude/projects/-Users-siddharth/memory/dusk-ui-rules.md`. Briefly:
  - the name is "dusk bot", lowercase
  - borderless tonal UI; Sentence case everywhere in the app
  - chat only: no tool chips or "Worked for" receipts
  - the mascot shows in the chat working line, never in home rows
  - errors are a title, one plain sentence and a fix button
- **Provenance.** I read the token, glass, motion, haptics, text-size and send-entrance values directly. Copy and per-screen layout were pulled by three parallel read-only passes, and I spot-checked about 15 of their numbers against source (all matched, with one correction to the haptic mapping, which is folded into §3.4). A line marked *(inf.)* is an inference, not a literal value.

---

## 0. Things that differ from the brief

1. **"Connect your AI grid" is not on the phone.** It is the desktop's first-run step (`src/components/onboarding/AiStep.tsx`; copy keys `funnel.ai.*`, en:3372-3434, 10041-10042). On the phone, the step after sign-in is the cloud and computer picker (§2.4). If the native apps should gain an AI grid, that is new UI and needs the owner's OK (see `dusk-onboarding-order` memory).
2. **There is no in-app notifications prompt.** The OS permission dialog fires as soon as a link succeeds (`src/mobile/connection/ConnectionGate.tsx:312-313`), with no screen of our own before it. In-app notification copy lives in Settings (§2.15) and the Notifications sheet (§2.16).
3. **The send animation runs for 280ms, not 200ms.** The owner's pick is "0.9 to 1, rise 16px, 200ms" (`src/components/bubble-entrance.ts:4-8`). The global motion speed B multiplies every duration by 1.4 and swaps the ease, so it ships as **280ms `cubic-bezier(0.25, 0.85, 0.3, 1)`** (`src/hooks/use-arrival-flow.ts:34`, `src/lib/motion-speed.ts:17-21`). Rebuild what ships: 280ms on the B curve.
4. **The composer never shows Stop.** This is the owner's rule (`src/components/Composer.tsx:606-609`, behind the `composerStopEnabled` flag). Stop exists in native glass as a button kind (`stop.fill`), but it is off.
5. **Glass is wider than "composer and top bar only".** The memory rule limits liquid glass on the phone to the composer and the chat top bar. Today's code also draws glass on these:
   - native: the home bar's Search and New bot, the image viewer, the takeover buttons, the floating status pills, and the swipe-reply and pull-refresh orbs
   - CSS on iOS: segmented controls, switches, toasts and fit sheets

   See §4.

---

## 1. Tokens

### 1.1 Colour

The phone runs two skins only: `grok` (light) and `grok-dark` (dark) (`src/lib/skins.ts:62`, `src/mobile/boot.tsx:31`). Values are in `src/styles.css:911-972` (light) and `987-1050` (dark). Alpha inks are given as 8-digit hex; keep them translucent natively, since they sit over tinted surfaces.

| Token | Light | Dark | Use |
|---|---|---|---|
| app | `#fdfdfd` (914) | `#121212` (990) | page ground |
| panel | `#f7f7f7` | `#0e0e0e` | desktop sidebar (not used on phone) |
| card | `#efefef` | `#1f1f1f` | resolved bot bubble ground |
| composer | `#ffffff` (935) | `#1f1f1f` (994) | composer, floating discs |
| composer-ring | `#1c1c1c1f` | `#f5f5f51a` | |
| menu | `#ffffff` | **`#2a2a2d` on phone** (`mobile.css:47`, overrides `#1f1f1f`) | menus, grouped rows |
| menu-hover / menu-active | `#1c1c1c0f` / `#1c1c1c14` | `#f5f5f50f` / `#f5f5f514` | |
| ink | `#1c1c1c` | `#f5f5f5` | primary text, primary button fill |
| ink-secondary | `#1c1c1cad` (α .68) | `#f5f5f5a8` (α .66) | |
| ink-tertiary | `#1c1c1ca6` (α .65) | `#f5f5f58a` (α .54) | |
| hairline | `#1c1c1c3d` | `#f5f5f538` | |
| edge | `#1c1c1c14` | `#f5f5f50f` | |
| accent | `#126fd4` | `#116dd2` | selected check, links. Never a fill colour |
| accent-text | `#0b69cc` | `#4d9bff` | |
| unread | `#0b6dd3` | (unset) | |
| focus | `#7f7f7f` | `#727272` | 2px ring, offset 2 |
| bubble-user (colouring off) | `#1c1c1c` / ink `#fcfcfc` | `#3b3b3b` / ink `#f5f5f5` | |
| success | `#007a44` | `#00ba69` | |
| danger | `#cd2834` | `#ff6463` | |
| danger-ink | `#ffffff` | `#1e0b0e` | text on a danger fill |
| warning | `#9c5b00` | `#e28600` | |

**Derived surfaces** (computed from `color-mix`, rounded):

| Surface | Mix | Light | Dark |
|---|---|---|---|
| bot bubble | ink 6% over app (dark 4%) (`chat.css:81-92`) | `#efefef` | `#1b1b1b` |
| notice card | ink 6% over app (`styles.css:2019`) | `#efefef` | `#202020` |
| sheet page | ink 5% over app (`sheets.css:64`) | `#f2f2f2` | `#1d1d1d` |

The bot bubble also carries a top gloss: `linear-gradient(rgb(255 255 255/.16), transparent)` in light, .03 in dark. The user bubble's gloss is .06 light, .01 dark (`chat.css:107-115,124-133`).

**iOS grouped surfaces** (`sheets.css:261-277`):

| Part | Light | Dark |
|---|---|---|
| page | `#f2f2f7` | `#1c1c1e` |
| card | `#ffffff` | `#2c2c2e` |
| separator | `rgb(60 60 67/.12)` | `rgb(84 84 88/.45)` |
| chevron | `rgb(60 60 67/.30)` | `rgb(235 235 245/.30)` |
| row pressed | `#e5e5ea` | `#3a3a3c` |
| online dot | `#34c759` | `#30d158` |

On iOS these are the system colours: use `.systemGroupedBackground`, `.secondarySystemGroupedBackground`, `.separator` and so on directly.

**Identity colours.** A bot's colour drives its avatar, its send button and, by default, the user's own bubble (`src/lib/user-bubble-preference.ts:6,21`). The per-colour fills below come from `grokFill()` in `src/lib/user-bubble-tone.ts:67`, which deepens each mascot colour until white (or `#f5f5f5` in dark) clears 3:1. I computed them with `npx tsx`:

| colour | light bubble / hover | dark bubble / hover |
|---|---|---|
| green | `#10a760` / `#009654` | `#03a35d` / `#2ab36c` |
| blue | `#286ef9` / `#175de7` | `#286ef9` / `#4181ff` |
| red | `#ef3a3f` / `#dd2330` | `#ef3a3f` / `#ff5151` |
| orange | `#eb7300` / `#d56700` | `#e06e00` / `#f17e24` |
| purple | `#894ef0` / `#7b3cdf` | `#894ef0` / `#9761ff` |
| cyan | `#009de7` / `#008dd0` | `#0096dd` / `#28a6ee` |
| pink | `#f12b93` / `#df0684` | `#f12b93` / `#ff4aa2` |
| yellow | `#c08c00` / `#ad7e00` | `#b78500` / `#c79424` |
| teal | `#00a97b` / `#00986e` | `#00a175` / `#29b184` |
| coral | `#f75e51` / `#e54d42` | `#f35b4e` / `#ff7263` |
| brown | `#a8672f` / `#98581e` | `#a8672f` / `#b8763f` |
| silver, chrome | `#1c1c1c` / `#363636`, ink white | bubble `#3b3b3b`; **button `#f5f5f5` with ink `#121212`** |

- Text on a chromatic fill is `#ffffff` (light) or `#f5f5f5` (dark).
- The send button uses the same fill as the bubble (`--grok-cta-fill`).
- Mascot ink colours, used for the mascot itself (`src/lib/mascot.ts:21-35`, `shared/pixel-bodies.ts:5-8`): blue `#286ef9`, sky `#04a2ed`, emerald `#10a760`, tangerine `#fb7c01`, violet `#894ef0`, pink `#f12b93`, coral `#f75e51`, sun `#e5a915`, mint `#26cb96`, red `#ef3a3f`, brown `#a8672f`, silver `#a3aab3`, chrome `#b3bac4`.
- The brand mascot `kit` is white `#ffffff` with eyes `#212121` (`shared/pixel-bodies.ts:104-106`).
- Text-colour identity tokens (`--identity-*`, `styles.css:964-976` light, `1036-1048` dark), for example green `#0d864d` / `#10a760` and orange `#b95b01` / `#fb7c01`.

**Shadows** (the house rule is borderless and tonal, so these are the only ones):

| Name | Value | Source |
|---|---|---|
| float (discs, pills, cards over content) | light `0 4px 14px -2px rgb(28 28 28/.10), 0 1px 3px rgb(28 28 28/.06)`; dark `0 4px 14px -2px rgb(0 0 0/.5)` | `mobile.css:38-44` |
| page under a pushed page | `-12px 0 32px rgb(10 10 12/.10)` | `mobile.css:52` |
| lifted held item | `0 14px 40px -10px rgb(10 10 12/.30)` | `ContextMenu.tsx:247-263` |
| context menu panel | `0 12px 40px -8px rgb(10 10 12/.30)` | `ContextMenu.tsx:292-302` |
| message actions pill | `0 6px 18px -4px rgb(28 28 28/.16), 0 1px 3px rgb(28 28 28/.08)` | `mobile.css:163-204` |

### 1.2 Type

- **Face:** Geist Variable, falling back to `-apple-system` / system-ui. Mono is Geist Mono Variable, falling back to SF Mono (`styles.css:951-953`). Both come from `@fontsource-variable/geist` and `geist-mono` (`package.json:116-117`).
- **Native decision:** bundle Geist (OFL) in both apps so the brand reads the same everywhere. Do not switch to SF Pro or Roboto silently. If the owner prefers system faces, that is his call.
- **Weights in use:** 400, 450 (sample bubble only), 500 (medium), 600 (semibold). Bold in markdown is 600. Nothing is heavier.

| Role | Size / line height | Weight | Tracking | Source |
|---|---|---|---|---|
| Onboarding headline | 26 / 1.15 | 600 | tight (-0.025em) | `onboarding/parts.tsx:16` |
| Success name | 30 / 1.15 | 600 | tight | `onboarding/Success.tsx:74-80` |
| Onboarding body | 16 / 1.5, secondary, max width 310 | 400 | | `parts.tsx:17` |
| Primary / tonal button label | 17 | 600 | | `parts.tsx:10-12` |
| Quiet button | 15 | 600, secondary | | `parts.tsx:14` |
| Field text | 17 | 400 | | `parts.tsx:15` |
| Chat bubble (user and bot) | **17 / 24** | 400 | 0.01em | `mobile.css:536-548`, `chat.css` |
| Markdown h1 / h2 / h3+ | 22/28 / 17/24 / 15/22 | 600 | -0.012 / -0.008em | `chat.css:147-174` |
| Inline code | mono .93em | | | `chat.css:193-207` |
| Code block (with language) | mono 12/18 | | | `chat.css:209-232` |
| Working line label | 17 (phone) | 400, shimmer | | `mobile.css:549` |
| Chat title pill | 17 | 500 | | `ChatScreen.tsx:115` |
| Sheet title | 17 | 600 | | `Sheet.tsx:134-143` |
| Home row name | 17 / 22 | 400, 600 when unread | | `HomeScreen.tsx:464-489` |
| Home row preview | 15 / 20, secondary (ink when unread) | 400 | | same |
| Home row time | 13 / 22, tabular, tertiary | 400 (600 ink when unread) | | same |
| Section heading (home) | 15, secondary | 400 | | `HomeScreen.tsx:265-310` |
| Settings row label (web) | 16 | 500 | | `SettingsRow.tsx:19-42` |
| Settings row label (iOS) | 17 / 22 | 400 | -0.024em | `sheets.css:441-478` |
| Settings section title (iOS) | 13 / 18, ink 56% | 600 | | same |
| Row detail / hint | 13 / 18, secondary | 400 | | `SettingsRow.tsx` |
| Pills and notices | 13 | 500 | | `ConnectionProblem.tsx:132-136` |
| Message timestamp | 13 / 16, tertiary | | | `mobile.css:565-578` |
| Error line | 15 / 1.45, danger | 400 | | `parts.tsx:61-68` |

**Text size: the iPhone fix (shipped 2026-12-01 and 12-06).** iOS Larger Text does not reach a web view, so the app measures `-apple-system-body` and zooms the page (`src/mobile/text-scale.ts:56-102`).

| Setting | Scale |
|---|---|
| "Same as this phone" | system body size ÷ 17, clamped 0.9 to 1.35, measured again 600ms after each resume |
| Small | .88 |
| Default | 1 |
| Large | 1.12 |
| Larger | 1.25 |

- Android is left alone, because its WebView scales text itself.
- The bug: the probe used to inherit the page's own zoom, so each resume multiplied it up to the 1.35 cap. It is now measured against a 100px reference under the same zoom (commits `46e19c3915`, `d836d5d3c6`).
- **Native rebuild:** use Dynamic Type (SwiftUI `.dynamicTypeSize(...DynamicTypeSize.accessibility1)` or a custom scaled font) and Compose `sp`. Keep the in-app override with the same five choices and factors, and clamp to the same 0.9 to 1.35 range. Bars and chrome do not scale; rows grow with their text (`text-scale.ts:5`).
- Store the choice in `dusk.mobile.textSize`.

### 1.3 Radii

| Thing | Radius |
|---|---|
| Buttons, pills, round buttons, composer | full (capsule) |
| Composer pill | 24 (48 high) |
| Chat bubble (phone) | **20, all corners, no tail** (`mobile.css:536-548`) |
| Long-message mask, sample bubble | 19 |
| Home row press area, lifted item | 18 |
| Pinned tile | 20 |
| Onboarding list rows, unreachable box | 18 |
| Field | 16 |
| Grouped card | 16 web, **26 iOS glass** (`sheets.css:441-478`) |
| Context menu, place menu | 16 |
| Notice / error card | 14 |
| Code block | 14 with a language, 8 without |
| Attachment tile | 10 web (12 native glass) |
| Connector logo tile | 11 |
| Sheet top corners | 28 |
| Page behind a full sheet | 14 (scaled) |
| Scanner viewfinder | 44 |

### 1.4 Spacing and sizes

- **Touch targets:** 44 minimum everywhere. The shell enforces it on shared controls (`mobile.css:121-125`). Composer discs are drawn at 32 with a 44 hit area (`::before` inset -6).
- **Round button:** 44×44 (`RoundButton.tsx:19-38`).
- **Primary / tonal button:** 52 tall, full width, in a `px-6` action stack with `gap-2` (`parts.tsx:10-12,40`).
- **Transcript:**
  - 16 side inset
  - 16 between message groups; 4 inside a group (`-mt-3` on a 16 gap)
  - last bubble 64 above the composer
  - bubble padding 8 / 14 (bot 16 inline)
  - bubble max width = column - 44 (`ChatView.tsx:1365-1378`, `chat-bubble.ts:54-55`, `mobile.css:206-208`)
- **Home row:** min height 80, padding 12, gap 14, avatar 48. Pinned tile avatar 76, tile width 84 in a 3-column grid. Section side padding 20 (`HomeScreen.tsx:265-489`).
- **Grouped list (iOS):**
  - sections 24 apart; rows 52 minimum
  - 0.5px separators inset 16 (48 with an icon, 68 with a 40px tile)
  - section title padding `0 16 8` (`sheets.css:441-478`)
- **Separators:** iOS is 0.5px system separator. Web grouped cards use a 2px gap between `--color-menu` rows instead of lines (`SettingsRow.tsx:8-17`). Menus use a hairline `h-px` at ink 8% (`SettingsSheet.tsx:778-908`). Never a border on a card.
- **Safe areas:** every layer pads itself. Composer margin is 30 from the screen edge at rest and 6 with the keyboard up (`mobile.css:333-347`).

---

## 2. Screens

Flow: `boot.tsx:76-89` → `AccountGate` → `ConnectionGate` → `MobileApp` (NavStack: Home ⇄ Chat) (`MobileApp.tsx:340-381`).

The ConnectionGate states (`ConnectionGate.tsx:335-361`):

| State | Shows |
|---|---|
| loading | MascotLoader |
| offline | Unreachable or PausedPlace |
| pair | Onboarding |
| ready | MobileApp, with optional overlays: onboarding, SignInOffer, Success |

- The splash hides after the first paint, or after 3s at most (`apps/mobile/src/splash.ts:4,12`).
- The AI consent sheet opens on first run once the bots have loaded (`consent/AiConsent.tsx:50-55`).

### 2.0 Shared parts

**Screen layout** (`onboarding/parts.tsx:32-43`):
- Top bar: height safeTop + 60, holding only back or close. Under a native bar it collapses to safeTop + 6.
- Middle: centred column, `px-7`.
- Art slot: `mb-7`.
- Actions: pinned to the bottom, `px-6 gap-2`, bottom padding `max(keyboard, safeBottom) + 16`. The buttons rise with the keyboard.

**Buttons:**

| Kind | Height | Fill | Label | Disabled |
|---|---|---|---|---|
| PRIMARY | 52 capsule | ink | 17 semibold, app colour | ink 8% fill, tertiary text |
| TONAL | 52 capsule | ink 5% | 17 semibold, ink | |
| QUIET | 44 | none | 15 semibold, secondary | |

- Only one PRIMARY per screen. There is no gradient and no shadow (the borderless tonal house style beats the generic made finish).
- **FIELD:** 52 tall, radius 16, ink 5% fill, padding 16, 17pt. Focus raises the fill to ink 8%; invalid uses danger 8%. There is no border and no ring.
- **ErrorLine:** `CircleAlert` 18 plus 15/1.45 danger text, left-aligned, role alert, with an optional action underneath (`parts.tsx:61-68`).
- **EmptyState** (`Illustration.tsx:44-79`):
  - max width 300; art (88 pixel art or 64 mascot)
  - title 18/24 semibold
  - body 15/22 secondary
  - ink capsule button, minimum height 44, `px-6`
  - enters from y 8 on the settle spring
- **WorkingDots:** three 4px dots, gap 4, `steps(2)` pulse 1.6s, staggered 0/200/400ms (`src/components/WorkingIndicator.tsx:7-19`). Used inside any busy button.
- **Error rule** (dusk-no-errors): every failure the user sees is a title, one plain sentence and one fix button. The raw cause goes to logs only. All the copy below already follows it.

### 2.1 Welcome / Get started (`onboarding/Onboarding.tsx:415-429`)

Top to bottom:
1. Close button, only when opened from inside the app.
2. Art: `MascotTrio` at scale 1.4 (§5).
3. Revoked error, only when the link was revoked: "This phone was unlinked. Link it again to continue."
4. Headline: "Your bots, on your phone". From inside the app: "Link another computer".
5. Body: "In dusk bot on your computer, go to Settings › Phone and scan the QR. On dusk cloud? Log in instead."
6. Camera denied (only after a refusal): bold title "The camera is off", body "Turn the camera on in settings, or type the code.", underlined link "Open settings".
7. Footer, 14/20 secondary: "Need dusk bot on your computer?" followed by a bold underlined link "Get it at dusk.bot" (opens `https://dusk.bot/download`).

Actions:

| Button | Style | Does |
|---|---|---|
| "Scan a QR code" (QR icon 20) | PRIMARY | runs `openScanner` (below) |
| "Log in to dusk cloud" (UserRound 20) | TONAL | goes to sign-in, or the picker if already signed in |
| "Enter a code" (Keyboard 18) | QUIET | goes to the code step |

`openScanner` (`Onboarding.tsx:338-351`):
- If the camera permission is "prompt", it asks the OS.
- If granted, it waits 450ms, then opens the scanner.
- If denied, it plays the error haptic and shows the camera-denied line.
- With no camera, it goes to the code step.

The status bar is light on the scan step and in dark mode, dark otherwise.

### 2.2 Sign in (`account/MobileSignIn.tsx`)

**Phase A: email**
- Art: key, 60.
- Headline: "Log in to dusk bot".
- Body:
  - store build: "Log in to open your dusk cloud. Your own computer doesn't need an account."
  - otherwise: "Your account finds your dusk cloud and keeps this phone linked."
- Provider buttons (TONAL, mark first): "Continue with Apple", "Continue with Google".
  - On iOS, Apple comes first. If Apple is unavailable, iOS shows no providers at all (App Store 4.8; `AccountGate.tsx:72-75`).
  - On iPhone, Apple sign-in uses the system sheet.
- Divider: a rule at ink 8%, then "Or", then another rule.
- Field label "Email", placeholder "name@example.com".
- PRIMARY "Send code". Disabled when empty or busy.
- Legal line, 13/20: "By continuing you agree to the [Terms of use] and the [Privacy policy]".

**Phase B: code**
- Art: mailbox, 60.
- Headline: "Check your email".
- Body: "We sent an 8-digit code to {email}."
- Field label "Code". Digits only, 8 long, `one-time-code` autofill. Mono 21, tracking .16em, centred. Placeholder `00000000`.
- It submits automatically on the 8th digit.
- PRIMARY "Sign in". QUIET side by side: "Change email", "Resend code".
- Haptics: success on sign-in, error on a failure.

**Errors:**

| Case | Text |
|---|---|
| invalid email | "Enter an email address like name@example.com." |
| rate limited | "Too many codes were asked for just now. Wait a minute, then try again." |
| wrong code | "That code isn't right. {count} tries left." / "...1 try left." |
| expired | "That code can't be used any more. Send a new one." |
| signup closed | "New cloud accounts aren't available yet." |
| device limit | "This account has too many computers signed in. Sign one out on your plan page, then try again." |
| sso | "Your organization uses single sign-on." |
| two-factor | "This account uses two-step verification, so it signs in through your browser." |
| browser | "dusk cloud signs this app in through your browser." |
| storage | "This computer can't save your sign-in right now. Restart the app and try again." |
| failed | "Couldn't reach dusk cloud. Check your connection and try again." |

Source: `src/components/cloud-buy/SignInScreen.tsx:14-28`.

OAuth errors (`AccountGate.tsx:91-96`):
- "Sign-in was canceled. Try again when you are ready."
- "Browser sign-in failed. Please try again."
- "This sign-in expired. Please start again."
- "This sign-in provider is unavailable. Try another way."
- "This identity belongs to another account. Try another way."

Apple errors (`AccountGate.tsx:79-84`):
- "Sign in with Apple isn't available right now. Use your email instead."
- "New accounts aren't open yet."
- "That Apple ID is linked to another account. Use your email instead."
- "Too many tries just now. Wait a minute, then try again."
- "Couldn't reach dusk bot. Check your connection and try again."
- "Sign in with Apple didn't finish. Try again, or use your email."

### 2.3 Connect your AI (desktop only)

This step is not on the phone (see §0.1). If it is ever added to the phone, rebuild it from `src/components/onboarding/AiStep.tsx` with the `funnel.ai.*` copy:
- title "Connect your AI"
- sub "Tap one you already use and sign in on its own site. Your password stays with them."
- found: "Found on this computer and connected: {ais}. Add another if you like."
- buttons "Start with the free model", "Set up later"

Do not build it without the owner's OK.

### 2.4 Cloud / computer picker (`Onboarding.tsx:439-456`, `account/CloudPicker.tsx`)

This is the phone's step after sign-in.

**Art:** signpost 84 when the account is empty, otherwise the blue mascot at 64.

**Headline and body:**

| Case | Headline | Body |
|---|---|---|
| Empty, store build | "Nothing here yet" | "Nothing on this account yet. Link your computer with its QR or code." |
| Empty, other build | "No cloud yet" | "No dusk cloud on this account yet. Link your computer with its QR or code." |
| Has computers | "Pick where to work" | "Signed in as {email}. Tap one to open it here." |
| Clouds only | "Pick a cloud" | "Signed in as {email}. Tap a cloud to open it here." |

**List:**
- Section title: "Your clouds and computers" (or "Your clouds"), 15 semibold secondary.
- Row: 64 minimum height, radius 18, ink 5% fill, `px-4 py-3`, gap 3, 8 between rows.
  - icon 22: Cloud or Laptop
  - name 17 semibold
  - status 14 secondary: "Ready" / "Setting up" / "Not running" for clouds; "Online" / "Asleep" / "Not connected" for computers
  - while connecting: "Connecting…"; already added: "Already on this phone"
  - trailing ChevronRight 18 tertiary, or a 24 loading mascot while connecting
  - accessibility label "Connect to {name}"
- Order: own clouds, then team clouds, then computers.
- Loading: a 64 row reading "Looking for your clouds…" with a 24 loading mascot.
- Load error: "Couldn't load your clouds." with "Try again" (RotateCw 15).

**Row errors:**
- "{name} is still starting up. Try again in a minute."
- "Couldn't connect to {name}."
- "Too many tries for {name}. Wait a minute, then try again."
- "Sign in again to see your clouds."
- "{name} isn't running right now."

**Auto-pick:** if the phone has nothing linked and the account has exactly one ready cloud, it pairs without a tap.

**Actions:**
- Empty account: TONAL "Scan a QR code", TONAL "Enter a code".
- Otherwise: QUIET "Link a computer instead".
- Then QUIET "Add another account", and QUIET "Sign out" (signed in, first run only).

**Related steps:**
- **Place pick after a signed-in QR:** "Pick where to work" / "Your phone has {name} and every place on your account. Pick the one to open now. You can switch places any time." The first row is the just-linked Laptop, "Online".
- **Switch account:** key 84, "Log in as {email}?" / "{current} stays signed in on this phone too, with its dusk clouds. Switch between accounts in settings." Buttons PRIMARY "Switch account", QUIET "Cancel".

### 2.5 Pairing

**Confirm** (from a deep link, `Onboarding.tsx:502-513`):
- Art: computer, 84.
- Headline: "Link this phone to {name}?". `{name}` falls back to "Your computer".
- Body: "This phone sees the same bots and chats."
- Buttons: PRIMARY "Link", QUIET "Cancel".

**Scanner** (`onboarding/Scanner.tsx`):
- **iOS:** the system VisionKit scanner, given these strings:
  - title "Scan the code on your computer"
  - hint "On your computer, open Settings › Phone and choose Scan a QR code."
  - "Close", "Flashlight"
  - actions "Enter a code" and "Paste a link"
  - busy "Linking"
- **Drawn version** (Android, web):
  - Top: a 44 close and a torch toggle, each `white/14%` with a backdrop blur, white glyph. The torch plays the pick haptic.
  - Viewfinder: square = clamp(width - 56, 240…360), centred 44% down. Outside it the screen is dimmed with `rgb(6 8 14/.64)`; radius 44.
  - Corners: four 64pt, 3.5px white, radius 44. When a code is seen they spring (lively) to scale .94 and colour `#7ce3b0`.
  - Scan bar: 64 tall, gradient to `white/.55`, moving 2.2s `cubic-bezier(.45,0,.55,1)` alternating.
  - The blue `kit` mascot (64) peeks over the top edge at -62%, looking down: curious, then happy when a code is seen, then working.
  - No camera: "No camera here. Enter the code or paste the link instead."
  - Busy: a `rgb(10 12 20/.55)` veil with WorkingDots and "Linking".
  - Bottom block: title 19 semibold white, hint 15/24 at white 65%, then two capsules "Enter a code" and "Paste a link" (44 tall, white 14%). It enters from y 8 over .22s with a .08s delay.
  - Haptic: medium (`hold`) when a code is read.

**Code / paste** (`Onboarding.tsx:515-560`):
- Art: computer, 76. Hidden while the keyboard is up.
- Headline: "Enter the code" / "Paste the link".
- Body: "In dusk bot, go to Settings › Phone and enter the code it shows." / "Copy the phone link from dusk bot and paste it here."
- Labels: "Pairing code" / "Phone link".
- **Code field:**
  - mono 19, tracking .1em, placeholder `XXXX-XXXX-XXXX`, uppercase letters and digits
  - a dash is added with the first character of the next group; backspace over a dash removes the character before it
  - submits automatically at 12 characters; also accepts an 8-letter dusk cloud code (`code-field.ts`)
- **Paste field:** placeholder `duskbot://pair?...`. Beside it, a 52 square paste button (radius 16, ink 6%) labelled "Paste from clipboard".
- Bottom button:
  - after a failed scan with an empty field: PRIMARY "Scan again"
  - otherwise: PRIMARY "Link" ("Try again" after a failure)
  - plus QUIET "Paste a link instead"

**Failure line:** a bold title plus a secondary body. `sign-in` and `unknown` add the link "Log in instead". Every failure plays the error haptic.

| Code | Title | Body |
|---|---|---|
| expired | "That code expired" | "Codes last ten minutes. On your computer, open Settings › Phone and choose New code, then try again." |
| unknown | "We couldn't find that code" | "Check the code and try again. Only a code from Settings › Phone on your computer works here, and it lasts ten minutes." |
| store-qr | "That's the App Store code" | "You already have the app. On your computer, choose Scan a QR code in Settings › Phone and scan the code it shows." |
| used | "That code was already used" | "Each code links one phone. Make a new one on your computer." |
| sign-in | "This is a dusk cloud" | "A phone opens a dusk cloud by logging in with your account. No code needed." |
| limited | "Too many tries" | "Wait a minute, then try again." |
| unreachable | "Can't reach your computer" | "Couldn't reach {name}. Check that it's on and online, then try again." |
| network | "Not on the same network" | "Your phone couldn't reach {name} directly. Join the same Wi-Fi as your computer and try again." |
| mismatch | "That code is for another computer" | "Make a new code on the computer you want to link." |
| refused | "The link was refused" | "{name} turned down this phone. Make a new code and try again." |
| relay-unavailable | "The link service didn't answer" | "Couldn't reach {name} through the link service. Try again in a moment." |
| invalid | "That isn't a phone code" | "Scan the QR code in settings, phone on your computer, or check the code and try again." |
| unsupported | "This phone can't link securely" | "It's missing the encryption the link needs. Update the system, or link from another phone." |
| account-offline | "Can't reach dusk cloud" | "Check that your phone is online, then try again." |

**Success** (`onboarding/Success.tsx`):
- Up to 8 bots (72, happy) fly into an ellipse:
  - rx = min(width × .36, 150), ry = .9 × rx, centre 44% down
  - each starts off-screen with ×3 rotation and scale .7
  - spring k260 c22, staggered 60ms
  - then each floats ±4–5px over 5–7s
- Centre text scales from .94 on the modal spring after .28s:
  - "Linked to" (15 medium, secondary)
  - `{name}` (30 semibold)
  - "{count} bots ready" (16, secondary)
- The success haptic fires 380ms after the bots load.
- Shows for at least 1.9s and at most 3.2s, over Home already mounted underneath. Exits with a .42s fade.

### 2.6 AI consent (`consent/AiConsent.tsx`)

A sheet titled "Before you chat".

- Art: key, 52. Hidden on screens 700pt tall or less.
- Lead (16/24): "What you send your bots, your messages and the photos and files you attach, goes to:"
- Bullets (15/1.45 secondary, 6pt dot at ink 40%):
  - "{computer}, where your bots run" (`{computer}` defaults to "Your computer")
  - "{providers}, the AI your bots use, set up where your bots run. It reads what you send so it can reply." With no provider known: "The AI your bots use, set up where your bots run. It reads what you send so it can reply."
  - "Apps you connected to your bots, like email or a calendar, when a bot uses them for you"
  - "dusk bot's relay, only when your phone can't reach your bots directly. It's sealed, so we can't read it."
- Note (14/20):
  - before allowing: "Nothing goes out until you allow it. Without it you can still read your chats and change settings."
  - once allowed: "You can turn this off any time. Sending then asks again."
  - followed by a "Privacy policy" link
- Buttons:
  - before allowing: PRIMARY "Allow" (success haptic, then resumes the held send) and QUIET "Not now"
  - once allowed: PRIMARY "Done" and QUIET danger "Turn off"
- Dismissing it without an answer counts as declining.

### 2.7 Home: chat list with folders (`HomeScreen.tsx`)

**Header** (iOS native bar, `:223-231`):
- Leading: the user's photo or SF `person`, label "You and settings".
- Trailing: `magnifyingglass` "Search" and `plus` "New bot" (native glass, see §4).
- Status: the connection notice.

**Header** (page-drawn, Android and web, `:347-360`):
- 44 floating discs.
- Sync spinner plus "Your bots are waking up" (13/18, tertiary).
- A ConnectionPill.

**Top fade** (`.mobile-edge`):
- Height safeTop + 72 (+16 under the system bar).
- App colour at 60% fading to transparent. Fades in over 150ms when scrolled past 2px.
- On iOS it adds a 7px blur.

**Above the list:**
- connection problem card (§2.14) and update lines
- reorder bar: "Hold a chat for a moment, then drag it." and a "Done" capsule (36, ink)
- waking line: "Your bots are waking up"

**Pinned** (heading "Pinned"):
- 3-column grid of 84-wide tiles. Avatar 76, animated while busy.
- Name below: 13/16, two lines max, centred. Unread: 600 ink. Read: 500 secondary.
- Unread dot: 12, ink, with a 3px app-colour ring.
- Chief-of-staff badge: 24, `--identity-orange`, white Star 12.
- The first tile is the default bot and cannot be unpinned.

**Folders:**
- One section per desktop sidebar section, in the desktop's saved order.
- Header: 44 tall, 15 secondary, ChevronDown 14 that rotates -90° when collapsed (150ms).
- Collapsed with unread: a "{count} unread" capsule (12/20, ink fill, app text).
- Collapsed state persists in `dusk.mobile.home.collapsedFolders`.

**Chats:** heading "Chats", shown only when Pinned or folders exist. Bots in sidebar order, then group chats newest first.

**Row:**
- 80 minimum height, radius 18 press area, avatar 48.
- Line 1: name 17/22, time 13 tabular, unread dot 10 ink.
- Line 2: preview 15/20, or the live working word while the bot is busy (no mascot in rows).
- Screen reader: "{name}, unread, {time}, {preview}".

**Time format** (`time.ts:13-20`):

| When | Shows |
|---|---|
| today | `h:mm` (system hour cycle) |
| yesterday | "yesterday" |
| under 7 days | weekday |
| older | "MMM d", plus the year if it is a different year |

**States:**
- **Loading:** the mascot loader overlay. When data arrives, the mascot hops out and the list fades up once (6px, 280ms, ease-out).
- **Error** (signpost art): "Your chats didn't load" / "Your computer didn't answer this time. It keeps trying by itself, or you can try again now." / "Try again" (RotateCcw). Offline body: "This phone is offline. Your chats load as soon as it's back online."
- **Empty** (blue mascot): "No bots yet" / "Make your first bot and hand it something to do." / "Create a bot".
- **Only pinned:** a card (radius 20, ink 4%): "Your other chats land here" / "Make a bot for a job, like inbox, research or a project, and its chat shows up in this list." / "Create a bot".

**List motion** (`list-motion.ts`):

| Change | Motion |
|---|---|
| new row | opacity 0 and y 8 → 0, 260ms ease-out, 28ms stagger |
| moved row | translate by its delta → 0, 250ms on the contentMove curve; a row passing more than its own height rides on top |
| removed row | a ghost fades out over 130ms |

**Long press a row or tile:** opens the chat menu (§3.3). Items:
1. "Pin" / "Unpin" (SF `pin` / `pin.slash`)
2. "Mark as read" / "Mark as unread" (`checkmark.message` / `message.badge`)
3. "Move to" (`folder`)
4. "Reorder chats" (GripVertical; no SF symbol)
5. "Profile" (`person.crop.circle`)
6. "Open on desktop" (`desktopcomputer`)

There are no destructive items. The menu is labelled "Actions for {name}" (`HomeScreen.tsx:193-211,377-386`).

**Move to** (`MoveToSheet.tsx`): a sheet titled "Move to". One card lists every folder plus "Chats" (no folder). Rows are 52, 16 medium; the current folder shows a Check 20. Tapping plays pick and closes.

**Reorder mode:**
- Folders are always open. Group rows dim to .55.
- Bot rows show a GripVertical 20 handle in a 44 box.
- Folder headers become drag handles.
- Folder drag physics: §3.2.

### 2.8 Chat screen

**Top bar** (`ChatScreen.tsx:63-126`, a 3-column grid, `px-4`, top = safe area):
- **Back:** 44 glass disc. Glyph is `chevron.left` (22, stroke 2) on iOS and ArrowLeft on Android. Label "Back". Light haptic.
- **Name pill:**
  - glass, 44 tall, radius full, padding 10 left / 16 right, max width 100vw - 136
  - avatar 24 (still), name 17 medium, truncated
  - with several conversations: "{name} › {crumb}"
  - label "Open {name}'s profile" (rooms: "Open settings for {name}")
  - opens on pointer down; a click within 1000ms after is ignored
- **Right:** 44 glass disc, `display` / Monitor 19.
  - label "Computer", or "Computer, In use now" when live
  - live dot: 8, success colour, at top-right 10/10
  - on Android and web without native glass, a "More" menu (§2.10) sits here instead
- **Connection pill** (8 below the bar, 32 tall, 13 medium): "Not connected" (retry ↺ 14), "Trying", "Offline", "Connecting…". "Reconnecting" is suppressed in chat. Native: a top-slot glass pill with `wifi.slash` / `arrow.counterclockwise` / spinner.
- **Top fade:** safeTop + 16, app colour to transparent.
- **Android:** an M3 center-aligned top app bar with a solid app background, 6 bottom padding and a 12 fade below. Icons have no discs and no press scale; presses show a centre ripple (400ms `cubic-bezier(.05,.7,.1,1)`, opacity .12) (`mobile.css:271-313`).

**Bubbles** (phone overrides, `mobile.css:536-548`):
- 17/24, padding 8 / 14 (bot 16 inline), radius 20, no tail. Min width 36. Max width = column - 44.
- **Bot bubble:** `#efefef` / `#1b1b1b` plus gloss, ink text.
- **User bubble:** the bot's colour fill (§1.1), white text. Silver and chrome bots use `#1c1c1c` / `#3b3b3b`. Text pre-wraps and breaks anywhere.
- **Emoji-only** (1 to 3 emoji): no bubble, 40/48.
- **Long user message** (over 600 characters or over 8 lines): clipped at 160 with a mask fading out from 60%. "Show full message" / "Show less" (13 secondary).
- **Sending:** after 1.2s the bubble dims to .6 and "Sending…" (12/16 secondary) appears 2px under its end corner.
- **Timestamps:** drag the transcript left to reveal them.
  - 76 gutter, rubber band past it (coefficient 24)
  - the gesture decides at 10px with |dx| > 1.5|dy|; ignored within the left 24px edge
  - springs back over 260ms `cubic-bezier(.2,.9,.3,1)`
  - label 13/16 tertiary, 66 wide, at inline-end -72 (`message-times.ts`)
  - a day/time stamp shows after a 15-minute gap or a day change
- **Assistant markdown:**
  - body 17/24; blocks 10 apart
  - headings 600: h1 22/28, h2 17/24, h3+ 15/22; 18 above a heading after a block
  - list items 4 apart, markers at ink 56%, nested lists indent 16 with circle bullets
  - blockquote: a 2px bar at ink 24%, 12 left padding
  - hr: 1px at ink 12%
  - inline code: mono .93em, radius 4, ink 4% wash
  - code block: radius 14 on composer colour, 12/18. A copy key is always visible, so pre gets 36–44 top padding.
  - bold is 600
- **Message actions** (tap): a composer-colour capsule with the actions-pill shadow, rising over the bubble's top corner. It grows from scale .9 (.26s `cubic-bezier(.3,1.12,.4,1)`) with opacity over .16s. On iOS the system context menu replaces it.

**Working line** (`TurnPresence.tsx`, `WorkingMascot.tsx`, `lib/working-glance.ts`):
- **Slot:** 36 tall at the end of the list, `ps-2`, gap 8.5.
- **Mascot:** 24 (the bot's own body and colour) followed by the label at 17.
- **Shimmer:** the text fill is a 90° gradient (ink 40% → ink 60% at the middle → ink 40%), 200% wide, moving over 4.34s linear forever. Reduced motion: flat secondary.
- **Enter and exit** (×1.4 already applied):

| Part | Motion |
|---|---|
| mascot in | 476ms, y 15% → 0, ease-out |
| label in | rises 3px, 448ms, 112ms delay |
| exit | 280ms to scale .97 and opacity 0, origin `0 18px` |

- **Word swap (owner pick):** the old word blurs 0 → 4px while fading out, and the new word fades in from 4px blur, in the same cell. The width tweens. **880ms `cubic-bezier(0.22,1,0.36,1)`, not paced** (`TurnPresence.tsx:61,145-198`).
- **Hold rules:**
  - phone shows "Thinking" from the first frame
  - a step's word holds at least 880 + 5000ms
  - plain words rotate only after 15s, each holding 880 + 7000 to 9000ms (`lib/live-activity.ts:235-237`)
  - fun words come in after 15s at 25% odds, rising to 50% by 60s
  - the typing pool only moves forward
  - there is no seconds counter
- **Phrase pools** (`lib/friendly-activity.ts:11-53`):

| Pool | Words |
|---|---|
| thinking / generic | Thinking, Working, On it, Getting it done, Figuring it out, Almost there |
| fun | Pondering, Mulling, Noodling, Percolating, Simmering, Marinating, Brewing, Cooking, Tinkering, Crafting, Conjuring, Hatching, Whipping up, Wrangling, Rummaging, Whirring, Cogitating, Synthesizing, Triangulating, Calibrating, Combobulating, Discombobulating, Shenaniganing, Bamboozling, Doodling, Stargazing, Sleuthing, Scheming |
| typing | Writing, Wrapping up |
| single steps | Searching, Reading, Opening a page, Browsing, Clicking, Filling a form, Typing, Looking at the screen, Using the computer, Checking files, Editing files, Saving, Writing code, Running a command, Remembering, Asking a teammate, Publishing a page |
| service | "Working in {service}" |

- **Fixed labels** that replace the words: "Waiting for connection", "Compacting this chat. This can take a minute", "Teammates working".
- **After Stop:** "Stopped" (13 tertiary), fading in over 180ms.
- **Mascot expressions by phase** (`working-mood.ts`, `working-glance.ts:36-176`):

| Mood | When | Face and behaviour |
|---|---|---|
| thinking | thinking, generic, memory | eyes up-right, looking around every 1.6–3s, squints |
| searching | web | wide eyes, darting every .5–.85s |
| browsing | pages, clicks, screen, computer | gaze down, quick squints |
| reading | files | eyes sweep |
| writing | form, editing, saving, code, publish | gaze down, steps every .42s |
| running | commands | slow blinks |
| replying | typing | happy hop |
| waiting | team | slow blinks |
| error | notice or a failed step | flinch, then sad |
| done | done | happy |

  Every mood also has:
  - blinks every 3.2–6s and ear flicks every 4.5–9s
  - a breath `scale(.981,1.032)` over 3.8s
  - eye moves over 110ms
  - a face change hidden behind a blink about 190ms in

**Jump to latest** (`JumpToLatestButton.tsx`):
- 32 glass disc, `arrow.down` 16, centred, 8 above the composer stack. Label "Jump to latest messages".
- Enters over 150ms `cubic-bezier(.2,0,0,1)` from 6px below.
- Shows while the list is not following the end. Following resumes within 4px of the bottom.
- Tap: glides over 250ms. From more than 3 screens up, it starts 3 screens from the end.

**Composer** (`components/Composer.tsx`, `mobile.css:333-486`, native `native-glass.ts:73-96`):
- **Shape:** one glass capsule, 48 tall on one line, padding 8, radius 24, growing to 5 lines.
  - margins: 30 from the screen edges at rest, 6 with the keyboard up
  - shadow: `inset 0 0 0 .5px rim, 0 2px 10px -6px rgb(20 20 28/.14)`
  - Android: solid `rgb(240 240 244)` / `rgb(43 43 47)` with a hairline, no shadow
  - a 20px app-colour fade runs under it into the home indicator
- **Layout:** `[+] [field] [actions]`. Discs are 32 with 44 hit areas.
- **Plus:** Plus 22, secondary. Menu "Add": "Photo library" (`photo.on.rectangle`), "Take photo" (`camera`), "Files" (`paperclip`).
- **Field:** 17/24, placeholder in tertiary on one line. Return inserts a newline on the phone (it does not send).
- **Placeholder**, first match wins:
  1. "Finish group setup to start chatting"
  2. "Answer above"
  3. "Attaching files…"
  4. "Listening…"
  5. "Reply…"
  6. "Type your answer"
  7. "Describe what the bot should finish"
  8. **"Message {name}"** (the default)
- **Actions:**

| State | Shows |
|---|---|
| empty | mic (22, tertiary; native `mic.fill` 17) and, if calls are on, call (`waveform`) |
| typed | the mic stays; **Send** is a 32 disc in the bot's fill with ArrowUp 18 (stroke 2.5; native `arrow.up` 16 bold). It pops in over 200ms `cubic-bezier(.22,1,.36,1)`; press scale .9; disabled while an upload is pending |
| bot busy | Send is labelled "Add this to what {name} is doing" (steer) or "Sends when {name} is done" (queue); otherwise "Send message". **Holding Send 450ms sends the other one** (native: medium haptic) |
| dictating | discard ✕ ("Discard dictation"), a waveform strip, and keep ✓ in the bot fill ("Stop dictation"). Start is labelled "Start dictation" |

- **Voice strip:**
  - 48×20; bars 2px with a 2px gap, a new bar every 60ms, ink 70%
  - level attack .55, release .18
  - preview text in ink; "Listening…" / "Transcribing…" at ink 40%
  - "Tidying up your words…" (12/16)
  - error: "Voice input isn't available" with "Choose a speech service"
- **Reply strip:** radius 16, ink 6%, 13/20 secondary, Reply icon 15. "Replying to {name}", ✕ "Cancel reply".
- **Attachments:**
  - 56 tiles, radius 10 (native 12), 0.5px ink 12% edge, spacing 8
  - remove: a 20 ink disc at top-end; retry: a 28 disc, centred
  - "{count} attachments" (11/14)
  - labels "Remove {name}", "Retry {name}", "Upload failed", "Open image full screen"
- **Keyboard** (`keyboard.ts`):
  - iOS curve: spring 555/47 (about .383s; CSS approximation `cubic-bezier(.29,.51,.03,1)`)
  - Android: .28s `cubic-bezier(.2,0,0,1)`
  - opening the keyboard jumps the list to the newest row
  - dismiss by dragging down more than 16px, or by tapping the transcript
  - native: SwiftUI's keyboard avoidance and Compose `imePadding()` already ride the system curve; keep the "jump to newest on open" behaviour

**Error notices in chat** (`ChatErrorBanner.tsx`, `FailedReplyCard.tsx`, `lib/failed-reply.ts:111-168`):
- **Card:** radius 14, notice ground, `px-3 py-2.5`, 13/18. Glyph, then the title (500), then the sentence (secondary). Up to 2 action pills (the first filled); a dismiss ✕ labelled "Dismiss".
- **Titles:**
  - "Bot failed to respond"
  - groups: "{name} couldn't respond" / "{first} and {second} couldn't respond" / "{first}, {second} and {count} more couldn't respond"
  - usage limit (info tone): "{ai} hit its limit until {time}" or "{ai} hit its limit"
- **Sentences:**
  - "{engine} turned down its API key. Update the key to keep going."
  - "Your plan has reached its limit for this. See your plan to keep going."
  - "This bot's folder was moved or deleted. Pick a folder to keep going."
  - "Your {engine} account is out of credit. Add credit there, or switch this bot to another AI."
  - "This carries on once the limit resets, or switch this bot to another AI now."
  - "{engine} is busy right now. Try again in a moment."
  - "{engine} didn't reply. Try again."
  - "{engine} couldn't answer with this model. Pick another model for this bot."
  - "Its provider turns down requests from that region. Choose another model to keep going."
  - "Your AI can't keep going in this chat. Start a new chat to carry on."
  - "{engine} isn't set up where this bot runs. Set it up again to keep going."
  - "The free backup is busy right now. Connect an AI you already use, like Claude or ChatGPT, and your bot answers with it."
  - "dusk bot restarted while this was running. Some of its steps may already have happened."
  - "{engine}'s provider refused this request under its usage policies. Ask in another way, or switch this bot to another AI."
  - "Your bot couldn't finish this reply. Try again."
  - "{engine} isn't signed in on this computer. Sign in to keep going."
  - "Something went wrong. Try again."
  - `{engine}` falls back to "Your AI".
  - Reference: "Ref {ref}" (12 tertiary).
- **Buttons:** "Try again", "Update key", "See your plan", "Set up {engine}", "Start a new chat", "Sign in", "Switch AI", "Connect your subscription", "Working folder", "Open screen".
- **Restart retry:** "Trying again starts the task over, so anything it already did, like an email or a payment, could happen twice." with "Try again anyway" / "Don't retry".
- **Blocker:** "Stopped so it doesn't keep trying" with "Take over" / "Skip" / "Stop". Sentences:
  - "The same browser step did nothing 3 times in a row."
  - "{site} refused the sign-in details, so it won't try them again."
  - "{site} says there's no credit or the payment was declined, so it won't try again."
  - "{site} blocks automated visitors, so it won't keep trying."
- **Refused send:** "Message not sent" / "This bot's model isn't available anymore. Pick another model to keep chatting." / "Pick a model".

### 2.9 Sheets

**Anatomy** (web and Android, `Sheet.tsx:342-505`; iOS uses the system sheet, `:193-305`):
- Top corners 28.
- Fit sheets hug their content up to `100% - safeTop - 10`. Full sheets start at safeTop + 10.
- Grabber: 36×5, ink 14%, 8 from the top.
- Header: 52 minimum, title 17 semibold, a 44 close (X 18) on the right or a back button on the left.
- Scrim: `rgb(12 12 14/.30)` for fit sheets, .42 for full. Its opacity follows the sheet's position.
- Behind a full sheet, the page recedes: scale 1 - .07p, y + safeTop × .5p, corners 14, shell `#0d0d0f`.
- On iOS, fit sheets are a glass pane: app colour 80% with blur 28 and saturate 1.8 (`glass.css:82-88`). Natively, use `.presentationDetents` / `.presentationBackground` (SwiftUI) and `ModalBottomSheet` (Compose).
- **Push inside a sheet:**
  - new page slides in from the right on k600 c54, parallax 30%, dim `rgb(10 10 12/.14)`
  - edge swipe back completes when the projection passes w/2 and vx > -200, or vx > 500
  - native: NavigationStack inside the sheet; iOS settles in about 380ms

**Grouped settings list** (iOS glass, `sheets.css:441-478`): one white card per section, radius 26, 0.5px separators, chevron 15 (stroke 2.25), selected check in accent. This is `List(.insetGrouped)` on iOS.

### 2.10 Chat "More" menu, Android and web (`PhoneChatMenu.tsx`)

- Trigger: 44 glass disc, MoreHorizontal 20, label "More".
- Items:
  1. "Find in chat" (Search)
  2. "Model" (Cpu), shows the model name and usage
  3. separator
  4. "Copy chat" (Copy). Disabled when the chat is empty. Status "Copied" / "Couldn't copy. Use download instead."
  5. "Share chat" (Share), shares a markdown transcript
- No destructive items.

**Model row** (`PhoneModelRow.tsx`):
- "Model" opens "Choose model".
- "Thinking" opens a page with "Default" plus the model's levels. Hints: "{level} thinking. Higher is slower but more careful." / "The model decides how hard to think." Pick haptic.

### 2.11 Message hold menu (`MessageHold.tsx`)

- Hold 320ms. The bubble lifts with its own radius (§3.3).
- Reactions bar: 52 tall, radius full, menu colour; width = n × 44 + 12. Glyphs 26 in 44 buttons; selected ones get ink 8%.
- Actions are read from the bubble:

| Label | SF symbol |
|---|---|
| "Reply to message" | `arrowshape.turn.up.left` |
| "Copy message" | `doc.on.doc` |
| "Select text" | `selection.pin.in.out` |
| "Share" | `square.and.arrow.up` |
| "Read this aloud" / "Stop speaking" | `speaker.wave.2` / `stop.circle` |
| "Regenerate response" | `arrow.clockwise` |
| "Pin message" / "Unpin message" | `pin` / `pin.slash` |
| "Edit message" | `pencil` |
| "Report this reply" | `exclamationmark.bubble` |

- A held link adds "Open link" (`safari`), "Copy link" (`link`) and "Share link".
- The menu is labelled "Message actions".
- Native iOS: a UIContextMenu with a preview; the menu config is prefetched after 80ms.

### 2.12 Settings (`sheets/SettingsSheet.tsx`)

A full sheet titled "Settings". Top to bottom:

1. **Identity card:**
   - 56 avatar with a pencil badge (labelled "Change avatar")
   - name 19/24 semibold, tracking -.01em
   - subtitle 14 secondary: the email, or "dusk cloud", or "Connected to {name}", or "On your computer"
   - rows: "Account dashboard" (web only), "Log in" (detail "Only needed for dusk cloud"), each other account (detail "Also signed in here. Tap to switch."), "Add another account"
2. **Payment line** (only when needed):
   - "Your payment didn't go through. Update your card to get {name} back. Its data is kept until {date}."
   - "Your trial ended. Upgrade to keep using {name}. Its data is deleted on {date}."
   - button "Update card" / "Upgrade"
3. **"Computers":**
   - hint "Synced from your dusk bot account. New computers show up here on their own."
   - rows: status dot, name, then "Online" / "Asleep" / "Not connected", and a "…" menu
     - online: `#34c759` with a 3px ring
     - asleep: ink 28%
     - offline: a 1.5px ink 34% outline
   - row menu: "Rename", "Remove connection" (danger)
   - errors: "{name} is asleep or not running right now. Try again in a moment." / "That computer could not be switched. Try again."
   - last row: "Add a computer or server"
   - skeleton while loading (aria "Loading your computers")
4. **"Notifications"** row (value = unread count), then the notification rows (§2.15).
5. **"This phone":**
   - Appearance: "System" / "Light" / "Dark"
   - "Haptics" switch
   - "Voice"
   - "Text size"
   - "Language" ("System" or a language)
6. **"Your bots":** "Routines", "Connected apps", "Vault", "Advanced".
7. **"Privacy":** "Sharing with your AI", value "On" / "Off".
8. **"About":** "Check for updates", "What's new", "Help and support", "Give feedback", "Sent feedback", "Contact us", "Privacy policy", "Terms of use".
9. **Hidden "Servers" row:** shown after 7 taps on the version within 3s. Detail "Switching signs this phone out of its dusk account"; on the second tap "Tap again to switch and sign out".
10. "Sign in to dusk cloud".
11. Card: "Remove this computer", "Sign out".
12. Web only: "Keep your bots working with dusk cloud" / "From $20 a month". **Never shown in store apps** (App Store 3.1.1).
13. "Delete account": 13pt danger, centred.
14. "Version {version}" or "Version {version} on {environment} servers" (13 tertiary).

**Alerts:**
- **Sign out:** "Sign out of dusk bot?" or "Sign out of {email}?", with one of:
  - "Your dusk clouds leave this phone, with their notifications and the chats saved here. You'll start again from the first screen."
  - "...Computers you linked with a QR or code stay."
  - "Its dusk clouds leave this phone, ... Your other accounts stay signed in."
  - Buttons "Sign out" / "Cancel".
- **Remove this computer:** "Remove {name} from this phone?" / "This phone stops reaching {name}, and the chats saved here are cleared. You can link it again with its QR or code." / "Remove".
- **Remove place:**
  - "{name} leaves your dusk bot account until you connect it again. Your bots and files stay on the computer."
  - "This phone stops reaching {name}, the chats saved here are cleared, and it leaves your dusk bot account. Your bots and files stay on the computer."
  - "This phone disconnects from {name}, and the chats saved here are cleared. Your dusk cloud stays on your account and can be opened again anytime."
  - On failure: "Couldn't remove {name}. Check your connection and try again."
- **Rename:** field "Name", placeholder "Name this computer", max 60, "Save" / "Cancel". Error: "Couldn't rename {name}. Check your connection and try again."

**Sub-pages:**
- **Your avatar:**
  - 96 preview, "Shuffle" capsule, a 6-column swatch grid
  - "Use my photo" / "Use my Google photo" / "Use my X photo"
  - error "Your avatar wasn't saved. Check your connection, then try again."
  - a 50-tall "Save" / "Saving…" button
- **Text size:**
  - a sample bubble (radius 19, ink 5%, 17/22, weight 450) reading "Morning. Three things need you today, and the first is in your inbox."
  - choices "Same as this phone", "Small", "Default", "Large", "Larger"
- **Advanced:** an "Advanced mode" switch with detail "Turns on everything below at once. Each one can still be changed on its own.", then the individual switches.
- **Delete account:**
  - "Delete your dusk bot account?"
  - body "This deletes the account {email} right away, for good, and signs it out on every device. A paid plan on the account is cancelled and does not renew, and what it keeps for you is deleted 30 days after its paid time ends. Chats kept on your own computer stay there."
  - "Cancel" / "Delete my account"
  - error "Couldn't delete the account. Check your connection and try again."
- **Give feedback:**
  - "What happened, or what would you change?", placeholder "A bug, an idea, anything that felt off", max 5000
  - "Add images", "Goes to the {app} team", "Cancel" / "Send"
  - sent: "Sent. Thanks for telling us." / "Done"
  - errors:
    - "You can add up to {n} images."
    - "Use a PNG, JPEG or WebP picture."
    - "That picture couldn't be read. Try another one."
    - "That picture is too large. Try a smaller one."
    - "That didn't send. Try again."
    - "This server is too old to take feedback. Update it and try again, or report it at github.com/DuskBotAI/duskbot/issues."

### 2.13 Other sheets

- **Search** (`SearchSheet.tsx`):
  - placeholder "Search bots and messages"; the empty query shows "Recent" (4 bots)
  - results: "Bots and groups", then "Messages", with matched words in semibold. 180ms debounce.
  - error: "Search could not load. Try again." / "Retry"
  - no results: 'No matches for "{query}"' / "Search looks through bot and room names and every message. Try a shorter word."
- **Connected apps** (`ConnectorsSheet.tsx`):
  - placeholder "Search apps"; groups "Connected", "Popular", then categories
  - row 72: logo tile 40 (radius 11), "Connected" in success colour or a "Connect" capsule
  - partial load: "Some apps didn't load. The ones below still work." / "Try again"
  - empty search: "No apps match your search" / 'Try the app's name or what it does, like "calendar" or "invoices".'
  - nothing loaded: "No apps to show yet" / "The app list hasn't loaded yet. Try again in a moment."
- **Vault** (`VaultSheet.tsx`):
  - row 84 with a 40 key tile
  - access line: "All bots can use this" / "No bots can use this" / "Available to: {names}"
  - "Add a login"
  - empty: "Your vault is empty" / "Save a login once and your bots can sign in for you. They also ask here when they need one."
  - error: "Couldn't open your vault" / "Your computer didn't answer in time. Check it's online, then try again." / "Try again"
  - delete: confirm on a second tap, or a native alert
- **New bot** (`CreateBotSheet.tsx`):
  - 88 mascot preview
  - "Name" (placeholder "e.g. juniper", max 80)
  - "Look": "Body" (5-column grid), then "Colour" (30 dots) with Blue, Cyan, Teal, Green, Yellow, Orange, Coral, Red, Pink, Purple
  - "Create"; hint "Name your bot to create it"; error "Could not create this bot. Try again."
- **Notifications sheet** (`NotificationsSheet.tsx`):
  - "Mark all read"; groups "Today" / "Yesterday" / "Earlier"
  - row 76: avatar 40, title 16/20, body 15/20 (two lines), badge "+{count} earlier"
  - empty (mailbox): "You're all caught up" / "Approvals, questions and finished work show up here."
  - errors: "Notifications could not be marked as read. Try again." / "This conversation is no longer available. Open another notification."
- **Desktop-only sheet:** "This one lives on your computer" / "Open dusk bot on your computer to change it. What you change there shows up here straight away." / "Got it".
- **Sign-in offer card** (2.5s after Home opens; not in the store build; not signed in; no cloud):
  - a floating card, radius 22, composer colour, float shadow, key 44
  - "Log in to keep this phone linked" / "A dusk bot account remembers this link and finds your cloud."
  - "Log in" / "Not now"

### 2.14 Connection states

**Unreachable** (`connection/Unreachable.tsx`):
- Headline "Can't reach {name}", body "It may be restarting or offline. This phone is still linked, so there's no need to pair again."
- Status: "Trying again in {seconds} s", or "Trying again..." with a 22 mascot.
- Retries automatically after 5, 10, 20, 40, then every 60s, and again on online, foreground or a network change.
- "Other computers" list.
- Buttons: "Try again", "Open another place", "Remove from this phone".
- **Refused:** "It answered but didn't take this phone's link. It may still be starting, so this phone keeps trying. If it keeps happening, link this phone again." / "Link this phone again".
- **Gone:** "{name} was deleted" / "This dusk cloud no longer exists, so there is nothing to reconnect to. Remove it from this phone, or open another place."

**Paused cloud** (`PausedPlace.tsx`):
- "Your cloud is paused" / "Your bots and their chats are kept until {date}." (native apps always use this plain line)
- Buttons: "Open another place", "Remove from this phone". **No buy button in native apps** (App Store 3.1.1).

**Problem card on Home** (`ConnectionProblem.tsx:154-185`):
- radius 20, ink 5%, 44 art
- stuck: "Can't reach {name}" with one of:
  - "Your dusk cloud isn't answering, so new messages won't show up here yet."
  - "Check that it's on and online. New messages won't show up here until it answers."
- waking slowly: "{name} is taking a while to wake" / "It usually wakes in under a minute. Try again, or check back in a moment."
- button "Try again" / "Trying"
- timing: nothing for 2.5s, then "reconnecting"; stuck after 15s; wake-slow after 90s

**Update lines:**
- "This app is out of date." / "Update"
- Android APK: "{app} {version} is out." / "Download"

### 2.15 Notification settings rows (`NotificationSettings.tsx`)

- "Turn on notifications", with one of:
  - "Get a notification when a bot replies."
  - "Notifications are off for dusk bot. Turn them on in settings."
- Error: "Couldn't open notification permissions. Try again or turn them on in your phone settings."
- "Send a test notification", with one of:
  - "Sending…"
  - "Sent. It should show in a few seconds."
  - "The server couldn't send it. Check it's online, then try again."
  - "This phone isn't paired, so the server can't send it notifications."
  - "The server doesn't have this phone's notification token yet. Close and reopen dusk bot, then try again."
  - "The server has no way to send to this phone yet. Its owner can check with duskbot push."
- "Live activity" switch: "Shows a bot's progress on the lock screen. Reply notifications still come when it's off."
- Not-paired card: "Notifications can't reach this phone" / "This phone signed in with a link but isn't paired, so the server can't send it notifications." / "Pair this phone".
- Undeliverable card: "The server can't send notifications" / "This phone is paired, but its server has no way to send notifications yet. On the server, duskbot push says why." / "Try again".

### 2.16 Voice call (`components/VoiceCallBar.tsx`, `VoiceCallWave.tsx`)

The call replaces the composer. The composer fades out over 200ms.

**Pill:** glass, full width, 48 tall, radius 24, padding 8, gap 8. Left to right:
1. Avatar: 32 (40 on wide screens). It bobs with the bot's voice (lift up to 3.2px, squash 5% / 3.5%) and tilts -7° while you talk.
2. Wave: 16 bars on phone, each 3 wide with a 2.5 gap, 30 tall.
   - bot's voice: the bot's identity colour
   - your voice: ink
   - idle: breathing dots at ink 32%
   - 36ms history step
3. Retry, only on error.
4. "Call settings".
5. "Show transcript" / "Hide transcript".
6. "Mute" / "Unmute". Muted is a filled ink disc.
7. "Hang up": a danger disc with a white PhoneOff 18.

On phone the buttons are 32 plain glyphs.

- **Heard line** above the pill: 13pt secondary on ink 5.5%, truncated so the end of the text stays visible.
- **Status:**
  - "Connecting…"
  - "Microphone is off" (narrow) / "Microphone access is off for dusk bot"
  - "No microphone found"
  - "The microphone couldn't start"
  - "{name}'s voice couldn't start"
  - "Try again"
  - Screen reader: "Muted", "Hearing you", "{name} is thinking", "{name} is talking", "Listening".
- **Settings menu:**
  - "Voice": Heart, Bella, Sarah, Michael, Fenrir, Puck, Emma, George, plus "Your {provider} voice"
  - "Speed": "Slower" .9 / "Normal" 1 / "Faster" 1.15
  - preview line "Hi, this is how I'll sound."
- **Transcript off:** the stage shows the avatar at 168, the name 18 medium and a 15pt caption.
- **Motion:**

| Part | Motion |
|---|---|
| pill in | 200ms fade `(.22,1,.36,1)` |
| pill out | drops 22px over 200ms `(.4,0,1,1)` |
| button press | scale .9 over 90ms |
| menu | grows from .9 over 170ms |

- **Call button labels:** "Call {name}", "Hang up on {name}", "Checking call availability", "Call unavailable".
- **Native:** a good fit for CallKit / an ongoing-call notification later. Not in scope now.

### 2.17 Browser takeover (`PhoneTakeoverViewer.tsx`, `PhoneBrowserTakeover.tsx`, `ScreenTrackpad.tsx`)

**Shell:** full screen, black, white text, dark status bar, landscape allowed. Labelled "{name}'s browser".

**Portrait layout:**
- Header:
  - back (44 glass, chevron 22)
  - avatar 24 and name 17 semibold (tracking -.015em)
  - help "?" ("Using the computer")
  - "More options"
- Frame: a 1280×800 viewport, aspect-fit.
- Bottom bar:
  - "Clipboard"
  - control capsule (44 tall, 15 medium): "Take control" / "I'm done" / "Stop" / "You're in control" / "Watching"
  - "Keyboard"
- Landscape: an overlay column with a compact control.

**Takeover glass:** `rgb(38 38 40/.82)`, blur 20, saturate 1.8. Press scale .94 over 150ms (`computer-fullscreen.css:48-58`).

**States:**
- connecting: an 8-spoke spinner and "Connecting…"
- disconnected: "Desktop disconnected. Reconnect to try again." / "Browser disconnected" / "Reconnect"
- alert pill `#ff6961`

**More menu:** "Trackpad mode", "Recenter pointer", "Reload", "Back", "Forward", "Go to URL…", "New tab", then the open tabs.
- URL field: "Browser address", placeholder "https://example.com", "Open".
- URL error: "Enter a web address or something to search for."

**Clipboard menu:** "Paste from phone" / "Copy to phone". Toasts: "Pasted", "Copied to phone", "Nothing on your clipboard", "Nothing selected to copy".

**Help sheet** (heading: title / body):
- "Take control" / "You start out watching. Tap Take control in the bottom bar to click and type. When the bot asks for help, you start in control."
- "Scroll" / "Drag with two fingers."
- "Click and drag" / "Tap to click where you tapped. One finger drags."
- "Right-click" / "Tap with two fingers, or press and hold."
- "Zoom in" / "Pinch to zoom. Zoomed in, two fingers pan instead of scrolling."
- "Type" / "Tap the keyboard button in the bottom bar."
- "Copy and paste" / "Tap the clipboard button in the bottom bar to copy to your phone or paste from your phone."
- "Trackpad mode" / "Turn on from the ••• menu. Your finger moves the pointer; tap to click there, press and hold to drag. Recenter pointer if it drifts."
- "I'm done" / "Tap I'm done when the bot is waiting. Going back leaves it waiting."

**Gestures:** §3.2.

### 2.18 Viewers

**Image viewer:**
- Black `rgb(10 10 12)`.
- Close and share: 44 keys at `rgb(245 245 245/.14)` with blur 18.
- "{index} of {count}" (15 semibold); 6pt page dots.
- Errors: "This picture didn't load" / "Retry" / "Couldn't share this picture. Try again".
- Gestures: §3.2.

**Code viewer:**
- Title: the language or "Code", plus "{count} lines".
- Actions: "Wrap lines", "Share code", "Copy code".
- Body: mono 13/1.6 on ink 4%, radius 16, with tabular line numbers.
- Note pill: "Copied" / "Could not copy".

**Select text:** "Select text", "Copy all", "Touch and hold to select, then drag the handles".

---

## 3. Motion, gestures, haptics

### 3.1 The motion system

**Global speed: owner pick B, "softer"** (`src/lib/motion-speed.ts:17-21`). Every paced duration ×1.4, springs slowed by 1.4 at the same damping ratio then damped ×1.08 (never past critical), ease-out replaced by `cubic-bezier(0.25, 0.85, 0.3, 1)`, in-out by `cubic-bezier(0.45, 0.05, 0.25, 1)`. Not every value is paced: the ones that say "unpaced" below are literal. Native port: implement `paced(ms) = ms * 1.4` and `pacedSpring(k, c) = (k / 1.96, max(2√(k/1.96), c / 1.4 × 1.08))` once and route everything through it, so the owner can still switch A/B/C.

**Token set** (`src/mobile/motion.ts:5-51`; the phone draws only from these):

| Token | Value |
|---|---|
| dur fast / base / slow / long | .16 / .22 / .42 / .6 s |
| ease.out | `(.22,1,.36,1)` |
| ease.pop / release / menuIn | `(.24,1.34,.38,1)` / `(.28,1.4,.36,1)` / `(.16,1,.3,1)` |
| spring settle | k380 c34 |
| spring lively | k500 c18 |
| spring modal | k340 c30 m.8 |
| spring popover | k420 c34 m.7 |
| spring panel | k320 c32 m.7 |
| feel.press | scale .96 (wide rows .985), in 110ms, release k620 c30 |
| feel.enter | from y 8, opacity .2s, never blurred |
| feel.exit | scale .96, .13s |
| feel.lift | 1.035 on k460 c26 |
| feel.soft | k400 c28 (morphs, pills) |
| feel.surface | k380 c30 m.9 (menus from a source) |
| feel.stagger | 28ms |
| feel.scrim | in .22s, out .16s, blur 10 |
| system (push, pop, sheet) | paced k600 c54 → **k306.1 c41.7**, start velocity 7.14 distances/s |
| sheetNav (unpaced) | k600 c54, start velocity 10/s |
| contentMove | 250ms `(0.1992, 0.0106, 0.2792, 0.9103)` |
| holdPress | still 120ms, then shrink by 15pt of width over 200ms |
| keyboard | iOS spring 555/47 (~383ms); Android .28s `(.2,0,0,1)` |

**Owner picks** (commit `f74060c721` and later; these win over any spec):

| Moment | Spec | Ships as |
|---|---|---|
| send bubble | opacity 0→1, scale .9→1, rise 16px, from the bottom end corner | 280ms `(.25,.85,.3,1)`; the column follows on the same timing (`bubble-entrance.ts:36-44`, `use-arrival-flow.ts:34`) |
| reply bubble | grows from .94 at its top start corner, words with it | spring 420/32 paced → k214.3 c29.3, about 635ms |
| working line words | blur 0↔4px crossfade, width tween | 880ms `(.22,1,.36,1)`, unpaced |
| working line rotation | each phrase a few seconds, slow shimmer, no seconds counter | §2.8 |
| error notice leaves | 140ms fade + 200ms collapse | paced (×1.4) |
| secrets card | shrinks into its row: 160ms fade, .98, 220ms fold; "Saved" after 120ms | paced |
| "Smooth" | means slower and softer, never faster | |

**Standard press:**
- solid controls: press in to .96 over .16s ease-out, release over .2s on the release curve (`mobile.css:27-34`)
- iOS glass controls swell instead: 1.08 plus a brighter tint over .16s, release .32s `(.3,1.35,.45,1)` (`glass.css:63-70`)
- rows don't scale: they highlight after a 90ms delay, flash 70ms on a tap, cancel on 8px of scroll, and clear over 220ms
- Android: a ripple

**Other motion:**
- **Switch:**
  - page-drawn: track 51×31, thumb 27, travel 20 over .34s release; held thumb 1.11×.9
  - iOS glass: track 62×28, thumb 38×24, held swells 1.26×1.38 as a lens
  - native: use `Toggle` / M3 `Switch`
- **Segmented control:** the thumb slides over .42s `(.3,1.35,.45,1)` (`glass.css:91-128`). Native: `Picker(.segmented)` / M3 `SegmentedButton`.
- **Reduced motion:** drop movement and scale, keep opacity. Sheets and pushes become a .16s fade. The shimmer goes flat, the mascot holds its base face, and loops stop.

### 3.2 Gestures

| Gesture | Numbers | Source |
|---|---|---|
| Drag slop and axis lock | 8px; along ≥ across × 1.15 | `gesture.ts:24,59-60` |
| Velocity | measured over the last ~80ms; release projection `pos + v/1000 × .998/.002` | `motion.ts:167-203` |
| Rubber band | `(1 - 1/(x·c/limit + 1)) × limit`, c = .55 | `motion.ts:159-164` |
| **Swipe back** (chat → home) | page follows the finger; underlying page parallax 30%; completes if `pos + v × .35 > min(187.5, w/2)`; settles on the system spring. Native: iOS interactive pop, Android predictive back | `NavStack.tsx:25-34` |
| **Sheet drag to dismiss** | down 1:1, up rubber band 48; dismiss if the projected landing > 50% of height or vy > 700 px/s; else spring back | `Sheet.tsx:449-474` |
| Sheet sub-page edge swipe | pops if the projection > w/2 and vx > -200, or vx > 500 | `SheetPush.tsx:496-514` |
| **Long-press hold menu** | 320ms (120 still + 200 shrink by 15pt); 8px move cancels; letting go early springs back k620 c30; on fire the item lifts to 1.035 (1.01 if taller than 240) on k460 c26; scrim `rgb(23 24 26/.22)` + blur 8 (in .22s, out .16s); menu 250 wide, rows 46, from scale .9 and y ±6 on the surface spring, items staggered 28ms after 40ms; menu exit .96 over .13s | `ContextMenu.tsx:22-319`, `MessageHold.tsx` |
| **Swipe to reply** | arms at 45px (incoming) / 60px (outgoing), max 180, rubber band past the arm point (100, .4); decides at 10px rightward with \|dx\| > 2\|dy\|; ignored in the left 24px; orb 36, opacity = progress, scale .6 + .4p, armed fill ink; release k700 c50 | `swipe-reply.ts:8-183` |
| **Pull to refresh** | threshold 72, holds at 60 while refreshing; pull = rubberband(dy, 220, .75); indicator opacity over 8→40px; arming plays the refresh haptic and disarms below 60; at least 450ms visible; indicator = the first pinned bot's avatar at 30 (scale .55→1→1.08), "working" state while refreshing | `PullToRefresh.tsx:8-104`, `HomeScreen.tsx:392-402` |
| **Folder drag** | touch hold 250ms (moving 8px first abandons it); lift 1.02 plus a medium haptic; others slide 180ms ease-out; a folder passes another when its edge crosses that folder's middle (selection haptic on each slot change); auto-scroll in a 48px edge band at up to 14px per frame; release 180ms to the slot; order syncs to the desktop | `folder-drag.ts:7-172`, `src/lib/sidebar-reorder.ts:4-145`, `home-folder-order.ts:31-60` |
| Message timestamps | drag left, 76 gutter (rubber band 24), decides at 10px with \|dx\| > 1.5\|dy\|, back over 260ms | `message-times.ts` |
| Keyboard dismiss | drag down the transcript more than 16px with dy > 1.5\|dx\|, or tap the transcript | `keyboard.ts:57-97` |
| Routine row swipe | actions 132 wide, rubber band 48, opens past half; one open at a time | `sheets/SwipeRow.tsx` |
| Image viewer | pinch to 4× (rubber band down to .6); double tap within 280ms toggles 2.5×; pan k420 c40; page k380 c40, turns past 1/4 width or 500 px/s; pull to dismiss past 120pt or flick > 800 (close k300 c36, backdrop fades over 55% of height) | `viewers/image-gesture.ts:3-64` |
| Takeover, direct | tap = click (light); hold 420ms = right click (medium); 1 finger past 8px = drag; 2-finger tap (both lift within 300ms) = right click; 2 fingers past 10px = scroll at 18px per notch; pinch at 8% spread change zooms up to 4× | `screen-trackpad.ts:5-247` |
| Takeover, trackpad | cursor gain 1→2.4 over finger speed .25→1.35 px/ms; tap clicks at the cursor; double tap within 320ms; hold drags; view follows the cursor with a 36px margin | same |

### 3.3 Haptics

Actions map to platform haptics (`src/mobile/haptics.ts:11-27`). Native mapping per kind:

| Kind | iOS | Android |
|---|---|---|
| light | `UIImpactFeedbackGenerator(.light)` at intensity .7 | `KEYBOARD_TAP` |
| soft | `UIImpactFeedbackGenerator(.soft)` at intensity .6 | `KEYBOARD_TAP` |
| medium | `UIImpactFeedbackGenerator(.medium)` | `LONG_PRESS` |
| selection | `UISelectionFeedbackGenerator` | `TEXT_HANDLE_MOVE` (API 27+, else `CLOCK_TICK`) |
| success | notification `.success` | `CONFIRM` (API 30+) |
| error | notification **`.warning`** | `REJECT` (API 30+, else `LONG_PRESS`) |

Sources: `ios/App/App/HapticsPlugin.swift:15-36`, `android/.../HapticsPlugin.java:25-29` (under `apps/mobile/`). Keep generators prepared. Repeats of one kind within 40ms collapse. The setting is the "Haptics" switch, stored at `dusk.mobile.haptics` = "on" / "off". Scrolling, typing and passing taps play nothing.

| Event | Action → kind |
|---|---|
| open chat, back | openChat, back → light |
| send (the optimistic row appears) | send → light |
| first reply words land | reply → soft |
| sheet opens or closes | sheet → soft |
| switch, segment, menu pick, radio | toggle, segment, pick → selection |
| pull-to-refresh arms | refresh → selection |
| long-press menu fires, folder lift, QR read | hold → medium |
| swipe-reply arms | swipeReply → medium |
| stop | stop → medium |
| held Send sends the alternate (native) | medium impact |
| sign-in, link, save, approval allowed, Success screen (+380ms) | success |
| any failure (send, pair, refresh, load) | error |
| takeover tap = click / hold = right click | light / medium |

---

## 4. Glass

**Where it is today:**

| Surface | iOS (native `UIGlassEffect(.regular)`, interactive, in a `UIGlassContainerEffect` group) | CSS stand-in (iOS web view, preview) | Android |
|---|---|---|---|
| Chat top bar: back, name pill, right | yes (`GlassChromePlugin.swift`) | `.m-glass` | solid M3 bar |
| Composer, reply strip, attachments | yes (48 tall, inset 8, discs 32, 5 lines max) | yes | solid `--g-container` |
| Jump-to-latest | yes | yes | solid |
| Home bar: Search, New bot | yes (`GlassHomeBar.swift`) | `.mobile-glass` | solid discs |
| Floating status pills (connection, copied) | yes (`GlassOverlays.swift`) | yes | solid |
| Swipe-reply orb, pull-refresh orb | yes | yes | solid |
| Image viewer keys, takeover buttons | yes | own dark glass | solid |
| Segmented control, switches, toasts, fit sheets | no (CSS only) | yes | solid |

Sources: `src/mobile/native-glass*.ts`, `native-home-glass.ts`, `glass.css`, `mobile.css:216-313`.

**CSS material values** (to match if a surface must be drawn):

| Part | Light | Dark |
|---|---|---|
| tint | composer 46% | composer 52% |
| filter | blur 16, saturate 1.9 | same |
| rim (1px, 135°) | `white .95 → .25 at 30% → .1 at 64% → .75` | `white .38 → .07 → .03 → .24` |
| shadow | `inset 0 1px 1px white/.6, 0 6px 16px -6px rgb(20 20 24/.2), 0 1px 3px rgb(20 20 24/.08)` | `inset 0 1px 1px white/.1, 0 6px 16px -6px black/.6` |

Reduced transparency falls back to solid composer (`glass.css:5-47,163-170`).

**Owner rule:** liquid glass only on the chat composer and the chat top bar, done natively; CSS backdrop glass "looks cheap" (memory `dusk-ui-rules`).

**DECISION FOR THE OWNER: how wide does real Liquid Glass go in the native iOS app?**
- **(a) Strict:** glass only on the chat top bar and the composer, as the rule says. Home, sheets and viewers use solid tonal surfaces.
- **(b) System chrome** (recommended): SwiftUI on iOS 26 gives Liquid Glass to `NavigationStack` toolbars, `TabView`, sheets, menus, `.searchable`, `Toggle` and `Picker` for free. Fighting it means stripping it out by hand, and the result reads less native.
  - our own content stays solid and tonal: bubbles, rows, cards
  - glass appears only where the system draws its own chrome: the nav bar on home, sheet backgrounds, context menus, toggles and segmented pickers
  - plus our two custom glass surfaces: the chat top bar and the composer
  - this matches the current native-glass set above, minus the CSS-only extras
- Android stays solid in either case (M3 has no glass; the current Android build already turns backdrop filters off, `mobile.css:251-296`).

Until he picks, build (b) behind one switch per surface so (a) is a config change.

---

## 5. Assets to bundle

**Pixel-art illustrations** (`src/assets/pixel-art/*.webp`, imported at `src/mobile/Illustration.tsx:6-17`; drawn square with `object-contain`):

| Name | Pixels | Used on |
|---|---|---|
| `key.webp` | 420×288 | sign-in (60), switch account (84), sign-in offer (44), consent (52) |
| `mailbox.webp` | 420×506 | code sent (60), notifications empty |
| `computer.webp` | 520×599 | confirm (84), code/paste (76), unreachable (84), problem card (44) |
| `signpost.webp` | 420×545 | empty account (84), home error |
| `cloud.webp` | 420×96 | unreachable when gone (84), problem card (44) |
| `plug.webp` | 420×377 | connected apps, empty search |
| `map.webp` | 420×277 | search, no results |
| `server.webp` | 420×188 | cloud upsell (web only) |
| `clock.webp` | 420×405 | |
| `phone.webp` | 520×387 | |
| `books.webp` | 420×203 | |
| `parcel.webp` | 420×431 | |

`plan-*.webp` in the same folder are web plan art, not used on the phone. `src/assets/whats-new/` (`cloud-home-*.webp`, `update-scene.webp`) feeds the What's new page.

Pixel-art icons in Settings are locked as they are (commit `98abac339`, `PixelIcon.tsx`). Do not restyle them.

**Mascot: code, not images.** It is drawn by the pixel engine (`src/pixel/engine.ts`, `src/pixel/core.ts`, `src/components/mascot-view.tsx`) from body data in `shared/pixel-bodies.ts` (20 bodies: kit, pip, hop, bruin, boo, mochi, loaf, cheep, ribbit, goo, puff, sprout, drip, hearty, starry, hoot, boxo, egg, wisp, tofu).
- Faces: idle, listening, thinking, working, searching, waiting, done, happy, excited, love, surprised, confused, sad, error, sleeping, waking (`core.ts:5-7`).
- Reactions: boing, wobble, squish, spin, heart, dizzy, nod, hop, poke (`core.ts:8`).
- App state names map onto these faces (`src/lib/mascot.ts:11-16`, `src/components/mascot-engine.ts:20-30`).

**Native plan:** port the engine as a small shared renderer, not as exported PNGs, because the expressions, blinks, gaze and moods are procedural:
- iOS: `Canvas` / `TimelineView`
- Android: Compose `Canvas` + `withFrameNanos`

Port `shared/pixel-bodies.ts` and `src/pixel/core.ts` as data. A static sprite sheet is acceptable only for the app icon and splash.

**Mascot variants on the phone:**
- `MascotTrio` on Welcome: orange, blue (raised) and green, each floating 6.4s, staggered; a tap pokes it (`onboarding/SkyScene.tsx:34-44`)
- `PixelMascot`: idle blue, 64
- `LoadingMascot`: green, "loading"
- the scanner `kit`
- `MascotLoader`: canvas, 80
- `BotAvatar`: each bot's body and colour, with states working / failed / idle / happy

**Ambient loops** (`onboarding.css:2-13`): `dusk-float` 6s (-4 to 5px), `dusk-twinkle` 4s, `dusk-cloud` 50s, `dusk-scanline` 2.2s, `dusk-pulse` 1.6s. All stop under reduced motion.

**Brand marks:** Apple 19pt `currentColor` and Google 18pt four-colour, as inline SVG (`account/marks.tsx:6-7`). Connector logos live in `src/assets/app-logos/` (56 files).

**App icon and splash** (already in `apps/mobile`, reuse them as they are):
- **iOS** `ios/App/App/Assets.xcassets/AppIcon.appiconset/`: `AppIcon-512@2x.png` (1024, default), `AppIcon-dark.png`, `AppIcon-tinted.png` (each 1024).
- **iOS splash:** `Splash.imageset/splash-light.png` and `splash-dark.png` (2732² each), `Base.lproj/LaunchScreen.storyboard` (aspect fill on `systemBackgroundColor`).
- **Android** `android/app/src/main/res/`:
  - `mipmap-{m,h,xh,xxh,xxxh}dpi/ic_launcher{,_round}.png` (48/72/96/144/192)
  - `ic_launcher_{foreground,background}.png` (108 to 432)
  - adaptive `mipmap-anydpi-v26/ic_launcher{,_round}.xml`
  - monochrome `drawable/ic_launcher_monochrome.xml`
- **Android splash:** `drawable/splash.png` plus `drawable-{port,land}-*dpi/splash.png` (320×480 up to 1920×1280). On Android 12+, move to the `SplashScreen` API with the foreground icon.

**Fonts:** Geist Variable and Geist Mono Variable, from `node_modules/@fontsource-variable/geist*` (OFL). Bundle the variable TTF or WOFF2-to-TTF builds.

**Icons:** the web uses lucide (stroke 1.8 to 2.5). Native uses SF Symbols on iOS (names given inline above) and Material Symbols Rounded on Android at matching weights.

---

## 6. What this spec did not cover

Not extracted (read the source when building these): `EmptyChat`, `DaySeparator` and the "New" unread divider, the reactions list, `ConversationSwitcher` internals, the Routines sheet, What's new contents, the Advanced switch labels, and `useAdvancedSwitches`.

None of the screens were rendered for this pass. It is read from source only, and nothing here was checked against a running app.
