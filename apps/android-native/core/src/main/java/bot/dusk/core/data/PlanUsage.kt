package bot.dusk.core.data

import bot.dusk.core.account.AccountPlan
import bot.dusk.core.net.ApiClient
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.Serializable
import java.math.BigDecimal
import java.text.NumberFormat
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Currency
import java.util.Locale

/** One window of an AI subscription (server/plan-usage-types.ts PlanWindow). */
@Serializable
data class PlanWindow(
    val available: Boolean = false,
    val remainingPercent: Double? = null,
    val usedPercent: Double? = null,
    val resetsAt: String? = null,
)

/** Money in the provider's minor units: 4631 with exponent 2 is 46.31. */
@Serializable
data class PlanSpend(val usedMinor: Long = 0, val limitMinor: Long = 0, val currency: String = "", val exponent: Int = 2)

/** A further window a plan reports (monthly, a spend budget), always open. */
@Serializable
data class PlanExtra(
    val label: String = "",
    val remainingPercent: Double = 0.0,
    val usedPercent: Double = 0.0,
    val resetsAt: String? = null,
    val spend: PlanSpend? = null,
)

@Serializable
data class PlanModelUsage(val name: String = "", val windows: List<PlanExtra> = emptyList())

/** One signed-in AI subscription. [error] is a sentence for the person when [ok] is false. */
@Serializable
data class PlanProvider(
    val id: String = "",
    val name: String = "",
    val driver: String = "",
    val plan: String? = null,
    val ok: Boolean = false,
    val error: String? = null,
    val fiveHour: PlanWindow = PlanWindow(),
    val weekly: PlanWindow = PlanWindow(),
    val extra: List<PlanExtra> = emptyList(),
    val models: List<PlanModelUsage> = emptyList(),
)

/** `GET /api/plan-usage`: how much of each AI subscription is used. */
@Serializable
data class PlanUsageReport(val fetchedAt: String = "", val providers: List<PlanProvider> = emptyList())

/** The place's reading of the AI subscriptions it runs on. Admin scope; [last] keeps the newest answer. */
class PlanUsageRepository(private val api: ApiClient) {
    private val _last = MutableStateFlow<PlanUsageReport?>(null)
    val last: StateFlow<PlanUsageReport?> = _last.asStateFlow()

    /** [refresh] reads the providers now instead of a reading the place still holds. */
    suspend fun load(refresh: Boolean = false): PlanUsageReport {
        val report = api.get<PlanUsageReport>("/api/plan-usage", if (refresh) mapOf("refresh" to "1") else emptyMap())
        _last.value = report
        return report
    }
}

/** How full a window is: calm under 70, high from 70, nearly gone from 90 (src/components/PlanUsage.tsx). */
enum class UsageTone { Calm, High, Full }

/** One meter row as the phone shows it: the label, "32% used", the reset words and the fill 0 to 1. */
data class UsageLine(
    val label: String,
    val share: String?,
    val resets: String?,
    val detail: String?,
    val fill: Float,
    val tone: UsageTone,
)

/** The words the desktop's Plan usage panel uses, as plain functions. */
object PlanUsageWords {
    const val FIVE_HOUR = "5-hour"
    const val WEEKLY = "Weekly"
    const val NOT_REPORTED = "Not reported by this plan"

    fun providerLabel(name: String): String = when (name.trim().lowercase()) {
        "chatgpt plan" -> "ChatGPT plan"
        "claude (api key)" -> "Claude (API key)"
        else -> name
    }

    /** The provider's heading: its name, and its plan after a dot when it names one. */
    fun providerTitle(provider: PlanProvider): String {
        val name = providerLabel(provider.name)
        return provider.plan?.trim()?.takeIf { it.isNotEmpty() }?.let { "$name · $it" } ?: name
    }

    /** Why a provider could not be read, or null when it said nothing. */
    fun providerError(error: String?): String? {
        val message = error?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        val signIn = SIGN_IN_AGAIN.matchEntire(message) ?: return message
        return "Sign in again in ${providerLabel(signIn.groupValues[1])}"
    }

    /** Epoch ms of an ISO instant, or null. */
    fun instantMs(value: String?): Long? {
        if (value.isNullOrBlank() || value.length > 80) return null
        return runCatching { Instant.parse(value).toEpochMilli() }.getOrNull()
            ?: runCatching { OffsetDateTime.parse(value).toInstant().toEpochMilli() }.getOrNull()
    }

    /** "3h 20m", "2d 4h", "less than a minute"; null once it is past or unknown. */
    fun resetDistance(resetsAt: String?, now: Long): String? {
        val at = instantMs(resetsAt) ?: return null
        if (at <= now) return null
        val minutes = (at - now) / 60_000
        if (minutes < 1) return "less than a minute"
        val days = minutes / 1440
        val hours = (minutes % 1440) / 60
        val mins = minutes % 60
        return when {
            days > 0 -> if (hours > 0) "${days}d ${hours}h" else "${days}d"
            hours > 0 -> if (mins > 0) "${hours}h ${mins}m" else "${hours}h"
            else -> "${mins}m"
        }
    }

