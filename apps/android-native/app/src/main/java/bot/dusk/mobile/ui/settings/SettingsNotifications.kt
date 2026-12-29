package bot.dusk.mobile.ui.settings

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.core.app.NotificationManagerCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import bot.dusk.core.PlaceSession
import bot.dusk.core.net.DuskException
import bot.dusk.mobile.BuildConfig
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

internal sealed interface Pairing {
    data object Checking : Pairing
    data class Paired(val delivering: Boolean?) : Pairing
    data class NotPaired(val oldServer: Boolean) : Pairing
}

/** What "Send a test notification" says under itself (design-spec 2.15). */
internal enum class PushTest(val copy: String, val failed: Boolean) {
    Sending("Sending…", false),
    Sent("Sent. It should show in a few seconds.", false),
    NotRegistered("The server doesn't have this phone's notification token yet. Close and reopen dusk bot, then try again.", true),
    NotPaired("This phone isn't paired, so the server can't send it notifications.", true),
    Undeliverable("The server has no way to send to this phone yet. Its owner can check with duskbot push.", true),
    Failed("The server couldn't send it. Check it's online, then try again.", true),
}

private suspend fun checkPairing(session: PlaceSession?): Pairing {
    session ?: return Pairing.Paired(null)
    return try {
        Pairing.Paired(session.push.ensurePaired().delivering)
    } catch (e: DuskException.NotFound) {
        Pairing.NotPaired(oldServer = e.code != "not_paired")
    } catch (e: DuskException.Forbidden) {
        Pairing.NotPaired(oldServer = false)
    } catch (e: DuskException) {
        Log.w(TAG, "push pairing check failed: ${e.javaClass.simpleName} ${e.detail}")
        Pairing.Paired(null)
    }
}

/** `POST /api/mobile/push/test {}` and its first result, read the way the web app reads it. */
internal suspend fun sendTestPush(session: PlaceSession?): PushTest {
    session ?: return PushTest.Failed
    try {
        session.push.ensurePaired()
    } catch (e: DuskException) {
        if (e is DuskException.NotFound || e is DuskException.Forbidden) return PushTest.NotPaired
    }
    return try {
        val answer = session.api.json<JsonObject, JsonObject>("POST", "/api/mobile/push/test", JsonObject(emptyMap()))
        val first = (answer["results"] as? JsonArray)?.firstOrNull() as? JsonObject
        when ((first?.get("outcome") as? JsonPrimitive)?.contentOrNull) {
            "sent" -> PushTest.Sent
            "unregistered", "gone" -> PushTest.NotRegistered
            "skipped" -> PushTest.Undeliverable
            else -> PushTest.Failed
        }
    } catch (e: DuskException.NotFound) {
        if (e.code == "not_paired") PushTest.NotPaired else PushTest.Failed
    } catch (e: DuskException) {
        Log.w(TAG, "test push failed: ${e.javaClass.simpleName} ${e.detail}")
        PushTest.Failed
    }
}

/** What the notification rows learned, kept above the list so a page pushed over Settings does not make them ask again. */
@Stable
internal class NotifyState {
    var pairing by mutableStateOf<Pairing?>(null)
    var test by mutableStateOf<PushTest?>(null)
    var tried by mutableStateOf(false)
    var checking by mutableStateOf(false)
    var check by mutableIntStateOf(0)
}

/**
 * The notification rows: the permission first; once it is on, whether the place can reach this phone, and a test
 * notification. A phone the place cannot push to says so, with the one way to fix it.
 */
