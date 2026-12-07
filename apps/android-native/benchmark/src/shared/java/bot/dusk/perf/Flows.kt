package bot.dusk.perf

import android.os.SystemClock
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until

// the flows the benchmarks and the baseline profile generator walk; they find things by the app's own
// accessibility labels (content descriptions and text), so no test tags are needed in the app
object Dusk {
    const val PKG = "bot.dusk.mobile"
    const val SETTINGS = "You and settings"
    const val LONG_CHAT = "Longread"
    const val STREAM_CHAT = "Pulse"
    const val FOLDER = "Work"

    /** `-e pairLink duskbot://pair?...`: a fresh single-use link from the fixture, used only when the app has no place. */
    val pairLink: String? get() = InstrumentationRegistry.getArguments().getString("pairLink")
}

private fun UiDevice.anyOf(vararg texts: String): UiObject2? = texts.firstNotNullOfOrNull { findObject(By.text(it)) }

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
        anyOf("Allow", "Link")?.let { it.click(); waitForIdle(); continue }
        if (!fired && !atHome() && SystemClock.uptimeMillis() > firstLook) {
            val link = Dusk.pairLink ?: error("app is not linked and no pairLink argument was given")
            // no shell here: the link goes through as one argument, unquoted
            executeShellCommand("am start -a android.intent.action.VIEW -d $link ${Dusk.PKG}")
            fired = true
        }
        SystemClock.sleep(300)
    }
    error("never reached Home")
}

fun UiDevice.row(name: String): UiObject2 {
    val row = wait(Until.findObject(By.descStartsWith(name)), 15_000) ?: error("no row for $name")
    // a row low on the list sits under the floating search bar; bring it up first so the tap lands on the row
    if (row.visibleBounds.bottom < displayHeight * 3 / 4) return row
    findObjects(By.scrollable(true)).maxByOrNull { it.visibleBounds.height() }
        ?.apply { setGestureMargin(displayWidth / 5) }?.scroll(Direction.DOWN, 0.6f)
    waitForIdle(1_000)
    return findObject(By.descStartsWith(name)) ?: error("no row for $name after scrolling")
}

fun UiDevice.transcript(): UiObject2 {
    wait(Until.hasObject(By.desc("Back")), 15_000)
    // the chat's list is the biggest scrollable on screen
    val lists = wait(Until.findObjects(By.scrollable(true)), 15_000) ?: error("no transcript")
    return lists.maxBy { it.visibleBounds.height() }.also { it.setGestureMargin(displayWidth / 5) }
}

/** Home to a chat; returns once the chat is on screen and the push has settled. */
fun UiDevice.openChat(name: String) {
    row(name).click()
    wait(Until.hasObject(By.desc("Back")), 15_000) || error("chat $name did not open")
    waitForIdle(2_000)
}

/** A chat back to Home with the system back gesture (a left-edge swipe drives predictive back). */
fun UiDevice.backGesture() {
    val y = displayHeight / 2
    swipe(1, y, displayWidth * 3 / 4, y, 40)
    wait(Until.hasObject(By.desc(Dusk.SETTINGS)), 10_000)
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
    val list = transcript()
    // reverse layout: older messages are above, so fling up into history and back down
    repeat(3) { list.fling(Direction.UP, 6_000); waitForIdle(300) }
    repeat(3) { list.fling(Direction.DOWN, 6_000); waitForIdle(300) }
}

/** Sends one message and waits until the streamed reply has finished (the screen goes quiet). */
fun UiDevice.sendAndWaitForReply(text: String) {
    val field = wait(Until.findObject(By.descStartsWith("Message ")), 10_000) ?: error("no composer")
    field.click()
    field.text = text
    (wait(Until.findObject(By.desc("Send message")), 5_000) ?: error("no send button")).click()
    // the fixture streams a reply in about 3.5 to 5 s; the screen stays busy while words arrive
    SystemClock.sleep(4_000)
    waitForIdle(8_000)
    SystemClock.sleep(800)
}

fun UiDevice.toggleFolder(name: String = Dusk.FOLDER) {
    val header = wait(Until.findObject(By.text(name)), 10_000) ?: error("no folder $name")
    header.click(); waitForIdle(800)
    (findObject(By.text(name)) ?: header).click(); waitForIdle(800)
}

fun UiDevice.searchFor(query: String) {
    (wait(Until.findObject(By.text("Search")), 10_000) ?: error("no search")).click()
    val field = wait(Until.findObject(By.desc("Search chats")), 5_000) ?: error("no search field")
    field.text = query
    wait(Until.hasObject(By.descStartsWith("Tally")), 5_000)
    waitForIdle(800)
    (findObject(By.desc("Clear search")) ?: findObject(By.desc("Close search")))?.click()
    waitForIdle(500)
    findObject(By.desc("Close search"))?.click()
    waitForIdle(500)
    if (hasObject(By.desc("Search chats"))) pressBack()
    wait(Until.hasObject(By.descStartsWith("Nova")), 5_000)
}

fun UiDevice.openSettingsAndBack() {
    findObject(By.desc(Dusk.SETTINGS)).click()
    wait(Until.hasObject(By.text("Computers")), 10_000)
    waitForIdle(1_000)
    val list = findObjects(By.scrollable(true)).maxByOrNull { it.visibleBounds.height() }
    list?.setGestureMargin(displayWidth / 5)
    list?.fling(Direction.DOWN, 5_000)
    waitForIdle(500)
    pressBack()
    wait(Until.hasObject(By.desc(Dusk.SETTINGS)), 10_000)
    waitForIdle(1_000)
}