    fun resetWords(resetsAt: String?, now: Long): String? = resetDistance(resetsAt, now)?.let { "Resets in $it" }

    /** Whole percent used, 0 to 100. */
    fun usedShare(usedPercent: Double): Int = if (usedPercent.isNaN()) 0 else Math.round(usedPercent.coerceIn(0.0, 100.0)).toInt()

    fun shareLine(usedPercent: Double): String = "${usedShare(usedPercent)}% used"

    fun tone(usedPercent: Double): UsageTone = when {
        usedPercent >= 90 -> UsageTone.Full
        usedPercent >= 70 -> UsageTone.High
        else -> UsageTone.Calm
    }

    /** "$46.31 of $500.00 spent"; a currency the phone cannot name prints as "46.31 XYZ". */
    fun spendLine(spend: PlanSpend, locale: Locale = Locale.getDefault()): String =
        "${money(spend.usedMinor, spend.currency, spend.exponent, locale)} of ${money(spend.limitMinor, spend.currency, spend.exponent, locale)} spent"

    private fun money(minor: Long, currency: String, exponent: Int, locale: Locale): String {
        val digits = exponent.coerceIn(0, 6)
        val amount = BigDecimal.valueOf(minor, digits)
        return try {
            NumberFormat.getCurrencyInstance(locale).apply {
                this.currency = Currency.getInstance(currency.trim().uppercase())
                minimumFractionDigits = digits
                maximumFractionDigits = digits
            }.format(amount)
        } catch (e: IllegalArgumentException) {
            "${amount.toPlainString()} ${currency.trim()}".trim()
        }
    }

    /** A window's row; a closed window reads "Not reported by this plan" with no meter. */
    fun window(label: String, window: PlanWindow, now: Long): UsageLine {
        val used = window.usedPercent
        if (!window.available || used == null) return UsageLine(label, null, null, null, 0f, UsageTone.Calm)
        return UsageLine(label, shareLine(used), resetWords(window.resetsAt, now), null, usedShare(used) / 100f, tone(used))
    }

    fun extra(label: String, extra: PlanExtra, now: Long, detail: String? = null, locale: Locale = Locale.getDefault()): UsageLine =
        UsageLine(
            label,
            shareLine(extra.usedPercent),
            resetWords(extra.resetsAt, now),
            detail ?: extra.spend?.let { spendLine(it, locale) },
            usedShare(extra.usedPercent) / 100f,
            tone(extra.usedPercent),
        )

    /** Every row of a provider that could be read, in the desktop's order: 5-hour, weekly, the extras, then each model's windows. */
    fun lines(provider: PlanProvider, now: Long, locale: Locale = Locale.getDefault()): List<UsageLine> = buildList {
        add(window(FIVE_HOUR, provider.fiveHour, now))
        add(window(WEEKLY, provider.weekly, now))
        provider.extra.forEach { add(extra(it.label, it, now, locale = locale)) }
        provider.models.forEach { model -> model.windows.forEach { add(extra(model.name, it, now, detail = it.label)) } }
    }

    /** Reset times that have passed and were not read again yet: the list refreshes once for each. */
    fun dueResets(report: PlanUsageReport, now: Long, seen: Set<String>): List<String> {
        val due = mutableListOf<String>()
        for (provider in report.providers) {
            if (!provider.ok) continue
            val stamps = listOf(
                provider.fiveHour.resetsAt.takeIf { provider.fiveHour.available },
                provider.weekly.resetsAt.takeIf { provider.weekly.available },
            ) + provider.extra.map { it.resetsAt } + provider.models.flatMap { m -> m.windows.map { it.resetsAt } }
            for (stamp in stamps) {
                if (stamp == null || stamp in seen || stamp in due) continue
                val at = instantMs(stamp) ?: continue
                if (at <= now) due += stamp
            }
        }
        return due
    }

    /** The line under the dusk plan's name: "Paid through 14 Jan", "Free trial until 14 Jan", or "No plan yet". */
    fun planDetail(plan: AccountPlan, now: Long, zone: ZoneId = ZoneId.systemDefault(), locale: Locale = Locale.getDefault()): String? = when {
        !plan.active -> "No plan yet"
        plan.trialEndsAt != null -> "Free trial until ${day(plan.trialEndsAt, now, zone, locale)}"
        plan.expiresAt != null -> "Paid through ${day(plan.expiresAt, now, zone, locale)}"
        else -> null
    }

    /** "14 Jan", with the year when it is not this year. */
    fun day(at: Long, now: Long, zone: ZoneId = ZoneId.systemDefault(), locale: Locale = Locale.getDefault()): String {
        val date = Instant.ofEpochMilli(at).atZone(zone)
        val pattern = if (date.year == Instant.ofEpochMilli(now).atZone(zone).year) "d MMM" else "d MMM yyyy"
        return date.format(DateTimeFormatter.ofPattern(pattern, locale))
    }

    private val SIGN_IN_AGAIN = Regex("^Sign in again in (.+)$", RegexOption.IGNORE_CASE)
}
