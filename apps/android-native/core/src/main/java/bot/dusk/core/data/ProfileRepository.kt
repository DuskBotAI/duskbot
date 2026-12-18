package bot.dusk.core.data

import bot.dusk.core.chat.HomeRepository
import bot.dusk.core.model.BotAnswer
import bot.dusk.core.model.ServerFrame
import bot.dusk.core.model.TaskPatchAnswer
import bot.dusk.core.model.WireBot
import bot.dusk.core.model.WireTask
import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/** `GET /api/routines`, one routine (shared/routines.ts Routine). [schedule] is the raw union; [scheduleWords] reads it. */
@Serializable
data class Routine(
    val id: String,
    val name: String,
    val botId: String,
    val enabled: Boolean,
    val schedule: JsonObject,
    val prompt: String = "",
    val groupId: String? = null,
    val nextRunAt: Long? = null,
    val createdAt: Long? = null,
    val updatedAt: Long? = null,
    /** A plain sentence when it names a path that cannot exist where it runs. */
    val warning: String? = null,
    /** A plain sentence while its checks cannot read an app. */
    val checkTrouble: String? = null,
    val failureStreak: Int? = null,
    val weekRuns: WeekRuns? = null,
    /** `plan_cancelled`, `no_engine` or `no_connections` while the place holds it paused. */
    val heldFor: String? = null,
    val resultsThreadId: String? = null,
)

@Serializable
data class WeekRuns(val ok: Int = 0, val total: Int = 0)

/**
 * One note of what a bot remembers: a bullet of MEMORY.md or of a topic file, or a whole topic file without bullets
 * ([line] null). Notes struck through by a correction are left out, as the old panel did.
 */
data class MemoryNote(
    /** Stable while the note is unchanged; use as the list key. */
    val id: String,
    /** The memory file it lives in: `MEMORY.md` or `memory/<topic>.md`. */
    val path: String,
    /** The topic file's title, null for MEMORY.md. */
    val topic: String?,
    /** Its line in that file when read; [ProfileRepository.forgetNote] finds it again if the file moved on. */
    val line: Int?,
    val text: String,
)

/** [canAdd]: MEMORY.md could be read, so a note can be added. */
data class MemoryNotes(val notes: List<MemoryNote>, val canAdd: Boolean)

/** One memory file as the place sends it (`GET .../memory/file`). [hash] guards a write against a change made since. */
@Serializable
data class MemoryDoc(val path: String, val text: String = "", val hash: String = "", val exists: Boolean = false)

/** One installed skill (`GET /api/bots/:id/skills`). */
@Serializable
data class Skill(
    val name: String,
    val description: String? = null,
    val enabled: Boolean = true,
    /** `private` (the bot's own), `library`, `imported` (brought in from this computer for every bot) or `native` (the engine's own folder). */
    val origin: String? = null,
    val source: String? = null,
    /** Scan warnings a person should read before switching it on. */
    val warnings: List<String> = emptyList(),
    /** Switched off for going unused; switching it on brings it back. */
    val archived: Boolean? = null,
) {
    val switchable: Boolean get() = origin != "native"
    val removable: Boolean get() = origin != "imported" && origin != "native"
}

/** One voice of the place's speech provider. The wire calls [name] `label`. */
@Serializable
data class TtsVoice(val id: String, @SerialName("label") val name: String = "", val description: String? = null)

/** `POST /api/bots/:id/tasks/delete`: what went, and what stayed with why (`busy` or `not-found`). */
data class ThreadsDeleted(val deleted: List<String>, val refused: List<ThreadRefusal>)

@Serializable
data class ThreadRefusal(val threadId: String, val reason: String)

/** The data behind a bot's Profile sheet. Every bot and conversation change shows on the home list at once and rolls back when refused. */
class ProfileRepository(private val api: ApiClient, private val home: HomeRepository) {
    private val duplicating = HashSet<String>()
    private val duplicateLock = Mutex()

    /** `PATCH /api/bots/:id` with a partial JSON object; applies the returned bot to home; returns it. */
    suspend fun patchBot(botId: String, fields: JsonObject): WireBot? = home.patchBot(id(botId), fields)

