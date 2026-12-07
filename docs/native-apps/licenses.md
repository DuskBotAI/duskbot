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
| Coil 3 (coil-compose, coil-network-okhttp) | 3.6.3 | Apache-2.0 | https://github.com/coil-kt/coil | Declared in the toml but not referenced by any build file yet. Apply once wired. |
| multiplatform-markdown-renderer (m3, code, coil3) | 0.46.0 | Apache-2.0 | https://github.com/mikepenz/multiplatform-markdown-renderer | Declared in the toml but not referenced by any build file yet. Transitive deps when used: JetBrains/markdown (Apache-2.0) and SnipMeDev/Highlights (Apache-2.0), both read with gh. |
| telephoto | not declared | Apache-2.0 | https://github.com/saket/telephoto | Not in libs.versions.toml, so not a dependency today. Licence read with gh. Add a row with the version if it is added. |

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
