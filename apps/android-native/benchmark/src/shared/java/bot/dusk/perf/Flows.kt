package bot.dusk.perf

import android.os.SystemClock
import android.util.Log
import java.util.regex.Pattern
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.By
import androidx.test.uiautomator.StaleObjectException
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until

// the flows the benchmarks and the baseline profile generator walk; they find things by the app's own
// accessibility labels (content descriptions and text), so no test tags are needed in the app
object Dusk {
    /** The app under test: the beta by default, as the build (`-e appId bot.dusk.mobile` for a store build). */
    val PKG: String get() = InstrumentationRegistry.getArguments().getString("appId") ?: "bot.dusk.mobile.beta"
    const val SETTINGS = "You and settings"
    const val LONG_CHAT = "Longread"
    const val STREAM_CHAT = "Pulse"
    const val FOLDER = "Work"

    /** `-e pairLink duskbot://pair?...`: a fresh single-use link from the fixture, used only when the app has no place. */
    val pairLink: String? get() = InstrumentationRegistry.getArguments().getString("pairLink")
}

private fun UiDevice.anyOf(vararg texts: String): UiObject2? = texts.firstNotNullOfOrNull { findObject(By.text(it)) }

/** Finds and taps [selector], again if Compose replaced the node between the find and the tap. */
fun UiDevice.tap(selector: BySelector, what: String) {
    repeat(3) {
        val o = wait(Until.findObject(selector), 10_000) ?: error("no $what; on screen: ${onScreen()}")
        try { o.click(); return } catch (_: StaleObjectException) { waitForIdle(300) }
    }
    error("$what kept changing under the tap")
}

/** What is on screen, for failure messages. */
fun UiDevice.onScreen(): String =
    findObjects(By.pkg(Dusk.PKG)).mapNotNull { o -> (o.contentDescription ?: o.text)?.take(40)?.let { if (o.isScrollable) "[scroll] $it" else it } }
        .distinct().take(25).joinToString(" | ")

fun UiDevice.atHome(): Boolean = hasObject(By.desc(Dusk.SETTINGS))

/** Waits for Home, linking the app through the pairing deep link (and its confirm sheets) when it has no place yet. */
fun UiDevice.reachHome(timeoutMs: Long = 90_000) {
    val until = SystemClock.uptimeMillis() + timeoutMs
    var fired = false
    val firstLook = SystemClock.uptimeMillis() + 6_000
    while (SystemClock.uptimeMillis() < until) {
        if (atHome() && !hasObject(By.text("Before you chat"))) {
            // the list itself, not just the bar
            if (wait(Until.hasObject(By.descStartsWith("Nova")), 20_000)) return
        }
        val answer = anyOf("Allow", "Link")
        if (answer != null) {
            try { answer.click() } catch (_: StaleObjectException) {}
            waitForIdle()
            continue
        }
        if (!fired && !atHome() && SystemClock.uptimeMillis() > firstLook) {
            val link = Dusk.pairLink ?: error("app is not linked and no pairLink argument was given")
            // no shell here: the link goes through as one argument, unquoted
            executeShellCommand("am start -a android.intent.action.VIEW -d $link ${Dusk.PKG}")
            fired = true
        }
        SystemClock.sleep(300)
    }
    error("never reached Home; on screen: ${onScreen()}")
}

fun UiDevice.row(name: String): UiObject2 {
    // a list keeps only the rows in view in the tree: a row further down is scrolled to, a slow drag at a time
    var row = wait(Until.findObject(By.descStartsWith(name)), 5_000)
    repeat(8) {
        if (row != null) return@repeat
        swipe(displayWidth / 2, displayHeight * 3 / 5, displayWidth / 2, displayHeight / 4, 120)
        waitForIdle(1_000)
        row = findObject(By.descStartsWith(name))
    }
    val found = row ?: error("no row for $name; on screen: ${onScreen()}")
    // a row low on the list sits under the floating search bar; bring it up first so the tap lands on the row
    if (found.visibleBounds.bottom < displayHeight * 3 / 4) return found
    // drag in the middle of the list; a scroll from the list's own edges starts on the bars and does nothing
    // slow, so the list does not fling on and swallow the tap that follows
    swipe(displayWidth / 2, displayHeight * 3 / 5, displayWidth / 2, displayHeight / 4, 120)
    waitForIdle(1_500)
    // at the list's end the drag only stretches it, and a tap while the stretch settles stops it instead of clicking
    SystemClock.sleep(800)
    return findObject(By.descStartsWith(name)) ?: error("no row for $name after scrolling")
}

fun UiDevice.transcript(): UiObject2 {
    wait(Until.hasObject(By.desc("Back")), 15_000)
    // the chat's list is the biggest scrollable on screen; Compose may swap the node while we look, so look again
    repeat(5) {
        try {
            val lists = wait(Until.findObjects(By.scrollable(true)), 15_000) ?: error("no transcript; on screen: ${onScreen()}")
            return lists.maxBy { it.visibleBounds.height() }.also { it.setGestureMargin(displayWidth / 5) }
        } catch (_: StaleObjectException) { waitForIdle(300) }
    }
    error("no stable transcript")
}

