package bot.dusk.mobile.ui.chat

import androidx.compose.ui.geometry.Offset
import bot.dusk.mobile.ui.theme.botFill
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SendFlightTest {
    private val fill = botFill(null, dark = false)

    private fun ready() = SendFlight().apply { fieldOrigin = Offset(60f, 900f); fieldOneLine = true }

    @Test fun plainOneLineTextFlies() {
        assertTrue(ready().launch("hello there ", fill))
    }

    @Test fun whatCannotFlyKeepsTheUsualEntrance() {
        assertFalse(SendFlight().launch("no field yet", fill))
        assertFalse(ready().apply { fieldOneLine = false }.launch("two\nlines", fill))
        assertFalse(ready().launch("a\nb", fill))
        assertFalse(ready().launch("   ", fill))
        assertFalse(ready().launch(" leading space", fill))
        assertFalse(ready().launch("x".repeat(SendFlight.MAX_LENGTH + 1), fill))
        assertFalse(ready().launch("😀", fill))
    }

    @Test fun onlyTheFirstMatchingRowIsClaimedAndHidden() {
        val f = ready()
        f.launch("hi ", fill)
        assertFalse(f.claim("other", "something else"))
        assertTrue(f.claim("s:1", "hi"))
        assertFalse(f.claim("s:2", "hi"))
        assertTrue(f.hides("s:1"))
        assertFalse(f.hides("s:2"))
    }

    @Test fun landingShowsTheRowAndClearingDropsTheTrip() {
        val f = ready()
        f.launch("hi", fill)
        f.claim("s:1", "hi")
        val trip = f.trip!!
        f.land(trip)
        assertFalse(f.hides("s:1"))
        f.clear(trip)
        assertNull(f.trip)
    }

    @Test fun aCancelledSendLetsItsWordsGo() {
        val f = ready()
        f.launch("hi", fill)
        f.cancel()
        assertNull(f.trip)
        assertFalse(f.claim("s:1", "hi"))
    }
}
