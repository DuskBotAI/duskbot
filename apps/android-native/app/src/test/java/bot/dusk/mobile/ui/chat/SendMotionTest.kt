package bot.dusk.mobile.ui.chat

import androidx.compose.ui.geometry.Rect
import bot.dusk.mobile.ui.theme.botFill
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SendMotionTest {
    private val fill = botFill(null, dark = false)

    private fun armed() = SendMotion().apply {
        field = Rect(60f, 900f, 700f, 940f)
        fieldOneLine = true
        arm(listOf(row("a", false), row("b", true)))
    }

    private fun row(key: String, mine: Boolean) = ChatRow(
        key = key, id = key, mine = mine, text = "x", attachments = emptyList(), sendId = null, status = null,
        groupStart = false, at = 0L,
    )

    @Test fun plainOneLineTextFlies() {
        assertTrue(armed().fly("hello there ", fill))
    }

    @Test fun whatSkipsTheWordsStillJumpsAndSlides() {
        assertFalse(SendMotion().fly("not armed", fill))
        assertFalse(armed().apply { fieldOneLine = false }.fly("two lines", fill))
        assertFalse(armed().fly("a\nb", fill))
        assertFalse(armed().fly("   ", fill))
        assertFalse(armed().fly(" leading space", fill))
        assertFalse(armed().fly("😀", fill))
        val m = armed()
        m.fly("😀", fill)
        assertTrue(m.busy)
        assertTrue(m.claim("s:1", "😀"))
        assertFalse(m.hides("s:1"))
    }

    @Test fun onlyTheSentRowIsClaimedAndHidden() {
        val m = armed()
        m.fly("hi ", fill)
        assertFalse(m.claim("other", "something else"))
        assertTrue(m.claim("s:1", "hi"))
        assertFalse(m.claim("s:2", "hi"))
        assertTrue(m.hides("s:1"))
        assertFalse(m.hides("s:2"))
    }

    @Test fun theTranscriptHoldsStillWhileASendMoves() {
        val m = armed()
        assertEquals(listOf("a", "b"), m.admit(listOf(row("a", false), row("b", true))).map { it.key })
        val first = m.admit(listOf(row("a", false), row("b", true), row("s:1", true)))
        assertEquals(listOf("a", "b", "s:1"), first.map { it.key })
        // a status change and a reply inside the flight change nothing on screen
        val later = listOf(row("a", false), row("b", true), row("s:1", true).copy(text = "y"), row("reply", false))
        assertTrue(m.admit(later) === first)
        m.finish()
        assertEquals(later, m.admit(later))
    }

    @Test fun finishingShowsTheRowAndRestoresTheList() {
        val m = armed()
        m.fly("hi", fill)
        m.claim("s:1", "hi")
        m.finish()
        assertFalse(m.busy)
        assertNull(m.ghost)
        assertFalse(m.hides("s:1"))
        assertEquals(0f, m.listOffset())
    }

    @Test fun cancelLetsTheWordsGo() {
        val m = armed()
        m.fly("hi", fill)
        m.cancel()
        assertNull(m.ghost)
        assertFalse(m.claim("s:1", "hi"))
    }

    @Test fun curvesRunZeroToOneAndTheFillLeads() {
        listOf(SendMotion::easeY, SendMotion::easeX).forEach { ease ->
            assertEquals(0f, ease(0f), 0.001f)
            assertEquals(1f, ease(1f), 0.001f)
            val s = (0..50).map { ease(it / 50f) }
            assertTrue(s.zipWithNext().all { (a, b) -> b >= a - 1e-4f })
        }
        // x runs ahead of y so the path arcs, but with no lurch: under a quarter of the way after the first 60fps frame
        assertTrue(SendMotion.easeX(0.2f) > SendMotion.easeY(0.2f))
        assertTrue(SendMotion.easeX(16f / SendMotion.DURATION_MS) < 0.25f)
        assertEquals(0f, SendMotion.bloomAt(0f), 0.0001f)
        assertEquals(1f, SendMotion.bloomAt(SendMotion.BLOOM_MS.toFloat()), 0.0001f)
        assertEquals(1f, SendMotion.scale(0f, 0f), 0.0001f)
        assertEquals(0.96f, SendMotion.scale(1f, 0f), 0.0001f)
        assertEquals(1f, SendMotion.scale(1f, 1f), 0.0001f)
    }
}
