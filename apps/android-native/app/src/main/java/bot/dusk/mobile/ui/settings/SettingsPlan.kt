@file:kotlin.OptIn(androidx.compose.material3.ExperimentalMaterial3ExpressiveApi::class)

package bot.dusk.mobile.ui.settings

import android.content.Context
import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Icon
import androidx.compose.material3.LoadingIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.account.AccountPlan
import bot.dusk.core.account.WebPage
import bot.dusk.core.data.PlanProvider
import bot.dusk.core.data.PlanUsageReport
import bot.dusk.core.data.PlanUsageWords
import bot.dusk.core.data.UsageLine
import bot.dusk.core.data.UsageTone
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.account.AccountStore
import bot.dusk.mobile.ui.profile.Load
import bot.dusk.mobile.ui.profile.QuietRow
import bot.dusk.mobile.ui.profile.ready
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Plan and usage: the dusk plan of the account in use, with its website pages one tap away (they open signed in), and
 * how much of each AI subscription the computer runs on is used, a meter per window.
 */
@Composable
internal fun PlanPane(session: PlaceSession?, account: AccountStore, onBack: () -> Unit, showUsage: Boolean = true) {
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val grant by account.grant.collectAsStateWithLifecycle()

    var plan by remember(grant?.account?.id) { mutableStateOf<Load<AccountPlan>>(Load.Loading) }
    var planTry by remember { mutableIntStateOf(0) }
    LaunchedEffect(grant?.account?.id, planTry) {
        if (grant == null) return@LaunchedEffect
        plan = Load.Loading
        plan = account.accountClient().plan()?.let { Load.Ready(it) } ?: Load.Failed(DuskException.Protocol("plan unreadable"))
    }
    var opening by remember { mutableStateOf<WebPage?>(null) }
    val open: (WebPage) -> Unit = { page ->
        if (opening == null) {
            haptics.play(Haptic.Light)
            opening = page
            scope.launch {
                openSignedIn(context, account, page)
                opening = null
            }
        }
    }

    val cached = remember(session) { session?.planUsage?.last?.value }
    var usage by remember(session) { mutableStateOf<Load<PlanUsageReport>>(cached?.let { Load.Ready(it) } ?: Load.Loading) }
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    val seen = remember(session) { HashSet<String>() }
    suspend fun read(refresh: Boolean) {
        val s = session?.takeIf { showUsage } ?: return
        if (usage !is Load.Ready) usage = Load.Loading
        usage = try {
            Load.Ready(s.planUsage.load(refresh))
        } catch (e: DuskException) {
            Log.w(TAG, "plan usage: ${e.javaClass.simpleName} ${e.detail}")
            if (usage is Load.Ready) usage else Load.Failed(e)
        }
        now = System.currentTimeMillis()
    }
    LaunchedEffect(session) { read(refresh = false) }
    // the clock moves the reset words, and a window that just reset is read again once
    LaunchedEffect(session) {
        while (true) {
            delay(CLOCK_MS)
            now = System.currentTimeMillis()
            val report = usage.ready ?: continue
            val due = PlanUsageWords.dueResets(report, now, seen)
            if (due.isNotEmpty()) {
                seen += due
                read(refresh = true)
            }
        }
    }

    SettingsPage("Plan and usage", onBack) {
        if (grant != null) {
            item("plan") {
                SettingsSection(title = "Your dusk plan") {
                    when (val p = plan) {
                        Load.Loading -> SkeletonRow(0.4f)
                        is Load.Failed -> NoticeRow(
                            title = "Your plan didn't load",
                            body = "dusk cloud didn't answer this time.",
                            action = "Try again",
                            onAction = { planTry++ },
                        )
                        is Load.Ready -> SettingsRow(
                            p.value.label,
                            icon = R.drawable.onb_ic_cloud,
                            detail = PlanUsageWords.planDetail(p.value, now),
                            chevron = false,
                        )
                    }
                    val paid = plan.ready?.active == true
                    val manage = if (paid) WebPage.Billing else WebPage.Plans
                    WebRow(if (paid) "Manage plan" else "See plans", R.drawable.onb_ic_edit, opening == manage, enabled = opening == null) { open(manage) }
                    WebRow("Account dashboard", R.drawable.onb_ic_person, opening == WebPage.Account, enabled = opening == null) { open(WebPage.Account) }
                }
            }
        }
        // AI usage is read from the computer with the owner's rights; a phone without them leaves it out
        if (!showUsage) return@SettingsPage
        val ready = usage.ready
        val readable = ready?.providers?.filter { it.ok }.orEmpty()
        if (ready == null || readable.isEmpty() || ready.providers.any { !it.ok }) {
            item("usage") {
                SettingsSection(Modifier.padding(top = if (grant != null) 28.dp else 0.dp), title = "AI usage") {
                    when {
                        session == null -> NoticeRow(
                            title = "Your computer isn't connected",
                            body = "AI usage comes from your computer. It shows here once this phone reaches it.",
                            action = null,
                            onAction = {},
                        )
                        usage is Load.Failed -> NoticeRow(
                            title = "AI usage didn't load",
                            body = usageFailure((usage as Load.Failed).error),
                            action = "Try again",
                            onAction = { scope.launch { read(refresh = true) } },
                        )
                        ready == null -> repeat(3) { i -> SkeletonRow(if (i == 0) 0.35f else 0.55f, dot = false) }
                        ready.providers.isEmpty() -> QuietRow("Sign in to Claude, Codex or another AI on your computer to see its usage here.")
                        else -> ready.providers.filter { !it.ok }.forEach { FailedProviderRow(it) }
                    }
                }
            }
        }
        readable.forEachIndexed { i, provider ->
            item("provider-${provider.id}-$i") {
                val titled = i == 0 && !(ready?.providers?.any { !it.ok } ?: false)
                SettingsSection(
                    Modifier.padding(top = if (titled && grant == null) 0.dp else 28.dp),
                    title = if (titled) "AI usage" else null,
                ) {
                    SettingsRow(PlanUsageWords.providerLabel(provider.name), value = provider.plan?.trim()?.ifEmpty { null }, chevron = false, bold = true)
                    PlanUsageWords.lines(provider, now).forEach { UsageRow(it) }
                }
            }
        }
    }
}

