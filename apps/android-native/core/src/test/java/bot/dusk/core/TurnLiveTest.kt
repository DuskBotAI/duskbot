package bot.dusk.core

import bot.dusk.core.chat.TurnLive
import bot.dusk.core.model.RuntimeEvent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TurnLiveTest {
    private fun ev(type: String, turn: String? = "t1", block: RuntimeEvent.() -> RuntimeEvent = { this }) = RuntimeEvent(type = type, threadId = "th", turnId = turn).block()

    @Test fun followsOneTurn() {
        var s: TurnLive? = null
        s = TurnLive.reduce(s, ev("turn.started"))
        assertNull(s.status)
        s = TurnLive.reduce(s, ev("turn.progress") { copy(activity = "read", file = "a.txt", itemId = "i1") })
        assertEquals("read", s.status?.activity)
        s = TurnLive.reduce(s, ev("turn.progress") { copy(tool = "set_status", label = "Checking mail") })
        assertEquals("read", s.status?.activity)
        assertEquals("Checking mail", s.label)
        s = TurnLive.reduce(s, ev("item.started") { copy(itemId = "i1") })
        assertEquals("read", s.status?.activity)
        s = TurnLive.reduce(s, ev("item.started") { copy(itemId = "i2") })
        assertNull(s.status)
        s = TurnLive.reduce(s, ev("content.delta") { copy(streamKind = "reasoning_text", delta = "hm") })
        assertEquals("thinking", s.status?.activity)
        s = TurnLive.reduce(s, ev("content.delta") { copy(streamKind = "assistant_text", delta = "Hi") })
        assertEquals("reply", s.status?.activity)
        assertEquals("Checking mail", s.label)
        s = TurnLive.reduce(s, ev("item.completed"))
        assertNull(s.status)
        assertEquals("Checking mail", s.label)
        s = TurnLive.reduce(s, ev("turn.completed"))
        assertTrue(s.ended)
        assertNull(s.label)
    }

    @Test fun aNewTurnDropsTheOldLabel() {
        val old = TurnLive(turnId = "t1", label = "old")
        val next = TurnLive.reduce(old, ev("content.delta", turn = "t2") { copy(streamKind = "assistant_text") })
        assertNull(next.label)
        assertEquals("t2", next.turnId)
    }
}
