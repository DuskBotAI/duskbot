package bot.dusk.core.data

import bot.dusk.core.model.OkAnswer
import bot.dusk.core.model.SyncedPrefWrite
import bot.dusk.core.model.SyncedPrefs
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject

data class SettingsState(
    /** `GET /api/config`, kept whole: the settings screens pick what they show. */
    val config: JsonObject? = null,
    val synced: Map<String, String?> = emptyMap(),
    val error: DuskException? = null,
)

class SettingsRepository(private val api: ApiClient) {
    private val _state = MutableStateFlow(SettingsState())
    val state: StateFlow<SettingsState> = _state.asStateFlow()

    suspend fun refresh() {
        try {
            val config = api.get<JsonObject>("/api/config")
            val prefs = api.get<SyncedPrefs>("/api/settings-sync/ui", background = true)
            _state.value = SettingsState(config, prefs.prefs.mapValues { it.value.value })
        } catch (e: DuskException) {
            _state.value = _state.value.copy(error = e)
            throw e
        }
    }

    /** The phone's own config write (src/mobile/sheets/SettingsSheet.tsx): the account's face, or null to clear it. */
    suspend fun setAccountFace(face: JsonObject?) {
        val body = buildJsonObject { putJsonObject("profile") { put("accountFace", face ?: JsonNull) } }
        val config = api.json<JsonObject, JsonObject>("PUT", "/api/config", body)
        _state.value = _state.value.copy(config = config)
    }

    /** `PATCH /api/config` with a partial config (e.g. `{features:{...}}`); keeps the full config the place answers with. */
    suspend fun patchConfig(body: JsonObject): JsonObject {
        val config = api.json<JsonObject, JsonObject>("PATCH", "/api/config", body)
        _state.value = _state.value.copy(config = config)
        return config
    }

    /** A UI pref shared with the desktop (`/api/settings-sync/ui`); the newest `at` wins on the place. */
    suspend fun putSynced(name: String, value: String, at: Long = System.currentTimeMillis()) {
        api.json<SyncedPrefWrite, OkAnswer>("PUT", "/api/settings-sync/ui", SyncedPrefWrite(name, value, at))
        _state.value = _state.value.copy(synced = _state.value.synced + (name to value))
    }
}
