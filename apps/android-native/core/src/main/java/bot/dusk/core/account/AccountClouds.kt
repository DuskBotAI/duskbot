package bot.dusk.core.account

import bot.dusk.core.place.PlaceCloud
import bot.dusk.core.place.PlaceRecord
import bot.dusk.core.place.Transport
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

/** A dusk cloud stopped for its plan. [keptUntil] is when its bots and chats are deleted; null when the account did not say. */
data class PausedCloud(val keptUntil: Long?)

/** Which saved places are an account's dusk clouds (iOS: DuskKit PausedCloud.swift, DuskSession.accountCloudsHere). */
object AccountClouds {
    /** Null for a cloud that runs. */
    fun paused(cloud: AccountCloud): PausedCloud? = when (cloud.status) {
        "ended" -> PausedCloud(cloud.deleteAfter)
        "payment_problem" -> PausedCloud(cloud.payment?.fixBy)
        else -> null
    }

    /**
     * The cloud of [account]'s [places] that [record] is: the one it remembers, else the one at its address. An ended
     * cloud is listed with no address, which is why a place remembers its cloud.
     */
    fun refOf(record: PlaceRecord, account: String, places: AccountPlaces): PlaceCloud? {
        val listed = places.clouds.map { it.id to it.origin } + places.teams.map { it.id to it.origin }
        record.cloud?.let { known -> if (known.accountId == account && listed.any { it.first == known.id }) return known }
        val hosts = hosts(record)
        return listed.firstOrNull { (_, origin) -> origin?.toHttpUrlOrNull()?.host?.let { it in hosts } == true }?.let { PlaceCloud(it.first, account) }
    }

    /**
     * The saved places that leave with [account] when it signs out. [places] is null when its list could not be read:
     * then what it is remembered to own, and, when it is the [onlyAccount], every place served from dusk.bot.
     */
    fun leaving(records: List<PlaceRecord>, account: String, places: AccountPlaces?, onlyAccount: Boolean): List<String> = records.filter { r ->
        r.cloud?.accountId == account || (places?.let { refOf(r, account, it) != null } ?: (onlyAccount && r.cloud == null && hosts(r).any { it.endsWith(".dusk.bot") }))
    }.map { it.id }

    private fun hosts(record: PlaceRecord): Set<String> =
        (record.via.filterIsInstance<Transport.Https>().map { it.url } + listOfNotNull(record.origin?.takeIf { it.startsWith("https://") }))
            .mapNotNullTo(HashSet()) { it.toHttpUrlOrNull()?.host }
}
