package bot.dusk.core

import bot.dusk.core.data.AdvancedSwitches
import bot.dusk.core.data.SettingsRepository
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AdvancedSwitchesTest {
    private fun obj(json: String): JsonObject = DuskJson.parseToJsonElement(json).jsonObject

    @Test fun unsetPiecesFollowTheTopSwitch() {
        val off = obj("""{}""")
        assertFalse(AdvancedSwitches.master(off))
        assertFalse(AdvancedSwitches.on(off, "advancedSteps"))
        val on = obj("""{"advancedMode":true}""")
        assertTrue(AdvancedSwitches.master(on))
        assertTrue(AdvancedSwitches.on(on, "advancedSteps"))
        assertTrue(AdvancedSwitches.on(on, "advancedContext"))
        assertFalse("plans are left out of the set", AdvancedSwitches.on(on, "acpPlanLines"))
        assertFalse(AdvancedSwitches.on(null, "advancedTrace"))
    }

    @Test fun aPieceSetOnItsOwnWinsAndOneThatNeedsAnotherIsOffWithoutIt() {
        val f = obj("""{"advancedMode":true,"advancedModelName":false,"advancedSteps":false,"advancedContext":true}""")
        assertFalse(AdvancedSwitches.on(f, "advancedModelName"))
        assertTrue(AdvancedSwitches.ownOrMaster(f, "advancedContext"))
        assertFalse(AdvancedSwitches.on(f, "advancedContext"))
        assertTrue(AdvancedSwitches.on(f, "advancedTurnUsage"))
        assertFalse("a string is not a switch", AdvancedSwitches.master(obj("""{"advancedMode":"true"}""")))
    }

    @Test fun theTopSwitchSetsEveryPieceOfItsSet() {
        val on = AdvancedSwitches.masterPatch(true)
        assertEquals(10, on.size)
        assertTrue(on.values.all { it.toString() == "true" })
        assertFalse("acpPlanLines" in on)
        val off = AdvancedSwitches.masterPatch(false)
        assertTrue(off.values.all { it.toString() == "false" })
        assertEquals(obj("""{"features":${off}}"""), AdvancedSwitches.body(off))
    }

    @Test fun turningOnAPieceTurnsOnWhatItNeeds() {
        val none = obj("""{}""")
        assertEquals(obj("""{"advancedTrace":true,"advancedSteps":true}"""), AdvancedSwitches.togglePatch(none, "advancedTrace"))
        assertEquals(obj("""{"advancedTurnTiming":true}"""), AdvancedSwitches.togglePatch(none, "advancedTurnTiming"))
        val on = obj("""{"advancedSteps":true,"acpPlanLines":true}""")
        assertEquals(obj("""{"acpPlanLines":false}"""), AdvancedSwitches.togglePatch(on, "acpPlanLines"))
        val shown = AdvancedSwitches.applied(on, AdvancedSwitches.togglePatch(on, "advancedSteps"))
        assertFalse(AdvancedSwitches.on(shown, "advancedSteps"))
        assertFalse(AdvancedSwitches.on(shown, "acpPlanLines"))
    }

    @Test fun anOlderServerThatDropsAKeyIsNoticed() {
        val patch = obj("""{"advancedTrace":true,"advancedSteps":true}""")
        assertTrue(AdvancedSwitches.kept(patch, obj("""{"features":{"advancedTrace":true,"advancedSteps":true,"other":1}}""")))
        assertFalse(AdvancedSwitches.kept(patch, obj("""{"features":{"advancedSteps":true}}""")))
        assertFalse(AdvancedSwitches.kept(patch, null))
    }

    @Test fun patchConfigSendsThePatchAndKeepsTheAnswer() = runBlocking {
        val server = MockWebServer()
        server.start()
        try {
            server.enqueue(MockResponse.Builder().code(200).addHeader("Content-Type", "application/json").body("""{"features":{"advancedMode":true},"theme":"x"}""").build())
            val settings = SettingsRepository(ApiClient(server.url("/"), { "t" }))
            val answer = settings.patchConfig(AdvancedSwitches.body(AdvancedSwitches.masterPatch(true)))
            val req = server.takeRequest()
            assertEquals("PATCH", req.method)
            assertEquals("/api/config", req.url.encodedPath)
            assertEquals(AdvancedSwitches.body(AdvancedSwitches.masterPatch(true)), obj(req.body!!.utf8()))
            assertEquals(answer, settings.state.value.config)
            assertTrue(AdvancedSwitches.master(AdvancedSwitches.features(answer)))
        } finally {
            server.close()
        }
    }
}
