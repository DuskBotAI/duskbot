package bot.dusk.benchmark

import androidx.benchmark.macro.BaselineProfileMode
import androidx.benchmark.macro.CompilationMode
import androidx.benchmark.macro.FrameTimingMetric
import androidx.benchmark.macro.MacrobenchmarkScope
import androidx.benchmark.macro.StartupMode
import androidx.benchmark.macro.junit4.MacrobenchmarkRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import bot.dusk.perf.Dusk
import bot.dusk.perf.backGesture
import bot.dusk.perf.backToHome
import bot.dusk.perf.openChat
import bot.dusk.perf.openSettingsAndBack
import bot.dusk.perf.reachHome
import bot.dusk.perf.scrollTranscript
import bot.dusk.perf.searchFor
import bot.dusk.perf.sendAndWaitForReply
import bot.dusk.perf.toggleFolder
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Frame timing for the main flows, each measured from a warm Home. Only the measure block is traced, so setup
 * (launching, opening the chat to scroll) does not count. Long and streaming chats come from the bench fixture:
 * Longread has 40 long markdown turns, Pulse starts empty and grows a turn per streaming iteration.
 * `-e compilation none` measures JIT only (a sideloaded APK before profiles); the default is the shipped baseline profile.
 */
@RunWith(AndroidJUnit4::class)
class InteractionBenchmark {
    @get:Rule val rule = MacrobenchmarkRule()

    @Test fun openChat() = frames(setup = { home() }) { device.openChat(Dusk.LONG_CHAT) }

    @Test fun scrollLongChat() = frames(setup = { home(); device.openChat(Dusk.LONG_CHAT) }) { device.scrollTranscript() }

    @Test fun streamReply() = frames(setup = { home(); device.openChat(Dusk.STREAM_CHAT) }) {
        device.sendAndWaitForReply("Plan Friday again, with the commands")
    }

    @Test fun backGestureToHome() = frames(setup = { home(); device.openChat(Dusk.LONG_CHAT) }) { device.backGesture() }

    @Test fun folderToggle() = frames(setup = { home() }) { device.toggleFolder() }

    @Test fun search() = frames(setup = { home() }) { device.searchFor("Tal") }

    @Test fun settings() = frames(setup = { home() }) { device.openSettingsAndBack() }

    private fun MacrobenchmarkScope.home() {
        startActivityAndWait()
        device.reachHome()
        device.backToHome()
    }

    private fun frames(setup: MacrobenchmarkScope.() -> Unit, measure: MacrobenchmarkScope.() -> Unit) = rule.measureRepeated(
        packageName = Dusk.PKG,
        metrics = listOf(FrameTimingMetric()),
        compilationMode = compilation(),
        startupMode = StartupMode.WARM,
        iterations = ITERATIONS,
        setupBlock = setup,
        measureBlock = measure,
    )

    private fun compilation(): CompilationMode =
        if (InstrumentationRegistry.getArguments().getString("compilation") == "none") CompilationMode.None()
        else CompilationMode.Partial(BaselineProfileMode.Require)
}