    /** `PATCH /api/bots/:id/tasks/:threadId` with any of `title`, `archivedAt` (epoch ms, null unarchives), `pinned`, `modelSelection`, …; applies the returned bot to home. */
    suspend fun patchThread(botId: String, threadId: String, fields: JsonObject): TaskPatchAnswer {
        val undo = home.optimistic(id(botId)) { bot -> bot.copy(tasks = bot.tasks?.map { if (it.threadId == threadId) HomeRepository.merged(WireTask.serializer(), it, fields) else it }) }
        val answer = try {
            api.json<JsonObject, TaskPatchAnswer>("PATCH", "/api/bots/$botId/tasks/${id(threadId)}", fields)
        } catch (t: Throwable) {
            undo()
            throw t
        }
        answer.bot?.let { home.apply(ServerFrame.Bot(it)) }
        return answer
    }

    /**
     * `POST /api/bots/:id/tasks/:threadId?messages=N`: makes it the bot's selected conversation and marks it read. The
     * answer carries its newest [messages] rows (0: none) for `chats.seed`; home takes the bot.
     */
    suspend fun openThread(botId: String, threadId: String, messages: Int = 50): WireBot {
        val answer = api.json<JsonObject, BotAnswer>(
            "POST", "/api/bots/${id(botId)}/tasks/${id(threadId)}", JsonObject(emptyMap()),
            query = mapOf("messages" to messages.coerceIn(0, 200).toString()),
        )
        val bot = answer.bot ?: throw DuskException.Protocol("thread switch answered without a bot")
        home.apply(ServerFrame.Bot(bot))
        return bot
    }

    /** `DELETE /api/bots/:id/tasks/:threadId`. 409 while it works. */
    suspend fun deleteThread(botId: String, threadId: String) {
        val undo = home.optimistic(id(botId)) { bot -> bot.copy(tasks = bot.tasks?.filterNot { it.threadId == threadId }) }
        val answer = try {
            api.send("DELETE", "/api/bots/$botId/tasks/${id(threadId)}").let { api.decode(BotAnswer.serializer(), it) }
        } catch (t: Throwable) {
            undo()
            throw t
        }
        answer.bot?.let { home.apply(ServerFrame.Bot(it)) }
    }

    /** `POST /api/bots/:id/tasks/delete {threadIds}`, 500 at a time. Busy or unknown ones stay and come back in [ThreadsDeleted.refused]. */
    suspend fun deleteThreads(botId: String, threadIds: List<String>): ThreadsDeleted {
        id(botId)
        val ids = threadIds.distinct().onEach { id(it) }
        val deleted = mutableListOf<String>()
        val refused = mutableListOf<ThreadRefusal>()
        for (chunk in ids.chunked(MAX_BULK_DELETE)) {
            val body = JsonObject(mapOf("threadIds" to JsonArray(chunk.map(::JsonPrimitive))))
            val answer = api.json<JsonObject, BulkDeleteAnswer>("POST", "/api/bots/$botId/tasks/delete", body)
            answer.bot?.let { home.apply(ServerFrame.Bot(it)) }
            deleted += answer.deleted
            refused += answer.refused
        }
        return ThreadsDeleted(deleted, refused)
    }

    /**
     * A copy of [source] as the old app made one: `POST /api/bots` with its restrictions (visibility, tool scope, helper
     * model off) and look, then one `PATCH` with its profile. Read from the place's current copy of [source], so nothing
     * stale or untyped is lost. A copy whose PATCH failed stays, plainly named, and the error is rethrown. A second call
     * for the same source while one runs answers 409 `duplicate_in_flight`.
     */
    suspend fun duplicateBot(source: WireBot): WireBot {
        val sourceId = id(source.id)
        duplicateLock.withLock {
            if (!duplicating.add(sourceId)) throw DuskException.Conflict("a copy of this bot is already being made", "duplicate_in_flight")
        }
        try {
            val raw = api.get<JsonObject>("/api/bots", mapOf("messages" to "0"))["bots"].let { it as? JsonArray }
                ?.firstOrNull { ((it as? JsonObject)?.get("id") as? JsonPrimitive)?.content == sourceId } as? JsonObject
                ?: throw DuskException.NotFound("no such bot", null)
            val created = api.json<JsonObject, BotAnswer>("POST", "/api/bots", duplicateCreateRequest(raw)).bot
                ?: throw DuskException.Protocol("bot create answered without a bot")
            home.apply(ServerFrame.Bot(created))
            return home.patchBot(created.id, duplicateProfile(raw)) ?: created
        } finally {
            duplicateLock.withLock { duplicating.remove(sourceId) }
        }
    }

