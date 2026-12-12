package bot.dusk.baselineprofile

import androidx.benchmark.macro.junit4.BaselineProfileRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import bot.dusk.perf.Dusk
import bot.dusk.perf.backGesture
import bot.dusk.perf.openChat
import bot.dusk.perf.openSettingsAndBack
import bot.dusk.perf.reachHome
import bot.dusk.perf.scrollTranscript
import bot.dusk.perf.searchFor
import bot.dusk.perf.toggleFolder
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * `ANDROID_SERIAL=emulator-5592 ./gradlew :app:generateBaselineProfile -Pandroid.testInstrumentationRunnerArguments.pairLink=...`
 * writes app/src/release/generated/baselineProfiles/{baseline,startup}-prof.txt. The startup profile (includeInStartupProfile)
 * covers launch to a loaded Home; the rest covers the screens people use right after.
 */
@RunWith(AndroidJUnit4::class)
class BaselineProfileGenerator {
    @get:Rule val rule = BaselineProfileRule()

    @Test fun startup() = rule.collect(packageName = Dusk.PKG, maxIterations = 8, stableIterations = 3, includeInStartupProfile = true) {
        pressHome()
        startActivityAndWait()
        device.reachHome()
    }

    @Test fun flows() = rule.collect(packageName = Dusk.PKG, maxIterations = 8, stableIterations = 3) {
        pressHome()
        startActivityAndWait()
        device.reachHome()
        device.openChat(Dusk.LONG_CHAT)
        device.scrollTranscript()
        device.backGesture()
        device.toggleFolder()
        device.searchFor("Tal")
        device.openSettingsAndBack()
    }
}
