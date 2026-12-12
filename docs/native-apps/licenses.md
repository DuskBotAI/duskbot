# Third-party licences for the native dusk bot apps

This file lists every third-party dependency of the native iOS and Android apps with its licence. Update it in the same change that adds, removes or upgrades a dependency. Last checked 2026-12-07.

Licences were read with `gh api repos/<owner>/<repo> --jq .license.spdx_id`. Where that gave NOASSERTION or nothing, the LICENSE file was read instead. Versions come from `apps/ios-native/DuskBot.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved` and `apps/android-native/gradle/libs.versions.toml`.

## iOS (apps/ios-native)

| Library | Version | Licence (SPDX) | Source | Notes |
| --- | --- | --- | --- | --- |
| MarkdownView | 3.0.0 | MIT | https://github.com/LiYanan2004/MarkdownView | Keep copyright and MIT text. Direct dependency. |
| RichText | 1.0.0 | MIT | https://github.com/LiYanan2004/RichText | Keep copyright and MIT text. Pulled in by MarkdownView. |
| Highlightr | 2.3.0 | MIT | https://github.com/raspu/Highlightr | Keep copyright and MIT text. Pulled in by MarkdownView. Bundles highlight.js and 89 CSS themes. |
| highlight.js (vendored in Highlightr as `highlight.min.js`) | not stated in the bundle | BSD-3-Clause | https://github.com/highlightjs/highlight.js | Keep the BSD-3 notice (Ivan Sagalaev, 2006) in binary distribution. Highlightr ships its own copy of this licence in `src/assets/highlighter/LICENSE`. |
| SwiftMath | 1.8.0 | MIT | https://github.com/mgriebling/SwiftMath | Keep copyright and MIT text. Pulled in by MarkdownView. Bundles 12 math fonts, listed below. |
| swift-markdown | 0.9.0 | Apache-2.0 | https://github.com/swiftlang/swift-markdown | Include the Apache-2.0 text and any NOTICE. No copyleft. |
| swift-cmark | 0.9.0 | BSD-2-Clause AND MIT | https://github.com/swiftlang/swift-cmark | gh returned NOASSERTION. The LICENSE file is cmark's: BSD-2-Clause (John MacFarlane, 2014) followed by several extra notices (Vicent Marti 2012 and others, MIT-style, plus a markdowntest note). Ship the whole LICENSE file text, not just the first block. |

### Fonts bundled by SwiftMath (`mathFonts.bundle`)

SwiftMath's bundle ships 12 math fonts plus one LICENSE (MIT), one `OFL.txt` and one `GUST-FONT-LICENSE.txt`. Only those three licence texts are in the bundle. The per-font column below is from the font projects' own published licences and was not checked with gh.

| Font | Licence (SPDX) | Checked | Notes |
| --- | --- | --- | --- |
| Latin Modern Math (default) | LPPL-1.3c (GUST Font License) | text in bundle: GUST-FONT-LICENSE.txt | Free to redistribute. Keep the licence text. Rename if modified. |
| TeX Gyre Termes Math | LPPL-1.3c (GUST Font License) | text in bundle: GUST-FONT-LICENSE.txt | Same as above. |
| XITS Math | OFL-1.1 | file `OFL.txt` in the bundle is the STIX Font License text, not stock OFL | Keep the licence text. Do not sell the font alone. Reserved Font Names apply to modified copies. |
| Asana Math | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| Euler Math | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| Fira Math | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| Garamond Math | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| KpMath Light | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| KpMath Sans | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| Lete Sans Math | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| Libertinus Math | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |
| Noto Sans Math | OFL-1.1 | not checked with gh | Per the font's own release. Licence text not in the bundle. |

If the app uses only the default font, drop the unused font files from the shipped bundle to shrink the notice list. Otherwise all 12 need an entry in the acknowledgements.

### Fonts bundled in the iOS app (`App/Resources/Fonts/`)

