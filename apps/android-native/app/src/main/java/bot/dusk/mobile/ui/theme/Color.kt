package bot.dusk.mobile.ui.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color

/**
 * The phone's two skins (design-spec §1.1). Alpha inks stay translucent: they sit over tinted surfaces.
 * Borderless and tonal: [hairline] and [edge] are for separators and focus, never a ring round a card.
 */
@Immutable
data class DuskColors(
    val dark: Boolean,
    val app: Color,
    val panel: Color,
    val card: Color,
    val composer: Color,
    val composerRing: Color,
    val menu: Color,
    val menuHover: Color,
    val menuActive: Color,
    val ink: Color,
    val inkSecondary: Color,
    val inkTertiary: Color,
    val hairline: Color,
    val edge: Color,
    /** Selected checks and links. Never a fill. */
    val accent: Color,
    val accentText: Color,
    val unread: Color,
    val focus: Color,
    val success: Color,
    val danger: Color,
    val dangerInk: Color,
    val warning: Color,
    val botBubble: Color,
    val botBubbleGloss: Color,
    val userBubbleGloss: Color,
    val notice: Color,
    val sheetPage: Color,
    /** ink 5%: tonal buttons and fields at rest. */
    val tonal: Color,
    /** ink 8%: focused field, pressed row, disabled primary. */
    val tonalStrong: Color,
    val scrim: Color,
    /** Text on a chromatic identity fill. */
    val onFill: Color,
    /** The float shadow's colour (discs, pills, cards over content); its geometry is in [DuskElevation]. */
    val floatShadow: Color,
)

val LightDuskColors = DuskColors(
    dark = false,
    app = Color(0xFFFDFDFD),
    panel = Color(0xFFF7F7F7),
    card = Color(0xFFEFEFEF),
    composer = Color(0xFFFFFFFF),
    composerRing = Color(0x1F1C1C1C),
    menu = Color(0xFFFFFFFF),
    menuHover = Color(0x0F1C1C1C),
    menuActive = Color(0x141C1C1C),
    ink = Color(0xFF1C1C1C),
    inkSecondary = Color(0xAD1C1C1C),
    inkTertiary = Color(0xA61C1C1C),
    hairline = Color(0x3D1C1C1C),
    edge = Color(0x141C1C1C),
    accent = Color(0xFF126FD4),
    accentText = Color(0xFF0B69CC),
    unread = Color(0xFF0B6DD3),
    focus = Color(0xFF7F7F7F),
    success = Color(0xFF007A44),
    danger = Color(0xFFCD2834),
    dangerInk = Color(0xFFFFFFFF),
    warning = Color(0xFF9C5B00),
    botBubble = Color(0xFFEFEFEF),
    botBubbleGloss = Color(0x29FFFFFF),
    userBubbleGloss = Color(0x0FFFFFFF),
    notice = Color(0xFFEFEFEF),
    sheetPage = Color(0xFFF2F2F2),
    tonal = Color(0x0D1C1C1C),
    tonalStrong = Color(0x141C1C1C),
    scrim = Color(0xFF0C0C0E),
    onFill = Color(0xFFFFFFFF),
    floatShadow = Color(0xFF1C1C1C),
)

val DarkDuskColors = DuskColors(
    dark = true,
    app = Color(0xFF121212),
    panel = Color(0xFF0E0E0E),
    card = Color(0xFF1F1F1F),
    composer = Color(0xFF1F1F1F),
    composerRing = Color(0x1AF5F5F5),
    menu = Color(0xFF2A2A2D),
    menuHover = Color(0x0FF5F5F5),
    menuActive = Color(0x14F5F5F5),
    ink = Color(0xFFF5F5F5),
    inkSecondary = Color(0xA8F5F5F5),
    inkTertiary = Color(0x8AF5F5F5),
    hairline = Color(0x38F5F5F5),
    edge = Color(0x0FF5F5F5),
    accent = Color(0xFF116DD2),
    accentText = Color(0xFF4D9BFF),
    unread = Color(0xFF4D9BFF),
    focus = Color(0xFF727272),
    success = Color(0xFF00BA69),
    danger = Color(0xFFFF6463),
    dangerInk = Color(0xFF1E0B0E),
    warning = Color(0xFFE28600),
    botBubble = Color(0xFF1B1B1B),
    botBubbleGloss = Color(0x08FFFFFF),
    userBubbleGloss = Color(0x03FFFFFF),
    notice = Color(0xFF202020),
    sheetPage = Color(0xFF1D1D1D),
    tonal = Color(0x0DF5F5F5),
    tonalStrong = Color(0x14F5F5F5),
    scrim = Color(0xFF0C0C0E),
    onFill = Color(0xFFF5F5F5),
    floatShadow = Color(0xFF000000),
)

