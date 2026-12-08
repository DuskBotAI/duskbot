package bot.dusk.mobile.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** The chat's tonal palette (design-spec 1.1), light or dark from the theme's own ground. */
@Immutable
data class ChatColors(
    val dark: Boolean,
    val app: Color,
    val ink: Color,
    val inkSecondary: Color,
    val inkTertiary: Color,
    val botBubble: Color,
    val composer: Color,
    val codeGround: Color,
    val menu: Color,
    val edge: Color,
    val hairline: Color,
    val danger: Color,
    val success: Color,
    val accentText: Color,
    val scrim: Color,
)

private val Light = ChatColors(
    dark = false,
    app = Color(0xFFFDFDFD),
    ink = Color(0xFF1C1C1C),
    inkSecondary = Color(0xAD1C1C1C),
    inkTertiary = Color(0xA61C1C1C),
    botBubble = Color(0xFFEFEFEF),
    composer = Color(0xFFF0F0F4),
    codeGround = Color(0xFFFFFFFF),
    menu = Color(0xFFFFFFFF),
    edge = Color(0x141C1C1C),
    hairline = Color(0x3D1C1C1C),
    danger = Color(0xFFCD2834),
    success = Color(0xFF007A44),
    accentText = Color(0xFF0B69CC),
    scrim = Color(0x3817181A),
)

private val Dark = ChatColors(
    dark = true,
    app = Color(0xFF121212),
    ink = Color(0xFFF5F5F5),
    inkSecondary = Color(0xA8F5F5F5),
    inkTertiary = Color(0x8AF5F5F5),
    botBubble = Color(0xFF1B1B1B),
    composer = Color(0xFF2B2B2F),
    codeGround = Color(0xFF1F1F1F),
    menu = Color(0xFF2A2A2D),
    edge = Color(0x0FF5F5F5),
    hairline = Color(0x38F5F5F5),
    danger = Color(0xFFFF6463),
    success = Color(0xFF00BA69),
    accentText = Color(0xFF4D9BFF),
    scrim = Color(0x6617181A),
)

val chatColors: ChatColors
    @Composable @ReadOnlyComposable
    get() = if (LocalDuskColors.current.dark) Dark else Light

/**
 * A bot's identity fill (grokFill, design-spec 1.1): [fill] is the send disc, [bubble] the user's bubble, one shade
 * deeper so a run of sent messages sits quieter than the key that sends them. White text on both, or the dark ink on
 * chrome's light dark-mode button.
 */
@Immutable
data class BotFill(val fill: Color, val onFill: Color, val mascot: Color, val bubble: Color = fill)

/** The bubble's deeper shade of a colour fill: 14% toward black, hue kept. */
private fun deeper(c: Color) = Color(c.red * 0.86f, c.green * 0.86f, c.blue * 0.86f, c.alpha)

fun botFill(color: String?, dark: Boolean): BotFill {
    val c = color?.lowercase()
    val light = FILLS_LIGHT[c]
    val darkFill = FILLS_DARK[c]
    val mascot = MASCOT_INK[c] ?: if (dark) Color(0xFFF5F5F5) else Color(0xFF1C1C1C)
    return when {
        c == null || light == null || darkFill == null -> if (dark) BotFill(Color(0xFF3B3B3B), Color(0xFFF5F5F5), mascot) else BotFill(Color(0xFF1C1C1C), Color(0xFFFCFCFC), mascot)
        dark -> BotFill(darkFill, Color(0xFFF5F5F5), mascot, deeper(darkFill))
        else -> BotFill(light, Color.White, mascot, deeper(light))
    }
}

