package bot.dusk.core

import bot.dusk.core.chat.ChatRows
import bot.dusk.core.model.OptionCard
import bot.dusk.core.model.RoutineStart
import bot.dusk.core.model.ToolInfo
import bot.dusk.core.model.WireMessage
import kotlinx.serialization.json.JsonPrimitive
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatRowsTest {
    private fun msg(role: String = "bot", kind: String = "text", text: String? = "hi", tool: ToolInfo? = null, card: OptionCard? = null) =
        WireMessage(id = "m", role = role, kind = kind, text = text, tool = tool, card = card)
    private fun hidden(m: WireMessage) = ChatRows.hidden(m, "bot1")

    @Test fun plainTextShows() {
        assertFalse(hidden(msg()))
        assertFalse(hidden(msg(role = "user")))
    }

    @Test fun digestAndToolStepsHide() {
        assertTrue(hidden(msg(kind = "digest", text = "[digest] · no tool activity")))
        assertTrue(hidden(msg(kind = "activity", tool = ToolInfo("Read", ok = true))))
        assertTrue(hidden(msg(kind = "screen")))
    }

    @Test fun statusRowsShow() {
        assertFalse(hidden(msg(kind = "activity", tool = ToolInfo("notice: Picked up where it left off"))))
        assertFalse(hidden(msg(kind = "activity", tool = ToolInfo("recovery: retried"))))
    }

    @Test fun stoppedAndCancelledHide() {
        assertTrue(hidden(msg(kind = "activity", tool = ToolInfo("stopped: You stopped this."))))
        assertTrue(hidden(msg(text = "The request was cancelled by the client.")))
        assertTrue(hidden(msg(text = "provider returned a completion error: context canceled")))
        assertFalse(hidden(msg(text = "The request was cancelled by the client, so I retried and it worked.")))
    }

    @Test fun silentAndLeakedHide() {
        assertTrue(hidden(msg(text = "**Nothing new**")))
        assertTrue(hidden(msg(text = "<SYSTEM_MESSAGE>task finished</SYSTEM_MESSAGE>")))
        assertFalse(hidden(msg(text = "<SYSTEM_MESSAGE>x</SYSTEM_MESSAGE> but here is the answer")))
        assertTrue(hidden(msg(text = "[What Nova did in an earlier turn: wrote a file]")))
    }

    @Test fun reactionsSummariesAndNewSessionHide() {
        assertTrue(hidden(msg().copy(reaction = "👍")))
        assertTrue(hidden(msg().copy(autoSummary = true)))
        assertTrue(hidden(msg(kind = "activity", tool = ToolInfo("x", newSession = true))))
    }

    @Test fun routineRunOpeningHides() {
        assertTrue(hidden(msg(role = "user", text = "[Routine \"Daily brief\", do this now:]\nTrigger id: r1")))
        assertTrue(hidden(msg(role = "user").copy(routineStart = RoutineStart("Daily brief"))))
    }

    @Test fun cards() {
        assertFalse(hidden(msg(kind = "options", card = OptionCard(title = "Pick", options = listOf("a", "b")))))
        assertTrue(hidden(msg(kind = "options", card = OptionCard(title = "Pick", options = listOf("a"), answered = "a"))))
        // a decided permission stays as one line
        assertFalse(hidden(msg(kind = "options", card = OptionCard(title = "Run?", requestId = "r", tool = "Bash", answered = "allow"))))
        assertTrue(hidden(msg(kind = "options").copy(helperFollowup = JsonPrimitive(true))))
    }
}
