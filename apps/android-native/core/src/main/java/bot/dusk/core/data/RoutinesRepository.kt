package bot.dusk.core.data

import bot.dusk.core.net.ApiClient
import bot.dusk.core.net.DuskException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale

/** One run of a routine (shared/routines.ts RoutineRun), the fields the phone shows. */
@Serializable
data class RoutineRun(
    val id: String,
    val routineId: String,
    val routineName: String = "",
    val botId: String = "",
    /** `queued`, `running`, `waiting`, `completed`, `failed`, `cancelled` or `missed`. */
    val status: String = "queued",
    val scheduledFor: Long = 0,
    val manual: Boolean = false,
    val createdAt: Long? = null,
    val startedAt: Long? = null,
    val finishedAt: Long? = null,
    val output: String? = null,
    val error: String? = null,
    val threadId: String? = null,
    val resultsThreadId: String? = null,
    /** A failed run whose reply still came back. */
    val partial: Boolean? = null,
    /** A goal run's own outcome: `completed`, `needs-input`, `blocked`, `limit-reached` or `paused`. */
    val goalStatus: String? = null,
    /** Why the run used its one automatic second start. */
    val retried: String? = null,
) {
    /** When it happened, as the old app sorted runs: created, else started, else scheduled. */
    val at: Long get() = createdAt?.takeIf { it > 0 } ?: startedAt?.takeIf { it > 0 } ?: scheduledFor
}

/** Every routine on the place and the runs of the last week. */
data class RoutinesSnapshot(val routines: List<Routine>, val runs: List<RoutineRun>)

/** The place's routines across every bot, for Settings (src/mobile/sheets/RoutinesSheet.tsx). */
class RoutinesRepository(private val api: ApiClient) {
    /** `GET /api/routines?since=<a week ago>`: every routine, and the runs since then. */
    suspend fun load(now: Long = System.currentTimeMillis()): RoutinesSnapshot {
        val answer = api.get<RoutinesAnswer>("/api/routines", mapOf("since" to (now - WEEK_MS).toString()))
        return RoutinesSnapshot(answer.routines, answer.runs)
    }

    /** `PATCH /api/routines/:id {enabled}`. */
    suspend fun setEnabled(id: String, enabled: Boolean): Routine =
        api.json<JsonObject, RoutineAnswer>("PATCH", "/api/routines/${id(id)}", JsonObject(mapOf("enabled" to JsonPrimitive(enabled)))).routine
            ?: throw DuskException.Protocol("routine change answered without the routine")

    /** `POST /api/routines/:id/run`: one run now, answered 201 with the queued run. */
    suspend fun run(id: String): RoutineRun =
        api.json<JsonObject, RunAnswer>("POST", "/api/routines/${id(id)}/run", JsonObject(emptyMap())).run
            ?: throw DuskException.Protocol("routine run answered without the run")

    /** `DELETE /api/routines/:id`. One already gone (404) counts as deleted. */
    suspend fun delete(id: String) {
        try {
            api.send("DELETE", "/api/routines/${id(id)}")
        } catch (e: DuskException.NotFound) {
            // already gone: what the person wanted
        }
    }

    @Serializable private data class RoutinesAnswer(val routines: List<Routine> = emptyList(), val runs: List<RoutineRun> = emptyList())
    @Serializable private data class RoutineAnswer(val routine: Routine? = null)
    @Serializable private data class RunAnswer(val run: RoutineRun? = null)

    companion object {
        const val WEEK_MS = 7L * 24 * 60 * 60 * 1000
        private val ID = Regex("[A-Za-z0-9_-]{1,200}")

        private fun id(value: String): String = value.also { if (!ID.matches(it)) throw DuskException.Protocol("bad id") }
    }
}