    /** `GET /api/routines`, only [botId]'s. */
    suspend fun routines(botId: String): List<Routine> =
        api.get<RoutinesAnswer>("/api/routines").routines.filter { it.botId == botId }

    /** `PATCH /api/routines/:id {enabled}`. */
    suspend fun setRoutineEnabled(id: String, enabled: Boolean): Routine =
        api.json<JsonObject, RoutineAnswer>("PATCH", "/api/routines/${id(id)}", JsonObject(mapOf("enabled" to JsonPrimitive(enabled)))).routine
            ?: throw DuskException.Protocol("routine change answered without the routine")

    /** `POST /api/routines/:id/run`: one run now. The place starts at most one per press. */
    suspend fun runRoutine(id: String) {
        api.json<JsonObject, JsonObject>("POST", "/api/routines/${id(id)}/run", JsonObject(emptyMap()))
    }

    /** `DELETE /api/routines/:id`. */
    suspend fun deleteRoutine(id: String) {
        api.send("DELETE", "/api/routines/${id(id)}")
    }

    /**
     * `GET /api/bots/:id/memory?notes`: MEMORY.md's notes, then each topic file's (the archive left out). [mine]: on a
     * Team Cloud (`config.team`), the signed-in person's own layer (`/memory/mine`).
     */
    suspend fun memory(botId: String, mine: Boolean = false): MemoryNotes {
        val overview = api.get<MemoryOverview>(memoryRoute(botId, mine), mapOf("notes" to ""))
        val docs = overview.notes ?: listOf(MEMORY_INDEX)
            .plus(overview.topics.filterNot { MemoryText.isArchiveTopic(it.path.removePrefix("memory/")) }.map { it.path })
            .map { readDoc(botId, it, mine) }
        return MemoryNotes(MemoryText.panelNotes(docs), canAdd = docs.any { it.path == MEMORY_INDEX })
    }

    /**
     * Takes [note] out of its file with the hash it was read at, so a note the bot saved meanwhile is never lost: the file
     * is read again and the same note found by its text. A note already gone is no error. A topic file without bullets
     * goes whole, only while it still says what [note] showed.
     */
    suspend fun forgetNote(botId: String, note: MemoryNote, mine: Boolean = false): MemoryNotes {
        writeMemory(botId, note.path, mine) { doc ->
            if (note.line == null) {
                if (MemoryText.wholeFileNote(doc) == note.text) Write.Delete else Write.None
            } else {
                MemoryText.lineOf(doc.text, note)?.let { Write.Text(MemoryText.withoutNote(doc.text, it)) } ?: Write.None
            }
        }
        return memory(botId, mine)
    }

    /** Adds a bullet to MEMORY.md (`PUT .../memory/file` with the hash read), as the old app did. The same note twice is kept once. */
    suspend fun addNote(botId: String, text: String, mine: Boolean = false): MemoryNotes {
        require(text.isNotBlank()) { "a note needs text" }
        writeMemory(botId, MEMORY_INDEX, mine) { doc ->
            val bullet = MemoryText.bullet(text)
            if (MemoryText.notes(doc.text).any { it.second == bullet }) Write.None else Write.Text(MemoryText.withNote(doc.text, bullet))
        }
        return memory(botId, mine)
    }

    /** `GET /api/bots/:id/skills`. */
    suspend fun skills(botId: String): List<Skill> = api.get<SkillsAnswer>("/api/bots/${id(botId)}/skills").skills

    /**
     * `PATCH /api/bots/:id/skills/:name {enabled}`. Before switching a skill on, show the person its SKILL.md ([skillText])
     * and its [Skill.warnings]: an imported skill is not reviewed until someone reads it.
     */
    suspend fun setSkillEnabled(botId: String, name: String, enabled: Boolean): Skill? =
        api.json<JsonObject, SkillAnswer>("PATCH", "/api/bots/${id(botId)}/skills/${skillName(name)}", enabledBody(enabled)).skill

