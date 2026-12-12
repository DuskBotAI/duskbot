package bot.dusk.core

import bot.dusk.core.chat.ChatRows
import bot.dusk.core.model.BotsSnapshot
import bot.dusk.core.net.DuskJson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Real answers captured from the isolated fixture (protocol section 5). */
class FixtureDecodeTest {
    private fun resource(name: String) = javaClass.classLoader!!.getResource(name)!!.readText()

    @Test fun botsSnapshotDecodes() {
        val snapshot = DuskJson.decodeFromString(BotsSnapshot.serializer(), resource("fixture/bots.json"))
        val bot = snapshot.bots.single()
        assertEquals("Fixture Starter", bot.name)
        assertTrue(snapshot.cursor!!.contains(":"))
        val visible = ChatRows.visible(bot.messages!!, bot.id)
        assertTrue(visible.none { it.kind == "digest" })
        assertTrue(bot.messages.any { it.kind == "digest" })
    }
}