/** How a routine and its runs read, after src/lib/routine-display.ts. */
object RoutineWords {
    /** A run's outcome in a word or two: "Completed", "Partly done", "Needs your input", "Retried after a failure · Failed". */
    fun runLabel(run: RoutineRun): String {
        run.goalStatus?.let { goal -> GOALS[goal]?.let { return it } }
        val partly = run.status == "failed" && run.partial == true
        val status = if (partly) "Partly done" else STATUSES[run.status] ?: run.status.replaceFirstChar { it.uppercaseChar() }
        val retried = run.retried?.takeIf { run.status != "queued" }?.let { RETRIED[it] } ?: return status
        return "$retried · $status"
    }

    /** "Dec 12, 9:00 AM" in [zone]. */
    fun dateTime(at: Long, zone: ZoneId = ZoneId.systemDefault(), locale: Locale = Locale.getDefault()): String {
        val time = ZonedDateTime.ofInstant(Instant.ofEpochMilli(at), zone)
        val day = DateTimeFormatter.ofPattern("MMM d", locale).format(time)
        return "$day, ${DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).withLocale(locale).format(time)}"
    }

    /** [routine]'s runs, newest first. */
    fun runsOf(routine: Routine, runs: List<RoutineRun>): List<RoutineRun> =
        runs.filter { it.routineId == routine.id }.sortedByDescending { it.at }

    /** "Last run Dec 12, 9:00 AM · Completed", or null with no run this week. */
    fun lastRun(routine: Routine, runs: List<RoutineRun>, zone: ZoneId = ZoneId.systemDefault(), locale: Locale = Locale.getDefault()): String? =
        runsOf(routine, runs).firstOrNull()?.let { "Last run ${dateTime(it.at, zone, locale)} · ${runLabel(it)}" }

    /** A one-off whose time has gone by with nothing left to run. */
    fun finished(routine: Routine, now: Long = System.currentTimeMillis()): Boolean {
        if ((routine.schedule["type"] as? JsonPrimitive)?.content != "once" || routine.nextRunAt != null) return false
        val at = (routine.schedule["at"] as? JsonPrimitive)?.content?.toDoubleOrNull()?.toLong() ?: return false
        return at <= now
    }

    /** "Next Dec 12, 9:00 AM", "Paused", "Finished schedule" or "No next run scheduled". */
    fun next(routine: Routine, zone: ZoneId = ZoneId.systemDefault(), locale: Locale = Locale.getDefault(), now: Long = System.currentTimeMillis()): String = when {
        !routine.enabled && finished(routine, now) -> "Finished schedule"
        !routine.enabled -> "Paused"
        routine.nextRunAt == null -> "No next run scheduled"
        else -> "Next ${dateTime(routine.nextRunAt, zone, locale)}"
    }

    /**
     * The routines grouped by the bot that runs them, in the home list's bot order; a routine whose bot is not on the
     * list goes last under [unknown]. Each group keeps the place's routine order.
     */
    fun byBot(routines: List<Routine>, bots: List<Pair<String, String>>, unknown: String = "Other bots"): List<Pair<String, List<Routine>>> {
        val names = bots.toMap()
        val order = bots.mapIndexed { i, (id, _) -> id to i }.toMap()
        val known = routines.filter { it.botId in names }.groupBy { it.botId }.toList().sortedBy { order[it.first] }
            .map { (id, list) -> names.getValue(id) to list }
        val rest = routines.filter { it.botId !in names }
        return if (rest.isEmpty()) known else known + (unknown to rest)
    }

    private val STATUSES = mapOf(
        "queued" to "Queued", "running" to "Running", "waiting" to "Waiting", "completed" to "Completed",
        "failed" to "Failed", "cancelled" to "Cancelled", "missed" to "Missed",
    )
    private val GOALS = mapOf(
        "completed" to "Completed", "needs-input" to "Needs your input", "blocked" to "Blocked",
        "limit-reached" to "Turn limit reached", "paused" to "Paused",
    )
    private val RETRIED = mapOf(
        "stalled" to "Retried after the AI stalled", "restarted" to "Retried after dusk bot restarted",
        "rate_limited" to "Retried after a rate limit", "provider" to "Retried after a temporary error",
        "usage_limit" to "Ran after the usage limit reset", "failed" to "Retried after a failure",
    )
}
