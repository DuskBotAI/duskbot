package bot.dusk.mobile.ui.account

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3ExpressiveApi
import androidx.compose.material3.LoadingIndicator
import androidx.compose.ui.graphics.graphicsLayer
import bot.dusk.mobile.ui.onboarding.parts.pressedCorner
import android.util.Log
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.Dusk
import bot.dusk.core.account.AccountCloud
import bot.dusk.core.account.CloudPair
import bot.dusk.core.account.CloudPairing
import bot.dusk.core.account.ComputerPair
import bot.dusk.core.account.TeamCloud
import bot.dusk.core.pairing.PairingInput
import bot.dusk.core.place.PlaceCloud
import bot.dusk.core.place.PlaceRecord
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.FirstRunScreen
import bot.dusk.mobile.ui.onboarding.parts.PixelArt
import bot.dusk.mobile.ui.onboarding.parts.PixelArtImage
import bot.dusk.mobile.ui.onboarding.parts.Problem
import bot.dusk.mobile.ui.onboarding.parts.ProblemLine
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.onboarding.parts.StillMascot
import bot.dusk.mobile.ui.onboarding.parts.TonalButton
import bot.dusk.mobile.ui.onboarding.parts.TopButton
import bot.dusk.mobile.ui.theme.BotColor
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import bot.dusk.mobile.ui.theme.MascotInk
import kotlinx.coroutines.launch

/** One row of the picker: an own cloud, a team cloud or a computer on the account. */
private sealed interface Spot {
    val key: String
    val name: String
    val status: String
    val cloud: Boolean
    data class Own(val c: AccountCloud) : Spot { override val key = "c:${c.id}"; override val name = c.name; override val status = cloudStatus(c.status); override val cloud = true }
    data class Team(val t: TeamCloud) : Spot { override val key = "t:${t.id}"; override val name = t.name; override val status = cloudStatus(t.status); override val cloud = true }
    data class Machine(val m: bot.dusk.core.account.AccountComputer) : Spot {
        override val key = "m:${m.id}"; override val name = m.name; override val cloud = false
        override val status = when (m.presence) { "online" -> "Online"; "asleep" -> "Asleep"; else -> "Not connected" }
    }
}

private fun cloudStatus(status: String) = when (status) {
    "ready" -> "Ready"
    "provisioning", "creating", "starting" -> "Setting up"
    else -> "Not running"
}

/**
 * The phone's step after sign-in (design-spec 2.4): the account's clouds and computers; a tap pairs that place and
 * hands its record to [onLinked].
 */
