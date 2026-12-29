package bot.dusk.core.chat

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import bot.dusk.core.net.DuskJson
import bot.dusk.core.relay.SealKey
import bot.dusk.core.relay.Sealed
import bot.dusk.core.relay.SecretSeal
import bot.dusk.core.relay.UntrustedPlace
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.addJsonArray
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject

/**
 * Carries out the steps a bot waits on the person for (iOS: DuskKit WaitDesk.swift). Security: a typed secret passes
 * through [submit] alone, sealed for the place; it is never kept here, in a draft, the outbox, the transcript or a log.
 */
class WaitDesk(private val api: () -> ApiClient?) {
    sealed interface State {
        data object Working : State
        /** Taken by the place; the card settles when its row says so. */
        data object Sent : State
        data class Failed(val words: String) : State
    }

    /** What the person typed into a secret card. It never prints what it holds. */
    class Typed(val value: String, val username: String = "", val totp: String = "", val address: String = "", val keep: Boolean = true) {
        override fun toString() = "Typed"
    }

    enum class Move { Done, Skip, Resume }

    private val _states = MutableStateFlow<Map<String, State>>(emptyMap())
    val states: StateFlow<Map<String, State>> = _states.asStateFlow()

    /** Seals and sends a secret; true once the place has it. */
    suspend fun submit(card: WaitCard, typed: Typed, botId: String?, threadId: String): Boolean {
        val secret = card.step as? WaitCard.Secret ?: return false
        if (!card.waiting || typed.value.isBlank() || !claim(card.id)) return false
        val saved = run(card.id, SECRET_FAILED) { client ->
            val owner = botId ?: throw DuskException.Protocol("no bot asks")
            when (val use = secret.use) {
                is WaitCard.Use.Setting -> client.saveSetting(use.path, typed.value.trim())
                WaitCard.Use.OnePassword -> client.connectOnePassword(typed.value.trim())
                else -> return@run client.saveCard(typed, secret, owner, threadId, card.id)
            }
            client.step("secret-cards", "provided", owner, threadId, card.id)
        }
        // the place asks for the server's name, which only the computer's card has room for
        if (!saved && secret.use is WaitCard.Use.Email) _states.update { now ->
            if ((now[card.id] as? State.Failed)?.words?.contains("mail server") == true) now + (card.id to State.Failed(MAIL_SERVER_UNKNOWN)) else now
        }
        return saved
    }

    /** Done, Not now and Try again, for any of the cards. */
    suspend fun take(move: Move, card: WaitCard, botId: String?, threadId: String) {
        if ((!card.waiting && card.stuck == null) || !claim(card.id)) return
        val (route, verb) = when (card.step) {
            is WaitCard.Secret -> "secret-cards" to if (move == Move.Skip) "dismiss" else "resume"
            is WaitCard.SignIn -> "sign-in-cards" to if (move == Move.Skip) "cancel" else "done"
            is WaitCard.Connector -> "connector-cards" to if (move == Move.Skip) "dismiss" else "resume"
        }
        run(card.id, STEP_FAILED) { it.step(route, verb, botId ?: throw DuskException.Protocol("no bot asks"), threadId, card.id) }
    }

    /** The page where the person connects the app; null when it couldn't start. */
    suspend fun connect(card: WaitCard, alias: String?, botId: String?, threadId: String): String? {
        if (card.step !is WaitCard.Connector || !card.waiting || !claim(card.id)) return null
        var page: String? = null
        run(card.id, "Couldn't open the sign-in page. Try again.") { client ->
            val body = buildJsonObject { put("threadId", threadId); if (!alias.isNullOrBlank()) put("alias", alias.trim()) }
            val path = "/api/bots/${id(botId)}/connector-cards/${id(card.id)}/authorize"
            page = client.json<JsonObject, JsonObject>("POST", path, body)["url"].string()?.takeIf(WaitCard::isPage) ?: throw DuskException.Protocol("no sign-in page")
        }
        // the card itself goes on waiting for the page
        _states.update { if (it[card.id] == State.Sent) it - card.id else it }
        return page
    }

    /** Asks whether the app is connected yet; the row says so when it is. */
    suspend fun connected(card: WaitCard, botId: String?, threadId: String): Boolean = try {
        val path = "/api/bots/${id(botId)}/connector-cards/${id(card.id)}/status"
        api()?.get<JsonObject>(path, mapOf("threadId" to threadId), background = true)?.get("connected").truthy
    } catch (_: DuskException) { false }

    /** Takes the card for one step, so a double tap is one. */
    private fun claim(id: String): Boolean {
        while (true) {
            val now = _states.value
            if (busy(now[id])) return false
            if (_states.compareAndSet(now, now + (id to State.Working))) return true
        }
    }

    private suspend fun run(id: String, otherwise: String, work: suspend (ApiClient) -> Unit): Boolean {
        val end = try {
            work(api() ?: throw DuskException.Protocol("no connection"))
            State.Sent
        } catch (_: UntrustedPlace) {
            State.Failed(UNTRUSTED)
        } catch (_: java.security.GeneralSecurityException) {
            State.Failed(otherwise)
        } catch (e: DuskException) {
            State.Failed(placeWords(e) ?: otherwise)
        }
        _states.update { it + (id to end) }
        return end == State.Sent
    }

