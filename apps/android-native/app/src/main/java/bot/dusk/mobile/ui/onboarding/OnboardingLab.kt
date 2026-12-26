package bot.dusk.mobile.ui.onboarding

import bot.dusk.mobile.ui.glass.duskGlassSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import bot.dusk.core.Dusk
import bot.dusk.core.place.PlaceRecord
import bot.dusk.mobile.ui.onboarding.connection.ConnectionProblemCard
import bot.dusk.mobile.ui.onboarding.connection.Gone
import bot.dusk.mobile.ui.onboarding.connection.Paused
import bot.dusk.mobile.ui.onboarding.connection.Quiet
import bot.dusk.mobile.ui.onboarding.connection.Refused
import bot.dusk.mobile.ui.onboarding.connection.Unreachable

/**
 * Debug lab entry (ScreenLabActivity): [state] opens one first-run step or connection state directly. Empty runs first
 * run itself. `code:<problem>` shows a pairing failure (expired, unknown, used, network, ...); `confirm` needs [link].
 */
@Composable
fun OnboardingLab(dusk: Dusk, state: String, link: String?, onBack: () -> Unit) {
    val name = dusk.places.active?.label ?: "MacBook Pro"
    val sample = PlaceRecord(id = "lab", environmentId = "lab", label = "MacBook Pro", transport = "https", sessionRef = "lab", addedAt = 0, lastUsedAt = 0)
    val head = state.substringBefore(':')
    val arg = state.substringAfter(':', "")
    when (head) {
        "signin" -> FirstRunFlow(dusk, Step.SignIn)
        "picker" -> FirstRunFlow(dusk, Step.Picker)
        "scanner" -> FirstRunFlow(dusk, Step.Scanner)
        "code" -> FirstRunFlow(dusk, Step.Code(paste = false), arg.toProblem()?.problem(name))
        "paste" -> FirstRunFlow(dusk, Step.Code(paste = true), arg.toProblem()?.problem(name))
        "scanfail" -> FirstRunFlow(dusk, Step.Code(paste = false, afterScan = true), PairProblem.Expired.problem(name))
        "confirm" -> FirstRunFlow(dusk, Step.Confirm(link.orEmpty()), arg.toProblem()?.problem(name))
        "success" -> FirstRunFlow(dusk, Step.Success(dusk.places.active ?: sample))
        "consent" -> androidx.compose.foundation.layout.Box {
            // the welcome page under the sheet, so the sheet's glass has something to blur
            androidx.compose.foundation.layout.Box(Modifier.duskGlassSource()) { FirstRunFlow(dusk, Step.Welcome) }
            AiConsentSheet(name, null) { onBack() }
        }
        "unreachable" -> Unreachable(name, dusk.places.places.collectAsState().value.filter { it.label != name }, {}, {}, {})
        "refused" -> Refused(name, {}, {}, {})
        "gone" -> Gone(name, true, {}, {})
        "paused" -> Paused("January 6, 2027", true, {}, {})
        "cards" -> Column(Modifier.fillMaxSize().statusBarsPadding().padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            ConnectionProblemCard(name, Quiet.Reconnecting, false, {})
            ConnectionProblemCard(name, Quiet.Stuck, false, {})
            ConnectionProblemCard("my cloud", Quiet.StuckCloud, true, {})
            ConnectionProblemCard("my cloud", Quiet.WakeSlow, false, {})
        }
        else -> FirstRunFlow(dusk, Step.Welcome, startCameraDenied = arg == "camera-off")
    }
}

private fun String.toProblem(): PairProblem? = PairProblem.entries.firstOrNull { it.name.equals(replace("-", ""), ignoreCase = true) }
