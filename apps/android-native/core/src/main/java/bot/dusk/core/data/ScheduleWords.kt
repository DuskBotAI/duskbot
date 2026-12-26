package bot.dusk.core.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.longOrNull
import java.time.DateTimeException
import java.time.Instant
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale

/**
 * A routine's schedule in plain words, after src/lib/schedule-label.ts and shared/cron-label.ts: "Every day at 9:00 AM",
 * "Every weekday at 8:30 AM", "Every 2 hours · weekdays", "Once on Dec 12 at 10:00 AM", "Every day at 9:00 India time".
 * [zone] places a one-off time; daily and interval times are the place's wall clock, shown as written.
 */
fun Routine.scheduleWords(zone: ZoneId = ZoneId.systemDefault(), locale: Locale = Locale.getDefault(), now: Instant = Instant.now()): String =
    scheduleWords(schedule, zone, locale, now)

fun scheduleWords(schedule: JsonObject, zone: ZoneId = ZoneId.systemDefault(), locale: Locale = Locale.getDefault(), now: Instant = Instant.now()): String {
    val words = ScheduleWords(locale)
    return when (schedule.str("type")) {
        "daily" -> words.daily(schedule.str("time") ?: "", schedule.ints("weekdays"))
        "interval" -> words.interval(schedule, zone)
        "once" -> schedule.long("at")?.let { words.once(it, zone, now) } ?: "Once"
        "cron" -> words.cron(schedule.str("expression") ?: "", schedule.str("timeZone") ?: "UTC")
        "limit_reset" -> words.limitReset(schedule.str("engine") ?: "", schedule.str("repeat"))
        else -> "On a schedule"
    }
}

private class ScheduleWords(private val locale: Locale) {
    private val clock = DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).withLocale(locale)

    fun wallClock(time: String): String =
        runCatching { LocalTime.parse(time.padStart(5, '0')).format(clock) }.getOrDefault(time)

    fun daily(time: String, weekdays: List<Int>): String {
        val days = weekdays.filter { it in 0..6 }.distinct().sorted()
        val label = when {
            days.isEmpty() || days.size == 7 -> "Every day"
            days == WORK_DAYS -> "Every weekday"
            days.size == 1 -> "Weekly on ${FULL_DAYS[days[0]]}"
            else -> days.joinToString(", ") { SHORT_DAYS[it] }
        }
        return "$label at ${wallClock(time)}"
    }

    fun interval(schedule: JsonObject, zone: ZoneId): String {
        val every = schedule.int("everyMinutes") ?: return "On a schedule"
        val cadence = when {
            every <= 1 -> "Every minute"
            every < 60 -> "Every $every minutes"
            every == 60 -> "Every hour"
            every % 60 == 0 -> "Every ${every / 60} hours"
            else -> "Every ${every / 60} hr ${every % 60} min"
        }
        val details = mutableListOf<String>()
        val days = schedule.ints("weekdays").filter { it in 0..6 }.distinct().sorted()
        if (days.isNotEmpty() && days.size < 7) details += if (days == WORK_DAYS) "weekdays" else days.joinToString(", ") { SHORT_DAYS[it] }
        (schedule["window"] as? JsonObject)?.let { w ->
            val start = w.str("start")
            val end = w.str("end")
            if (start != null && end != null) details += "${wallClock(start)}–${wallClock(end)}"
        }
        schedule.long("endsAt")?.let { details += "until ${date(it, zone, withYear = true)}" }
        return (listOf(cadence) + details).joinToString(" · ")
    }

    fun once(at: Long, zone: ZoneId, now: Instant): String {
        val time = ZonedDateTime.ofInstant(Instant.ofEpochMilli(at), zone)
        val thisYear = ZonedDateTime.ofInstant(now, zone).year == time.year
        return "Once on ${date(at, zone, withYear = !thisYear)} at ${time.format(clock)}"
    }

    fun date(at: Long, zone: ZoneId, withYear: Boolean): String =
        DateTimeFormatter.ofPattern(if (withYear) "MMM d, yyyy" else "MMM d", locale).format(ZonedDateTime.ofInstant(Instant.ofEpochMilli(at), zone))

    fun cron(expression: String, timeZone: String): String {
        cronCadence(expression)?.let { c ->
            val m = c.everyMinutes
            val label = when {
                m == 1 -> "Every minute"
                m < 60 -> "Every $m minutes"
                m > 60 -> "Every ${m / 60} hours"
                c.atMinute != 0 -> "Every hour at :${c.atMinute.toString().padStart(2, '0')}"
                else -> "Every hour"
            }
            return if (c.weekdays) "$label on weekdays" else label
        }
        return "${cronLabel(expression)} ${plainTimeZone(timeZone, locale)}"
    }

    fun limitReset(engine: String, repeat: String?): String {
        val name = KNOWN_ENGINES[engine] ?: engine.replaceFirstChar { it.titlecase(Locale.ROOT) }
        return if (repeat == "every_reset") "Each time your $name limit resets" else "When your $name limit resets"
    }
}

private class CronCadence(val everyMinutes: Int, val atMinute: Int, val weekdays: Boolean)

