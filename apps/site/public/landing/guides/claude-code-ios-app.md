---
title: "Claude Code for iOS app development with Xcode"
description: "Build a SwiftUI app with Claude Code on a Mac. Run it in the iOS Simulator, fix build errors and sign it for your own iPhone before you pay Apple."
url: https://dusk.bot/guides/claude-code-ios-app
---

# how do i build an ios app with claude code?

claude code can edit swift files and test your ios app in apple’s simulator on a mac with xcode. [1] [7]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-ios-app#how-made)

open your project in a local claude desktop `Code` session, or use claude code with `xcodebuild` in the terminal. [2] [5] a personal apple account covers testing on your own iphone. [10]

## should i use claude desktop, the terminal or xcode?

start with claude desktop if you want to watch the app run beside your conversation. choose the terminal if you already have a build command you want claude to repeat. [1] [7]

xcode 26.3 also introduced claude agent inside the editor. it uses the same agent software as claude code. [8]

| what you want to do | where to work | what to expect |
| --- | --- | --- |
| build your first screen and try the buttons [1] [2] | claude desktop | the `iOS Simulator` pane opens when claude runs the app. either of you can tap the screen |
| repeat a build and fix compiler errors [5] [7] | claude code in the terminal | give claude the `xcodebuild` command. it can read the output, edit the files and run it again |
| adjust a swiftui layout inside the editor [8] [9] | claude agent in xcode 26.3 or later | claude can capture xcode previews and revise the view |
| see xcode previews from the terminal [8] | claude code with xcode over mcp | xcode 26.3 added access to previews through the model context protocol |
| keep strict sandbox mode on [1] | xcode and claude desktop | launch the simulator build yourself in xcode. ask claude to tap through it if your organization allows simulator tools |
| test on your own iphone [4] [10] | xcode | sign the app with your personal team and run it on the phone yourself |
| invite beta testers [10] [11] | app store connect and testflight | use a developer program membership, upload a build and invite testers |
| submit the app for sale [11] | app store connect | complete the paid apps agreement and banking details. choose the build to send for review |

## what mac and claude plan do i need?

**you need a mac that can run your version of xcode.** install xcode with the ios platform so apple’s simulator devices are available. [1]

