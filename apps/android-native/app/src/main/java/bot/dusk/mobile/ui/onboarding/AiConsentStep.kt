package bot.dusk.mobile.ui.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsBottomHeight
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.ui.onboarding.parts.LinkLine
import bot.dusk.mobile.ui.onboarding.parts.PixelArt
import bot.dusk.mobile.ui.onboarding.parts.PixelArtImage
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.settings.AiConsent
import bot.dusk.mobile.ui.settings.PhonePrefs
import bot.dusk.mobile.ui.theme.DuskShapes
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType
import bot.dusk.mobile.ui.theme.Haptic
import kotlinx.coroutines.launch

/**
 * "Before you chat" (design-spec 2.6) as a sheet: who gets what is sent. Closing it without an answer counts as Not now.
 * [onAnswer] gets true once Allow is tapped; the answer is already stored on this phone by then.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AiConsentSheet(computer: String?, providers: String?, onAnswer: (Boolean) -> Unit) {
    val context = LocalContext.current
    val c = DuskTheme.colors
    val haptics = DuskTheme.haptics
    val prefs = remember { PhonePrefs.get(context) }
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val scope = rememberCoroutineScope()
    var answered by remember { mutableStateOf(false) }
    fun answer(allowed: Boolean) {
        if (answered) return
        answered = true
        prefs.setAiConsent(if (allowed) AiConsent.Allowed else AiConsent.Declined)
        if (allowed) haptics.play(Haptic.Success)
        scope.launch { state.hide() }.invokeOnCompletion { onAnswer(allowed) }
    }
    val tall = LocalConfiguration.current.screenHeightDp > 700
    ModalBottomSheet(
        onDismissRequest = { if (!answered) { answered = true; prefs.setAiConsent(AiConsent.Declined); onAnswer(false) } },
        sheetState = state,
        shape = DuskShapes.sheet,
        containerColor = c.sheetPage,
        scrimColor = c.scrim.copy(alpha = 0.30f),
        dragHandle = { BottomSheetDefaults.DragHandle(color = c.ink.copy(alpha = 0.14f), width = 36.dp, height = 5.dp) },
    ) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            if (tall) Box(Modifier.padding(top = 4.dp, bottom = 16.dp)) { PixelArtImage(PixelArt.Key, 52.dp) }
            Text("Before you chat", style = DuskType.sheetTitle, color = c.ink, textAlign = TextAlign.Center, modifier = Modifier.semantics { heading() })
            Column(Modifier.fillMaxWidth().padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("What you send your bots, your messages and the photos and files you attach, goes to:", style = DuskType.body.copy(fontSize = 16.sp, lineHeight = 24.sp), color = c.ink)
                Bullet("${computer?.trim()?.ifEmpty { null } ?: "Your computer"}, where your bots run")
                Bullet(
                    providers?.trim()?.ifEmpty { null }?.let { "$it, the AI your bots use, set up where your bots run. It reads what you send so it can reply." }
                        ?: "The AI your bots use, set up where your bots run. It reads what you send so it can reply.",
                )
                Bullet("Apps you connected to your bots, like email or a calendar, when a bot uses them for you")
                Bullet("dusk bot's relay, only when your phone can't reach your bots directly. It's sealed, so we can't read it.")
                Text(
                    "Nothing goes out until you allow it. Without it you can still read your chats and change settings.",
                    style = DuskType.body.copy(fontSize = 14.sp, lineHeight = 20.sp),
                    color = c.inkSecondary,
                    modifier = Modifier.padding(top = 6.dp),
                )
                LinkLine("", "Privacy policy", onLink = { openUrl(context, "https://dusk.bot/privacy") })
            }
            Column(Modifier.fillMaxWidth().padding(top = 24.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PrimaryButton("Allow", { answer(true) })
                QuietButton("Not now", { answer(false) }, Modifier.fillMaxWidth())
            }
            Spacer(Modifier.height(16.dp))
            Spacer(Modifier.windowInsetsBottomHeight(WindowInsets.navigationBars))
        }
    }
}

@Composable
private fun Bullet(text: String) {
    val c = DuskTheme.colors
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.padding(top = 8.dp).size(6.dp).background(c.ink.copy(alpha = 0.4f), DuskTheme.shapes.capsule))
        Text(text, style = DuskType.error, color = c.inkSecondary, modifier = Modifier.weight(1f))
    }
}