    /** As above, routing a library skill through the library (which switches it for every bot that has it, as the desktop does). */
    suspend fun setSkillEnabled(botId: String, skill: Skill, enabled: Boolean): Skill? {
        if (skill.origin != "library") return setSkillEnabled(botId, skill.name, enabled)?.let { it.copy(origin = it.origin ?: skill.origin) }
        api.json<JsonObject, JsonObject>("PATCH", "/api/skills-library/${skillName(skill.name)}", enabledBody(enabled))
        return skills(botId).firstOrNull { it.name == skill.name }
    }

    /** `DELETE /api/bots/:id/skills/:name`, for the bot's own skills ([Skill.removable]). */
    suspend fun removeSkill(botId: String, name: String) {
        api.send("DELETE", "/api/bots/${id(botId)}/skills/${skillName(name)}")
    }

    /** As above; a library skill is unassigned from this bot instead (`PUT /api/bots/:id/skills-library`). */
    suspend fun removeSkill(botId: String, skill: Skill) {
        if (skill.origin != "library") return removeSkill(botId, skill.name)
        val assigned = api.get<SkillsAnswer>("/api/bots/${id(botId)}/skills").assignedSkills.orEmpty()
        val body = JsonObject(mapOf("skills" to JsonArray(assigned.filter { it != skill.name }.map(::JsonPrimitive))))
        api.json<JsonObject, JsonObject>("PUT", "/api/bots/$botId/skills-library", body)
    }

    /** SKILL.md of [skill], to read before switching it on. */
    suspend fun skillText(botId: String, skill: Skill): String {
        val path = if (skill.origin == "library") "/api/skills-library/${skillName(skill.name)}" else "/api/bots/${id(botId)}/skills/${skillName(skill.name)}"
        return api.get<SkillTextAnswer>(path).text ?: throw DuskException.Protocol("skill answered without its text")
    }

    /**
     * `POST /api/bots/:id/skills {source}` (a GitHub or skills.sh link, or `owner/repo`); 422 when nothing could be
     * imported. Imports land switched off. Answers the bot's skills after the import.
     */
    suspend fun addSkill(botId: String, source: String): List<Skill> {
        val trimmed = source.trim()
        require(trimmed.isNotEmpty() && trimmed.length <= 2000) { "a skill source is 1–2000 characters" }
        api.json<JsonObject, JsonObject>("POST", "/api/bots/${id(botId)}/skills", JsonObject(mapOf("source" to JsonPrimitive(trimmed))))
        return skills(botId)
    }

    /**
     * `GET /api/tts/voices`; [current] keeps the bot's own voice in the list. The place answers 200 with an `error` when
     * its provider could not list them: that throws [DuskException.Http] 502 `voices_unavailable`.
     */
    suspend fun voices(current: String? = null): List<TtsVoice> {
        val answer = api.get<VoicesAnswer>("/api/tts/voices", mapOf("current" to current?.takeIf { it.isNotBlank() }))
        if (answer.error != null && answer.voices.isEmpty()) throw DuskException.Http(502, "voices: ${answer.error}", "voices_unavailable")
        return answer.voices
    }

    private sealed interface Write {
        data object None : Write
        data object Delete : Write
        data class Text(val text: String) : Write
    }

    /** Reads [path], asks [change] what to write, and writes it over the hash read; a conflict reads again, three tries in all. */
    private suspend fun writeMemory(botId: String, path: String, mine: Boolean, change: (MemoryDoc) -> Write) {
        var conflict: DuskException.Conflict? = null
        repeat(MEMORY_TRIES) {
            val doc = readDoc(botId, path, mine)
            val write = if (doc.exists || path == MEMORY_INDEX) change(doc) else Write.None
            try {
                when (write) {
                    Write.None -> return
                    Write.Delete -> api.send("DELETE", "${memoryRoute(botId, mine)}/file", mapOf("path" to path))
                    is Write.Text -> api.json<MemoryWrite, JsonObject>("PUT", "${memoryRoute(botId, mine)}/file", MemoryWrite(path, write.text, doc.hash.takeIf { doc.exists }))
                }
                return
            } catch (e: DuskException.Conflict) {
                conflict = e
            }
        }
        throw conflict!!
    }

    private suspend fun readDoc(botId: String, path: String, mine: Boolean): MemoryDoc =
        api.get<MemoryDoc>("${memoryRoute(botId, mine)}/file", mapOf("path" to path))