@Composable
internal fun NotificationsSection(session: PlaceSession?, prefs: PhonePrefs, state: NotifyState, modifier: Modifier = Modifier, inbox: (@Composable () -> Unit)? = null) {
    val context = LocalContext.current
    val activity = LocalActivity.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()

    fun enabled() = NotificationManagerCompat.from(context).areNotificationsEnabled()
    fun refused(on: Boolean): Boolean = !on && (
        Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            (prefs.askedNotifications && activity?.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) == false)
        )

    var granted by remember { mutableStateOf(enabled()) }
    var denied by remember { mutableStateOf(refused(granted)) }
    var enrollFailed by remember { mutableStateOf(false) }
    fun recheck() {
        granted = enabled()
        denied = refused(granted)
        if (granted) enrollFailed = false
    }
    LifecycleResumeEffect(Unit) {
        recheck()
        onPauseOrDispose { }
    }
    // once notifications are allowed (here or in the phone's settings) the place gets this phone's token; core only
    // re-sends it when something changed
    LaunchedEffect(granted, session) {
        if (!granted || session == null) return@LaunchedEffect
        val app = context.applicationContext as bot.dusk.mobile.DuskApplication
        app.appScope.launch { runCatching { app.dusk.registerPush() } }
    }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        recheck()
        haptics.play(if (ok) Haptic.Success else Haptic.Selection)
    }
    val allow = {
        haptics.play(Haptic.Selection)
        enrollFailed = false
        try {
            if (denied) {
                context.startActivity(
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
            } else {
                prefs.askedNotifications = true
                launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } catch (e: ActivityNotFoundException) {
            Log.w(TAG, "notification permission: ${e.javaClass.simpleName}")
            enrollFailed = true
            haptics.play(Haptic.Error)
        }
    }

    LaunchedEffect(session, granted, state.check) {
        if (!granted || (state.check == 0 && state.pairing != null)) return@LaunchedEffect
        state.checking = true
        val next = checkPairing(session)
        if (state.check > 0 && next is Pairing.NotPaired) {
            state.tried = true
            haptics.play(Haptic.Error)
        }
        state.pairing = next
        state.checking = false
    }

    SettingsSection(
        modifier,
        title = "Notifications",
        hint = enrollHint(enrollFailed && !granted),
    ) {
        inbox?.invoke()
        if (!BuildConfig.PUSH) {
            NoticeRow("No notifications in this version", "It can't tell you about new replies while it's closed. Open it to see them.", null, {}, icon = R.drawable.settings_ic_notifications_off)
        } else if (!granted) {
            SettingsRow(
                "Turn on notifications",
                icon = R.drawable.settings_ic_notifications_off,
                detail = if (denied) "Notifications are off for dusk bot. Turn them on in settings." else "Get a notification when a bot replies.",
                onClick = allow,
            )
        } else when (val p = state.pairing) {
            null, Pairing.Checking -> SkeletonRow(0.52f)
            is Pairing.NotPaired -> NoticeRow(
                title = "Notifications can't reach this phone",
                body = when {
                    p.oldServer -> "The server is too old to pair this phone from here. Update dusk bot on the server, then try again."
                    state.tried -> "This sign-in can't be paired from the phone. On the server, run duskbot pair --phone, then scan its code in this app."
                    else -> "This phone signed in with a link but isn't paired, so the server can't send it notifications."
                },
                action = if (p.oldServer || state.tried) "Try again" else "Pair this phone",
                onAction = { haptics.play(Haptic.Selection); state.check++ },
                icon = R.drawable.settings_ic_notifications_off,
                busy = state.checking,
            )
            is Pairing.Paired -> if (p.delivering == false) {
                NoticeRow(
                    title = "The server can't send notifications",
                    body = "This phone is paired, but its server has no way to send notifications yet. On the server, duskbot push says why.",
                    action = "Try again",
                    onAction = { haptics.play(Haptic.Selection); state.check++ },
                    icon = R.drawable.settings_ic_notifications_off,
                    busy = state.checking,
                )
            } else {
                SettingsRow(
                    "Send a test notification",
                    icon = R.drawable.onb_ic_notifications,
                    detail = state.test?.copy,
                    chevron = false,
                    onClick = {
                        if (state.test != PushTest.Sending) {
                            haptics.play(Haptic.Selection)
                            state.test = PushTest.Sending
                            scope.launch {
                                val result = sendTestPush(session)
                                haptics.play(if (result.failed) Haptic.Error else Haptic.Success)
                                if (result == PushTest.Undeliverable) state.pairing = Pairing.Paired(false)
                                state.test = result
                            }
                        }
                    },
                )
            }
        }
    }
}

private fun enrollHint(shown: Boolean): (@Composable () -> Unit)? =
    if (!shown) null else ({ SectionHint("Couldn't open notification permissions. Try again or turn them on in your phone settings.", danger = true) })

private const val TAG = "Dusk"
