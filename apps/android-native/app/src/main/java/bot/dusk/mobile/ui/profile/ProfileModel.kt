package bot.dusk.mobile.ui.profile

import android.content.Context
import android.util.Log
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import bot.dusk.core.Dusk
import bot.dusk.core.data.MemoryNote
import bot.dusk.core.data.MemoryNotes
import bot.dusk.core.data.ProfileRepository
import bot.dusk.core.data.Routine
import bot.dusk.core.data.Skill
import bot.dusk.core.data.TtsVoice
import bot.dusk.core.model.ModelSelection
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.WireBot
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.ui.session
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import java.io.IOException

/** Something the profile reads from the place: still coming, here, or failed. */
internal sealed interface Load<out T> {
    data object Loading : Load<Nothing>
    data class Ready<T>(val value: T) : Load<T>
    data class Failed(val error: DuskException) : Load<Nothing>
}

internal val <T> Load<T>.ready: T? get() = (this as? Load.Ready<T>)?.value

/**
 * What the bot profile loads and saves. Bot and conversation fields save through the home list, which shows the change
 * at once and puts it back when the place refuses; lists kept here do the same by hand. A failure leaves one short
 * sentence in [note].
 */
@Stable
internal class ProfileModel(
    private val dusk: Dusk,
    val botId: String,
    val threadId: String,
    private val scope: CoroutineScope,
    context: Context,
) {
    val voicePrefs = BotVoicePrefs(context.applicationContext)

    var routines by mutableStateOf<Load<List<Routine>>>(Load.Loading)
        private set
    var memory by mutableStateOf<Load<MemoryNotes>>(Load.Loading)
        private set
    var skills by mutableStateOf<Load<List<Skill>>>(Load.Loading)
        private set
    var voices by mutableStateOf<Load<List<TtsVoice>>>(Load.Loading)
        private set

    /** The last thing that went wrong or right, shown for a moment over the sheet. */
    var note by mutableStateOf<Note?>(null)
        private set

    data class Note(val text: String, val error: Boolean, val at: Long = System.nanoTime())

    fun say(text: String, error: Boolean = false) { note = Note(text, error) }
    fun clearNote(shown: Note) { if (note == shown) note = null }

    private fun repo(): ProfileRepository = dusk.session?.profile ?: throw DuskException.Network(IOException("not connected"))

    private fun <T> fetch(set: (Load<T>) -> Unit, keep: Boolean, block: suspend ProfileRepository.() -> T) {
        if (!keep) set(Load.Loading)
        scope.launch {
            set(
                try {
                    Load.Ready(repo().block())
                } catch (e: DuskException) {
                    Log.w(TAG, "load: ${e.javaClass.simpleName} ${e.detail}")
                    Load.Failed(e)
                },
            )
        }
    }

    fun loadRoutines(keep: Boolean = routines is Load.Ready) = fetch({ routines = it }, keep) { routines(botId) }
    fun loadMemory(keep: Boolean = memory is Load.Ready) = fetch({ memory = it }, keep) { memory(botId) }
    fun loadSkills(keep: Boolean = skills is Load.Ready) = fetch({ skills = it }, keep) { skills(botId) }
    fun loadVoices(current: String?) = fetch({ voices = it }, voices is Load.Ready) { voices(current) }

    fun refreshModels() { scope.launch { try { dusk.session?.models?.refresh() } catch (_: DuskException) {} } }

    /** A bot patch; the home list carries the change and its undo. */
    fun patchBot(fields: Map<String, JsonElement>, failure: String = SAVE_FAILED, onDone: () -> Unit = {}) {
        scope.launch {
            try {
                repo().patchBot(botId, JsonObject(fields))
                onDone()
            } catch (e: DuskException) {
                Log.w(TAG, "patch bot: ${e.javaClass.simpleName} ${e.detail}")
                say(failureFor(e, failure), error = true)
            } catch (e: IllegalArgumentException) {
                say(failure, error = true)
            }
        }
    }

    /** A bot patch the caller waits on, for forms that stay open until it lands. Null when it saved, else what to say. */
    suspend fun patchBotNow(fields: Map<String, JsonElement>, failure: String = SAVE_FAILED): String? = try {
        repo().patchBot(botId, JsonObject(fields))
        null
    } catch (e: DuskException) {
        Log.w(TAG, "patch bot: ${e.javaClass.simpleName} ${e.detail}")
        failureFor(e, failure)
    }

    fun patchThread(threadId: String, fields: Map<String, JsonElement>, failure: String = SAVE_FAILED) {
        scope.launch {
            try {
                repo().patchThread(botId, threadId, JsonObject(fields))
            } catch (e: DuskException) {
                Log.w(TAG, "patch thread: ${e.javaClass.simpleName} ${e.detail}")
                say(failure, error = true)
            }
        }
    }

    fun deleteThread(threadId: String) {
        scope.launch { deleteThreadNow(threadId) }
    }

    /** True when the place deleted it. */
    suspend fun deleteThreadNow(threadId: String): Boolean = try {
        repo().deleteThread(botId, threadId)
        say("Conversation deleted")
        true
    } catch (e: DuskException) {
        say("Couldn't delete that conversation. Try again.", error = true)
        false
    }

    /** Every conversation of the bot; true when the place took them all. */
    suspend fun deleteAllThreads(bot: WireBot): Boolean = try {
        val ids = bot.tasks.orEmpty().filterNot { it.apart }.map { it.threadId }
        val answer = repo().deleteThreads(botId, ids)
        if (answer.refused.any { it.reason == "busy" }) {
            say("Some conversations are still working, so they stayed. Try again when they're done.", error = true)
            false
        } else true
    } catch (e: DuskException) {
        Log.w(TAG, "delete all: ${e.javaClass.simpleName} ${e.detail}")
        say("Couldn't delete the conversations. Try again.", error = true)
        false
    }

    suspend fun duplicate(bot: WireBot): WireBot? = try {
        repo().duplicateBot(bot).also { say("Made a copy of ${bot.name}") }
    } catch (e: DuskException) {
        Log.w(TAG, "duplicate: ${e.javaClass.simpleName} ${e.detail}")
        say(if (e is DuskException.Conflict) "A copy is already being made." else "Couldn't make a copy. Try again.", error = true)
        null
    }

    /** The chat's model with its thinking level, also the bot's own default. Throws so a picker can say it failed. */
    suspend fun selectModel(selection: ModelSelection, busy: Boolean) {
        val session = dusk.session ?: throw DuskException.Network(IOException("not connected"))
        val answer = session.models.select(botId, threadId, selection, botBusy = busy, asBotDefault = true)
        answer.bot?.let { session.home.apply(ServerFrame.Bot(it)) }
    }

    fun setModel(selection: ModelSelection, busy: Boolean) {
        scope.launch {
            try { selectModel(selection, busy) } catch (e: DuskException) { say("Couldn't change that. Try again.", error = true) }
        }
    }

    fun setRoutineEnabled(id: String, on: Boolean) {
        val before = routines.ready ?: return
        routines = Load.Ready(before.map { if (it.id == id) it.copy(enabled = on) else it })
        scope.launch {
            try {
                val saved = repo().setRoutineEnabled(id, on)
                routines.ready?.let { now -> routines = Load.Ready(now.map { if (it.id == id) saved else it }) }
            } catch (e: DuskException) {
                routines.ready?.let { now -> routines = Load.Ready(now.map { r -> if (r.id == id) r.copy(enabled = !on) else r }) }
                say("Couldn't ${if (on) "turn on" else "pause"} that routine. Try again.", error = true)
            }
        }
    }

    suspend fun runRoutine(id: String): Boolean = try {
        repo().runRoutine(id)
        say("Started")
        true
    } catch (e: DuskException) {
        say("Couldn't start it. Try again.", error = true)
        false
    }

    suspend fun deleteRoutine(id: String): Boolean = try {
        repo().deleteRoutine(id)
        routines.ready?.let { now -> routines = Load.Ready(now.filterNot { it.id == id }) }
        true
    } catch (e: DuskException) {
        say("Couldn't delete that routine. Try again.", error = true)
        false
    }

    fun forget(note: MemoryNote) {
        val before = memory.ready ?: return
        memory = Load.Ready(before.copy(notes = before.notes.filterNot { it.id == note.id }))
        scope.launch {
            try {
                memory = Load.Ready(repo().forgetNote(botId, note))
                say("Note forgotten")
            } catch (e: DuskException) {
                memory.ready?.let { now -> if (now.notes.none { it.id == note.id }) memory = Load.Ready(before) }
                say("Couldn't forget that note. Try again.", error = true)
            }
        }
    }

    suspend fun addNote(text: String): Boolean = try {
        memory = Load.Ready(repo().addNote(botId, text))
        true
    } catch (e: DuskException) {
        say("Couldn't save that note. Try again.", error = true)
        false
    }

    fun setSkill(skill: Skill, on: Boolean) {
        val before = skills.ready ?: return
        skills = Load.Ready(before.map { if (it.name == skill.name) it.copy(enabled = on) else it })
        scope.launch {
            try {
                repo().setSkillEnabled(botId, skill, on)
            } catch (e: DuskException) {
                skills.ready?.let { now -> skills = Load.Ready(now.map { if (it.name == skill.name) it.copy(enabled = !on) else it }) }
                say("Couldn't ${if (on) "turn on" else "turn off"} ${skill.name}. Try again.", error = true)
            }
        }
    }

    suspend fun removeSkill(skill: Skill): Boolean = try {
        repo().removeSkill(botId, skill)
        skills.ready?.let { now -> skills = Load.Ready(now.filterNot { it.name == skill.name }) }
        true
    } catch (e: DuskException) {
        say("Couldn't remove ${skill.name}. Try again.", error = true)
        false
    }

    suspend fun skillText(skill: Skill): String? = try { repo().skillText(botId, skill) } catch (_: DuskException) { null }

    /** Null when it was added, else the sentence to show under the field. */
    suspend fun addSkill(source: String): String? = try {
        skills = Load.Ready(repo().addSkill(botId, source))
        null
    } catch (e: DuskException) {
        Log.w(TAG, "add skill: ${e.javaClass.simpleName} ${e.detail}")
        "Couldn't add a skill from that link. Check it and try again."
    } catch (e: IllegalArgumentException) {
        "Couldn't add a skill from that link. Check it and try again."
    }

    private fun failureFor(e: DuskException, fallback: String): String = when {
        e is DuskException.Conflict && e.code == "bot_busy" -> "It's working right now. Try again when it's done."
        e is DuskException.Network -> "Couldn't reach your computer. Try again."
        else -> fallback
    }

    companion object {
        private const val TAG = "Profile"
        const val SAVE_FAILED = "Couldn't save that. Try again."
    }
}
