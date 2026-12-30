package bot.dusk.core.relay

import bot.dusk.core.net.DuskJson
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test
import java.security.GeneralSecurityException

/** Vectors made by the phone app's TypeScript and the link agent (core/vectors/relay-vectors.mjs). */
class RelayVectorsTest {
    private val v: JsonObject = DuskJson.parseToJsonElement(
        javaClass.getResource("/relay/vectors.json")!!.readText(),
    ).jsonObject

    private fun JsonObject.s(key: String) = this[key]!!.jsonPrimitive.content
    private fun JsonObject.o(key: String) = this[key]!!.jsonObject
    private fun b(value: String) = LinkCrypto.unb64(value)

    @Test fun x25519PublicKeysMatchNode() {
        val x = v.o("x25519")
        assertEquals(x.s("phonePub"), LinkCrypto.b64url(X25519.publicKey(b(x.s("phonePriv")))))
        assertEquals(x.s("agentPub"), LinkCrypto.b64url(X25519.publicKey(b(x.s("agentPriv")))))
        assertEquals(x.s("phonePkcs8"), LinkCrypto.b64url(X25519.pkcs8(b(x.s("phonePriv")))))
    }

    @Test fun deviceChannelKeyMatchesPhoneAndAgent() {
        val x = v.o("x25519")
        assertEquals(x.s("channelKey"), LinkCrypto.b64url(LinkCrypto.deviceChannelKey(x.s("phonePkcs8"), x.s("agentPub"), x.s("channel"))))
    }

    @Test fun platformAndFallbackX25519Agree() {
        val x = v.o("x25519")
        val viaPlatform = X25519.sharedSecret(b(x.s("phonePriv")), b(x.s("agentPub")), platform = true)
        val viaFallback = X25519.sharedSecret(b(x.s("phonePriv")), b(x.s("agentPub")), platform = false)
        assertArrayEquals(viaPlatform, viaFallback)
        assertArrayEquals(viaFallback, X25519.sharedSecret(b(x.s("agentPriv")), b(x.s("phonePub")), platform = false))
    }

    @Test fun x25519MatchesRfc7748() {
        fun hex(s: String) = s.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
        val scalar = hex("a546e36bf0527c9d3b16154b82465edd62144c0ac1fc5a18506a2244ba449ac4")
        val u = hex("e6db6867583030db3594c1a424b15f7c726624ec26b3353b10a903a6d0ab1c4c")
        assertEquals("c3da55379de9c6908e94ea4df28d084f32eccf03491c71f754b4075577a28552", LinkCrypto.hex(X25519.scalarMult(scalar, u)))
        val alice = hex("77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a")
        assertEquals("8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a", LinkCrypto.hex(X25519.publicKey(alice)))
        val bobPub = hex("de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f")
        assertEquals("4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742", LinkCrypto.hex(X25519.sharedSecret(alice, bobPub, platform = false)))
        assertEquals("4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742", LinkCrypto.hex(X25519.sharedSecret(alice, bobPub, platform = true)))
    }

    @Test fun zeroSharedSecretIsRefused() {
        assertThrows(GeneralSecurityException::class.java) { X25519.sharedSecret(ByteArray(32) { 7 }, ByteArray(32), platform = false) }
    }

    @Test fun hkdfAndSha256MatchNode() {
        val h = v.o("hkdf")
        assertEquals(h.s("okm"), LinkCrypto.b64url(LinkCrypto.hkdf(b(h.s("ikm")), h.s("salt"), h.s("info"), 16)))
        val sha = v.o("sha256hex")
        assertEquals(sha.s("hex"), LinkCrypto.sha256hex(sha.s("input")))
    }

    @Test fun phoneFramesSealByteForByte() {
        val key = b(v.o("x25519").s("channelKey"))
        val fixed = v.o("sealFixedIv")
        val iv = b(fixed.s("iv"))
        val ts = fixed["ts"]!!.jsonPrimitive.long
        val frames = mapOf(
            "req" to RelayFrames.req("abcdefghijkl", "POST", "/api/mobile/redeem?x=1&y=%C3%A9", linkedMapOf("authorization" to "Bearer dusk_sess_x", "content-type" to "application/json"), end = false),
            "body" to RelayFrames.body("abcdefghijkl", LinkCrypto.b64url("{\"secret\":\"omb_pair_é\"}".toByteArray()), end = true),
            "cancel" to RelayFrames.cancel("abcdefghijkl"),
        )
        for ((name, frame) in frames) {
            val want = fixed.o(name)
            val plain = RelayFrames.plaintext(frame, ts)
            assertEquals(name, want.s("plain"), plain.toString(Charsets.UTF_8))
            assertEquals(name, want.s("sealed"), LinkCrypto.b64url(LinkCrypto.sealRaw(key, fixed.s("aad"), plain, iv)))
        }
    }