private fun cronCadence(expression: String): CronCadence? {
    val f = expression.trim().split(Regex("\\s+"))
    if (f.size != 5) return null
    val (minute, hour, day, month, weekday) = f
    if (day != "*" || month != "*" || (weekday != "*" && weekday != "1-5" && weekday.uppercase() != "MON-FRI")) return null
    val weekdays = weekday != "*"
    fun step(field: String, max: Int): Int? {
        if (field == "*") return 1
        val n = Regex("^(?:\\*|0)/(\\d{1,2})$").find(field)?.groupValues?.get(1)?.toInt() ?: return null
        return n.takeIf { it in 1..max }
    }
    val hours = step(hour, 23)
    val atMinute = minute.takeIf { Regex("^\\d{1,2}$").matches(it) }?.toInt()?.takeIf { it <= 59 }
    if (hours == 1 && atMinute == null) {
        val minutes = step(minute, 59) ?: return null
        return CronCadence(minutes, 0, weekdays)
    }
    return if (hours != null && atMinute != null) CronCadence(hours * 60, atMinute, weekdays) else null
}

private fun cronLabel(expression: String): String {
    val f = expression.trim().split(Regex("\\s+"))
    var label = "Cron $expression"
    if (f.size != 5) return label
    val (minute, hour, day, month, rawWeekday) = f
    val weekday = rawWeekday.uppercase().replace(Regex("\\b(SUN|MON|TUE|WED|THU|FRI|SAT)\\b")) { CRON_DAYS.indexOf(it.value).toString() }
    val number = Regex("^\\d+$")
    if (number.matches(minute) && number.matches(hour)) {
        val time = "${hour.toInt()}:${minute.padStart(2, '0')}"
        val monthDay = day.takeIf { number.matches(it) }?.toInt()
        if (weekday == "*" && month == "*") {
            when {
                day == "*" -> label = "Every day at $time"
                day == "L" -> label = "Monthly on the last day at $time"
                monthDay != null -> label = "Monthly on day $monthDay at $time"
            }
        } else if (weekday == "*" && number.matches(month) && monthDay != null) {
            MONTHS.getOrNull(month.toInt() - 1)?.let { label = "Yearly on $it $monthDay at $time" }
        } else if (day == "*" && month == "*") {
            if (weekday == "1-5") label = "Every weekday at $time"
            else if (Regex("^[0-7]$").matches(weekday)) label = "Weekly on ${FULL_DAYS[weekday.toInt() % 7]} at $time"
            else Regex("^([0-7])#([1-5]|L)$", RegexOption.IGNORE_CASE).find(weekday)?.let { nth ->
                val (d, n) = nth.destructured
                val order = if (n.uppercase() == "L") "last" else listOf("", "first", "second", "third", "fourth", "fifth")[n.toInt()]
                label = "Monthly on the $order ${FULL_DAYS[d.toInt() % 7]} at $time"
            }
        }
    }
    return label
}

/** A time zone as a person says it ("Pacific time", "UK time", "UTC"), after shared/plain-time-zone.ts. */
internal fun plainTimeZone(zone: String, locale: Locale = Locale.getDefault()): String {
    val english = locale.language == "en"
    if (Regex("^(?:Etc/)?(?:UTC|UCT|GMT|Universal|Zulu|Greenwich)(?:[+-]0)?$", RegexOption.IGNORE_CASE).matches(zone.trim())) return "UTC"
    if (english) SAID_ZONES[zone]?.let { return it }
    val name = try {
        DateTimeFormatter.ofPattern("vvvv", locale).format(ZonedDateTime.now(ZoneId.of(zone)))
    } catch (_: DateTimeException) {
        null
    }
    if (name != null && !Regex("^(?:[A-Z]{1,5}|GMT.*|UTC.*)$").matches(name)) {
        return if (english) name.replace(Regex("(?: Standard)? Time$"), " time") else name
    }
    val city = zone.substringAfterLast('/').replace('_', ' ').trim()
    return if (city.isNotEmpty()) "$city time" else zone
}

private fun JsonObject.str(key: String) = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content
private fun JsonObject.int(key: String) = (this[key] as? JsonPrimitive)?.let { it.intOrNull ?: it.doubleOrNull?.toInt() }
private fun JsonObject.long(key: String) = (this[key] as? JsonPrimitive)?.let { it.longOrNull ?: it.doubleOrNull?.toLong() }
private fun JsonObject.ints(key: String) = (this[key] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.intOrNull }.orEmpty()

private val WORK_DAYS = listOf(1, 2, 3, 4, 5)
private val SHORT_DAYS = listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")
private val FULL_DAYS = listOf("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")
private val CRON_DAYS = listOf("SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT")
private val MONTHS = listOf("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
private val SAID_ZONES = mapOf("Europe/London" to "UK time", "Europe/Belfast" to "UK time", "America/Phoenix" to "Arizona time", "Asia/Dubai" to "UAE time")
private val KNOWN_ENGINES = mapOf("opencodeGo" to "OpenCode Go", "opencode" to "OpenCode")