@Composable
fun CloudPicker(
    dusk: Dusk,
    onBack: () -> Unit,
    onLinked: (PlaceRecord) -> Unit,
    onScan: () -> Unit,
    onCode: () -> Unit,
    onSignedOut: () -> Unit,
    onAddAccount: () -> Unit,
) {
    val context = LocalContext.current
    val account = remember { AccountStore.get(context) }
    val scope = rememberCoroutineScope()
    val haptics = DuskTheme.haptics
    val c = DuskTheme.colors
    val grant by account.grant.collectAsStateWithLifecycle()
    val places by account.places.collectAsStateWithLifecycle()
    val listing by account.listing.collectAsStateWithLifecycle()
    val linked by dusk.places.places.collectAsStateWithLifecycle()
    var connecting by remember { mutableStateOf<String?>(null) }
    val rowProblems = remember { mutableStateMapOf<String, String>() }
    var autoPicked by remember { mutableStateOf(false) }

    LaunchedEffect(grant?.account?.id) { if (grant != null) account.loadPlaces() }

    val spots: List<Spot> = places?.let { p ->
        p.clouds.map(Spot::Own) + p.teams.map(Spot::Team) + p.computers.map(Spot::Machine)
    }.orEmpty()
    fun onPhone(s: Spot): Boolean = when (s) {
        is Spot.Own -> linked.any { it.origin != null && it.origin == s.c.origin }
        is Spot.Team -> linked.any { it.origin != null && it.origin == s.t.origin }
        is Spot.Machine -> linked.any { s.m.environmentId != null && it.environmentId == s.m.environmentId }
    }

    fun connect(s: Spot) {
        if (connecting != null) return
        connecting = s.key
        rowProblems.remove(s.key)
        scope.launch {
            val client = account.accountClient()
            val failure: String? = try {
                when (s) {
                    is Spot.Own, is Spot.Team -> {
                        val result = if (s is Spot.Own) CloudPairing.pair(client, s.c) else client.pairTeamCloud((s as Spot.Team).t)
                        when (result) {
                            is CloudPair.Paired -> {
                                val record = dusk.pairing.pairLegacy(CloudPairing.legacyInput(s.name, result.grant))
                                // kept so it is still known as this account's once the cloud ends or the account signs out
                                grant?.account?.id?.let { owner -> dusk.places.setClouds(mapOf(record.id to PlaceCloud(if (s is Spot.Own) s.c.id else (s as Spot.Team).t.id, owner))) }
                                onLinked(record)
                                null
                            }
                            CloudPair.Asleep -> "${s.name} is still starting up. Try again in a minute."
                            CloudPair.Unavailable -> "${s.name} isn't running right now."
                            CloudPair.SignedOut -> "Sign in again to see your clouds."
                            CloudPair.Failed -> "Couldn't connect to ${s.name}."
                        }
                    }
                    is Spot.Machine -> when (val result = client.pairComputer(s.m.id)) {
                        is ComputerPair.Paired -> { onLinked(dusk.pairing.pair(PairingInput.parse(result.link))); null }
                        ComputerPair.Asleep -> "${s.name} is still starting up. Try again in a minute."
                        ComputerPair.Unavailable -> "${s.name} isn't running right now."
                        ComputerPair.Limited -> "Too many tries for ${s.name}. Wait a minute, then try again."
                        ComputerPair.SignedOut -> "Sign in again to see your clouds."
                        else -> "Couldn't connect to ${s.name}."
                    }
                }
            } catch (e: Exception) {
                if (e is kotlinx.coroutines.CancellationException) throw e
                Log.w("Dusk", "picker connect failed: ${e.javaClass.simpleName}")
                "Couldn't connect to ${s.name}."
            }
            if (failure != null) {
                haptics.play(Haptic.Error)
                rowProblems[s.key] = failure
            } else {
                haptics.play(Haptic.Success)
            }
            connecting = null
        }
    }

    // nothing linked yet and exactly one ready cloud: open it without a tap
    LaunchedEffect(places) {
        val own = places?.clouds.orEmpty()
        if (!autoPicked && linked.isEmpty() && own.size == 1 && own[0].status == "ready" && places?.teams.isNullOrEmpty() && places?.computers.isNullOrEmpty()) {
            autoPicked = true
            connect(Spot.Own(own[0]))
        }
    }

    val email = grant?.account?.email.orEmpty()
    val loaded = listing == AccountStore.Listing.Loaded
    val empty = loaded && spots.isEmpty()
    val cloudsOnly = spots.isNotEmpty() && spots.all { it.cloud }
    val (title, body) = when {
        empty -> "No cloud yet" to "No dusk cloud on this account yet. Link your computer with its QR or code."
        cloudsOnly -> "Pick a cloud" to "Signed in as $email. Tap a cloud to open it here."
        else -> "Pick where to work" to "Signed in as $email. Tap one to open it here."
    }

    BackHandler(onBack = onBack)
    FirstRunScreen(
        title = title,
        message = body,
        leading = TopButton(R.drawable.onb_ic_arrow_back, "Back", onBack),
        art = { if (empty) PixelArtImage(PixelArt.Signpost, 84.dp) else StillMascot(MascotInk.getValue(BotColor.Blue), 64.dp) },
        content = {
            Column(Modifier.fillMaxWidth().padding(top = 28.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                when {
                    listing == AccountStore.Listing.Failed && places == null -> ProblemLine(Problem(null, "Couldn't load your clouds.", "Try again")) {
                        scope.launch { account.loadPlaces() }
                    }
                    !loaded && places == null -> PlaceRow(name = "Looking for your clouds…", status = null, cloud = true, loading = true, onClick = null)
                    spots.isNotEmpty() -> {
                        Text(if (cloudsOnly) "Your clouds" else "Your clouds and computers", style = DuskType.section.copy(fontWeight = FontWeight(600)), color = c.inkSecondary, modifier = Modifier.padding(start = 4.dp, bottom = 2.dp))
                        spots.forEach { s ->
                            val here = onPhone(s)
                            PlaceRow(
                                name = s.name,
                                status = when {
                                    connecting == s.key -> "Connecting…"
                                    here -> "Already on this phone"
                                    else -> s.status
                                },
                                cloud = s.cloud,
                                loading = connecting == s.key,
                                onClick = if (connecting == null) ({ connect(s) }) else null,
                            )
                            rowProblems[s.key]?.let { ProblemLine(Problem(null, it), Modifier.padding(horizontal = 4.dp, vertical = 4.dp)) }
                        }
                    }
                }
            }
        },
    ) {
        if (empty) {
            TonalButton("Scan a QR code", onScan, icon = R.drawable.onb_ic_qr_code_scanner)
            TonalButton("Enter a code", onCode, icon = R.drawable.onb_ic_keyboard)
        } else {
            QuietButton("Link a computer instead", onScan)
        }
        QuietButton("Add another account", onAddAccount)
        QuietButton("Sign out", { scope.launch { account.signOut(); onSignedOut() } })
    }
}

/** 64 min, radius 18, ink 5%, icon 22, name 17 semibold, status 14 secondary, chevron or the working mascot. */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun PlaceRow(name: String, status: String?, cloud: Boolean, loading: Boolean, onClick: (() -> Unit)?) {
    val c = DuskTheme.colors
    val source = remember { MutableInteractionSource() }
    val corner = pressedCorner(source, rest = 18.dp, pressed = 12.dp)
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = 64.dp)
            .graphicsLayer { shape = RoundedCornerShape(corner.value); clip = true }
            .background(c.tonal)
            .then(if (onClick != null) Modifier.clickable(source, ripple(color = c.ink), role = Role.Button, onClick = onClick) else Modifier)
            .semantics(mergeDescendants = true) { if (onClick != null) contentDescription = "Connect to $name" }
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Icon(painterResource(if (cloud) R.drawable.onb_ic_cloud else R.drawable.onb_ic_laptop_mac), null, Modifier.size(22.dp), tint = c.ink)
        Column(Modifier.weight(1f)) {
            Text(name, style = DuskType.rowName.copy(fontWeight = FontWeight(600)), color = c.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (status != null) Text(status, style = DuskType.rowPreview.copy(fontSize = 14.sp), color = c.inkSecondary, maxLines = 1)
        }
        Box(Modifier.size(24.dp), contentAlignment = Alignment.Center) {
            if (loading) LoadingIndicator(Modifier.size(28.dp).semantics { contentDescription = "Working" }, color = c.ink)
            else if (onClick != null) Icon(painterResource(R.drawable.onb_ic_chevron_right), null, Modifier.size(18.dp), tint = c.inkTertiary)
        }
    }
}