/** A bot colour's fills: bubble, its pressed / hover step, and the send button (which differs only for the neutrals in dark). */
@Immutable
data class IdentityFill(val bubble: Color, val hover: Color, val ink: Color, val button: Color, val buttonInk: Color)

/** The bot colours on the wire (`shared/wire.ts` MAUS_COLOR_NAMES). */
enum class BotColor { Green, Blue, Red, Orange, Purple, Cyan, Pink, Yellow, Teal, Coral, Brown, Silver, Chrome;

    companion object {
        /** Unknown or missing colours fall back to the neutral fill, as the web app's colouring-off bubble does. */
        fun of(wire: String?): BotColor = entries.firstOrNull { it.name.equals(wire?.trim(), ignoreCase = true) } ?: Silver
    }
}

private fun fill(bubble: Long, hover: Long, ink: Color) = IdentityFill(Color(bubble), Color(hover), ink, Color(bubble), ink)

private val White = Color(0xFFFFFFFF)
private val DarkInk = Color(0xFFF5F5F5)

/** `grokFill()` from src/lib/user-bubble-tone.ts, computed per scheme (design-spec §1.1 identity table). */
private val LightFills: Map<BotColor, IdentityFill> = mapOf(
    BotColor.Green to fill(0xFF10A760, 0xFF009654, White),
    BotColor.Blue to fill(0xFF286EF9, 0xFF175DE7, White),
    BotColor.Red to fill(0xFFEF3A3F, 0xFFDD2330, White),
    BotColor.Orange to fill(0xFFEB7300, 0xFFD56700, White),
    BotColor.Purple to fill(0xFF894EF0, 0xFF7B3CDF, White),
    BotColor.Cyan to fill(0xFF009DE7, 0xFF008DD0, White),
    BotColor.Pink to fill(0xFFF12B93, 0xFFDF0684, White),
    BotColor.Yellow to fill(0xFFC08C00, 0xFFAD7E00, White),
    BotColor.Teal to fill(0xFF00A97B, 0xFF00986E, White),
    BotColor.Coral to fill(0xFFF75E51, 0xFFE54D42, White),
    BotColor.Brown to fill(0xFFA8672F, 0xFF98581E, White),
    BotColor.Silver to IdentityFill(Color(0xFF1C1C1C), Color(0xFF363636), White, Color(0xFF1C1C1C), Color(0xFFFCFCFC)),
    BotColor.Chrome to IdentityFill(Color(0xFF1C1C1C), Color(0xFF363636), White, Color(0xFF1C1C1C), Color(0xFFFCFCFC)),
)

private val DarkFills: Map<BotColor, IdentityFill> = mapOf(
    BotColor.Green to fill(0xFF03A35D, 0xFF2AB36C, DarkInk),
    BotColor.Blue to fill(0xFF286EF9, 0xFF4181FF, DarkInk),
    BotColor.Red to fill(0xFFEF3A3F, 0xFFFF5151, DarkInk),
    BotColor.Orange to fill(0xFFE06E00, 0xFFF17E24, DarkInk),
    BotColor.Purple to fill(0xFF894EF0, 0xFF9761FF, DarkInk),
    BotColor.Cyan to fill(0xFF0096DD, 0xFF28A6EE, DarkInk),
    BotColor.Pink to fill(0xFFF12B93, 0xFFFF4AA2, DarkInk),
    BotColor.Yellow to fill(0xFFB78500, 0xFFC79424, DarkInk),
    BotColor.Teal to fill(0xFF00A175, 0xFF29B184, DarkInk),
    BotColor.Coral to fill(0xFFF35B4E, 0xFFFF7263, DarkInk),
    BotColor.Brown to fill(0xFFA8672F, 0xFFB8763F, DarkInk),
    BotColor.Silver to IdentityFill(Color(0xFF3B3B3B), Color(0xFF4A4A4A), DarkInk, Color(0xFFF5F5F5), Color(0xFF121212)),
    BotColor.Chrome to IdentityFill(Color(0xFF3B3B3B), Color(0xFF4A4A4A), DarkInk, Color(0xFFF5F5F5), Color(0xFF121212)),
)