/** A row that leaves the app for a page of the website: the label, and the open-outside mark where a chevron would be. */
@Composable
private fun WebRow(label: String, icon: Int, busy: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val c = DuskTheme.colors
    SettingsRow(
        label,
        icon = icon,
        chevron = false,
        onClick = if (enabled) onClick else null,
        modifier = Modifier.semantics { contentDescription = "$label, opens in your browser" },
        trailing = {
            if (busy) LoadingIndicator(Modifier.size(28.dp).semantics { contentDescription = "Opening" }, color = c.inkSecondary)
            else Icon(painterResource(R.drawable.onb_ic_open_in_new), null, Modifier.size(18.dp), tint = c.inkTertiary)
        },
    )
}

@Composable
private fun FailedProviderRow(provider: PlanProvider) {
    SettingsRow(
        PlanUsageWords.providerLabel(provider.name),
        icon = R.drawable.onb_ic_error,
        detail = PlanUsageWords.providerError(provider.error) ?: "Its usage couldn't be read this time.",
        chevron = false,
    )
}

/** One window: its name and "32% used" on a line, a quiet 4 tall meter, then when it resets. */
@Composable
private fun UsageRow(line: UsageLine) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val words = listOfNotNull(line.share, line.detail, line.resets).joinToString(", ")
    Column(
        Modifier
            .fillMaxWidth()
            .heightIn(min = DuskSize.groupedRow)
            .segment(source, c.menu)
            .padding(horizontal = 16.dp, vertical = 10.dp)
            .semantics(mergeDescendants = true) {
                contentDescription = if (line.share == null) "${line.label}, ${PlanUsageWords.NOT_REPORTED}" else "${line.label}, $words"
                if (line.share != null) progressBarRangeInfo = ProgressBarRangeInfo(line.fill, 0f..1f)
            },
        verticalArrangement = Arrangement.Center,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(line.label, style = RowLabel, color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
            Text(
                line.share ?: PlanUsageWords.NOT_REPORTED,
                style = RowValue,
                color = if (line.share == null) c.inkSecondary else c.ink,
                maxLines = 1,
                textAlign = TextAlign.End,
                modifier = Modifier.widthIn(max = 220.dp),
            )
        }
        if (line.share != null) {
            Box(Modifier.padding(top = 8.dp).fillMaxWidth().height(4.dp).clip(DuskShapes.capsule).background(c.tonal)) {
                Box(Modifier.fillMaxWidth(line.fill.coerceIn(0f, 1f)).height(4.dp).clip(DuskShapes.capsule).background(meterInk(line.tone)))
            }
            val under = listOfNotNull(line.detail, line.resets).joinToString(" · ")
            if (under.isNotEmpty()) Text(under, style = DuskType.detail, color = c.inkSecondary, modifier = Modifier.padding(top = 6.dp))
        }
    }
}

@Composable
private fun meterInk(tone: UsageTone): Color {
    val c = DuskTheme.colors
    return when (tone) {
        UsageTone.Calm -> c.ink.copy(alpha = 0.55f)
        UsageTone.High -> c.warning
        UsageTone.Full -> c.danger
    }
}

private fun usageFailure(e: DuskException): String = when (e) {
    is DuskException.Network, is DuskException.Asleep -> "Your computer didn't answer this time."
    is DuskException.Forbidden, is DuskException.Unauthorized -> "Only the phone that owns this computer can see it."
    is DuskException.NotFound -> "Your computer runs an older dusk bot. Update it to see usage here."
    else -> "Something went wrong reading it."
}

/** Opens [page] of the website signed in; when the one-time link can't be had, the page opens plain and asks to sign in. */
internal suspend fun openSignedIn(context: Context, account: AccountStore, page: WebPage) {
    val url = account.accountClient().webHandoff(page) ?: "${account.origin}${plainPath(page)}"
    openLink(context, url)
}

private fun plainPath(page: WebPage): String = when (page) {
    WebPage.Plans -> "/billing"
    WebPage.Billing -> "/account#billing"
    WebPage.Account -> "/account"
    WebPage.Usage -> "/usage"
    WebPage.Cloud -> "/cloud"
    WebPage.Home -> "/"
}

private const val CLOCK_MS = 30_000L
private const val TAG = "Dusk"
