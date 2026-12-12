package bot.dusk.mobile.ui.chat

import bot.dusk.core.chat.TurnLive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatGesturesTest {
    @Test fun theReplyPullFollowsTheFingerToTheThresholdThenResistsAndStops() {
        val t = SwipeReply.INCOMING
        assertEquals(0f, SwipeReply.offset(-30f, t))
        assertEquals(20f, SwipeReply.offset(20f, t))
        assertEquals(t, SwipeReply.offset(t, t))
        val past = SwipeReply.offset(t + 50f, t)
        assertTrue(past > t && past < t + 50f)
        val far = SwipeReply.offset(1_000_000f, t)
        assertTrue(far > t + 99f && far < t + 100f)
        assertTrue(far <= SwipeReply.MAX)
    }

    @Test fun theOwnMessagesNeedALongerPullThanTheBots() {
        assertEquals(45f, SwipeReply.threshold(mine = false))
        assertEquals(60f, SwipeReply.threshold(mine = true))
        assertFalse(SwipeReply.armed(50f, SwipeReply.threshold(mine = true)))
        assertTrue(SwipeReply.armed(50f, SwipeReply.threshold(mine = false)))
    }

    @Test fun progressRunsFromNothingToFullAtTheThreshold() {
        assertEquals(0f, SwipeReply.progress(0f, 60f))
        assertEquals(0.5f, SwipeReply.progress(30f, 60f))
        assertEquals(1f, SwipeReply.progress(120f, 60f))
        assertEquals(0f, SwipeReply.progress(10f, 0f))
    }

    @Test fun aReplyDragIsDecidedOnlyWhenClearlySidewaysToTheRight() {
        assertNull(SwipeReply.decide(6f, 3f))
        assertEquals(DragIntent.Reply, SwipeReply.decide(12f, 4f))
        assertEquals(DragIntent.Other, SwipeReply.decide(12f, 7f))
        assertEquals(DragIntent.Other, SwipeReply.decide(-12f, 0f))
        assertEquals(DragIntent.Other, SwipeReply.decide(2f, 14f))
    }

    @Test fun theTimesSlideGoesLeftToTheGutterThenResists() {
        assertEquals(0f, MessageTimes.offset(30f))
        assertEquals(-40f, MessageTimes.offset(-40f))
        assertEquals(-MessageTimes.GUTTER, MessageTimes.offset(-MessageTimes.GUTTER))
        val far = MessageTimes.offset(-300f)
        assertTrue(far < -MessageTimes.GUTTER && far > -MessageTimes.GUTTER - 24f)
    }

    @Test fun aTimesDragIsDecidedOnlyWhenClearlySidewaysToTheLeft() {
        assertNull(MessageTimes.decide(-5f, 2f))
        assertEquals(DragIntent.Times, MessageTimes.decide(-12f, 6f))
        assertEquals(DragIntent.Other, MessageTimes.decide(-12f, 9f))
        assertEquals(DragIntent.Other, MessageTimes.decide(12f, 0f))
    }

    @Test fun dragsFromEitherScreenEdgeBelongToTheBackGesture() {
        assertFalse(clearOfEdges(10f, 400f, 24f))
        assertFalse(clearOfEdges(390f, 400f, 24f))
        assertTrue(clearOfEdges(24f, 400f, 24f))
        assertTrue(clearOfEdges(200f, 400f, 24f))
    }

    @Test fun rubberbandIsZeroAtRestNeverReachesItsLimitAndKeepsTheSign() {
        assertEquals(0f, rubberband(0f, 100f))
        assertTrue(rubberband(1_000_000f, 100f) < 100f)
        assertTrue(rubberband(-50f, 100f) < 0f)
        assertEquals(-rubberband(50f, 100f), rubberband(-50f, 100f), 0.0001f)
    }

    @Test fun aQueuedLineLeavesItsAttachmentTagsOut() {
        assertEquals("look at this", plainQueued("look at this\n\n<attached-image path=\"/a.png\" name=\"a.png\" />"))
        assertEquals("Attachment", plainQueued("<attached-file path=\"/r.pdf\" name=\"r.pdf\" />"))
        assertEquals("one two", plainQueued("one\n\ntwo"))
    }

    @Test fun sendNowStopsOnlyTheTurnItSawRunning() {
        val running = TurnLive(turnId = "t1")
        assertTrue(stopsSeenTurn(running, running))
        // the turn ended and the place started the queued message: that one is not stopped
        assertFalse(stopsSeenTurn(running, TurnLive(turnId = "t2")))
        assertFalse(stopsSeenTurn(running, TurnLive(turnId = "t1", ended = true)))
        assertFalse(stopsSeenTurn(TurnLive(turnId = "t1", ended = true), TurnLive(turnId = "t1", ended = true)))
        assertFalse(stopsSeenTurn(TurnLive.UNKNOWN, TurnLive.UNKNOWN))
    }
}
