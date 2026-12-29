package bot.dusk.mobile.ui.settings

import androidx.activity.compose.BackHandler
import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import bot.dusk.mobile.BuildConfig
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.maxLength
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import bot.dusk.core.PlaceSession
import bot.dusk.core.data.FeedbackHistory
import bot.dusk.core.data.FeedbackLimits
import bot.dusk.core.data.FeedbackRepository
import bot.dusk.core.data.FeedbackResult
import bot.dusk.core.data.SentFeedback
import bot.dusk.mobile.R
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.TonalButton
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskSize
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.text.DateFormat
import java.util.Date

/** What this phone sent through Give feedback, newest first. Kept on the phone only (`dusk-feedback-history`). */
internal class FeedbackHistoryStore private constructor(context: Context) {
    private val prefs: SharedPreferences = context.applicationContext.getSharedPreferences("dusk_phone", Context.MODE_PRIVATE)
    private val _sent = MutableStateFlow(FeedbackHistory.decode(prefs.getString(KEY, null)))
    val sent: StateFlow<List<SentFeedback>> = _sent.asStateFlow()

    fun add(entry: SentFeedback) {
        val next = FeedbackHistory.add(_sent.value, entry)
        _sent.value = next
        prefs.edit().putString(KEY, FeedbackHistory.encode(next)).apply()
    }

    companion object {
        private const val KEY = "dusk-feedback-history"

        @Volatile private var instance: FeedbackHistoryStore? = null

        fun get(context: Context): FeedbackHistoryStore =
            instance ?: synchronized(this) { instance ?: FeedbackHistoryStore(context.applicationContext).also { instance = it } }
    }
}

/** Whether this phone has sent feedback before, for the Sent feedback row. */
@Composable
internal fun rememberSentFeedback(): Boolean {
    val context = LocalContext.current
    val sent by remember { FeedbackHistoryStore.get(context) }.sent.collectAsStateWithLifecycle()
    return sent.isNotEmpty()
}

/** The app, phone and Android the feedback is about: the place only knows its own version. */
private fun sentFrom(): String {
    val app = if (BuildConfig.APPLICATION_ID.endsWith(".beta")) "dusk bot beta" else "dusk bot"
    return "$app ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE}) on Android ${Build.VERSION.RELEASE}, ${Build.MANUFACTURER} ${Build.MODEL}"
}

/** What was typed and picked survives Back for the rest of the session; a send that went clears it. */
private object FeedbackDraft {
    val text = TextFieldState()
    val pictures = mutableStateListOf<ShrunkPicture>()
}

/** Why the last send didn't go, shown as one notice under the form. */
private sealed interface SendTrouble {
    data class Refused(val message: String) : SendTrouble
    data object TooOld : SendTrouble
    data object Failed : SendTrouble
}

