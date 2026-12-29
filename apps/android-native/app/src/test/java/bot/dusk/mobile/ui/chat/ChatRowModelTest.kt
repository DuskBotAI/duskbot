package bot.dusk.mobile.ui.chat

import bot.dusk.core.model.OptionCard
import bot.dusk.core.model.ToolInfo
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.DuskJson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatRowModelTest {
    private fun rows(vararg m: WireMessage) = ChatRowModel.rows(m.toList(), emptyMap(), botName = "Nova")
    private fun read(json: String) = DuskJson.decodeFromString(WireMessage.serializer(), json)

    @Test fun aPermissionIsACardAndItsWordsNeverCountAsAMessage() {
        val row = rows(WireMessage(id = "c", role = "bot", kind = "options", at = 1, card = OptionCard(title = "Bash", subtitle = "ls", requestId = "r", tool = "Bash"))).single()
        assertNotNull(row.ask)
        assertFalse(row.bubble)
        assertEquals("", row.text)
    }

    @Test fun aNoticeIsNoRowAndAFailedTurnIsOne() {
        val notice = WireMessage(id = "n", role = "bot", kind = "activity", at = 1, tool = ToolInfo("Same call repeated 5×", ok = false))
        val failed = WireMessage(id = "e", role = "bot", kind = "activity", at = 2, tool = ToolInfo("error: overloaded", ok = false, limitResetsAt = 9))
        val drawn = rows(notice, failed)
        assertEquals(listOf("e"), drawn.map { it.id })
        assertEquals(FailedTurn(9), drawn.single().failed)
    }

    @Test fun aStepThisAppCannotTakeIsNamed() {
        val row = rows(WireMessage(id = "s", role = "bot", kind = "secret", at = 1, secret = kotlinx.serialization.json.JsonObject(mapOf("label" to kotlinx.serialization.json.JsonPrimitive("Stripe key"))))).single()
        assertEquals("Stripe key", row.waiting)
        assertTrue(rows(WireMessage(id = "t", role = "bot", text = "hi", at = 1)).single().bubble)
    }

    @Test fun aSecretIsACardAndNeverWords() {
        val row = rows(read("""{"id":"m","role":"bot","kind":"secret","at":1,"text":"Add your key","secret":{"label":"Stripe key","target":"customSecret"}}""")).single()
        assertTrue(row.wait!!.waiting)
        assertEquals("", row.text)
        assertFalse(row.bubble)
    }

    @Test fun aReplyWithACardKeepsItsPlainLinesForCopying() {
        val row = rows(read("""{"id":"m","role":"bot","at":1,"text":"Gate: B12","written":"```card\nGate: B12\n```"}""")).single()
        assertEquals(1, row.parts!!.size)
        assertEquals("Gate: B12", row.text)
        assertTrue(row.bubble)
    }
}
