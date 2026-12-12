package bot.dusk.core.migration

import bot.dusk.core.chat.ChatRepository
import bot.dusk.core.chat.OutboxEntry
import bot.dusk.core.net.DuskJson
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.PlaceStore
import bot.dusk.core.place.Transport
import bot.dusk.core.storage.MemoryKeyValueStore
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CapacitorMigrationTest {
    private val https = "6f1c2b9e-0a11-4c3e-9b1d-https00000001"
    private val companion = "6f1c2b9e-0a11-4c3e-9b1d-companion0002"
    private val relay = "6f1c2b9e-0a11-4c3e-9b1d-relay00000003"
    private val noToken = "6f1c2b9e-0a11-4c3e-9b1d-notoken000004"
    private val relayKeys = """{"priv":"PRIVPKCS8","pub":"PUBKEY","token":"RELAYDEVICETOKEN"}"""
    private val account = """{"origin":"https://account.example.test","token":"omc_ACCOUNTTOKEN","expiresAt":1799999999999,"account":{"id":"acc-1","email":"person@example.test"},"deviceId":"d-1"}"""
    private val others = """[{"origin":"https://account.example.test","token":"omc_OTHERTOKEN"}]"""

    private fun legacyPrefs(extra: Map<String, String> = emptyMap()) =
        FakeLegacyPrefs(prefsFixture() + (PlaceStore.CONNECTIONS to resource("migration/connections.v1.json")) + extra)

    private fun legacySecrets() = FakeSecureStorage().apply {
        put("dusk.token.$https", "dusk_sess_HTTPS")
        put("omb.token.$companion", "omb_sess_COMPANION")
        put("dusk.token.$relay", "dusk_sess_RELAY")
        put("dusk.relay.$relay", relayKeys)
        put("dusk.dusk.account", account)
        put("omb.dusk.account.others", others)
    }

    private class Run(val prefs: MemoryKeyValueStore = MemoryKeyValueStore(), val secrets: MemoryKeyValueStore = MemoryKeyValueStore(), val dying: Dying = Dying()) {
        val logs = ArrayList<String>()
        fun migration(legacyPrefs: LegacyPrefs, legacySecrets: LegacySecrets) =
            CapacitorMigration(DyingPrefs(prefs, dying), DyingSecrets(secrets, dying), legacyPrefs, legacySecrets) { logs += it }
    }

    private fun places(prefs: MemoryKeyValueStore): List<PlaceRecord> = runBlocking {
        DuskJson.decodeFromString(ListSerializer(PlaceRecord.serializer()), prefs.get(PlaceStore.CONNECTIONS)!!)
    }

    @Test fun carriesTheCapacitorAppsPlacesSecretsAndSettings() = runBlocking {
        val run = Run()
        val report = run.migration(legacyPrefs(), legacySecrets()).run()

        assertTrue(report.finished)
        assertEquals(3, report.placesCopied)
        assertEquals(1, report.placesWithoutToken)
        assertEquals(3, report.placesMalformed)
        assertEquals(0, report.secretFailures)
        assertEquals(2, report.sendsDropped)

        val saved = places(run.prefs)
        assertEquals(listOf(https, companion, relay), saved.map { it.id })
        assertEquals(listOf(Transport.Https("https://bot.example.com")), saved[0].via)
        assertEquals("token.$https", saved[0].sessionRef)
        assertTrue(saved[0].capabilities.settingsWrite)
        assertEquals(
            listOf(Transport.Local("http://192.168.1.20:8798", "lan", 1), Transport.Local("http://mac.tail1234.ts.net:8798", "tailnet", 2)),
            saved[1].via,
        )
        assertFalse(saved[1].capabilities.computerControl)
        assertEquals(Transport.Relay("https://link.example.test", "abcdefghij", "RELAYCHANNELTOKEN", "RELAYKEY32BYTES"), saved[2].via[0])
        assertEquals("AGENTPUB", saved[2].relay?.agentPub)

        assertEquals("dusk_sess_HTTPS", run.secrets.get("token.$https"))
        assertEquals("omb_sess_COMPANION", run.secrets.get("token.$companion"))
        assertEquals("dusk_sess_RELAY", run.secrets.get("token.$relay"))
        assertEquals(relayKeys, run.secrets.get("relay.$relay"))
        assertEquals(account, run.secrets.get("dusk.account"))
        assertEquals(others, run.secrets.get("dusk.account.others"))
        assertNull(run.secrets.get("token.$noToken"))

        val legacy = prefsFixture()
        for (key in listOf(
            PlaceStore.ACTIVE, PlaceStore.INSTALL, "dusk.mobile.textSize", "dusk.mobile.haptics",
            PlaceStore.lastRouteKey(https), PlaceStore.lastRouteKey(relay), "dusk.mobile.push.$https", "dusk.account.enrolled.$relay",
            "dusk.mobile.attempt.grant-42", "dusk.mobile.pairAttempt.0a1b2c3d4e5f", "dusk.mobile.grantSeen.grant-42",
            "dusk.mobile.ai-consent.v1.acc-1.$https",
        )) assertEquals(key, legacy[key], run.prefs.get(key))
        for (key in listOf(PlaceStore.lastRouteKey(noToken), "dusk.mobile.secretsAfterFirstUnlock", "dusk.mobile.legacyMoved", "dusk.mobile.signInOffer", "dusk.mobile.places.count")) {
            assertNull(key, run.prefs.get(key))
        }

        val outbox = DuskJson.decodeFromString(ListSerializer(OutboxEntry.serializer()), run.prefs.get(ChatRepository.outboxKey(https))!!)
        assertEquals(listOf(OutboxEntry("send-1", "bot-1", "t-1", "hello", 1764000000000, replyToId = "m-9", tries = 2)), outbox)
        assertEquals("1", run.prefs.get(CapacitorMigration.DONE))

        val store = PlaceStore(run.prefs, run.secrets)
        store.load()
        assertEquals(relay, store.activeId.value)
        assertEquals("dusk_sess_RELAY", store.token(relay))
        assertEquals("1b4e28ba-2fa1-11d2-883f-0016d3cca427", store.installId())
    }

    @Test fun neverLogsASecretValue() = runBlocking {
        val run = Run()
        val secrets = legacySecrets().apply { broken += "dusk.token.$relay" }
        run.migration(legacyPrefs(), secrets).run()
        val text = run.logs.joinToString("\n")
        assertTrue(text.isNotEmpty())
        for (secret in listOf("dusk_sess_", "omb_sess_", "PRIVPKCS8", "omc_", "RELAYCHANNELTOKEN", "RELAYKEY32BYTES")) assertFalse(secret, secret in text)
    }

    @Test fun writesTheDoneMarkerLastAndTokensBeforeTheirPlaces() = runBlocking {
        val run = Run()
        run.migration(legacyPrefs(), legacySecrets()).run()
        assertEquals(CapacitorMigration.DONE, run.dying.order.last())
        val list = run.dying.order.indexOf(PlaceStore.CONNECTIONS)
        for (id in listOf(https, companion, relay)) assertTrue(run.dying.order.indexOf("secret:token.$id") in 0 until list)
    }

    @Test fun aSecondRunDoesNothingAndARunWithoutTheMarkerConverges() = runBlocking {
        val run = Run()
        run.migration(legacyPrefs(), legacySecrets()).run()
        val prefs = run.prefs.snapshot()
        val secrets = run.secrets.snapshot()

        val again = run.migration(legacyPrefs(), legacySecrets()).run()
        assertTrue(again.alreadyDone)
        assertEquals(prefs, run.prefs.snapshot())

        run.prefs.put(CapacitorMigration.DONE, null)
        val rerun = run.migration(legacyPrefs(), legacySecrets()).run()
        assertEquals(0, rerun.placesCopied)
        assertEquals(3, rerun.placesAlreadyThere)
        assertEquals(0, rerun.secretsCopied)
        assertEquals(0, rerun.prefsCopied)
        assertEquals(prefs - CapacitorMigration.TRIES, run.prefs.snapshot() - CapacitorMigration.TRIES)
        assertEquals(secrets, run.secrets.snapshot())
    }

    @Test fun dyingAtAnyWriteThenRunningAgainEndsWhereOneCleanRunDoes() = runBlocking {
        val clean = Run()
        clean.migration(legacyPrefs(), legacySecrets()).run()
        val writes = clean.dying.writes
        assertTrue(writes > 20)
        for (dieAt in 1..writes) {
            val run = Run(dying = Dying(dieAt))
            val died = runCatching { run.migration(legacyPrefs(), legacySecrets()).run() }
            assertTrue("write $dieAt", died.isFailure)
            assertNull("marker after dying at write $dieAt", run.prefs.get(CapacitorMigration.DONE))
            run.dying.dieAt = Int.MAX_VALUE
            val report = run.migration(legacyPrefs(), legacySecrets()).run()
            assertTrue("write $dieAt", report.finished)
            assertEquals("write $dieAt", clean.prefs.snapshot() - CapacitorMigration.TRIES, run.prefs.snapshot() - CapacitorMigration.TRIES)
            assertEquals("write $dieAt", clean.secrets.snapshot(), run.secrets.snapshot())
        }
    }

    @Test fun aSecretThatDoesNotOpenIsTriedAgainOnTheNextLaunch() = runBlocking {
        val run = Run()
        val secrets = legacySecrets().apply { broken += "dusk.token.$https" }
        val first = run.migration(legacyPrefs(), secrets).run()
        assertFalse(first.finished)
        assertEquals(1, first.secretFailures)
        assertEquals(2, first.placesCopied)
        assertNull(run.prefs.get(CapacitorMigration.DONE))
        assertEquals(listOf(companion, relay), places(run.prefs).map { it.id })
        assertNull(run.secrets.get("token.$https"))

        secrets.broken.clear()
        val second = run.migration(legacyPrefs(), secrets).run()
        assertTrue(second.finished)
        assertEquals(1, second.placesCopied)
        assertEquals(listOf(companion, relay, https), places(run.prefs).map { it.id })
        assertEquals("dusk_sess_HTTPS", run.secrets.get("token.$https"))
    }

    @Test fun aSecretThatNeverOpensStopsBeingTriedAfterThreeRuns() = runBlocking {
        val run = Run()
        val secrets = legacySecrets().apply { broken += "dusk.token.$https" }
        assertFalse(run.migration(legacyPrefs(), secrets).run().finished)
        assertFalse(run.migration(legacyPrefs(), secrets).run().finished)
        val third = run.migration(legacyPrefs(), secrets).run()
        assertTrue(third.finished)
        assertEquals("1", run.prefs.get(CapacitorMigration.DONE))
        assertTrue(run.migration(legacyPrefs(), secrets).run().alreadyDone)
    }

    @Test fun aBrokenDuskSecretFallsBackToItsOmbTwin() = runBlocking {
        val run = Run()
        val secrets = legacySecrets().apply {
            put("omb.token.$https", "omb_sess_HTTPS")
            broken += "dusk.token.$https"
        }
        val report = run.migration(legacyPrefs(), secrets).run()
        assertEquals("omb_sess_HTTPS", run.secrets.get("token.$https"))
        assertEquals(3, report.placesCopied)
    }

    @Test fun nativeDataIsNeverOverwritten() = runBlocking {
        val run = Run()
        val nativeRecord = """{"id":"native-1","environmentId":"env-vps","label":"VPS","transport":"https","origin":"https://bot.example.com","sessionRef":"token.native-1","addedAt":1,"lastUsedAt":2,"nativeOnly":true}"""
        run.prefs.put(PlaceStore.CONNECTIONS, "[$nativeRecord]")
        run.prefs.put(PlaceStore.ACTIVE, "native-1")
        run.prefs.put(PlaceStore.INSTALL, "native-install")
        run.prefs.put("dusk.mobile.textSize", "small")
        run.secrets.put("token.native-1", "dusk_sess_NATIVE")
        run.secrets.put("dusk.account", "native-account")

        val report = run.migration(legacyPrefs(), legacySecrets()).run()

        assertEquals(1, report.placesDuplicate)
        assertEquals(2, report.placesCopied)
        val list = DuskJson.parseToJsonElement(run.prefs.get(PlaceStore.CONNECTIONS)!!) as JsonArray
        assertEquals(DuskJson.parseToJsonElement(nativeRecord), list[0])
        assertEquals(listOf("native-1", companion, relay), list.map { it.jsonObject["id"]!!.jsonPrimitive.content })
        assertEquals("native-1", run.prefs.get(PlaceStore.ACTIVE))
        assertEquals("native-install", run.prefs.get(PlaceStore.INSTALL))
        assertEquals("small", run.prefs.get("dusk.mobile.textSize"))
        assertEquals("dusk_sess_NATIVE", run.secrets.get("token.native-1"))
        assertEquals("native-account", run.secrets.get("dusk.account"))
        assertNull(run.secrets.get("token.$https"))
        assertNull(run.prefs.get(PlaceStore.lastRouteKey(https)))
    }

    @Test fun anUnreadableNativeListIsLeftAloneAndTheRestStillMoves() = runBlocking {
        val run = Run()
        run.prefs.put(PlaceStore.CONNECTIONS, "not json")
        val report = run.migration(legacyPrefs(), legacySecrets()).run()
        assertEquals("not json", run.prefs.get(PlaceStore.CONNECTIONS))
        assertEquals(0, report.placesCopied)
        assertNull(run.prefs.get(PlaceStore.ACTIVE))
        assertEquals("1b4e28ba-2fa1-11d2-883f-0016d3cca427", run.prefs.get(PlaceStore.INSTALL))
        assertEquals(account, run.secrets.get("dusk.account"))
    }

    @Test fun preferencesFromBeforeTheRenameAreRead() = runBlocking {
        val run = Run()
        val connections = resource("migration/connections.v1.json")
        val old = FakeLegacyPrefs(mapOf(
            "omb.mobile.connections.v1" to connections.replace("\"sessionRef\": \"token.", "\"sessionRef\": \"omb.token."),
            "omb.mobile.install" to "old-install",
            "omb.mobile.active.v1" to companion,
            "dusk.mobile.install" to "new-install",
        ))
        val report = run.migration(old, legacySecrets()).run()
        assertEquals(3, report.placesCopied)
        assertEquals(2, report.placesWithoutToken)
        assertEquals(listOf(https, companion, relay), places(run.prefs).map { it.id })
        assertTrue(places(run.prefs).all { it.sessionRef == "token.${it.id}" })
        assertEquals("new-install", run.prefs.get(PlaceStore.INSTALL))
        assertEquals(companion, run.prefs.get(PlaceStore.ACTIVE))
    }

    @Test fun nothingToMoveStillFinishes() = runBlocking {
        val run = Run()
        val report = run.migration(FakeLegacyPrefs(emptyMap()), FakeSecureStorage()).run()
        assertTrue(report.finished)
        assertEquals(0, report.placesCopied)
        assertNull(run.prefs.get(PlaceStore.CONNECTIONS))
        assertEquals(listOf(CapacitorMigration.TRIES, CapacitorMigration.DONE), run.dying.order)
    }
}
