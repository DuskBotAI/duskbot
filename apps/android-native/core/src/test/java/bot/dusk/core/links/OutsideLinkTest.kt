package bot.dusk.core.links

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64

class OutsideLinkTest {
    private val m = Base64.getUrlEncoder().withoutPadding().encodeToString(
        """{"v":2,"workspace":{"name":"Studio Mac","kind":"mac"},"grant":{"id":"g1","secret":"s","expiresAt":2000},
           "via":[{"kind":"https","url":"https://d0123456789abcdef0123.dusk.bot"}]}""".toByteArray(),
    )

    @Test fun v2PairLinksAskWithTheirName() {
        val deep = OutsideLink.classify("duskbot://pair?m=$m") as OutsideLink.Pair
        assertEquals("Studio Mac", deep.label)
        val universal = OutsideLink.classify("https://dusk.bot/m/pair#m=$m") as OutsideLink.Pair
        assertEquals("Studio Mac", universal.label)
        assertEquals("duskbot://pair?m=$m", universal.link)
    }

    @Test fun legacyPairLinksAskWithNameOrHost() {
        val token = "dusk_pair_" + "a".repeat(20)
        val named = OutsideLink.classify("duskbot://pair?address=https%3A%2F%2Fbox.example.com&token=$token&name=Office") as OutsideLink.Pair
        assertEquals("Office", named.label)
        val bare = OutsideLink.classify("duskbot://pair?address=https%3A%2F%2Fbox.example.com&token=$token") as OutsideLink.Pair
        assertEquals("box.example.com", bare.label)
    }

    @Test fun controlCharactersNeverReachTheQuestion() {
        val token = "dusk_pair_" + "a".repeat(20)
        val link = OutsideLink.classify("duskbot://pair?address=https%3A%2F%2Fbox.example.com&token=$token&name=Of%0Afice") as OutsideLink.Pair
        assertEquals("Office", link.label)
    }

    @Test fun brokenPairLinksAreNotPairs() {
        assertEquals(OutsideLink.Other, OutsideLink.classify("duskbot://pair?m=%%%"))
        assertEquals(OutsideLink.Other, OutsideLink.classify("duskbot://pair?address=https%3A%2F%2Fx.com&token=nope"))
    }

    @Test fun signInLinks() {
        val deep = OutsideLink.classify("duskbot://signin?email=me%40x.y&c=qwertyui") as OutsideLink.SignIn
        assertEquals("me@x.y", deep.input.email)
        assertEquals("QWERTYUI", deep.input.code)
        val bare = OutsideLink.classify("https://dusk.bot/m/signin") as OutsideLink.SignIn
        assertEquals("", bare.input.email)
        assertEquals(null, bare.input.code)
        val universal = OutsideLink.classify("https://dusk.bot/m/signin#email=a%40b.c") as OutsideLink.SignIn
        assertEquals("a@b.c", universal.input.email)
    }

    @Test fun openLinks() {
        assertEquals(OutsideLink.Open("duskbot://open?bot=b1&thread=t1"), OutsideLink.classify("https://dusk.bot/m/open?bot=b1&thread=t1"))
        assertEquals(OutsideLink.Open("duskbot://open?bot=b1"), OutsideLink.classify("duskbot://open?bot=b1"))
    }

    @Test fun everythingElseIsOther() {
        listOf("https://evil.example/m/pair#m=$m", "http://dusk.bot/m/pair#m=$m", "duskbot://wipe", "", "hello").forEach {
            assertTrue(it, OutsideLink.classify(it) == OutsideLink.Other)
        }
    }
}