| Font | Version | Licence (SPDX) | Source | Notes |
| --- | --- | --- | --- | --- |
| Geist (Regular, Medium, SemiBold, static TTF) | 1.9.2 | OFL-1.1 | https://github.com/vercel/geist-font (release `geist-font-v1.9.2.zip`) | Checked with gh. `OFL.txt` from the release ships beside the fonts in the app bundle. Do not sell the font alone. |
| Geist Mono (Regular, Medium, SemiBold, static TTF) | 1.9.2 | OFL-1.1 | https://github.com/vercel/geist-font (same release) | Same as above. |

## Android (apps/android-native)

Versions are the ones declared in `gradle/libs.versions.toml`. "In use" means referenced from `app/build.gradle.kts` or `core/build.gradle.kts` at the time of writing.

| Library | Version | Licence (SPDX) | Source | Notes |
| --- | --- | --- | --- | --- |
| Jetpack Compose BOM, ui, foundation, material3, ui-tooling-preview, ui-tooling (debug only) | 2026.12.00 (BOM) | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh: AndroidX has no single GitHub repo. Licence stated on developer.android.com. Include Apache-2.0 text. |
| androidx.core:core-ktx | 1.19.1 | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh, same reason. |
| androidx.activity:activity-compose | 1.13.0 | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh, same reason. |
| androidx.lifecycle (runtime-compose, viewmodel-compose, viewmodel-navigation3, process) | 2.11.1 | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh, same reason. |
| androidx.navigation3 (runtime, ui) | 1.2.2 | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh, same reason. |
| androidx.datastore:datastore-preferences | 1.3.0 | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh, same reason. |
| kotlinx.coroutines (android) | 1.11.0 | Apache-2.0 | https://github.com/Kotlin/kotlinx.coroutines | Include Apache-2.0 text. |
| kotlinx.serialization (json) | 1.13.0 | Apache-2.0 | https://github.com/Kotlin/kotlinx.serialization | Include Apache-2.0 text. |
| Kotlin standard library and compiler plugins (compose, serialization) | 2.5.0 | Apache-2.0 | https://github.com/JetBrains/kotlin | gh returned no licence for this repo (field empty, `/license` 404). Apache-2.0 is stated in the repo README and kotlinlang.org. Not confirmed via the API. |
| OkHttp (okhttp, okhttp-sse) | 5.5.1 | Apache-2.0 | https://github.com/square/okhttp | Include Apache-2.0 text. Pulls in Okio (Apache-2.0, not separately checked). |
| Coil 3 (coil-compose, coil-network-okhttp) | 3.6.3 | Apache-2.0 | https://github.com/coil-kt/coil | Licence read with `gh api repos/coil-kt/coil/license`. Declared in the toml but not referenced by `app/build.gradle.kts` or `core/build.gradle.kts` at the time of writing. Applies once wired. |
| multiplatform-markdown-renderer (m3, code, coil3) by Mike Penz | 0.46.0 | Apache-2.0 | https://github.com/mikepenz/multiplatform-markdown-renderer | Licence read with `gh api repos/mikepenz/multiplatform-markdown-renderer/license`. Declared in the toml but not referenced by any build file yet. Transitive deps when used: JetBrains/markdown (intellij-markdown, Apache-2.0) and SnipMeDev/Highlights (dev.snipme:highlights, pulled by the code module, Apache-2.0), both read with gh. |
| telephoto (zoomable-image-coil3, zoomable) by Saket Narayan | 0.19.0 | Apache-2.0 | https://github.com/saket/telephoto | Licence read with `gh api repos/saket/telephoto/license`. zoomable-image-coil3 zooms sent pictures; zoomable zooms PDF pages in the file viewer. |
| AndroidX Media3 (media3-exoplayer, media3-ui-compose-material3) by Google | 1.11.1 | Apache-2.0 | https://github.com/androidx/media | Licence read with `gh api repos/androidx/media/license`. Plays videos and recordings a bot sends, in the file viewer. Transitive: media3-common, media3-ui-compose, media3-container, media3-decoder, media3-extractor, media3-datasource (all Apache-2.0, same repo). |
| CameraX (camera-camera2, camera-lifecycle, camera-view) | 1.7.0 | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh, same reason as the other AndroidX rows. In use in `app/build.gradle.kts`. |
| androidx.browser:browser (Custom Tabs) | 1.10.0 | Apache-2.0 | https://developer.android.com/jetpack/androidx | Not checked with gh, same reason. In use in `app/build.gradle.kts`. |
| Haze (haze, haze-blur) by Chris Banes | 2.2.0 | Apache-2.0 | https://github.com/chrisbanes/haze | Licence read with `gh api repos/chrisbanes/haze/license`. In use in `app/build.gradle.kts` for the glass bars, composer, sheets and pills (`ui/glass/DuskGlass.kt`). Include Apache-2.0 text. |
| Firebase Cloud Messaging (com.google.firebase:firebase-messaging) | 25.0.1 | Apache-2.0 (SDK) | https://github.com/firebase/firebase-android-sdk | SDK licence read with `gh api repos/firebase/firebase-android-sdk/license`. In use as `api(...)` in `core/build.gradle.kts` with the version written inline, not in the toml. The FCM service itself is covered by the Firebase terms (https://firebase.google.com/terms), not read here: unverified. |
| ML Kit barcode scanning (com.google.mlkit:barcode-scanning) | 17.3.0 | Not open source. Proprietary, Google terms | https://developers.google.com/ml-kit/terms | Governed by the ML Kit Terms & Privacy page, which incorporates the Google APIs Terms of Service. Read on that page 2026-12-07: input data (images, video, text) is processed fully on device and not sent to Google servers, but ML Kit still contacts Google for updates and sends performance and usage metrics, which the app must disclose to users. Whether the 17.3.0 artifact bundles the model or downloads it was not verified (the Android guide page could not be fetched). No licence text to ship; link the terms in the acknowledgements. |

