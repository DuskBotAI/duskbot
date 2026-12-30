package bot.dusk.benchmark

import androidx.benchmark.macro.BaselineProfileMode
import androidx.benchmark.macro.CompilationMode
import androidx.benchmark.macro.FrameTimingMetric
import androidx.benchmark.macro.StartupMode
import androidx.benchmark.macro.StartupTimingMetric
import androidx.benchmark.macro.junit4.MacrobenchmarkRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import bot.dusk.perf.Dusk
import bot.dusk.perf.reachHome
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Cold and warm start to a loaded Home. TTID is the first frame; TTFD is Home's reportFullyDrawn, called once the chat
 * list has loaded. `none` is JIT only (what a fresh store install gets before profiles); `baselineProfile` is with the
 * app's shipped profile, which profileinstaller applies on a real install.
 */
@RunWith(AndroidJUnit4::class)
class StartupBenchmark {
    @get:Rule val rule = MacrobenchmarkRule()

    @Test fun coldNone() = start(StartupMode.COLD, CompilationMode.None())
    @Test fun coldBaselineProfile() = start(StartupMode.COLD, CompilationMode.Partial(BaselineProfileMode.Require))
    @Test fun warmBaselineProfile() = start(StartupMode.WARM, CompilationMode.Partial(BaselineProfileMode.Require))

    private fun start(mode: StartupMode, compilation: CompilationMode) = rule.measureRepeated(
        packageName = Dusk.PKG,
        metrics = listOf(StartupTimingMetric(), FrameTimingMetric()),
        compilationMode = compilation,
        startupMode = mode,
        iterations = ITERATIONS,
        setupBlock = { pressHome() },
    ) {
        startActivityAndWait()
        device.reachHome()
    }
}

internal const val ITERATIONS = 10
