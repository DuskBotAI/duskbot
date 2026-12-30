package bot.dusk.core.screens

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class ScreenPadTest {
    private val page = Extent(1280f, 800f)
    private val frame = Extent(1080f, 1500f)
    private lateinit var pad: ScreenPad

    @Before fun setUp() {
        pad = ScreenPad(PadTuning.forDensity(2.625f))
        pad.setFrame(frame)
        pad.setRemote(page)
    }

    private fun mice(out: PadOutput) = out.events.filterIsInstance<RemoteEvent.Mouse>()
    private fun near(e: Float, a: Float) = assertEquals(e, a, 0.01f)

    @Test fun directTapClicksTheDrawnPixel() {
        val target = ScreenGeometry.toScreen(753f, 216f, pad.fit, pad.view)
        pad.down(0, target.x, target.y, 0)
        val out = pad.up(0, 90)
        val m = mice(out)
        assertEquals(listOf("mouseMoved", "mousePressed", "mouseReleased"), m.map { it.type })
        m.forEach { near(753f, it.x); near(216f, it.y) }
        assertEquals("left", m[1].button)
        assertEquals(1, m[1].clickCount)
        assertEquals(PadFeedback.Light, out.feedback)
    }

    @Test fun directTapInsideTheSlopStillClicksWhereLifted() {
        val p = ScreenGeometry.toScreen(400f, 300f, pad.fit, pad.view)
        pad.down(0, p.x, p.y, 0)
        assertTrue(pad.move(0, p.x + 8f, p.y + 5f, 40).events.isEmpty())
        val m = mice(pad.up(0, 80))
        near(400f + 8f / pad.fit.scale, m[1].x)
    }

    @Test fun directTapOnTheLetterboxDoesNothing() {
        pad.down(0, 500f, pad.fit.top - 40f, 0)
        assertTrue(pad.up(0, 50).events.isEmpty())
    }

    @Test fun secondTapNearbyIsADoubleClick() {
        val p = ScreenGeometry.toScreen(300f, 300f, pad.fit, pad.view)
        pad.down(0, p.x, p.y, 0); pad.up(0, 60)
        pad.down(1, p.x + 3f, p.y, 200)
        val m = mice(pad.up(1, 260))
        assertEquals(2, m[1].clickCount)
        pad.down(2, p.x, p.y, 2000)
        assertEquals(1, mice(pad.up(2, 2050))[1].clickCount)
    }

    @Test fun directDragPressesAtTheStartPoint() {
        val p = ScreenGeometry.toScreen(200f, 200f, pad.fit, pad.view)
        pad.down(0, p.x, p.y, 0)
        val start = mice(pad.move(0, p.x + 60f, p.y, 30))
        assertEquals("mousePressed", start[1].type)
        near(200f, start[1].x)
        near(200f + 60f / pad.fit.scale, start[2].x)
        val end = mice(pad.up(0, 120))
        assertEquals("mouseReleased", end.single().type)
    }

    @Test fun stillHoldRightClicksInDirectMode() {
        val p = ScreenGeometry.toScreen(640f, 400f, pad.fit, pad.view)
        pad.down(0, p.x, p.y, 0)
        assertEquals(420L, pad.holdDueAt())
        val out = pad.hold(420)
        assertEquals("right", mice(out)[1].button)
        assertEquals(PadFeedback.Medium, out.feedback)
        assertTrue(pad.up(0, 600).events.isEmpty())
    }

    @Test fun twoFingerTapRightClicks() {
        val p = ScreenGeometry.toScreen(640f, 400f, pad.fit, pad.view)
        pad.down(0, p.x - 50f, p.y, 0); pad.down(1, p.x + 50f, p.y, 10)
        pad.up(0, 100)
        val m = mice(pad.up(1, 120))
        assertEquals("right", m[1].button)
        near(640f, m[1].x)
    }

    @Test fun twoFingersScrollNaturally() {
        val p = ScreenGeometry.toScreen(640f, 400f, pad.fit, pad.view)
        pad.down(0, p.x - 50f, p.y, 0); pad.down(1, p.x + 50f, p.y, 0)
        var wheel = 0f
        for (i in 1..10) {
            pad.move(0, p.x - 50f, p.y - i * 20f, i * 16L).events.filterIsInstance<RemoteEvent.Wheel>().forEach { wheel += it.deltaY }
            pad.move(1, p.x + 50f, p.y - i * 20f, i * 16L).events.filterIsInstance<RemoteEvent.Wheel>().forEach { wheel += it.deltaY }
        }
        assertTrue("fingers up scroll the page down", wheel > 0f)
    }

    @Test fun pinchZoomsAndPanFollows() {
        val c = Point(540f, 750f)
        pad.down(0, c.x - 100f, c.y, 0); pad.down(1, c.x + 100f, c.y, 0)
        for (i in 1..10) { pad.move(0, c.x - 100f - i * 15f, c.y, i * 16L); pad.move(1, c.x + 100f + i * 15f, c.y, i * 16L) }
        assertTrue(pad.view.scale > 2f)
        pad.up(0, 400); pad.up(1, 400)
        val target = ScreenGeometry.toScreen(700f, 380f, pad.fit, pad.view)
        pad.down(2, target.x, target.y, 1000)
        val m = mice(pad.up(2, 1050))
        near(700f, m[1].x); near(380f, m[1].y)
    }

    @Test fun trackpadMovesTheCursorAndClicksAtIt() {
        pad.setMode(PadMode.Trackpad)
        val start = pad.cursor!!
        pad.down(0, 100f, 100f, 0)
        pad.move(0, 150f, 100f, 20)
        pad.move(0, 190f, 130f, 40)
        pad.up(0, 60)
        val moved = pad.cursor!!
        near(start.x + 90f / pad.fit.scale, moved.x)
        near(start.y + 30f / pad.fit.scale, moved.y)
        pad.down(1, 900f, 1300f, 500)
        val m = mice(pad.up(1, 560))
        assertEquals(listOf("mouseMoved", "mousePressed", "mouseReleased"), m.map { it.type })
        m.forEach { near(moved.x, it.x); near(moved.y, it.y) }
    }

    @Test fun trackpadDoubleTap() {
        pad.setMode(PadMode.Trackpad)
        pad.down(0, 10f, 10f, 0); pad.up(0, 50)
        pad.down(0, 30f, 40f, 200)
        assertEquals(2, mice(pad.up(0, 250))[1].clickCount)
    }

    @Test fun trackpadHoldDragsAndReleases() {
        pad.setMode(PadMode.Trackpad)
        pad.down(0, 100f, 100f, 0)
        val press = mice(pad.hold(420))
        assertEquals("mousePressed", press.last().type)
        val drag = mice(pad.move(0, 160f, 100f, 500))
        assertEquals("left", drag.single().button)
        assertEquals("mouseReleased", mice(pad.up(0, 600)).single().type)
    }

    @Test fun switchingModesLetsGoOfAHeldButton() {
        pad.setMode(PadMode.Trackpad)
        pad.down(0, 100f, 100f, 0)
        pad.hold(420)
        assertEquals("mouseReleased", mice(pad.setMode(PadMode.Direct)).single().type)
    }

    @Test fun cursorStaysOnThePage() {
        pad.setMode(PadMode.Trackpad)
        pad.down(0, 0f, 0f, 0)
        pad.move(0, -5000f, 9000f, 20)
        near(0f, pad.cursor!!.x); near(799f, pad.cursor!!.y)
    }

    @Test fun wheelStepsCarryTheRest() {
        val (steps, rest) = ScreenPad.wheelSteps(0f, -40f, 18f)
        assertEquals(2, steps)
        near(4f, rest)
    }
}
