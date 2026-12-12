package bot.dusk.core

import bot.dusk.core.pairing.PairingInput
import bot.dusk.core.place.Transport
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64

class PairingInputTest {
    private fun link(json: String) = "duskbot://pair?m=" + Base64.getUrlEncoder().withoutPadding().encodeToString(json.toByteArray())

    private val payload = """{"v":2,"workspace":{"name":"MacBook-Pro","environmentId":"env-1","kind":"server"},
        "grant":{"id":"g1","secret":"omb_pair_x","expiresAt":2000,"issuedAt":1000},
        "via":[{"kind":"companion","url":"http://10.0.2.2:22047","net":"lan","priority":30},
               {"kind":"https","url":"https://d0123456789abcdef0123.dusk.bot"},
               {"kind":"companion","url":"http://example.com:80","net":"lan","priority":1},
               {"kind":"companion","url":"http://box.example.com","net":"tailnet","priority":2}]}"""

    @Test fun deepLinkPayloadParsesAndDropsBadRoutes() {
        val input = PairingInput.parse(link(payload)) as PairingInput.V2
        assertEquals("env-1", input.payload.workspace.environmentId)
        assertEquals(1000L, input.payload.grant.issuedAt)
        assertEquals(listOf<Transport>(Transport.Https("https://d0123456789abcdef0123.dusk.bot"), Transport.Local("http://10.0.2.2:22047", "lan", 30)), input.payload.via)
    }

    @Test fun universalLinkCarriesTypedCodeAndSignIn() {
        val m = link(payload).substringAfter("m=")
        val input = PairingInput.parse("https://dusk.bot/m/pair#m=$m&c=ABCD-EFGH-JKLM&a=ABCDEFGH&ae=a%40b.c&as=preview") as PairingInput.V2
        assertEquals("ABCDEFGHJKLM", input.typedCode)
        assertEquals("a@b.c", input.payload.signIn?.email)
        assertEquals("preview", input.payload.signIn?.service)
    }

    @Test fun rejectsWrongVersionAndEmptyRoutes() {
        assertEquals(PairingInput.Unknown, PairingInput.parse(link(payload.replace("\"v\":2", "\"v\":1"))))
        assertEquals(PairingInput.Unknown, PairingInput.parse(link("""{"v":2,"workspace":{"name":"x","kind":"mac"},"grant":{"id":"g","secret":"s","expiresAt":1},"via":[{"kind":"https","url":"http://plain.example.com"}]}""")))
    }

    @Test fun classifiesTypedInputs() {
        assertEquals(PairingInput.TypedCode("ABCD1234EFGH"), PairingInput.parse("abcd-1234-efgh"))
        assertEquals(PairingInput.PhoneSignInCode("ABCDEFGH"), PairingInput.parse("abcd efgh"))
        assertEquals(PairingInput.StoreLink, PairingInput.parse("https://play.google.com/store/apps/details?id=bot.dusk.mobile"))
        assertEquals(PairingInput.StoreLink, PairingInput.parse("https://dusk.bot/download"))
        assertEquals(PairingInput.Unknown, PairingInput.parse("hello"))
    }

    @Test fun legacyForms() {
        val server = PairingInput.parse("https://vps.example.com/pair#code=ABCD-EFGH-1234") as PairingInput.Legacy
        assertEquals("https://vps.example.com", server.origin)
        assertEquals("ABCDEFGH1234", server.code)
        val typed = PairingInput.parse("https://vps.example.com ABCD-EFGH-1234") as PairingInput.Legacy
        assertEquals("ABCDEFGH1234", typed.code)
        val v1 = PairingInput.parse("duskbot://pair?address=http%3A%2F%2F192.168.1.4%3A8800&token=dusk_pair_abcdefghijklmnopqrstuvwxyz&code=123456&name=Mac") as PairingInput.Legacy
        assertEquals("http://192.168.1.4:8800", v1.origin)
        assertEquals("123456", v1.code)
        assertEquals("Mac", v1.name)
    }

    @Test fun signInLink() {
        val s = PairingInput.parse("https://dusk.bot/m/signin#c=abcdefgh&email=a%40b.c&s=production&o=https%3A%2F%2Fd0123456789abcdef0123.dusk.bot") as PairingInput.SignInLink
        assertEquals("ABCDEFGH", s.code)
        assertEquals("a@b.c", s.email)
        assertEquals("https://d0123456789abcdef0123.dusk.bot", s.cloud)
    }

    @Test fun originRules() {
        assertEquals("http://10.0.2.2:22047", PairingInput.origin("http://10.0.2.2:22047"))
        assertEquals("http://mac.local:8800", PairingInput.origin("http://mac.local:8800/"))
        assertEquals("https://x.example.com", PairingInput.origin("https://x.example.com:443"))
        assertNull(PairingInput.origin("http://x.example.com"))
        assertNull(PairingInput.origin("https://x.example.com/path"))
        assertTrue(PairingInput.origin("http://box.tail1234.ts.net:9") != null)
    }
}
