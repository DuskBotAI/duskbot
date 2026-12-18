package bot.dusk.mobile.ui.rooms

import bot.dusk.core.chat.HomeEntry
import bot.dusk.core.model.MessageFrom
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireGroup
import bot.dusk.core.model.WireMessage
import org.junit.Assert.assertEquals
import org.junit.Test

class RoomRowsTest {
    private val bots = listOf(WireBot("b1", "t1", name = "Nova"), WireBot("b2", "t2", name = "Quill"))
    private fun room(working: Boolean? = null, busy: String? = null, last: WireMessage? = null) =
        HomeEntry.Room(WireGroup("g1", "rt", name = "Launch", memberIds = listOf("b1", "b2"), working = working, busyBotId = busy), last)

    @Test fun previewNamesWhoIsWorking() {
        assertEquals("Quill is working…", roomPreview(room(working = true, busy = "b2"), bots))
        assertEquals("The team is working…", roomPreview(room(working = true), bots))
    }

    @Test fun previewPutsTheSpeakerInFront() {
        val bot = WireMessage("m1", "bot", text = "**Shipped** the build", from = MessageFrom("b1", "Nova", "blue"))
        assertEquals("Nova: Shipped the build", roomPreview(room(last = bot), bots))
        assertEquals("You: on it", roomPreview(room(last = WireMessage("m2", "user", text = "on it")), bots))
        assertEquals("No messages yet", roomPreview(room(), bots))
    }

    @Test fun cellsFollowTheGroupGrid() {
        assertEquals(listOf(FaceCell(0f, 0f, 36f)), roomCells(1, 36f))
        assertEquals(listOf(FaceCell(0f, 0f, 24f), FaceCell(12f, 12f, 24f)), roomCells(2, 36f))
        assertEquals(listOf(FaceCell(8f, 0f, 20f), FaceCell(0f, 16f, 20f), FaceCell(16f, 16f, 20f)), roomCells(3, 36f))
        assertEquals(4, roomCells(6, 36f).size)
    }
}
