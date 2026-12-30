package bot.dusk.mobile.perf

import android.app.Activity
import android.app.Application
import android.content.ContentProvider
import android.content.ContentValues
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.ViewGroup
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.metrics.performance.JankStats
import androidx.metrics.performance.PerformanceMetricsState

/**
 * Debug only: JankStats on every activity, logged per screen under `adb logcat -s DuskJank`.
 * Started from a debug-manifest provider so no app code changes. The screen comes from what is on screen (the chat's
 * transcript, Home's settings disc, Settings' sections), checked twice a second; each screen change and every 5 s
 * logs frames, janky frames and the worst frame for the screen that was showing.
 */
class JankStatsHook : ContentProvider() {
    override fun onCreate(): Boolean {
        (context?.applicationContext as? Application)?.registerActivityLifecycleCallbacks(Callbacks)
        return true
    }

    private object Callbacks : Application.ActivityLifecycleCallbacks {
        private val tracked = HashMap<Activity, Tracker>()
        override fun onActivityResumed(activity: Activity) { tracked.getOrPut(activity) { Tracker(activity) }.resume() }
        override fun onActivityPaused(activity: Activity) { tracked[activity]?.pause() }
        override fun onActivityDestroyed(activity: Activity) { tracked.remove(activity)?.pause() }
        override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit
        override fun onActivityStarted(activity: Activity) = Unit
        override fun onActivityStopped(activity: Activity) = Unit
        override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit
    }

    private class Tracker(private val activity: Activity) {
        private val main = Handler(Looper.getMainLooper())
        private val name = activity.javaClass.simpleName
        private var screen = "starting"
        private var frames = 0
        private var janky = 0
        private var worstMs = 0L
        private var lastFlush = System.nanoTime()
        private val stats: JankStats = JankStats.createAndTrack(activity.window) { frame ->
            frames++
            val ms = frame.frameDurationUiNanos / 1_000_000
            if (ms > worstMs) worstMs = ms
            if (frame.isJank) {
                janky++
                Log.d(TAG, "jank $screen ${ms}ms ${frame.states.joinToString { "${it.key}=${it.value}" }}")
            }
        }
        private val holder = PerformanceMetricsState.getHolderForHierarchy(activity.window.decorView)
        private val poll = object : Runnable {
            override fun run() {
                val now = classify(activity.window.decorView)
                if (now != screen || System.nanoTime() - lastFlush > 5_000_000_000L) flush()
                if (now != screen) { screen = now; holder.state?.putState("screen", now) }
                main.postDelayed(this, 500)
            }
        }

        fun resume() { stats.isTrackingEnabled = true; main.post(poll) }
        fun pause() { flush(); stats.isTrackingEnabled = false; main.removeCallbacks(poll) }

        private fun flush() {
            if (frames > 0) {
                val pct = janky * 100.0 / frames
                Log.i(TAG, "$name screen=$screen frames=$frames janky=$janky (${"%.1f".format(pct)}%) worst=${worstMs}ms")
            }
            frames = 0; janky = 0; worstMs = 0; lastFlush = System.nanoTime()
        }
    }

    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?) = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?) = 0

    private companion object {
        const val TAG = "DuskJank"

        fun classify(root: View): String {
            val compose = findCompose(root) ?: return "other"
            val tags = HashSet<String>()
            val descs = HashSet<String>()
            val texts = HashSet<String>()
            fun walk(node: SemanticsNode) {
                node.config.getOrNull(SemanticsProperties.TestTag)?.let(tags::add)
                node.config.getOrNull(SemanticsProperties.ContentDescription)?.forEach(descs::add)
                node.config.getOrNull(SemanticsProperties.Text)?.forEach { texts.add(it.text) }
                node.children.forEach(::walk)
            }
            try { walk(compose.semanticsOwner.unmergedRootSemanticsNode) } catch (_: Exception) {}
            return when {
                "streaming" in tags -> "chat/streaming"
                "transcript" in tags -> "chat"
                "Search chats" in descs -> "home/search"
                "You and settings" in descs -> "home"
                "Computers" in texts || "This phone" in texts -> "settings"
                else -> "onboarding/other"
            }
        }

        fun findCompose(view: View): ViewRootForTest? {
            if (view is ViewRootForTest) return view
            if (view is ViewGroup) for (i in 0 until view.childCount) findCompose(view.getChildAt(i))?.let { return it }
            return null
        }
    }
}
