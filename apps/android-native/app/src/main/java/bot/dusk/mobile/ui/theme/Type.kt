package bot.dusk.mobile.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import bot.dusk.mobile.R

// Geist and Geist Mono variable, SIL OFL 1.1, from github.com/vercel/geist-font v1.9.2.
private fun geist(weight: Int) = Font(R.font.geist, FontWeight(weight), variationSettings = FontVariation.Settings(FontVariation.weight(weight)))
private fun geistMono(weight: Int) = Font(R.font.geist_mono, FontWeight(weight), variationSettings = FontVariation.Settings(FontVariation.weight(weight)))

/** 400, 450 (sample bubble), 500, 600. Nothing heavier ships. */
val Geist = FontFamily(geist(400), geist(450), geist(500), geist(600))
val GeistMono = FontFamily(geistMono(400), geistMono(500), geistMono(600))

private val Trim = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None)

private fun style(size: Int, line: Float, weight: Int = 400, tracking: Float = 0f, family: FontFamily = Geist) = TextStyle(
    fontFamily = family,
    fontSize = size.sp,
    lineHeight = line.sp,
    fontWeight = FontWeight(weight),
    letterSpacing = tracking.em,
    lineHeightStyle = Trim,
)

/** Named type roles. Colours are not baked in: pair each with the matching [DuskColors] ink. */
@Immutable
object DuskType {
    val headline = style(26, 29.9f, 600, -0.025f)
    /** Home's large title (the place); it hands over to the bar's compact button as the list scrolls. */
    val largeTitle = style(28, 34f, 500, -0.02f)
    val successName = style(30, 34.5f, 600, -0.025f)
    val body = style(16, 24f)
    val buttonLabel = style(17, 22f, 600)
    val quietButton = style(15, 20f, 600)
    val field = style(17, 22f)
    val bubble = style(17, 24f, 400, 0.01f)
    val sampleBubble = style(17, 24f, 450, 0.01f)
    val mdH1 = style(22, 28f, 600, -0.012f)
    val mdH2 = style(17, 24f, 600, -0.008f)
    val mdH3 = style(15, 22f, 600, -0.008f)
    val code = style(12, 18f, family = GeistMono)
    val inlineCode = style(16, 24f, family = GeistMono)
    val workingLine = style(17, 24f)
    val chatTitle = style(17, 22f, 500)
    val sheetTitle = style(17, 22f, 600)
    val rowName = style(17, 22f)
    val rowNameUnread = style(17, 22f, 600)
    val rowPreview = style(15, 20f)
    val rowTime = style(13, 22f).copy(fontFeatureSettings = "tnum")
    val rowTimeUnread = style(13, 22f, 600).copy(fontFeatureSettings = "tnum")
    val section = style(15, 20f)
    val tileName = style(13, 16f, 500)
    val tileNameUnread = style(13, 16f, 600)
    val settingsRow = style(17, 22f, 400, -0.024f)
    val settingsSection = style(13, 18f, 600)
    val detail = style(13, 18f)
    val pill = style(13, 16f, 500)
    val badge = style(12, 20f, 500)
    val timestamp = style(13, 16f).copy(fontFeatureSettings = "tnum")
    val error = style(15, 21.75f)
    val emptyTitle = style(18, 24f, 600)
    val emptyBody = style(15, 22f)
}

/** The same roles on Material's slots, so stock M3 parts pick up Geist and the dusk sizes. */
internal val DuskTypography = Typography(
    displayLarge = style(44, 50f, 600, -0.025f),
    displayMedium = style(36, 42f, 600, -0.025f),
    displaySmall = DuskType.successName,
    headlineLarge = style(30, 36f, 600, -0.025f),
    headlineMedium = DuskType.headline,
    headlineSmall = DuskType.mdH1,
    titleLarge = DuskType.sheetTitle,
    titleMedium = DuskType.chatTitle,
    titleSmall = style(15, 20f, 600),
    bodyLarge = DuskType.bubble,
    bodyMedium = DuskType.rowPreview,
    bodySmall = DuskType.detail,
    labelLarge = DuskType.buttonLabel,
    labelMedium = DuskType.pill,
    labelSmall = style(12, 16f, 500),
)