/**
 * Give feedback: what happened, up to three pictures from the photo picker, sent through the place's own route to the
 * dusk bot team. A refusal shows the place's own sentence; a send that couldn't go offers Try again.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun FeedbackPane(session: PlaceSession?, onBack: () -> Unit) {
    val c = DuskTheme.colors
    val context = LocalContext.current
    val haptics = DuskTheme.haptics
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    val history = remember { FeedbackHistoryStore.get(context) }
    val repository = remember(session) { session?.api?.let(::FeedbackRepository) }
    val text = FeedbackDraft.text
    val pictures = FeedbackDraft.pictures
    var typed by remember { mutableStateOf(text.text.isNotBlank()) }
    var sending by remember { mutableStateOf(false) }
    var sent by remember { mutableStateOf(false) }
    var trouble by remember { mutableStateOf<SendTrouble?>(null) }
    var pictureLine by remember { mutableStateOf<String?>(null) }
    var adding by remember { mutableStateOf(false) }
    LaunchedEffect(text) {
        snapshotFlow { text.text.toString() }.collect { now ->
            typed = now.isNotBlank()
            trouble = null
        }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(FeedbackLimits.IMAGES)) { uris ->
        if (uris.isEmpty()) return@rememberLauncherForActivityResult
        val room = FeedbackLimits.IMAGES - pictures.size
        pictureLine = if (uris.size > room) "You can add up to ${FeedbackLimits.IMAGES} images." else null
        adding = true
        scope.launch {
            for (uri in uris.take(room)) {
                when (val shrunk = shrinkPicture(context, uri)) {
                    is Shrink.Ready -> if (pictures.size < FeedbackLimits.IMAGES) pictures.add(shrunk.picture)
                    is Shrink.Problem -> { haptics.play(Haptic.Error); pictureLine = shrunk.problem.sentence }
                }
            }
            adding = false
        }
    }

    val submit: () -> Unit = submit@{
        val words = text.text.toString().trim()
        val repo = repository
        if (words.isEmpty() || sending) return@submit
        focus.clearFocus()
        haptics.play(Haptic.Light)
        if (repo == null) {
            haptics.play(Haptic.Error)
            trouble = SendTrouble.Failed
            return@submit
        }
        sending = true
        trouble = null
        val images = pictures.map { it.base64 }
        scope.launch {
            when (val result = repo.send(words, images, sentFrom = sentFrom())) {
                is FeedbackResult.Sent -> {
                    history.add(SentFeedback(result.id, words, System.currentTimeMillis(), images.size))
                    haptics.play(Haptic.Success)
                    text.clearText()
                    pictures.clear()
                    sent = true
                }
                is FeedbackResult.Refused -> { haptics.play(Haptic.Error); trouble = SendTrouble.Refused(result.message) }
                FeedbackResult.TooOld -> { haptics.play(Haptic.Error); trouble = SendTrouble.TooOld }
                is FeedbackResult.Failed -> {
                    Log.w(TAG, "feedback: ${result.error.javaClass.simpleName} ${result.error.detail}")
                    haptics.play(Haptic.Error)
                    trouble = SendTrouble.Failed
                }
            }
            sending = false
        }
    }

    // a send in flight finishes here: leaving would drop it from Sent feedback and invite sending it twice
    BackHandler(sending) {}
    SettingsPage("Give feedback", { if (!sending) onBack() }) {
        if (sent) {
            item(key = "sent") {
                Column {
                    SettingsSection {
                        Text(
                            "Sent. Thanks for telling us.", style = DuskType.body, color = c.ink,
                            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).background(c.menu).padding(16.dp).semantics { liveRegion = LiveRegionMode.Polite },
                        )
                    }
                    TonalButton("Done", onBack, Modifier.padding(horizontal = 16.dp).padding(top = 16.dp))
                }
            }
            return@SettingsPage
        }
        item(key = "form") {
            SettingsSection(
                title = "What happened, or what would you change?",
                hint = { SectionHint(pictureLine ?: "Goes to the dusk bot team, with this app's version", danger = pictureLine != null) },
            ) {
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).background(c.menu)) {
                    Box(Modifier.fillMaxWidth().heightIn(min = 132.dp).padding(horizontal = 16.dp, vertical = 12.dp)) {
                        if (text.text.isEmpty()) Text("A bug, an idea, anything that felt off", style = DuskType.field, color = c.inkTertiary)
                        BasicTextField(
                            text,
                            Modifier.fillMaxWidth().semantics { contentDescription = "What happened, or what would you change?" },
                            enabled = !sending,
                            textStyle = DuskType.field.copy(color = c.ink),
                            inputTransformation = InputTransformation.maxLength(FeedbackLimits.WORDS),
                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                            cursorBrush = SolidColor(c.ink),
                        )
                    }
                    FlowRow(
                        Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, bottom = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        pictures.forEachIndexed { i, picture ->
                            PictureTile(picture, i + 1, enabled = !sending) {
                                pictures.removeAt(i)
                                pictureLine = null
                            }
                        }
                        if (pictures.size < FeedbackLimits.IMAGES) {
                            AddPicturesTile(enabled = !sending && !adding) {
                                haptics.play(Haptic.Light)
                                picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                            }
                        }
                    }
                }
            }
        }
        trouble?.let { now ->
            item(key = "trouble") {
                SettingsSection(Modifier.padding(top = 20.dp)) {
                    when (now) {
                        is SendTrouble.Refused -> NoticeRow("Couldn't send", now.message, null, {})
                        SendTrouble.TooOld -> NoticeRow(
                            "This server is too old",
                            "It can't take feedback yet. Update it and try again, or report it at github.com/DuskBotAI/duskbot/issues.",
                            null, {},
                        )
                        SendTrouble.Failed -> NoticeRow("Couldn't send", "That didn't send. Check your connection and try again.", "Try again", submit, busy = sending)
                    }
                }
            }
        }
        item(key = "actions") {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 20.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TonalButton("Cancel", onBack, Modifier.weight(1f), enabled = !sending)
                PrimaryButton("Send", submit, Modifier.weight(1f), enabled = typed && !adding, busy = sending)
            }
        }
    }
}

/** A picked picture, 56 square, with its remove key on the corner (touched over 44). */
@Composable
private fun PictureTile(picture: ShrunkPicture, n: Int, enabled: Boolean, onRemove: () -> Unit) {
    val c = DuskTheme.colors
    Box(Modifier.size(56.dp)) {
        Image(
            picture.preview, "Attached image $n",
            Modifier.size(56.dp).clip(RoundedCornerShape(10.dp)).background(c.tonal),
            contentScale = ContentScale.Crop,
        )
        Box(
            Modifier.align(Alignment.TopEnd).offset(x = 18.dp, y = (-18).dp).size(DuskSize.touch)
                .clickable(enabled = enabled, role = Role.Button, onClick = onRemove)
                .semantics { contentDescription = "Remove image $n" },
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.size(24.dp).background(c.ink, DuskShapes.capsule), contentAlignment = Alignment.Center) {
                Icon(painterResource(R.drawable.home_close), null, Modifier.size(12.dp), tint = c.app)
            }
        }
    }
}

