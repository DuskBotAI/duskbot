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

/** Each line's ink centred in its line height, with no extra room above the first line or below the last. */
internal val Trim = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.Both)
/** No font padding: Geist's tall ascent would otherwise sit text low in its box. */
internal val NoFontPadding = androidx.compose.ui.text.PlatformTextStyle(includeFontPadding = false)

private fun style(size: Int, line: Float, weight: Int = 400, tracking: Float = 0f, family: FontFamily = Geist) = TextStyle(
    fontFamily = family,
    fontSize = size.sp,
    lineHeight = line.sp,
    fontWeight = FontWeight(weight),
    letterSpacing = tracking.em,
    lineHeightStyle = Trim,
    platformStyle = NoFontPadding,
)

/** Named type roles. Colours are not baked in: pair each with the matching [DuskColors] ink. */
@Immutable
object DuskType {
    val headline = style(28, 34f, 400, -0.02f)
    /** Home's large title (the place); it hands over to the bar's compact button as the list scrolls. */
    val largeTitle = style(28, 34f, 500, -0.02f)
    val successName = style(30, 34.5f, 600, -0.025f)
    val body = style(16, 24f)
    val buttonLabel = style(16, 22f, 500)
    val quietButton = style(15, 20f, 600)
    val field = style(17, 22f)
    val bubble = style(15, 20f)
    val sampleBubble = style(15, 20f, 450)
    val mdH1 = style(18, 24f, 600, -0.01f)
    val mdH2 = style(15, 21f, 600)
    val mdH3 = style(15, 21f, 600)
    val code = style(12, 18f, family = GeistMono)
    val inlineCode = style(14, 20f, family = GeistMono)
    val workingLine = style(15, 20f)
    val chatTitle = style(15, 20f, 500)
    val sheetTitle = style(17, 22f, 600)
    val rowName = style(16, 21f, 500)
    val rowNameUnread = style(16, 21f, 600)
    val rowPreview = style(15, 20f)
    /** a home row's one-line preview, under the name */
    val listPreview = style(14, 19f)
    val rowTime = style(13, 21f).copy(fontFeatureSettings = "tnum")
    val rowTimeUnread = style(13, 21f, 500).copy(fontFeatureSettings = "tnum")
    /** a folder's name over its rows */
    val folder = style(13, 18f, 500)
    val section = style(15, 20f)
    val tileName = style(13, 16f, 500)
    val tileNameUnread = style(13, 16f, 600)
    val settingsRow = style(17, 22f, 400, -0.024f)
    val settingsSection = style(13, 18f, 600)
    val detail = style(13, 18f)
    val pill = style(13, 16f, 500)
    val badge = style(12, 20f, 500)
    val timestamp = style(12, 16f).copy(fontFeatureSettings = "tnum")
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