private val FILLS_LIGHT = mapOf(
    "green" to Color(0xFF10A760), "blue" to Color(0xFF286EF9), "red" to Color(0xFFEF3A3F), "orange" to Color(0xFFEB7300),
    "purple" to Color(0xFF894EF0), "cyan" to Color(0xFF009DE7), "pink" to Color(0xFFF12B93), "yellow" to Color(0xFFC08C00),
    "teal" to Color(0xFF00A97B), "coral" to Color(0xFFF75E51), "brown" to Color(0xFFA8672F), "silver" to Color(0xFF1C1C1C),
    "chrome" to Color(0xFF1C1C1C),
)
private val FILLS_DARK = mapOf(
    "green" to Color(0xFF03A35D), "blue" to Color(0xFF286EF9), "red" to Color(0xFFEF3A3F), "orange" to Color(0xFFE06E00),
    "purple" to Color(0xFF894EF0), "cyan" to Color(0xFF0096DD), "pink" to Color(0xFFF12B93), "yellow" to Color(0xFFB78500),
    "teal" to Color(0xFF00A175), "coral" to Color(0xFFF35B4E), "brown" to Color(0xFFA8672F), "silver" to Color(0xFF3B3B3B),
    "chrome" to Color(0xFF3B3B3B),
)
private val MASCOT_INK = mapOf(
    "green" to Color(0xFF10A760), "blue" to Color(0xFF286EF9), "red" to Color(0xFFEF3A3F), "orange" to Color(0xFFFB7C01),
    "purple" to Color(0xFF894EF0), "cyan" to Color(0xFF04A2ED), "pink" to Color(0xFFF12B93), "yellow" to Color(0xFFE5A915),
    "teal" to Color(0xFF26CB96), "coral" to Color(0xFFF75E51), "brown" to Color(0xFFA8672F), "silver" to Color(0xFFA3AAB3),
    "chrome" to Color(0xFFB3BAC4),
)

/** Sizes and type from design-spec 1.2 to 1.4 and 2.8. */
object ChatDims {
    val side = 16.dp
    val groupGap = 16.dp
    val inGroupGap = 4.dp
    val bubbleRadius = 18.dp
    /** the user's bubble stops 82 short of the column, the bot's 44 */
    val userMaxInset = 82.dp
    val bubbleMaxInset = 44.dp
    /** bubble padding, both speakers */
    val bubbleX = 12.dp
    val bubbleY = 8.5.dp
    val disc = 28.dp
    val touch = 44.dp
    val composerMin = 44.dp
    val composerRadius = 22.dp
    val tile = 56.dp
    val tileRadius = 12.dp
    val body = 15.sp
    val bodyLine = 20.sp
    /** placeholder ink, 40% (38% dark) */
    const val PLACEHOLDER_LIGHT = 0.40f
    const val PLACEHOLDER_DARK = 0.38f
}

/** Motion values (design-spec 3.1, owner picks), springs converted from stiffness and damping to Compose's ratio form. */
object ChatMotion {
    /** owner pick B ease-out */
    val easeOutB = CubicBezierEasing(0.25f, 0.85f, 0.3f, 1f)
    val easeOut = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
    val easeEmphasized = CubicBezierEasing(0.2f, 0f, 0f, 1f)
    const val SEND_MS = 280
    /** a row landing with no glide rises into place: no fade, no scale */
    val rowEnter = CubicBezierEasing(0.23f, 1f, 0.32f, 1f)
    const val ROW_ENTER_MS = 240
    val rowRise = 12.dp
    const val WORD_SWAP_MS = 880

    /** k / c / m to Compose through [DuskMotion.springOf], so these settle at critical like every other spring. */
    fun <T> kc(k: Float, c: Float, m: Float = 1f, visibilityThreshold: T? = null) = DuskMotion.springOf(k, c, m, visibilityThreshold)

    /** a held item lifting */
    fun <T> lift() = kc<T>(460f, 26f)
    /** letting go of a press early */
    fun <T> release() = kc<T>(620f, 30f)
    /** menus from a source */
    fun <T> surface() = kc<T>(380f, 30f, 0.9f)
    fun <T> settle() = kc<T>(380f, 34f)
    /** a sent message's words riding from the composer into their bubble: critically damped, settled in about 500ms */
    fun sendFlight() = androidx.compose.animation.core.spring(dampingRatio = 1f, stiffness = 180f, visibilityThreshold = 0.002f)
}

/** Every chat text style starts here, so the transcript and composer set in Geist like the rest of the app. */
val ChatBase = androidx.compose.ui.text.TextStyle(fontFamily = Geist, lineHeightStyle = Trim, platformStyle = NoFontPadding)
