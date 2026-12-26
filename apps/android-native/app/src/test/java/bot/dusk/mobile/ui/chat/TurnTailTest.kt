package bot.dusk.mobile.ui.chat

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TurnTailTest {
    @Test fun quietBeatIsDrawnPerTurnInsideItsRange() {
        val draws = (0 until 200).map { TurnTail.quietFor("turn-$it|quiet") }
        assertTrue(draws.all { it in TurnTail.QUIET_MIN_MS until TurnTail.QUIET_MAX_MS })
        assertTrue(draws.toSet().size > 50)
        assertEquals(TurnTail.quietFor("same"), TurnTail.quietFor("same"))
    }

    @Test fun quietBeatMatchesTheDesktopDraw() {
        // FNV-1a over "abc" is 0x1a47e90b; 440920331 % 800 = 331
        assertEquals(1_800L + 331L, TurnTail.quietFor("abc"))
    }

    @Test fun aLandedReplyHidesTheLineForASecondAndAHalfUnlessAStepIsNamed() {
        assertTrue(TurnTail.replyHidesLine(0, quietPhase = true))
        assertTrue(TurnTail.replyHidesLine(1_499, quietPhase = true))
        assertFalse(TurnTail.replyHidesLine(1_500, quietPhase = true))
        assertFalse(TurnTail.replyHidesLine(200, quietPhase = false))
        assertFalse(TurnTail.replyHidesLine(null, quietPhase = true))
    }

    @Test fun theTurnStartsAtTheSendFromHere() {
        val clock = TurnClock()
        assertEquals(1_000L, clock.since(true, null, sentAt = 1_000, placeAt = null, now = 1_010))
        // the place's turn id arriving later keeps the start
        assertEquals(1_000L, clock.since(true, "t1", sentAt = 1_000, placeAt = 1_400, now = 1_600))
        assertNull(clock.since(false, null, sentAt = 1_000, placeAt = null, now = 9_000))
    }

    @Test fun aTurnOpenedMidwayStartsAtThePlacesStartAndANextTurnStartsAgain() {
        val clock = TurnClock()
        assertEquals(500L, clock.since(true, "t1", sentAt = null, placeAt = 500, now = 4_000))
        assertEquals(500L, clock.since(true, "t1", sentAt = null, placeAt = 500, now = 5_000))
        assertEquals(6_000L, clock.since(true, "t2", sentAt = null, placeAt = null, now = 6_000))
    }

    @Test fun rowsAlreadyThereNeverLand() {
        val landing = ReplyLanding()
        assertNull(landing.sinceMs("old", loaded = false, now = 0))
        assertNull(landing.sinceMs("old", loaded = true, now = 10))
        assertNull(landing.sinceMs("old", loaded = true, now = 20))
        assertEquals(0L, landing.sinceMs("new", loaded = true, now = 100))
        assertEquals(700L, landing.sinceMs("new", loaded = true, now = 800))
    }
}
