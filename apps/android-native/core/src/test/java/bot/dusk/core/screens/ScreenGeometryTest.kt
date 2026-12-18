package bot.dusk.core.screens

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ScreenGeometryTest {
    private val page = Extent(1280f, 800f)
    private val portrait = Extent(1080f, 1500f)
    private val landscape = Extent(2400f, 1080f)

    private fun near(expected: Float, actual: Float, eps: Float = 0.01f) = assertEquals(expected, actual, eps)

    @Test fun portraitLetterboxesTopAndBottom() {
        val fit = ScreenGeometry.fit(page, portrait)
        near(1080f / 1280f, fit.scale)
        near(0f, fit.left)
        near((1500f - 800f * fit.scale) / 2f, fit.top)
    }

    @Test fun landscapeLetterboxesLeftAndRight() {
        val fit = ScreenGeometry.fit(page, landscape)
        near(1080f / 800f, fit.scale)
        near((2400f - 1280f * fit.scale) / 2f, fit.left)
        near(0f, fit.top)
    }

    @Test fun touchAndDrawAreInverseUnzoomed() {
        for (frame in listOf(portrait, landscape)) {
            val fit = ScreenGeometry.fit(page, frame)
            for (r in listOf(Point(0f, 0f), Point(640f, 400f), Point(1279f, 799f), Point(37.5f, 512.25f))) {
                val s = ScreenGeometry.toScreen(r.x, r.y, fit, ScreenView.FIT)
                val back = ScreenGeometry.toRemote(s.x, s.y, fit, ScreenView.FIT, page)!!
                near(r.x, back.x); near(r.y, back.y)
            }
        }
    }

    @Test fun touchAndDrawAreInverseZoomed() {
        val fit = ScreenGeometry.fit(page, portrait)
        val view = ScreenGeometry.zoom(ScreenView.FIT, 2.5f, 400f, 900f, 0f, 0f, fit, portrait)
        near(2.5f, view.scale)
        for (r in listOf(Point(300f, 300f), Point(512f, 640f))) {
            val s = ScreenGeometry.toScreen(r.x, r.y, fit, view)
            val back = ScreenGeometry.toRemote(s.x, s.y, fit, view, page)!!
            near(r.x, back.x); near(r.y, back.y)
        }
    }

    @Test fun letterboxBarIsOutsideThePicture() {
        val fit = ScreenGeometry.fit(page, portrait)
        assertNull(ScreenGeometry.toRemote(500f, fit.top - 20f, fit, ScreenView.FIT, page, clamp = false))
        val clamped = ScreenGeometry.toRemote(500f, fit.top - 20f, fit, ScreenView.FIT, page)!!
        near(0f, clamped.y)
    }

    @Test fun aTapAtTheDrawnCellCentreLandsInTheCell() {
        // a 68x34 css cell centred at (753, 216) on the page, in a landscape phone with its letterbox
        val fit = ScreenGeometry.fit(page, landscape)
        val drawn = ScreenGeometry.toScreen(753f, 216f, fit, ScreenView.FIT)
        val hit = ScreenGeometry.toRemote(drawn.x, drawn.y, fit, ScreenView.FIT, page)!!
        near(753f, hit.x); near(216f, hit.y)
    }

    @Test fun pinchKeepsThePointUnderTheFingers() {
        val fit = ScreenGeometry.fit(page, portrait)
        val before = ScreenGeometry.toRemote(600f, 750f, fit, ScreenView.FIT, page)!!
        val view = ScreenGeometry.zoom(ScreenView.FIT, 2f, 600f, 750f, 0f, 0f, fit, portrait)
        val after = ScreenGeometry.toRemote(600f, 750f, fit, view, page)!!
        near(before.x, after.x, 0.5f); near(before.y, after.y, 0.5f)
    }

    @Test fun zoomedViewNeverShowsPastThePictureAndUnfilledAxisStaysCentred() {
        val fit = ScreenGeometry.fit(page, portrait)
        val view = ScreenGeometry.clampView(ScreenView(2f, 5000f, 5000f), fit, portrait)
        // x overfills at 2x: the picture's left edge sits at the frame's left
        near(0f, view.x + fit.left * view.scale)
        // y: 800*0.84*2 = 1350 < 1500, so it stays centred
        near((1500f - fit.height * 2f) / 2f, view.y + fit.top * 2f)
        val out = ScreenGeometry.clampView(ScreenView(9f, 0f, 0f), fit, portrait)
        near(MAX_ZOOM, out.scale)
        val back = ScreenGeometry.clampView(ScreenView(0.3f, 99f, 99f), fit, portrait)
        assertEquals(ScreenView.FIT, back)
    }

    @Test fun trackpadMovesOneToOneOnTheGlass() {
        val fit = ScreenGeometry.fit(page, portrait)
        val view = ScreenView(2f, -100f, -50f)
        val c = ScreenGeometry.moveCursor(Point(500f, 400f), 30f, -12f, fit, view, page)
        val a = ScreenGeometry.toScreen(500f, 400f, fit, view)
        val b = ScreenGeometry.toScreen(c.x, c.y, fit, view)
        near(30f, b.x - a.x); near(-12f, b.y - a.y)
    }

    @Test fun followKeepsTheCursorInsideTheMargin() {
        val fit = ScreenGeometry.fit(page, portrait)
        val view = ScreenGeometry.clampView(ScreenView(3f, 0f, 0f), fit, portrait)
        val next = ScreenGeometry.follow(view, Point(1100f, 400f), fit, portrait, 36f)
        near(portrait.width - 36f, ScreenGeometry.toScreen(1100f, 400f, fit, next).x)
        // at the picture's own edge the clamp wins: nothing past the page is shown
        val edge = ScreenGeometry.follow(view, Point(1279f, 400f), fit, portrait, 36f)
        near(portrait.width - fit.width * 3f, edge.x)
    }

    @Test fun frameSizeCorrectsAWindowSizedMetadata() {
        assertEquals(Extent(1280f, 800f), ScreenGeometry.browserFrameSize(1280, 800, 1280, 800))
        assertEquals(Extent(1280f, 577f), ScreenGeometry.browserFrameSize(1280, 577, 1280, 720))
        assertEquals(Extent(1280f, 800f), ScreenGeometry.browserFrameSize(640, 400, 1280, 800))
    }

    @Test fun readsJpegSize() {
        // SOI, APP0 (len 4), SOF0 with height 0x0320 (800) and width 0x0500 (1280)
        val bytes = byteArrayOf(
            0xff.toByte(), 0xd8.toByte(), 0xff.toByte(), 0xe0.toByte(), 0, 4, 0, 0,
            0xff.toByte(), 0xc0.toByte(), 0, 17, 8, 0x03, 0x20, 0x05, 0x00, 3, 0, 0, 0, 0, 0,
        )
        assertEquals(1280 to 800, ScreenGeometry.jpegSize(bytes))
    }
}