    companion object {
        const val SECRET_FAILED = "Couldn't send that securely. Try again."
        const val UNTRUSTED = "This place couldn't prove it is the one you linked, so nothing was sent."
        const val MAIL_SERVER_UNKNOWN = "We couldn't reach your mail server. Finish this card in dusk bot on your computer, where you can add its name."
        const val STEP_FAILED = "That didn't go through. Try again."

        fun busy(state: State?): Boolean = state == State.Working || state == State.Sent

        /** The place's own words say what to change; anything else is ours. */
        private fun placeWords(e: DuskException): String? {
            val code = when (e) {
                is DuskException.Forbidden -> e.code
                is DuskException.NotFound -> e.code
                is DuskException.Conflict -> e.code
                is DuskException.Http -> e.code?.takeIf { e.status in 400..499 || it == "secret_store_failed" }
                else -> null
            }
            return if (code == null) null else e.detail.substringAfter(' ').trim().ifEmpty { null }
        }

        private val SAFE = Regex("^[\\w-]{1,128}$")
        private fun id(value: String?): String = value?.takeIf(SAFE::matches) ?: throw DuskException.Protocol("bad id")

        @Serializable
        private data class Offered(val sealKey: SealKey)

        private suspend fun ApiClient.step(route: String, verb: String, botId: String, threadId: String, messageId: String) {
            json<JsonObject, JsonObject>("POST", "/api/bots/${id(botId)}/$route/${id(messageId)}/$verb", buildJsonObject { put("threadId", threadId) })
        }

        /** Seals with the place's key and sends; a place that restarted since has a new key, which gets one more try. */
        private suspend fun sealed(key: suspend () -> SealKey, send: suspend (SecretSeal) -> Unit) {
            val first = key()
            try {
                send(SecretSeal(first))
            } catch (e: DuskException.Conflict) {
                val fresh = key()
                if (fresh == first) throw e
                send(SecretSeal(fresh))
            }
        }

        /** `POST /api/bots/:id/secret-cards/:id/save`. */
        private suspend fun ApiClient.saveCard(typed: Typed, secret: WaitCard.Secret, botId: String, threadId: String, messageId: String) {
            val path = "/api/bots/${id(botId)}/secret-cards/${id(messageId)}/save"
            val keep = secret.canBeKept && typed.keep
            val value = if (secret.isLogin) DuskJson.encodeToString(JsonObject.serializer(), buildJsonObject { put("password", typed.value); put("totp", typed.totp.trim()) }) else typed.value.trim()
            fun body(sealed: Sealed) = buildJsonObject {
                put("threadId", threadId)
                when {
                    secret.use is WaitCard.Use.Email -> put("address", typed.address.trim())
                    secret.isLogin -> { put("username", typed.username.trim()); put("remember", keep) }
                    else -> put("remember", keep)
                }
                putSealed(sealed)
            }
            sealed({ json<JsonObject, Offered>("POST", path, buildJsonObject { put("threadId", threadId); put("prepare", true) }).sealKey }) { seal ->
                json<JsonObject, JsonObject>("POST", path, body(seal.card(value, botId, threadId, messageId, secret.requestKey, keep)))
            }
        }

        private fun JsonObjectBuilder.putSealed(sealed: Sealed) = put("sealed", DuskJson.encodeToJsonElement(Sealed.serializer(), sealed))

        private suspend fun ApiClient.sealKey(): SealKey = get<Offered>("/api/seal-key").sealKey

        private fun SecretSeal.named(name: String, value: String, purpose: String, target: List<String>): Sealed = values(
            plain = buildJsonObject { putJsonObject("values") { put(name, value) } }.toString(),
            bound = buildJsonArray { add("openmausbot-sealed-value-v1"); add(key.keyId); add(purpose); addJsonArray { target.forEach { add(it) } } }.toString(),
        )

        /** `PUT /api/config` with one key of the place's settings, sealed. */
        private suspend fun ApiClient.saveSetting(path: List<String>, value: String) {
            val dotted = path.joinToString(".")
            sealed({ sealKey() }) { seal ->
                json<JsonObject, JsonElement>("PUT", "/api/config", buildJsonObject {
                    // the first Anthropic key leaves every bot signed in to Claude on its sign-in
                    putJsonObject(path[0]) { if (path[0] == "anthropic") put("everyClaudeBot", false) }
                    putSealed(seal.named(dotted, value, "config", listOf(dotted)))
                    putJsonArray("sealedPaths") { add(JsonPrimitive(dotted)) }
                })
            }
        }

        /** `POST /api/logins/1password`, sealed. */
        private suspend fun ApiClient.connectOnePassword(token: String) = sealed({ sealKey() }) { seal ->
            json<JsonObject, JsonElement>("POST", "/api/logins/1password", buildJsonObject { putSealed(seal.named("token", token, "onepassword.connect", emptyList())) })
        }
    }
}
