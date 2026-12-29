package bot.dusk.core.account

import bot.dusk.core.place.PlaceCloud
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.Transport
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AccountCloudsTest {
    private fun place(id: String, url: String? = null, cloud: PlaceCloud? = null) = PlaceRecord(
        id = id, environmentId = id, label = id, transport = if (url == null) "companion" else "https", origin = url,
        via = listOf(url?.let { Transport.Https(it) } ?: Transport.Local("http://10.0.0.2:1")), sessionRef = "s", addedAt = 1, lastUsedAt = 1, cloud = cloud,
    )
    private fun cloud(id: String, status: String = "ready", origin: String? = "https://$id.dusk.bot", deleteAfter: Long? = null) =
        AccountCloud(id, id, status, origin, primary = true, asleep = false, deleteAfter = deleteAfter)
    private fun list(vararg clouds: AccountCloud) = AccountPlaces(clouds.toList(), emptyList(), emptyList())

    @Test fun aCloudIsKnownByItsAddressAndRememberedOnceItHasNone() {
        assertEquals(PlaceCloud("c1", "a"), AccountClouds.refOf(place("p", "https://c1.dusk.bot"), "a", list(cloud("c1"))))
        val ended = list(cloud("c1", "ended", origin = null, deleteAfter = 9))
        assertNull(AccountClouds.refOf(place("p", "https://c1.dusk.bot"), "a", ended))
        assertEquals(PlaceCloud("c1", "a"), AccountClouds.refOf(place("p", "https://c1.dusk.bot", PlaceCloud("c1", "a")), "a", ended))
        assertEquals(PausedCloud(9), AccountClouds.paused(ended.clouds[0]))
        assertNull(AccountClouds.paused(cloud("c1")))
        assertEquals(PausedCloud(5), AccountClouds.paused(cloud("c1", "payment_problem").copy(payment = CloudPayment(5, trial = true))))
    }

    @Test fun signingOutTakesOnlyThatAccountsClouds() {
        val mine = place("mine", "https://c1.dusk.bot")
        val theirs = place("theirs", "https://c2.dusk.bot", PlaceCloud("c2", "b"))
        val mac = place("mac")
        val own = place("own", "https://bots.example.com")
        val all = listOf(mine, theirs, mac, own)
        assertEquals(listOf("mine"), AccountClouds.leaving(all, "a", list(cloud("c1")), onlyAccount = false))
        assertEquals("the list could not be read", listOf("mine"), AccountClouds.leaving(all, "a", null, onlyAccount = true))
        assertEquals("another account is here: only what is known", emptyList<String>(), AccountClouds.leaving(all, "a", null, onlyAccount = false))
    }
}
