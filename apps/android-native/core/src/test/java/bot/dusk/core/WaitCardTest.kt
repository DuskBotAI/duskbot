package bot.dusk.core

import bot.dusk.core.chat.ChatRows
import bot.dusk.core.chat.WaitCard
import bot.dusk.core.chat.WaitDesk
import bot.dusk.core.model.WireMessage
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskJson
import bot.dusk.core.relay.LinkCrypto
import bot.dusk.core.relay.SealKey
import bot.dusk.core.relay.SecretSeal
import bot.dusk.core.relay.UntrustedPlace
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.math.BigInteger
import java.security.AlgorithmParameters
import java.security.KeyFactory
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPrivateKeySpec
import java.security.spec.ECPublicKeySpec

/** The steps a bot waits on the person for: what the card says, and that a secret leaves only sealed. */
class WaitCardTest {
    private val server = MockWebServer()
    private lateinit var desk: WaitDesk

    @Before fun up() { server.start(); val api = ApiClient(server.url("/"), { "t" }); desk = WaitDesk { api } }
    @After fun down() = server.close()

    private fun row(kind: String, fields: String) = DuskJson.decodeFromString(WireMessage.serializer(), """{"id":"m1","role":"bot","kind":"$kind","at":1,$fields}""")
    private fun card(kind: String, fields: String) = WaitCard.of(row(kind, fields), "Nova")!!
    private fun secret(more: String = "") =
        """"secret":{"target":"customSecret","label":"Printer password","description":"d","reason":"To print","placeholder":"","helpUrl":"","requestKey":"k1"$more}"""
    private fun ok(body: String = "{}", code: Int = 200) = server.enqueue(MockResponse.Builder().code(code).addHeader("Content-Type", "application/json").body(body).build())
    private fun sent() = server.takeRequest().let { r -> r.url.encodedPath to r.body?.utf8()?.ifEmpty { null }?.let { DuskJson.parseToJsonElement(it).jsonObject } }

