package bot.dusk.core

import bot.dusk.core.push.PushChannel
import bot.dusk.core.push.PushOffer
import bot.dusk.core.push.PushPayload
import bot.dusk.core.push.PushRules
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PushRulesTest {
    private fun push(kind: String, vararg more: Pair<String, String>) =
        PushPayload.parse(mapOf("dusk" to "1", "kind" to kind, "threadId" to "t1", "botId" to "b1") + more)!!

    @Test fun whatWaitsOnThePersonHasItsOwnChannel() {
        listOf("approval", "question", "sign-in", "secret").forEach { assertEquals(PushChannel.NeedsYou, PushChannel.of(it)) }
        listOf("routine-failed", "turn-failed", "spend", "notice").forEach { assertEquals(PushChannel.Alerts, PushChannel.of(it)) }
        listOf("done", "mention", "brief", "test", "something-new").forEach { assertEquals(PushChannel.Messages, PushChannel.of(it)) }
    }

    @Test fun onlyAnApprovalThatNamesItsQuestionCanBeDecided() {
        assertEquals(PushOffer.Decide, PushOffer.of(push("approval", "requestId" to "r1")))
        assertNull(PushOffer.of(push("approval")))
        assertNull(PushOffer.of(push("approval", "requestId" to "../../etc")))
    }

    @Test fun repliesGoToABotNeverToARoom() {
        assertEquals(PushOffer.Reply, PushOffer.of(push("done")))
        assertNull(PushOffer.of(push("done", "groupId" to "g1")))
        assertEquals(PushOffer.Answer, PushOffer.of(push("question", "requestId" to "r1")))
        assertNull(PushOffer.of(push("secret", "requestId" to "r1")))
        assertNull(PushOffer.of(push("turn-failed")))
    }

    @Test fun aReadClearsOnlyTheNewestLine() {
        assertTrue(PushRules.readClears("n2", listOf("n1", "n2")))
        assertFalse(PushRules.readClears("n1", listOf("n1", "n2")))
        assertFalse(PushRules.readClears("", listOf("n1")))
        assertFalse(PushRules.readClears("n1", emptyList()))
    }

    @Test fun aPushDeliveredTwiceIsOneLine() {
        assertEquals(listOf("n1", "n2"), PushRules.withLine(listOf("n1"), "n2"))
        assertNull(PushRules.withLine(listOf("n1"), "n1"))
        assertEquals(20, PushRules.withLine(List(20) { "a$it" }, "n")!!.size)
    }
}