/** Home to a chat; returns once the chat is on screen and the push has settled. */
fun UiDevice.openChat(name: String) {
    repeat(3) {
        try { row(name).click() } catch (_: StaleObjectException) { return@repeat }
        if (wait(Until.hasObject(By.desc("Back")), 8_000)) { waitForIdle(2_000); return }
    }
    error("chat $name did not open; on screen: ${onScreen()}")
}

/** A chat back to Home with the system back gesture (a left-edge swipe drives predictive back). */
fun UiDevice.backGesture() {
    val y = displayHeight / 2
    swipe(0, y, displayWidth * 3 / 4, y, 60)
    // an edge swipe the system did not take as back (it happens on a busy emulator) falls back to the key
    if (!wait(Until.hasObject(By.desc(Dusk.SETTINGS)), 4_000)) {
        Log.w("DuskPerf", "back swipe missed; pressing back")
        pressBack()
        wait(Until.hasObject(By.desc(Dusk.SETTINGS)), 10_000) || error("back did not reach Home; on screen: ${onScreen()}")
    }
    waitForIdle(2_000)
}

fun UiDevice.backToHome() {
    repeat(4) {
        if (atHome() && !hasObject(By.desc("Back"))) return
        pressBack()
        waitForIdle(1_000)
    }
}

fun UiDevice.scrollTranscript() {
    // reverse layout: older messages are above, so fling up into history and back down
    repeat(3) { flingTranscript(Direction.UP) }
    repeat(3) { flingTranscript(Direction.DOWN) }
}

private fun UiDevice.flingTranscript(direction: Direction) {
    repeat(3) {
        try { transcript().fling(direction, 6_000); waitForIdle(300); return } catch (_: StaleObjectException) { waitForIdle(300) }
    }
}

/** Sends one message and waits until the streamed reply has finished (the screen goes quiet). */
fun UiDevice.sendAndWaitForReply(text: String) {
    retryStale {
        val field = wait(Until.findObject(By.desc(Pattern.compile("(Message|Ask) .*"))), 10_000) ?: error("no composer; on screen: ${onScreen()}")
        field.click()
        // the focused field is a separate EditText node; the labelled node is only its placeholder
        val edit = wait(Until.findObject(By.clazz("android.widget.EditText")), 3_000) ?: field
        edit.text = text
    }
    tap(By.desc("Send message"), "send button")
    // the fixture streams a reply in about 3.5 to 5 s; the screen stays busy while words arrive
    SystemClock.sleep(4_000)
    waitForIdle(8_000)
    SystemClock.sleep(800)
}

fun UiDevice.toggleFolder(name: String = Dusk.FOLDER) {
    // folding moves the header while the rows slide; the second tap waits for it to land, or it opens the chat below
    tap(By.text(name), "folder $name"); waitForIdle(800); SystemClock.sleep(600)
    tap(By.text(name), "folder $name"); waitForIdle(800); SystemClock.sleep(600)
}

fun UiDevice.searchFor(query: String) {
    // older Home has a "Search" text pill, newer Home a "Search" icon button
    tap(if (hasObject(By.text("Search"))) By.text("Search") else By.desc("Search"), "search")
    retryStale { (wait(Until.findObject(By.desc("Search chats")), 5_000) ?: error("no search field")).text = query }
    wait(Until.hasObject(By.descStartsWith("Tally")), 5_000)
    waitForIdle(800)
    // clear, then close
    if (hasObject(By.desc("Clear search"))) tap(By.desc("Clear search"), "clear search")
    waitForIdle(500)
    if (hasObject(By.desc("Close search"))) tap(By.desc("Close search"), "close search")
    // never the back key here: with search already closed it would leave the app
    wait(Until.gone(By.desc("Search chats")), 3_000)
    wait(Until.hasObject(By.descStartsWith("Nova")), 5_000)
}

/** Runs [block] again when Compose replaced the node it held. */
fun UiDevice.retryStale(block: () -> Unit) {
    repeat(3) { try { block(); return } catch (_: StaleObjectException) { waitForIdle(300) } }
    block()
}

fun UiDevice.openSettingsAndBack() {
    tap(By.desc(Dusk.SETTINGS), "settings button")
    wait(Until.hasObject(By.text(Pattern.compile("This phone|Appearance"))), 10_000) || error("settings did not open; on screen: ${onScreen()}")
    waitForIdle(1_000)
    // a fling down the sections and back, dragged in the middle of the screen (settings recomposes as it opens)
    val x = displayWidth / 2
    swipe(x, displayHeight * 3 / 4, x, displayHeight / 4, 8)
    waitForIdle(800)
    swipe(x, displayHeight / 4, x, displayHeight * 3 / 4, 8)
    waitForIdle(800)
    pressBack()
    wait(Until.hasObject(By.desc(Dusk.SETTINGS)), 10_000)
    waitForIdle(1_000)
}