the [claude code desktop app](https://dusk.bot/guides/claude-code-gui) needs claude desktop v1.24012.0 or later on macos 15 or later for its simulator pane. [1] xcode has its own minimum. xcode 26.3 needs macos sequoia 15.6 through tahoe 26.x. xcode 27 needs tahoe 26.6 or later. [12]

the simulator pane is in public beta on pro, max, ultra, team and enterprise. [1] enterprise organizations with a hipaa configuration and accounts using a third-party provider can’t use the pane. [1]

the terminal also accepts a claude console account with prepaid credits or a supported cloud provider. [6] you can leave apple’s paid membership until you need distribution or a capability that requires it. [10]

if you have more than one xcode installed, the simulator pane uses the one `xcode-select` points to. [1] in terminal, find the developer folder it uses.

```
xcode-select -p
```

if it points to the wrong installation, changing the default affects every account on the mac. select the correct xcode under `Xcode > Settings > Locations > Command Line Tools`, then quit and reopen claude desktop. [18] [1]

## how do i start a swiftui app in xcode?

**create the project in xcode and run the untouched app once.** that gives you a working build to compare with claude’s first edit.

1. open `File > New > Project` in xcode. click `Choose Template` if it appears. select `iOS > App`. [3]
2. enter `Laps` as the product name and an organization identifier such as `com.example`. choose `SwiftUI` for the interface and `Swift` for the language. you can leave the team unset for now. [3]
3. choose a folder and click `Create`. if xcode offers `Get` beside the ios platform, install it before building. [3]
4. pick an iphone simulator in the toolbar’s run destination menu. choose `Product > Run`. [4]

if that build fails, click the error indicator in xcode’s toolbar. the `Issue navigator` shows the compiler messages. [4] fix the first error before asking claude to add a feature.

## how do i get claude desktop to build and test the app?

**open the folder containing `Laps.xcodeproj` and ask claude to run the app.** the desktop app includes claude code. you can skip the terminal installation. [2]

open `Code`, select the first entry under `Local` in the environment menu, then choose `Open folder…` beside it. [2] pick `Manual` under the prompt if you want to approve each edit. [2]

before you allow simulator access, sign out of real accounts on that simulator. anthropic receives claude’s screenshots and keeps them under your conversation retention settings. after approval, claude can tap, type and take screenshots without asking again. [1]

at the claude code prompt, give it a small feature with a result you can verify. substitute your view’s filename if it differs.

```
Make Laps a SwiftUI lap counter. Edit only ContentView.swift.
Start at zero. Add a Lap button and an Undo button.
Disable Undo at zero. Keep the existing iOS deployment target.
Build and run the app in the iOS Simulator.
Tap Lap twice, then Undo twice. Report the count after each tap
and whether Undo is disabled at zero.
If the build fails, read the first error, fix it and rebuild.
```

the expected counts are `1`, `2`, `1`, `0`. wait until the `Claude is using this device` badge clears before tapping. you share the same simulator, so your taps change the count too. [1]

if the pane stays closed, select `iOS Simulator` in the session’s title bar or side panel. click the arrow beside `Attach simulator` to choose a device. [1]

## how do i build an ios app with claude code in the terminal?

**let claude run the build so it can read the compiler’s reply.** a successful build tells you the code compiles. you still need to run the app and try the buttons. [4] [7]

[install the claude code cli](https://dusk.bot/guides/install-claude-code) if needed. in terminal, open the folder containing `Laps.xcodeproj`. list the project’s schemes, which tell xcode what to build. [5] [4]

```
xcodebuild -list -project Laps.xcodeproj
```

look under `Schemes` for the app’s name. substitute that name below if it differs. the generic simulator destination doesn’t name an iphone model. [14]

`xcodebuild` runs the project’s build scripts on your mac. [1] review those scripts before building an unfamiliar project. to reproduce the build yourself, run this in terminal.

```
xcodebuild -project Laps.xcodeproj -scheme Laps -destination 'generic/platform=iOS Simulator' build
```

from v2.1.283, interactive terminal sessions start in auto mode when available unless your settings override it. [13] to approve most edits and shell commands yourself, start claude code in manual mode from the same folder. [13]

```
claude --permission-mode default
```

at the claude code prompt, type the following.

```
Edit only ContentView.swift. Add a lap counter starting at zero,
a Lap button and an Undo button that disables at zero.
Run this build and read the output:
xcodebuild -project Laps.xcodeproj -scheme Laps -destination 'generic/platform=iOS Simulator' build
Fix the first compiler error and repeat the same build.
Stop if a fix needs project settings or signing changes.
```

when it builds, choose the iphone simulator in xcode and use `Product > Run` to try the counter. [4]

## what if claude changes the project file or suggests old swift code?

**keep the app’s minimum ios version in the prompt and review project changes separately.** raising that minimum can leave older phones behind. [15] [16]

- **an unexpected project edit.** the xcode project holds build settings and target details. [15] if the counter needs a change outside `ContentView.swift`, decline that edit and ask which setting the build needs. use [plan mode](https://dusk.bot/guides/claude-code-plan-mode) to investigate first. [13]
- **outdated navigation code.** for a single stack of screens on ios 16 or later, apple recommends `NavigationStack` in place of `NavigationView`. if you support earlier versions, ask for an availability condition and a fallback. [16]
- **errors after each edit.** in a terminal session, the `swift-lsp` plugin can show claude type errors before the next build. it uses `sourcekit-lsp`, which comes with the swift toolchain. [19] the [language server guide](https://dusk.bot/guides/claude-code-lsp) covers setup.

## how do i put the app on my iphone and the app store?

**use your personal apple account to test the counter on your iphone.** claude’s simulator tools can’t control a physical phone. [1] use the phone to judge performance and features that depend on its hardware. [4]

1. pair the iphone with your mac. on xcode 27, choose `Manage Devices` from the run destination menu to open `Device Hub`. [4]
2. developer mode reduces your phone’s security. to run your own build, open `Settings > Privacy & Security > Developer Mode` on the iphone. turn on the `Developer Mode` switch and tap `Restart` in the alert. after the iphone restarts, swipe up, tap `Enable` and enter your device passcode. the setting appears once you begin pairing. [17]
3. sign in under `Xcode > Settings > Apple Accounts`. select your app target and open `Signing & Capabilities`. click `Set Up Signing` if available. otherwise turn on `Automatically manage signing`. choose your team and enter a unique bundle identifier. [4]
4. select your iphone in the toolbar and choose `Product > Run`. [4]

with a `Personal Team`, the provisioning profile expires after 7 days. rebuild and reinstall the app when it expires. [10]

for app store distribution, apple lists the developer program fee at 99 usd per membership year. prices vary by region. [20] if you enroll as an individual, apple displays your legal name as the seller. [20]

keep signing and submission in your hands. create the app record in `App Store Connect` before uploading a build. choose the build yourself when you’re ready to send it to app review. [11]

see also: [openclaw on iphone](https://dusk.bot/guides/openclaw-ios)

## questions

### can i use claude directly inside xcode?

yes. xcode 26.3 introduced claude agent, which can inspect your project and capture swiftui previews. [8] open `Xcode > Settings > Intelligence`. under `Agents`, click `Get` beside `Claude Agent`, then `Install`. open the `…` menu in the `Account` row to sign in. [9]

the separate `Claude Sonnet & Opus` option sits under `Chat`. choose the agent if you want claude to build and test the app from the coding assistant. [9]

### why does claude code say no ios simulators were found?

xcode is installed but has no ios simulators to list. [1] if the runtime is missing, download it from xcode’s settings or run this in terminal. [1]

```
xcodebuild -downloadPlatform iOS
```

### can i use the simulator without giving claude control?

yes. click `Attach simulator` in claude desktop. if you see `Always allow`, choose `Cancel` beside it. if you see `Continue`, click it and then `Cancel` in the next dialog. you can tap through the app yourself. `Let Claude use it` grants access later. [1]

### why did claude code miss a failed xcode test?

older versions could miss a failed xcode or swift test when another command processed the test output. claude code v2.1.341 fixed that reporting error. [21] [update claude code](https://dusk.bot/guides/update-claude-code) or rerun the test without piping its output through another command.

## sources

1. [claude code desktop ios simulator requirements and controls](https://code.claude.com/docs/en/desktop-ios-simulator), checked 29 december 2026
2. [starting a local claude code desktop session](https://code.claude.com/docs/en/desktop-quickstart), checked 29 december 2026
3. [creating an xcode project for an app](https://developer.apple.com/documentation/xcode/creating-an-xcode-project-for-an-app), checked 29 december 2026
4. [running and signing an app for a simulator or physical device](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices), checked 29 december 2026
5. [apple’s guide to building from the command line](https://developer.apple.com/library/archive/technotes/tn2339/_index.html), checked 29 december 2026
6. [claude code terminal installation and sign-in options](https://code.claude.com/docs/en/quickstart), checked 29 december 2026
7. [how claude code reads errors and repeats builds](https://code.claude.com/docs/en/how-claude-code-works), checked 29 december 2026
8. [anthropic’s introduction to claude agent in xcode 26.3](https://www.anthropic.com/news/apple-xcode-claude-agent-sdk), checked 29 december 2026
9. [setting up coding agents inside xcode](https://developer.apple.com/documentation/xcode/setting-up-coding-intelligence), checked 29 december 2026
10. [apple developer accounts and personal team limits](https://developer.apple.com/help/account/basics/about-your-developer-account), checked 29 december 2026
11. [app store connect uploads, testflight and app review](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-workflow), checked 29 december 2026
12. [macos requirements for each xcode version](https://developer.apple.com/xcode/system-requirements), checked 29 december 2026
13. [claude code starting permissions and manual mode](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
14. [apple’s generic ios simulator build destination](https://developer.apple.com/documentation/xcode/creating-a-multiplatform-binary-framework-bundle), checked 29 december 2026
15. [what an xcode project file contains](https://developer.apple.com/library/archive/featuredarticles/XcodeConcepts/Concept-Projects.html), checked 29 december 2026
16. [apple’s swiftui navigation migration and backward compatibility guide](https://developer.apple.com/documentation/swiftui/migrating-to-new-navigation-types), checked 29 december 2026
17. [enabling developer mode on an iphone](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device), checked 29 december 2026
18. [choosing the active xcode for command-line tools](https://developer.apple.com/documentation/xcode/configuring-command-line-tools-settings), checked 29 december 2026
19. [claude code language server plugins for swift](https://code.claude.com/docs/en/plugins/code-intelligence), checked 29 december 2026
20. [apple developer program enrollment and annual fee](https://developer.apple.com/programs/enroll/), checked 29 december 2026
21. [claude code changelog for xcode and swift test reporting](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
