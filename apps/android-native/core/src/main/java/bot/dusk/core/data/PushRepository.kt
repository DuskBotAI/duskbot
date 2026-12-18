package bot.dusk.core.data

import bot.dusk.core.model.DeviceAdopt
import bot.dusk.core.model.DeviceStatus
import bot.dusk.core.model.OkAnswer
import bot.dusk.core.model.PresenceBody
import bot.dusk.core.model.PushAnswer
import bot.dusk.core.model.PushRegistration
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.storage.KeyValueStore

/** Where the phone's push token comes from. The FCM SDK is not wired yet; the app supplies one when it is. */
fun interface PushTokenSource {
    suspend fun token(): String?
}

/**
 * Push registration and presence for one place (protocol 2.11, 2.12). Android always draws its own notifications, so
 * FCM registrations carry `draws: true`.
 */
class PushRepository(
    private val api: ApiClient,
    private val prefs: KeyValueStore,
    private val placeId: String,
    private val device: DeviceAdopt,
) {
    /** A legacy `/api/pair` session is not yet a paired phone: adopt it before push or presence. */
    suspend fun ensurePaired(): DeviceStatus = try {
        api.get<DeviceStatus>("/api/mobile/device", background = true)
    } catch (e: DuskException.NotFound) {
        if (e.code != "not_paired") throw e
        api.json<DeviceAdopt, DeviceStatus>("POST", "/api/mobile/device", device)
    }

    /** Registers [fcmToken] unless the same registration was already sent and the place still holds it. */
    suspend fun register(fcmToken: String, previewKey: String? = null): PushAnswer? {
        val registration = PushRegistration(service = "fcm", token = fcmToken, previewKey = previewKey, draws = true)
        val json = DuskJson.encodeToString(PushRegistration.serializer(), registration)
        val status = ensurePaired()
        val stale = status.previewKey == false && previewKey != null
        if (!stale && prefs.get(lastKey()) == json && status.delivering != null) return null
        val answer = api.json<PushRegistration, PushAnswer>("PUT", "/api/mobile/push", registration)
        prefs.put(lastKey(), json)
        return answer
    }

    suspend fun presence(away: Boolean, threadId: String?) {
        api.json<PresenceBody, OkAnswer>("PUT", "/api/mobile/presence", PresenceBody(away, threadId), background = true)
    }

    private fun lastKey() = lastKey(placeId)

    companion object {
        fun lastKey(placeId: String) = "dusk.mobile.push.$placeId"
    }
}