/** The tile that opens the photo picker. */
@Composable
private fun AddPicturesTile(enabled: Boolean, onClick: () -> Unit) {
    val c = DuskTheme.colors
    Column(
        Modifier.heightIn(min = 56.dp).widthIn(min = 56.dp).clip(RoundedCornerShape(10.dp)).background(c.tonal)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick).padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
    ) {
        Icon(painterResource(R.drawable.composer_photo), null, Modifier.size(18.dp), tint = c.inkSecondary)
        Text("Add images", style = DuskType.badge, color = c.inkSecondary)
    }
}

/** Sent feedback: each message this phone sent through Give feedback, newest first, with when it went. */
@Composable
internal fun SentFeedbackPane(onBack: () -> Unit) {
    val c = DuskTheme.colors
    val context = LocalContext.current
    val sent by remember { FeedbackHistoryStore.get(context) }.sent.collectAsStateWithLifecycle()
    SettingsPage("Sent feedback", onBack) {
        if (sent.isEmpty()) {
            item(key = "empty") {
                Text("Nothing sent from this phone yet.", style = DuskType.emptyBody, color = c.inkSecondary, modifier = Modifier.padding(horizontal = 32.dp, vertical = 8.dp))
            }
            return@SettingsPage
        }
        item(key = "list") {
            SettingsSection {
                sent.forEach { entry ->
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).background(c.menu).padding(horizontal = 16.dp, vertical = 12.dp).semantics(mergeDescendants = true) {}) {
                        Text(sentStamp(entry), style = DuskType.detail, color = c.inkSecondary)
                        Text(entry.text, style = DuskType.body, color = c.ink, modifier = Modifier.padding(top = 4.dp))
                    }
                }
            }
        }
    }
}

/** When it went, and how many pictures went with it. */
private fun sentStamp(entry: SentFeedback): String {
    val whenSent = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(entry.at))
    return when (entry.images) {
        0 -> whenSent
        1 -> "$whenSent · 1 image"
        else -> "$whenSent · ${entry.images} images"
    }
}

private const val TAG = "Dusk"