/** The mascot's own paint per colour (src/lib/mascot.ts MASCOT_INK), for the mascot drawing only. */
val MascotInk: Map<BotColor, Color> = mapOf(
    BotColor.Green to Color(0xFF10A760),
    BotColor.Blue to Color(0xFF286EF9),
    BotColor.Red to Color(0xFFEF3A3F),
    BotColor.Orange to Color(0xFFFB7C01),
    BotColor.Purple to Color(0xFF894EF0),
    BotColor.Cyan to Color(0xFF04A2ED),
    BotColor.Pink to Color(0xFFF12B93),
    BotColor.Yellow to Color(0xFFE5A915),
    BotColor.Teal to Color(0xFF26CB96),
    BotColor.Coral to Color(0xFFF75E51),
    BotColor.Brown to Color(0xFFA8672F),
    BotColor.Silver to Color(0xFFA3AAB3),
    BotColor.Chrome to Color(0xFFB3BAC4),
)

fun DuskColors.identity(color: BotColor): IdentityFill = (if (dark) DarkFills else LightFills).getValue(color)

/** The identity fill for a wire colour string (`WireBot.color`). */
fun DuskColors.identity(wire: String?): IdentityFill = identity(BotColor.of(wire))

/** The neutral user bubble used when colouring is off. */
val DuskColors.userBubbleNeutral: IdentityFill get() = identity(BotColor.Silver)

/** dusk's tokens mapped onto Material roles, so stock M3 parts read as dusk without per-call colours. */
internal fun DuskColors.toColorScheme(): ColorScheme = if (dark) darkColorScheme(
    primary = ink, onPrimary = app,
    primaryContainer = card, onPrimaryContainer = ink,
    inversePrimary = Color(0xFF1C1C1C),
    secondary = inkSecondary, onSecondary = app,
    secondaryContainer = Color(0xFF242424), onSecondaryContainer = ink,
    tertiary = accentText, onTertiary = app,
    tertiaryContainer = Color(0xFF0F2A4A), onTertiaryContainer = accentText,
    background = app, onBackground = ink,
    surface = app, onSurface = ink,
    surfaceVariant = card, onSurfaceVariant = inkSecondary,
    surfaceTint = Color.Transparent,
    inverseSurface = ink, inverseOnSurface = app,
    error = danger, onError = dangerInk,
    errorContainer = Color(0xFF3A1416), onErrorContainer = danger,
    outline = hairline, outlineVariant = edge,
    scrim = scrim,
    surfaceBright = Color(0xFF2A2A2D),
    surfaceDim = Color(0xFF0E0E0E),
    surfaceContainerLowest = Color(0xFF0E0E0E),
    surfaceContainerLow = Color(0xFF171717),
    surfaceContainer = sheetPage,
    surfaceContainerHigh = card,
    surfaceContainerHighest = menu,
) else lightColorScheme(
    primary = ink, onPrimary = app,
    primaryContainer = card, onPrimaryContainer = ink,
    inversePrimary = Color(0xFFF5F5F5),
    secondary = inkSecondary, onSecondary = app,
    secondaryContainer = Color(0xFFEBEBEB), onSecondaryContainer = ink,
    tertiary = accentText, onTertiary = Color(0xFFFFFFFF),
    tertiaryContainer = Color(0xFFE3EEFB), onTertiaryContainer = accentText,
    background = app, onBackground = ink,
    surface = app, onSurface = ink,
    surfaceVariant = card, onSurfaceVariant = inkSecondary,
    surfaceTint = Color.Transparent,
    inverseSurface = ink, inverseOnSurface = app,
    error = danger, onError = dangerInk,
    errorContainer = Color(0xFFFBE5E6), onErrorContainer = danger,
    outline = hairline, outlineVariant = edge,
    scrim = scrim,
    surfaceBright = Color(0xFFFFFFFF),
    surfaceDim = Color(0xFFE8E8E8),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = panel,
    surfaceContainer = sheetPage,
    surfaceContainerHigh = card,
    surfaceContainerHighest = Color(0xFFE8E8E8),
)