    @Test fun opensWhatThePhoneAppSealed() {
        val key = b(v.o("x25519").s("channelKey"))
        val p = v.o("phoneSeal")
        assertEquals(p.s("plain"), LinkCrypto.unseal(key, p.s("aad"), p.s("sealed")).toString(Charsets.UTF_8))
        assertThrows(GeneralSecurityException::class.java) { LinkCrypto.unseal(key, "abcdefgh23|to-app", p.s("sealed")) }
    }

    @Test fun opensTheAgentsFrames() {
        val key = b(v.o("x25519").s("channelKey"))
        val channel = v.o("x25519").s("channel")
        val list = v["toApp"] as kotlinx.serialization.json.JsonArray
        val opened = list.map { item ->
            val one = item.jsonObject
            val ts = one["ts"]!!.jsonPrimitive.content.toDouble()
            RelayFrames.open(key, channel, RelayFrames.TO_APP, one.s("sealed"), FrameGuard { ts.toLong() })!!
        }
        assertEquals(listOf("head", "data", "end", "err"), opened.map { it.t })
        assertEquals(200, opened[0].status)
        assertEquals("text/event-stream", opened[0].headers["content-type"])
        assertEquals(1796653000000.0, opened[0].since!!, 0.0)
        assertEquals("data: {\"kind\":\"hello\"}\n\n", LinkCrypto.unb64(opened[1].d!!).toString(Charsets.UTF_8))
        assertEquals(26L, opened[2].n)
        assertEquals("upstream closed", opened[3].message)
        assertEquals("mnopqrstuvwx", opened[0].r)

        val bin = v.o("toAppBytes")
        val ts = bin["ts"]!!.jsonPrimitive.content.toDouble()
        val frame = RelayFrames.open(key, channel, RelayFrames.TO_APP, bin.s("sealed"), FrameGuard { ts.toLong() })!!
        assertEquals("bytes", frame.t)
        assertEquals(bin.s("r"), frame.r)
        assertArrayEquals(b(bin.s("bytes")), frame.bytes)
        assertEquals(ts, frame.ts!!, 0.0)
    }

    @Test fun guardDropsReplaysAndStaleFrames() {
        val key = b(v.o("x25519").s("channelKey"))
        val channel = v.o("x25519").s("channel")
        val one = (v["toApp"] as kotlinx.serialization.json.JsonArray)[0].jsonObject
        val ts = one["ts"]!!.jsonPrimitive.content.toDouble().toLong()
        val guard = FrameGuard { ts }
        assertNotNull(RelayFrames.open(key, channel, RelayFrames.TO_APP, one.s("sealed"), guard))
        assertNull(RelayFrames.open(key, channel, RelayFrames.TO_APP, one.s("sealed"), guard))
        assertNull(RelayFrames.open(key, channel, RelayFrames.TO_APP, one.s("sealed"), FrameGuard { ts + 6 * 60_000 }))
    }

    @Test fun createdSecretsRoundTrip() {
        val mine = LinkCrypto.createRelaySecrets()
        val theirs = LinkCrypto.randomBytes(32)
        val theirPub = LinkCrypto.b64url(X25519.publicKey(theirs))
        val a = LinkCrypto.deviceChannelKey(mine.priv, theirPub, "abcdefgh23")
        val b = LinkCrypto.hkdf(X25519.sharedSecret(theirs, LinkCrypto.unb64(mine.pub)), "omb-link-v1|abcdefgh23", "seal", 32)
        assertArrayEquals(a, b)
        assertEquals(43, mine.token.length)
        assertEquals(JsonPrimitive(mine.pub), JsonPrimitive(LinkCrypto.b64url(X25519.publicKey(X25519.fromPkcs8(LinkCrypto.unb64(mine.priv))))))
    }
}
