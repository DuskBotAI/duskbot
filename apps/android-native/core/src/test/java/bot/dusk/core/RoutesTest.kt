package bot.dusk.core

import bot.dusk.core.chat.Folder
import bot.dusk.core.chat.HomeEntry
import bot.dusk.core.chat.homeFolders
import bot.dusk.core.model.WireBot
import bot.dusk.core.place.RaceResult
import bot.dusk.core.place.RouteOutcome
import bot.dusk.core.place.Routes
import bot.dusk.core.place.Transport
import bot.dusk.core.place.raceRoutes
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class RoutesTest {
    private val lan = Transport.Local("http://192.168.1.2:1", "lan", 30)
    private val https = Transport.Https("https://a.example.com")
    private val relay = Transport.Relay("https://link.dusk.bot", "abcdefghij")

    @Test fun orderPutsCompanionsFirstOnlyWithRelay() {
        assertEquals(listOf(https, lan), Routes.order(listOf(https, lan)))
        assertEquals(listOf(lan, https, relay), Routes.order(listOf(https, relay, lan)))
        assertEquals(listOf(https, lan, relay), Routes.order(listOf(https, relay, lan), last = https.url))
    }

    @Test fun nextRouteStartsAfterHeadStartAndFirstOkWins() = runTest {
        val started = mutableMapOf<String, Long>()
        val result = raceRoutes(listOf("slow", "fast"), headStart = { 300 }) { r ->
            started[r] = currentTime
            if (r == "slow") { delay(5_000); RouteOutcome.Ok(r) } else { delay(100); RouteOutcome.Ok(r) }
        }
        assertEquals(RaceResult.Won("fast", 1), result)
        assertEquals(mapOf("slow" to 0L, "fast" to 300L), started)
        assertEquals(400L, currentTime)
    }

    @Test fun failureStartsTheNextAtOnceAndFinalStops() = runTest {
        val started = mutableMapOf<String, Long>()
        val result = raceRoutes(listOf("a", "b", "c"), headStart = { 1_000 }) { r ->
            started[r] = currentTime
            delay(10)
            if (r == "b") RouteOutcome.Final else RouteOutcome.Failed
        }
        assertEquals(RaceResult.Lost(listOf(RouteOutcome.Failed, RouteOutcome.Final, null)), result)
        assertEquals(mapOf("a" to 0L, "b" to 10L), started)
    }

    @Test fun foldersFollowSharedOrderThenName() {
        fun bot(id: String, section: String?, unread: Boolean = false) = HomeEntry.Bot(WireBot(id = id, threadId = "t$id", name = id, section = section, unread = unread), null)
        val (folders, loose) = homeFolders(listOf(bot("a", "Work"), bot("b", null), bot("c", "alpha", true), bot("d", "Zed"), bot("e", "Work", true)), listOf("Zed", "Work"))
        assertEquals(listOf("Zed", "Work", "alpha"), folders.map(Folder::name))
        assertEquals(1, folders[1].unread)
        assertEquals(listOf("a", "e"), folders[1].entries.map { it.id })
        assertEquals(listOf("b"), loose.map { it.id })
    }
}
