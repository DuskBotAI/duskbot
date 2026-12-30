package bot.dusk.core.data

import bot.dusk.core.model.Instance
import bot.dusk.core.model.InstancesAnswer
import bot.dusk.core.model.ModelPatch
import bot.dusk.core.model.ModelSelection
import bot.dusk.core.model.TaskPatchAnswer
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class ModelsState(val instances: List<Instance> = emptyList(), val loading: Boolean = false, val error: DuskException? = null)

/** The AIs a place can run and the model a thread uses (protocol 2.9). */
class ModelsRepository(private val api: ApiClient) {
    private val _state = MutableStateFlow(ModelsState())
    val state: StateFlow<ModelsState> = _state.asStateFlow()

    suspend fun refresh(fresh: Boolean = false) {
        _state.value = _state.value.copy(loading = true)
        try {
            val answer = api.get<InstancesAnswer>("/api/instances", if (fresh) mapOf("fresh" to "1") else emptyMap())
            _state.value = ModelsState(answer.instances)
        } catch (e: DuskException) {
            _state.value = _state.value.copy(loading = false, error = e)
            throw e
        }
    }

    /**
     * Sets a thread's model. [botBusy]: the change applies from the next turn. [asBotDefault]: also the bot's default.
     * Returns the server's thread and bot so the caller can show them at once (a `bot` frame follows too).
     */
    suspend fun select(botId: String, threadId: String, selection: ModelSelection, botBusy: Boolean = false, asBotDefault: Boolean = false): TaskPatchAnswer =
        api.json<ModelPatch, TaskPatchAnswer>(
            "PATCH", "/api/bots/$botId/tasks/$threadId",
            ModelPatch(selection, updateBotDefault = asBotDefault.takeIf { it }, nextTurn = botBusy.takeIf { it }),
        )
}
