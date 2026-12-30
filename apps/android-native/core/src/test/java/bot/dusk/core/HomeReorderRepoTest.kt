package bot.dusk.core

import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireBot
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test

class HomeReorderRepoTest {
    private val server = MockWebServer()

    @Before fun up() = server.start()
    @After fun down() = server.close()

    private fun home(vararg ids: String) = HomeRepository(ApiClient(server.url("/"), { "t" })).apply {
        ids.forEach { apply(ServerFrame.Bot(WireBot(id = it, threadId = "t-$it", name = it))) }
    }

    private fun HomeRepository.order() = state.value.bots.map { it.id }

    @Test fun stableOrderMovesOnlyTheGroupInsideTheSlotsItHeld() {
        val all = listOf("p", "a", "x", "b", "y", "c")
        assertEquals(listOf("p", "c", "x", "a", "y", "b"), HomeRepository.stableOrder(all, listOf("c", "a", "b")))
        assertEquals(listOf("p", "b", "x", "a", "y", "c"), HomeRepository.stableOrder(all, listOf("gone", "b", "a")))
        assertEquals(all, HomeRepository.stableOrder(all, emptyList()))
    }

    @Test fun aReorderPutsOnlyTheGroupAndTakesThePlacesAnswer() = runBlocking {
        server.enqueue(MockResponse.Builder().code(200).body("""{"botIds":["p","c","x","a","y","b"]}""").build())
        val home = home("p", "a", "x", "b", "y", "c")
        home.reorderBots(listOf("c", "a", "gone", "b"))
        val req = server.takeRequest()
        assertEquals("PUT", req.method)
        assertEquals("/api/bots/order", req.url.encodedPath)
        val sent = DuskJson.parseToJsonElement(req.body!!.utf8()).jsonObject["botIds"]!!.jsonArray.map { it.jsonPrimitive.content }
        assertEquals(listOf("c", "a", "b"), sent)
        assertEquals(listOf("p", "c", "x", "a", "y", "b"), home.order())
    }

    @Test fun aRefusedReorderPutsTheOldOrderBack() = runBlocking {
        server.enqueue(MockResponse.Builder().code(400).body("""{"error":"unknown bot: a"}""").build())
        val home = home("a", "b", "c")
        try {
            home.reorderBots(listOf("c", "b", "a"))
            fail("a refused order must throw")
        } catch (e: DuskException) {
            assertTrue(e !is DuskException.Protocol)
        }
        assertEquals(listOf("a", "b", "c"), home.order())
    }

    @Test fun anOrderWithNothingToMoveSendsNothing() = runBlocking {
        val home = home("a", "b", "c")
        home.reorderBots(listOf("a", "c"))
        home.reorderBots(listOf("gone", "b"))
        assertEquals(0, server.requestCount)
        assertEquals(listOf("a", "b", "c"), home.order())
    }
}