    private fun memoryRoute(botId: String, mine: Boolean) = "/api/bots/${id(botId)}/memory${if (mine) "/mine" else ""}"

    @Serializable private data class RoutinesAnswer(val routines: List<Routine> = emptyList())
    @Serializable private data class RoutineAnswer(val routine: Routine? = null)
    @Serializable private data class SkillsAnswer(val skills: List<Skill> = emptyList(), val assignedSkills: List<String>? = null)
    @Serializable private data class SkillAnswer(val skill: Skill? = null)
    @Serializable private data class SkillTextAnswer(val text: String? = null)
    @Serializable private data class VoicesAnswer(val voices: List<TtsVoice> = emptyList(), val error: String? = null)
    @Serializable private data class BulkDeleteAnswer(val bot: WireBot? = null, val deleted: List<String> = emptyList(), val refused: List<ThreadRefusal> = emptyList())
    @Serializable private data class MemoryTopic(val path: String, val name: String? = null)
    @Serializable private data class MemoryOverview(val topics: List<MemoryTopic> = emptyList(), val notes: List<MemoryDoc>? = null)
    @Serializable private data class MemoryWrite(val path: String, val text: String, val expectedHash: String? = null)

    companion object {
        const val MEMORY_INDEX = "MEMORY.md"
        const val MAX_BULK_DELETE = 500
        private const val MEMORY_TRIES = 3
        private val ID = Regex("[A-Za-z0-9_-]{1,200}")
        private val SKILL_NAME = Regex("[a-z0-9-]{1,200}")

        // ids land in the path as segments: a `/` or `..` must never reach another route
        private fun id(value: String): String = value.also { require(ID.matches(it)) { "bad id" } }
        private fun skillName(value: String): String = value.also { require(SKILL_NAME.matches(it)) { "bad skill name" } }
        private fun enabledBody(enabled: Boolean) = JsonObject(mapOf("enabled" to JsonPrimitive(enabled)))

        /** The create request of a copy (src/lib/bot-duplicate.ts): its restrictions travel here so a failed patch never leaves it wider. */
        internal fun duplicateCreateRequest(raw: JsonObject): JsonObject {
            val body = LinkedHashMap<String, JsonElement>()
            raw["visibility"]?.takeIf { it != JsonPrimitive("everyone") && it !is JsonNull }?.let { body["visibility"] = it }
            val settings = LinkedHashMap<String, JsonElement>()
            if ("toolScope" in raw) settings["toolScope"] = raw.getValue("toolScope")
            val helper = raw["helperModel"]
            if (helper != null && helper != JsonPrimitive(true)) settings["helperModel"] = JsonPrimitive(false)
            if (settings.isNotEmpty()) body["settings"] = JsonObject(settings)
            body["name"] = JsonPrimitive("${(raw["name"] as? JsonPrimitive)?.content.orEmpty()} copy")
            raw["color"]?.takeIf(::truthy)?.let { body["color"] = it }
            raw["mascotBody"]?.takeIf(::truthy)?.let { body["mascotBody"] = it }
            return JsonObject(body)
        }

        /** What a copy takes from its source, in one PATCH; a field the source does not have is not sent. */
        internal fun duplicateProfile(raw: JsonObject): JsonObject {
            val body = LinkedHashMap<String, JsonElement>()
            body["name"] = JsonPrimitive("${(raw["name"] as? JsonPrimitive)?.content.orEmpty()} copy")
            for (key in COPIED) raw[key]?.let { body[key] = it }
            return JsonObject(body)
        }

        private val COPIED = listOf(
            "color", "mascotBody", "mascotFaceColor", "voice", "fallback", "title", "description", "soul", "notifications",
            "modelSelection", "computer", "cloudBackend", "autoStartVps", "vpsAlias", "avatarUrl", "avatarCrop", "avatarZoom",
            "avatarFocusX", "avatarFocusY",
        )

        private fun truthy(e: JsonElement): Boolean {
            if (e is JsonNull) return false
            val p = e as? JsonPrimitive ?: return true
            return if (p.isString) p.content.isNotEmpty() else p.content != "false" && p.content != "0"
        }
    }
}

