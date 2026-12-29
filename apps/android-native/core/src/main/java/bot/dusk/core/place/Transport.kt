@file:OptIn(ExperimentalSerializationApi::class)

package bot.dusk.core.place

import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonClassDiscriminator

/** One way to reach a place (shared/mobile-link.ts MobileTransport). */
@Serializable
@JsonClassDiscriminator("kind")
sealed interface Transport {
    @Serializable @SerialName("https")
    data class Https(val url: String, val spki: String? = null) : Transport

    /** A computer's companion sidecar on LAN, tailnet or Bonjour (wire kind "companion"). */
    @Serializable @SerialName("companion")
    data class Local(val url: String, val net: String = "lan", val priority: Int = 0) : Transport

    /** Sealed tunnel through the link service. In a pairing payload `token`/`key` open its one-time grant channel; a saved
     * place reaches its own device channel from [PlaceRecord.relay] and the phone's relay keys instead. */
    @Serializable @SerialName("relay")
    data class Relay(val base: String, val channel: String, val token: String? = null, val key: String? = null) : Transport

    /** What a phone remembers a route that worked by: its address, or "relay". */
    val routeKey: String
        get() = when (this) {
            is Https -> url
            is Local -> url
            is Relay -> "relay"
        }
}

@Serializable
data class RelayInfo(val base: String, val channel: String, val agentPub: String? = null)

@Serializable
data class PlaceCapabilities(
    val chat: Boolean = true,
    val uploads: Boolean = true,
    val computerView: Boolean = true,
    val computerControl: Boolean = true,
    val routines: Boolean = true,
    val settingsWrite: Boolean = false,
    val notifications: Boolean = true,
    val openOnDesktop: Boolean = true,
)

/** The account dusk cloud a saved place is. */
@Serializable
data class PlaceCloud(
    val id: String,
    /** The signed-in account that owns it, which may not be the one in use. */
    val accountId: String,
)

/** One saved place (shared/mobile-link.ts MobileConnectionRecord). The session token lives in the secret store. */
@Serializable
data class PlaceRecord(
    val id: String,
    val environmentId: String,
    val label: String,
    val transport: String,
    val origin: String? = null,
    val relay: RelayInfo? = null,
    val relayLate: Boolean? = null,
    val via: List<Transport> = emptyList(),
    val sessionRef: String,
    val sessionId: String? = null,
    val deviceId: String? = null,
    val capabilities: PlaceCapabilities = PlaceCapabilities(),
    val addedAt: Long,
    val lastUsedAt: Long,
    /** The dusk cloud this place is, once an account here said so. */
    val cloud: PlaceCloud? = null,
) {
    /** Every route to try: `via` (or the one it was redeemed over for records without it), and a relay opened after pairing. */
    val routes: List<Transport>
        get() {
            val saved = via.ifEmpty {
                listOfNotNull(origin?.let { if (transport == "companion") Transport.Local(it) else Transport.Https(it) })
            }
            val late = relay?.takeIf { relayLate == true && it.agentPub != null && saved.none { route -> route is Transport.Relay } }
            return if (late != null) saved + Transport.Relay(late.base, late.channel) else saved
        }
}
