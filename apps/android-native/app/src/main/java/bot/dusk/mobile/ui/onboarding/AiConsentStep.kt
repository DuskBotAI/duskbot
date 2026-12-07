package bot.dusk.mobile.ui.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.ui.onboarding.parts.FirstRunScreen
import bot.dusk.mobile.ui.onboarding.parts.LinkLine
import bot.dusk.mobile.ui.onboarding.parts.PixelArt
import bot.dusk.mobile.ui.onboarding.parts.PixelArtImage
import bot.dusk.mobile.ui.onboarding.parts.PrimaryButton
import bot.dusk.mobile.ui.onboarding.parts.QuietButton
import bot.dusk.mobile.ui.theme.DuskTheme
import bot.dusk.mobile.ui.theme.DuskType

/**
 * "Before you chat" (design-spec 2.6), asked once at the end of first run: who gets what is sent. Leaving without an
 * answer counts as Not now.
 */
@Composable
internal fun AiConsentStep(computer: String?, onAnswer: (Boolean) -> Unit) {
    val context = LocalContext.current
    val c = DuskTheme.colors
    val tall = LocalConfiguration.current.screenHeightDp > 700
    androidx.activity.compose.BackHandler { onAnswer(false) }
    FirstRunScreen(
        title = "Before you chat",
        art = if (tall) ({ PixelArtImage(PixelArt.Key, 52.dp) }) else null,
        content = {
            Column(Modifier.fillMaxWidth().padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    "What you send your bots, your messages and the photos and files you attach, goes to:",
                    style = DuskType.body,
                    color = c.ink,
                )
                Bullet("${computer?.trim()?.ifEmpty { null } ?: "Your computer"}, where your bots run")
                Bullet("The AI your bots use, set up where your bots run. It reads what you send so it can reply.")
                Bullet("Apps you connected to your bots, like email or a calendar, when a bot uses them for you")
                Bullet("dusk bot's relay, only when your phone can't reach your bots directly. It's sealed, so we can't read it.")
                Text(
                    "Nothing goes out until you allow it. Without it you can still read your chats and change settings.",
                    style = DuskType.body.copy(fontSize = 14.sp, lineHeight = 20.sp),
                    color = c.inkSecondary,
                    modifier = Modifier.padding(top = 6.dp),
                )
            }
        },
    ) {
        PrimaryButton("Allow", { onAnswer(true) })
        QuietButton("Not now", { onAnswer(false) })
        LinkLine("", "Privacy policy", onLink = { openUrl(context, "https://dusk.bot/privacy") })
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