/** MEMORY.md and topic-file text as the old panel read it (src/components/bot-panel/memory-notes.ts, shared/memory-topics.ts). */
internal object MemoryText {
    private val BULLET = Regex("^\\s*[-*]\\s+(.+?)\\s*$")
    private val STRUCK = Regex("^(?:\\d{4}-\\d{2}-\\d{2} · (?:from [^·\\n]* · )?)?~~")
    private val LEAD = Regex("^(?:\\s*\\r?\\n|#{1,6}[ \\t]+[^\\r\\n]*\\r?\\n)*")
    private val FRONTMATTER = Regex("^---\\r?\\n([\\s\\S]*?)\\r?\\n---(?:\\r?\\n|$)")

    fun isArchiveTopic(name: String) = name == "archive.md" || Regex("^archive-\\d{4}\\.md$").matches(name)

    /** The bullets of [text] as (line, text). */
    fun notes(text: String): List<Pair<Int, String>> =
        text.split("\n").mapIndexedNotNull { line, raw -> BULLET.find(raw)?.groupValues?.get(1)?.let { line to it } }

    fun bullet(note: String) = note.trim().replace(Regex("\\s*\\n\\s*"), " ")

    fun withNote(text: String, bullet: String): String {
        val body = text.replace(Regex("\\s+$"), "")
        return if (body.isEmpty()) "- $bullet\n" else "$body\n- $bullet\n"
    }

    fun withoutNote(text: String, line: Int): String {
        val lines = text.split("\n").toMutableList()
        if (!BULLET.containsMatchIn(lines.getOrNull(line) ?: "")) return text
        lines.removeAt(line)
        return lines.joinToString("\n")
    }

    /** Where [note] sits in [text] now: its old line when that still holds it, else the nearest bullet with its text. */
    fun lineOf(text: String, note: MemoryNote): Int? {
        val all = notes(text).filter { it.second == note.text }
        val old = note.line ?: return null
        return all.firstOrNull { it.first == old }?.first ?: all.minByOrNull { kotlin.math.abs(it.first - old) }?.first
    }

    fun wholeFileNote(doc: MemoryDoc): String =
        topicBody(doc.text).split("\n").map { it.replace(Regex("^#+\\s*"), "").trim() }.filter { it.isNotEmpty() }.joinToString(" ")

    fun panelNotes(docs: List<MemoryDoc>): List<MemoryNote> = docs.flatMap { doc ->
        val topic = if (doc.path == ProfileRepository.MEMORY_INDEX) null else topicName(doc)
        val all = notes(doc.text)
        if (all.isNotEmpty() || doc.path == ProfileRepository.MEMORY_INDEX) {
            all.filterNot { STRUCK.containsMatchIn(it.second) }.map { (line, text) -> MemoryNote("${doc.path}#$line#${text.hashCode()}", doc.path, topic, line, text) }
        } else {
            val text = wholeFileNote(doc)
            if (text.isEmpty()) emptyList() else listOf(MemoryNote("${doc.path}#file#${text.hashCode()}", doc.path, topic, null, text))
        }
    }

    fun topicName(doc: MemoryDoc): String {
        val name = topicTitle(doc.text) ?: doc.path.removePrefix("memory/").removeSuffix(".md").replace(Regex("[-_]+"), " ").trim()
        return name.replaceFirstChar { it.uppercaseChar() }
    }

    private fun topicTitle(text: String): String? {
        val lead = LEAD.find(text)?.value ?: ""
        val heading = Regex("^#{1,6}[ \\t]+([^\\r\\n]+)", RegexOption.MULTILINE).find(lead)?.groupValues?.get(1)?.trim()
        val front = FRONTMATTER.find(text.substring(lead.length))
        val title = front?.groupValues?.get(1)?.split(Regex("\\r?\\n"))
            ?.firstNotNullOfOrNull { Regex("^title\\s*:\\s*(.*)$").find(it)?.groupValues?.get(1)?.trim()?.takeIf { v -> v.isNotEmpty() } }
            ?.let(::unquote)
        return (title ?: heading)?.take(160)
    }

    private fun unquote(v: String): String =
        if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith('\'') && v.endsWith('\'')))) v.substring(1, v.length - 1).trim() else v

    private fun topicBody(text: String): String {
        val lead = LEAD.find(text)?.value ?: ""
        return text.substring(lead.length).replaceFirst(Regex("^---\\r?\\n[\\s\\S]*?\\r?\\n---(?:\\r?\\n|$)"), "").trim()
    }
}