### Fonts bundled in the Android app (`app/src/main/res/font/`)

| Font | Licence (SPDX) | Source | Notes |
| --- | --- | --- | --- |
| Geist (`geist.ttf`) | OFL-1.1 | https://github.com/vercel/geist-font | Licence read with `gh api repos/vercel/geist-font/license` (OFL-1.1). Repo has `OFL.txt`. Ship the OFL text and the copyright line. Do not sell the font alone. |
| Geist Mono (`geist_mono.ttf`) | OFL-1.1 | https://github.com/vercel/geist-font | Same repo and licence as Geist. |

Test only, not shipped in the app:

| Library | Version | Licence (SPDX) | Source | Notes |
| --- | --- | --- | --- | --- |
| JUnit 4 | 4.13.2 | EPL-1.0 | https://github.com/junit-team/junit4 | Test scope only, never in the APK. No obligation. |
| kotlinx-coroutines-test | 1.11.0 | Apache-2.0 | https://github.com/Kotlin/kotlinx.coroutines | Test scope only. |
| okhttp mockwebserver3 | 5.5.1 | Apache-2.0 | https://github.com/square/okhttp | Test scope only. |

## Obligations

- No dependency is copyleft (GPL, LGPL, AGPL, MPL). Nothing forces us to publish dusk bot source.
- MIT, BSD and Apache-2.0 all require that the licence text and copyright notice travel with binary distribution. Ship an Acknowledgements (or Licences) screen in each app that lists every shipped library above with its full licence text.
- Apache-2.0 also requires carrying any upstream NOTICE file. Check each Apache-2.0 library for a NOTICE and include it when present.
- The iOS acknowledgements must also cover the BSD-3 notice for highlight.js and the licence text for each bundled math font (GUST font licence, STIX font licence, and the OFL text for the OFL fonts).
- Android can generate the screen from Gradle metadata, or use a hand-kept NOTICE text bundled as an asset. Either is fine if it covers every row above.
- Do not use library or font names, or their authors' names, to endorse dusk bot (BSD-3 clause).
- Test-only libraries need no notice.