    @Test fun aStepLeavesOneLineOnceDone() {
        listOf(
            Triple("secret", secret(""","provided":true,"kept":"vault""""), "Saved · Printer password"),
            Triple("secret", secret(""","provided":true,"kept":"once""""), "Used once · Printer password"),
            Triple("secret", secret(""","dismissed":true"""), "Cancelled · Printer password"),
            Triple("secret", secret(""","superseded":true"""), "Replaced by a newer request · Printer password"),
            Triple("secret", secret(""","stopped":true"""), "Stopped · Printer password"),
            Triple("signin", """"signIn":{"site":"github.com","place":"browser","done":true}""", "Signed in to github.com"),
            Triple("signin", """"signIn":{"site":"github.com","place":"browser","cancelled":true}""", "Skipped · Sign in to github.com"),
            Triple("signin", """"signIn":{"site":"github.com","place":"browser","answeredInChat":true}""", "You answered in the chat · Sign in to github.com"),
            Triple("signin", """"signIn":{"site":"x.com","place":"browser","check":true,"done":true}""", "Human check on x.com cleared"),
            Triple("connector", """"connector":{"slug":"gmail","label":"Gmail","status":"connected","resumed":true}""", "Connected · Gmail"),
            Triple("connector", """"connector":{"slug":"gmail","label":"Gmail","status":"connected"}""", null),
            Triple("secret", secret(), null),
        ).forEach { (kind, fields, ending) -> assertEquals(fields, ending, card(kind, fields).ending) }
        assertNotNull(card("secret", secret(""","provided":true,"error":"boom"""")).stuck)
        val gone = row("connector", """"connector":{"slug":"gmail","label":"Gmail","status":"required","dismissed":true}""")
        assertNull(WaitCard.of(gone, "Nova"))
        assertNull(ChatRows.waitingElsewhere(gone))
    }

    @Test fun aSignInSaysWhereToDoIt() {
        val browser = card("signin", """"signIn":{"site":"a.b","place":"browser"}""").step as WaitCard.SignIn
        val vm = card("signin", """"signIn":{"site":"a.b","place":"vm"}""").step as WaitCard.SignIn
        assertTrue(browser.opensHere)
        assertFalse(vm.opensHere)
        assertTrue("on your computer" in vm.sentence)
    }

    @Test fun onlyPlainHttpsPagesAreOpened() {
        listOf("http://a.b", "javascript:alert(1)", "https://user:pass@a.b", "intent://x", "").forEach { assertFalse(it, WaitCard.isPage(it)) }
        assertTrue(WaitCard.isPage("https://a.b/key?x=1"))
    }

    /** Reads the place's own list, so a credential added there fails here until the phone says where it goes. */
    @Test fun everyCredentialThePlaceCanAskForHasAPlaceToGo() {
        val list = File("../../../shared/credential-request.ts").readText()
        val block = Regex("export const CREDENTIAL_TARGETS = \\{([\\s\\S]*?)\\n\\}").find(list)!!.groupValues[1]
        val targets = Regex("\\n  (\\w+): \\{").findAll(block).map { it.groupValues[1] }.toSet()
        assertTrue(targets.size > 10)
        assertEquals(targets, WaitCard.Secret.SETTINGS.keys + "onePasswordToken")
        WaitCard.Secret.SETTINGS.forEach { (target, path) ->
            val body = if (target == "anthropicApiKey") "${path[0]}: { ${path[1]}: value, everyClaudeBot: false }" else "${path[0]}: { ${path[1]}: value }"
            assertTrue(target, "case \"$target\":" in list && body in list)
        }
        val newer = row("secret", """"secret":{"target":"somethingNew","label":"A new key"}""")
        assertNull(WaitCard.of(newer, "Nova"))
        assertEquals("A new key", ChatRows.waitingElsewhere(newer))
    }

    // a place's keys: a sealing key signed by its identity

    private val curve = AlgorithmParameters.getInstance("EC").run { init(ECGenParameterSpec("secp256r1")); getParameterSpec(ECParameterSpec::class.java) }
    private fun pair() = KeyPairGenerator.getInstance("EC").run { initialize(ECGenParameterSpec("secp256r1")); generateKeyPair() }
    private fun num(n: BigInteger) = LinkCrypto.b64url(n.toByteArray().let { b -> if (b.size >= 32) b.copyOfRange(b.size - 32, b.size) else ByteArray(32 - b.size) + b })
    private fun xy(key: KeyPair) = (key.public as ECPublicKey).w.let { num(it.affineX) to num(it.affineY) }

    private fun offer(signer: KeyPair? = null): SealKey {
        val identity = pair()
        val (x, y) = xy(pair())
        val who = xy(identity).let { "${it.first}.${it.second}" }
        val der = Signature.getInstance("SHA256withECDSA").run {
            initSign((signer ?: identity).private); update("openmausbot-seal-key-v1\n$who\nkey-1\n$x\n$y".toByteArray()); sign()
        }
        // DER to r | s
        val rLen = der[3].toInt()
        val r = BigInteger(der.copyOfRange(4, 4 + rLen))
        val s = BigInteger(der.copyOfRange(6 + rLen, der.size))
        return SealKey("key-1", x, y, who, LinkCrypto.b64url(LinkCrypto.unb64(num(r)) + LinkCrypto.unb64(num(s))))
    }
    private fun offered(key: SealKey) = """{"sealKey":${DuskJson.encodeToString(SealKey.serializer(), key)}}"""

    /** Made with @hpke/core, the library the place opens it with, from the same one-time key. */
    @Test fun sealsExactlyAsThePlaceOpens() {
        fun n(v: String) = BigInteger(1, LinkCrypto.unb64(v))
        val keys = KeyFactory.getInstance("EC")
        fun public(x: String, y: String) = keys.generatePublic(ECPublicKeySpec(ECPoint(n(x), n(y)), curve)) as ECPublicKey
        val ephemeral = KeyPair(
            public("c44KB3kjuuhtASZqYRVd0YUgG6pYkOqRd3YCJAfQrhI", "nsb_gqVpfZypds301wuAunj6Izm9_xbdBa8lu7Vijfw"),
            keys.generatePrivate(ECPrivateKeySpec(n("ZdYryMP4oVu7omNYjcDaAESqYOZAWND0pYPX6VilRAo"), curve)),
        )
        val (enc, text) = SecretSeal.hpke(
            public("tfobcpOiJsm47SJJGb3UxMcvTRZ0D-J7TybEk2LOxbo", "-aIhtH-uyTZO0VdstMzqn8OWaDB5tGj4kL9lJHSXOhY"), ephemeral,
            "dusk bot card secret v1".toByteArray(), "bound".toByteArray(), "hunter2".toByteArray(),
        )
        assertEquals("BHOOCgd5I7robQEmamEVXdGFIBuqWJDqkXd2AiQH0K4Snsb_gqVpfZypds301wuAunj6Izm9_xbdBa8lu7Vijfw", LinkCrypto.b64url(enc))
        assertEquals("6DNqNMY7ZoDjqXqaHPHK57GCkz3s2NI", LinkCrypto.b64url(text))
    }

    @Test fun aSecretLeavesOnlySealedAndStaysNowhere() = runBlocking {
        ok(offered(offer())); ok()
        val typed = WaitDesk.Typed("hunter2-never-seen")
        assertTrue(desk.submit(card("secret", secret()), typed, "b1", "t1"))
        val prepare = sent()
        val save = sent()
        assertEquals("/api/bots/b1/secret-cards/m1/save", save.first)
        assertEquals("true", prepare.second!!["prepare"]!!.jsonPrimitive.content)
        assertEquals(setOf("threadId", "remember", "sealed"), save.second!!.keys)
        assertFalse(listOf(prepare, save, desk.states.value, typed).any { "hunter2" in it.toString() })
        // taken once: a second tap sends nothing more
        assertFalse(desk.submit(card("secret", secret()), typed, "b1", "t1"))
        assertEquals(2, server.requestCount)
    }

    @Test fun aKeyNobodyTrustedSignedGetsNothing() = runBlocking {
        ok(offered(offer(signer = pair())))
        assertFalse(desk.submit(card("secret", secret()), WaitDesk.Typed("hunter2"), "b1", "t1"))
        assertEquals(WaitDesk.State.Failed(WaitDesk.UNTRUSTED), desk.states.value["m1"])
        assertEquals(1, server.requestCount)
        listOf(offer().copy(signature = null), offer().copy(identity = null), offer().copy(x = "AAAA"), offer().copy(keyId = "other"))
            .forEach { bad -> assertThrows(UntrustedPlace::class.java) { SecretSeal(bad) } }
    }

    @Test fun aRestartedPlaceGetsOneMoreTryWithItsNewKey() = runBlocking {
        ok(offered(offer())); ok("""{"error":"the key changed"}""", 409); ok(offered(offer())); ok()
        assertTrue(desk.submit(card("secret", secret()), WaitDesk.Typed("x"), "b1", "t1"))
        assertEquals(4, server.requestCount)
    }

    @Test fun aProviderKeyGoesSealedIntoTheSettings() = runBlocking {
        ok(offered(offer())); ok(); ok()
        val ask = card("secret", """"secret":{"target":"anthropicApiKey","label":"Anthropic API key","description":"d","placeholder":"","helpUrl":"","requestKey":"k"}""")
        assertTrue((ask.step as WaitCard.Secret).needsAdmin)
        assertTrue(desk.submit(ask, WaitDesk.Typed(" sk-ant-1 "), "b1", "t1"))
        val all = List(3) { sent() }
        assertEquals(listOf("/api/seal-key", "/api/config", "/api/bots/b1/secret-cards/m1/provided"), all.map { it.first })
        val body = all[1].second!!
        assertEquals("""{"everyClaudeBot":false}""", body["anthropic"].toString())
        assertEquals("""["anthropic.key"]""", body["sealedPaths"].toString())
        assertFalse("sk-ant" in body.toString())
    }

    @Test fun aMailboxWhoseServerIsUnknownPointsToTheComputer() = runBlocking {
        ok("""{"error":"We couldn't find your mail server. Type its name.","needsServer":true}""", 400)
        val ask = card("secret", """"secret":{"target":"customSecret","label":"Mailbox","description":"d","delivery":"email","address":"me@shop.example","requestKey":"k"}""")
        assertFalse(desk.submit(ask, WaitDesk.Typed("p"), "b1", "t1"))
        assertEquals(WaitDesk.State.Failed(WaitDesk.MAIL_SERVER_UNKNOWN), desk.states.value["m1"])
    }

    @Test fun eachAnswerGoesToItsCardsOwnRouteAndAFailureCanBeTriedAgain() = runBlocking {
        val signIn = card("signin", """"signIn":{"site":"github.com","place":"browser"}""")
        ok("{}", 503); ok()
        desk.take(WaitDesk.Move.Done, signIn, "b1", "t1")
        assertEquals(WaitDesk.State.Failed(WaitDesk.STEP_FAILED), desk.states.value["m1"])
        desk.take(WaitDesk.Move.Done, signIn, "b1", "t1")
        assertEquals(WaitDesk.State.Sent, desk.states.value["m1"])
        assertEquals("/api/bots/b1/sign-in-cards/m1/done", sent().first)
    }

    @Test fun connectingAnAppOpensItsPageAndNothingElse() = runBlocking {
        val app = card("connector", """"connector":{"slug":"gmail","label":"Gmail","status":"required"}""")
        ok("""{"url":"https://auth.example/go"}"""); ok("""{"url":"javascript:alert(1)"}"""); ok()
        assertEquals("https://auth.example/go", desk.connect(app, "work", "b1", "t1"))
        assertEquals("work", sent().second!!["alias"]!!.jsonPrimitive.content)
        assertFalse(WaitDesk.busy(desk.states.value["m1"]))
        assertNull(desk.connect(app, null, "b1", "t1"))
        desk.take(WaitDesk.Move.Skip, app, "b1", "t1")
        sent()
        assertEquals("/api/bots/b1/connector-cards/m1/dismiss", sent().first)
    }

    @Test fun idsNeverReachAnotherRoute() = runBlocking {
        desk.take(WaitDesk.Move.Done, card("signin", """"signIn":{"site":"a.b"}""").copy(id = "../../config"), "b1", "t1")
        assertEquals(0, server.requestCount)
        assertEquals(WaitDesk.State.Failed(WaitDesk.STEP_FAILED), desk.states.value["../../config"])
    }

}
