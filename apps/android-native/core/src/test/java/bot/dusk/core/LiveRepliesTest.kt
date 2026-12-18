package bot.dusk.core

import bot.dusk.core.chat.LiveReplies
import bot.dusk.core.model.RuntimeEvent
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class LiveRepliesTest {
    private fun delta(d: String) = RuntimeEvent(type = "content.delta", threadId = "th", streamKind = "assistant_text", delta = d)

    @Test fun deltasPublishAtMostOncePerFrame() = runTest {
        val replies = LiveReplies(backgroundScope, frameMs = 16, clock = { 0 })
        val seen = mutableListOf<String?>()
        backgroundScope.launch { replies.reply("th").collect { seen += it?.text } }
        runCurrent()
        repeat(50) { replies.onEvent(delta("x")) }
        advanceTimeBy(17); runCurrent()
        repeat(50) { replies.onEvent(delta("y")) }
        advanceTimeBy(17); runCurrent()
        assertEquals(listOf(null, "x".repeat(50), "x".repeat(50) + "y".repeat(50)), seen)
    }

    @Test fun landedClearsAndCutHolds() = runTest {
        val replies = LiveReplies(backgroundScope, frameMs = 16, clock = { 0 })
        replies.onEvent(delta("Hello"))
        advanceTimeBy(17); runCurrent()
        replies.landed("th", "m1")
        assertNull(replies.reply("th").value)
        assertTrue(replies.replacedLiveReply("m1"))

        replies.onEvent(RuntimeEvent(type = "turn.started", threadId = "th"))
        replies.onEvent(delta("Part"))
        replies.cut("th")
        replies.onEvent(delta(" more"))
        advanceTimeBy(50); runCurrent()
        assertEquals("Part", replies.reply("th").value?.text)
        assertTrue(replies.reply("th").value!!.cut)
    }

    @Test fun orphanedReplyGoesAfterTurnEnds() = runTest {
        val replies = LiveReplies(backgroundScope, frameMs = 16, orphanMs = 1_500, clock = { 0 })
        replies.onEvent(delta("Half"))
        advanceTimeBy(17); runCurrent()
        replies.onEvent(RuntimeEvent(type = "turn.completed", threadId = "th"))
        advanceTimeBy(1_000); runCurrent()
        assertEquals("Half", replies.reply("th").value?.text)
        advanceTimeBy(600); runCurrent()
        assertNull(replies.reply("th").value)
    }
}
